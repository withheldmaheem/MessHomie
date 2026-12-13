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

-- Independent active manager used to confirm a fund settlement without being a transfer party.
insert into public.mess_memberships(mess_id,user_id,role)
values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','member')
on conflict(mess_id,user_id) do nothing;
insert into public.manager_appointments(mess_id,month_start,appointee_user_id,appointed_role,appointed_by,appointment_mode)
values('20000000-0000-4000-8000-000000000001',
  date_trunc('month',timezone('Asia/Dhaka',now()))::date,
  '10000000-0000-4000-8000-000000000002','first_manager',
  '10000000-0000-4000-8000-000000000001','direct');

DO $manager_appointment_notify$
BEGIN
  IF NOT EXISTS(select 1 from public.notifications where mess_id='20000000-0000-4000-8000-000000000001'
    and user_id='10000000-0000-4000-8000-000000000002' and actor_user_id='10000000-0000-4000-8000-000000000001'
    and kind='governance.manager_appointed') THEN
    RAISE EXCEPTION 'Manager appointment did not notify the appointee';
  END IF;
END $manager_appointment_notify$;

-- Finance fixtures validate the atomic settlement engine and common-fund reconciliation.
insert into public.mess_accounts(id,mess_id,name,kind,is_reserve,opening_balance_paisa,created_by)
values('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Common fund','cash',false,0,'10000000-0000-4000-8000-000000000001');
insert into public.month_periods(id,mess_id,month_start,status,frozen_by,frozen_at)
values('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','2026-11-01','frozen','10000000-0000-4000-8000-000000000001',now());
insert into public.deposits(id,mess_id,account_id,member_user_id,amount_paisa,received_on,reference,submitted_by,status,decided_by,decided_at)
values('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',1000,'2026-11-05','Test deposit','10000000-0000-4000-8000-000000000001','approved','10000000-0000-4000-8000-000000000003',now());
insert into public.deposits(id,mess_id,account_id,member_user_id,amount_paisa,received_on,reference,submitted_by,status,decided_by,decided_at)
values('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',200,'2026-11-08','Fund reconciliation excess','10000000-0000-4000-8000-000000000001','approved','10000000-0000-4000-8000-000000000003',now());

insert into public.expenses(id,mess_id,account_id,amount_paisa,category,description,incurred_on,split_policy,submitted_by,status,decided_by,decided_at)
values('60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',1000,'bazar','Test groceries','2026-11-07','equal','10000000-0000-4000-8000-000000000001','approved','10000000-0000-4000-8000-000000000003',now());
insert into public.expense_allocations(mess_id,expense_id,user_id,allocated_paisa,allocation_weight_milli) values
('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',500,1000),
('20000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',500,1000);

-- Notification triggers create recipient-scoped inbox rows for notices and manager queues.
insert into public.notices(id,mess_id,title,body,priority,published_by)
values('80000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Water outage','Water will be unavailable tomorrow.','important','10000000-0000-4000-8000-000000000001');
DO $notify$
BEGIN
  IF NOT EXISTS(select 1 from public.notifications where mess_id='20000000-0000-4000-8000-000000000001'
    and user_id='10000000-0000-4000-8000-000000000003' and actor_user_id='10000000-0000-4000-8000-000000000001'
    and kind='notice.published' and target_path='/app/notices') THEN
    RAISE EXCEPTION 'Notice publication did not create member notification';
  END IF;
END $notify$;

insert into public.leave_requests(id,mess_id,user_id,starts_on,ends_on,reason,status)
values('70000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','2026-11-20','2026-11-21','Family visit','pending');
DO $manager_notify$
BEGIN
  IF NOT EXISTS(select 1 from public.notifications where mess_id='20000000-0000-4000-8000-000000000001'
    and user_id='10000000-0000-4000-8000-000000000002' and actor_user_id='10000000-0000-4000-8000-000000000003'
    and kind='leave.pending' and target_path='/app/leave') THEN
    RAISE EXCEPTION 'Leave request did not notify the currently appointed manager';
  END IF;
