-- members: gym member profiles (owner-managed)
create table public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  gender text,
  dob date,
  address text,
  photo_url text,
  batch text,
  status text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
