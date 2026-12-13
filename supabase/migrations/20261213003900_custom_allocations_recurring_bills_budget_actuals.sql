-- Complete custom expense allocations, recurring bill chains and budget actuals.
create table if not exists public.expense_custom_weights (
  mess_id uuid not null references public.messes(id) on delete cascade,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  weight_milli bigint not null check (weight_milli between 1 and 1000000000),
  configured_by uuid not null references auth.users(id),
  configured_at timestamptz not null default now(),
  primary key (expense_id,user_id)
);
create index if not exists expense_custom_weights_mess_idx on public.expense_custom_weights(mess_id,expense_id);
alter table public.expense_custom_weights enable row level security;
drop policy if exists expense_custom_weights_manager_read on public.expense_custom_weights;
create policy expense_custom_weights_manager_read on public.expense_custom_weights
  for select to authenticated using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
revoke all on public.expense_custom_weights from anon,authenticated;
grant select on public.expense_custom_weights to authenticated;

create or replace function public.set_expense_custom_weights(p_expense_id uuid,p_weights jsonb)
returns integer language plpgsql security definer set search_path=public,auth as $fn$
declare v public.expenses%rowtype; v_count integer; v_distinct integer; v_active integer; v_total numeric;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.expenses where id=p_expense_id for update;
  if not found or not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status<>'pending' or v.split_policy<>'custom' then raise exception 'Only pending custom-split expenses can be configured'; end if;
  if exists(select 1 from public.month_periods where mess_id=v.mess_id and month_start=date_trunc('month',v.incurred_on)::date and status<>'open') then
    raise exception 'The accounting month is frozen';
  end if;
  if jsonb_typeof(p_weights)<>'array' or jsonb_array_length(p_weights) not between 1 and 100 then
    raise exception 'Provide weights for at least one and at most 100 members';
  end if;
  select count(*),count(distinct x.user_id),coalesce(sum(x.weight_milli),0)
    into v_count,v_distinct,v_total
  from jsonb_to_recordset(p_weights) as x(user_id uuid,weight_milli bigint);
  if v_count<>v_distinct or v_count<>jsonb_array_length(p_weights) or v_total<=0 then
    raise exception 'Weights must contain unique members and positive integer weights';
  end if;
  select count(*) into v_active
  from jsonb_to_recordset(p_weights) as x(user_id uuid,weight_milli bigint)
  join public.mess_memberships mm on mm.mess_id=v.mess_id and mm.user_id=x.user_id and mm.status='active';
  if v_active<>v_count then raise exception 'Every weighted user must be an active member of this mess'; end if;
  delete from public.expense_custom_weights where expense_id=v.id;
  insert into public.expense_custom_weights(mess_id,expense_id,user_id,weight_milli,configured_by)
  select v.mess_id,v.id,x.user_id,x.weight_milli,auth.uid()
  from jsonb_to_recordset(p_weights) as x(user_id uuid,weight_milli bigint);
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(v.mess_id,auth.uid(),'finance.custom_allocation_configured','expense',v.id::text,
    jsonb_build_object('member_count',v_count,'total_weight',v_total));
  return v_count;
end;
$fn$;
revoke all on function public.set_expense_custom_weights(uuid,jsonb) from public,anon;
grant execute on function public.set_expense_custom_weights(uuid,jsonb) to authenticated;

