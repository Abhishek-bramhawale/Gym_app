-- Pause reminders per member (notification generation only — does not affect status).
alter table public.members
  add column if not exists reminders_paused boolean not null default false;

comment on column public.members.reminders_paused is
  'When true, daily-reminders skips in-app/WhatsApp reminders for this member. Membership status is unchanged.';

-- Atomic cascade delete for a member (DB rows only). Call after Cloudinary image deletes.
create or replace function public.delete_member_cascade(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_member_id is null then
    raise exception 'member id required';
  end if;

  if not exists (select 1 from public.members where id = p_member_id) then
    raise exception 'member not found';
  end if;

  delete from public.payments where member_id = p_member_id;
  delete from public.transformation_photos where member_id = p_member_id;
  delete from public.notifications where member_id = p_member_id;
  delete from public.reminders_log where member_id = p_member_id;
  delete from public.members where id = p_member_id;
end;
$$;

revoke all on function public.delete_member_cascade(uuid) from public;
grant execute on function public.delete_member_cascade(uuid) to authenticated;
grant execute on function public.delete_member_cascade(uuid) to service_role;
