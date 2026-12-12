-- Atomic monthly reconciliation, member-to-member/fund settlement plan and freeze guards.
create unique index if not exists month_periods_id_mess_unique on public.month_periods(id,mess_id);

create table public.settlement_transfers (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_period_id uuid not null,
  from_user_id uuid references auth.users(id),
  to_user_id uuid references auth.users(id),
  fund_account_id uuid not null,
  amount_paisa bigint not null check (amount_paisa>0),
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  paid_by uuid references auth.users(id),
  paid_at timestamptz,
  payment_reference text,
  created_at timestamptz not null default now(),
  foreign key(month_period_id,mess_id) references public.month_periods(id,mess_id) on delete cascade,
  foreign key(fund_account_id,mess_id) references public.mess_accounts(id,mess_id),
  check (from_user_id is not null or to_user_id is not null),
  check (from_user_id is null or to_user_id is null or from_user_id<>to_user_id),
  check ((status='paid')=(paid_at is not null and paid_by is not null))
);
alter table public.settlement_transfers enable row level security;
create policy settlement_transfers_member_read on public.settlement_transfers
  for select to authenticated using (public.is_mess_member(mess_id));
revoke insert,update,delete on public.settlement_transfers from anon,authenticated;
grant select on public.settlement_transfers to authenticated;

create or replace function public.freeze_mess_month(p_mess_id uuid,p_month date)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then raise exception 'Owner permission required' using errcode='42501'; end if;
  if p_month is null or p_month<>date_trunc('month',p_month)::date then raise exception 'Month must be the first day'; end if;
  if exists(select 1 from public.expenses where mess_id=p_mess_id and date_trunc('month',incurred_on)::date=p_month and status='pending')
    or exists(select 1 from public.deposits where mess_id=p_mess_id and date_trunc('month',received_on)::date=p_month and status='pending') then
    raise exception 'Resolve all pending expenses and deposits before freezing the month';
  end if;
  insert into public.month_periods(mess_id,month_start) values(p_mess_id,p_month) on conflict(mess_id,month_start) do nothing;
  select id into v_id from public.month_periods where mess_id=p_mess_id and month_start=p_month for update;
  update public.month_periods set status='frozen',frozen_by=auth.uid(),frozen_at=now()
    where id=v_id and status='open';
  if not found then raise exception 'Month is already frozen or settled'; end if;
  return v_id;
end;
$fn$;

