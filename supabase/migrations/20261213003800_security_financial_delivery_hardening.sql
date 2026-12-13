-- Security and financial invariants for the mainline hardening release.
-- Apply after 20261213003700_optional_platform_event_trigger_acl.sql.

-- 1) Account metadata is read-only to clients. Creation is manager-mediated and audited.
revoke insert, update, delete on public.mess_accounts from anon, authenticated;
grant select on public.mess_accounts to authenticated;

create or replace function public.create_mess_account(
  p_mess_id uuid,
  p_name text,
  p_kind public.account_kind,
  p_is_reserve boolean default false
) returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_id uuid;
begin
  if auth.uid() is null or not public.has_mess_role(
    p_mess_id, array['owner','first_manager','second_manager']::public.mess_role[]
  ) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if char_length(trim(coalesce(p_name,''))) not between 2 and 60 then
    raise exception 'Account name must be 2–60 characters';
  end if;
  insert into public.mess_accounts(mess_id,name,kind,is_reserve,created_by)
  values(p_mess_id,trim(p_name),p_kind,coalesce(p_is_reserve,false),auth.uid())
  returning id into v_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(p_mess_id,auth.uid(),'finance.account_created','mess_account',v_id::text,
    jsonb_build_object('name',trim(p_name),'kind',p_kind,'is_reserve',coalesce(p_is_reserve,false)));
  return v_id;
end;
$$;
revoke all on function public.create_mess_account(uuid,text,public.account_kind,boolean) from public,anon;
grant execute on function public.create_mess_account(uuid,text,public.account_kind,boolean) to authenticated;

-- 2) A deposit must always be attributed to the authenticated submitting member.
create or replace function public.guard_deposit_submitter()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  -- Trusted service-role and migration fixtures may provision records; user JWTs may not impersonate.
  if auth.uid() is null then return new; end if;
  if new.submitted_by is distinct from auth.uid()
     or new.member_user_id is distinct from auth.uid() then
    raise exception 'A member may submit a deposit only for themselves' using errcode='42501';
  end if;
  if not public.is_mess_member(new.mess_id) then
    raise exception 'Active mess membership required' using errcode='42501';
  end if;
  if not exists(select 1 from public.mess_accounts a where a.id=new.account_id and a.mess_id=new.mess_id) then
    raise exception 'Finance account does not belong to this mess';
  end if;
  return new;
end;
$$;
drop trigger if exists deposits_submitter_identity_guard on public.deposits;
create trigger deposits_submitter_identity_guard
before insert on public.deposits
for each row execute function public.guard_deposit_submitter();

-- 3) Poll voting invariants are enforced in PostgreSQL, not only in the Server Action.
create or replace function public.guard_poll_vote()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_poll public.polls%rowtype; v_option text; v_count integer;
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception 'A member may vote only as themselves' using errcode='42501';
  end if;
  select * into v_poll from public.polls
    where id=new.poll_id and mess_id=new.mess_id for share;
  if not found or not public.is_mess_member(new.mess_id) then
    raise exception 'Poll or active mess membership not found' using errcode='42501';
  end if;
  if v_poll.closes_at is not null and v_poll.closes_at <= now() then
    raise exception 'This poll is closed';
  end if;
  if jsonb_typeof(new.selected_options) <> 'array' then
    raise exception 'Vote options must be an array';
  end if;
  v_count := jsonb_array_length(new.selected_options);
  if v_count < 1 or v_count > jsonb_array_length(v_poll.options) then
    raise exception 'Invalid number of selected options';
  end if;
  if not v_poll.allow_multiple and v_count <> 1 then
    raise exception 'This poll accepts exactly one option';
  end if;
  for v_option in select value from jsonb_array_elements_text(new.selected_options)
  loop
    if v_option is null or v_option = '' or v_option ~ '[^0-9]' or length(v_option) > 9 then
      raise exception 'Selected option is outside this poll';
    end if;
    if v_option::integer >= jsonb_array_length(v_poll.options) then
      raise exception 'Selected option is outside this poll';
    end if;
  end loop;
  if (select count(distinct value) from jsonb_array_elements_text(new.selected_options)) <> v_count then
    raise exception 'Duplicate vote options are not allowed';
  end if;
  return new;
end;
$$;
drop trigger if exists poll_vote_guard on public.poll_votes;
create trigger poll_vote_guard
before insert or update on public.poll_votes
for each row execute function public.guard_poll_vote();

