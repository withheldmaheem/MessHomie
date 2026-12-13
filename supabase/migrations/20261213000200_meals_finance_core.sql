-- MessHub operational and finance core. Apply after tenancy_foundation.
create type public.meal_slot as enum ('breakfast','lunch','dinner');
create type public.transaction_status as enum ('pending','approved','rejected','reversed');
create type public.ledger_entry_kind as enum ('deposit','expense','settlement','reversal','adjustment');
create type public.account_kind as enum ('cash','bank','mobile_wallet');
create type public.expense_split_policy as enum ('equal','meal_weighted','custom');

create table public.mess_settings (
  mess_id uuid primary key references public.messes(id) on delete cascade,
  default_breakfast boolean not null default false,
  default_lunch boolean not null default true,
  default_dinner boolean not null default true,
  meal_cutoff_minutes integer not null default 0 check (meal_cutoff_minutes between 0 and 1440),
  currency_minor_unit smallint not null default 2 check (currency_minor_unit = 2),
  updated_at timestamptz not null default now()
);

create table public.meal_patterns (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  name text not null,
  breakfast boolean not null default false,
  lunch boolean not null default true,
  dinner boolean not null default true,
  is_default boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id, mess_id)
);
create unique index one_default_meal_pattern_per_mess on public.meal_patterns(mess_id) where is_default;

create table public.meal_entries (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  meal_date date not null,
  slot public.meal_slot not null,
  units_milli integer not null default 1000 check (units_milli between 0 and 5000),
  source text not null default 'manual' check (source in ('pattern','manual','manager_correction')),
  note text,
  recorded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mess_id,user_id,meal_date,slot)
);

create table public.mess_accounts (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  name text not null,
  kind public.account_kind not null,
  is_reserve boolean not null default false,
  opening_balance_paisa bigint not null default 0,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id,mess_id)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  account_id uuid not null,
  amount_paisa bigint not null check (amount_paisa > 0),
  category text not null,
  description text not null,
  incurred_on date not null,
  split_policy public.expense_split_policy not null default 'equal',
  submitted_by uuid not null references auth.users(id),
  status public.transaction_status not null default 'pending',
  decided_by uuid references auth.users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (account_id,mess_id) references public.mess_accounts(id,mess_id),
  check (decided_by is null or decided_by <> submitted_by)
);

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  account_id uuid not null,
  member_user_id uuid not null references auth.users(id),
  amount_paisa bigint not null check (amount_paisa > 0),
  received_on date not null,
  reference text,
  submitted_by uuid not null references auth.users(id),
  status public.transaction_status not null default 'pending',
  decided_by uuid references auth.users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (account_id,mess_id) references public.mess_accounts(id,mess_id),
  check (decided_by is null or decided_by <> submitted_by)
);

create table public.ledger_entries (
  id bigint generated always as identity primary key,
  mess_id uuid not null references public.messes(id) on delete cascade,
  account_id uuid not null,
  kind public.ledger_entry_kind not null,
  amount_paisa bigint not null check (amount_paisa <> 0),
  expense_id uuid references public.expenses(id),
  deposit_id uuid references public.deposits(id),
  reverses_entry_id bigint references public.ledger_entries(id),
  period_month date not null,
  description text not null,
  actor_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (account_id,mess_id) references public.mess_accounts(id,mess_id),
  check (period_month = date_trunc('month', period_month)::date),
  check ((kind = 'reversal') = (reverses_entry_id is not null))
);
create unique index ledger_one_reversal_per_entry on public.ledger_entries(reverses_entry_id) where reverses_entry_id is not null;
create index ledger_mess_period_idx on public.ledger_entries(mess_id,period_month,created_at);

create table public.expense_allocations (
  id bigint generated always as identity primary key,
  mess_id uuid not null references public.messes(id) on delete cascade,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  allocated_paisa bigint not null check (allocated_paisa >= 0),
  allocation_weight_milli bigint not null default 0 check (allocation_weight_milli >= 0),
  unique(expense_id,user_id)
);

create table public.month_periods (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_start date not null check (month_start = date_trunc('month',month_start)::date),
  status text not null default 'open' check (status in ('open','frozen','settled')),
  frozen_by uuid references auth.users(id),
  frozen_at timestamptz,
  reopened_by uuid references auth.users(id),
  reopened_at timestamptz,
  reopen_reason text,
  unique(mess_id,month_start),
  check ((status = 'open' and frozen_at is null) or status <> 'open')
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  month_period_id uuid not null references public.month_periods(id),
  user_id uuid not null references auth.users(id),
  net_amount_paisa bigint not null,
  calculation jsonb not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(month_period_id,user_id)
);

-- Transaction approvals are maker-checker even if a client bypasses the UI.
create or replace function public.prevent_self_approval()
returns trigger language plpgsql set search_path=public as $$
begin
  if new.status in ('approved','rejected') and old.status = 'pending' then
    if new.decided_by is null or new.decided_by = new.submitted_by then
      raise exception 'A different authorized reviewer must decide this transaction' using errcode='42501';
    end if;
    new.decided_at := coalesce(new.decided_at,now());
  end if;
  return new;
end;
$$;
create trigger expenses_maker_checker before update of status on public.expenses
for each row execute function public.prevent_self_approval();
create trigger deposits_maker_checker before update of status on public.deposits
for each row execute function public.prevent_self_approval();

create or replace function public.reject_ledger_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'Ledger entries are append-only; create a reversal instead';
end;
$$;
create trigger ledger_no_update before update or delete on public.ledger_entries
for each row execute function public.reject_ledger_mutation();

-- Tenant RLS for operational and finance tables.
do $$
declare t text;
begin
  foreach t in array array[
    'mess_settings','meal_patterns','meal_entries','mess_accounts','expenses',
    'deposits','ledger_entries','expense_allocations','month_periods','settlements'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_mess_member(mess_id))',t||'_select_members',t);
  end loop;
end $$;

create policy "mess_settings_manage" on public.mess_settings for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "meal_patterns_manage" on public.meal_patterns for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "meal_entries_member_insert" on public.meal_entries for insert to authenticated
with check (public.is_mess_member(mess_id) and user_id = auth.uid() and recorded_by = auth.uid());
create policy "meal_entries_member_update" on public.meal_entries for update to authenticated
using (public.is_mess_member(mess_id) and (user_id = auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[])))
with check (public.is_mess_member(mess_id));

create policy "accounts_manage" on public.mess_accounts for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "expenses_submit" on public.expenses for insert to authenticated
with check (public.is_mess_member(mess_id) and submitted_by = auth.uid());
create policy "expenses_review" on public.expenses for update to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) and decided_by = auth.uid());

create policy "deposits_submit" on public.deposits for insert to authenticated
with check (public.is_mess_member(mess_id) and submitted_by = auth.uid());
create policy "deposits_review" on public.deposits for update to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) and decided_by = auth.uid());

create policy "ledger_insert_trusted_role" on public.ledger_entries for insert to authenticated
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) and actor_user_id = auth.uid());
revoke update,delete on public.ledger_entries from anon,authenticated;
grant select,insert on public.ledger_entries to authenticated;

create policy "allocations_manage" on public.expense_allocations for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "periods_manager_manage" on public.month_periods for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));

create policy "settlements_manager_manage" on public.settlements for all to authenticated
using (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
