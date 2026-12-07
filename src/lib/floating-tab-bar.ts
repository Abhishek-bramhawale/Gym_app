import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Matches the 72px slot in FloatingTabBar (64px pill + room for center +). */
export const FLOATING_TAB_BAR_BODY = 72;

/**
 * Minimum system-nav inset when the OS under-reports (common with Android
 * 3-button nav / edge-to-edge). Keep in sync with FloatingTabBar bottom pad.
 */
export const FLOATING_TAB_BAR_MIN_BOTTOM_INSET = Platform.OS === 'android' ? 48 : 10;

/** Default gap so the last list row fully clears the bar backdrop. */
export const FLOATING_TAB_BAR_DEFAULT_GAP = 16;

/** Bottom padding under the floating pill (system nav / home indicator). */
export function floatingTabBarBottomPad(bottomInset: number): number {
  return Math.max(bottomInset, FLOATING_TAB_BAR_MIN_BOTTOM_INSET);
}

/** Total overlay height from the physical screen bottom. */
export function floatingTabBarOverlayHeight(bottomInset: number): number {
  return FLOATING_TAB_BAR_BODY + floatingTabBarBottomPad(bottomInset);
}

/**
 * Scroll/list padding so content clears the floating tab bar.
 * Must stay in sync with FloatingTabBar layout.
 */
export function floatingTabBarClearance(
  bottomInset: number,
  extraGap = FLOATING_TAB_BAR_DEFAULT_GAP
): number {
  return floatingTabBarOverlayHeight(bottomInset) + extraGap;
}

export function useFloatingTabBarBottomPad(): number {
  const insets = useSafeAreaInsets();
  return floatingTabBarBottomPad(insets.bottom);
}

export function useFloatingTabBarClearance(
  extraGap = FLOATING_TAB_BAR_DEFAULT_GAP
): number {
  const insets = useSafeAreaInsets();
  return floatingTabBarClearance(insets.bottom, extraGap);
}
