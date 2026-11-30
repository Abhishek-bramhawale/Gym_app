import { supabase } from '@/lib/supabase';
import type { PlanRow } from '@/types/plans';

export async function fetchActivePlans(): Promise<PlanRow[]> {
  const { data, error } = await supabase
    .from('plans')
    .select('id, name, duration_months, price_without_trainer, price_with_trainer, is_active')
    .eq('is_active', true)
    .order('duration_months', { ascending: true });

  if (error) throw error;
  return ((data ?? []) as PlanRow[]).map((p) => ({
    ...p,
    price_without_trainer: Number(p.price_without_trainer),
    price_with_trainer: Number(p.price_with_trainer),
  }));
}
