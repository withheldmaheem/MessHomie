-- Remove only the standalone duplicate indexes confirmed by Supabase Advisor.
-- The *_uq indexes are retained because they are referenced by composite foreign keys.
drop index if exists public.bazar_lists_id_mess_unique;
drop index if exists public.month_periods_id_mess_unique;
