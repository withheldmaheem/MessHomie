-- Unique usernames and audited tenant-level member offboarding.
alter table public.profiles add column if not exists username text;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,24}$');
create unique index if not exists profiles_username_lower_unique
  on public.profiles(lower(username)) where username is not null;

create or replace function public.offboard_mess_member(p_mess_id uuid,p_member_user_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v_actor uuid:=auth.uid(); v_membership_id uuid;
begin
  if v_actor is null or not public.has_mess_role(p_mess_id,array['owner']::public.mess_role[]) then
    raise exception 'Only the Owner can offboard a member' using errcode='42501';
  end if;
  if char_length(trim(coalesce(p_reason,''))) not between 5 and 300 then raise exception 'A 5–300 character reason is required'; end if;
  select id into v_membership_id from public.mess_memberships
    where mess_id=p_mess_id and user_id=p_member_user_id and status='active' and role<>'owner'
    for update;
  if not found then raise exception 'Active non-owner membership not found'; end if;
  update public.mess_memberships set status='removed',role='archived_member',archived_at=now()
    where id=v_membership_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,v_actor,'member.offboarded','mess_membership',v_membership_id::text,
    jsonb_build_object('member_user_id',p_member_user_id,'reason',trim(p_reason)));
  return v_membership_id;
end;
$fn$;
revoke all on function public.offboard_mess_member(uuid,uuid,text) from public,anon;
grant execute on function public.offboard_mess_member(uuid,uuid,text) to authenticated;
