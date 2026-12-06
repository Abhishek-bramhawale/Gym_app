import { addDaysISO, daysBetween, todayIST } from '@/lib/ist';
import { latestPlanPayment } from '@/lib/member-status';
import { supabase } from '@/lib/supabase';
import type { PaymentRow } from '@/types/members';

/**
 * Pause membership: freezes the plan clock and turns mute reminders on.
 * Resume: extends latest plan end_date by days paused, clears pause flags,
 * and turns mute reminders off.
 */
export async function setMembershipPaused(
  memberId: string,
  paused: boolean
): Promise<void> {
  const now = new Date().toISOString();

  if (paused) {
    const { error } = await supabase
      .from('members')
      .update({
        membership_paused: true,
        membership_pause_started_at: todayIST(),
        reminders_paused: true,
        updated_at: now,
      })
      .eq('id', memberId);
    if (error) throw error;
    return;
  }

  const { data: member, error: memberError } = await supabase
    .from('members')
    .select('membership_paused, membership_pause_started_at')
    .eq('id', memberId)
    .single();
  if (memberError) throw memberError;

  const pauseStart = (member as { membership_pause_started_at?: string | null })
    .membership_pause_started_at;
  const wasPaused = !!(member as { membership_paused?: boolean }).membership_paused;

  if (wasPaused && pauseStart) {
    const pausedDays = Math.max(0, daysBetween(pauseStart, todayIST()));
    if (pausedDays > 0) {
      const { data: payments, error: payError } = await supabase
        .from('payments')
        .select(
          'id, member_id, plan_name, duration_months, with_trainer, final_amount, amount_paid, payment_date, start_date, end_date, type, created_at'
        )
        .eq('member_id', memberId);
      if (payError) throw payError;

      const latest = latestPlanPayment((payments ?? []) as PaymentRow[]);
      if (latest?.id && latest.end_date) {
        const newEnd = addDaysISO(latest.end_date, pausedDays);
        const { error: updatePayError } = await supabase
          .from('payments')
          .update({ end_date: newEnd })
          .eq('id', latest.id);
        if (updatePayError) throw updatePayError;
      }
    }
  }

  const { error } = await supabase
    .from('members')
    .update({
      membership_paused: false,
      membership_pause_started_at: null,
      reminders_paused: false,
      updated_at: now,
    })
    .eq('id', memberId);
  if (error) throw error;
}
