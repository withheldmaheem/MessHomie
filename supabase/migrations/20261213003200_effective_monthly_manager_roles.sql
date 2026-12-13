-- Manager authority is effective only for the appointed Dhaka calendar month.
create or replace function public.has_mess_role(p_mess_id uuid,p_roles public.mess_role[])
returns boolean language sql stable security definer set search_path=public,auth as $fn$
  select
    exists(select 1 from public.mess_memberships mm
      where mm.mess_id=p_mess_id and mm.user_id=auth.uid() and mm.status='active'
        and mm.role='owner' and 'owner'=any(p_roles))
    or exists(select 1 from public.mess_memberships mm
      where mm.mess_id=p_mess_id and mm.user_id=auth.uid() and mm.status='active'
        and mm.role not in ('owner','archived_member') and 'member'=any(p_roles))
    or exists(select 1 from public.manager_appointments ma
      join public.mess_memberships mm on mm.mess_id=ma.mess_id and mm.user_id=ma.appointee_user_id
      where ma.mess_id=p_mess_id and ma.appointee_user_id=auth.uid() and mm.status='active'
        and ma.month_start=date_trunc('month',timezone('Asia/Dhaka',now()))::date
        and ma.appointed_role=any(p_roles));
$fn$;
revoke all on function public.has_mess_role(uuid,public.mess_role[]) from public,anon;
grant execute on function public.has_mess_role(uuid,public.mess_role[]) to authenticated;

create or replace function public.appoint_monthly_manager(
  p_mess_id uuid,p_month_start date,p_appointee_user_id uuid,p_role public.mess_role,p_appointment_mode text default 'direct'
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_actor uuid:=auth.uid();v_old_user uuid;v_appointment_id uuid;
begin
  if v_actor is null or not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then
    raise exception 'Only the mess Owner can appoint managers' using errcode='42501';
  end if;
  if p_month_start is null or p_month_start<>date_trunc('month',p_month_start)::date then raise exception 'Month must be the first calendar day'; end if;
  if p_role not in ('first_manager','second_manager') then raise exception 'Invalid manager role'; end if;
  if p_appointment_mode not in ('direct','after_vote') then raise exception 'Invalid appointment mode'; end if;
  if p_appointee_user_id=v_actor then raise exception 'Owner cannot appoint themselves as a manager'; end if;
  if not exists(select 1 from public.mess_memberships where mess_id=p_mess_id and user_id=p_appointee_user_id and status='active' and role<>'owner') then
    raise exception 'Appointee must be an active non-owner member' using errcode='42501';
  end if;
  if exists(select 1 from public.manager_appointments where mess_id=p_mess_id and month_start=p_month_start
      and appointee_user_id=p_appointee_user_id and appointed_role<>p_role) then
    raise exception 'A member cannot hold both manager positions in the same month';
  end if;

  select appointee_user_id into v_old_user from public.manager_appointments
    where mess_id=p_mess_id and month_start=p_month_start and appointed_role=p_role for update;
  if v_old_user is not null and v_old_user<>p_appointee_user_id then
    update public.mess_memberships set role='member'
      where mess_id=p_mess_id and user_id=v_old_user and status='active' and role=p_role
        and not exists(select 1 from public.manager_appointments ma where ma.mess_id=p_mess_id
          and ma.month_start=p_month_start and ma.appointee_user_id=v_old_user and ma.appointed_role<>p_role);
  end if;
  update public.mess_memberships set role=p_role where mess_id=p_mess_id and user_id=p_appointee_user_id and status='active';

  insert into public.manager_appointments(mess_id,month_start,appointee_user_id,appointed_role,appointed_by,appointment_mode)
  values(p_mess_id,p_month_start,p_appointee_user_id,p_role,v_actor,p_appointment_mode)
  on conflict(mess_id,month_start,appointed_role) do update set appointee_user_id=excluded.appointee_user_id,
    appointed_by=excluded.appointed_by,appointment_mode=excluded.appointment_mode,created_at=now()
  returning id into v_appointment_id;

  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,v_actor,'manager.appointed','manager_appointment',v_appointment_id::text,
    jsonb_build_object('month_start',p_month_start,'appointee_user_id',p_appointee_user_id,'role',p_role,'mode',p_appointment_mode));
  return v_appointment_id;
end;
$fn$;
revoke all on function public.appoint_monthly_manager(uuid,date,uuid,public.mess_role,text) from public,anon;
grant execute on function public.appoint_monthly_manager(uuid,date,uuid,public.mess_role,text) to authenticated;
