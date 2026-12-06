import { addDaysToISO, addMonthsISO } from '@/lib/add-days';
import { todayIST } from '@/lib/ist';
import { supabase } from '@/lib/supabase';
import type { PlanRow } from '@/types/plans';

export type MemberPayment = {
  id: string;
  member_id: string;
  plan_name: string | null;
  duration_months: number | null;
  with_trainer: boolean;
  final_amount: number;
  amount_paid: number;
  due_amount: number;
  payment_mode: string | null;
  payment_date: string | null;
  start_date: string | null;
  end_date: string | null;
  receipt_number: string | null;
  type: string;
  notes: string | null;
  created_at: string;
};

export async function fetchMemberPayments(memberId: string): Promise<MemberPayment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, member_id, plan_name, duration_months, with_trainer, final_amount, amount_paid, due_amount, payment_mode, payment_date, start_date, end_date, receipt_number, type, notes, created_at'
    )
    .eq('member_id', memberId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data ?? []) as MemberPayment[]).map((p) => ({
    ...p,
    final_amount: Number(p.final_amount),
    amount_paid: Number(p.amount_paid),
    due_amount: Number(p.due_amount ?? 0),
  }));
}

/** Most recent payment by farthest end_date (fallback created_at). */
export function latestPaymentWithEnd(payments: MemberPayment[]): MemberPayment | null {
  const withEnd = payments.filter((p) => p.end_date);
  if (withEnd.length === 0) return null;
  return withEnd.reduce((best, p) => {
    if (!best.end_date) return p;
    if (!p.end_date) return best;
    if (p.end_date > best.end_date) return p;
    if (p.end_date === best.end_date && p.created_at > best.created_at) return p;
    return best;
  });
}

/**
 * Smart default start_date (IST calendar dates):
 * - Prior payment with end_date → day after that end_date
 * - First payment + joining_date → joining + 1 month when that date is not in the future
 *   (e.g. joined Jan 2, adding in March → Feb 2); otherwise joining_date
 * - Else → today IST
 */
export function defaultStartDate(
  joiningDate: string | null | undefined,
  payments: MemberPayment[]
): string {
  const latest = latestPaymentWithEnd(payments);
  if (latest?.end_date) {
    return addDaysToISO(latest.end_date, 1);
  }

  const today = todayIST();
  if (joiningDate) {
    const nextPeriod = addMonthsISO(joiningDate, 1);
    return nextPeriod <= today ? nextPeriod : joiningDate;
  }
  return today;
}

/** Duration in whole months from a prior payment; default 1. */
export function durationMonthsFromPrior(payments: MemberPayment[]): number {
  const latest = latestPaymentWithEnd(payments);
  if (!latest) return 1;
  if (latest.duration_months && latest.duration_months > 0) return latest.duration_months;
  if (latest.start_date && latest.end_date) {
    const [ys, ms] = latest.start_date.split('-').map(Number);
    const [ye, me] = latest.end_date.split('-').map(Number);
    const months = (ye - ys) * 12 + (me - ms);
    return Math.max(1, months);
  }
  return 1;
}

export function endDateFromStart(startDate: string, durationMonths: number): string {
  return addMonthsISO(startDate, durationMonths);
}

/** @deprecated Prefer createSimplePaymentRecord for the universal Add Payment screen */
export type CreatePaymentInput = {
  member_id: string;
  plan: PlanRow;
  with_trainer: boolean;
  start_date: string;
  amount_paid: number;
  payment_mode: string | null;
  payment_date: string;
  type?: 'plan' | 'payment';
};

