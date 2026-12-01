-- daily-reminders uses the service_role JWT via PostgREST.
-- Migrations 009/012 only granted privileges to `authenticated`, so
-- service_role got: "permission denied for table members".
-- service_role already bypasses RLS; it still needs table GRANTs.

grant usage on schema public to service_role;

grant select, insert, update, delete on table public.plans to service_role;
grant select, insert, update, delete on table public.members to service_role;
grant select, insert, update, delete on table public.payments to service_role;
grant select, insert, update, delete on table public.transformation_photos to service_role;
grant select, insert, update, delete on table public.reminders_log to service_role;
grant select, insert, update, delete on table public.gym_settings to service_role;
grant select, insert, update, delete on table public.notifications to service_role;
grant select, update on table public.gym_counters to service_role;

grant usage, select on all sequences in schema public to service_role;

-- Future tables created in public also get service_role access
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;

alter default privileges in schema public
  grant usage, select on sequences to service_role;

-- Quick check (optional): after running, this should list service_role for members
-- select grantee, privilege_type
-- from information_schema.role_table_grants
-- where table_schema = 'public' and table_name = 'members'
-- order by grantee, privilege_type;
