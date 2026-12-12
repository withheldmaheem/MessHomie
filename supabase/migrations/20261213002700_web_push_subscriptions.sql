-- Per-member browser push subscriptions; subscription secrets remain tenant-scoped and private.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  expiration_time timestamptz,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique(mess_id,user_id,id)
);
alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_self_read on public.push_subscriptions
  for select to authenticated using (public.is_mess_member(mess_id) and user_id=auth.uid());
create policy push_subscriptions_self_insert on public.push_subscriptions
  for insert to authenticated with check (public.is_mess_member(mess_id) and user_id=auth.uid());
create policy push_subscriptions_self_update on public.push_subscriptions
  for update to authenticated using (public.is_mess_member(mess_id) and user_id=auth.uid())
  with check (public.is_mess_member(mess_id) and user_id=auth.uid());
create policy push_subscriptions_self_delete on public.push_subscriptions
  for delete to authenticated using (public.is_mess_member(mess_id) and user_id=auth.uid());
grant select,insert,update,delete on public.push_subscriptions to authenticated;
