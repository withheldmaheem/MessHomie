-- Private document storage. Objects are addressed by mess_id as the first path segment.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'messhub-documents','messhub-documents',false,20971520,
  array[
    'application/pdf','image/jpeg','image/png','image/webp',
    'text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update set public=false,file_size_limit=20971520,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists messhub_documents_manager_upload on storage.objects;
create policy messhub_documents_manager_upload on storage.objects
for insert to authenticated
with check (
  bucket_id='messhub-documents'
  and public.has_mess_role((storage.foldername(name))[1]::uuid,
    array['owner','first_manager','second_manager']::public.mess_role[])
);

drop policy if exists messhub_documents_member_read on storage.objects;
create policy messhub_documents_member_read on storage.objects
for select to authenticated
using (
  bucket_id='messhub-documents'
  and exists (
    select 1 from public.documents d
    where d.storage_path=name
      and d.mess_id=(storage.foldername(name))[1]::uuid
      and public.is_mess_member(d.mess_id)
      and (
        d.visibility='all_members'
        or public.has_mess_role(d.mess_id,array['owner','first_manager','second_manager']::public.mess_role[])
      )
  )
);

-- No member-facing delete policy: retained documents are removed only by a future
-- audited Owner workflow, not by direct Storage object deletion.
