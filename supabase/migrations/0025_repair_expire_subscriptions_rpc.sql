-- 0025 — Réparation du worker d'expiration des abonnements.
-- Correctif additif : aucun forfait, quota ou enregistrement n'est supprimé.
-- Le qualificatif pg_catalog évite les erreurs de résolution avec search_path vide.
begin;

create or replace function public.trafficflow_expire_subscriptions(p_grace_days integer default 7)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer := 0;
  c integer;
  grace_days integer := greatest(coalesce(p_grace_days, 7), 0);
begin
  update public.subscriptions
     set status = 'canceled',
         updated_at = pg_catalog.now()
   where status = 'active'
     and cancel_at_period_end = true
     and renews_at is not null
     and renews_at <= pg_catalog.now();
  get diagnostics c = row_count;
  n := n + c;

  update public.subscriptions
     set status = 'past_due',
         grace_ends_at = pg_catalog.now() + pg_catalog.make_interval(days => grace_days),
         updated_at = pg_catalog.now()
   where status = 'active'
     and cancel_at_period_end = false
     and renews_at is not null
     and renews_at <= pg_catalog.now();
  get diagnostics c = row_count;
  n := n + c;

  update public.subscriptions
     set status = 'expired',
         updated_at = pg_catalog.now()
   where status = 'past_due'
     and grace_ends_at is not null
     and grace_ends_at <= pg_catalog.now();
  get diagnostics c = row_count;
  n := n + c;

  return n;
end;
$$;

revoke all on function public.trafficflow_expire_subscriptions(integer) from public, anon, authenticated;
grant execute on function public.trafficflow_expire_subscriptions(integer) to service_role;

commit;
