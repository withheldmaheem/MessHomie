-- Configurable weekly meal patterns, cutoff enforcement, guest meals and correction workflow.
alter table public.mess_settings
  add column if not exists breakfast_at time not null default '08:00',
  add column if not exists lunch_at time not null default '13:00',
  add column if not exists dinner_at time not null default '20:00';

create table public.meal_pattern_rules (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null,
  pattern_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  slot public.meal_slot not null,
  units_milli integer not null default 1000 check (units_milli between 0 and 5000),
  created_at timestamptz not null default now(),
  foreign key (pattern_id,mess_id) references public.meal_patterns(id,mess_id) on delete cascade,
  unique(pattern_id,weekday,slot)
);
alter table public.meal_pattern_rules enable row level security;
create policy meal_pattern_rules_member_select on public.meal_pattern_rules
  for select to authenticated using (public.is_mess_member(mess_id));
create policy meal_pattern_rules_manager_write on public.meal_pattern_rules
  for all to authenticated using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
  with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create table public.guest_meals (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  guest_name text not null check (char_length(trim(guest_name)) between 1 and 100),
  guest_count smallint not null default 1 check (guest_count between 1 and 20),
  meal_date date not null,
  slot public.meal_slot not null,
  units_per_guest_milli integer not null default 1000 check (units_per_guest_milli between 0 and 5000),
  note text,
  created_at timestamptz not null default now()
);
alter table public.guest_meals enable row level security;
create policy guest_meals_member_select on public.guest_meals
  for select to authenticated using (public.is_mess_member(mess_id));
create policy guest_meals_member_insert on public.guest_meals
  for insert to authenticated with check (public.is_mess_member(mess_id) and created_by=auth.uid());
create policy guest_meals_manager_update on public.guest_meals
  for update to authenticated using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
  with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create table public.meal_correction_requests (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  meal_entry_id uuid not null references public.meal_entries(id) on delete cascade,
  requested_by uuid not null references auth.users(id),
  requested_units_milli integer not null check (requested_units_milli between 0 and 5000),
  reason text not null check (char_length(trim(reason)) between 5 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  check (reviewed_by is null or reviewed_by <> requested_by)
);
alter table public.meal_correction_requests enable row level security;
create policy meal_corrections_member_select on public.meal_correction_requests
  for select to authenticated using (
    public.is_mess_member(mess_id) and
    (requested_by=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
  );
create policy meal_corrections_member_insert on public.meal_correction_requests
  for insert to authenticated with check (
    public.is_mess_member(mess_id) and requested_by=auth.uid() and status='pending'
  );

create or replace function public.meal_cutoff_passed(p_mess_id uuid,p_meal_date date,p_slot public.meal_slot)
returns boolean language plpgsql stable security definer set search_path=public as $fn$
declare v_cutoff integer; v_meal_time time; v_meal_at timestamptz;
begin
  select meal_cutoff_minutes,
    case p_slot when 'breakfast' then breakfast_at when 'lunch' then lunch_at else dinner_at end
  into v_cutoff,v_meal_time from public.mess_settings where mess_id=p_mess_id;
  v_cutoff := coalesce(v_cutoff,0);
  v_meal_at := (p_meal_date + coalesce(v_meal_time,case p_slot when 'breakfast' then time '08:00' when 'lunch' then time '13:00' else time '20:00' end)) at time zone 'Asia/Dhaka';
  return now() > v_meal_at - make_interval(mins=>v_cutoff);
end;
$fn$;

create or replace function public.save_meal_entry(
  p_mess_id uuid,p_meal_date date,p_slot public.meal_slot,p_units_milli integer,p_note text default null
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid; v_user uuid := auth.uid();
begin
  if v_user is null or not public.is_mess_member(p_mess_id) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  if p_units_milli not between 0 and 5000 or char_length(coalesce(p_note,''))>200 then raise exception 'Invalid meal values' using errcode='22023'; end if;
  if public.meal_cutoff_passed(p_mess_id,p_meal_date,p_slot) then raise exception 'Meal cutoff has passed' using errcode='P0001'; end if;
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
  if char_length(trim(coalesce(p_guest_name,''))) not between 1 and 100
    or p_guest_count not between 1 and 20 or p_units_per_guest_milli not between 0 and 5000
    or char_length(coalesce(p_note,''))>200 then raise exception 'Invalid guest meal values' using errcode='22023'; end if;
  if public.meal_cutoff_passed(p_mess_id,p_meal_date,p_slot) then raise exception 'Meal cutoff has passed' using errcode='P0001'; end if;
  insert into public.guest_meals(mess_id,created_by,guest_name,guest_count,meal_date,slot,units_per_guest_milli,note)
  values(p_mess_id,auth.uid(),trim(p_guest_name),p_guest_count,p_meal_date,p_slot,p_units_per_guest_milli,nullif(trim(p_note),''))
  returning id into v_id;
  return v_id;
end;
$fn$;

create or replace function public.request_meal_correction(p_meal_entry_id uuid,p_requested_units_milli integer,p_reason text)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_entry public.meal_entries%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v_entry from public.meal_entries where id=p_meal_entry_id for update;
  if not found or not public.is_mess_member(v_entry.mess_id) then raise exception 'Meal entry unavailable' using errcode='42501'; end if;
  if v_entry.user_id<>auth.uid() and not public.has_mess_role(v_entry.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Only the member or a manager may request a correction' using errcode='42501';
  end if;
  if p_requested_units_milli not between 0 and 5000 or char_length(trim(coalesce(p_reason,''))) not between 5 and 500 then
    raise exception 'Invalid correction details' using errcode='22023';
  end if;
  insert into public.meal_correction_requests(mess_id,meal_entry_id,requested_by,requested_units_milli,reason)
  values(v_entry.mess_id,v_entry.id,auth.uid(),p_requested_units_milli,trim(p_reason)) returning id into v_id;
  return v_id;
end;
$fn$;

create or replace function public.review_meal_correction(p_request_id uuid,p_approve boolean,p_note text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.meal_correction_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.meal_correction_requests where id=p_request_id for update;
  if not found then raise exception 'Correction request not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status<>'pending' then raise exception 'Correction already reviewed'; end if;
  if v.requested_by=auth.uid() then raise exception 'Requester cannot approve own correction' using errcode='42501'; end if;
  if char_length(coalesce(p_note,''))>500 then raise exception 'Review note too long'; end if;
  if p_approve then
    update public.meal_entries set units_milli=v.requested_units_milli,source='manager_correction',updated_at=now()
    where id=v.meal_entry_id and mess_id=v.mess_id;
  end if;
  update public.meal_correction_requests set status=case when p_approve then 'approved' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_note=nullif(trim(p_note),'') where id=v.id;
  return v.id;
end;
$fn$;

revoke all on function public.meal_cutoff_passed(uuid,date,public.meal_slot) from public,anon;
revoke all on function public.save_meal_entry(uuid,date,public.meal_slot,integer,text) from public,anon;
revoke all on function public.submit_guest_meal(uuid,text,smallint,date,public.meal_slot,integer,text) from public,anon;
revoke all on function public.request_meal_correction(uuid,integer,text) from public,anon;
revoke all on function public.review_meal_correction(uuid,boolean,text) from public,anon;
grant execute on function public.save_meal_entry(uuid,date,public.meal_slot,integer,text) to authenticated;
grant execute on function public.submit_guest_meal(uuid,text,smallint,date,public.meal_slot,integer,text) to authenticated;
grant execute on function public.request_meal_correction(uuid,integer,text) to authenticated;
grant execute on function public.review_meal_correction(uuid,boolean,text) to authenticated;