END $manager_notify$;

-- The privileged dispatcher can claim a push job; authenticated users cannot edit dispatch state.
SELECT set_config('request.jwt.claim.role','service_role',true);
SET LOCAL ROLE service_role;
DO $push_claim$
BEGIN
  IF NOT public.claim_notification_push((SELECT id FROM public.notifications
    WHERE mess_id='20000000-0000-4000-8000-000000000001' AND user_id='10000000-0000-4000-8000-000000000003'
      AND kind='notice.published' LIMIT 1)) THEN
    RAISE EXCEPTION 'Service role could not claim a notification push';
  END IF;
END $push_claim$;
RESET ROLE;
SELECT set_config('request.jwt.claim.role','authenticated',true);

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
  IF has_column_privilege('authenticated','public.notifications','push_dispatched_at','UPDATE') THEN RAISE EXCEPTION 'notification push state update unexpectedly granted'; END IF;
  IF has_function_privilege('authenticated','public.claim_notification_push(uuid)','EXECUTE') THEN RAISE EXCEPTION 'notification push claim unexpectedly executable by authenticated'; END IF;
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
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
DO $test$
BEGIN
  IF public.has_mess_role('20000000-0000-4000-8000-000000000001',array['first_manager']::public.mess_role[]) THEN
    RAISE EXCEPTION 'Future manager appointment granted privileges early';
  END IF;
END $test$;

-- Owner reconciliation produces a balanced debtor-to-creditor transfer and closes the period.
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
DO $test$
DECLARE v_count integer; v_from uuid; v_to uuid; v_amount bigint; v_status text; v_fund_transfer uuid;
BEGIN
  v_count:=public.generate_mess_settlement('20000000-0000-4000-8000-000000000001','2026-11-01','30000000-0000-4000-8000-000000000001');
  IF v_count<>2 THEN RAISE EXCEPTION 'Expected member transfer plus common-fund transfer, got %',v_count; END IF;
  SELECT from_user_id,to_user_id,amount_paisa INTO v_from,v_to,v_amount
    FROM public.settlement_transfers WHERE month_period_id='40000000-0000-4000-8000-000000000001'
      AND from_user_id='10000000-0000-4000-8000-000000000003';
  IF v_from<>'10000000-0000-4000-8000-000000000003' OR v_to<>'10000000-0000-4000-8000-000000000001' OR v_amount<>500 THEN
    RAISE EXCEPTION 'Member settlement transfer amounts or parties are incorrect';
  END IF;
  SELECT id INTO v_fund_transfer FROM public.settlement_transfers
    WHERE month_period_id='40000000-0000-4000-8000-000000000001' AND from_user_id IS NULL
      AND to_user_id='10000000-0000-4000-8000-000000000001' AND amount_paisa=200;
  IF v_fund_transfer IS NULL THEN RAISE EXCEPTION 'Expected a 200-paisa common-fund payout'; END IF;
  SELECT status INTO v_status FROM public.month_periods WHERE id='40000000-0000-4000-8000-000000000001';
  IF v_status<>'settled' THEN RAISE EXCEPTION 'Month was not marked settled'; END IF;
  PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  PERFORM public.record_settlement_payment(v_fund_transfer,'CI settlement payout');
  IF NOT EXISTS(select 1 from public.ledger_entries where settlement_transfer_id=v_fund_transfer
      and kind='settlement' and amount_paisa=-200 and period_month='2026-11-01') THEN
    RAISE EXCEPTION 'Fund settlement payment was not posted atomically to ledger';
  END IF;
  IF NOT EXISTS(select 1 from public.settlement_transfers where id=v_fund_transfer and status='paid') THEN
    RAISE EXCEPTION 'Fund settlement transfer was not marked paid';
  END IF;
END $test$;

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
