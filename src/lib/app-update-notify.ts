import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const NOTIFIED_UPDATE_KEY = 'app_update_notified_id';
const ANDROID_CHANNEL = 'app-updates';

function updateMessageFromManifest(manifest: unknown): string {
  if (!manifest || typeof manifest !== 'object') return '';
  const meta = (manifest as { metadata?: { updateMessage?: unknown } }).metadata;
  return typeof meta?.updateMessage === 'string' ? meta.updateMessage.trim() : '';
}

function updateIdFromManifest(manifest: unknown): string | null {
  if (!manifest || typeof manifest !== 'object') return null;
  const id = (manifest as { id?: unknown }).id;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/**
 * Checks Expo Update for a newer package. When found (and not already
 * notified for that update id), shows an in-app toast and a local
 * system notification that opens App updates when tapped.
 */
export async function checkAndNotifyAppUpdate(opts: {
  showToast: (message: string, durationMs?: number) => void;
}): Promise<{ available: boolean }> {
  if (Platform.OS === 'web' || isRunningInExpoGo()) {
    return { available: false };
  }

  let Updates: typeof import('expo-updates');
  try {
    Updates = require('expo-updates');
  } catch {
    return { available: false };
  }

  if (!Updates.isEnabled) return { available: false };

  try {
    const result = await Updates.checkForUpdateAsync();
    if (!result.isAvailable) return { available: false };

    const manifest = 'manifest' in result ? result.manifest : undefined;
    const updateId = updateIdFromManifest(manifest) ?? 'available';
    const updateMessage = updateMessageFromManifest(manifest);

    const already = await AsyncStorage.getItem(NOTIFIED_UPDATE_KEY);
    if (already === updateId) {
      return { available: true };
    }

    const toastText = updateMessage
      ? `Update available: ${updateMessage}`
      : 'New app update available — open More → App updates';
    opts.showToast(toastText, 4500);

    const perms = await Notifications.getPermissionsAsync();
    if (perms.status === 'granted') {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
          name: 'App updates',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'HI-FI FITNESS update',
          body: updateMessage || 'A new app update is ready. Tap to review and install.',
          data: { screen: 'app-updates' },
          sound: true,
          ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL } : null),
        },
        trigger: null,
      });
    }

    await AsyncStorage.setItem(NOTIFIED_UPDATE_KEY, updateId);
    return { available: true };
  } catch (e) {
    console.warn('[app-update]', e);
    return { available: false };
  }
}
