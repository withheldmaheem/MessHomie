-- MessHub tenancy foundation. Apply to a dedicated Supabase project only.
create extension if not exists pgcrypto;

create type public.mess_role as enum (
  'owner',
  'first_manager',
  'second_manager',
  'member',
  'archived_member'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  preferred_locale text not null default 'bn' check (preferred_locale in ('bn','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.messes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  slug text not null unique,
  owner_user_id uuid not null references auth.users(id),
  business_timezone text not null default 'Asia/Dhaka',
  currency_code char(3) not null default 'BDT',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mess_memberships (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.mess_role not null default 'member',
  status text not null default 'active' check (status in ('active','archived','removed')),
  joined_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (mess_id, user_id),
  unique (id, mess_id)
);

create index mess_memberships_user_status_idx
  on public.mess_memberships(user_id, status);
create index mess_memberships_mess_role_idx
  on public.mess_memberships(mess_id, role);

create table public.mess_invitations (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  token_hash text not null unique,
  intended_role public.mess_role not null default 'member'
    check (intended_role in ('member','first_manager','second_manager')),
  email_hint text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index mess_invitations_mess_expiry_idx
  on public.mess_invitations(mess_id, expires_at)
  where redeemed_at is null and revoked_at is null;

create table public.mess_audit_events (
  id bigint generated always as identity primary key,
  mess_id uuid not null references public.messes(id) on delete cascade,
  actor_user_id uuid references auth.users(id),
  event_type text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index mess_audit_events_mess_created_idx
  on public.mess_audit_events(mess_id, created_at desc);

-- SECURITY DEFINER helpers avoid recursive membership RLS evaluation.
create or replace function public.is_mess_member(p_mess_id uuid)
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.mess_memberships mm
    where mm.mess_id = p_mess_id
      and mm.user_id = auth.uid()
      and mm.status = 'active'
  );
$$;

create or replace function public.has_mess_role(p_mess_id uuid, p_roles public.mess_role[])
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.mess_memberships mm
    where mm.mess_id = p_mess_id
      and mm.user_id = auth.uid()
      and mm.status = 'active'
      and mm.role = any(p_roles)
  );
$$;

revoke all on function public.is_mess_member(uuid) from public;
revoke all on function public.has_mess_role(uuid, public.mess_role[]) from public;
grant execute on function public.is_mess_member(uuid) to authenticated;
grant execute on function public.has_mess_role(uuid, public.mess_role[]) to authenticated;

-- Atomic tenant creation: the caller becomes its Owner in the same transaction.
create or replace function public.create_mess(p_name text, p_slug text)
returns uuid
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_mess_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 80 then
    raise exception 'Mess name must be 2–80 characters';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) > 60 then
    raise exception 'Invalid mess slug';
  end if;

  insert into public.messes(name, slug, owner_user_id)
  values (trim(p_name), p_slug, v_user_id)
  returning id into v_mess_id;

  insert into public.mess_memberships(mess_id, user_id, role)
  values (v_mess_id, v_user_id, 'owner');

  insert into public.mess_audit_events(mess_id, actor_user_id, event_type, entity_type, entity_id)
  values (v_mess_id, v_user_id, 'mess.created', 'mess', v_mess_id::text);

  return v_mess_id;
end;
$$;
revoke all on function public.create_mess(text, text) from public;
grant execute on function public.create_mess(text, text) to authenticated;

-- Profile provisioning from Supabase Auth.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.messes enable row level security;
alter table public.mess_memberships enable row level security;
alter table public.mess_invitations enable row level security;
alter table public.mess_audit_events enable row level security;

create policy "profiles_select_self_or_shared_mess"
on public.profiles for select to authenticated
using (
  id = auth.uid()
  or exists (
    select 1
    from public.mess_memberships mine
    join public.mess_memberships theirs on theirs.mess_id = mine.mess_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id = profiles.id and theirs.status = 'active'
  )
);

create policy "profiles_update_self"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "messes_select_members"
on public.messes for select to authenticated
using (public.is_mess_member(id));

create policy "messes_update_owner"
on public.messes for update to authenticated
using (public.has_mess_role(id, array['owner']::public.mess_role[]))
with check (public.has_mess_role(id, array['owner']::public.mess_role[]));

create policy "memberships_select_same_mess"
on public.mess_memberships for select to authenticated
using (public.is_mess_member(mess_id));

create policy "memberships_update_owner"
on public.mess_memberships for update to authenticated
using (public.has_mess_role(mess_id, array['owner']::public.mess_role[]))
with check (public.has_mess_role(mess_id, array['owner']::public.mess_role[]));

create policy "invitations_manage_by_owner_or_manager"
on public.mess_invitations for all to authenticated
using (public.has_mess_role(mess_id, array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id, array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "audit_select_mess_members"
on public.mess_audit_events for select to authenticated
using (public.is_mess_member(mess_id));

-- Audit events are append-only for clients. Inserts are restricted to trusted server code.
revoke insert, update, delete on public.mess_audit_events from anon, authenticated;
grant select on public.mess_audit_events to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.messes, public.mess_memberships to authenticated;
grant select, insert, update, delete on public.mess_invitations to authenticated;
