-- meal_cutoff_passed is an internal helper called by SECURITY DEFINER
-- write RPCs (save_meal_entry and submit_guest_meal). It has no tenant
-- membership check of its own, so it must not be directly callable by
-- untrusted authenticated clients.
revoke all on function public.meal_cutoff_passed(uuid, date, public.meal_slot)
  from public, anon, authenticated;
