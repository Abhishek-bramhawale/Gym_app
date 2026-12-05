-- Private weekly DB dump bucket (service_role only; no public/authenticated policies)
insert into storage.buckets (id, name, public)
values ('db-backups', 'db-backups', false)
on conflict (id) do update
set public = false;

-- Ensure no public/authenticated object policies exist for this bucket
drop policy if exists "Public can read db backups" on storage.objects;
drop policy if exists "Authenticated users can upload db backups" on storage.objects;
drop policy if exists "Authenticated users can update db backups" on storage.objects;
drop policy if exists "Authenticated users can delete db backups" on storage.objects;
drop policy if exists "Authenticated users can read db backups" on storage.objects;

-- Allow notification type for weekly backup success (GitHub Actions inserts via service_role)
alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in (
    'expiring_today',
    'expiring_3d',
    'expiring_7d',
    'expired',
    'due_payment',
    'birthday',
    'backup_completed'
  ));
