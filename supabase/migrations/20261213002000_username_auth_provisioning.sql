-- Provision the optional login username from trusted invitation registration metadata.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path=public as $fn$
begin
  insert into public.profiles(id,display_name,username)
  values(new.id,coalesce(new.raw_user_meta_data->>'display_name',''),nullif(lower(trim(new.raw_user_meta_data->>'username')),''))
  on conflict(id) do update set
    display_name=excluded.display_name,
    username=coalesce(public.profiles.username,excluded.username);
  return new;
end;
$fn$;
