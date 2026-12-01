import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.EXPO_PUBLIC_CLOUDINARY_API_KEY;

export type UploadProgressEvent = {
  loaded: number;
  total: number;
};

export type UploadOptions = {
  onProgress?: (event: UploadProgressEvent) => void;
  signal?: AbortSignal;
};

export class UploadAbortedError extends Error {
  constructor(message = 'Upload cancelled') {
    super(message);
    this.name = 'UploadAbortedError';
  }
}

function needsBlobUpload(uri: string) {
  return (
    Platform.OS === 'web' ||
    uri.startsWith('blob:') ||
    uri.startsWith('data:') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://')
  );
}

async function appendImageFile(form: FormData, localUri: string, name: string) {
  // Web / blob URIs: RN-style { uri, type, name } serializes as "[object Object]"
  // and Cloudinary rejects it as an invalid source URL.
  if (needsBlobUpload(localUri)) {
    const response = await fetch(localUri);
    const blob = await response.blob();
    const type = blob.type && blob.type !== 'application/octet-stream' ? blob.type : 'image/jpeg';
    const file =
      typeof File !== 'undefined' ? new File([blob], name, { type }) : blob;
    form.append('file', file, name);
    return;
  }

  form.append('file', {
    uri: localUri,
    type: 'image/jpeg',
    name,
  } as unknown as Blob);
}

export function cloudinaryUrl(
  publicId: string,
  transform = 'q_auto,f_auto'
): string {
  if (!cloudName) return '';
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transform}/${publicId}`;
}

export function cloudinaryThumb(publicId: string) {
  return cloudinaryUrl(publicId, 'w_300,h_300,c_fill,q_auto,f_auto');
}

export function cloudinaryLarge(publicId: string) {
  return cloudinaryUrl(publicId, 'w_1200,c_limit,q_auto,f_auto');
}

type SignResponse = {
  signature: string;
  timestamp: number;
  api_key: string;
  cloud_name: string;
  folder?: string;
};

async function getSign(folder: string, signal?: AbortSignal): Promise<SignResponse> {
  if (signal?.aborted) throw new UploadAbortedError();

  const { data, error } = await supabase.functions.invoke('cloudinary-sign', {
    body: { folder },
  });

  if (signal?.aborted) throw new UploadAbortedError();
  if (error) throw error;
  if (!data?.signature) throw new Error('Failed to get Cloudinary signature');
  return data as SignResponse;
}

function postFormWithProgress(
  url: string,
  form: FormData,
  options?: UploadOptions
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    if (options?.signal?.aborted) {
      reject(new UploadAbortedError());
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    xhr.upload.onprogress = (event) => {
      options?.onProgress?.({
        loaded: event.loaded,
        total: event.lengthComputable ? event.total : 0,
      });
    };

    const onAbort = () => {
      xhr.abort();
    };
    options?.signal?.addEventListener('abort', onAbort);

    xhr.onload = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        // ignore parse errors; handled below
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(json);
        return;
      }

      const errMsg =
        (json?.error as { message?: string } | undefined)?.message ||
        'Cloudinary upload failed';
      reject(new Error(errMsg));
    };

    xhr.onerror = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      reject(new Error('Cloudinary upload failed'));
    };

    xhr.onabort = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      reject(new UploadAbortedError());
    };

    xhr.send(form);
  });
}

export async function uploadToCloudinary(
  localUri: string,
  folder = 'hifi-fitness/transformations',
  options?: UploadOptions
): Promise<{ public_id: string; secure_url: string }> {
  const sign = await getSign(folder, options?.signal);
  const form = new FormData();

  const name = `photo_${Date.now()}.jpg`;
  await appendImageFile(form, localUri, name);
  if (options?.signal?.aborted) throw new UploadAbortedError();

  form.append('api_key', sign.api_key || apiKey || '');
  form.append('timestamp', String(sign.timestamp));
  form.append('signature', sign.signature);
  form.append('folder', folder);

  const json = await postFormWithProgress(
    `https://api.cloudinary.com/v1_1/${sign.cloud_name || cloudName}/image/upload`,
    form,
    options
  );

  return {
    public_id: json.public_id as string,
    secure_url: json.secure_url as string,
  };
}

export async function deleteFromCloudinary(publicId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('cloudinary-delete', {
    body: { public_id: publicId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(String(data.error));
}
