-- gym_settings: single-gym owner settings and WhatsApp templates
create table public.gym_settings (
  id uuid primary key default gen_random_uuid(),
  gym_name text not null,
  logo_url text,
  whatsapp_templates jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
