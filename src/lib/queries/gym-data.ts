import { enrichMembers } from '@/lib/member-status';
import { currentYearMonthIST, todayIST } from '@/lib/ist';
import { supabase } from '@/lib/supabase';
import type { MemberRow, MemberWithMembership, PaymentRow } from '@/types/members';

type MemberQueryRow = MemberRow & {
  intended_plan_id?: string | null;
  intended_with_trainer?: boolean | null;
  joining_date?: string | null;
  plans?: { name: string; duration_months: number } | { name: string; duration_months: number }[] | null;
};

export async function fetchMembers(): Promise<MemberRow[]> {
  const { data, error } = await supabase
    .from('members')
    .select(
      'id, full_name, phone, photo_url, batch, created_at, joining_date, intended_plan_id, intended_with_trainer, reminders_paused, plans:intended_plan_id(name, duration_months)'
    )
    .order('full_name', { ascending: true });

  if (error) throw error;

  return ((data ?? []) as MemberQueryRow[]).map((row) => {
    const plan = Array.isArray(row.plans) ? row.plans[0] : row.plans;
    return {
      id: row.id,
      full_name: row.full_name,
      phone: row.phone,
      photo_url: row.photo_url,
      batch: row.batch,
      created_at: row.created_at,
      joining_date: row.joining_date ?? null,
      intended_plan_id: row.intended_plan_id ?? null,
      intended_with_trainer: !!row.intended_with_trainer,
      intended_plan_name: plan?.name ?? null,
      intended_duration_months: plan?.duration_months ?? null,
      reminders_paused: !!(row as { reminders_paused?: boolean }).reminders_paused,
    };
  });
}

export async function fetchPayments(): Promise<PaymentRow[]> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, member_id, plan_name, duration_months, with_trainer, final_amount, amount_paid, due_amount, payment_date, start_date, end_date, type, created_at'
    );

  if (error) throw error;
  return ((data ?? []) as PaymentRow[]).map((p) => ({
    ...p,
    final_amount: Number(p.final_amount),
    amount_paid: Number(p.amount_paid),
    due_amount: Number(p.due_amount ?? 0),
  }));
}

export async function fetchEnrichedMembers(): Promise<MemberWithMembership[]> {
  const [members, payments] = await Promise.all([fetchMembers(), fetchPayments()]);
  return enrichMembers(members, payments);
}

export type DashboardStats = {
  total: number;
  active: number;
  expired: number;
  expiringThisWeek: number;
  expireToday: number;
  newMembers: number;
  activePercent: number;
  monthRevenue: number;
  newJoins: number;
  repeatPays: number;
  monthlyRevenue: { key: string; label: string; amount: number }[];
  expiringSoon: MemberWithMembership[];
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const [members, payments] = await Promise.all([fetchMembers(), fetchPayments()]);
  const today = todayIST();
  const enriched = enrichMembers(members, payments, today);
  const { year, start, end } = currentYearMonthIST();

  const total = enriched.length;
  const active = enriched.filter((m) => m.status === 'active' || m.status === 'expiring').length;
  const expired = enriched.filter((m) => m.status === 'expired').length;
  const expiringThisWeek = enriched.filter((m) => m.status === 'expiring').length;
  const expireToday = enriched.filter((m) => m.end_date === today).length;
  const newMembers = enriched.filter((m) => m.status === 'new').length;
  const activePercent = total === 0 ? 0 : Math.round((active / total) * 100);

  const monthPayments = payments.filter((p) => {
    const d = p.payment_date ?? p.created_at.slice(0, 10);
    return d >= start && d <= end;
  });

  const monthRevenue = monthPayments.reduce((sum, p) => sum + (p.amount_paid || 0), 0);

  const newJoins = members.filter((m) => {
    const created = m.created_at.slice(0, 10);
    return created >= start && created <= end;
  }).length;

  const planPaymentsThisMonth = monthPayments.filter((p) => p.type === 'plan' || p.end_date);
  const repeatPays = planPaymentsThisMonth.filter((p) => {
    const earlier = payments.some(
      (prev) =>
        prev.member_id === p.member_id &&
        prev.id !== p.id &&
        (prev.payment_date ?? prev.created_at.slice(0, 10)) <
          (p.payment_date ?? p.created_at.slice(0, 10))
    );
    return earlier;
  }).length;

  const monthlyRevenue = MONTH_LABELS.map((label, index) => {
    const month = index + 1;
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    const amount = payments
      .filter((p) => {
        const d = p.payment_date ?? p.created_at.slice(0, 10);
        return d.startsWith(prefix);
      })
      .reduce((sum, p) => sum + (p.amount_paid || 0), 0);
    return { key: prefix, label, amount };
  });

  const expiringSoon = enriched
    .filter((m) => m.status === 'expiring' || m.end_date === today)
    .sort((a, b) => (a.end_date ?? '').localeCompare(b.end_date ?? ''))
    .slice(0, 8);

  return {
    total,
    active,
    expired,
    expiringThisWeek,
    expireToday,
    newMembers,
    activePercent,
    monthRevenue,
    newJoins,
    repeatPays,
    monthlyRevenue,
    expiringSoon,
  };
}
