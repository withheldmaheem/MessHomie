-- Pin the trigger function search path to avoid role-dependent name resolution.
alter function public.reject_ledger_mutation() set search_path = public;
