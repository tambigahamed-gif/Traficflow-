begin;

-- Metadata makes library details and per-file validation auditable without storing file bytes in Postgres.
alter table public.media add column if not exists byte_size bigint check (byte_size is null or byte_size between 1 and 104857600);
alter table public.media add column if not exists mime_type text;
alter table public.media add column if not exists original_name text;
alter table public.link_pages add column if not exists avatar_media_id integer references public.media(id) on delete restrict;
alter table public.link_pages add column if not exists sections jsonb not null default '[]'::jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='public.link_pages'::regclass and conname='link_pages_sections_array_check') then
    alter table public.link_pages add constraint link_pages_sections_array_check check (jsonb_typeof(sections)='array');
  end if;
end $$;

create table if not exists public.link_page_media (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  page_id uuid not null references public.link_pages(id) on delete cascade,
  media_id integer not null references public.media(id) on delete restrict,
  placement_key text not null,
  media_type text not null check (media_type in ('image','video')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(page_id, placement_key)
);
create index if not exists link_page_media_media_idx on public.link_page_media(workspace_id, media_id);
alter table public.link_page_media enable row level security;
grant select, insert, delete on public.link_page_media to authenticated;
create or replace function private.validate_link_page_media_workspace()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.link_pages lp where lp.id=new.page_id and lp.workspace_id=new.workspace_id)
     or not exists(select 1 from public.media m where m.id=new.media_id and m.workspace_id=new.workspace_id) then
    raise exception 'link_page_media_workspace_mismatch' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_link_page_media_workspace() from public, anon, authenticated;
drop trigger if exists link_page_media_workspace_guard on public.link_page_media;
create trigger link_page_media_workspace_guard before insert or update on public.link_page_media
for each row execute function private.validate_link_page_media_workspace();

drop policy if exists link_page_media_read on public.link_page_media;
create policy link_page_media_read on public.link_page_media for select to authenticated
  using (private.has_workspace_role(workspace_id,array['owner','admin','manager','va']));
drop policy if exists link_page_media_insert on public.link_page_media;
create policy link_page_media_insert on public.link_page_media for insert to authenticated
  with check (private.has_workspace_permission(workspace_id,'manage_content'));
drop policy if exists link_page_media_delete on public.link_page_media;
create policy link_page_media_delete on public.link_page_media for delete to authenticated
  using (private.has_workspace_permission(workspace_id,'manage_content'));

create or replace function private.sync_link_page_media()
returns trigger language plpgsql security definer set search_path = '' as $$
declare item jsonb; media_id_value integer; placement text; media_kind text; expected_count integer := 0; inserted_count integer := 0;
begin
  delete from public.link_page_media where page_id=new.id;
  if new.avatar_media_id is not null then
    expected_count := expected_count + 1;
    insert into public.link_page_media(workspace_id,page_id,media_id,placement_key,media_type,sort_order)
    select new.workspace_id,new.id,m.id,'profile','image',-1 from public.media m
    where m.id=new.avatar_media_id and m.workspace_id=new.workspace_id;
    get diagnostics inserted_count = row_count;
    if inserted_count <> 1 then raise exception 'link_page_media_workspace_mismatch' using errcode='23514'; end if;
  end if;
  for item in select value from jsonb_array_elements(coalesce(new.sections,'[]'::jsonb)) loop
    if item ? 'mediaId' and nullif(item->>'mediaId','') is not null then
      media_id_value := (item->>'mediaId')::integer;
      placement := 'section:' || coalesce(nullif(item->>'id',''),'unknown');
      media_kind := case when item->>'type'='video' then 'video' else 'image' end;
      expected_count := expected_count + 1;
      insert into public.link_page_media(workspace_id,page_id,media_id,placement_key,media_type,sort_order)
      select new.workspace_id,new.id,m.id,placement,media_kind,coalesce((item->>'order')::integer,expected_count)
      from public.media m where m.id=media_id_value and m.workspace_id=new.workspace_id;
      get diagnostics inserted_count = row_count;
      if inserted_count <> 1 then raise exception 'link_page_media_workspace_mismatch' using errcode='23514'; end if;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.sync_link_page_media() from public, anon, authenticated;
drop trigger if exists link_pages_sync_media on public.link_pages;
create trigger link_pages_sync_media after insert or update of workspace_id,avatar_media_id,sections on public.link_pages
for each row execute function private.sync_link_page_media();

create or replace function private.enforce_link_page_advanced_features()
returns trigger language plpgsql security definer set search_path = '' as $$
declare plan public.subscription_plans;
begin
  if exists (
    select 1 from jsonb_array_elements(coalesce(new.links,'[]'::jsonb)) item
    where item ? 'expiresAt' and nullif(item->>'expiresAt','') is not null
  ) then
    plan := private.effective_plan(new.workspace_id);
    if not coalesce(plan.advanced_analytics,false) then
      raise exception 'plan_feature_unavailable:link_expiration' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_link_page_advanced_features() from public, anon, authenticated;
drop trigger if exists link_pages_advanced_features_guard on public.link_pages;
create trigger link_pages_advanced_features_guard before insert or update of links on public.link_pages
for each row execute function private.enforce_link_page_advanced_features();

