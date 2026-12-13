-- Historical budget comparison and one-time over-budget notifications.
alter table public.budgets add column if not exists overage_notified_at timestamptz;

create or replace function public.enqueue_budget_overage_notice(
  p_mess_id uuid,p_month date,p_category text,p_actor uuid default auth.uid()
) returns boolean language plpgsql security definer set search_path=public,auth as $fn$
declare v_budget public.budgets%rowtype; v_actual bigint; v_manager record; v_sent boolean:=false;
begin
  select * into v_budget from public.budgets
  where mess_id=p_mess_id and month_start=p_month and category=p_category for update;
  if not found or v_budget.overage_notified_at is not null then return false; end if;
  select coalesce(sum(amount_paisa),0)::bigint into v_actual from public.expenses
  where mess_id=p_mess_id and status='approved' and category=p_category
    and incurred_on>=p_month and incurred_on<(p_month+interval '1 month')::date;
  if v_actual<=v_budget.planned_amount_paisa then
    if v_budget.overage_notified_at is not null then
      update public.budgets set overage_notified_at=null where id=v_budget.id;
    end if;
    return false;
  end if;
  for v_manager in
    select m.user_id from public.mess_memberships m
    where m.mess_id=p_mess_id and m.status='active' and (
      m.role='owner' or exists(select 1 from public.manager_appointments a
        where a.mess_id=m.mess_id and a.appointee_user_id=m.user_id
          and a.month_start=date_trunc('month',timezone('Asia/Dhaka',now()))::date)
    )
  loop
    perform public.insert_mess_notification(p_mess_id,v_manager.user_id,p_actor,'budget.overage',
      'Budget exceeded: '||p_category,
      'Approved spending is '||v_actual::text||' paisa against a planned '||v_budget.planned_amount_paisa::text||' paisa.',
      '/app/budget');
    v_sent:=true;
  end loop;
  update public.budgets set overage_notified_at=now() where id=v_budget.id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,p_actor,'budget.overage_notified','budget',v_budget.id::text,
    jsonb_build_object('category',p_category,'actual_paisa',v_actual,'planned_paisa',v_budget.planned_amount_paisa));
  return v_sent;
end;
$fn$;
revoke all on function public.enqueue_budget_overage_notice(uuid,date,text,uuid) from public,anon,authenticated;

create or replace function public.check_expense_budget_overage()
returns trigger language plpgsql security definer set search_path=public,auth as $fn$
begin
  if old.status is distinct from new.status and new.status='approved' then
    perform public.enqueue_budget_overage_notice(new.mess_id,date_trunc('month',new.incurred_on)::date,new.category,auth.uid());
  end if;
  return new;
end;
$fn$;
drop trigger if exists expenses_budget_overage_notice on public.expenses;
create trigger expenses_budget_overage_notice after update of status on public.expenses
for each row execute function public.check_expense_budget_overage();

create or replace function public.check_budget_plan_overage()
returns trigger language plpgsql security definer set search_path=public,auth as $fn$
begin
  perform public.enqueue_budget_overage_notice(new.mess_id,new.month_start,new.category,auth.uid());
  return new;
end;
$fn$;
drop trigger if exists budgets_overage_notice on public.budgets;
create trigger budgets_overage_notice after insert or update of planned_amount_paisa on public.budgets
for each row execute function public.check_budget_plan_overage();
