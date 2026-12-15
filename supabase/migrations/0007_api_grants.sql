-- 0007: table access for the website's API roles.
-- Newer Supabase projects no longer grant this automatically. Access to rows is still decided by the
-- row-level security policies on every table (tables with no policies stay closed to these roles).
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
