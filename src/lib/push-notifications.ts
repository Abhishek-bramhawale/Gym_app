import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function easProjectId(): string | null {
  const fromEas = Constants.easConfig?.projectId;
  if (typeof fromEas === 'string' && fromEas.length > 0) return fromEas;
  const fromExtra = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof fromExtra === 'string' && fromExtra.length > 0) return fromExtra;
  return null;
}

export type PushRegisterResult = {
  token: string | null;
  error?: string;
};

/** Request permission, obtain Expo push token, upsert into device_tokens. */
export async function registerForPushNotifications(): Promise<PushRegisterResult> {
  try {
    if (Platform.OS === 'web') {
      return { token: null, error: 'Push not supported on web' };
    }
    if (!Device.isDevice) {
      return { token: null, error: 'Physical device required for push' };
    }

    const projectId = easProjectId();
    if (!projectId) {
      return { token: null, error: 'Missing EAS projectId in app config' };
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'HI-FI FITNESS',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const asked = await Notifications.requestPermissionsAsync();
      status = asked.status;
    }
    if (status !== 'granted') {
      return { token: null, error: 'Notification permission denied' };
    }

    let token: string;
    try {
      const result = await Notifications.getExpoPushTokenAsync({ projectId });
      token = result.data;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Common on Android EAS builds without FCM V1 credentials configured
      return {
        token: null,
        error: `getExpoPushTokenAsync failed: ${msg}`,
      };
    }

    if (!token) {
      return { token: null, error: 'Empty Expo push token' };
    }

    const now = new Date().toISOString();
    const { error } = await supabase.from('device_tokens').upsert(
      {
        expo_push_token: token,
        updated_at: now,
      },
      { onConflict: 'expo_push_token' }
    );

    if (error) {
      return {
        token: null,
        error: `device_tokens save failed: ${error.message}`,
      };
    }

    return { token };
  } catch (e) {
    return {
      token: null,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

export function getNotificationScreenFromData(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const screen = (data as { screen?: unknown }).screen;
  if (screen === 'app-updates') return '/app-updates';
  if (screen === 'notifications') return '/notifications';
  return null;
}
