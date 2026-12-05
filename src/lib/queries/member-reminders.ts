import { supabase } from '@/lib/supabase';

export async function setMemberRemindersPaused(
  memberId: string,
  paused: boolean
): Promise<void> {
  const { error } = await supabase
    .from('members')
    .update({ reminders_paused: paused, updated_at: new Date().toISOString() })
    .eq('id', memberId);

  if (error) throw error;
}
