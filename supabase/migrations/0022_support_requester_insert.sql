-- 0022 — Autorise un utilisateur connecté à transmettre une demande au support.
-- Les tickets restent privés : seules les politiques Super Admin autorisent leur lecture et leur mise à jour.
begin;

drop policy if exists support_tickets_requester_insert on public.support_tickets;
create policy support_tickets_requester_insert on public.support_tickets
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and requester_user_id = (select auth.uid())
  and assigned_to is null
  and status = 'open'
  and priority = 'normal'
);

commit;
