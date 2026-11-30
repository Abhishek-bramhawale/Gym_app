-- reminders_log: WhatsApp / push reminder audit trail
create table public.reminders_log (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  type text not null,
  status text not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
