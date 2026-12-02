-- Schedule daily-reminders Edge Function at 09:00 IST (03:30 UTC).
-- Mirrors the live cron.schedule that was applied manually in the Supabase SQL Editor.
--
-- Auth model (must match supabase/functions/daily-reminders/index.ts):
--   - Authorization: Bearer <service_role JWT>  → Supabase gateway accepts the request
--   - X-Cron-Secret: <CRON_SECRET>              → function authorizeCron() check
-- Do NOT put CRON_SECRET in Authorization (that caused UNAUTHORIZED_INVALID_JWT_FORMAT).
--
-- Prerequisites (set once as DB settings; never commit secret values):
--   alter database postgres set app.settings.supabase_url = 'https://<ref>.supabase.co';
--   alter database postgres set app.settings.service_role_key = '<service_role_jwt>';
--   alter database postgres set app.settings.cron_secret = '<CRON_SECRET>';
-- Requires extensions: pg_cron, pg_net.

-- Idempotent: drop prior job with the same name (manual schedule or re-run).
do $$
begin
  perform cron.unschedule(j.jobid)
  from cron.job j
  where j.jobname = 'daily-reminders-9am-ist';
exception
  when undefined_table then
    raise notice 'cron.job not found — ensure pg_cron is enabled';
  when others then
    -- Job may not exist yet
    null;
end $$;

select cron.schedule(
  'daily-reminders-9am-ist',
  '30 3 * * *',
  $$
  select net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/daily-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
      'X-Cron-Secret', current_setting('app.settings.cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
