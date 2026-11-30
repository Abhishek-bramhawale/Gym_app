import { addMonthsISO } from '@/lib/add-days';
import { supabase } from '@/lib/supabase';
import type { PlanRow } from '@/types/plans';

export type CreateMemberInput = {
  full_name: string;
  phone: string;
  whatsapp: string;
  gender: string | null;
  dob: string | null;
  address: string | null;
  batch: string | null;
  joining_date: string;
  photoUri: string | null;
  plan: PlanRow;
  with_trainer: boolean;
  amount_paid: number;
};

async function uploadAvatar(memberId: string, photoUri: string): Promise<string> {
  const path = `${memberId}/${Date.now()}.jpg`;
  const response = await fetch(photoUri);
  const blob = await response.blob();

  const { error: uploadError } = await supabase.storage
    .from('member-avatars')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('member-avatars').getPublicUrl(path);
  return data.publicUrl;
}

export async function createMemberWithPlan(input: CreateMemberInput): Promise<string> {
  const finalAmount = input.with_trainer
    ? input.plan.price_with_trainer
    : input.plan.price_without_trainer;
  const amountPaid = Math.max(0, Number(input.amount_paid) || 0);
  const dueAmount = Math.max(0, finalAmount - amountPaid);
  const endDate = addMonthsISO(input.joining_date, input.plan.duration_months);

  const { data: member, error: memberError } = await supabase
    .from('members')
    .insert({
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim() || input.phone.trim(),
      gender: input.gender,
      dob: input.dob,
      address: input.address,
      batch: input.batch,
      joining_date: input.joining_date,
    })
    .select('id')
    .single();

  if (memberError) throw memberError;
  const memberId = member.id as string;

  let photoUrl: string | null = null;
  if (input.photoUri) {
    try {
      photoUrl = await uploadAvatar(memberId, input.photoUri);
      await supabase.from('members').update({ photo_url: photoUrl }).eq('id', memberId);
    } catch (photoError) {
      // Member exists; surface photo failure but still try payment
      console.warn('Avatar upload failed', photoError);
    }
  }

  const { error: paymentError } = await supabase.from('payments').insert({
    member_id: memberId,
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
    payment_mode: amountPaid > 0 ? 'cash' : null,
    payment_date: amountPaid > 0 ? input.joining_date : null,
    start_date: input.joining_date,
    end_date: endDate,
    type: 'plan',
  });

  if (paymentError) {
    // Best-effort rollback of orphan member
    await supabase.from('members').delete().eq('id', memberId);
    throw paymentError;
  }

  return memberId;
}
