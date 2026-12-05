import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import {
  UploadAbortedError,
  type UploadOptions,
} from '@/lib/cloudinary';
import { supabase } from '@/lib/supabase';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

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

function bodySize(body: Uint8Array | Blob): number {
  if (typeof Blob !== 'undefined' && body instanceof Blob) return body.size;
  return (body as Uint8Array).byteLength;
}

/** RN cannot construct Blob from ArrayBufferView — send ArrayBuffer instead. */
function toXhrBody(body: Uint8Array | Blob): Blob | ArrayBuffer {
  if (typeof Blob !== 'undefined' && body instanceof Blob) return body;
  const bytes = body as Uint8Array;
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function postStorageObjectXhr(
  path: string,
  body: Blob | ArrayBuffer,
  contentType: string,
  byteLength: number,
  accessToken: string,
  options?: UploadOptions
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (options?.signal?.aborted) {
      reject(new UploadAbortedError());
      return;
    }

    const xhr = new XMLHttpRequest();
    const url = `${supabaseUrl}/storage/v1/object/member-avatars/${path}`;
    xhr.open('POST', url);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', supabaseAnonKey);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('x-upsert', 'true');

    xhr.upload.onprogress = (event) => {
      options?.onProgress?.({
        loaded: event.loaded,
        total: event.lengthComputable ? event.total : byteLength,
      });
    };

    const onAbort = () => xhr.abort();
    options?.signal?.addEventListener('abort', onAbort);

    xhr.onload = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        options?.onProgress?.({ loaded: byteLength, total: byteLength });
        resolve();
        return;
      }
      let message = 'Storage upload failed';
      try {
        const json = JSON.parse(xhr.responseText) as { message?: string; error?: string };
        message = json.message || json.error || message;
      } catch {
        // ignore
      }
      reject(new Error(message));
    };

    xhr.onerror = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      reject(new Error('Storage upload failed'));
    };

    xhr.onabort = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      reject(new UploadAbortedError());
    };

    xhr.send(body);
  });
}

/**
 * Native fallback: supabase-js accepts Uint8Array directly (Blob-from-bytes is unsupported on RN).
 * Progress is estimated while the request is in flight.
 */
async function postStorageObjectNative(
  path: string,
  body: Uint8Array,
  contentType: string,
  options?: UploadOptions
): Promise<void> {
  if (options?.signal?.aborted) throw new UploadAbortedError();

  const total = body.byteLength;
  options?.onProgress?.({ loaded: Math.round(total * 0.08), total });

  let tick = 0.12;
  const timer = setInterval(() => {
    tick = Math.min(0.88, tick + 0.07);
    options?.onProgress?.({ loaded: Math.round(total * tick), total });
  }, 180);

  try {
    const { error } = await supabase.storage.from('member-avatars').upload(path, body, {
      contentType,
      upsert: true,
    });
    if (options?.signal?.aborted) throw new UploadAbortedError();
    if (error) throw error;
    options?.onProgress?.({ loaded: total, total });
  } finally {
    clearInterval(timer);
  }
}

/** Upload any object under the `member-avatars` bucket with optional progress. */
export async function uploadStoragePath(
  path: string,
  photoUri: string,
  options?: UploadOptions
): Promise<string> {
  if (options?.signal?.aborted) throw new UploadAbortedError();

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Not signed in');

  const raw = await readLocalImageBytes(photoUri);
  if (options?.signal?.aborted) throw new UploadAbortedError();

  const contentType = 'image/jpeg';
  const size = bodySize(raw);
  options?.onProgress?.({ loaded: 0, total: size });

  const isBlob = typeof Blob !== 'undefined' && raw instanceof Blob;

  // Web / Blob path: real XHR progress. Native Uint8Array: supabase-js (no Blob construction).
  if (isBlob || Platform.OS === 'web') {
    await postStorageObjectXhr(
      path,
      toXhrBody(raw),
      contentType,
      size,
      session.access_token,
      options
    );
  } else {
    await postStorageObjectNative(path, raw as Uint8Array, contentType, options);
  }

  const { data } = supabase.storage.from('member-avatars').getPublicUrl(path);
  return data.publicUrl;
}

/** Upload a local profile image to Supabase Storage and return the public URL. */
export async function uploadMemberAvatar(
  memberId: string,
  photoUri: string,
  options?: UploadOptions
): Promise<string> {
  const path = `${memberId}/${Date.now()}.jpg`;
  return uploadStoragePath(path, photoUri, options);
}

const GYM_LOGO_PATH = 'gym/logo.jpg';

/** Upload gym logo to Supabase Storage and return a cache-busted public URL. */
export async function uploadGymLogo(
  photoUri: string,
  options?: UploadOptions
): Promise<string> {
  const url = await uploadStoragePath(GYM_LOGO_PATH, photoUri, options);
  return `${url}?t=${Date.now()}`;
}

export async function removeGymLogoFromStorage(): Promise<void> {
  await supabase.storage.from('member-avatars').remove([GYM_LOGO_PATH]);
}