create or replace function public.review_expense(p_expense_id uuid,p_approve boolean,p_note text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.expenses%rowtype; v_period date; v_weight_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.expenses where id=p_expense_id for update;
  if not found then raise exception 'Expense not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status<>'pending' then raise exception 'Expense is no longer pending'; end if;
  if v.submitted_by=auth.uid() then raise exception 'Maker cannot approve own expense' using errcode='42501'; end if;
  if char_length(coalesce(p_note,''))>500 then raise exception 'Decision note is too long'; end if;
  v_period:=date_trunc('month',v.incurred_on)::date;
  if p_approve and exists(select 1 from public.month_periods mp where mp.mess_id=v.mess_id and mp.month_start=v_period and mp.status<>'open') then
    raise exception 'The accounting month is frozen';
  end if;
  if p_approve and v.split_policy='custom' then
    select count(*) into v_weight_count from public.expense_custom_weights where mess_id=v.mess_id and expense_id=v.id;
    if v_weight_count=0 then raise exception 'Configure custom member weights before approval'; end if;
  end if;
  update public.expenses
    set status=case when p_approve then 'approved'::public.transaction_status else 'rejected'::public.transaction_status end,
        decided_by=auth.uid(),decided_at=now(),decision_note=nullif(trim(p_note),'')
    where id=v.id;
  if p_approve then
    insert into public.ledger_entries(mess_id,account_id,kind,amount_paisa,expense_id,period_month,description,actor_user_id)
    values(v.mess_id,v.account_id,'expense',-v.amount_paisa,v.id,v_period,v.description,auth.uid());
    with active_members as (
      select mm.user_id,
        case
          when v.split_policy='custom' then coalesce((select cw.weight_milli from public.expense_custom_weights cw where cw.expense_id=v.id and cw.user_id=mm.user_id),0)
          when v.split_policy='meal_weighted' then
            coalesce((select sum(me.units_milli)::bigint from public.meal_entries me
              where me.mess_id=v.mess_id and me.user_id=mm.user_id
                and me.meal_date>=v_period and me.meal_date<(v_period+interval '1 month')::date),0)
            + coalesce((select sum(gm.guest_count::bigint*gm.units_per_guest_milli::bigint)
              from public.guest_meals gm where gm.mess_id=v.mess_id and gm.created_by=mm.user_id
                and gm.meal_date>=v_period and gm.meal_date<(v_period+interval '1 month')::date),0)
          else 1000::bigint
        end as raw_weight
      from public.mess_memberships mm
      where mm.mess_id=v.mess_id and mm.status='active'
    ), weights as (
      select user_id,case
        when v.split_policy='meal_weighted' and sum(raw_weight) over()>0 then raw_weight
        when v.split_policy='custom' then raw_weight
        else 1000::bigint end as weight
      from active_members
      where v.split_policy<>'custom' or raw_weight>0
    ), totals as (select sum(weight)::numeric as total_weight from weights),
    shares as (
      select w.user_id,w.weight,
        floor(v.amount_paisa::numeric*w.weight/t.total_weight)::bigint as base_amount,
        mod(v.amount_paisa::numeric*w.weight,t.total_weight) as remainder
      from weights w cross join totals t where t.total_weight>0
    ), ranked as (
      select *,row_number() over(order by remainder desc,user_id) as remainder_rank,
        v.amount_paisa-sum(base_amount) over() as leftover from shares
    )
    insert into public.expense_allocations(mess_id,expense_id,user_id,allocated_paisa,allocation_weight_milli)
    select v.mess_id,v.id,user_id,base_amount+case when remainder_rank<=leftover then 1 else 0 end,weight
    from ranked;
    if not exists(select 1 from public.expense_allocations where expense_id=v.id)
       or (select sum(allocated_paisa) from public.expense_allocations where expense_id=v.id)<>v.amount_paisa then
      raise exception 'Expense allocation did not reconcile to the approved amount';
    end if;
  end if;
  return v.id;
end;
$fn$;
revoke all on function public.review_expense(uuid,boolean,text) from public,anon;
grant execute on function public.review_expense(uuid,boolean,text) to authenticated;

-- Actual spend is derived only from approved expenses and remains protected by underlying RLS.
create or replace view public.budget_actuals with (security_invoker=true) as
select mess_id,date_trunc('month',incurred_on)::date as month_start,category,sum(amount_paisa)::bigint as actual_amount_paisa
from public.expenses where status='approved'
group by mess_id,date_trunc('month',incurred_on)::date,category;
grant select on public.budget_actuals to authenticated;

-- Recurring reminders form an auditable chain. A paid occurrence creates exactly one next occurrence.
alter table public.bill_reminders
  add column if not exists recurrence_frequency text not null default 'none'
    check (recurrence_frequency in ('none','monthly','quarterly','yearly')),
  add column if not exists recurrence_until date,
  add column if not exists recurrence_root_id uuid;
create unique index if not exists bill_reminders_recurring_occurrence_unique
  on public.bill_reminders(recurrence_root_id,due_at) where recurrence_root_id is not null;
create index if not exists bill_reminders_pending_due_idx on public.bill_reminders(mess_id,due_at) where status='pending';

create or replace function public.create_next_recurring_bill()
returns trigger language plpgsql security definer set search_path=public as $fn$
declare v_next timestamptz; v_root uuid;
begin
  if old.status='pending' and new.status='paid' and new.recurrence_frequency<>'none' then
    v_next:=case new.recurrence_frequency
      when 'monthly' then new.due_at+interval '1 month'
      when 'quarterly' then new.due_at+interval '3 months'
      when 'yearly' then new.due_at+interval '1 year'
      else null end;
    v_root:=coalesce(new.recurrence_root_id,new.id);
    if v_next is not null and (new.recurrence_until is null or (v_next at time zone 'Asia/Dhaka')::date<=new.recurrence_until) then
      insert into public.bill_reminders(mess_id,title,amount_paisa,due_at,assigned_to,status,created_by,recurrence_frequency,recurrence_until,recurrence_root_id)
      values(new.mess_id,new.title,new.amount_paisa,v_next,new.assigned_to,'pending',new.created_by,new.recurrence_frequency,new.recurrence_until,v_root)
      on conflict(recurrence_root_id,due_at) where recurrence_root_id is not null do nothing;
      if new.assigned_to is not null then
        perform public.insert_mess_notification(new.mess_id,new.assigned_to,new.created_by,'bill.recurring_created',
          'Next bill scheduled: '||new.title,'The next recurring bill reminder has been created.','/app/bills');
      end if;
    end if;
  end if;
  return new;
end;
$fn$;
drop trigger if exists bill_reminder_recurring_next on public.bill_reminders;
create trigger bill_reminder_recurring_next after update of status on public.bill_reminders
for each row execute function public.create_next_recurring_bill();

alter table public.bill_reminders add column if not exists due_notification_sent_at timestamptz;
create or replace function public.enqueue_due_bill_notifications()
returns integer language plpgsql security definer set search_path=public,auth as $fn$
declare v_bill record; v_manager record; v_count integer:=0;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  for v_bill in
    select * from public.bill_reminders
    where status='pending' and due_at<=now() and due_notification_sent_at is null
    order by due_at for update skip locked limit 200
  loop
    if v_bill.assigned_to is not null then
      perform public.insert_mess_notification(v_bill.mess_id,v_bill.assigned_to,null,'bill.due',
        'Bill due: '||v_bill.title,'This bill reminder is due.','/app/bills');
    else
      for v_manager in
        select m.user_id from public.mess_memberships m
        where m.mess_id=v_bill.mess_id and m.status='active' and (
          m.role='owner' or exists(select 1 from public.manager_appointments a
            where a.mess_id=m.mess_id and a.appointee_user_id=m.user_id
              and a.month_start=date_trunc('month',timezone('Asia/Dhaka',now()))::date)
        )
      loop
        perform public.insert_mess_notification(v_bill.mess_id,v_manager.user_id,null,'bill.due',
          'Bill due: '||v_bill.title,'This bill reminder is due.','/app/bills');
      end loop;
    end if;
    update public.bill_reminders set due_notification_sent_at=now() where id=v_bill.id;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$fn$;
revoke all on function public.enqueue_due_bill_notifications() from public,anon,authenticated;
grant execute on function public.enqueue_due_bill_notifications() to service_role;
