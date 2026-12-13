-- Bazar assignment, purchase completion, receipt records and pending expense integration.
create unique index if not exists bazar_lists_id_mess_unique on public.bazar_lists(id,mess_id);
alter table public.bazar_lists add column if not exists expense_id uuid references public.expenses(id);

create table public.bazar_receipts (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  list_id uuid not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  byte_size bigint not null check (byte_size between 1 and 10485760),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(list_id,mess_id) references public.bazar_lists(id,mess_id) on delete cascade
);
alter table public.bazar_receipts enable row level security;
create policy bazar_receipts_member_read on public.bazar_receipts
  for select to authenticated using (public.is_mess_member(mess_id));
create policy bazar_receipts_assignee_insert on public.bazar_receipts
  for insert to authenticated with check (
    uploaded_by=auth.uid() and public.is_mess_member(mess_id) and exists(
      select 1 from public.bazar_lists l where l.id=bazar_receipts.list_id and l.mess_id=bazar_receipts.mess_id
      and (l.assigned_to=auth.uid() or public.has_mess_role(bazar_receipts.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
    )
  );

drop policy if exists bazar_lists_manage on public.bazar_lists;
drop policy if exists bazar_items_manage on public.bazar_items;
drop policy if exists bazar_lists_member_update on public.bazar_lists;
create policy bazar_lists_member_insert on public.bazar_lists for insert to authenticated
  with check (public.is_mess_member(mess_id) and created_by=auth.uid());
create policy bazar_lists_manager_update on public.bazar_lists for update to authenticated
  using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
  with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
create policy bazar_items_member_insert on public.bazar_items for insert to authenticated
  with check (public.is_mess_member(mess_id) and exists(select 1 from public.bazar_lists l where l.id=bazar_items.list_id and l.mess_id=bazar_items.mess_id));
create policy bazar_items_assignee_update on public.bazar_items for update to authenticated
  using (public.is_mess_member(mess_id) and exists(select 1 from public.bazar_lists l where l.id=bazar_items.list_id and l.mess_id=bazar_items.mess_id
    and (l.assigned_to=auth.uid() or public.has_mess_role(bazar_items.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))))
  with check (public.is_mess_member(mess_id) and exists(select 1 from public.bazar_lists l where l.id=bazar_items.list_id and l.mess_id=bazar_items.mess_id
    and (l.assigned_to=auth.uid() or public.has_mess_role(bazar_items.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))));

create or replace function public.assign_bazar_list(p_list_id uuid,p_assignee uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.bazar_lists%rowtype;
begin
  select * into v from public.bazar_lists where id=p_list_id for update;
  if not found or not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if p_assignee is not null and not exists(select 1 from public.mess_memberships where mess_id=v.mess_id and user_id=p_assignee and status='active') then
    raise exception 'Assignee must be an active member';
  end if;
  if v.status<>'open' then raise exception 'Only open lists can be assigned'; end if;
  update public.bazar_lists set assigned_to=p_assignee where id=v.id;
  return v.id;
end;
$fn$;

create or replace function public.update_bazar_item_purchase(p_item_id uuid,p_purchased boolean,p_cost_paisa bigint)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.bazar_items%rowtype;
begin
  select * into v from public.bazar_items where id=p_item_id for update;
  if not found or not public.is_mess_member(v.mess_id) then raise exception 'Item unavailable' using errcode='42501'; end if;
  if not exists(select 1 from public.bazar_lists l where l.id=v.list_id and l.mess_id=v.mess_id
    and (l.assigned_to=auth.uid() or public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))) then
    raise exception 'Only the assignee or a manager can complete purchases' using errcode='42501';
  end if;
  if p_cost_paisa is not null and p_cost_paisa<0 then raise exception 'Purchase cost cannot be negative'; end if;
  update public.bazar_items set is_purchased=p_purchased,purchased_cost_paisa=case when p_purchased then p_cost_paisa else null end
  where id=v.id;
  return v.id;
end;
$fn$;

create or replace function public.submit_bazar_expense(
  p_list_id uuid,p_account_id uuid,p_category text,p_description text,p_incurred_on date,
  p_split_policy public.expense_split_policy default 'equal'
) returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare v public.bazar_lists%rowtype; v_total bigint; v_expense uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.bazar_lists where id=p_list_id for update;
  if not found or not public.is_mess_member(v.mess_id) then raise exception 'Shopping list unavailable' using errcode='42501'; end if;
  if v.assigned_to is distinct from auth.uid() and not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Only the assignee or a manager can submit this expense' using errcode='42501';
  end if;
  if v.status<>'open' or v.expense_id is not null then raise exception 'Shopping list already submitted or closed'; end if;
  if not exists(select 1 from public.bazar_items where list_id=v.id and mess_id=v.mess_id) then raise exception 'Shopping list has no items'; end if;
  if exists(select 1 from public.bazar_items where list_id=v.id and mess_id=v.mess_id and not is_purchased) then raise exception 'All items must be marked purchased'; end if;
  select coalesce(sum(purchased_cost_paisa),0) into v_total from public.bazar_items where list_id=v.id and mess_id=v.mess_id;
  if v_total<=0 then raise exception 'Enter at least one positive purchase cost'; end if;
  if not exists(select 1 from public.mess_accounts where id=p_account_id and mess_id=v.mess_id) then raise exception 'Invalid mess account'; end if;
  if char_length(trim(coalesce(p_category,''))) not between 1 and 80 or char_length(trim(coalesce(p_description,''))) not between 1 and 300 then
    raise exception 'Invalid expense description';
  end if;
  insert into public.expenses(mess_id,account_id,amount_paisa,category,description,incurred_on,split_policy,submitted_by)
  values(v.mess_id,p_account_id,v_total,trim(p_category),trim(p_description),p_incurred_on,p_split_policy,auth.uid())
  returning id into v_expense;
  update public.bazar_lists set status='purchased',expense_id=v_expense where id=v.id;
  return v_expense;
end;
$fn$;

revoke all on function public.assign_bazar_list(uuid,uuid) from public,anon;
revoke all on function public.update_bazar_item_purchase(uuid,boolean,bigint) from public,anon;
revoke all on function public.submit_bazar_expense(uuid,uuid,text,text,date,public.expense_split_policy) from public,anon;
grant execute on function public.assign_bazar_list(uuid,uuid) to authenticated;
grant execute on function public.update_bazar_item_purchase(uuid,boolean,bigint) to authenticated;
grant execute on function public.submit_bazar_expense(uuid,uuid,text,text,date,public.expense_split_policy) to authenticated;

drop policy if exists messhub_bazar_receipt_upload on storage.objects;
create policy messhub_bazar_receipt_upload on storage.objects for insert to authenticated
with check (
  bucket_id='messhub-documents' and (storage.foldername(name))[2]='bazar'
  and public.is_mess_member(((storage.foldername(name))[1])::uuid)
  and exists(select 1 from public.bazar_lists l
    where l.id=((storage.foldername(name))[3])::uuid
      and l.mess_id=((storage.foldername(name))[1])::uuid
      and (l.assigned_to=auth.uid() or public.has_mess_role(l.mess_id,array['owner','first_manager','second_manager']::public.mess_role[])))
);

drop policy if exists messhub_bazar_receipt_read on storage.objects;
create policy messhub_bazar_receipt_read on storage.objects for select to authenticated
using (
  bucket_id='messhub-documents' and (storage.foldername(name))[2]='bazar'
  and exists(select 1 from public.bazar_receipts r
    where r.storage_path=name and r.mess_id=((storage.foldername(name))[1])::uuid
      and public.is_mess_member(r.mess_id))
);
