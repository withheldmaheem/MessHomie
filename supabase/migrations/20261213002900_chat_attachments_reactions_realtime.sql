-- Chat attachments, reactions, edit/delete moderation and Realtime publication.
alter table public.messages add column if not exists deleted_at timestamptz;
alter table public.messages add column if not exists attachment_name text;
alter table public.messages add column if not exists attachment_mime_type text;
alter table public.messages add column if not exists attachment_size bigint;

create table public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  reaction text not null check (reaction in ('like','heart','laugh','sad','wow')),
  created_at timestamptz not null default now(),
  unique(message_id,user_id,reaction)
);
alter table public.message_reactions enable row level security;
create policy message_reactions_member_read on public.message_reactions for select to authenticated
using (public.is_mess_member(mess_id) and exists(
  select 1 from public.conversation_members cm where cm.conversation_id=(select m.conversation_id from public.messages m where m.id=message_id)
    and cm.mess_id=message_reactions.mess_id and cm.user_id=auth.uid()
));
create policy message_reactions_self_insert on public.message_reactions for insert to authenticated
with check (user_id=auth.uid() and public.is_mess_member(mess_id) and exists(
  select 1 from public.messages m join public.conversation_members cm on cm.conversation_id=m.conversation_id and cm.mess_id=m.mess_id
  where m.id=message_reactions.message_id and m.mess_id=message_reactions.mess_id and cm.user_id=auth.uid()
));
create policy message_reactions_self_delete on public.message_reactions for delete to authenticated
using (user_id=auth.uid() and public.is_mess_member(mess_id) and exists(
  select 1 from public.messages m join public.conversation_members cm on cm.conversation_id=m.conversation_id and cm.mess_id=m.mess_id
  where m.id=message_reactions.message_id and m.mess_id=message_reactions.mess_id and cm.user_id=auth.uid()
));
grant select,insert,delete on public.message_reactions to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('messhub-chat','messhub-chat',false,10485760,
  array['image/jpeg','image/png','image/webp','application/pdf','text/plain'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists messhub_chat_upload on storage.objects;
create policy messhub_chat_upload on storage.objects for insert to authenticated
with check (
  bucket_id='messhub-chat'
  and (storage.foldername(name))[2]='chat'
  and ((storage.foldername(name))[4])::uuid=auth.uid()
  and exists(select 1 from public.conversation_members cm
    where cm.conversation_id=((storage.foldername(name))[3])::uuid
      and cm.mess_id=((storage.foldername(name))[1])::uuid and cm.user_id=auth.uid())
);
drop policy if exists messhub_chat_read on storage.objects;
create policy messhub_chat_read on storage.objects for select to authenticated
using (
  bucket_id='messhub-chat'
  and (storage.foldername(name))[2]='chat'
  and exists(select 1 from public.conversation_members cm
    where cm.conversation_id=((storage.foldername(name))[3])::uuid
      and cm.mess_id=((storage.foldername(name))[1])::uuid and cm.user_id=auth.uid())
);

create or replace function public.guard_message_attachment_path()
returns trigger language plpgsql security definer set search_path=public,auth as $fn$
begin
  if new.attachment_path is not null and new.attachment_path not like
    new.mess_id::text||'/chat/'||new.conversation_id::text||'/'||new.sender_id::text||'/%' then
    raise exception 'Attachment path must be owned by the message sender and conversation' using errcode='42501';
  end if;
  if new.attachment_size is not null and new.attachment_size not between 1 and 10485760 then
    raise exception 'Attachment exceeds the 10 MB limit';
  end if;
  return new;
end;
$fn$;
drop trigger if exists message_attachment_path_guard on public.messages;
create trigger message_attachment_path_guard before insert or update of attachment_path,attachment_size on public.messages
for each row execute function public.guard_message_attachment_path();

create or replace function public.edit_messhub_message(p_message_id uuid,p_body text)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.messages%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.messages where id=p_message_id for update;
  if not found or v.sender_id<>auth.uid() then raise exception 'Only the sender can edit this message' using errcode='42501'; end if;
  if v.deleted_at is not null or v.created_at<now()-interval '15 minutes' then raise exception 'Message edit window has expired'; end if;
  if char_length(trim(coalesce(p_body,''))) not between 1 and 10000 then raise exception 'Message must be 1–10000 characters'; end if;
  update public.messages set body=trim(p_body),edited_at=now() where id=v.id;
  return v.id;
end;
$fn$;

create or replace function public.delete_messhub_message(p_message_id uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.messages%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.messages where id=p_message_id for update;
  if not found then raise exception 'Message not found'; end if;
  if v.sender_id<>auth.uid() and not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Only the sender or a manager can delete this message' using errcode='42501';
  end if;
  if v.deleted_at is not null then raise exception 'Message already deleted'; end if;
  update public.messages set body='[Message deleted]',deleted_at=now(),edited_at=now(),attachment_path=null,attachment_name=null,attachment_mime_type=null,attachment_size=null where id=v.id;
  return v.id;
end;
$fn$;

create or replace function public.toggle_message_reaction(p_message_id uuid,p_reaction text)
returns boolean language plpgsql security definer set search_path=public,auth as $fn$
declare v public.messages%rowtype; v_exists boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_reaction not in ('like','heart','laugh','sad','wow') then raise exception 'Invalid reaction'; end if;
  select * into v from public.messages where id=p_message_id;
  if not found or not exists(select 1 from public.conversation_members where conversation_id=v.conversation_id and mess_id=v.mess_id and user_id=auth.uid()) then
    raise exception 'Conversation membership required' using errcode='42501';
  end if;
  select exists(select 1 from public.message_reactions where message_id=p_message_id and user_id=auth.uid() and reaction=p_reaction) into v_exists;
  if v_exists then
    delete from public.message_reactions where message_id=p_message_id and user_id=auth.uid() and reaction=p_reaction;
    return false;
  end if;
  insert into public.message_reactions(mess_id,message_id,user_id,reaction) values(v.mess_id,p_message_id,auth.uid(),p_reaction);
  return true;
end;
$fn$;

revoke update,delete on public.messages from anon,authenticated;
grant select,insert on public.messages to authenticated;
revoke all on function public.edit_messhub_message(uuid,text) from public,anon;
revoke all on function public.delete_messhub_message(uuid) from public,anon;
revoke all on function public.toggle_message_reaction(uuid,text) from public,anon;
grant execute on function public.edit_messhub_message(uuid,text) to authenticated;
grant execute on function public.delete_messhub_message(uuid) to authenticated;
grant execute on function public.toggle_message_reaction(uuid,text) to authenticated;

DO $$
BEGIN
  IF EXISTS(select 1 from pg_publication where pubname='supabase_realtime')
     AND NOT EXISTS(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.messages';
  END IF;
END $$;
