-- Per-member notice acknowledgement and manager-visible seen-by tracking.
create table public.notice_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  notice_id uuid not null references public.notices(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  acknowledged_at timestamptz not null default now(),
  unique(notice_id,user_id)
);
alter table public.notice_acknowledgements enable row level security;
create policy notice_acknowledgements_member_read on public.notice_acknowledgements
  for select to authenticated using (public.is_mess_member(mess_id));
create policy notice_acknowledgements_self_insert on public.notice_acknowledgements
  for insert to authenticated with check (
    user_id=auth.uid() and public.is_mess_member(mess_id)
    and exists(select 1 from public.notices n where n.id=notice_acknowledgements.notice_id and n.mess_id=notice_acknowledgements.mess_id)
  );
revoke update,delete on public.notice_acknowledgements from anon,authenticated;
grant select,insert on public.notice_acknowledgements to authenticated;
