-- Protect Wi-Fi and utility credentials at the column privilege layer.
revoke select on public.utilities from anon, authenticated;
grant select (
  id,mess_id,utility_type,label,provider,account_reference,
  monthly_cost_paisa,renewal_date,created_by,created_at
) on public.utilities to authenticated;

create or replace function public.get_utility_secret(p_utility_id uuid)
returns text
language plpgsql
security definer
set search_path=public,auth
as $$
declare v_secret text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;
  select u.secret_value_encrypted into v_secret
  from public.utilities u
  where u.id=p_utility_id
    and u.utility_type='wifi'
    and public.is_mess_member(u.mess_id);
  if not found then
    raise exception 'Wi-Fi secret not available for this active membership' using errcode='42501';
  end if;
  return v_secret;
end;
$$;
revoke all on function public.get_utility_secret(uuid) from public,anon;
grant execute on function public.get_utility_secret(uuid) to authenticated;
