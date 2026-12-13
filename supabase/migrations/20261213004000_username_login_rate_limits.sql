-- Rate limit username login attempts by hashed username and source IP buckets.
create table if not exists public.username_login_rate_limits (
  bucket_hash text primary key check (bucket_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts>=0),
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.username_login_rate_limits enable row level security;
revoke all on public.username_login_rate_limits from public,anon,authenticated,service_role;

create or replace function public.consume_username_login_limits(p_username_hash text,p_ip_hash text)
returns boolean language plpgsql security definer set search_path=public as $fn$
declare v_key text; v_limit integer; v_row public.username_login_rate_limits%rowtype;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_username_hash !~ '^[0-9a-f]{64}$' or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rate limit bucket';
  end if;
  for v_key,v_limit in
    select p_username_hash,8 union all select p_ip_hash,30
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_key,0));
    select * into v_row from public.username_login_rate_limits where bucket_hash=v_key for update;
    if not found then
      insert into public.username_login_rate_limits(bucket_hash,attempts,window_started_at,updated_at)
      values(v_key,1,now(),now());
    elsif v_row.blocked_until is not null and v_row.blocked_until>now() then
      return false;
    elsif v_row.window_started_at<now()-interval '15 minutes' then
      update public.username_login_rate_limits set attempts=1,window_started_at=now(),blocked_until=null,updated_at=now()
      where bucket_hash=v_key;
    elsif v_row.attempts>=v_limit then
      update public.username_login_rate_limits set blocked_until=coalesce(blocked_until,now()+interval '15 minutes'),updated_at=now()
      where bucket_hash=v_key;
      return false;
    else
      update public.username_login_rate_limits set attempts=attempts+1,
        blocked_until=case when attempts+1>=v_limit then now()+interval '15 minutes' else blocked_until end,
        updated_at=now() where bucket_hash=v_key;
    end if;
  end loop;
  return true;
end;
$fn$;

create or replace function public.clear_username_login_limit(p_username_hash text)
returns void language plpgsql security definer set search_path=public as $fn$
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_username_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid rate limit bucket'; end if;
  delete from public.username_login_rate_limits where bucket_hash=p_username_hash;
end;
$fn$;
revoke all on function public.consume_username_login_limits(text,text) from public,anon,authenticated;
revoke all on function public.clear_username_login_limit(text) from public,anon,authenticated;
grant execute on function public.consume_username_login_limits(text,text) to service_role;
grant execute on function public.clear_username_login_limit(text) to service_role;
