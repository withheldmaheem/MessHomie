-- Ensure PostgREST can resolve profile embeds for tenant-owned user references.
-- Auth profile trigger provisions new rows; this backfills users created before the trigger.
insert into public.profiles(id, display_name)
select u.id, coalesce(
  nullif(u.raw_user_meta_data->>'display_name',''),
  nullif(u.raw_user_meta_data->>'full_name',''),
  split_part(coalesce(u.email,''),'@',1),
  ''
)
from auth.users u
on conflict (id) do nothing;

do $$
declare
  item record;
  constraint_name text;
begin
  for item in
    select * from (values
      ('mess_memberships','user_id'),
      ('meal_entries','user_id'),
      ('feed_posts','author_id'),
      ('bazar_lists','created_by'),
      ('notices','published_by'),
      ('polls','created_by'),
      ('poll_votes','user_id'),
      ('events','created_by'),
      ('event_rsvps','user_id'),
      ('leave_requests','user_id'),
      ('maintenance_tickets','reported_by'),
      ('budgets','created_by'),
      ('bill_reminders','created_by'),
      ('documents','uploaded_by'),
      ('disputes','opened_by'),
      ('notifications','user_id'),
      ('ocr_receipt_drafts','uploaded_by'),
      ('manager_nominations','nominated_by'),
      ('manager_nominations','nominee_user_id'),
      ('manager_votes','voter_user_id'),
      ('manager_votes','nominee_user_id'),
      ('manager_appointments','appointee_user_id'),
      ('manager_appointments','appointed_by')
    ) as x(table_name,column_name)
  loop
    constraint_name := item.table_name || '_' || item.column_name || '_profile_fk';
    if not exists (
      select 1 from pg_constraint
      where conname = constraint_name
        and conrelid = format('public.%I',item.table_name)::regclass
    ) then
      execute format(
        'alter table public.%I add constraint %I foreign key (%I) references public.profiles(id) on delete restrict',
        item.table_name, constraint_name, item.column_name
      );
    end if;
  end loop;
end $$;

-- A profile must remain present while it is referenced by retained mess history.
