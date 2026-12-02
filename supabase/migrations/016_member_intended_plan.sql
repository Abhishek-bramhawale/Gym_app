-- Store intended signup plan on the member (not a payment).
-- Used for "New" members before any payments row exists.
alter table public.members
  add column if not exists intended_plan_id uuid references public.plans (id) on delete set null,
  add column if not exists intended_with_trainer boolean not null default false;
