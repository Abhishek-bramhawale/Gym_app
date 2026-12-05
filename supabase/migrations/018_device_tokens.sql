-- Owner device Expo push tokens (1+ devices; upserted from the app)
create table public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  expo_push_token text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index device_tokens_updated_at_idx on public.device_tokens (updated_at desc);

alter table public.device_tokens enable row level security;

create policy "Authenticated users can select device_tokens"
  on public.device_tokens for select
  to authenticated
  using (auth.uid() is not null);

create policy "Authenticated users can insert device_tokens"
  on public.device_tokens for insert
  to authenticated
  with check (auth.uid() is not null);

create policy "Authenticated users can update device_tokens"
  on public.device_tokens for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated users can delete device_tokens"
  on public.device_tokens for delete
  to authenticated
  using (auth.uid() is not null);

grant select, insert, update, delete on table public.device_tokens to authenticated;
grant select, insert, update, delete on table public.device_tokens to service_role;
