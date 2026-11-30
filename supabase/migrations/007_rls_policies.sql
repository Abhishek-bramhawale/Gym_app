-- Enable RLS on all app tables (single-owner: any authenticated user has full access)

alter table public.plans enable row level security;
alter table public.members enable row level security;
alter table public.payments enable row level security;
alter table public.transformation_photos enable row level security;
alter table public.reminders_log enable row level security;
alter table public.gym_settings enable row level security;

-- plans
create policy "Authenticated users can select plans"
  on public.plans for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert plans"
  on public.plans for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update plans"
  on public.plans for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete plans"
  on public.plans for delete
  to authenticated
  using (auth.uid() is not null);

-- members
create policy "Authenticated users can select members"
  on public.members for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert members"
  on public.members for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update members"
  on public.members for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete members"
  on public.members for delete
  to authenticated
  using (auth.uid() is not null);

-- payments
create policy "Authenticated users can select payments"
  on public.payments for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert payments"
  on public.payments for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update payments"
  on public.payments for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete payments"
  on public.payments for delete
  to authenticated
  using (auth.uid() is not null);

-- transformation_photos
create policy "Authenticated users can select transformation_photos"
  on public.transformation_photos for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert transformation_photos"
  on public.transformation_photos for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update transformation_photos"
  on public.transformation_photos for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete transformation_photos"
  on public.transformation_photos for delete
  to authenticated
  using (auth.uid() is not null);

-- reminders_log
create policy "Authenticated users can select reminders_log"
  on public.reminders_log for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert reminders_log"
  on public.reminders_log for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update reminders_log"
  on public.reminders_log for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete reminders_log"
  on public.reminders_log for delete
  to authenticated
  using (auth.uid() is not null);

-- gym_settings
create policy "Authenticated users can select gym_settings"
  on public.gym_settings for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert gym_settings"
  on public.gym_settings for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update gym_settings"
  on public.gym_settings for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete gym_settings"
  on public.gym_settings for delete
  to authenticated
  using (auth.uid() is not null);
