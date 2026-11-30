-- Per-gym receipt counter + trigger: server assigns receipt_number on payment insert (never the app)

create table public.gym_counters (
  id uuid primary key default gen_random_uuid(),
  last_receipt_number bigint not null default 0
);

insert into public.gym_counters (last_receipt_number)
values (0);

alter table public.gym_counters enable row level security;

create policy "Authenticated users can select gym_counters"
  on public.gym_counters for select
  to authenticated
  using (auth.uid() is not null);

-- SECURITY DEFINER so the trigger can increment the counter under RLS
create or replace function public.assign_receipt_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  next_number bigint;
begin
  update public.gym_counters
  set last_receipt_number = last_receipt_number + 1
  where id = (
    select id from public.gym_counters order by id limit 1
  )
  returning last_receipt_number into next_number;

  if next_number is null then
    raise exception 'gym_counters has no seed row';
  end if;

  new.receipt_number := next_number::text;
  return new;
end;
$$;

create trigger payments_assign_receipt_number
  before insert on public.payments
  for each row
  execute function public.assign_receipt_number();
