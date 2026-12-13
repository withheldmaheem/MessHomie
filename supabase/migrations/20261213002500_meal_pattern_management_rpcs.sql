-- Atomic pattern creation/default selection and per-weekday rule upsert.
create or replace function public.create_meal_pattern(
  p_mess_id uuid,p_name text,p_breakfast boolean,p_lunch boolean,p_dinner boolean,p_is_default boolean default false
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if char_length(trim(coalesce(p_name,''))) not between 2 and 80 then raise exception 'Pattern name must be 2–80 characters'; end if;
  if p_is_default then update public.meal_patterns set is_default=false where mess_id=p_mess_id and is_default=true; end if;
  insert into public.meal_patterns(mess_id,name,breakfast,lunch,dinner,is_default,created_by)
  values(p_mess_id,trim(p_name),p_breakfast,p_lunch,p_dinner,p_is_default,auth.uid()) returning id into v_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'meal.pattern_created','meal_pattern',v_id::text,jsonb_build_object('name',trim(p_name),'default',p_is_default));
  return v_id;
end;
$fn$;

create or replace function public.save_meal_pattern_rule(
  p_mess_id uuid,p_pattern_id uuid,p_weekday smallint,p_slot public.meal_slot,p_units_milli integer
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if p_weekday not between 0 and 6 or p_units_milli not between 0 and 5000 then raise exception 'Invalid weekday or units'; end if;
  if not exists(select 1 from public.meal_patterns where id=p_pattern_id and mess_id=p_mess_id) then raise exception 'Pattern not found'; end if;
  insert into public.meal_pattern_rules(mess_id,pattern_id,weekday,slot,units_milli)
  values(p_mess_id,p_pattern_id,p_weekday,p_slot,p_units_milli)
  on conflict(pattern_id,weekday,slot) do update set units_milli=excluded.units_milli
  returning id into v_id;
  return v_id;
end;
$fn$;
revoke all on function public.create_meal_pattern(uuid,text,boolean,boolean,boolean,boolean) from public,anon;
revoke all on function public.save_meal_pattern_rule(uuid,uuid,smallint,public.meal_slot,integer) from public,anon;
grant execute on function public.create_meal_pattern(uuid,text,boolean,boolean,boolean,boolean) to authenticated;
grant execute on function public.save_meal_pattern_rule(uuid,uuid,smallint,public.meal_slot,integer) to authenticated;
