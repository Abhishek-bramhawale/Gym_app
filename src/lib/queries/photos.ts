import {
  deleteFromCloudinary,
  uploadToCloudinary,
  type UploadOptions,
} from '@/lib/cloudinary';
import { supabase } from '@/lib/supabase';

export type TransformationPhoto = {
  id: string;
  member_id: string;
  cloudinary_public_id: string;
  image_url: string | null;
  taken_at: string;
  created_at: string;
};

export async function fetchMemberPhotos(memberId: string): Promise<TransformationPhoto[]> {
  const { data, error } = await supabase
    .from('transformation_photos')
    .select('id, member_id, cloudinary_public_id, image_url, taken_at, created_at')
    .eq('member_id', memberId)
    .order('taken_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as TransformationPhoto[];
}

export async function addTransformationPhoto(input: {
  memberId: string;
  localUri: string;
  takenAt: string;
  upload?: UploadOptions;
}): Promise<TransformationPhoto> {
  const uploaded = await uploadToCloudinary(input.localUri, undefined, input.upload);
  const { data, error } = await supabase
    .from('transformation_photos')
    .insert({
      member_id: input.memberId,
      cloudinary_public_id: uploaded.public_id,
      image_url: uploaded.secure_url,
      taken_at: new Date(`${input.takenAt}T12:00:00+05:30`).toISOString(),
    })
    .select('id, member_id, cloudinary_public_id, image_url, taken_at, created_at')
    .single();

  if (error) {
    try {
      await deleteFromCloudinary(uploaded.public_id);
    } catch {
      // ignore rollback failure
    }
    throw error;
  }
  return data as TransformationPhoto;
}

export async function deleteTransformationPhoto(photo: TransformationPhoto): Promise<void> {
  await deleteFromCloudinary(photo.cloudinary_public_id);
  const { error } = await supabase.from('transformation_photos').delete().eq('id', photo.id);
  if (error) throw error;
}
