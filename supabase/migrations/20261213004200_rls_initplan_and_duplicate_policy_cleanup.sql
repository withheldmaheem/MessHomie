-- Performance-only RLS rewrite: evaluate auth.uid() once per statement via initplan.
-- The policy predicates and role grants are otherwise unchanged.
do $migration$
declare
  p record;
  v_sql text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') like '%auth.uid()%'
        or coalesce(with_check, '') like '%auth.uid()%')
  loop
    v_sql := format('alter policy %I on %I.%I',
      p.policyname, p.schemaname, p.tablename);

    if p.qual is not null then
      v_sql := v_sql || format(' using (%s)',
        replace(p.qual, 'auth.uid()', '(select auth.uid())'));
    end if;

    if p.with_check is not null then
      v_sql := v_sql || format(' with check (%s)',
        replace(p.with_check, 'auth.uid()', '(select auth.uid())'));
    end if;

    execute v_sql;
  end loop;
end
$migration$;

-- This is an exact duplicate of bazar_lists_insert_self (same command,
-- role and WITH CHECK expression). Removing the redundant permissive policy
-- does not narrow or widen the effective authorization predicate.
drop policy if exists bazar_lists_member_insert on public.bazar_lists;
