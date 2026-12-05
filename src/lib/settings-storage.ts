import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

const NOTIF_KEY = 'hifi-notification-prefs-v1';
const TEMPLATES_KEY = 'hifi-whatsapp-templates-v1';

export type NotificationPrefs = {
  expiring_today: boolean;
  expiring_3_days: boolean;
  expiring_7_days: boolean;
  expired_not_renewed: boolean;
  /** @deprecated Kept for stored JSON compat; not shown in UI and always treated as off. */
  payment_due: boolean;
  member_birthday: boolean;
  /** @deprecated Kept for stored JSON compat; not shown in UI and always treated as off. */
  new_member: boolean;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  expiring_today: true,
  expiring_3_days: true,
  expiring_7_days: true,
  expired_not_renewed: true,
  payment_due: false,
  member_birthday: true,
  new_member: false,
};

export type WhatsAppTemplates = {
  expiry: string;
  receipt: string;
  birthday: string;
};

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplates = {
  expiry:
    'Hi {name}, your HI-FI FITNESS membership is valid until {date}. Please add a new payment to continue at HI-FI FITNESS.',
  receipt:
    'Hi {name}, payment of {amount} received for {plan}. Thank you for training with HI-FI FITNESS!',
  birthday:
    'Happy Birthday {name}! 🎂 Wishing you strength and great health from everyone at HI-FI FITNESS.',
};

export function fillWhatsAppTemplate(
  template: string,
  vars: Partial<{ name: string; date: string; amount: string; plan: string }>
): string {
  return template
    .replaceAll('{name}', vars.name ?? '')
    .replaceAll('{date}', vars.date ?? '')
    .replaceAll('{amount}', vars.amount ?? '')
    .replaceAll('{plan}', vars.plan ?? '');
}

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

async function writeLocal(key: string, value: string) {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // ignore
  }
}

function normalizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const parsed = (raw && typeof raw === 'object' ? raw : {}) as Partial<NotificationPrefs>;
  return {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...parsed,
    // Due tracking removed from the product — never surface due alerts.
    payment_due: false,
    // New-member alerts never implemented — keep off.
    new_member: false,
  };
}

export async function loadNotificationPrefs(): Promise<NotificationPrefs> {
  const local = await readLocal(NOTIF_KEY);
  if (local) {
    try {
      return normalizeNotificationPrefs(JSON.parse(local));
    } catch {
      // fall through
    }
  }

  try {
    const { data } = await supabase
      .from('gym_settings')
      .select('notification_preferences')
      .limit(1)
      .maybeSingle();
    if (data?.notification_preferences) {
      const prefs = normalizeNotificationPrefs(data.notification_preferences);
      await writeLocal(NOTIF_KEY, JSON.stringify(prefs));
      return prefs;
    }
  } catch {
    // offline / column missing — use defaults
  }

  return DEFAULT_NOTIFICATION_PREFS;
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<void> {
  const next = { ...prefs, payment_due: false, new_member: false };
  await writeLocal(NOTIF_KEY, JSON.stringify(next));
  try {
    const { data: row } = await supabase.from('gym_settings').select('id').limit(1).maybeSingle();
    if (row?.id) {
      await supabase
        .from('gym_settings')
        .update({ notification_preferences: next, updated_at: new Date().toISOString() })
        .eq('id', row.id);
    }
  } catch {
    // local already saved
  }
}

function normalizeWhatsAppTemplates(raw: unknown): WhatsAppTemplates {
  const parsed = (raw && typeof raw === 'object' ? raw : {}) as Partial<WhatsAppTemplates>;
  return {
    expiry: parsed.expiry ?? DEFAULT_WHATSAPP_TEMPLATES.expiry,
    receipt: parsed.receipt ?? DEFAULT_WHATSAPP_TEMPLATES.receipt,
    birthday: parsed.birthday ?? DEFAULT_WHATSAPP_TEMPLATES.birthday,
  };
}

export async function loadWhatsAppTemplates(): Promise<WhatsAppTemplates> {
  const local = await readLocal(TEMPLATES_KEY);
  if (local) {
    try {
      return normalizeWhatsAppTemplates(JSON.parse(local));
    } catch {
      // fall through
    }
  }

  try {
    const { data } = await supabase
      .from('gym_settings')
      .select('whatsapp_templates')
      .limit(1)
      .maybeSingle();
    if (data?.whatsapp_templates && typeof data.whatsapp_templates === 'object') {
      const templates = normalizeWhatsAppTemplates(data.whatsapp_templates);
      await writeLocal(TEMPLATES_KEY, JSON.stringify(templates));
      return templates;
    }
  } catch {
    // ignore
  }

  return DEFAULT_WHATSAPP_TEMPLATES;
}

export async function saveWhatsAppTemplates(templates: WhatsAppTemplates): Promise<void> {
  await writeLocal(TEMPLATES_KEY, JSON.stringify(templates));
  try {
    const { data: row } = await supabase.from('gym_settings').select('id').limit(1).maybeSingle();
    if (row?.id) {
      await supabase
        .from('gym_settings')
        .update({ whatsapp_templates: templates, updated_at: new Date().toISOString() })
        .eq('id', row.id);
    }
  } catch {
    // local already saved
  }
}

export async function loadGymProfile(): Promise<{ gym_name: string; logo_url: string | null }> {
  try {
    const { data } = await supabase
      .from('gym_settings')
      .select('gym_name, logo_url')
      .limit(1)
      .maybeSingle();
    if (data) {
      return { gym_name: data.gym_name || 'HI-FI FITNESS', logo_url: data.logo_url };
    }
  } catch {
    // ignore
  }
  return { gym_name: 'HI-FI FITNESS', logo_url: null };
}

/** Upsert gym name and/or logo_url on the single gym_settings row. */
export async function saveGymProfile(input: {
  gym_name?: string;
  logo_url?: string | null;
}): Promise<void> {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.gym_name !== undefined) patch.gym_name = input.gym_name.trim() || 'HI-FI FITNESS';
  if (input.logo_url !== undefined) patch.logo_url = input.logo_url;

  const { data: row } = await supabase.from('gym_settings').select('id').limit(1).maybeSingle();
  if (row?.id) {
    const { error } = await supabase.from('gym_settings').update(patch).eq('id', row.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('gym_settings').insert({
    gym_name:
      typeof input.gym_name === 'string' ? input.gym_name.trim() || 'HI-FI FITNESS' : 'HI-FI FITNESS',
    logo_url: input.logo_url ?? null,
  });
  if (error) throw error;
}
