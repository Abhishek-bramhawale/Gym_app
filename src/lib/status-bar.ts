import { StatusBar } from 'expo-status-bar';

let themeIsDark = true;
let forced: 'light' | 'dark' | null = null;

function apply() {
  StatusBar.setStyle(forced ?? (themeIsDark ? 'light' : 'dark'));
}

/** Keep status-bar icon color in sync with app light/dark theme. */
export function syncStatusBarFromTheme(isDark: boolean) {
  themeIsDark = isDark;
  apply();
}

/**
 * Temporarily force icon color (e.g. light on the dark home hero).
 * Pass `null` to restore theme-based style.
 */
export function forceStatusBarStyle(style: 'light' | 'dark' | null) {
  forced = style;
  apply();
}
