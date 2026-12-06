-- Freeze membership clock while a member takes a break.
-- Pausing also forces reminders_paused = true (handled in app + documented here).
alter table public.members
  add column if not exists membership_paused boolean not null default false,
  add column if not exists membership_pause_started_at date;

comment on column public.members.membership_paused is
  'When true, membership is on hold. end_date is extended by pause duration on resume.';
comment on column public.members.membership_pause_started_at is
  'IST date when membership_paused was turned on. Used to extend end_date on resume.';
