-- plans: membership plan catalog
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration_months integer not null,
  price_without_trainer numeric not null,
  price_with_trainer numeric not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
