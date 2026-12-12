-- Member-specific pattern assignments and safe pattern application (manual entries are never overwritten).
create table public.meal_pattern_assignments (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  pattern_id uuid not null,
  start_date date not null,
  end_date date,
  assigned_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(pattern_id,mess_id) references public.meal_patterns(id,mess_id) on delete cascade,
  foreign key(mess_id,user_id) references public.mess_memberships(mess_id,user_id) on delete cascade,
  check(end_date is null or end_date>=start_date)
);
alter table public.meal_pattern_assignments enable row level security;
create policy meal_pattern_assignments_member_read on public.meal_pattern_assignments
  for select to authenticated using (
    public.is_mess_member(mess_id) and
    (user_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
  );
create policy meal_pattern_assignments_manager_write on public.meal_pattern_assignments
  for all to authenticated using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
  with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create or replace function public.assign_meal_pattern(
  p_mess_id uuid,p_user_id uuid,p_pattern_id uuid,p_start_date date,p_end_date date default null
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.has_mess_role(p_mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if p_end_date is not null and p_end_date<p_start_date then raise exception 'End date must not precede start date'; end if;
  if not exists(select 1 from public.mess_memberships where mess_id=p_mess_id and user_id=p_user_id and status='active') then
    raise exception 'Pattern target must be an active member';
  end if;
  if not exists(select 1 from public.meal_patterns where id=p_pattern_id and mess_id=p_mess_id) then raise exception 'Pattern not found'; end if;
  insert into public.meal_pattern_assignments(mess_id,user_id,pattern_id,start_date,end_date,assigned_by)
  values(p_mess_id,p_user_id,p_pattern_id,p_start_date,p_end_date,auth.uid()) returning id into v_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'meal.pattern_assigned','meal_pattern_assignment',v_id::text,jsonb_build_object('user_id',p_user_id,'pattern_id',p_pattern_id));
  return v_id;
end;
$fn$;

create or replace function public.apply_meal_pattern(p_mess_id uuid,p_meal_date date)
returns integer language plpgsql security definer set search_path=public,auth as $fn$
declare
  v_user uuid:=auth.uid();
  v_pattern public.meal_patterns%rowtype;
  v_settings public.mess_settings%rowtype;
  v_rule record;
  v_count integer:=0;
  v_rows integer;
begin
  if v_user is null or not public.is_mess_member(p_mess_id) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  if exists(select 1 from public.month_periods where mess_id=p_mess_id and month_start=date_trunc('month',p_meal_date)::date and status<>'open') then
    raise exception 'Accounting month is frozen';
  end if;
  select mp.* into v_pattern
  from public.meal_pattern_assignments a join public.meal_patterns mp on mp.id=a.pattern_id and mp.mess_id=a.mess_id
  where a.mess_id=p_mess_id and a.user_id=v_user and a.start_date<=p_meal_date and (a.end_date is null or a.end_date>=p_meal_date)
  order by a.start_date desc limit 1;
  if not found then
    select * into v_pattern from public.meal_patterns where mess_id=p_mess_id and is_default=true limit 1;
  end if;
  select * into v_settings from public.mess_settings where mess_id=p_mess_id;
  if not found then raise exception 'Mess meal settings are not configured'; end if;

  if v_pattern.id is null then
    for v_rule in select slot,enabled from (values
      ('breakfast'::public.meal_slot,v_settings.default_breakfast),
      ('lunch'::public.meal_slot,v_settings.default_lunch),
      ('dinner'::public.meal_slot,v_settings.default_dinner)
    ) as defaults(slot,enabled) where enabled loop
      if not public.meal_cutoff_passed(p_mess_id,p_meal_date,v_rule.slot) then
        insert into public.meal_entries(mess_id,user_id,meal_date,slot,units_milli,source,recorded_by)
        values(p_mess_id,v_user,p_meal_date,v_rule.slot,1000,'pattern',v_user)
        on conflict(mess_id,user_id,meal_date,slot) do nothing;
        get diagnostics v_rows=row_count; v_count:=v_count+v_rows;
      end if;
    end loop;
  else
    for v_rule in select slot,units_milli from public.meal_pattern_rules
      where mess_id=p_mess_id and pattern_id=v_pattern.id and weekday=extract(dow from p_meal_date)::smallint
    loop
      if not public.meal_cutoff_passed(p_mess_id,p_meal_date,v_rule.slot) then
        insert into public.meal_entries(mess_id,user_id,meal_date,slot,units_milli,source,recorded_by)
        values(p_mess_id,v_user,p_meal_date,v_rule.slot,v_rule.units_milli,'pattern',v_user)
        on conflict(mess_id,user_id,meal_date,slot) do nothing;
        get diagnostics v_rows=row_count; v_count:=v_count+v_rows;
      end if;
    end loop;
    if not exists(select 1 from public.meal_pattern_rules where mess_id=p_mess_id and pattern_id=v_pattern.id and weekday=extract(dow from p_meal_date)::smallint) then
      for v_rule in select slot,enabled from (values
        ('breakfast'::public.meal_slot,v_pattern.breakfast),
        ('lunch'::public.meal_slot,v_pattern.lunch),
        ('dinner'::public.meal_slot,v_pattern.dinner)
      ) as defaults(slot,enabled) where enabled loop
        if not public.meal_cutoff_passed(p_mess_id,p_meal_date,v_rule.slot) then
          insert into public.meal_entries(mess_id,user_id,meal_date,slot,units_milli,source,recorded_by)
          values(p_mess_id,v_user,p_meal_date,v_rule.slot,1000,'pattern',v_user)
          on conflict(mess_id,user_id,meal_date,slot) do nothing;
          get diagnostics v_rows=row_count; v_count:=v_count+v_rows;
        end if;
      end loop;
    end if;
  end if;
  return v_count;
end;
$fn$;

revoke all on function public.assign_meal_pattern(uuid,uuid,uuid,date,date) from public,anon;
revoke all on function public.apply_meal_pattern(uuid,date) from public,anon;
grant execute on function public.assign_meal_pattern(uuid,uuid,uuid,date,date) to authenticated;
grant execute on function public.apply_meal_pattern(uuid,date) to authenticated;
