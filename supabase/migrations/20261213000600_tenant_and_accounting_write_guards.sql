-- Close direct-write paths around server-controlled accounting and tenant identity.
revoke insert, update, delete on public.month_periods from anon, authenticated;
revoke insert, update, delete on public.expense_allocations from anon, authenticated;
grant select on public.month_periods, public.expense_allocations to authenticated;

create or replace function public.guard_tenant_identity()
returns trigger
language plpgsql
security definer
set search_path=public,auth
as $$
declare v_owner uuid;
begin
  if tg_table_name='messes' then
    if new.owner_user_id <> old.owner_user_id then
      raise exception 'Mess ownership transfer requires the dedicated ownership transfer workflow' using errcode='42501';
    end if;
    return new;
  end if;

  if tg_op='DELETE' then
    select owner_user_id into v_owner from public.messes where id=old.mess_id;
    if old.user_id=v_owner or old.role='owner' then
      raise exception 'The Owner membership cannot be deleted' using errcode='42501';
    end if;
    return old;
  end if;

  if new.mess_id <> old.mess_id or new.user_id <> old.user_id then
    raise exception 'Membership tenant and user identity are immutable' using errcode='42501';
  end if;
  select owner_user_id into v_owner from public.messes where id=old.mess_id;
  if old.user_id=v_owner or old.role='owner' then
    raise exception 'The Owner membership cannot be changed' using errcode='42501';
  end if;
  if new.role='owner' then
    raise exception 'Only the designated mess owner may hold the Owner role' using errcode='42501';
  end if;
  return new;
end;
$$;

create trigger messes_owner_identity_guard
before update of owner_user_id on public.messes
for each row execute function public.guard_tenant_identity();

create trigger membership_identity_guard
before update or delete on public.mess_memberships
for each row execute function public.guard_tenant_identity();

-- The designated owner is the only membership that may have the owner role.
create or replace function public.validate_owner_membership()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_owner uuid;
begin
  select owner_user_id into v_owner from public.messes where id=new.mess_id;
  if new.role='owner' and new.user_id<>v_owner then
    raise exception 'Owner role must match mess owner_user_id' using errcode='42501';
  end if;
  if new.user_id=v_owner and new.role<>'owner' then
    raise exception 'Designated owner membership must retain Owner role' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger membership_owner_role_guard
before insert or update of role,user_id,mess_id on public.mess_memberships
for each row execute function public.validate_owner_membership();