-- Legacy posts.media_id is ON DELETE SET NULL. Block deletion while a post refers to the file.
create or replace function private.prevent_media_delete_when_used()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.posts p where p.media_id=old.id) then
    raise exception 'media_in_use_by_posts' using errcode='23503';
  end if;
  if exists (select 1 from public.link_page_media lpm where lpm.media_id=old.id) then
    raise exception 'media_in_use_by_link_page' using errcode='23503';
  end if;
  return old;
end;
$$;
revoke all on function private.prevent_media_delete_when_used() from public, anon, authenticated;
drop trigger if exists media_prevent_delete_when_used on public.media;
create trigger media_prevent_delete_when_used before delete on public.media
for each row execute function private.prevent_media_delete_when_used();

-- Keep the bucket private. TUS resumable uploads support large video files up to 100 MiB each.
update storage.buckets set public=false, file_size_limit=104857600,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/webm']
where id='trafficflow-media';

-- Public pages may request short-lived signed URLs only for media referenced by an active Link Page.
create or replace function private.is_public_link_media(p_object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.link_page_media lpm
    join public.link_pages lp on lp.id=lpm.page_id and lp.workspace_id=lpm.workspace_id
    join public.media m on m.id=lpm.media_id and m.workspace_id=lpm.workspace_id
    where lp.is_active=true and m.storage_path=p_object_name
  );
$$;
revoke all on function private.is_public_link_media(text) from public, authenticated;
grant usage on schema private to anon;
grant execute on function private.is_public_link_media(text) to anon;
grant select on storage.objects to anon;
drop policy if exists trafficflow_storage_public_link_media on storage.objects;
create policy trafficflow_storage_public_link_media on storage.objects for select to anon
  using (bucket_id='trafficflow-media' and private.is_public_link_media(name));

create or replace function private.is_link_expired(p_expires_at text)
returns boolean language plpgsql stable set search_path = '' as $$
begin
  if nullif(trim(p_expires_at),'') is null then return false; end if;
  return p_expires_at::timestamptz <= now();
exception when others then
  -- Invalid expiry values fail closed on the public page.
  return true;
end;
$$;
revoke all on function private.is_link_expired(text) from public, anon, authenticated;

create or replace function public.trafficflow_get_public_link_page_v2(p_slug text)
returns table(id uuid, workspace_id uuid, slug text, title text, bio text, avatar_url text, avatar_media_id integer,
  verified boolean, online boolean, is_active boolean, theme jsonb, links jsonb, sections jsonb,
  views bigint, unique_visitors bigint, clicks bigint, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id,p.workspace_id,p.slug,p.title,p.bio,p.avatar_url,p.avatar_media_id,p.verified,p.online,p.is_active,
    p.theme,
    case when jsonb_typeof(p.links)='array' then coalesce((
      select jsonb_agg(item order by ordinal)
      from jsonb_array_elements(p.links) with ordinality as page_link(item,ordinal)
      where not private.is_link_expired(item->>'expiresAt')
    ),'[]'::jsonb) else '[]'::jsonb end,
    p.sections,p.views,p.unique_visitors,p.clicks,p.created_at
  from public.link_pages p where p.slug=lower(trim(p_slug)) and p.is_active=true limit 1;
$$;
revoke all on function public.trafficflow_get_public_link_page_v2(text) from public, authenticated;
grant execute on function public.trafficflow_get_public_link_page_v2(text) to anon, authenticated;

create or replace function public.trafficflow_get_public_link_page_media(p_page_id uuid)
returns table(placement_key text, storage_path text, media_type text, sort_order integer)
language sql stable security definer set search_path = '' as $$
  select lpm.placement_key,m.storage_path,lpm.media_type,lpm.sort_order
  from public.link_page_media lpm
  join public.link_pages lp on lp.id=lpm.page_id and lp.workspace_id=lpm.workspace_id
  join public.media m on m.id=lpm.media_id and m.workspace_id=lpm.workspace_id
  where lp.id=p_page_id and lp.is_active=true and m.storage_path is not null
  order by lpm.sort_order,lpm.placement_key;
$$;
revoke all on function public.trafficflow_get_public_link_page_media(uuid) from public, authenticated;
grant execute on function public.trafficflow_get_public_link_page_media(uuid) to anon, authenticated;

create or replace function public.trafficflow_get_link_page_link_stats(p_page_id uuid)
returns table(link_id text, clicks bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  page_workspace uuid;
  plan public.subscription_plans;
begin
  select lp.workspace_id into page_workspace from public.link_pages lp where lp.id=p_page_id;
  if page_workspace is null or not private.has_workspace_permission(page_workspace,'manage_content') then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  plan := private.effective_plan(page_workspace);
  if not coalesce(plan.advanced_analytics,false) then
    raise exception 'plan_feature_unavailable:link_button_analytics' using errcode='42501';
  end if;
  return query
    select e.link_id,count(*)::bigint from public.link_page_events e
    where e.page_id=p_page_id and e.event_type='click' and e.link_id is not null
    group by e.link_id;
end;
$$;
revoke all on function public.trafficflow_get_link_page_link_stats(uuid) from public, anon;
grant execute on function public.trafficflow_get_link_page_link_stats(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
