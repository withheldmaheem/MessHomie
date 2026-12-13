-- Private conversations remain private even from managers; message edits are sender-only.
drop policy if exists conversations_member_select on public.conversations;
create policy conversations_member_select on public.conversations for select to authenticated
using (public.is_mess_member(mess_id) and public.is_conversation_member(id));

drop policy if exists conversation_members_member_select on public.conversation_members;
create policy conversation_members_member_select on public.conversation_members for select to authenticated
using (public.is_mess_member(mess_id) and public.is_conversation_member(conversation_id));

drop policy if exists messages_member_access on public.messages;
create policy messages_member_select on public.messages for select to authenticated
using (public.is_mess_member(mess_id) and public.is_conversation_member(conversation_id));
create policy messages_member_insert on public.messages for insert to authenticated
with check (public.is_mess_member(mess_id) and sender_id=auth.uid() and public.is_conversation_member(conversation_id));
create policy messages_sender_update on public.messages for update to authenticated
using (public.is_mess_member(mess_id) and sender_id=auth.uid() and public.is_conversation_member(conversation_id))
with check (public.is_mess_member(mess_id) and sender_id=auth.uid() and public.is_conversation_member(conversation_id));
revoke delete on public.messages from anon,authenticated;
