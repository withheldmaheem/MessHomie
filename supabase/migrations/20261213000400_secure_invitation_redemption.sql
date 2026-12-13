-- Secure invitation redemption. Only the trusted Edge Function may call the service-role RPC.
create or replace function public.redeem_mess_invitation(
  p_token_hash text,
  p_email text,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_invitation public.mess_invitations%rowtype;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$'
     or p_email is null or p_user_id is null then
    raise exception 'Invalid invitation' using errcode = '22023';
  end if;

  select * into v_invitation
  from public.mess_invitations
  where token_hash = p_token_hash
    and redeemed_at is null
    and revoked_at is null
    and expires_at > now()
    and (email_hint is null or lower(email_hint) = lower(trim(p_email)))
  for update;

  if not found then
    raise exception 'Invitation is invalid, expired, revoked, or already used'
      using errcode = 'P0001';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id and lower(email) = lower(trim(p_email))) then
    raise exception 'Account does not match invitation email' using errcode = '42501';
  end if;

  update public.mess_invitations
  set redeemed_at = now(), redeemed_by = p_user_id
  where id = v_invitation.id;

  insert into public.mess_memberships(mess_id, user_id, role)
  values (v_invitation.mess_id, p_user_id, v_invitation.intended_role);

  insert into public.mess_audit_events(mess_id, actor_user_id, event_type, entity_type, entity_id, details)
  values (
    v_invitation.mess_id, p_user_id, 'invitation.redeemed', 'mess_membership',
    p_user_id::text, jsonb_build_object('invitation_id', v_invitation.id)
  );

  return v_invitation.mess_id;
end;
$$;

revoke all on function public.redeem_mess_invitation(text, text, uuid) from public, anon, authenticated;
grant execute on function public.redeem_mess_invitation(text, text, uuid) to service_role;
