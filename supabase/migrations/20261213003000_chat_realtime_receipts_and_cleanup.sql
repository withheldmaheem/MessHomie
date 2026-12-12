-- Publish read-receipt and reaction changes and permit sender-owned attachment cleanup.
DO $$
BEGIN
  IF EXISTS(select 1 from pg_publication where pubname='supabase_realtime') THEN
    IF NOT EXISTS(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='conversation_members') THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members';
    END IF;
    IF NOT EXISTS(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='message_reactions') THEN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions';
    END IF;
  END IF;
END $$;

drop policy if exists messhub_chat_sender_delete on storage.objects;
create policy messhub_chat_sender_delete on storage.objects for delete to authenticated
using (
  bucket_id='messhub-chat' and (storage.foldername(name))[2]='chat'
  and (((storage.foldername(name))[4])::uuid=auth.uid() or public.has_mess_role(((storage.foldername(name))[1])::uuid,array['owner','first_manager','second_manager']::public.mess_role[]))
  and exists(select 1 from public.conversation_members cm
    where cm.conversation_id=((storage.foldername(name))[3])::uuid
      and cm.mess_id=((storage.foldername(name))[1])::uuid and cm.user_id=auth.uid())
);
