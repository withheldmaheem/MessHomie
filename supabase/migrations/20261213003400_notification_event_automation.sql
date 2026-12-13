-- Event-driven notification inbox. Each recipient receives a tenant-scoped, expiring row.
alter table public.notifications
  add column if not exists actor_user_id uuid references auth.users(id) on delete set null;

create index if not exists notifications_actor_idx on public.notifications(mess_id,actor_user_id,created_at desc);

create or replace function public.insert_mess_notification(
  p_mess_id uuid,p_user_id uuid,p_actor_user_id uuid,p_kind text,p_title text,p_body text,p_target_path text
) returns void language plpgsql security definer set search_path=public as $fn$
begin
  if p_user_id is null or p_user_id=p_actor_user_id then return; end if;
  if not exists(select 1 from public.mess_memberships
    where mess_id=p_mess_id and user_id=p_user_id and status='active') then return; end if;
  insert into public.notifications(mess_id,user_id,actor_user_id,kind,title,body,target_path,expires_at)
  values(p_mess_id,p_user_id,p_actor_user_id,left(p_kind,80),left(p_title,160),left(coalesce(p_body,''),500),
    left(p_target_path,300),now()+interval '30 days');
end;
$fn$;
revoke all on function public.insert_mess_notification(uuid,uuid,uuid,text,text,text,text) from public,anon,authenticated;

create or replace function public.notify_active_mess_members()
returns trigger language plpgsql security definer set search_path=public as $fn$
declare v_actor uuid; v_kind text; v_title text; v_body text; v_path text; v_member record;
begin
  if tg_table_name='notices' then
    v_actor:=new.published_by;
    v_kind:='notice.published';v_title:='New notice: '||new.title;v_body:=left(new.body,180);v_path:='/app/notices';
  elsif tg_table_name='polls' then
    v_actor:=new.created_by;v_kind:='poll.created';v_title:='New poll: '||new.question;v_body:='A new mess poll is ready for your vote.';v_path:='/app/polls';
  else
    v_actor:=new.created_by;v_kind:='event.created';v_title:='New event: '||new.title;v_body:=coalesce(new.location,'A new mess event has been planned.');v_path:='/app/events';
  end if;
  for v_member in select user_id from public.mess_memberships
    where mess_id=new.mess_id and status='active' and user_id<>v_actor
  loop
    perform public.insert_mess_notification(new.mess_id,v_member.user_id,v_actor,v_kind,v_title,v_body,v_path);
  end loop;
  return new;
end;
$fn$;

create trigger notices_notify_members after insert on public.notices
  for each row execute function public.notify_active_mess_members();
create trigger polls_notify_members after insert on public.polls
  for each row execute function public.notify_active_mess_members();
create trigger events_notify_members after insert on public.events
  for each row execute function public.notify_active_mess_members();

create or replace function public.notify_mess_message()
returns trigger language plpgsql security definer set search_path=public as $fn$
declare v_member record;
begin
  for v_member in select cm.user_id from public.conversation_members cm
    where cm.mess_id=new.mess_id and cm.conversation_id=new.conversation_id and cm.user_id<>new.sender_id
  loop
    perform public.insert_mess_notification(new.mess_id,v_member.user_id,new.sender_id,'message.new',
      'New message',left(new.body,160),'/app/messages?conversation='||new.conversation_id::text);
  end loop;
  return new;
end;
$fn$;
create trigger messages_notify_members after insert on public.messages
  for each row execute function public.notify_mess_message();

create or replace function public.notify_bazar_assignee()
returns trigger language plpgsql security definer set search_path=public as $fn$
begin
  if new.assigned_to is not null and (tg_op='INSERT' or new.assigned_to is distinct from old.assigned_to) then
    perform public.insert_mess_notification(new.mess_id,new.assigned_to,auth.uid(),'bazar.assigned',
      'Bazar assigned: '||new.title,'A shopping list has been assigned to you.','/app/bazar');
  end if;
  return new;
end;
$fn$;
create trigger bazar_assignment_notify after insert or update of assigned_to on public.bazar_lists
  for each row execute function public.notify_bazar_assignee();

create or replace function public.notify_mess_managers()
returns trigger language plpgsql security definer set search_path=public as $fn$
declare v_actor uuid; v_kind text; v_title text; v_body text; v_path text; v_manager record;
begin
  if tg_table_name='expenses' then
    v_actor:=new.submitted_by;v_kind:='expense.pending';v_title:='Expense awaiting review';v_body:=new.description;v_path:='/app/finance';
  elsif tg_table_name='deposits' then
    v_actor:=new.submitted_by;v_kind:='deposit.pending';v_title:='Deposit awaiting review';v_body:=coalesce(new.reference,'A member deposit needs review.');v_path:='/app/finance';
  elsif tg_table_name='leave_requests' then
    v_actor:=new.user_id;v_kind:='leave.pending';v_title:='Leave request awaiting review';v_body:=new.starts_on::text||' – '||new.ends_on::text;v_path:='/app/leave';
  else
    v_actor:=new.reported_by;v_kind:='maintenance.new';v_title:='New maintenance request: '||new.title;v_body:=new.description;v_path:='/app/maintenance';
  end if;
  for v_manager in
    select m.user_id from public.mess_memberships m
    where m.mess_id=new.mess_id and m.status='active' and (
      m.role='owner' or exists(
        select 1 from public.manager_appointments a
        where a.mess_id=m.mess_id and a.appointee_user_id=m.user_id
          and a.month_start=date_trunc('month',timezone('Asia/Dhaka',now()))::date
      )
    )
  loop
    perform public.insert_mess_notification(new.mess_id,v_manager.user_id,v_actor,v_kind,v_title,v_body,v_path);
  end loop;
  return new;
