-- 0021 — Restaure le RPC de lecture des quotas si la migration 0012 a été omise
-- ou si la fonction a été retirée du projet. Aucun tarif ni aucune donnée n'est modifié.
begin;

-- Prérequis du RPC : la fonction figure dans 0012, mais peut aussi manquer sur
-- une base partiellement migrée. Sa recréation ne modifie aucune donnée.
create or replace function private.effective_plan(p_workspace_id uuid)
returns public.subscription_plans language sql stable security definer set search_path = '' as $$
  select sp.* from public.subscription_plans sp
  where sp.code = coalesce((
    select case
      when s.status = 'active' then s.plan_code
      when s.status = 'trialing' and s.trial_ends_at > now() then s.plan_code
      when s.status = 'past_due' and s.grace_ends_at > now() then s.plan_code
      else 'free' end
    from public.subscriptions s where s.workspace_id = p_workspace_id), 'free');
$$;
revoke all on function private.effective_plan(uuid) from public, anon, authenticated;

create or replace function public.trafficflow_get_usage_v3(p_workspace_id uuid)
returns table(
  plan_code text, plan_name text, price_usd numeric, subscription_status text, trial_ends_at timestamptz, renews_at timestamptz,
  grace_ends_at timestamptz, cancel_at_period_end boolean, effective_plan_code text,
  social_account_limit integer, member_limit integer, link_page_limit integer, scheduled_post_limit integer, ai_message_limit integer, automation_limit integer,
  advanced_analytics boolean, team_analytics boolean, priority_support boolean,
  social_accounts_used bigint, members_used bigint, link_pages_used bigint, scheduled_posts_used bigint, automations_used bigint, ai_messages_used integer,
  can_manage_billing boolean
) language sql stable security definer set search_path = '' as $$
  select sp.code, sp.name, sp.price_usd, s.status, s.trial_ends_at, s.renews_at, s.grace_ends_at, s.cancel_at_period_end,
         (private.effective_plan(p_workspace_id)).code,
         ep.social_account_limit, ep.member_limit, ep.link_page_limit, ep.scheduled_post_limit, ep.ai_message_limit, ep.automation_limit,
         ep.advanced_analytics, ep.team_analytics, ep.priority_support,
         (select count(*) from public.social_accounts x where x.workspace_id=p_workspace_id),
         (select count(*) from public.workspace_members x where x.workspace_id=p_workspace_id and x.status='active'),
         (select count(*) from public.link_pages x where x.workspace_id=p_workspace_id),
         (select count(*) from public.posts x where x.workspace_id=p_workspace_id and x.status='scheduled'),
         (select count(*) from public.automation_workflows x where x.workspace_id=p_workspace_id and x.enabled),
         coalesce((select au.messages_used from public.ai_usage au where au.workspace_id=p_workspace_id and au.period_start=date_trunc('month',now() at time zone 'UTC')::date),0),
         private.has_workspace_role(p_workspace_id,array['owner','admin'])
  from public.subscriptions s
  join public.subscription_plans sp on sp.code=s.plan_code
  cross join lateral (select * from private.effective_plan(p_workspace_id)) ep
  where s.workspace_id=p_workspace_id and private.has_workspace_role(p_workspace_id,null)
$$;

revoke all on function public.trafficflow_get_usage_v3(uuid) from public, anon;
grant execute on function public.trafficflow_get_usage_v3(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
