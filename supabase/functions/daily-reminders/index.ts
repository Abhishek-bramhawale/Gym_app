import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

type NotificationType =
  | 'expiring_today'
  | 'expiring_3d'
  | 'expiring_7d'
  | 'expired'
  | 'due_payment'
  | 'birthday';

type NotificationPrefs = {
  expiring_today?: boolean;
  expiring_3_days?: boolean;
  expiring_7_days?: boolean;
  expired_not_renewed?: boolean;
  payment_due?: boolean;
  member_birthday?: boolean;
  new_member?: boolean;
};

type MemberRow = {
  id: string;
  full_name: string;
  dob: string | null;
  joining_date: string | null;
  created_at: string;
  reminders_paused?: boolean | null;
  membership_paused?: boolean | null;
};

/** Flat grace for unpaid new joiners — matches app NEW_MEMBER_GRACE_MONTHS. */
const NEW_MEMBER_GRACE_MONTHS = 1;

function addMonthsISO(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

type PaymentRow = {
  id: string;
  member_id: string;
  end_date: string | null;
  created_at: string;
};

const DEFAULT_PREFS: Required<
  Pick<
    NotificationPrefs,
    | 'expiring_today'
    | 'expiring_3_days'
    | 'expiring_7_days'
    | 'expired_not_renewed'
    | 'member_birthday'
  >
> = {
  expiring_today: true,
  expiring_3_days: true,
  expiring_7_days: true,
  expired_not_renewed: true,
  member_birthday: true,
};

function todayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.parse(`${fromISO}T00:00:00Z`);
  const b = Date.parse(`${toISO}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Inclusive IST day bounds as UTC ISO strings for created_at filtering */
function istDayBounds(isoDate: string): { startUtc: string; endUtc: string } {
  // Asia/Kolkata is UTC+05:30 year-round
  const startUtc = new Date(`${isoDate}T00:00:00+05:30`).toISOString();
  const endUtc = new Date(`${addDaysISO(isoDate, 1)}T00:00:00+05:30`).toISOString();
  return { startUtc, endUtc };
}

function monthDay(isoDate: string): string {
  return isoDate.slice(5, 10); // MM-DD
}

function latestPaymentByMember(payments: PaymentRow[]): Map<string, PaymentRow> {
  const map = new Map<string, PaymentRow>();
  for (const p of payments) {
    const prev = map.get(p.member_id);
    if (!prev) {
      map.set(p.member_id, p);
      continue;
    }
    // Prefer farthest end_date among plan payments; fall back to created_at
    if (p.end_date && prev.end_date) {
      if (p.end_date > prev.end_date) map.set(p.member_id, p);
      else if (p.end_date === prev.end_date && p.created_at > prev.created_at) {
        map.set(p.member_id, p);
      }
    } else if (p.end_date && !prev.end_date) {
      map.set(p.member_id, p);
    } else if (!p.end_date && !prev.end_date && p.created_at > prev.created_at) {
      map.set(p.member_id, p);
    }
  }
  return map;
}

async function alreadyExistsToday(
  supabase: SupabaseClient,
  type: NotificationType,
  memberId: string,
  today: string
): Promise<boolean> {
  const { startUtc, endUtc } = istDayBounds(today);
  const { data, error } = await supabase
    .from('notifications')
    .select('id')
    .eq('type', type)
    .eq('member_id', memberId)
    .gte('created_at', startUtc)
    .lt('created_at', endUtc)
    .limit(1);
  if (error) {
    console.error('dedupe check failed', type, memberId, error.message);
    return true; // fail closed — avoid duplicate spam on error
  }
  return (data?.length ?? 0) > 0;
}

async function insertNotification(
  supabase: SupabaseClient,
  row: {
    type: NotificationType;
    member_id: string;
    title: string;
    body: string;
  },
  today: string
): Promise<boolean> {
  if (await alreadyExistsToday(supabase, row.type, row.member_id, today)) return false;
  const { error } = await supabase.from('notifications').insert({
    type: row.type,
    member_id: row.member_id,
    title: row.title,
    body: row.body,
    is_read: false,
  });
  if (error) {
    console.error('insert notification failed', row.type, row.member_id, error.message);
    return false;
  }
  return true;
}

/** Decode JWT payload.role without verifying signature (key is from trusted env). */
function jwtRoleClaim(jwt: string): string | null {
  try {
    const parts = jwt.split('.');
    if (parts.length < 2) return null;
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const json = JSON.parse(atob(padded)) as { role?: string };
    return typeof json.role === 'string' ? json.role : null;
  } catch {
    return null;
  }
}

function authorizeCron(req: Request): { ok: true } | { ok: false; error: string } {
  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  if (!cronSecret) {
    return { ok: false, error: 'Server misconfigured: CRON_SECRET is not set' };
  }

  const provided = req.headers.get('X-Cron-Secret') ?? '';
  if (!provided) {
    return { ok: false, error: 'Missing X-Cron-Secret header' };
  }
  if (provided !== cronSecret) {
    return { ok: false, error: 'Invalid X-Cron-Secret' };
  }
  return { ok: true };
}

type InsertedCounts = {
  expiring_today: number;
  expiring_3d: number;
  expiring_7d: number;
  expired: number;
  birthday: number;
};

function buildSummaryBody(inserted: InsertedCounts): string | null {
  const parts: string[] = [];
  if (inserted.expiring_today > 0) {
    parts.push(
      `${inserted.expiring_today} expiring today`
    );
  }
  if (inserted.expiring_3d > 0) {
    parts.push(`${inserted.expiring_3d} in 3 days`);
  }
  if (inserted.expiring_7d > 0) {
    parts.push(`${inserted.expiring_7d} in 7 days`);
  }
  if (inserted.expired > 0) {
    parts.push(
      `${inserted.expired} expired`
    );
  }
  if (inserted.birthday > 0) {
    parts.push(
      inserted.birthday === 1
        ? '1 birthday'
        : `${inserted.birthday} birthdays`
    );
  }
  if (parts.length === 0) return null;
  return parts.join(' · ');
}

/**
 * After all in-app notification rows are inserted, send at most ONE OS push
 * summary per device token for this entire run (never one push per event).
 * Expo Push API does not require auth by default; optional EXPO_ACCESS_TOKEN
 * is used only if Enhanced Security is enabled on the Expo account.
 */
async function sendBatchedSummaryPush(
  supabase: SupabaseClient,
  inserted: InsertedCounts
): Promise<{ sent: number; skipped: string; tokens: number }> {
  const total =
    inserted.expiring_today +
    inserted.expiring_3d +
    inserted.expiring_7d +
    inserted.expired +
    inserted.birthday;

  if (total === 0) {
    return { sent: 0, skipped: 'zero_events', tokens: 0 };
  }

  const body = buildSummaryBody(inserted);
  if (!body) {
    return { sent: 0, skipped: 'zero_events', tokens: 0 };
  }

  const { data: tokenRows, error: tokenError } = await supabase
    .from('device_tokens')
    .select('expo_push_token');

  if (tokenError) {
    console.error('device_tokens fetch failed', tokenError.message);
    return { sent: 0, skipped: 'token_fetch_failed', tokens: 0 };
  }

  const tokens = (tokenRows ?? [])
    .map((r) => r.expo_push_token as string)
    .filter((t) => typeof t === 'string' && t.length > 0);

  if (tokens.length === 0) {
    return { sent: 0, skipped: 'no_device_tokens', tokens: 0 };
  }

  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN') ?? '';
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let sent = 0;
  for (const token of tokens) {
    // One HTTP request per device token; same summary for each (not per event)
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: token,
          sound: 'default',
          title: 'HI-FI FITNESS',
          body,
          data: { screen: 'notifications' },
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        console.error('Expo push HTTP error', res.status, json);
        continue;
      }
      const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;
      if (ticket?.status === 'error') {
        console.error('Expo push ticket error', ticket);
        continue;
      }
      sent += 1;
    } catch (e) {
      console.error(
        'Expo push send failed',
        e instanceof Error ? e.message : String(e)
      );
    }
  }

  return { sent, skipped: sent === 0 ? 'all_sends_failed' : 'ok', tokens: tokens.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const auth = authorizeCron(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    // Built-in Edge Function secret — bypasses RLS (required for cron; no user session).
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    if (!supabaseUrl || !serviceKey) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    }
    if (anonKey && serviceKey === anonKey) {
      throw new Error(
        'SUPABASE_SERVICE_ROLE_KEY incorrectly matches SUPABASE_ANON_KEY — cron must use service_role'
      );
    }

    // Confirm JWT role claim is service_role (avoids silent anon / authenticated misuse)
    const roleClaim = jwtRoleClaim(serviceKey);
    if (roleClaim && roleClaim !== 'service_role') {
      throw new Error(
        `SUPABASE_SERVICE_ROLE_KEY has role="${roleClaim}", expected "service_role"`
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: {
        headers: {
          // Force service_role on every PostgREST call (do not inherit request Authorization)
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
        },
      },
    });
    const today = todayIST();
    const yesterday = addDaysISO(today, -1);
    const todayMd = monthDay(today);

    // --- Prefs ---
    const { data: settingsRows } = await supabase
      .from('gym_settings')
      .select('notification_preferences')
      .limit(1);
    const prefs: NotificationPrefs = {
      ...DEFAULT_PREFS,
      ...((settingsRows?.[0]?.notification_preferences as NotificationPrefs | null) ?? {}),
    };

    // --- Load members + payments ---
    const [{ data: members, error: membersError }, { data: payments, error: paymentsError }] =
      await Promise.all([
        supabase
          .from('members')
          .select(
            'id, full_name, dob, joining_date, created_at, reminders_paused, membership_paused'
          ),
        supabase.from('payments').select('id, member_id, end_date, created_at'),
      ]);

    if (membersError) throw membersError;
    if (paymentsError) throw paymentsError;

    const memberList = (members ?? []) as MemberRow[];
    const paymentList = (payments ?? []) as PaymentRow[];
    const membersById = new Map(memberList.map((m) => [m.id, m]));
    const latestPlan = latestPaymentByMember(paymentList.filter((p) => !!p.end_date));
    const membersWithAnyPayment = new Set(paymentList.map((p) => p.member_id));
    const isRemindersPaused = (m: MemberRow | undefined) =>
      !!m?.reminders_paused || !!m?.membership_paused;

    const inserted: Record<string, number> = {
      expiring_today: 0,
      expiring_3d: 0,
      expiring_7d: 0,
      expired: 0,
      birthday: 0,
    };

    const debug = {
      members: memberList.length,
      payments: paymentList.length,
      withPlanEnd: latestPlan.size,
      prefs: {
        expiring_today: !!prefs.expiring_today,
        expiring_3_days: !!prefs.expiring_3_days,
        expiring_7_days: !!prefs.expiring_7_days,
        expired_not_renewed: !!prefs.expired_not_renewed,
        member_birthday: !!prefs.member_birthday,
      },
      daysHistogram: {} as Record<string, number>,
      match3dNames: [] as string[],
      skippedDedupe3d: 0,
      insertFail3d: 0,
    };

    // --- Expiry + expired events (members with a plan payment end_date) ---
    for (const [memberId, payment] of latestPlan) {
      const member = membersById.get(memberId);
      if (!member || !payment.end_date) continue;
      // Pausing reminders skips notification generation only — status elsewhere is unchanged
      if (isRemindersPaused(member)) continue;
      const name = member.full_name;
      const days = daysBetween(today, payment.end_date);
      const histKey = String(days);
      debug.daysHistogram[histKey] = (debug.daysHistogram[histKey] ?? 0) + 1;

      if (prefs.expiring_today && days === 0) {
        const ok = await insertNotification(
          supabase,
          {
            type: 'expiring_today',
            member_id: memberId,
            title: 'Expires today',
            body: `${name}'s membership ends today`,
          },
          today
        );
        if (ok) inserted.expiring_today += 1;
      }

      if (days === 3) {
        debug.match3dNames.push(name);
        if (!prefs.expiring_3_days) {
          // pref off — counted in match3dNames for diagnosis
        } else {
          const existed = await alreadyExistsToday(
            supabase,
            'expiring_3d',
            memberId,
            today
          );
          if (existed) {
            debug.skippedDedupe3d += 1;
          } else {
            const ok = await insertNotification(
              supabase,
              {
                type: 'expiring_3d',
                member_id: memberId,
                title: 'Expiring in 3 days',
                body: `${name}'s membership ends in 3 days`,
              },
              today
            );
            // insertNotification also dedupes; if false here it's an insert error
            // (dedupe already checked above)
            if (ok) inserted.expiring_3d += 1;
            else debug.insertFail3d += 1;
          }
        }
      }

      if (prefs.expiring_7_days && days === 7) {
        const ok = await insertNotification(
          supabase,
          {
            type: 'expiring_7d',
            member_id: memberId,
            title: 'Expiring in 7 days',
            body: `${name}'s membership ends in 7 days`,
          },
          today
        );
        if (ok) inserted.expiring_7d += 1;
      }

      // First day after expiry only
      if (prefs.expired_not_renewed && payment.end_date === yesterday) {
        const ok = await insertNotification(
          supabase,
          {
            type: 'expired',
            member_id: memberId,
            title: 'Membership expired',
            body: `${name}'s membership expired yesterday`,
          },
          today
        );
        if (ok) inserted.expired += 1;
      }
    }

    // --- Unpaid members past New grace (first day only) ---
    // Within grace + zero payments → New (silent). After grace → Expired one-shot.
    if (prefs.expired_not_renewed) {
      for (const member of memberList) {
        if (isRemindersPaused(member)) continue;
        if (membersWithAnyPayment.has(member.id)) continue;
        const joining = member.joining_date ?? member.created_at.slice(0, 10);
        if (!joining) continue;
        const graceEnd = addMonthsISO(joining, NEW_MEMBER_GRACE_MONTHS);
        const firstExpiredDay = addDaysISO(graceEnd, 1);
        if (today !== firstExpiredDay) continue;

        const ok = await insertNotification(
          supabase,
          {
            type: 'expired',
            member_id: member.id,
            title: 'Membership expired',
            body: `${member.full_name}'s signup window ended with no payment recorded`,
          },
          today
        );
        if (ok) inserted.expired += 1;
      }
    }

    // --- Birthdays ---
    if (prefs.member_birthday) {
      for (const member of memberList) {
        if (isRemindersPaused(member)) continue;
        if (!member.dob) continue;
        if (monthDay(member.dob) !== todayMd) continue;
        const ok = await insertNotification(
          supabase,
          {
            type: 'birthday',
            member_id: member.id,
            title: 'Birthday today',
            body: `Wish ${member.full_name} a happy birthday`,
          },
          today
        );
        if (ok) inserted.birthday += 1;
      }
    }

    // --- Expo push: ONE summary notification for the whole run (never per-event) ---
    const pushResult = await sendBatchedSummaryPush(supabase, inserted);

    // --- reminders_log / WhatsApp (stub) ---
    // WhatsApp reminder send path not built yet. When added, write reminders_log entries here.

    // --- Cleanup: delete read notifications older than 60 days ---
    const cutoff = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const { error: cleanupError, count: cleaned } = await supabase
      .from('notifications')
      .delete({ count: 'exact' })
      .eq('is_read', true)
      .lt('created_at', cutoff);

    if (cleanupError) {
      console.error('cleanup failed', cleanupError.message);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        today,
        inserted,
        push: pushResult,
        cleaned: cleaned ?? 0,
        debug,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : (() => {
              try {
                return JSON.stringify(error);
              } catch {
                return String(error);
              }
            })();
    console.error(
      'daily-reminders failed:',
      error instanceof Error ? error.message : message
    );
    console.error('stack:', error instanceof Error ? error.stack : 'no stack');
    if (error && typeof error === 'object' && !(error instanceof Error)) {
      console.error('error object:', message);
    }
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