create or replace function public.generate_mess_settlement(p_mess_id uuid,p_month date,p_fund_account_id uuid)
returns integer language plpgsql security definer set search_path=public,auth as $fn$
declare
  v_period public.month_periods%rowtype;
  v_debtor record;
  v_creditor record;
  v_debt bigint;
  v_transfer bigint;
  v_count integer:=0;
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then
    raise exception 'Owner permission required' using errcode='42501';
  end if;
  if p_month is null or p_month<>date_trunc('month',p_month)::date then raise exception 'Month must be the first day'; end if;
  select * into v_period from public.month_periods where mess_id=p_mess_id and month_start=p_month for update;
  if not found or v_period.status<>'frozen' then raise exception 'Freeze the month before reconciliation'; end if;
  if exists(select 1 from public.expenses where mess_id=p_mess_id and date_trunc('month',incurred_on)::date=p_month and status='pending')
    or exists(select 1 from public.deposits where mess_id=p_mess_id and date_trunc('month',received_on)::date=p_month and status='pending') then
    raise exception 'Pending finance records must be resolved first';
  end if;
  if exists(select 1 from public.settlements where month_period_id=v_period.id) then raise exception 'Settlement already generated'; end if;
  if not exists(select 1 from public.mess_accounts where id=p_fund_account_id and mess_id=p_mess_id and is_reserve=false) then
    raise exception 'Choose a valid common-fund account (not the reserve account)';
  end if;

  insert into public.settlements(mess_id,month_period_id,user_id,net_amount_paisa,calculation,created_by)
  with participants as (
    select user_id from public.mess_memberships where mess_id=p_mess_id and status='active'
    union
    select member_user_id from public.deposits where mess_id=p_mess_id and status='approved'
      and received_on>=p_month and received_on<(p_month+interval '1 month')::date
    union
    select ea.user_id from public.expense_allocations ea join public.expenses e on e.id=ea.expense_id
      where e.mess_id=p_mess_id and e.status='approved' and e.incurred_on>=p_month and e.incurred_on<(p_month+interval '1 month')::date
  ), member_deposits as (
    select member_user_id,sum(amount_paisa)::bigint as amount from public.deposits
      where mess_id=p_mess_id and status='approved' and received_on>=p_month and received_on<(p_month+interval '1 month')::date
      group by member_user_id
  ), member_costs as (
    select ea.user_id,sum(ea.allocated_paisa)::bigint as amount from public.expense_allocations ea
      join public.expenses e on e.id=ea.expense_id
      where e.mess_id=p_mess_id and e.status='approved' and e.incurred_on>=p_month and e.incurred_on<(p_month+interval '1 month')::date
      group by ea.user_id
  )
  select p_mess_id,v_period.id,p.user_id,
    coalesce(d.amount,0)-coalesce(c.amount,0),
    jsonb_build_object('month_start',p_month,'approved_deposits_paisa',coalesce(d.amount,0),'allocated_expenses_paisa',coalesce(c.amount,0)),
    auth.uid()
  from participants p left join member_deposits d on d.member_user_id=p.user_id
    left join member_costs c on c.user_id=p.user_id;

  drop table if exists pg_temp.messhub_settlement_work;
  create temporary table messhub_settlement_work(user_id uuid primary key,balance bigint not null) on commit drop;
  insert into pg_temp.messhub_settlement_work(user_id,balance)
    select user_id,net_amount_paisa from public.settlements where month_period_id=v_period.id;

  for v_debtor in select user_id,balance from pg_temp.messhub_settlement_work where balance<0 order by user_id loop
    v_debt := -v_debtor.balance;
    for v_creditor in select user_id,balance from pg_temp.messhub_settlement_work where balance>0 order by user_id loop
      exit when v_debt=0;
      v_transfer:=least(v_debt,v_creditor.balance);
      if v_transfer>0 then
        insert into public.settlement_transfers(mess_id,month_period_id,from_user_id,to_user_id,fund_account_id,amount_paisa)
        values(p_mess_id,v_period.id,v_debtor.user_id,v_creditor.user_id,p_fund_account_id,v_transfer);
        update pg_temp.messhub_settlement_work set balance=balance-v_transfer where user_id=v_creditor.user_id;
        v_debt:=v_debt-v_transfer;
        v_count:=v_count+1;
      end if;
    end loop;
    if v_debt>0 then
      insert into public.settlement_transfers(mess_id,month_period_id,from_user_id,to_user_id,fund_account_id,amount_paisa)
      values(p_mess_id,v_period.id,v_debtor.user_id,null,p_fund_account_id,v_debt);
      v_count:=v_count+1;
    end if;
  end loop;

  for v_creditor in select user_id,balance from pg_temp.messhub_settlement_work where balance>0 order by user_id loop
    insert into public.settlement_transfers(mess_id,month_period_id,from_user_id,to_user_id,fund_account_id,amount_paisa)
    values(p_mess_id,v_period.id,null,v_creditor.user_id,p_fund_account_id,v_creditor.balance);
    v_count:=v_count+1;
  end loop;

  update public.month_periods set status='settled' where id=v_period.id and status='frozen';
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'finance.month_settled','month_period',v_period.id::text,
    jsonb_build_object('month_start',p_month,'transfer_count',v_count,'fund_account_id',p_fund_account_id));
  return v_count;
end;
$fn$;

