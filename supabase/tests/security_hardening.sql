-- Static regression assertions for security_financial_delivery_hardening.
do $$
begin
  if has_table_privilege('authenticated','public.mess_accounts','INSERT')
     or has_table_privilege('authenticated','public.mess_accounts','UPDATE')
     or has_table_privilege('authenticated','public.mess_accounts','DELETE') then
    raise exception 'Authenticated clients must not directly mutate mess_accounts';
  end if;
  if has_function_privilege('anon','public.create_mess_account(uuid,text,public.account_kind,boolean)','EXECUTE') then
    raise exception 'Anonymous users must not create mess accounts';
  end if;
  if not has_function_privilege('authenticated','public.create_mess_account(uuid,text,public.account_kind,boolean)','EXECUTE') then
    raise exception 'Authenticated manager RPC grant missing';
  end if;
  if not exists(select 1 from pg_trigger where tgname='deposits_submitter_identity_guard' and not tgisinternal) then
    raise exception 'Deposit submitter identity guard missing';
  end if;
  if not exists(select 1 from pg_trigger where tgname='poll_vote_guard' and not tgisinternal) then
    raise exception 'Poll vote database guard missing';
  end if;
  if not exists(select 1 from pg_trigger where tgname='leave_review_guard' and not tgisinternal) then
    raise exception 'Leave review database guard missing';
  end if;
  if position('is_conversation_member' in pg_get_functiondef('public.edit_messhub_message(uuid,text)'::regprocedure))=0
     or position('is_conversation_member' in pg_get_functiondef('public.delete_messhub_message(uuid)'::regprocedure))=0 then
    raise exception 'Private chat membership checks missing from message RPCs';
  end if;
  if position('status=''reversed''' in pg_get_functiondef('public.reverse_ledger_entry(bigint,text)'::regprocedure))=0 then
    raise exception 'Ledger reversal must update the source transaction';
  end if;
  if to_regclass('public.push_delivery_attempts') is null then
    raise exception 'Per-device push delivery tracking table missing';
  end if;
  if has_function_privilege('authenticated','public.meal_cutoff_passed(uuid,date,public.meal_slot)','EXECUTE')
     or has_function_privilege('anon','public.meal_cutoff_passed(uuid,date,public.meal_slot)','EXECUTE') then
    raise exception 'Internal meal cutoff helper must not be directly executable by client roles';
  end if;
  if position('is_conversation_member' in pg_get_functiondef('public.edit_messhub_message(uuid,text)'::regprocedure)) = 0 then
    raise exception 'Message edit RPC must enforce private conversation membership';
  end if;
  if position('is_conversation_member' in pg_get_functiondef('public.delete_messhub_message(uuid)'::regprocedure)) = 0 then
    raise exception 'Message delete RPC must enforce private conversation membership';
  end if;
  if exists(select 1 from pg_policies where schemaname='public' and tablename='bazar_lists'
      and policyname='bazar_lists_member_insert') then
    raise exception 'Redundant bazar_lists_member_insert policy should be removed';
  end if;
  if to_regclass('public.bazar_lists_id_mess_unique') is not null
     or to_regclass('public.month_periods_id_mess_unique') is not null then
    raise exception 'Duplicate standalone unique indexes were not removed';
  end if;
  if to_regclass('public.bazar_lists_id_mess_uq') is null
     or to_regclass('public.month_periods_id_mess_uq') is null then
    raise exception 'Composite unique indexes required by foreign keys must remain';
  end if;
  if exists(
    select 1 from pg_policies
    where schemaname='public'
      and (
        (lower(coalesce(qual,'')) like '%auth.uid()%' and lower(coalesce(qual,'')) not like '%select auth.uid()%')
        or (lower(coalesce(with_check,'')) like '%auth.uid()%' and lower(coalesce(with_check,'')) not like '%select auth.uid()%')
      )
  ) then
    raise exception 'RLS auth.uid() calls must use scalar subqueries';
  end if;
end;
$$;
