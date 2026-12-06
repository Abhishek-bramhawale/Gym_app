import * as NavigationBar from 'expo-navigation-bar';
import { Platform } from 'react-native';

/** Opaque black under Android 3-button / gesture nav (matches splash). */
export const ANDROID_NAV_BAR_BG = '#000000';

/**
 * Keep system nav dark with light buttons.
 * Requires expo-navigation-bar plugin `enforceContrast: false` (rebuild).
 * Pair with an opaque bottom fill so list content cannot show through.
 */
export function applyAndroidAppNavBar() {
  if (Platform.OS !== 'android') return;
  try {
    NavigationBar.setStyle('dark');
  } catch {
    // Expo Go / older builds may no-op
  }
}
