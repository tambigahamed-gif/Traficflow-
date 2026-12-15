-- Correctif additif : un échec de nouvel achat ne rend pas l'abonnement actuel past_due.
-- À appliquer une seule fois après revue par l'opérateur; cette migration n'a pas été exécutée.
create or replace function public.trafficflow_apply_payment_result(
  p_provider text, p_event_id text, p_reference text, p_provider_transaction_id text,
  p_amount_usd numeric, p_success boolean, p_reason text default null
) returns text language plpgsql security definer set search_path = '' as $$
declare
  tx public.payment_transactions;
  old_plan text;
  period_end timestamptz := now() + interval '1 month';
  inv_no text;
begin
  insert into public.payment_webhook_events(provider,event_id)
    values (p_provider,p_event_id) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  select * into tx from public.payment_transactions
    where reference=p_reference and provider=p_provider for update;
  if tx.id is null then
    update public.payment_webhook_events set processed_at=now(),outcome='unknown_reference'
      where provider=p_provider and event_id=p_event_id;
    return 'unknown_reference';
  end if;
  if tx.status <> 'pending' then
    update public.payment_webhook_events set processed_at=now(),outcome='already_final'
      where provider=p_provider and event_id=p_event_id;
    return 'already_final';
  end if;
  if p_success and p_amount_usd is distinct from tx.amount_usd then
    update public.payment_transactions set status='failed',failure_reason='amount_mismatch' where id=tx.id;
    update public.payment_webhook_events set processed_at=now(),outcome='amount_mismatch'
      where provider=p_provider and event_id=p_event_id;
    return 'amount_mismatch';
  end if;
  if p_success then
    select plan_code into old_plan from public.subscriptions where workspace_id=tx.workspace_id for update;
    update public.payment_transactions set status='succeeded',provider_transaction_id=p_provider_transaction_id,
      confirmed_at=now() where id=tx.id;
    update public.subscriptions set plan_code=tx.plan_code,status='active',started_at=now(),renews_at=period_end,
      grace_ends_at=null,cancel_at_period_end=false,canceled_at=null,payment_provider=p_provider,updated_at=now()
      where workspace_id=tx.workspace_id;
    inv_no := 'TF-' || to_char(now(),'YYYYMM') || '-' || substr(tx.id::text,1,8);
    insert into public.invoices(workspace_id,transaction_id,number,plan_code,amount_usd,period_start,period_end)
      values (tx.workspace_id,tx.id,inv_no,tx.plan_code,tx.amount_usd,now(),period_end);
    insert into public.subscription_events(workspace_id,event_type,from_plan,to_plan,provider,external_event_id,note)
      values (tx.workspace_id,case when old_plan=tx.plan_code then 'renewal' else 'plan_changed' end,
        old_plan,tx.plan_code,p_provider,p_event_id,'Paiement confirmé.');
  else
    update public.payment_transactions set status='failed',failure_reason=left(coalesce(p_reason,'failed'),200)
      where id=tx.id;
    -- Ne pas dégrader l'abonnement actif lors d'un achat/upgrade distinct échoué.
    insert into public.subscription_events(workspace_id,event_type,provider,external_event_id,note)
      values (tx.workspace_id,'payment_issue',p_provider,p_event_id,'Paiement échoué; forfait actuel conservé.');
  end if;
  update public.payment_webhook_events set processed_at=now(),
    outcome=case when p_success then 'succeeded' else 'failed' end
    where provider=p_provider and event_id=p_event_id;
  return case when p_success then 'succeeded' else 'failed' end;
end;
$$;