-- 4) Leave decisions cannot be self-approved or made outside the pending -> decision transition.
create or replace function public.guard_leave_review()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.mess_id is distinct from old.mess_id
     or new.user_id is distinct from old.user_id
     or new.starts_on is distinct from old.starts_on
     or new.ends_on is distinct from old.ends_on
     or new.reason is distinct from old.reason then
    raise exception 'Leave request identity and content are immutable after submission';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'pending' or new.status not in ('approved','rejected') then
      raise exception 'Invalid leave decision transition';
    end if;
    if auth.uid() is null or new.user_id = auth.uid()
       or new.reviewed_by is distinct from auth.uid()
       or not public.has_mess_role(new.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
      raise exception 'An authorized manager other than the requester must review leave' using errcode='42501';
    end if;
    new.reviewed_at := coalesce(new.reviewed_at,now());
  elsif new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at then
    raise exception 'Review metadata can change only with a leave decision';
  end if;
  return new;
end;
$$;
drop trigger if exists leave_review_guard on public.leave_requests;
create trigger leave_review_guard
before update on public.leave_requests
for each row execute function public.guard_leave_review();

-- 5) Private-chat RPCs require actual conversation membership, including manager deletes.
create or replace function public.edit_messhub_message(p_message_id uuid,p_body text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare v public.messages%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.messages where id=p_message_id for update;
  if not found or v.sender_id <> auth.uid()
     or not public.is_conversation_member(v.conversation_id) then
    raise exception 'Only a conversation member who sent this message may edit it' using errcode='42501';
  end if;
  if v.deleted_at is not null or v.created_at < now()-interval '15 minutes' then
    raise exception 'Message edit window has expired';
  end if;
  if char_length(trim(coalesce(p_body,''))) not between 1 and 10000 then
    raise exception 'Message must be 1–10000 characters';
  end if;
  update public.messages set body=trim(p_body),edited_at=now() where id=v.id;
  return v.id;
end;
$$;

create or replace function public.delete_messhub_message(p_message_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare v public.messages%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.messages where id=p_message_id for update;
  if not found or not public.is_conversation_member(v.conversation_id) then
    raise exception 'Conversation membership required' using errcode='42501';
  end if;
  if v.sender_id <> auth.uid()
     and not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Only the sender or a manager in this conversation may delete this message' using errcode='42501';
  end if;
  if v.deleted_at is not null then raise exception 'Message already deleted'; end if;
  update public.messages
    set body='[Message deleted]',deleted_at=now(),edited_at=now(),
        attachment_path=null,attachment_name=null,attachment_mime_type=null,attachment_size=null
    where id=v.id;
  return v.id;
end;
$$;
revoke all on function public.edit_messhub_message(uuid,text) from public,anon;
revoke all on function public.delete_messhub_message(uuid) from public,anon;
grant execute on function public.edit_messhub_message(uuid,text) to authenticated;
grant execute on function public.delete_messhub_message(uuid) to authenticated;

-- 6) Reversals update the source transaction so settlement calculations exclude reversed records.
-- Settled/frozen periods and settlement transfers cannot be rewritten by a generic ledger reversal.
create or replace function public.reverse_ledger_entry(p_entry_id bigint,p_reason text)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v public.ledger_entries%rowtype;
  v_new_id bigint;
  v_month_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if char_length(trim(coalesce(p_reason,''))) not between 5 and 300 then
    raise exception 'A 5–300 character reason is required';
  end if;
  select * into v from public.ledger_entries where id=p_entry_id for update;
  if not found then raise exception 'Ledger entry not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.kind='settlement' or v.settlement_transfer_id is not null then
    raise exception 'Settlement transfers require the dedicated settlement correction workflow';
  end if;
  select status into v_month_status from public.month_periods
    where mess_id=v.mess_id and month_start=v.period_month for update;
  if v_month_status is not null and v_month_status <> 'open' then
    raise exception 'Reopen the accounting month before reversing a ledger entry';
  end if;
  if exists(select 1 from public.ledger_entries where reverses_entry_id=v.id) then
    raise exception 'Entry already reversed';
  end if;
  if v.expense_id is not null then
    update public.expenses
      set status='reversed'::public.transaction_status,decided_by=auth.uid(),
          decided_at=now(),decision_note='Reversed: '||trim(p_reason)
      where id=v.expense_id and mess_id=v.mess_id and status='approved';
    if not found then raise exception 'Approved source expense not found or already reversed'; end if;
  elsif v.deposit_id is not null then
    update public.deposits
      set status='reversed'::public.transaction_status,decided_by=auth.uid(),
          decided_at=now(),decision_note='Reversed: '||trim(p_reason)
      where id=v.deposit_id and mess_id=v.mess_id and status='approved';
    if not found then raise exception 'Approved source deposit not found or already reversed'; end if;
  end if;
  insert into public.ledger_entries(mess_id,account_id,kind,amount_paisa,reverses_entry_id,period_month,description,actor_user_id)
  values(v.mess_id,v.account_id,'reversal',-v.amount_paisa,v.id,v.period_month,'Reversal: '||trim(p_reason),auth.uid())
  returning id into v_new_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(v.mess_id,auth.uid(),'finance.ledger_reversed','ledger_entry',v.id::text,
    jsonb_build_object('reversal_entry_id',v_new_id,'reason',trim(p_reason)));
  return v_new_id;
end;
$$;
revoke all on function public.reverse_ledger_entry(bigint,text) from public,anon;
grant execute on function public.reverse_ledger_entry(bigint,text) to authenticated;

-- 7) Track delivery per device so one successful device does not hide another device's failure.
create table if not exists public.push_delivery_attempts (
  id bigint generated always as identity primary key,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  status text not null check(status in ('delivered','failed')),
  attempts integer not null default 1 check(attempts > 0),
  last_error text,
  updated_at timestamptz not null default now(),
  unique(notification_id,subscription_id)
);
alter table public.push_delivery_attempts enable row level security;
revoke all on public.push_delivery_attempts from anon,authenticated;
grant all on public.push_delivery_attempts to service_role;
create index if not exists push_delivery_attempts_notification_idx
  on public.push_delivery_attempts(notification_id,status);

       or v_option::integer >= jsonb_array_length(v_poll.options) then
      raise exception 'Selected option is outside this poll';
    end if;
  end loop;
  if (select count(distinct value) from jsonb_array_elements_text(new.selected_options)) <> v_count then
    raise exception 'Duplicate vote options are not allowed';
  end if;
  return new;
