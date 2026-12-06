import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const BYTES_PER_MB = 1024 * 1024;

function bytesToMb(bytes: number): number {
  return Math.round((bytes / BYTES_PER_MB) * 100) / 100;
}

type ListItem = {
  name: string;
  id: string | null;
  metadata?: { size?: number } | null;
};

async function sumBucketBytes(
  admin: ReturnType<typeof createClient>,
  bucketId: string
): Promise<number> {
  let total = 0;

  async function walk(prefix: string): Promise<void> {
    let offset = 0;
    const limit = 1000;
    for (;;) {
      const { data, error } = await admin.storage.from(bucketId).list(prefix, {
        limit,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      });
      if (error) throw new Error(`${bucketId}: ${error.message}`);
      const items = (data ?? []) as ListItem[];
      if (items.length === 0) break;

      for (const item of items) {
        const size = item.metadata?.size;
        if (typeof size === 'number') {
          total += size;
          continue;
        }
        // Folder (or placeholder) — recurse
        const next = prefix ? `${prefix}/${item.name}` : item.name;
        await walk(next);
      }

      if (items.length < limit) break;
      offset += limit;
    }
  }

  await walk('');
  return total;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // Authenticated owner session (same pattern as cloudinary-sign / cloudinary-delete)
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!serviceKey) {
      return new Response(JSON.stringify({ error: 'Service role not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let db_size_mb: number | null = null;
    let storage_mb: number | null = null;
    let cloudinary_storage_mb: number | null = null;
    let cloudinary_credits_used: number | null = null;
    let cloudinary_credits_limit: number | null = null;
    const errors: Record<string, string> = {};

    // 1) Database size
    try {
      const { data, error } = await admin.rpc('get_database_size_bytes');
      if (error) throw new Error(error.message);
      const bytes = typeof data === 'number' ? data : Number(data);
      if (!Number.isFinite(bytes)) throw new Error('Invalid database size');
      db_size_mb = bytesToMb(bytes);
    } catch (e) {
      errors.database = e instanceof Error ? e.message : 'Database size failed';
    }

    // 2) Storage — all buckets (member-avatars, db-backups, …)
    try {
      const { data: buckets, error: bucketsError } = await admin.storage.listBuckets();
      if (bucketsError) throw new Error(bucketsError.message);
      let bytes = 0;
      for (const bucket of buckets ?? []) {
        bytes += await sumBucketBytes(admin, bucket.id);
      }
      storage_mb = bytesToMb(bytes);
    } catch (e) {
      errors.storage = e instanceof Error ? e.message : 'Storage usage failed';
    }

    // 3) Cloudinary Usage API — existing secrets only
    try {
      const apiSecret = Deno.env.get('CLOUDINARY_API_SECRET');
      const apiKey = Deno.env.get('CLOUDINARY_API_KEY');
      const cloudName = Deno.env.get('CLOUDINARY_CLOUD_NAME');
      if (!apiSecret || !apiKey || !cloudName) {
        throw new Error('Cloudinary secrets not configured');
      }

      const auth = btoa(`${apiKey}:${apiSecret}`);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/usage`, {
        headers: { Authorization: `Basic ${auth}` },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || `Cloudinary usage HTTP ${res.status}`);
      }

      const storageUsage = Number(json?.storage?.usage);
      if (Number.isFinite(storageUsage)) {
        cloudinary_storage_mb = bytesToMb(storageUsage);
      }

      const creditsUsage = Number(json?.credits?.usage);
      const creditsLimit = Number(json?.credits?.limit);
      if (Number.isFinite(creditsUsage)) cloudinary_credits_used = creditsUsage;
      if (Number.isFinite(creditsLimit)) cloudinary_credits_limit = creditsLimit;
      else cloudinary_credits_limit = 25; // Free plan fallback
    } catch (e) {
      errors.cloudinary = e instanceof Error ? e.message : 'Cloudinary usage failed';
    }

    return new Response(
      JSON.stringify({
        db_size_mb,
        storage_mb,
        cloudinary_storage_mb,
        cloudinary_credits_used,
        cloudinary_credits_limit,
        errors: Object.keys(errors).length ? errors : undefined,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : 'usage-stats failed' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
