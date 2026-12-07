import { addMonthsISO } from '@/lib/add-days';
import {
  addDaysISO,
  calendarDateFromTimestamp,
  daysBetween,
  formatDayMonth,
  todayIST,
} from '@/lib/ist';
import type { MemberRow, MemberStatus, MemberWithMembership, PaymentRow } from '@/types/members';

const EXPIRING_WINDOW_DAYS = 7;

/** Flat grace window for unpaid new joiners — same for every member. */
export const NEW_MEMBER_GRACE_MONTHS = 1;

export function deriveStatus(endDate: string | null, today = todayIST()): MemberStatus {
  if (!endDate) return 'none';
  if (endDate < today) return 'expired';
  const limit = addDaysISO(today, EXPIRING_WINDOW_DAYS);
  if (endDate <= limit) return 'expiring';
  return 'active';
}

/** Last day the member can still be "New" with zero payments. */
export function newMemberGraceEnd(joiningDate: string): string {
  return addMonthsISO(joiningDate, NEW_MEMBER_GRACE_MONTHS);
}

export function isWithinNewMemberGrace(joiningDate: string | null | undefined, today = todayIST()): boolean {
  if (!joiningDate) return false;
  return today <= newMemberGraceEnd(joiningDate);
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
    const memberPayments = byMember.get(member.id) ?? [];
    const payment_count = memberPayments.length;
    const membershipPaused = !!member.membership_paused;

    if (payment_count === 0) {
      const joining = member.joining_date ?? calendarDateFromTimestamp(member.created_at);
      const baseStatus: MemberStatus = isWithinNewMemberGrace(joining, today) ? 'new' : 'expired';
      return {
        ...member,
        end_date: null,
        start_date: null,
        plan_name: member.intended_plan_name ?? null,
        duration_months: member.intended_duration_months ?? null,
        with_trainer: member.intended_with_trainer ?? false,
        status: membershipPaused ? 'paused' : baseStatus,
        days_to_expiry: null,
        payment_count: 0,
      };
    }

    const latest = latestPlanPayment(memberPayments);
    const end_date = latest?.end_date ?? null;
    const status = membershipPaused ? ('paused' as const) : deriveStatus(end_date, today);
    const days_to_expiry =
      membershipPaused || !end_date ? null : daysBetween(today, end_date);

    return {
      ...member,
      end_date,
      start_date: latest?.start_date ?? null,
      plan_name: latest?.plan_name ?? null,
      duration_months: latest?.duration_months ?? null,
      with_trainer: latest?.with_trainer ?? false,
      status,
      days_to_expiry,
      payment_count,
    };
  });
}

export function planLabel(member: MemberWithMembership): string {
  if (!member.duration_months) {
    if (member.status === 'new') return 'Awaiting plan';
    return 'No plan';
  }
  const trainer = member.with_trainer ? 'With Trainer' : 'Without Trainer';
  return `${member.duration_months} Month${member.duration_months > 1 ? 's' : ''} · ${trainer}`;
}

export function signedUpLabel(member: MemberWithMembership): string | null {
  if (!member.duration_months && !member.plan_name) return null;
  const months = member.duration_months
    ? `${member.duration_months} Month${member.duration_months > 1 ? 's' : ''}`
    : member.plan_name ?? 'Plan';
  const trainer = member.with_trainer ? 'With Trainer' : 'Without Trainer';
  const name = member.plan_name ? `${member.plan_name} · ` : '';
  return `${name}${months} · ${trainer}`;
}

export function expiryCaption(member: MemberWithMembership): string {
  if (member.status === 'paused') {
    if (member.membership_pause_started_at) {
      return `Paused since ${formatDayMonth(member.membership_pause_started_at)}`;
    }
    return 'Membership paused';
  }
  if (member.status === 'new') return 'New member';
  if (member.payment_count === 0 && member.status === 'expired') {
    return 'No payment recorded';
  }
  if (!member.end_date || member.days_to_expiry == null) return 'No membership';
  if (member.status === 'expired') return `Expired ${formatDayMonth(member.end_date)}`;
  if (member.days_to_expiry === 0) return 'Expires today';
  if (member.days_to_expiry === 1) return 'Expires in 1 day';
  if (member.status === 'expiring') return `Expires in ${member.days_to_expiry} days`;
  return `Expires ${formatDayMonth(member.end_date)}`;
}
