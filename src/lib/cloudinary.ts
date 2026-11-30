import { supabase } from '@/lib/supabase';

const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.EXPO_PUBLIC_CLOUDINARY_API_KEY;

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

async function getSign(folder: string): Promise<SignResponse> {
  const { data, error } = await supabase.functions.invoke('cloudinary-sign', {
    body: { folder },
  });
  if (error) throw error;
  if (!data?.signature) throw new Error('Failed to get Cloudinary signature');
  return data as SignResponse;
}

export async function uploadToCloudinary(
  localUri: string,
  folder = 'hifi-fitness/transformations'
): Promise<{ public_id: string; secure_url: string }> {
  const sign = await getSign(folder);
  const form = new FormData();

  const name = `photo_${Date.now()}.jpg`;
  // React Native FormData file shape
  form.append('file', {
    uri: localUri,
    type: 'image/jpeg',
    name,
  } as unknown as Blob);
  form.append('api_key', sign.api_key || apiKey || '');
  form.append('timestamp', String(sign.timestamp));
  form.append('signature', sign.signature);
  form.append('folder', folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${sign.cloud_name || cloudName}/image/upload`,
    { method: 'POST', body: form }
  );

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message || 'Cloudinary upload failed');
  }

  return { public_id: json.public_id as string, secure_url: json.secure_url as string };
}

export async function deleteFromCloudinary(publicId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('cloudinary-delete', {
    body: { public_id: publicId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(String(data.error));
}
