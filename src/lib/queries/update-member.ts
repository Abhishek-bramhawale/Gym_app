import { addMonthsISO } from '@/lib/add-days';
import { supabase } from '@/lib/supabase';
import type { PlanRow } from '@/types/plans';

function avatarStoragePath(photoUrl: string): string | null {
  const marker = '/member-avatars/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(photoUrl.slice(idx + marker.length).split('?')[0]);
}

async function uploadAvatar(memberId: string, photoUri: string): Promise<string> {
  const path = `${memberId}/${Date.now()}.jpg`;
  const response = await fetch(photoUri);
  const blob = await response.blob();
  const { error } = await supabase.storage
    .from('member-avatars')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from('member-avatars').getPublicUrl(path);
  return data.publicUrl;
}

export type UpdateMemberInput = {
  id: string;
  full_name: string;
  phone: string;
  whatsapp: string;
  gender: string | null;
  dob: string | null;
  address: string | null;
  batch: string | null;
  joining_date: string;
  /** Local file URI if newly picked; remote URL if unchanged; null if removed */
  photoUri: string | null;
  previousPhotoUrl: string | null;
  plan: PlanRow | null;
  with_trainer: boolean;
  amount_paid: number;
  latestPaymentId: string | null;
  latestStartDate: string | null;
};

export async function updateMemberProfile(input: UpdateMemberInput): Promise<void> {
  let nextPhotoUrl: string | null = input.previousPhotoUrl;

  if (!input.photoUri) {
    if (input.previousPhotoUrl) {
      const path = avatarStoragePath(input.previousPhotoUrl);
      if (path) {
        await supabase.storage.from('member-avatars').remove([path]);
      }
    }
    nextPhotoUrl = null;
  } else if (
    input.photoUri.startsWith('file:') ||
    input.photoUri.startsWith('content:') ||
    (!input.photoUri.startsWith('http://') && !input.photoUri.startsWith('https://'))
  ) {
    nextPhotoUrl = await uploadAvatar(input.id, input.photoUri);
    if (input.previousPhotoUrl && input.previousPhotoUrl !== nextPhotoUrl) {
      const path = avatarStoragePath(input.previousPhotoUrl);
      if (path) {
        await supabase.storage.from('member-avatars').remove([path]);
      }
    }
  } else {
    nextPhotoUrl = input.photoUri;
  }

  const memberUpdate: Record<string, unknown> = {
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    whatsapp: input.whatsapp.trim() || input.phone.trim(),
    gender: input.gender,
    dob: input.dob,
    address: input.address,
    batch: input.batch,
    joining_date: input.joining_date,
    photo_url: nextPhotoUrl,
  };

  // Unpaid members: store plan as intended reference only (no payments row).
  if (input.plan && !input.latestPaymentId) {
    memberUpdate.intended_plan_id = input.plan.id;
    memberUpdate.intended_with_trainer = input.with_trainer;
  }

  const { error: memberError } = await supabase
    .from('members')
    .update(memberUpdate)
    .eq('id', input.id);

  if (memberError) throw memberError;

  if (!input.plan || !input.latestPaymentId) return;

  const finalAmount = input.with_trainer
    ? input.plan.price_with_trainer
    : input.plan.price_without_trainer;
  const amountPaid = Math.max(0, Number(input.amount_paid) || 0);
  const startDate = input.latestStartDate || input.joining_date;
  const endDate = addMonthsISO(startDate, input.plan.duration_months);

  const { error: payError } = await supabase
    .from('payments')
    .update({
      plan_id: input.plan.id,
      plan_name: input.plan.name,
      duration_months: input.plan.duration_months,
      with_trainer: input.with_trainer,
      base_amount: finalAmount,
      final_amount: finalAmount,
      amount_paid: amountPaid,
      due_amount: 0,
      end_date: endDate,
    })
    .eq('id', input.latestPaymentId);
  if (payError) throw payError;
}
