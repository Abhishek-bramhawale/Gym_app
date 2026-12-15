import { openWhatsApp } from '@/lib/contact';
import { daysBetween, formatDayMonth, todayIST } from '@/lib/ist';
import { planLabel } from '@/lib/member-status';
import { fillWhatsAppTemplate, loadWhatsAppTemplates } from '@/lib/settings-storage';
import type { MemberStatus, MemberWithMembership } from '@/types/members';

export type WhatsAppMemberInput = {
  full_name: string;
  phone?: string | null;
  whatsapp?: string | null;
  status: MemberStatus;
  end_date?: string | null;
  days_to_expiry?: number | null;
  dob?: string | null;
  duration_months?: number | null;
  with_trainer?: boolean;
  plan_name?: string | null;
};

function mmdd(iso: string | null | undefined): string | null {
  if (!iso || iso.length < 10) return null;
  return iso.slice(5, 10);
}

export function isBirthdayToday(dob: string | null | undefined, today = todayIST()): boolean {
  const a = mmdd(dob);
  const b = mmdd(today);
  return !!a && !!b && a === b;
}

/**
 * Fresh composer text for this tap.
 * WhatsApp does not keep our previous draft — a later tap rebuilds from current status.
 * Birthday (today) wins over expiry copy.
 * Active / new payment / paused / new → no autofill.
 */
export function buildMemberWhatsAppMessage(
  member: WhatsAppMemberInput,
  templates: { expiry: string; birthday: string },
  today = todayIST()
): string | undefined {
  const name = member.full_name;
  const date = member.end_date ? formatDayMonth(member.end_date) : '';
  const plan = planLabel({
    ...member,
    duration_months: member.duration_months ?? null,
    with_trainer: member.with_trainer ?? false,
    plan_name: member.plan_name ?? null,
    status: member.status,
  } as MemberWithMembership);

  const vars = { name, date, amount: '', plan };

  if (isBirthdayToday(member.dob, today)) {
    return fillWhatsAppTemplate(templates.birthday, vars);
  }

  const days =
    member.days_to_expiry ??
    (member.end_date ? daysBetween(today, member.end_date) : null);

  if (days == null) return undefined;

  // Expiring today through 7 days out
  if (days >= 0 && days <= 7) {
    const timing =
      days === 0 ? 'expires today' : days === 1 ? 'expires in 1 day' : `expires in ${days} days`;
    const filled = fillWhatsAppTemplate(templates.expiry, vars);
    return `${filled}\n\n(${timing})`;
  }

  // Expired today or N days ago
  if (days < 0) {
    const ago = Math.abs(days);
    const timing = ago === 1 ? 'expired 1 day ago' : `expired ${ago} days ago`;
    const filled = fillWhatsAppTemplate(templates.expiry, vars);
    return `${filled}\n\n(${timing})`;
  }

  return undefined;
}

export function memberWhatsAppPhone(member: {
  phone?: string | null;
  whatsapp?: string | null;
}): string | null {
  const raw = (member.whatsapp || member.phone || '').trim();
  return raw || null;
}

/** Opens WA with a message computed now from live member data. */
export async function openMemberWhatsApp(
  member: WhatsAppMemberInput,
  opts?: { skipAutofill?: boolean }
): Promise<void> {
  const phone = memberWhatsAppPhone(member);
  if (!phone) throw new Error('No WhatsApp number');

  if (opts?.skipAutofill) {
    await openWhatsApp(phone);
    return;
  }

  const templates = await loadWhatsAppTemplates();
  const text = buildMemberWhatsAppMessage(member, templates);
  await openWhatsApp(phone, text);
}
