import { enrichMembers } from '@/lib/member-status';
import { supabase } from '@/lib/supabase';
import type { MemberRow, MemberWithMembership, PaymentRow } from '@/types/members';

export type MemberDetail = MemberWithMembership & {
  whatsapp: string | null;
  joining_date: string | null;
  gender: string | null;
  dob: string | null;
  address: string | null;
  latest_payment: PaymentRow | null;
};

export async function fetchMemberDetail(id: string): Promise<MemberDetail> {
  const { data: member, error } = await supabase
    .from('members')
    .select(
      'id, full_name, phone, whatsapp, photo_url, batch, created_at, gender, dob, address, joining_date'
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

  const base = member as MemberRow & {
    whatsapp: string | null;
    joining_date: string | null;
    gender: string | null;
    dob: string | null;
    address: string | null;
  };

  const enriched = enrichMembers(
    [
      {
        id: base.id,
        full_name: base.full_name,
        phone: base.phone,
        photo_url: base.photo_url,
        batch: base.batch,
        created_at: base.created_at,
      },
    ],
    paymentRows
  )[0];

  const latest =
    paymentRows
      .filter((p) => p.end_date)
      .sort((a, b) => (b.end_date ?? '').localeCompare(a.end_date ?? ''))[0] ?? null;

  return {
    ...enriched,
    whatsapp: base.whatsapp,
    joining_date: base.joining_date,
    gender: base.gender,
    dob: base.dob,
    address: base.address,
    latest_payment: latest
      ? { ...latest, due_amount: Number((latest as { due_amount?: number }).due_amount ?? 0) }
      : null,
  };
}
