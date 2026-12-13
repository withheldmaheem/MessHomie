-- Settlement payments that touch the common fund must be posted atomically to the append-only ledger.
alter table public.ledger_entries
  add column if not exists settlement_transfer_id uuid references public.settlement_transfers(id);

create unique index if not exists ledger_one_settlement_posting
  on public.ledger_entries(settlement_transfer_id)
  where settlement_transfer_id is not null;

create or replace function public.record_settlement_payment(p_transfer_id uuid,p_reference text default null)
returns uuid language plpgsql security definer set search_path=public,auth as $fn$
declare
  v public.settlement_transfers%rowtype;
  v_month date;
  v_amount bigint;
  v_description text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select st.* into v
    from public.settlement_transfers st
    where st.id=p_transfer_id
    for update;
  if not found or not public.has_mess_role(v.mess_id,array['owner','first_manager','second_manager']::public.mess_role[]) then
    raise exception 'Manager permission required' using errcode='42501';
  end if;
  if v.status<>'pending' then raise exception 'Transfer is no longer pending'; end if;
  if v.from_user_id=auth.uid() or v.to_user_id=auth.uid() then
    raise exception 'A settlement participant cannot confirm their own transfer' using errcode='42501';
  end if;
  if char_length(coalesce(p_reference,''))>120 then raise exception 'Payment reference too long'; end if;

  select month_start into v_month from public.month_periods
    where id=v.month_period_id and mess_id=v.mess_id;
  if v_month is null then raise exception 'Settlement month not found'; end if;

  update public.settlement_transfers
    set status='paid',paid_by=auth.uid(),paid_at=now(),
        payment_reference=nullif(trim(p_reference),'')
    where id=v.id;

  -- Member-to-member payments do not change the mess account. A fund leg does.
  if v.to_user_id is null then
    v_amount:=v.amount_paisa;
    v_description:='Settlement contribution received into common fund';
  elsif v.from_user_id is null then
    v_amount:=-v.amount_paisa;
    v_description:='Settlement paid from common fund';
  else
    v_amount:=0;
    v_description:='';
  end if;

  if v_amount<>0 then
    insert into public.ledger_entries(
      mess_id,account_id,kind,amount_paisa,period_month,description,actor_user_id,settlement_transfer_id
    ) values (
      v.mess_id,v.fund_account_id,'settlement',v_amount,v_month,
      v_description||coalesce(' · '||nullif(trim(p_reference),''),''),auth.uid(),v.id
    );
  end if;

  insert into public.mess_audit_events(mess_id,actor_user_id,event_type,entity_type,entity_id,details)
  values(v.mess_id,auth.uid(),'finance.settlement_paid','settlement_transfer',v.id::text,
    jsonb_build_object('amount_paisa',v.amount_paisa,'ledger_posted',v_amount<>0,'payment_reference',nullif(trim(p_reference),'')));
  return v.id;
end;
$fn$;

revoke all on function public.record_settlement_payment(uuid,text) from public,anon;
grant execute on function public.record_settlement_payment(uuid,text) to authenticated;
