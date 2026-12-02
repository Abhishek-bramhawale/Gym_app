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

/** Creates a member with an intended plan reference — no payment row. */
export async function createMember(input: CreateMemberInput): Promise<string> {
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
      intended_plan_id: input.plan.id,
      intended_with_trainer: input.with_trainer,
    })
    .select('id')
    .single();

  if (memberError) throw memberError;
  const memberId = member.id as string;

  if (input.photoUri) {
    try {
      const photoUrl = await uploadAvatar(memberId, input.photoUri);
      await supabase.from('members').update({ photo_url: photoUrl }).eq('id', memberId);
    } catch (photoError) {
      console.warn('Avatar upload failed', photoError);
    }
  }

  return memberId;
}

/** @deprecated Use createMember — kept as alias for any leftover imports. */
export const createMemberWithPlan = createMember;
