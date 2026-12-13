-- Ensure every tenant has settings and expose the configurable meal cutoff schedule.
insert into public.mess_settings(mess_id)
select id from public.messes on conflict(mess_id) do nothing;

create or replace function public.provision_mess_settings()
returns trigger language plpgsql security definer set search_path=public as $fn$
begin
  insert into public.mess_settings(mess_id) values(new.id) on conflict(mess_id) do nothing;
  return new;
end;
$fn$;
drop trigger if exists mess_settings_after_create on public.messes;
create trigger mess_settings_after_create after insert on public.messes
for each row execute function public.provision_mess_settings();

create or replace function public.update_mess_meal_settings(
  p_mess_id uuid,p_default_breakfast boolean,p_default_lunch boolean,p_default_dinner boolean,
  p_cutoff_minutes integer,p_breakfast_at time,p_lunch_at time,p_dinner_at time
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if p_cutoff_minutes not between 0 and 1440 then raise exception 'Cutoff must be between 0 and 1440 minutes'; end if;
  insert into public.mess_settings(mess_id,default_breakfast,default_lunch,default_dinner,meal_cutoff_minutes,breakfast_at,lunch_at,dinner_at)
  values(p_mess_id,p_default_breakfast,p_default_lunch,p_default_dinner,p_cutoff_minutes,p_breakfast_at,p_lunch_at,p_dinner_at)
  on conflict(mess_id) do update set default_breakfast=excluded.default_breakfast,default_lunch=excluded.default_lunch,
    default_dinner=excluded.default_dinner,meal_cutoff_minutes=excluded.meal_cutoff_minutes,
    breakfast_at=excluded.breakfast_at,lunch_at=excluded.lunch_at,dinner_at=excluded.dinner_at,updated_at=now();
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,details)
  values(p_mess_id,auth.uid(),'meal.settings_updated','mess_settings',jsonb_build_object('cutoff_minutes',p_cutoff_minutes));
  return p_mess_id;
end;
$fn$;
revoke all on function public.update_mess_meal_settings(uuid,boolean,boolean,boolean,integer,time,time,time) from public,anon;
grant execute on function public.update_mess_meal_settings(uuid,boolean,boolean,boolean,integer,time,time,time) to authenticated;
