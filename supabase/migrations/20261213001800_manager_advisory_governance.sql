-- Validated member nominations and optional advisory voting. Owner appointment remains authoritative.
revoke insert on public.manager_nominations,public.manager_votes from authenticated;
drop policy if exists nominations_member_create on public.manager_nominations;
drop policy if exists votes_member_cast on public.manager_votes;

create or replace function public.submit_manager_nomination(
  p_mess_id uuid,p_month_start date,p_nominee_user_id uuid,p_recommendation text default null
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.is_mess_member(p_mess_id) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  if p_month_start is null or p_month_start<>date_trunc('month',p_month_start)::date then raise exception 'Month must be the first day'; end if;
  if char_length(coalesce(p_recommendation,''))>500 then raise exception 'Recommendation too long'; end if;
  if not exists(select 1 from public.mess_memberships where mess_id=p_mess_id and user_id=p_nominee_user_id and status='active' and role<>'owner') then
    raise exception 'Nominee must be an active non-owner member';
  end if;
  insert into public.manager_nominations(mess_id,month_start,nominee_user_id,nominated_by,recommendation)
  values(p_mess_id,p_month_start,p_nominee_user_id,auth.uid(),nullif(trim(p_recommendation),'')) on conflict do nothing
  returning id into v_id;
  if v_id is null then select id into v_id from public.manager_nominations where mess_id=p_mess_id and month_start=p_month_start and nominee_user_id=p_nominee_user_id and nominated_by=auth.uid(); end if;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'manager.nominated','manager_nomination',v_id::text,jsonb_build_object('month_start',p_month_start,'nominee_user_id',p_nominee_user_id));
  return v_id;
end;
$fn$;

create or replace function public.cast_manager_advisory_vote(p_mess_id uuid,p_month_start date,p_nominee_user_id uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_id uuid;
begin
  if auth.uid() is null or not public.is_mess_member(p_mess_id) then raise exception 'Active mess membership required' using errcode='42501'; end if;
  if p_month_start is null or p_month_start<>date_trunc('month',p_month_start)::date then raise exception 'Month must be the first day'; end if;
  if not exists(select 1 from public.manager_nominations where mess_id=p_mess_id and month_start=p_month_start and nominee_user_id=p_nominee_user_id) then
    raise exception 'Vote only for a nominated candidate';
  end if;
  insert into public.manager_votes(mess_id,month_start,voter_user_id,nominee_user_id)
  values(p_mess_id,p_month_start,auth.uid(),p_nominee_user_id)
  on conflict(mess_id,month_start,voter_user_id) do update set nominee_user_id=excluded.nominee_user_id,created_at=now()
  returning id into v_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'manager.vote_cast','manager_vote',v_id::text,jsonb_build_object('month_start',p_month_start,'nominee_user_id',p_nominee_user_id));
  return v_id;
end;
$fn$;

create or replace function public.require_advisory_vote_for_appointment()
returns trigger language plpgsql set search_path=public as $fn$
begin
  if new.appointment_mode='after_vote' then
    if not exists(select 1 from public.manager_nominations n where n.mess_id=new.mess_id and n.month_start=new.month_start and n.nominee_user_id=new.appointee_user_id)
       or not exists(select 1 from public.manager_votes v where v.mess_id=new.mess_id and v.month_start=new.month_start and v.nominee_user_id=new.appointee_user_id) then
      raise exception 'After-vote appointment requires a nominated candidate with advisory votes';
    end if;
  end if;
  return new;
end;
$fn$;
drop trigger if exists manager_appointment_advisory_vote_guard on public.manager_appointments;
create trigger manager_appointment_advisory_vote_guard before insert or update on public.manager_appointments
for each row execute function public.require_advisory_vote_for_appointment();

revoke all on function public.submit_manager_nomination(uuid,date,uuid,text) from public,anon;
revoke all on function public.cast_manager_advisory_vote(uuid,date,uuid) from public,anon;
grant execute on function public.submit_manager_nomination(uuid,date,uuid,text) to authenticated;
grant execute on function public.cast_manager_advisory_vote(uuid,date,uuid) to authenticated;
