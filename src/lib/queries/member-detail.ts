import { enrichMembers } from '@/lib/member-status';
import { supabase } from '@/lib/supabase';
import type { MemberRow, MemberWithMembership, PaymentRow } from '@/types/members';

export type MemberDetail = MemberWithMembership & {
  whatsapp: string | null;
  joining_date: string | null;
  gender: string | null;
  dob: string | null;
  address: string | null;
  intended_plan_id: string | null;
  intended_with_trainer: boolean;
  reminders_paused: boolean;
  membership_paused: boolean;
  membership_pause_started_at: string | null;
  latest_payment: PaymentRow | null;
};

export async function fetchMemberDetail(id: string): Promise<MemberDetail> {
  const { data: member, error } = await supabase
    .from('members')
    .select(
      'id, full_name, phone, whatsapp, photo_url, batch, created_at, gender, dob, address, joining_date, intended_plan_id, intended_with_trainer, reminders_paused, membership_paused, membership_pause_started_at, plans:intended_plan_id(name, duration_months)'
    )
    .eq('id', id)
    .single();

  if (error) throw error;

  const { data: payments, error: payError } = await supabase
    .from('payments')
    .select(
      'id, member_id, plan_name, duration_months, with_trainer, final_amount, amount_paid, payment_date, start_date, end_date, type, created_at, due_amount'
    )
    .eq('member_id', id);

  if (payError) throw payError;

  const paymentRows = ((payments ?? []) as (PaymentRow & { due_amount?: number })[]).map((p) => ({
    ...p,
    final_amount: Number(p.final_amount),
    amount_paid: Number(p.amount_paid),
    due_amount: Number(p.due_amount ?? 0),
  }));

  const planRaw = (member as { plans?: { name: string; duration_months: number } | { name: string; duration_months: number }[] | null }).plans;
  const plan = Array.isArray(planRaw) ? planRaw[0] : planRaw;

  const remindersPaused = !!(member as { reminders_paused?: boolean }).reminders_paused;
  const membershipPaused = !!(member as { membership_paused?: boolean }).membership_paused;
  const pauseStartedAt =
    (member as { membership_pause_started_at?: string | null }).membership_pause_started_at ??
    null;

  const base: MemberRow = {
    id: member.id,
    full_name: member.full_name,
    phone: member.phone,
    photo_url: member.photo_url,
    batch: member.batch,
    created_at: member.created_at,
    joining_date: member.joining_date ?? null,
    intended_plan_id: member.intended_plan_id ?? null,
    intended_with_trainer: !!member.intended_with_trainer,
    intended_plan_name: plan?.name ?? null,
    intended_duration_months: plan?.duration_months ?? null,
    reminders_paused: remindersPaused,
    membership_paused: membershipPaused,
    membership_pause_started_at: pauseStartedAt,
  };

  const enriched = enrichMembers([base], paymentRows)[0];

  const latest =
    paymentRows
      .filter((p) => p.end_date)
      .sort((a, b) => (b.end_date ?? '').localeCompare(a.end_date ?? ''))[0] ?? null;

  return {
    ...enriched,
    whatsapp: member.whatsapp ?? null,
    joining_date: member.joining_date ?? null,
    gender: member.gender ?? null,
    dob: member.dob ?? null,
    address: member.address ?? null,
    intended_plan_id: member.intended_plan_id ?? null,
    intended_with_trainer: !!member.intended_with_trainer,
    reminders_paused: remindersPaused || membershipPaused,
    membership_paused: membershipPaused,
    membership_pause_started_at: pauseStartedAt,
    latest_payment: latest
      ? { ...latest, due_amount: Number((latest as { due_amount?: number }).due_amount ?? 0) }
      : null,
  };
}
