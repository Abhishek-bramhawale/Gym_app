import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Matches the 72px slot in FloatingTabBar (64px pill + room for center +). */
export const FLOATING_TAB_BAR_BODY = 72;

/**
 * Floor when the OS reports 0 bottom inset.
 * - Edge-to-edge Android 15+: real inset is used (often ~48).
 * - Older Android (e.g. 9): inset is often 0 because the app window
 *   already sits above the system nav — only a small lift is needed.
 */
export const FLOATING_TAB_BAR_MIN_BOTTOM_INSET = Platform.OS === 'android' ? 12 : 10;

/**
 * Extra scroll padding above the overlay so the last row fully clears
 * the white pill (not just the math height).
 */
export const FLOATING_TAB_BAR_DEFAULT_GAP = 40;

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
