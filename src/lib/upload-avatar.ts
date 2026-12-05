import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

async function readLocalImageBytes(photoUri: string): Promise<Uint8Array | Blob> {
  // Web / remote: fetch works. Native file:// via fetch→blob often uploads empty.
  if (
    Platform.OS === 'web' ||
    photoUri.startsWith('blob:') ||
    photoUri.startsWith('data:') ||
    photoUri.startsWith('http://') ||
    photoUri.startsWith('https://')
  ) {
    const response = await fetch(photoUri);
    const blob = await response.blob();
    if (!blob.size) throw new Error('Could not read photo');
    return blob;
  }

  const file = new File(photoUri);
  const bytes = await file.bytes();
  if (!bytes.byteLength) throw new Error('Could not read photo');
  return bytes;
}

/** Upload a local profile image to Supabase Storage and return the public URL. */
export async function uploadMemberAvatar(memberId: string, photoUri: string): Promise<string> {
  const path = `${memberId}/${Date.now()}.jpg`;
  const body = await readLocalImageBytes(photoUri);

  const { error } = await supabase.storage
    .from('member-avatars')
    .upload(path, body, { contentType: 'image/jpeg', upsert: true });

  if (error) throw error;

  const { data } = supabase.storage.from('member-avatars').getPublicUrl(path);
  return data.publicUrl;
}

const GYM_LOGO_PATH = 'gym/logo.jpg';

/** Upload gym logo to Supabase Storage and return a cache-busted public URL. */
export async function uploadGymLogo(photoUri: string): Promise<string> {
  const body = await readLocalImageBytes(photoUri);

  const { error } = await supabase.storage
    .from('member-avatars')
    .upload(GYM_LOGO_PATH, body, { contentType: 'image/jpeg', upsert: true });

  if (error) throw error;

  const { data } = supabase.storage.from('member-avatars').getPublicUrl(GYM_LOGO_PATH);
  return `${data.publicUrl}?t=${Date.now()}`;
}

export async function removeGymLogoFromStorage(): Promise<void> {
  await supabase.storage.from('member-avatars').remove([GYM_LOGO_PATH]);
}
