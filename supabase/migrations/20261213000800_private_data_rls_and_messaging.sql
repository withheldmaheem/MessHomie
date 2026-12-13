-- Replace permissive tenant-wide SELECT policies with conversation/privacy-aware policies.
drop policy if exists conversations_tenant_select on public.conversations;
drop policy if exists conversation_member_select on public.conversations;
drop policy if exists conversation_members_tenant_select on public.conversation_members;
drop policy if exists conversation_members_self_or_manager on public.conversation_members;
drop policy if exists messages_tenant_select on public.messages;
drop policy if exists messages_conversation_member on public.messages;

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean language sql stable security definer
set search_path=public,auth
as $$
  select exists(
    select 1 from public.conversation_members cm
    where cm.conversation_id=p_conversation_id and cm.user_id=auth.uid()
  );
$$;
revoke all on function public.is_conversation_member(uuid) from public,anon;
grant execute on function public.is_conversation_member(uuid) to authenticated;

create policy conversations_member_select on public.conversations for select to authenticated
using (
  public.is_mess_member(mess_id)
  and (public.is_conversation_member(id)
    or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);
create policy conversation_members_member_select on public.conversation_members for select to authenticated
using (
  public.is_mess_member(mess_id)
  and (public.is_conversation_member(conversation_id)
    or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);
create policy messages_member_access on public.messages for all to authenticated
using (
  public.is_mess_member(mess_id) and public.is_conversation_member(conversation_id)
)
with check (
  public.is_mess_member(mess_id) and sender_id=auth.uid()
  and public.is_conversation_member(conversation_id)
);

revoke insert,update,delete on public.conversation_members from anon,authenticated;
grant select on public.conversation_members to authenticated;

create or replace function public.create_conversation(
  p_mess_id uuid,
  p_kind text,
  p_title text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql security definer
set search_path=public,auth
as $$
declare v_id uuid; v_members uuid[];
begin
  if auth.uid() is null or not public.is_mess_member(p_mess_id) then
    raise exception 'Active mess membership required' using errcode='42501';
  end if;
  if p_kind not in ('group','private') then raise exception 'Invalid conversation type'; end if;
  if coalesce(array_length(p_member_ids,1),0)>100 then raise exception 'Too many participants'; end if;
  v_members := array(select distinct x from unnest(coalesce(p_member_ids,'{}'::uuid[]) || array[auth.uid()]) x);
  if p_kind='private' and cardinality(v_members)<>2 then
    raise exception 'A private conversation must have exactly two participants';
  end if;
  if exists(
    select 1 from unnest(v_members) u
    where not exists(select 1 from public.mess_memberships mm where mm.mess_id=p_mess_id and mm.user_id=u and mm.status='active')
  ) then raise exception 'Every participant must be an active member of this mess' using errcode='42501'; end if;
  if p_title is not null and char_length(trim(p_title))>100 then raise exception 'Conversation title is too long'; end if;

  insert into public.conversations(mess_id,kind,title,created_by)
  values(p_mess_id,p_kind,nullif(trim(p_title),''),auth.uid())
  returning id into v_id;
  insert into public.conversation_members(mess_id,conversation_id,user_id)
  select p_mess_id,v_id,u from unnest(v_members) u;
  return v_id;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path=public,auth as $$
begin
  if not public.is_conversation_member(p_conversation_id) then raise exception 'Conversation membership required' using errcode='42501'; end if;
  update public.conversation_members set last_read_at=now()
  where conversation_id=p_conversation_id and user_id=auth.uid();
end;
$$;
revoke all on function public.create_conversation(uuid,text,text,uuid[]) from public,anon;
revoke all on function public.mark_conversation_read(uuid) from public,anon;
grant execute on function public.create_conversation(uuid,text,text,uuid[]) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- Private operational records must not inherit the broad tenant-wide read policy.
drop policy if exists feed_posts_tenant_select on public.feed_posts;
create policy feed_posts_visibility_select on public.feed_posts for select to authenticated
using (
  public.is_mess_member(mess_id)
  and (visibility='mess' or author_id=auth.uid()
    or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);

drop policy if exists documents_tenant_select on public.documents;
drop policy if exists ocr_receipt_drafts_tenant_select on public.ocr_receipt_drafts;
create policy ocr_drafts_private_select on public.ocr_receipt_drafts for select to authenticated
using (
  public.is_mess_member(mess_id)
  and (uploaded_by=auth.uid()
    or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);

drop policy if exists disputes_tenant_select on public.disputes;
create policy disputes_private_select on public.disputes for select to authenticated
using (
  public.is_mess_member(mess_id)
  and (opened_by=auth.uid()
    or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);

drop policy if exists notifications_tenant_select on public.notifications;
create policy notifications_private_select on public.notifications for select to authenticated
using (public.is_mess_member(mess_id) and user_id=auth.uid());
