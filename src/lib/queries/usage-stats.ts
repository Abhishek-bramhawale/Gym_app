import { supabase } from '@/lib/supabase';

export type UsageStats = {
  db_size_mb: number | null;
  storage_mb: number | null;
  cloudinary_storage_mb: number | null;
  cloudinary_credits_used: number | null;
  cloudinary_credits_limit: number | null;
  errors?: {
    database?: string;
    storage?: string;
    cloudinary?: string;
  };
};

/** Always hits the Edge Function — no app-side cache. */
export async function fetchUsageStats(): Promise<UsageStats> {
  const { data, error } = await supabase.functions.invoke<UsageStats>('usage-stats');

  if (error) {
    throw new Error(error.message || 'Failed to load usage stats');
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Empty usage response');
  }
  if ('error' in data && typeof (data as { error?: unknown }).error === 'string') {
    throw new Error((data as { error: string }).error);
  }
  return data;
}
