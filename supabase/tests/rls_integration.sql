\set ON_ERROR_STOP on
BEGIN;

-- Deterministic tenant fixtures for isolated RLS checks.
insert into auth.users(id,email,raw_user_meta_data) values
('10000000-0000-4000-8000-000000000001','owner-a@example.test','{"display_name":"Owner A","username":"owner_a"}'),
('10000000-0000-4000-8000-000000000002','owner-b@example.test','{"display_name":"Owner B","username":"owner_b"}'),
('10000000-0000-4000-8000-000000000003','member-a@example.test','{"display_name":"Member A","username":"member_a"}')
on conflict(id) do nothing;

insert into public.messes(id,name,slug,owner_user_id) values
('20000000-0000-4000-8000-000000000001','Tenant A','tenant-a','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','Tenant B','tenant-b','10000000-0000-4000-8000-000000000002')
on conflict(id) do nothing;

insert into public.mess_memberships(mess_id,user_id,role) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner'),
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','member'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','owner')
on conflict(mess_id,user_id) do nothing;

-- Monthly manager permissions must follow the current Dhaka-month appointment, not a future membership role.
insert into public.manager_appointments(mess_id,month_start,appointee_user_id,appointed_role,appointed_by,appointment_mode)
values(
  '20000000-0000-4000-8000-000000000001',
  (date_trunc('month',timezone('Asia/Dhaka',now()))+interval '1 month')::date,
  '10000000-0000-4000-8000-000000000003','first_manager',
  '10000000-0000-4000-8000-000000000001','direct'
);

-- Direct table writes to sensitive state must be denied; the UI uses audited RPCs.
DO $$
BEGIN
  IF has_table_privilege('authenticated','public.meal_entries','INSERT') THEN RAISE EXCEPTION 'meal_entries direct INSERT unexpectedly granted'; END IF;
  IF has_table_privilege('authenticated','public.meal_entries','UPDATE') THEN RAISE EXCEPTION 'meal_entries direct UPDATE unexpectedly granted'; END IF;
  IF has_table_privilege('authenticated','public.mess_memberships','UPDATE') THEN RAISE EXCEPTION 'membership direct UPDATE unexpectedly granted'; END IF;
  IF has_table_privilege('authenticated','public.month_periods','UPDATE') THEN RAISE EXCEPTION 'month period direct UPDATE unexpectedly granted'; END IF;
  IF has_table_privilege('authenticated','public.ledger_entries','UPDATE') THEN RAISE EXCEPTION 'ledger UPDATE unexpectedly granted'; END IF;
  IF has_column_privilege('authenticated','public.notifications','read_at','UPDATE') IS FALSE THEN RAISE EXCEPTION 'notification read_at update missing'; END IF;
  IF has_column_privilege('authenticated','public.notifications','title','UPDATE') THEN RAISE EXCEPTION 'notification title update unexpectedly granted'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.messes WHERE id='20000000-0000-4000-8000-000000000002';
  IF n<>0 THEN RAISE EXCEPTION 'Tenant A can read Tenant B mess'; END IF;
  SELECT count(*) INTO n FROM public.mess_memberships WHERE mess_id='20000000-0000-4000-8000-000000000002';
  IF n<>0 THEN RAISE EXCEPTION 'Tenant A can read Tenant B memberships'; END IF;
  SELECT count(*) INTO n FROM public.mess_settings WHERE mess_id='20000000-0000-4000-8000-000000000002';
  IF n<>0 THEN RAISE EXCEPTION 'Tenant A can read Tenant B settings'; END IF;
END $$;

-- Owner A can see their own tenant and the member in that same tenant.
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.messes WHERE id='20000000-0000-4000-8000-000000000001';
  IF n<>1 THEN RAISE EXCEPTION 'Tenant owner cannot read own mess'; END IF;
  SELECT count(*) INTO n FROM public.profiles WHERE id='10000000-0000-4000-8000-000000000003';
  IF n<>1 THEN RAISE EXCEPTION 'Shared-mess profile visibility failed'; END IF;
END $$;

-- A future appointment does not grant manager privileges early.
DO $
BEGIN
  IF public.has_mess_role('20000000-0000-4000-8000-000000000001',array['first_manager']::public.mess_role[]) THEN
    RAISE EXCEPTION 'Future manager appointment granted privileges early';
  END IF;
END $;

-- A normal member cannot create manager-only meal patterns.
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
DO $$
BEGIN
  BEGIN
    PERFORM public.create_meal_pattern('20000000-0000-4000-8000-000000000001','Unauthorized',true,true,true,false);
    RAISE EXCEPTION 'Member unexpectedly created a manager meal pattern';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- The database, not the browser, enforces meal cutoffs.
DO $$
BEGIN
  BEGIN
    PERFORM public.save_meal_entry('20000000-0000-4000-8000-000000000001','2000-01-01','breakfast',1000,null);
    RAISE EXCEPTION 'Past meal entry unexpectedly bypassed cutoff';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM='Past meal entry unexpectedly bypassed cutoff' THEN RAISE; END IF;
  END;
END $$;

RESET ROLE;
ROLLBACK;
