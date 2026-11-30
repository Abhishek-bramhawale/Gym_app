import { addDaysToISO, addMonthsISO } from '@/lib/add-days';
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
  created_at: string;
};

export async function fetchMemberPayments(memberId: string): Promise<MemberPayment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, member_id, plan_name, duration_months, with_trainer, final_amount, amount_paid, due_amount, payment_mode, payment_date, start_date, end_date, receipt_number, type, created_at'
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

export function defaultStartDate(
  joiningDate: string | null | undefined,
  payments: MemberPayment[]
): string {
  const withEnd = payments.filter((p) => p.end_date);
  if (withEnd.length === 0) {
    return joiningDate || new Date().toISOString().slice(0, 10);
  }
  const latestEnd = withEnd
    .map((p) => p.end_date!)
    .sort((a, b) => b.localeCompare(a))[0];
  return addDaysToISO(latestEnd, 1);
}

export type CreatePaymentInput = {
  member_id: string;
  plan: PlanRow;
  with_trainer: boolean;
  start_date: string;
  amount_paid: number;
  payment_mode: string | null;
  payment_date: string;
  type?: 'plan' | 'due';
};

export async function createPaymentRecord(input: CreatePaymentInput): Promise<string> {
  const finalAmount = input.with_trainer
    ? input.plan.price_with_trainer
    : input.plan.price_without_trainer;
  const amountPaid = Math.max(0, Number(input.amount_paid) || 0);
  const dueAmount = Math.max(0, finalAmount - amountPaid);
  const endDate = addMonthsISO(input.start_date, input.plan.duration_months);

  const { data, error } = await supabase
    .from('payments')
    .insert({
      member_id: input.member_id,
      plan_id: input.plan.id,
      plan_name: input.plan.name,
      duration_months: input.plan.duration_months,
      with_trainer: input.with_trainer,
      base_amount: finalAmount,
      discount_type: null,
      discount_value: 0,
      final_amount: finalAmount,
      amount_paid: amountPaid,
      due_amount: dueAmount,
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
