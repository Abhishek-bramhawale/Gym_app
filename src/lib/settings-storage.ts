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
  payment_due: boolean;
  member_birthday: boolean;
  new_member: boolean;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  expiring_today: true,
  expiring_3_days: true,
  expiring_7_days: true,
  expired_not_renewed: true,
  payment_due: true,
  member_birthday: true,
  new_member: false,
};

export type WhatsAppTemplates = {
  expiry: string;
  due: string;
  receipt: string;
};

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplates = {
  expiry:
    'Hi {name}, your HI-FI FITNESS membership expires on {date}. Please renew to continue your fitness journey.',
  due: 'Hi {name}, you have a balance of {amount} due for your {plan} plan. Please clear dues at HI-FI FITNESS.',
  receipt:
    'Hi {name}, payment of {amount} received for {plan}. Thank you for training with HI-FI FITNESS!',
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

export async function loadNotificationPrefs(): Promise<NotificationPrefs> {
  const local = await readLocal(NOTIF_KEY);
  if (local) {
    try {
      return { ...DEFAULT_NOTIFICATION_PREFS, ...(JSON.parse(local) as NotificationPrefs) };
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
      const prefs = {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...(data.notification_preferences as NotificationPrefs),
      };
      await writeLocal(NOTIF_KEY, JSON.stringify(prefs));
      return prefs;
    }
  } catch {
    // offline / column missing — use defaults
  }

  return DEFAULT_NOTIFICATION_PREFS;
}

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<void> {
  await writeLocal(NOTIF_KEY, JSON.stringify(prefs));
  try {
    const { data: row } = await supabase.from('gym_settings').select('id').limit(1).maybeSingle();
    if (row?.id) {
      await supabase
        .from('gym_settings')
        .update({ notification_preferences: prefs, updated_at: new Date().toISOString() })
        .eq('id', row.id);
    }
  } catch {
    // local already saved
  }
}

export async function loadWhatsAppTemplates(): Promise<WhatsAppTemplates> {
  const local = await readLocal(TEMPLATES_KEY);
  if (local) {
    try {
      return { ...DEFAULT_WHATSAPP_TEMPLATES, ...(JSON.parse(local) as WhatsAppTemplates) };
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
      const templates = {
        ...DEFAULT_WHATSAPP_TEMPLATES,
        ...(data.whatsapp_templates as WhatsAppTemplates),
      };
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
