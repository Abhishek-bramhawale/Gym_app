-- Notification preferences for owner settings
alter table public.gym_settings
  add column if not exists notification_preferences jsonb not null default '{
    "expiring_today": true,
    "expiring_3_days": true,
    "expiring_7_days": true,
    "expired_not_renewed": true,
    "payment_due": true,
    "member_birthday": true,
    "new_member": false
  }'::jsonb;
