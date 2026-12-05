import { deleteFromCloudinary } from '@/lib/cloudinary';
import { supabase } from '@/lib/supabase';

function avatarStoragePath(photoUrl: string): string | null {
  const marker = '/member-avatars/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(photoUrl.slice(idx + marker.length).split('?')[0]);
}

/**
 * Deletes a member and all associated data.
 * Order: Cloudinary transformation images → avatar storage → DB cascade (transaction via RPC).
 */
export async function deleteMemberCompletely(memberId: string): Promise<void> {
  const { data: photos, error: photosError } = await supabase
    .from('transformation_photos')
    .select('id, cloudinary_public_id')
    .eq('member_id', memberId);

  if (photosError) {
    throw new Error(`Could not load transformation photos: ${photosError.message}`);
  }

  const publicIds = (photos ?? [])
    .map((p) => p.cloudinary_public_id)
    .filter((id): id is string => !!id);

  for (const publicId of publicIds) {
    try {
      await deleteFromCloudinary(publicId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown Cloudinary error';
      throw new Error(
        `Failed to delete transformation image from Cloudinary (${publicId}): ${msg}. Member was not deleted.`
      );
    }
  }

  const { data: member, error: memberError } = await supabase
    .from('members')
    .select('photo_url')
    .eq('id', memberId)
    .maybeSingle();

  if (memberError) {
    throw new Error(`Could not load member: ${memberError.message}`);
  }

  if (member?.photo_url) {
    const path = avatarStoragePath(member.photo_url);
    if (path) {
      const { error: storageError } = await supabase.storage.from('member-avatars').remove([path]);
      if (storageError) {
        // Non-fatal for orphaned avatar files — continue so DB still cleans up
        console.warn('Avatar storage remove failed:', storageError.message);
      }
    }
  }

  const { error: rpcError } = await supabase.rpc('delete_member_cascade', {
    p_member_id: memberId,
  });

  if (rpcError) {
    throw new Error(
      `Cloudinary images were removed, but deleting member data failed: ${rpcError.message}`
    );
  }
}
