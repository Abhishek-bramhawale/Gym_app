import { addDaysISO, daysBetween, formatDayMonth, todayIST } from '@/lib/ist';
import type { MemberRow, MemberStatus, MemberWithMembership, PaymentRow } from '@/types/members';

const EXPIRING_WINDOW_DAYS = 7;

export function deriveStatus(endDate: string | null, today = todayIST()): MemberStatus {
  if (!endDate) return 'none';
  if (endDate < today) return 'expired';
  const limit = addDaysISO(today, EXPIRING_WINDOW_DAYS);
  if (endDate <= limit) return 'expiring';
  return 'active';
}

export function latestPlanPayment(payments: PaymentRow[]): PaymentRow | null {
  const plans = payments.filter((p) => p.end_date);
  if (plans.length === 0) return null;
  return plans.reduce((best, p) => {
    if (!best.end_date) return p;
    if (!p.end_date) return best;
    return p.end_date > best.end_date ? p : best;
  });
}

export function enrichMembers(
  members: MemberRow[],
  payments: PaymentRow[],
  today = todayIST()
): MemberWithMembership[] {
  const byMember = new Map<string, PaymentRow[]>();
  for (const payment of payments) {
    const list = byMember.get(payment.member_id) ?? [];
    list.push(payment);
    byMember.set(payment.member_id, list);
  }

  return members.map((member) => {
    const latest = latestPlanPayment(byMember.get(member.id) ?? []);
    const end_date = latest?.end_date ?? null;
    const status = deriveStatus(end_date, today);
    const days_to_expiry = end_date ? daysBetween(today, end_date) : null;

    return {
      ...member,
      end_date,
      start_date: latest?.start_date ?? null,
      plan_name: latest?.plan_name ?? null,
      duration_months: latest?.duration_months ?? null,
      with_trainer: latest?.with_trainer ?? false,
      status,
      days_to_expiry,
    };
  });
}

export function planLabel(member: MemberWithMembership): string {
  if (!member.duration_months) return 'No plan';
  const trainer = member.with_trainer ? 'With Trainer' : 'Without Trainer';
  return `${member.duration_months} Month${member.duration_months > 1 ? 's' : ''} · ${trainer}`;
}

export function expiryCaption(member: MemberWithMembership): string {
  if (!member.end_date || member.days_to_expiry == null) return 'No membership';
  if (member.status === 'expired') return `Expired ${formatDayMonth(member.end_date)}`;
  if (member.days_to_expiry === 0) return 'Expires today';
  if (member.days_to_expiry === 1) return 'Expires in 1 day';
  if (member.status === 'expiring') return `Expires in ${member.days_to_expiry} days`;
  return `Expires ${formatDayMonth(member.end_date)}`;
}
