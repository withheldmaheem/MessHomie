-- Community, daily operations and collaboration modules.
create table public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  author_id uuid not null references auth.users(id),
  body text not null check (char_length(trim(body)) between 1 and 5000),
  visibility text not null default 'mess' check (visibility in ('mess','managers')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bazar_lists (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  title text not null,
  status text not null default 'open' check (status in ('open','purchased','cancelled')),
  created_by uuid not null references auth.users(id),
  assigned_to uuid references auth.users(id),
  needed_on date,
  created_at timestamptz not null default now()
);
create table public.bazar_items (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  list_id uuid not null references public.bazar_lists(id) on delete cascade,
  name text not null,
  quantity numeric(12,3) not null default 1 check (quantity > 0),
  unit text not null default 'pcs',
  estimated_cost_paisa bigint check (estimated_cost_paisa >= 0),
  purchased_cost_paisa bigint check (purchased_cost_paisa >= 0),
  is_purchased boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  title text not null,
  body text not null,
  priority text not null default 'normal' check (priority in ('normal','important','urgent')),
  pinned_until timestamptz,
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now()
);

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  question text not null,
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options) between 2 and 12),
  allow_multiple boolean not null default false,
  closes_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  poll_id uuid not null references public.polls(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  selected_options jsonb not null check (jsonb_typeof(selected_options)='array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(poll_id,user_id)
);

create table public.utilities (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  utility_type text not null check (utility_type in ('wifi','electricity','gas','water','internet','other')),
  label text not null,
  provider text,
  account_reference text,
  monthly_cost_paisa bigint check (monthly_cost_paisa >= 0),
  renewal_date date,
  secret_value_encrypted text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  kind text not null check (kind in ('group','private')),
  title text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(id,mess_id)
);
create table public.conversation_members (
  mess_id uuid not null references public.messes(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key(conversation_id,user_id),
  foreign key(conversation_id,mess_id) references public.conversations(id,mess_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  conversation_id uuid not null,
  sender_id uuid not null references auth.users(id),
  body text not null check (char_length(body) between 1 and 10000),
  attachment_path text,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  foreign key(conversation_id,mess_id) references public.conversations(id,mess_id)
);
create index messages_conversation_created_idx on public.messages(conversation_id,created_at desc);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create table public.event_rsvps (
  mess_id uuid not null references public.messes(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  response text not null check (response in ('going','maybe','not_going')),
  updated_at timestamptz not null default now(),
  primary key(event_id,user_id)
);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  starts_on date not null,
  ends_on date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (reviewed_by is null or reviewed_by <> user_id)
);

create table public.maintenance_tickets (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'general',
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','blocked','resolved','closed')),
  reported_by uuid not null references auth.users(id),
  assigned_to uuid references auth.users(id),
  due_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_start date not null check (month_start = date_trunc('month',month_start)::date),
  category text not null,
  planned_amount_paisa bigint not null check (planned_amount_paisa >= 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(mess_id,month_start,category)
);

create table public.bill_reminders (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  title text not null,
  amount_paisa bigint check (amount_paisa >= 0),
  due_at timestamptz not null,
  assigned_to uuid references auth.users(id),
  status text not null default 'pending' check (status in ('pending','paid','dismissed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  title text not null,
  storage_path text not null unique,
  mime_type text not null,
  byte_size bigint not null check (byte_size between 1 and 20971520),
  visibility text not null default 'managers' check (visibility in ('all_members','managers')),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  opened_by uuid not null references auth.users(id),
  subject text not null,
  details text not null,
  related_entity_type text,
  related_entity_id text,
  status text not null default 'open' check (status in ('open','under_review','resolved','dismissed')),
  resolution text,
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  kind text not null,
  title text not null,
  body text,
  target_path text,
  read_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications(mess_id,user_id,created_at desc) where read_at is null;

create table public.ocr_receipt_drafts (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id),
  storage_path text not null,
  extracted_fields jsonb not null default '{}'::jsonb,
  status text not null default 'needs_review' check (status in ('needs_review','accepted','discarded')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.manager_nominations (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_start date not null check (month_start = date_trunc('month',month_start)::date),
  nominee_user_id uuid not null references auth.users(id),
  nominated_by uuid not null references auth.users(id),
  recommendation text,
  created_at timestamptz not null default now(),
  unique(mess_id,month_start,nominee_user_id,nominated_by)
);
create table public.manager_votes (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_start date not null check (month_start = date_trunc('month',month_start)::date),
  voter_user_id uuid not null references auth.users(id),
  nominee_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(mess_id,month_start,voter_user_id)
);
create table public.manager_appointments (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_start date not null check (month_start = date_trunc('month',month_start)::date),
  appointee_user_id uuid not null references auth.users(id),
  appointed_role public.mess_role not null check (appointed_role in ('first_manager','second_manager')),
  appointed_by uuid not null references auth.users(id),
  appointment_mode text not null check (appointment_mode in ('direct','after_vote')),
  created_at timestamptz not null default now(),
  unique(mess_id,month_start,appointed_role)
);

-- Enable tenant checks on every module table. Private conversation rows are additionally member-scoped.
do $$
declare t text;
begin
  foreach t in array array[
    'feed_posts','bazar_lists','bazar_items','notices','polls','poll_votes','utilities',
    'conversations','conversation_members','messages','events','event_rsvps','leave_requests',
    'maintenance_tickets','budgets','bill_reminders','documents','disputes','notifications',
    'ocr_receipt_drafts','manager_nominations','manager_votes','manager_appointments'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_mess_member(mess_id))',t||'_tenant_select',t);
  end loop;
end $$;

-- Default tenant member writes; sensitive actions receive narrower policies below.
create policy "feed_posts_insert_self" on public.feed_posts for insert to authenticated
with check (public.is_mess_member(mess_id) and author_id=auth.uid());
create policy "feed_posts_update_author_or_manager" on public.feed_posts for update to authenticated
using (author_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.is_mess_member(mess_id));

create policy "bazar_lists_manage" on public.bazar_lists for all to authenticated
using (public.is_mess_member(mess_id)) with check (public.is_mess_member(mess_id));
create policy "bazar_items_manage" on public.bazar_items for all to authenticated
using (public.is_mess_member(mess_id)) with check (public.is_mess_member(mess_id));

create policy "notices_manager_manage" on public.notices for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "polls_member_create" on public.polls for insert to authenticated
with check (public.is_mess_member(mess_id) and created_by=auth.uid());
create policy "poll_votes_self" on public.poll_votes for all to authenticated
using (public.is_mess_member(mess_id) and user_id=auth.uid())
with check (public.is_mess_member(mess_id) and user_id=auth.uid());

create policy "utilities_manager_manage" on public.utilities for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "conversation_member_select" on public.conversations for select to authenticated
using (public.is_mess_member(mess_id) and exists(select 1 from public.conversation_members cm where cm.conversation_id=id and cm.user_id=auth.uid()));
create policy "conversation_members_self_or_manager" on public.conversation_members for all to authenticated
using (user_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.is_mess_member(mess_id));
create policy "messages_conversation_member" on public.messages for all to authenticated
using (public.is_mess_member(mess_id) and exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.user_id=auth.uid()))
with check (public.is_mess_member(mess_id) and sender_id=auth.uid() and exists(select 1 from public.conversation_members cm where cm.conversation_id=conversation_id and cm.user_id=auth.uid()));

create policy "events_member_create" on public.events for insert to authenticated
with check (public.is_mess_member(mess_id) and created_by=auth.uid());
create policy "event_rsvps_self" on public.event_rsvps for all to authenticated
using (public.is_mess_member(mess_id) and user_id=auth.uid())
with check (public.is_mess_member(mess_id) and user_id=auth.uid());

create policy "leave_requests_self_submit" on public.leave_requests for insert to authenticated
with check (public.is_mess_member(mess_id) and user_id=auth.uid());
create policy "leave_requests_review" on public.leave_requests for update to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) and reviewed_by=auth.uid());

create policy "maintenance_member_report" on public.maintenance_tickets for insert to authenticated
with check (public.is_mess_member(mess_id) and reported_by=auth.uid());
create policy "maintenance_manager_update" on public.maintenance_tickets for update to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "budgets_manager_manage" on public.budgets for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
create policy "bill_reminders_manager_manage" on public.bill_reminders for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "documents_member_read" on public.documents for select to authenticated
using (public.is_mess_member(mess_id) and (visibility='all_members' or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[])));
create policy "documents_manager_upload" on public.documents for insert to authenticated
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) and uploaded_by=auth.uid());

create policy "disputes_self_open" on public.disputes for insert to authenticated
with check (public.is_mess_member(mess_id) and opened_by=auth.uid());
create policy "disputes_manager_resolve" on public.disputes for update to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) and resolved_by=auth.uid());

create policy "notifications_self_manage" on public.notifications for all to authenticated
using (public.is_mess_member(mess_id) and user_id=auth.uid())
with check (public.is_mess_member(mess_id) and user_id=auth.uid());

create policy "ocr_draft_owner_manage" on public.ocr_receipt_drafts for all to authenticated
using (public.is_mess_member(mess_id) and uploaded_by=auth.uid())
with check (public.is_mess_member(mess_id) and uploaded_by=auth.uid());

create policy "nominations_member_create" on public.manager_nominations for insert to authenticated
with check (public.is_mess_member(mess_id) and nominated_by=auth.uid());
create policy "votes_member_cast" on public.manager_votes for insert to authenticated
with check (public.is_mess_member(mess_id) and voter_user_id=auth.uid());
create policy "appointments_owner_only" on public.manager_appointments for all to authenticated
using (public.has_mess_role(mess_id,array['owner']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner']::public.mess_role[]) and appointed_by=auth.uid());