end;
$$;
drop trigger if exists poll_vote_guard on public.poll_votes;
create trigger poll_vote_guard
before insert or update on public.poll_votes
for each row execute function public.guard_poll_vote();

-- 4) Leave decisions cannot be self-approved or made outside the pending -> decision transition.
create or replace function public.guard_leave_review()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.mess_id is distinct from old.mess_id
     or new.user_id is distinct from old.user_id
     or new.starts_on is distinct from old.starts_on
     or new.ends_on is distinct from old.ends_on
     or new.reason is distinct from old.reason then
    raise exception 'Leave request identity and content are immutable after submission';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'pending' or new.status not in ('approved','rejected') then
      raise exception 'Invalid leave decision transition';
    end if;
    if auth.uid() is null or new.user_id = auth.uid()
       or new.reviewed_by is distinct from auth.uid()
       or not public.has_mess_role(new.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
      raise exception 'An authorized manager other than the requester must review leave' using errcode='42501';
    end if;
    new.reviewed_at := coalesce(new.reviewed_at,now());
  elsif new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at then
    raise exception 'Review metadata can change only with a leave decision';
  end if;
  return new;
end;
$$;
drop trigger if exists leave_review_guard on public.leave_requests;
create trigger leave_review_guard
before update on public.leave_requests
for each row execute function public.guard_leave_review();

-- 5) Private-chat RPCs require actual conversation membership, including manager deletes.
create or replace function public.edit_messhub_message(p_message_id uuid,p_body text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare v public.messages%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.messages where id=p_message_id for update;
  if not found or v.sender_id <> auth.uid()
     or not public.is_conversation_member(v.conversation_id) then
    raise exception 'Only a conversation member who sent this message may edit it' using errcode='42501';
  end if;
  if v.deleted_at is not null or v.created_at < now()-interval '15 minutes' then
    raise exception 'Message edit window has expired';
  end if;
  if char_length(trim(coalesce(p_body,''))) not between 1 and 10000 then
    raise exception 'Message must be 1–10000 characters';
  end if;
  update public.messages set body=trim(p_body),edited_at=now() where id=v.id;
  return v.id;
end;
$$;

create or replace function public.delete_messhub_message(p_message_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare v public.messages%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into v from public.messages where id=p_message_id for update;
  if not found or not public.is_conversation_member(v.conversation_id) then
    raise exception 'Conversation membership required' using errcode='42501';
  end if;
  if v.sender_id <> auth.uid()
     and not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Only the sender or a manager in this conversation may delete this message' using errcode='42501';
  end if;
  if v.deleted_at is not null then raise exception 'Message already deleted'; end if;
  update public.messages
    set body='[Message deleted]',deleted_at=now(),edited_at=now(),
        attachment_path=null,attachment_name=null,attachment_mime_type=null,attachment_size=null
    where id=v.id;
  return v.id;
end;
$$;
revoke all on function public.edit_messhub_message(uuid,text) from public,anon;
revoke all on function public.delete_messhub_message(uuid) from public,anon;
grant execute on function public.edit_messhub_message(uuid,text) to authenticated;
grant execute on function public.delete_messhub_message(uuid) to authenticated;

-- 6) Reversals update the source transaction so settlement calculations exclude reversed records.
-- Settled/frozen periods and settlement transfers cannot be rewritten by a generic ledger reversal.
create or replace function public.reverse_ledger_entry(p_entry_id bigint,p_reason text)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v public.ledger_entries%rowtype;
  v_new_id bigint;
  v_month_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if char_length(trim(coalesce(p_reason,''))) not between 5 and 300 then
    raise exception 'A 5–300 character reason is required';
  end if;
  select * into v from public.ledger_entries where id=p_entry_id for update;
  if not found then raise exception 'Ledger entry not found'; end if;
  if not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.kind='settlement' or v.settlement_transfer_id is not null then
    raise exception 'Settlement transfers require the dedicated settlement correction workflow';
  end if;
  select status into v_month_status from public.month_periods
    where mess_id=v.mess_id and month_start=v.period_month for update;
  if v_month_status is not null and v_month_status <> 'open' then
    raise exception 'Reopen the accounting month before reversing a ledger entry';
  end if;
  if exists(select 1 from public.ledger_entries where reverses_entry_id=v.id) then
    raise exception 'Entry already reversed';
  end if;
  if v.expense_id is not null then
    update public.expenses
      set status='reversed'::public.transaction_status,decided_by=auth.uid(),
          decided_at=now(),decision_note='Reversed: '||trim(p_reason)
      where id=v.expense_id and mess_id=v.mess_id and status='approved';
    if not found then raise exception 'Approved source expense not found or already reversed'; end if;
  elsif v.deposit_id is not null then
    update public.deposits
      set status='reversed'::public.transaction_status,decided_by=auth.uid(),
          decided_at=now(),decision_note='Reversed: '||trim(p_reason)
      where id=v.deposit_id and mess_id=v.mess_id and status='approved';
    if not found then raise exception 'Approved source deposit not found or already reversed'; end if;
  end if;
  insert into public.ledger_entries(mess_id,account_id,kind,amount_paisa,reverses_entry_id,period_month,description,actor_user_id)
  values(v.mess_id,v.account_id,'reversal',-v.amount_paisa,v.id,v.period_month,'Reversal: '||trim(p_reason),auth.uid())
  returning id into v_new_id;
  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(v.mess_id,auth.uid(),'finance.ledger_reversed','ledger_entry',v.id::text,
    jsonb_build_object('reversal_entry_id',v_new_id,'reason',trim(p_reason)));
  return v_new_id;
end;
$$;
revoke all on function public.reverse_ledger_entry(bigint,text) from public,anon;
grant execute on function public.reverse_ledger_entry(bigint,text) to authenticated;

-- 7) Track delivery per device so one successful device does not hide another device's failure.
create table if not exists public.push_delivery_attempts (
  id bigint generated always as identity primary key,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  status text not null check(status in ('delivered','failed')),
  attempts integer not null default 1 check(attempts > 0),
  last_error text,
  updated_at timestamptz not null default now(),
  unique(notification_id,subscription_id)
);
alter table public.push_delivery_attempts enable row level security;
revoke all on public.push_delivery_attempts from anon,authenticated;
grant all on public.push_delivery_attempts to service_role;
create index if not exists push_delivery_attempts_notification_idx
  on public.push_delivery_attempts(notification_id,status);
