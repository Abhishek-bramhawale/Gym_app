import { colorScheme as nwColorScheme } from 'nativewind';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform, View } from 'react-native';

import { colors, type ThemeMode } from '@/lib/theme-colors';

export type { ThemeMode };

// v2: NativeWind dark: classes never applied the old toggle; reset stored preference.
const THEME_KEY = 'hifi-theme-v2';

type ThemeContextValue = {
  theme: ThemeMode;
  isDark: boolean;
  colors: ReturnType<typeof colors>;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

async function readStoredTheme(): Promise<ThemeMode | null> {
  try {
    if (Platform.OS === 'web') {
      const value = typeof localStorage !== 'undefined' ? localStorage.getItem(THEME_KEY) : null;
      return value === 'light' || value === 'dark' ? value : null;
    }
    const value = await SecureStore.getItemAsync(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

async function writeStoredTheme(mode: ThemeMode) {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, mode);
      return;
    }
    await SecureStore.setItemAsync(THEME_KEY, mode);
  } catch {
    // ignore persistence failures
  }
}

function applyNativeWindScheme(mode: ThemeMode) {
  // NativeWind's colorScheme.set often no-ops the observable outside test env.
  // Still call it for web/class sync; screens also use context-driven colors.
  try {
    nwColorScheme.set(mode);
  } catch {
    // ignore
  }

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // App is designed dark-first; use stored override, else default dark.
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const stored = await readStoredTheme();
      if (!mounted) return;
      const initial = stored ?? 'dark';
      setThemeState(initial);
      applyNativeWindScheme(initial);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    applyNativeWindScheme(theme);
  }, [theme, hydrated]);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    void writeStoredTheme(mode);
    applyNativeWindScheme(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      colors: colors(theme),
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      <View
        className={theme === 'dark' ? 'dark flex-1' : 'flex-1'}
        style={{ flex: 1, backgroundColor: colors(theme).bg }}
      >
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within ThemeProvider');
  return ctx;
}
