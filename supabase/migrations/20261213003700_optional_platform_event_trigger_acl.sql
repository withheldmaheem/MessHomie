-- Supabase may install this event-trigger helper on some projects; keep it non-callable via RPC.
DO LANGUAGE plpgsql 'BEGIN
  IF to_regprocedure(''public.rls_auto_enable()'') IS NOT NULL THEN
    EXECUTE ''REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated'';
  END IF;
END';
