import { supabase } from '@/lib/supabase';

export async function setMemberRemindersPaused(
  memberId: string,
  paused: boolean
): Promise<void> {
  if (!paused) {
    const { data, error: readError } = await supabase
      .from('members')
      .select('membership_paused')
      .eq('id', memberId)
      .single();
    if (readError) throw readError;
    if ((data as { membership_paused?: boolean } | null)?.membership_paused) {
      throw new Error('Resume membership first — reminders stay muted while membership is paused');
    }
  }

  const { error } = await supabase
    .from('members')
    .update({ reminders_paused: paused, updated_at: new Date().toISOString() })
    .eq('id', memberId);

  if (error) throw error;
}
