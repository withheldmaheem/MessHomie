-- Remove default EXECUTE grants from trigger-only SECURITY DEFINER helpers.
-- Keep authenticated access only for the two intentional application RPC helpers.
revoke all on function public.create_mess(text,text) from public, anon;
grant execute on function public.create_mess(text,text) to authenticated;

revoke all on function public.is_mess_member(uuid) from public, anon;
grant execute on function public.is_mess_member(uuid) to authenticated;

revoke all on function public.guard_feed_post_identity() from public, anon, authenticated;
revoke all on function public.guard_meal_entry_identity() from public, anon, authenticated;
revoke all on function public.guard_message_attachment_path() from public, anon, authenticated;
revoke all on function public.guard_tenant_identity() from public, anon, authenticated;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.notify_active_mess_members() from public, anon, authenticated;
revoke all on function public.notify_bazar_assignee() from public, anon, authenticated;
revoke all on function public.notify_manager_appointment() from public, anon, authenticated;
revoke all on function public.notify_mess_managers() from public, anon, authenticated;
revoke all on function public.notify_mess_message() from public, anon, authenticated;
revoke all on function public.notify_submission_owner() from public, anon, authenticated;
revoke all on function public.provision_mess_settings() from public, anon, authenticated;
revoke all on function public.validate_owner_membership() from public, anon, authenticated;
revoke all on function public.prevent_self_approval() from public, anon, authenticated;
revoke all on function public.reject_ledger_mutation() from public, anon, authenticated;
revoke all on function public.guard_meal_correction_month() from public, anon, authenticated;
revoke all on function public.protect_notification_push_state() from public, anon, authenticated;
revoke all on function public.require_advisory_vote_for_appointment() from public, anon, authenticated;
-- Some Supabase projects ship this event-trigger helper; CI's clean Postgres harness does not.
do $
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$;
