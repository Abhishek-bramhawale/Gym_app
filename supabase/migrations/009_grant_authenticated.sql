-- Table privileges for the authenticated role (RLS policies alone are not enough)

grant select, insert, update, delete on table public.plans to authenticated;
grant select, insert, update, delete on table public.members to authenticated;
grant select, insert, update, delete on table public.payments to authenticated;
grant select, insert, update, delete on table public.transformation_photos to authenticated;
grant select, insert, update, delete on table public.reminders_log to authenticated;
grant select, insert, update, delete on table public.gym_settings to authenticated;
grant select on table public.gym_counters to authenticated;

-- Sequences (uuid defaults use gen_random_uuid; keep this if any serials are added later)
grant usage on all sequences in schema public to authenticated;
