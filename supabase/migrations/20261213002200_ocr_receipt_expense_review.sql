-- OCR receipts are evidence drafts only; accepting a draft creates a pending expense, never a ledger entry.
create or replace function public.accept_ocr_receipt_draft(
  p_draft_id uuid,p_account_id uuid,p_category text,p_description text,p_incurred_on date,
  p_amount_paisa bigint,p_split_policy public.expense_split_policy default 'equal'
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.ocr_receipt_drafts%rowtype; v_expense_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.ocr_receipt_drafts where id=p_draft_id for update;
  if not found or not public.is_mess_member(v.mess_id) then raise exception 'Receipt draft unavailable' using errcode='42501'; end if;
  if v.uploaded_by<>auth.uid() and not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Only the uploader or a manager can submit this draft' using errcode='42501';
  end if;
  if v.status<>'needs_review' then raise exception 'Receipt draft has already been processed'; end if;
  if p_amount_paisa is null or p_amount_paisa<=0 or char_length(trim(coalesce(p_category,''))) not between 1 and 80
     or char_length(trim(coalesce(p_description,''))) not between 1 and 300 then raise exception 'Invalid expense details'; end if;
  if not exists(select 1 from public.mess_accounts where id=p_account_id and mess_id=v.mess_id) then raise exception 'Invalid mess account'; end if;
  insert into public.expenses(mess_id,account_id,amount_paisa,category,description,incurred_on,split_policy,submitted_by)
  values(v.mess_id,p_account_id,p_amount_paisa,trim(p_category),trim(p_description),p_incurred_on,p_split_policy,auth.uid())
  returning id into v_expense_id;
  update public.ocr_receipt_drafts set status='accepted',reviewed_by=auth.uid(),reviewed_at=now() where id=v.id;
  return v_expense_id;
end;
$fn$;
revoke all on function public.accept_ocr_receipt_draft(uuid,uuid,text,text,date,bigint,public.expense_split_policy) from public,anon;
grant execute on function public.accept_ocr_receipt_draft(uuid,uuid,text,text,date,bigint,public.expense_split_policy) to authenticated;

drop policy if exists messhub_ocr_receipt_upload on storage.objects;
create policy messhub_ocr_receipt_upload on storage.objects for insert to authenticated
with check (
  bucket_id='messhub-documents' and (storage.foldername(name))[2]='ocr'
  and public.is_mess_member(((storage.foldername(name))[1])::uuid)
  and ((storage.foldername(name))[3])::uuid=auth.uid()
);
drop policy if exists messhub_ocr_receipt_read on storage.objects;
create policy messhub_ocr_receipt_read on storage.objects for select to authenticated
using (
  bucket_id='messhub-documents' and (storage.foldername(name))[2]='ocr'
  and exists(select 1 from public.ocr_receipt_drafts d
    where d.storage_path=name and d.mess_id=((storage.foldername(name))[1])::uuid
      and (d.uploaded_by=auth.uid() or public.has_mess_role(d.mess_id,array['owner','first_manager','second_manager']::public.mess_role[])))
);
