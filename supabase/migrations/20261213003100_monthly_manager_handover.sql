-- Monthly manager handover snapshots after financial settlement.
create table public.manager_handover_reports (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_start date not null check(month_start=date_trunc('month',month_start)::date),
  outgoing_first_manager uuid references auth.users(id),
  outgoing_second_manager uuid references auth.users(id),
  incoming_first_manager uuid references auth.users(id),
  incoming_second_manager uuid references auth.users(id),
  common_fund_balance_paisa bigint not null,
  reserve_balance_paisa bigint not null,
  pending_expenses integer not null,
  pending_deposits integer not null,
  open_maintenance_tickets integer not null,
  open_bazar_lists integer not null,
  pending_disputes integer not null,
  notes text,
  prepared_by uuid not null references auth.users(id),
  status text not null default 'pending' check(status in ('pending','accepted')),
  accepted_by uuid references auth.users(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique(mess_id,month_start),
  check((status='accepted')=(accepted_by is not null and accepted_at is not null))
);
alter table public.manager_handover_reports enable row level security;
create policy manager_handover_manager_read on public.manager_handover_reports for select to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
revoke insert,update,delete on public.manager_handover_reports from anon,authenticated;
grant select on public.manager_handover_reports to authenticated;

create or replace function public.create_monthly_manager_handover(p_mess_id uuid,p_month_start date,p_notes text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare
  v_period public.month_periods%rowtype;
  v_id uuid;
  v_common bigint;
  v_reserve bigint;
  v_first uuid;
  v_second uuid;
  v_next_first uuid;
  v_next_second uuid;
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then
    raise exception 'Owner permission required' using errcode='42501';
  end if;
  if p_month_start is null or p_month_start<>date_trunc('month',p_month_start)::date then raise exception 'Month must be the first day'; end if;
  if char_length(coalesce(p_notes,''))>2000 then raise exception 'Handover notes too long'; end if;
  select * into v_period from public.month_periods where mess_id=p_mess_id and month_start=p_month_start;
  if not found or v_period.status<>'settled' then raise exception 'Complete monthly reconciliation before handover'; end if;
  select appointee_user_id into v_first from public.manager_appointments where mess_id=p_mess_id and month_start=p_month_start and appointed_role='first_manager';
  select appointee_user_id into v_second from public.manager_appointments where mess_id=p_mess_id and month_start=p_month_start and appointed_role='second_manager';
  select appointee_user_id into v_next_first from public.manager_appointments where mess_id=p_mess_id and month_start=(p_month_start+interval '1 month')::date and appointed_role='first_manager';
  select appointee_user_id into v_next_second from public.manager_appointments where mess_id=p_mess_id and month_start=(p_month_start+interval '1 month')::date and appointed_role='second_manager';

  select coalesce(sum(a.opening_balance_paisa+coalesce((select sum(l.amount_paisa) from public.ledger_entries l where l.account_id=a.id and l.mess_id=p_mess_id and l.period_month<=p_month_start),0)),0)
    into v_common from public.mess_accounts a where a.mess_id=p_mess_id and not a.is_reserve;
  select coalesce(sum(a.opening_balance_paisa+coalesce((select sum(l.amount_paisa) from public.ledger_entries l where l.account_id=a.id and l.mess_id=p_mess_id and l.period_month<=p_month_start),0)),0)
    into v_reserve from public.mess_accounts a where a.mess_id=p_mess_id and a.is_reserve;

  insert into public.manager_handover_reports(mess_id,month_start,outgoing_first_manager,outgoing_second_manager,
    incoming_first_manager,incoming_second_manager,common_fund_balance_paisa,reserve_balance_paisa,
    pending_expenses,pending_deposits,open_maintenance_tickets,open_bazar_lists,pending_disputes,notes,prepared_by)
  values(p_mess_id,p_month_start,v_first,v_second,v_next_first,v_next_second,v_common,v_reserve,
    (select count(*) from public.expenses where mess_id=p_mess_id and status='pending'),
    (select count(*) from public.deposits where mess_id=p_mess_id and status='pending'),
    (select count(*) from public.maintenance_tickets where mess_id=p_mess_id and status not in ('resolved','closed')),
    (select count(*) from public.bazar_lists where mess_id=p_mess_id and status='open'),
    (select count(*) from public.disputes where mess_id=p_mess_id and status='pending'),
    nullif(trim(p_notes),''),auth.uid())
  on conflict(mess_id,month_start) do nothing returning id into v_id;
  if v_id is null then raise exception 'Handover report already exists for this month'; end if;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'manager.handover_prepared','manager_handover_report',v_id::text,
    jsonb_build_object('month_start',p_month_start,'common_fund_balance_paisa',v_common,'reserve_balance_paisa',v_reserve));
  return v_id;
end;
$fn$;

create or replace function public.accept_monthly_manager_handover(p_report_id uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.manager_handover_reports%rowtype; v_role public.mess_role;
begin
  if auth.uid() is null or not public.is_mess_member((select mess_id from public.manager_handover_reports where id=p_report_id)) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  select * into v from public.manager_handover_reports where id=p_report_id for update;
  if not found then raise exception 'Handover report not found'; end if;
  if v.status<>'pending' then raise exception 'Handover already accepted'; end if;
  if public.has_mess_role(v.mess_id,array['owner']::public.mess_role[]) then
    null;
  elsif auth.uid()=v.incoming_first_manager or auth.uid()=v.incoming_second_manager then
    null;
  else
    raise exception 'Only the Owner or an incoming monthly manager can accept this handover' using errcode='42501';
  end if;
  update public.manager_handover_reports set status='accepted',accepted_by=auth.uid(),accepted_at=now() where id=v.id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(v.mess_id,auth.uid(),'manager.handover_accepted','manager_handover_report',v.id::text,jsonb_build_object('month_start',v.month_start));
  return v.id;
end;
$fn$;
revoke all on function public.create_monthly_manager_handover(uuid,date,text) from public,anon;
revoke all on function public.accept_monthly_manager_handover(uuid) from public,anon;
grant execute on function public.create_monthly_manager_handover(uuid,date,text) to authenticated;
grant execute on function public.accept_monthly_manager_handover(uuid) to authenticated;
