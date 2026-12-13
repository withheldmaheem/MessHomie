-- Financial posting is server-controlled. Clients may submit drafts but cannot post to the ledger.
revoke insert, update, delete on public.ledger_entries from anon, authenticated;
revoke update on public.expenses, public.deposits from anon, authenticated;

create or replace function public.review_expense(
  p_expense_id uuid,
  p_approve boolean,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v public.expenses%rowtype;
  v_period date;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.expenses where id=p_expense_id for update;
  if not found then raise exception 'Expense not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status <> 'pending' then raise exception 'Expense is no longer pending'; end if;
  if v.submitted_by = auth.uid() then raise exception 'Maker cannot approve own expense' using errcode='42501'; end if;
  if char_length(coalesce(p_note,'')) > 500 then raise exception 'Decision note is too long'; end if;

  v_period := date_trunc('month',v.incurred_on)::date;
  if p_approve and exists (
    select 1 from public.month_periods mp
    where mp.mess_id=v.mess_id and mp.month_start=v_period and mp.status <> 'open'
  ) then raise exception 'The accounting month is frozen'; end if;

  update public.expenses
  set status=case when p_approve then 'approved'::public.transaction_status else 'rejected'::public.transaction_status end,
      decided_by=auth.uid(), decided_at=now(), decision_note=nullif(trim(p_note),'')
  where id=v.id;

  if p_approve then
    if v.split_policy='custom' then raise exception 'Custom allocation requires configured member weights'; end if;
    insert into public.ledger_entries(mess_id,account_id,kind,amount_paisa,expense_id,period_month,description,actor_user_id)
    values(v.mess_id,v.account_id,'expense',-v.amount_paisa,v.id,v_period,v.description,auth.uid());

    with active_members as (
      select mm.user_id,
        case
          when v.split_policy='meal_weighted' then coalesce((
            select sum(me.units_milli)::bigint from public.meal_entries me
            where me.mess_id=v.mess_id and me.user_id=mm.user_id
              and me.meal_date >= v_period and me.meal_date < (v_period + interval '1 month')::date
          ),0)
          else 1000::bigint
        end as raw_weight
      from public.mess_memberships mm
      where mm.mess_id=v.mess_id and mm.status='active'
    ), weights as (
      select user_id,
        case when v.split_policy='meal_weighted' and sum(raw_weight) over () > 0
          then raw_weight else 1000::bigint end as weight
      from active_members
    ), totals as (
      select sum(weight)::numeric as total_weight from weights
    ), shares as (
      select w.user_id,w.weight,
        floor(v.amount_paisa::numeric*w.weight/t.total_weight)::bigint as base_amount,
        mod(v.amount_paisa::numeric*w.weight,t.total_weight) as remainder
      from weights w cross join totals t
      where t.total_weight > 0
    ), ranked as (
      select *, row_number() over(order by remainder desc,user_id) as remainder_rank,
        v.amount_paisa - sum(base_amount) over() as leftover
      from shares
    )
    insert into public.expense_allocations(mess_id,expense_id,user_id,allocated_paisa,allocation_weight_milli)
    select v.mess_id,v.id,user_id,base_amount + case when remainder_rank <= leftover then 1 else 0 end,weight
    from ranked;
  end if;
  return v.id;
end;
$$;

create or replace function public.review_deposit(
  p_deposit_id uuid,
  p_approve boolean,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v public.deposits%rowtype;
  v_period date;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.deposits where id=p_deposit_id for update;
  if not found then raise exception 'Deposit not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status <> 'pending' then raise exception 'Deposit is no longer pending'; end if;
  if v.submitted_by = auth.uid() then raise exception 'Maker cannot approve own deposit' using errcode='42501'; end if;
  if char_length(coalesce(p_note,'')) > 500 then raise exception 'Decision note is too long'; end if;
  v_period := date_trunc('month',v.received_on)::date;
  if p_approve and exists (
    select 1 from public.month_periods mp
    where mp.mess_id=v.mess_id and mp.month_start=v_period and mp.status <> 'open'
  ) then raise exception 'The accounting month is frozen'; end if;

  update public.deposits
  set status=case when p_approve then 'approved'::public.transaction_status else 'rejected'::public.transaction_status end,
      decided_by=auth.uid(), decided_at=now(), decision_note=nullif(trim(p_note),'')
  where id=v.id;

  if p_approve then
    insert into public.ledger_entries(mess_id,account_id,kind,amount_paisa,deposit_id,period_month,description,actor_user_id)
    values(v.mess_id,v.account_id,'deposit',v.amount_paisa,v.id,v_period,
      coalesce(nullif(trim(v.reference),''),'Member deposit'),auth.uid());
  end if;
  return v.id;
end;
$$;

create or replace function public.reverse_ledger_entry(p_entry_id bigint,p_reason text)
returns bigint
language plpgsql security definer
set search_path=public,auth
as $$
declare v public.ledger_entries%rowtype; v_new_id bigint;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if char_length(trim(coalesce(p_reason,''))) not between 5 and 300 then raise exception 'A 5–300 character reason is required'; end if;
  select * into v from public.ledger_entries where id=p_entry_id for update;
  if not found then raise exception 'Ledger entry not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if exists(select 1 from public.ledger_entries where reverses_entry_id=v.id) then raise exception 'Entry already reversed'; end if;
  insert into public.ledger_entries(mess_id,account_id,kind,amount_paisa,reverses_entry_id,period_month,description,actor_user_id)
  values(v.mess_id,v.account_id,'reversal',-v.amount_paisa,v.id,v.period_month,'Reversal: '||trim(p_reason),auth.uid())
  returning id into v_new_id;
  return v_new_id;
end;
$$;

create or replace function public.freeze_mess_month(p_mess_id uuid,p_month date)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare v_id uuid;
begin
  if not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then raise exception 'Owner permission required' using errcode='42501'; end if;
  if p_month <> date_trunc('month',p_month)::date then raise exception 'Month must be the first day'; end if;
  insert into public.month_periods(mess_id,month_start) values(p_mess_id,p_month)
  on conflict(mess_id,month_start) do nothing;
  select id into v_id from public.month_periods where mess_id=p_mess_id and month_start=p_month for update;
  update public.month_periods set status='frozen',frozen_by=auth.uid(),frozen_at=now()
  where id=v_id and status='open';
  if not found then raise exception 'Month is already frozen or settled'; end if;
  return v_id;
end;
$$;

create or replace function public.reopen_mess_month(p_mess_id uuid,p_month date,p_reason text)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare v_id uuid;
begin
  if not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then raise exception 'Owner permission required' using errcode='42501'; end if;
  if char_length(trim(coalesce(p_reason,''))) not between 10 and 500 then raise exception 'A 10–500 character reason is required'; end if;
  select id into v_id from public.month_periods where mess_id=p_mess_id and month_start=p_month for update;
  if not found or (select status from public.month_periods where id=v_id) <> 'frozen' then raise exception 'Only a frozen month can be reopened'; end if;
  update public.month_periods set status='open',reopened_by=auth.uid(),reopened_at=now(),reopen_reason=trim(p_reason) where id=v_id;
  return v_id;
end;
$$;

revoke all on function public.review_expense(uuid,boolean,text) from public,anon;
revoke all on function public.review_deposit(uuid,boolean,text) from public,anon;
revoke all on function public.reverse_ledger_entry(bigint,text) from public,anon;
revoke all on function public.freeze_mess_month(uuid,date) from public,anon;
revoke all on function public.reopen_mess_month(uuid,date,text) from public,anon;
grant execute on function public.review_expense(uuid,boolean,text) to authenticated;
grant execute on function public.review_deposit(uuid,boolean,text) to authenticated;
grant execute on function public.reverse_ledger_entry(bigint,text) to authenticated;
grant execute on function public.freeze_mess_month(uuid,date) to authenticated;
grant execute on function public.reopen_mess_month(uuid,date,text) to authenticated;
