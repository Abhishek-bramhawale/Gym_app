import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Matches `h-[72px]` in FloatingTabBar */
export const FLOATING_TAB_BAR_BODY = 72;

/** Minimum bottom pad used by FloatingTabBar when inset is 0 */
export const FLOATING_TAB_BAR_MIN_INSET = 10;

/**
 * Space from the screen bottom to sit just above the floating tab bar.
 * Keep `extraGap` small — large values create empty gray bands.
 */
export function floatingTabBarClearance(bottomInset: number, extraGap = 8): number {
  // Android 3-button nav often under-reports inset vs what the bar actually covers
  const insetFloor =
    Platform.OS === 'android' ? 24 : FLOATING_TAB_BAR_MIN_INSET;
  return FLOATING_TAB_BAR_BODY + Math.max(bottomInset, insetFloor) + extraGap;
}

export function useFloatingTabBarClearance(extraGap = 8): number {
  const insets = useSafeAreaInsets();
  return floatingTabBarClearance(insets.bottom, extraGap);
}