/** @deprecated Plan-linked insert — kept for add-member / edit-member flows */
export async function createPaymentRecord(input: CreatePaymentInput): Promise<string> {
  const catalogPrice = input.with_trainer
    ? input.plan.price_with_trainer
    : input.plan.price_without_trainer;
  const amountPaid = Math.max(0, Number(input.amount_paid) || 0);
  // Per-member override: charged amount defaults to catalog when unpaid/zero
  const chargedAmount = amountPaid > 0 ? amountPaid : catalogPrice;
  const endDate = addMonthsISO(input.start_date, input.plan.duration_months);

  const { data, error } = await supabase
    .from('payments')
    .insert({
      member_id: input.member_id,
      plan_id: input.plan.id,
      plan_name: input.plan.name,
      duration_months: input.plan.duration_months,
      with_trainer: input.with_trainer,
      base_amount: chargedAmount,
      discount_type: null,
      discount_value: 0,
      final_amount: chargedAmount,
      amount_paid: amountPaid,
      due_amount: 0,
      payment_mode: input.payment_mode,
      payment_date: input.payment_date,
      start_date: input.start_date,
      end_date: endDate,
      type: input.type ?? 'plan',
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id as string;
}

export type CreateSimplePaymentInput = {
  member_id: string;
  amount_paid: number;
  start_date: string;
  end_date: string;
  duration_months: number;
  payment_mode: string;
  payment_date: string;
  notes?: string | null;
};

/**
 * Simplified payment insert (no plan selection / due tracking).
 *
 * Schema note (003_create_payments):
 * - `base_amount`, `final_amount` are NOT NULL → set both to amount_paid
 * - `due_amount` is NOT NULL default 0 → explicitly set 0 (due tracking removed from this flow)
 * - `with_trainer` NOT NULL default false → false
 * - `type` NOT NULL → 'payment'
 * - `plan_id` / plan snapshot fields left null
 * - `receipt_number` omitted → BEFORE INSERT trigger assigns it
 */
export type PaymentDetail = MemberPayment & {
  member: {
    id: string;
    full_name: string;
    phone: string;
    whatsapp: string | null;
    photo_url: string | null;
  };
};

export async function fetchPaymentById(paymentId: string): Promise<PaymentDetail> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      `id, member_id, plan_name, duration_months, with_trainer, final_amount, amount_paid, due_amount,
       payment_mode, payment_date, start_date, end_date, receipt_number, type, notes, created_at,
       members ( id, full_name, phone, whatsapp, photo_url )`
    )
    .eq('id', paymentId)
    .single();

  if (error) throw error;

  const row = data as MemberPayment & {
    members:
      | { id: string; full_name: string; phone: string; whatsapp: string | null; photo_url: string | null }
      | { id: string; full_name: string; phone: string; whatsapp: string | null; photo_url: string | null }[]
      | null;
  };

  const memberRaw = Array.isArray(row.members) ? row.members[0] : row.members;
  if (!memberRaw) throw new Error('Member not found for payment');

  return {
    id: row.id,
    member_id: row.member_id,
    plan_name: row.plan_name,
    duration_months: row.duration_months,
    with_trainer: row.with_trainer,
    final_amount: Number(row.final_amount),
    amount_paid: Number(row.amount_paid),
    due_amount: Number(row.due_amount ?? 0),
    payment_mode: row.payment_mode,
    payment_date: row.payment_date,
    start_date: row.start_date,
    end_date: row.end_date,
    receipt_number: row.receipt_number,
    type: row.type,
    notes: row.notes,
    created_at: row.created_at,
    member: memberRaw,
  };
}

export async function deletePayment(paymentId: string): Promise<void> {
  const { error } = await supabase.from('payments').delete().eq('id', paymentId);
  if (error) throw error;
}

export type UpdateSimplePaymentInput = {
  id: string;
  amount_paid: number;
  start_date: string;
  end_date: string;
  duration_months: number;
  payment_mode: string;
  payment_date: string;
  notes?: string | null;
};

export async function updateSimplePaymentRecord(
  input: UpdateSimplePaymentInput
): Promise<void> {
  const amountPaid = Math.max(0, Number(input.amount_paid) || 0);
  if (amountPaid <= 0) {
    throw new Error('Enter an amount paid');
  }

  const { error } = await supabase
    .from('payments')
    .update({
      duration_months: input.duration_months,
      base_amount: amountPaid,
      final_amount: amountPaid,
      amount_paid: amountPaid,
      due_amount: 0,
      payment_mode: input.payment_mode,
      payment_date: input.payment_date,
      start_date: input.start_date,
      end_date: input.end_date,
      notes: input.notes?.trim() ? input.notes.trim() : null,
    })
    .eq('id', input.id);

  if (error) throw error;
}

export async function createSimplePaymentRecord(
  input: CreateSimplePaymentInput
): Promise<string> {
  const amountPaid = Math.max(0, Number(input.amount_paid) || 0);
  if (amountPaid <= 0) {
    throw new Error('Enter an amount paid');
  }

  const { data, error } = await supabase
    .from('payments')
    .insert({
      member_id: input.member_id,
      plan_id: null,
      plan_name: null,
      duration_months: input.duration_months,
      with_trainer: false,
      base_amount: amountPaid,
      discount_type: null,
      discount_value: null,
      final_amount: amountPaid,
      amount_paid: amountPaid,
      due_amount: 0,
      payment_mode: input.payment_mode,
      payment_date: input.payment_date,
      start_date: input.start_date,
      end_date: input.end_date,
      type: 'payment',
      notes: input.notes?.trim() ? input.notes.trim() : null,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id as string;
}
