-- Meal rows must not be reassigned across users or tenants through an upsert.
drop policy if exists "meal_entries_member_update" on public.meal_entries;
create policy "meal_entries_member_update" on public.meal_entries for update to authenticated
using (
  public.is_mess_member(mess_id)
  and (user_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
)
with check (
  public.is_mess_member(mess_id)
  and (user_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);

create or replace function public.guard_meal_entry_identity()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  if new.mess_id<>old.mess_id or new.user_id<>old.user_id or new.recorded_by<>old.recorded_by then
    raise exception 'Meal entry tenant, member and recorder are immutable' using errcode='42501';
  end if;
  if not public.has_mess_role(old.mess_id,array['owner','first_manager','second_manager']::public.mess_role[])
     and old.user_id<>auth.uid() then
    raise exception 'Members may edit only their own meal entries' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger meal_entry_identity_guard before update on public.meal_entries
for each row execute function public.guard_meal_entry_identity();
