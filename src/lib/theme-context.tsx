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
import { Appearance, Platform, useColorScheme as useSystemColorScheme } from 'react-native';

export type ThemeMode = 'light' | 'dark';

const THEME_KEY = 'hifi-theme';

type ThemeContextValue = {
  theme: ThemeMode;
  isDark: boolean;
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
  try {
    nwColorScheme.set(mode);
  } catch {
    // NativeWind may throw if flag not ready; dark: classes still work via className
  }

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [theme, setThemeState] = useState<ThemeMode>(systemScheme === 'dark' ? 'dark' : 'light');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const stored = await readStoredTheme();
      if (!mounted) return;
      if (stored) {
        setThemeState(stored);
        applyNativeWindScheme(stored);
      } else {
        const initial = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
        setThemeState(initial);
        applyNativeWindScheme(initial);
      }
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
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within ThemeProvider');
  return ctx;
}
