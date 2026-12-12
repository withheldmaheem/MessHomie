-- Enable profile embeds for chat participants without exposing auth.users.
alter table public.messages
  add constraint messages_sender_profile_fk
  foreign key (sender_id) references public.profiles(id) on delete restrict;

alter table public.conversation_members
  add constraint conversation_members_user_profile_fk
  foreign key (user_id) references public.profiles(id) on delete restrict;
