-- payments: plan purchases and due settlements
-- NOTE: receipt_number is text for now; a later migration will add a per-gym bigint sequence + trigger to auto-assign it (app must not generate).
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  plan_id uuid references public.plans (id),
  plan_name text,
  duration_months integer,
  with_trainer boolean not null default false,
  base_amount numeric not null,
  discount_type text,
  discount_value numeric,
  final_amount numeric not null,
  amount_paid numeric not null default 0,
  due_amount numeric not null default 0,
  payment_mode text,
  payment_date date,
  start_date date,
  end_date date,
  receipt_number text,
  type text not null,
  notes text,
  created_at timestamptz not null default now()
);
