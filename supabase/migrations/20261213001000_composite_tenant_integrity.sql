-- Composite tenant foreign keys prevent cross-mess references even when IDs are guessed.
create unique index if not exists bazar_lists_id_mess_uq on public.bazar_lists(id,mess_id);
create unique index if not exists polls_id_mess_uq on public.polls(id,mess_id);
create unique index if not exists events_id_mess_uq on public.events(id,mess_id);
create unique index if not exists expenses_id_mess_uq on public.expenses(id,mess_id);
create unique index if not exists month_periods_id_mess_uq on public.month_periods(id,mess_id);

alter table public.bazar_items drop constraint if exists bazar_items_list_id_fkey;
alter table public.bazar_items add constraint bazar_items_list_tenant_fk
  foreign key(list_id,mess_id) references public.bazar_lists(id,mess_id) on delete cascade;

alter table public.poll_votes drop constraint if exists poll_votes_poll_id_fkey;
alter table public.poll_votes add constraint poll_votes_poll_tenant_fk
  foreign key(poll_id,mess_id) references public.polls(id,mess_id) on delete cascade;

alter table public.event_rsvps drop constraint if exists event_rsvps_event_id_fkey;
alter table public.event_rsvps add constraint event_rsvps_event_tenant_fk
  foreign key(event_id,mess_id) references public.events(id,mess_id) on delete cascade;

alter table public.expense_allocations drop constraint if exists expense_allocations_expense_id_fkey;
alter table public.expense_allocations add constraint expense_allocations_expense_tenant_fk
  foreign key(expense_id,mess_id) references public.expenses(id,mess_id) on delete cascade;

alter table public.settlements drop constraint if exists settlements_month_period_id_fkey;
alter table public.settlements add constraint settlements_period_tenant_fk
  foreign key(month_period_id,mess_id) references public.month_periods(id,mess_id);

alter table public.conversation_members add constraint conversation_members_active_tenant_fk
  foreign key(mess_id,user_id) references public.mess_memberships(mess_id,user_id);
alter table public.deposits add constraint deposits_member_tenant_fk
  foreign key(mess_id,member_user_id) references public.mess_memberships(mess_id,user_id);
alter table public.expense_allocations add constraint allocations_member_tenant_fk
  foreign key(mess_id,user_id) references public.mess_memberships(mess_id,user_id);
alter table public.settlements add constraint settlements_member_tenant_fk
  foreign key(mess_id,user_id) references public.mess_memberships(mess_id,user_id);
alter table public.manager_nominations add constraint nominations_nominee_tenant_fk
  foreign key(mess_id,nominee_user_id) references public.mess_memberships(mess_id,user_id);
alter table public.manager_nominations add constraint nominations_author_tenant_fk
  foreign key(mess_id,nominated_by) references public.mess_memberships(mess_id,user_id);
alter table public.manager_votes add constraint manager_votes_voter_tenant_fk
  foreign key(mess_id,voter_user_id) references public.mess_memberships(mess_id,user_id);
alter table public.manager_votes add constraint manager_votes_nominee_tenant_fk
  foreign key(mess_id,nominee_user_id) references public.mess_memberships(mess_id,user_id);
alter table public.manager_appointments add constraint manager_appointments_appointee_tenant_fk
  foreign key(mess_id,appointee_user_id) references public.mess_memberships(mess_id,user_id);
alter table public.manager_appointments add constraint manager_appointments_owner_tenant_fk
  foreign key(mess_id,appointed_by) references public.mess_memberships(mess_id,user_id);

-- Feed author identity is immutable; manager-only posts cannot leak through broad tenant reads.
drop policy if exists feed_posts_update_author_or_manager on public.feed_posts;
create policy feed_posts_update_author_or_manager on public.feed_posts for update to authenticated
using (
  public.is_mess_member(mess_id)
  and (author_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
)
with check (
  public.is_mess_member(mess_id)
  and (author_id=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
);

create or replace function public.guard_feed_post_identity()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  if new.mess_id<>old.mess_id or new.author_id<>old.author_id then
    raise exception 'Feed post tenant and author are immutable' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger feed_post_identity_guard before update on public.feed_posts
for each row execute function public.guard_feed_post_identity();

-- Shopping lists cannot be attributed to another member.
drop policy if exists bazar_lists_manage on public.bazar_lists;
create policy bazar_lists_insert_self on public.bazar_lists for insert to authenticated
with check (public.is_mess_member(mess_id) and created_by=auth.uid());
create policy bazar_lists_update_owner_or_manager on public.bazar_lists for update to authenticated
using (created_by=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]))
with check (created_by=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
create policy bazar_lists_delete_owner_or_manager on public.bazar_lists for delete to authenticated
using (created_by=auth.uid() or public.has_mess_role(mess_id,array['owner','first_manager','second_manager']::public.mess_role[]));
