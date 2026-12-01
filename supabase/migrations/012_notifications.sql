-- In-app notifications inbox (server-written events for owner)

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null
    check (type in (
      'expiring_today',
      'expiring_3d',
      'expiring_7d',
      'expired',
      'due_payment',
      'birthday'
    )),
  member_id uuid references public.members (id) on delete set null,
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_is_read_created_at_idx
  on public.notifications (is_read, created_at desc);

create index notifications_type_member_created_at_idx
  on public.notifications (type, member_id, created_at);

alter table public.notifications enable row level security;

create policy "Authenticated users can select notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert notifications"
  on public.notifications for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update notifications"
  on public.notifications for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete notifications"
  on public.notifications for delete
  to authenticated
  using (auth.uid() is not null);

grant select, insert, update, delete on table public.notifications to authenticated;

-- Realtime badge / list updates while app is open
alter publication supabase_realtime add table public.notifications;

-- Optional: schedule daily Edge Function at 09:00 IST (03:30 UTC).
-- Requires pg_cron + pg_net. Authorization must be a valid Supabase JWT
-- (service_role). Pass CRON_SECRET via X-Cron-Secret (not Authorization).
-- Uncomment after deploying `daily-reminders` and setting secrets:
--
-- select cron.schedule(
--   'daily-reminders-9am-ist',
--   '30 3 * * *',
--   $$
--   select net.http_post(
--     url := current_setting('app.settings.supabase_url') || '/functions/v1/daily-reminders',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
--       'X-Cron-Secret', current_setting('app.settings.cron_secret')
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
