import { supabase } from '@/lib/supabase';
import type { PlanRow } from '@/types/plans';

function mapPlan(p: PlanRow): PlanRow {
  return {
    ...p,
    price_without_trainer: Number(p.price_without_trainer),
    price_with_trainer: Number(p.price_with_trainer),
    duration_months: Number(p.duration_months),
  };
}

export async function fetchActivePlans(): Promise<PlanRow[]> {
  const { data, error } = await supabase
    .from('plans')
    .select('id, name, duration_months, price_without_trainer, price_with_trainer, is_active')
    .eq('is_active', true)
    .order('duration_months', { ascending: true });

  if (error) throw error;
  return ((data ?? []) as PlanRow[]).map(mapPlan);
}

export type PlanInput = {
  name: string;
  duration_months: number;
  price_without_trainer: number;
  price_with_trainer: number;
};

export async function createPlan(input: PlanInput): Promise<PlanRow> {
  const { data, error } = await supabase
    .from('plans')
    .insert({
      name: input.name.trim(),
      duration_months: input.duration_months,
      price_without_trainer: input.price_without_trainer,
      price_with_trainer: input.price_with_trainer,
      is_active: true,
    })
    .select('id, name, duration_months, price_without_trainer, price_with_trainer, is_active')
    .single();

  if (error) throw error;
  return mapPlan(data as PlanRow);
}

export async function updatePlan(id: string, input: PlanInput): Promise<PlanRow> {
  const { data, error } = await supabase
    .from('plans')
    .update({
      name: input.name.trim(),
      duration_months: input.duration_months,
      price_without_trainer: input.price_without_trainer,
      price_with_trainer: input.price_with_trainer,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('id, name, duration_months, price_without_trainer, price_with_trainer, is_active')
    .single();

  if (error) throw error;
  return mapPlan(data as PlanRow);
}

/** Soft-deactivate so historical payments keep their plan_id FK. */
export async function deactivatePlan(id: string): Promise<void> {
  const { error } = await supabase
    .from('plans')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) throw error;
}
