-- READ-ONLY blocker check. Everything here is a SELECT.
-- Paste this WHOLE file into Supabase Dashboard -> SQL Editor -> Run.
-- There is nothing to configure and nothing it can change.

-- Q1: do the two tables that migration 050 creates already exist?
--     If either says 0, apply 050 before 053 or 053 will roll back entirely.
-- Q2: do the two functions that migrations 050-052 call in their RLS policies
--     exist in the public schema? If either says 0, apply 038 and 040 first.
SELECT 'Q1 perio_exams table' AS check,
       (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE n.nspname='public' AND c.relkind='r' AND c.relname='perio_exams') AS found,
       CASE WHEN (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
                   WHERE n.nspname='public' AND c.relkind='r' AND c.relname='perio_exams') > 0
            THEN 'ok' ELSE 'MISSING - apply 050 first' END AS verdict
UNION ALL
SELECT 'Q1 ortho_exams table',
       (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE n.nspname='public' AND c.relkind='r' AND c.relname='ortho_exams'),
       CASE WHEN (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
                   WHERE n.nspname='public' AND c.relkind='r' AND c.relname='ortho_exams') > 0
            THEN 'ok' ELSE 'MISSING - apply 050 first' END
UNION ALL
-- The schema filter lives inside the derived table on purpose. Joining
-- pg_namespace separately reports a function that exists in some OTHER schema
-- as present, and the migration then fails with "function does not exist".
SELECT 'Q2 ' || r.fn,
       (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
         WHERE n.nspname='public' AND p.proname=r.fn),
       CASE WHEN (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                   WHERE n.nspname='public' AND p.proname=r.fn) > 0
            THEN 'ok' ELSE 'MISSING - apply 038 and 040 first' END
FROM (VALUES ('app_clinic_id'), ('has_module_permission')) AS r(fn);
