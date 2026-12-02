import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

const OWNER_NAME_KEY = 'hifi-owner-name-v1';
const OWNER_PHOTO_KEY = 'hifi-owner-photo-v1';

export type OwnerProfile = {
  name: string;
  photoUri: string | null;
  email: string | null;
};

async function readLocal(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeLocal(key: string, value: string | null) {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage === 'undefined') return;
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return;
    }
    if (value == null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // ignore
  }
}

export async function loadOwnerProfile(): Promise<OwnerProfile> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const metaName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : typeof user?.user_metadata?.name === 'string'
        ? user.user_metadata.name
        : null;
  const metaPhoto =
    typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null;

  const localName = await readLocal(OWNER_NAME_KEY);
  const localPhoto = await readLocal(OWNER_PHOTO_KEY);

  return {
    name: (localName || metaName || 'Owner').trim() || 'Owner',
    photoUri: localPhoto || metaPhoto || null,
    email: user?.email ?? null,
  };
}

export async function saveOwnerName(name: string): Promise<void> {
  const trimmed = name.trim() || 'Owner';
  await writeLocal(OWNER_NAME_KEY, trimmed);
  try {
    await supabase.auth.updateUser({ data: { full_name: trimmed } });
  } catch {
    // local already saved
  }
}

/** Upload local image URI to storage and persist public URL as owner avatar. */
export async function saveOwnerPhoto(localUri: string): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const path = `owner/${user.id}.jpg`;
  const response = await fetch(localUri);
  const blob = await response.blob();
  const { error: upErr } = await supabase.storage
    .from('member-avatars')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (upErr) throw upErr;

  const { data: pub } = supabase.storage.from('member-avatars').getPublicUrl(path);
  // Cache-bust so Image reloads
  const url = `${pub.publicUrl}?t=${Date.now()}`;
  await writeLocal(OWNER_PHOTO_KEY, url);
  try {
    await supabase.auth.updateUser({ data: { avatar_url: url } });
  } catch {
    // local already saved
  }
  return url;
}

export async function clearOwnerPhoto(): Promise<void> {
  await writeLocal(OWNER_PHOTO_KEY, null);
  try {
    await supabase.auth.updateUser({ data: { avatar_url: null } });
  } catch {
    // ignore
  }
}