create or replace function public.record_settlement_payment(p_transfer_id uuid,p_reference text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.settlement_transfers%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.settlement_transfers where id=p_transfer_id for update;
  if not found or not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status<>'pending' then raise exception 'Transfer is no longer pending'; end if;
  if v.from_user_id=auth.uid() or v.to_user_id=auth.uid() then raise exception 'A settlement participant cannot confirm their own transfer' using errcode='42501'; end if;
  if char_length(coalesce(p_reference,''))>120 then raise exception 'Payment reference too long'; end if;
  update public.settlement_transfers set status='paid',paid_by=auth.uid(),paid_at=now(),payment_reference=nullif(trim(p_reference),'') where id=v.id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(v.mess_id,auth.uid(),'finance.settlement_paid','settlement_transfer',v.id::text,jsonb_build_object('amount_paisa',v.amount_paisa));
  return v.id;
end;
$fn$;

-- A frozen or settled month cannot be edited through normal member workflows.
create or replace function public.save_meal_entry(
  p_mess_id uuid,p_meal_date date,p_slot public.meal_slot,p_units_milli integer,p_note text default null
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid; v_user uuid:=auth.uid();
begin
  if v_user is null or not public.is_mess_member(p_mess_id) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  if exists(select 1 from public.month_periods where mess_id=p_mess_id and month_start=date_trunc('month',p_meal_date)::date and status<>'open') then raise exception 'Accounting month is frozen'; end if;
  if p_units_milli not between 0 and 5000 or char_length(coalesce(p_note,''))>200 then raise exception 'Invalid meal values' using errcode='22023'; end if;
  if public.meal_cutoff_passed(p_mess_id,p_meal_date,p_slot) then raise exception 'Meal cutoff has passed'; end if;
  insert into public.meal_entries(mess_id,user_id,meal_date,slot,units_milli,note,source,recorded_by,updated_at)
  values(p_mess_id,v_user,p_meal_date,p_slot,p_units_milli,nullif(trim(p_note),''),'manual',v_user,now())
  on conflict(mess_id,user_id,meal_date,slot) do update set units_milli=excluded.units_milli,note=excluded.note,updated_at=now()
  returning id into v_id;
  return v_id;
end;
$fn$;

create or replace function public.submit_guest_meal(
  p_mess_id uuid,p_guest_name text,p_guest_count smallint,p_meal_date date,
  p_slot public.meal_slot,p_units_per_guest_milli integer,p_note text default null
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.is_mess_member(p_mess_id) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  if exists(select 1 from public.month_periods where mess_id=p_mess_id and month_start=date_trunc('month',p_meal_date)::date and status<>'open') then raise exception 'Accounting month is frozen'; end if;
  if char_length(trim(coalesce(p_guest_name,''))) not between 1 and 100 or p_guest_count not between 1 and 20
    or p_units_per_guest_milli not between 0 and 5000 or char_length(coalesce(p_note,''))>200 then raise exception 'Invalid guest meal values' using errcode='22023'; end if;
  if public.meal_cutoff_passed(p_mess_id,p_meal_date,p_slot) then raise exception 'Meal cutoff has passed'; end if;
  insert into public.guest_meals(mess_id,created_by,guest_name,guest_count,meal_date,slot,units_per_guest_milli,note)
  values(p_mess_id,auth.uid(),trim(p_guest_name),p_guest_count,p_meal_date,p_slot,p_units_per_guest_milli,nullif(trim(p_note),''))
  returning id into v_id;
  return v_id;
end;
$fn$;

create or replace function public.review_meal_correction(p_request_id uuid,p_approve boolean,p_note text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.meal_correction_requests%rowtype; v_entry public.meal_entries%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.meal_correction_requests where id=p_request_id for update;
  if not found then raise exception 'Correction request not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then raise exception 'Manager permission required' using errcode='42501'; end if;
  if v.status<>'pending' then raise exception 'Correction already reviewed'; end if;
  if v.requested_by=auth.uid() then raise exception 'Requester cannot approve own correction' using errcode='42501'; end if;
  select * into v_entry from public.meal_entries where id=v.meal_entry_id for update;
  if exists(select 1 from public.month_periods where mess_id=v.mess_id and month_start=date_trunc('month',v_entry.meal_date)::date and status<>'open') then raise exception 'Accounting month is frozen'; end if;
  if char_length(coalesce(p_note,''))>500 then raise exception 'Review note too long'; end if;
  if p_approve then update public.meal_entries set units_milli=v.requested_units_milli,source='manager_correction',updated_at=now() where id=v.meal_entry_id; end if;
  update public.meal_correction_requests set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid(),reviewed_at=now(),review_note=nullif(trim(p_note),'') where id=v.id;
  return v.id;
end;
$fn$;

revoke all on function public.generate_mess_settlement(uuid,date,uuid) from public,anon;
revoke all on function public.record_settlement_payment(uuid,text) from public,anon;
grant execute on function public.generate_mess_settlement(uuid,date,uuid) to authenticated;
grant execute on function public.record_settlement_payment(uuid,text) to authenticated;