end;
$fn$;
create trigger expenses_notify_managers after insert on public.expenses
  for each row when (new.status='pending') execute function public.notify_mess_managers();
create trigger deposits_notify_managers after insert on public.deposits
  for each row when (new.status='pending') execute function public.notify_mess_managers();
create trigger leave_requests_notify_managers after insert on public.leave_requests
  for each row when (new.status='pending') execute function public.notify_mess_managers();
create trigger maintenance_notify_managers after insert on public.maintenance_tickets
  for each row execute function public.notify_mess_managers();

create or replace function public.notify_submission_owner()
returns trigger language plpgsql security definer set search_path=public as $fn$
declare v_recipient uuid; v_actor uuid; v_kind text; v_title text; v_body text; v_path text;
begin
  if old.status is not distinct from new.status then return new; end if;
  if tg_table_name='expenses' then
    v_recipient:=new.submitted_by;v_actor:=new.decided_by;v_kind:='expense.'||new.status;
    v_title:='Expense '||new.status;v_body:=new.description;v_path:='/app/finance';
  elsif tg_table_name='deposits' then
    v_recipient:=new.submitted_by;v_actor:=new.decided_by;v_kind:='deposit.'||new.status;
    v_title:='Deposit '||new.status;v_body:=coalesce(new.reference,'Your deposit review is complete.');v_path:='/app/finance';
  elsif tg_table_name='leave_requests' then
    v_recipient:=new.user_id;v_actor:=new.reviewed_by;v_kind:='leave.'||new.status;
    v_title:='Leave request '||new.status;v_body:=new.starts_on::text||' – '||new.ends_on::text;v_path:='/app/leave';
  else
    v_recipient:=new.reported_by;v_actor:=auth.uid();v_kind:='maintenance.updated';
    v_title:='Maintenance request updated';v_body:='Status: '||new.status;v_path:='/app/maintenance';
  end if;
  perform public.insert_mess_notification(new.mess_id,v_recipient,v_actor,v_kind,v_title,v_body,v_path);
  return new;
end;
$fn$;
create trigger expenses_notify_submitter after update of status on public.expenses
  for each row execute function public.notify_submission_owner();
create trigger deposits_notify_submitter after update of status on public.deposits
  for each row execute function public.notify_submission_owner();
create trigger leave_requests_notify_member after update of status on public.leave_requests
  for each row execute function public.notify_submission_owner();
create trigger maintenance_notify_reporter after update of status on public.maintenance_tickets
  for each row execute function public.notify_submission_owner();

-- Supabase Realtime delivers new inbox rows to active sessions; push dispatch is then invoked per recipient.
do $pub$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$pub$;

-- A single worker claims each notification so multiple signed-in devices cannot fan out duplicate pushes.
alter table public.notifications
  add column if not exists push_claimed_at timestamptz,
  add column if not exists push_dispatched_at timestamptz;
create index if not exists notifications_push_outbox_idx
  on public.notifications(created_at) where push_dispatched_at is null;

create or replace function public.claim_notification_push(p_notification_id uuid)
returns boolean language plpgsql security definer set search_path=public as $claim$
begin
  if coalesce(auth.role(),'')<>'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  update public.notifications
    set push_claimed_at=now()
    where id=p_notification_id and push_dispatched_at is null
      and (push_claimed_at is null or push_claimed_at<now()-interval '5 minutes');
  return found;
end;
$claim$;
revoke all on function public.claim_notification_push(uuid) from public,anon,authenticated;
grant execute on function public.claim_notification_push(uuid) to service_role;

create or replace function public.protect_notification_push_state()
returns trigger language plpgsql set search_path=public as $guard$
begin
  if coalesce(auth.role(),'')<>'service_role' and (
    new.push_claimed_at is distinct from old.push_claimed_at or
    new.push_dispatched_at is distinct from old.push_dispatched_at
  ) then
    raise exception 'Push dispatch state is server managed' using errcode='42501';
  end if;
  return new;
end;
$guard$;
create trigger notifications_protect_push_state before update on public.notifications
  for each row execute function public.protect_notification_push_state();

create or replace function public.notify_manager_appointment()
returns trigger language plpgsql security definer set search_path=public as $fn$
begin
  perform public.insert_mess_notification(new.mess_id,new.appointee_user_id,new.appointed_by,
    'governance.manager_appointed','You have been appointed as '||replace(new.appointed_role::text,'_',' '),
    'Your monthly manager appointment begins '||new.month_start::text||'.','/app/owner');
  return new;
end;
$fn$;
create trigger manager_appointment_notify_member after insert on public.manager_appointments
  for each row execute function public.notify_manager_appointment();
