-- Force sensitive state changes through validated SECURITY DEFINER RPCs, not direct PostgREST writes.
revoke insert,update,delete on public.meal_entries from anon,authenticated;
revoke insert,update,delete on public.guest_meals from anon,authenticated;
revoke insert,update,delete on public.meal_correction_requests from anon,authenticated;
revoke insert,update,delete on public.meal_patterns from anon,authenticated;
revoke insert,update,delete on public.meal_pattern_rules from anon,authenticated;
revoke insert,update,delete on public.meal_pattern_assignments from anon,authenticated;
revoke insert,update,delete on public.mess_settings from anon,authenticated;
revoke insert,update,delete on public.expense_allocations from anon,authenticated;
revoke insert,update,delete on public.month_periods from anon,authenticated;
revoke insert,update,delete on public.settlements from anon,authenticated;
revoke insert,update,delete on public.settlement_transfers from anon,authenticated;
revoke insert,update,delete on public.manager_appointments from anon,authenticated;
revoke insert,update,delete on public.manager_nominations from anon,authenticated;
revoke insert,update,delete on public.manager_votes from anon,authenticated;
revoke update on public.mess_memberships from anon,authenticated;
revoke update on public.bazar_lists from anon,authenticated;
revoke update on public.bazar_items from anon,authenticated;
revoke update,delete on public.ocr_receipt_drafts from anon,authenticated;
revoke update on public.notifications from anon,authenticated;
grant select on public.meal_entries,public.guest_meals,public.meal_correction_requests,
  public.meal_patterns,public.meal_pattern_rules,public.meal_pattern_assignments,
  public.mess_settings,public.expense_allocations,public.month_periods,public.settlements,
  public.settlement_transfers,public.manager_appointments,public.manager_nominations,
  public.manager_votes,public.bazar_lists,public.bazar_items,public.ocr_receipt_drafts,
  public.notifications to authenticated;
grant insert on public.bazar_lists,public.bazar_items,public.bazar_receipts,public.ocr_receipt_drafts to authenticated;
grant update(read_at) on public.notifications to authenticated;

create or replace function public.guard_meal_correction_month()
returns trigger language plpgsql set search_path=public as $fn$
declare v_meal_date date;
begin
  select meal_date into v_meal_date from public.meal_entries where id=new.meal_entry_id and mess_id=new.mess_id;
  if v_meal_date is null then raise exception 'Meal entry not found'; end if;
  if exists(select 1 from public.month_periods where mess_id=new.mess_id and month_start=date_trunc('month',v_meal_date)::date and status<>'open') then
    raise exception 'Accounting month is frozen';
  end if;
  return new;
end;
$fn$;
drop trigger if exists meal_correction_month_guard on public.meal_correction_requests;
create trigger meal_correction_month_guard before insert on public.meal_correction_requests
for each row execute function public.guard_meal_correction_month();
