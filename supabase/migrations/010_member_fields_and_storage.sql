-- Extra member fields used by Add Member / profile
alter table public.members
  add column if not exists whatsapp text,
  add column if not exists joining_date date;

-- Seed default plans if empty (owner can edit later)
insert into public.plans (name, duration_months, price_without_trainer, price_with_trainer, is_active)
select * from (
  values
    ('1 Month', 1, 1800, 2800, true),
    ('3 Months', 3, 4500, 5500, true),
    ('6 Months', 6, 8000, 9500, true),
    ('12 Months', 12, 15000, 18000, true)
) as v(name, duration_months, price_without_trainer, price_with_trainer, is_active)
where not exists (select 1 from public.plans limit 1);

-- Public avatars bucket for member profile photos
insert into storage.buckets (id, name, public)
values ('member-avatars', 'member-avatars', true)
on conflict (id) do nothing;

drop policy if exists "Authenticated users can upload member avatars" on storage.objects;
drop policy if exists "Authenticated users can update member avatars" on storage.objects;
drop policy if exists "Authenticated users can delete member avatars" on storage.objects;
drop policy if exists "Public can read member avatars" on storage.objects;

create policy "Authenticated users can upload member avatars"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'member-avatars');

create policy "Authenticated users can update member avatars"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'member-avatars');

create policy "Authenticated users can delete member avatars"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'member-avatars');

create policy "Public can read member avatars"
  on storage.objects for select
  to public
  using (bucket_id = 'member-avatars');
