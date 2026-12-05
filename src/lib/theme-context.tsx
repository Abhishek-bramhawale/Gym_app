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
import { Appearance, Platform, View } from 'react-native';

import {
  colorsFor,
  DEFAULT_PRESET_ID,
  getPreset,
  type ThemeColors,
  type ThemeMode,
  type ThemePresetId,
} from '@/lib/theme-presets';

export type { ThemeMode, ThemeColors, ThemePresetId };

const THEME_KEY = 'hifi-theme-v3';

type StoredTheme = {
  presetId: ThemePresetId;
  mode: ThemeMode;
};

type ThemeContextValue = {
  presetId: ThemePresetId;
  mode: ThemeMode;
  /** Alias for mode — kept for existing screens */
  theme: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setPresetId: (id: ThemePresetId) => void;
  setMode: (mode: ThemeMode) => void;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemMode(): ThemeMode {
  return Appearance.getColorScheme() === 'light' ? 'light' : 'dark';
}

async function readStored(): Promise<StoredTheme | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(THEME_KEY)
          : null
        : await SecureStore.getItemAsync(THEME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTheme>;
    const presetId = getPreset(parsed.presetId).id;
    const mode = parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : null;
    if (!mode) return null;
    return { presetId, mode };
  } catch {
    return null;
  }
}

async function writeStored(value: StoredTheme) {
  try {
    const raw = JSON.stringify(value);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, raw);
      return;
    }
    await SecureStore.setItemAsync(THEME_KEY, raw);
  } catch {
    // ignore persistence failures
  }
}

function applyNativeWindScheme(mode: ThemeMode) {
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
  const [presetId, setPresetIdState] = useState<ThemePresetId>(DEFAULT_PRESET_ID);
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const stored = await readStored();
      if (!mounted) return;
      const nextPreset = stored?.presetId ?? DEFAULT_PRESET_ID;
      const nextMode = stored?.mode ?? systemMode();
      setPresetIdState(nextPreset);
      setModeState(nextMode);
      applyNativeWindScheme(nextMode);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    applyNativeWindScheme(mode);
    void writeStored({ presetId, mode });
  }, [presetId, mode, hydrated]);

  const setPresetId = useCallback((id: ThemePresetId) => {
    setPresetIdState(getPreset(id).id);
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    applyNativeWindScheme(next);
  }, []);

  const setTheme = setMode;

  const toggleTheme = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setMode]);

  const colors = useMemo(() => colorsFor(presetId, mode), [presetId, mode]);

  // Keep NativeWind tokens (bg-app-*, primary, dark:*) in sync with the active preset
  const cssVars = useMemo(
    () =>
      ({
        ['--color-primary' as string]: colors.primary,
        ['--color-bg' as string]: colors.bg,
        ['--color-card' as string]: colors.card,
        ['--color-elevated' as string]: colors.elevated,
        ['--color-text' as string]: colors.text,
        ['--color-muted' as string]: colors.muted,
        ['--color-border' as string]: colors.border,
        ['--color-chip' as string]: colors.chip,
        ['--color-status-expired' as string]: colors.statusExpired,
      }) as Record<string, string>,
    [colors]
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const root = document.documentElement;
    Object.entries(cssVars).forEach(([key, value]) => root.style.setProperty(key, value));
  }, [cssVars]);

  const value = useMemo(
    () => ({
      presetId,
      mode,
      theme: mode,
      isDark: mode === 'dark',
      colors,
      setPresetId,
      setMode,
      setTheme,
      toggleTheme,
    }),
    [presetId, mode, colors, setPresetId, setMode, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      <View
        className={mode === 'dark' ? 'dark flex-1' : 'flex-1'}
        style={[{ flex: 1, backgroundColor: colors.bg }, cssVars as object]}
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

/** Task alias — same as useAppTheme */
export function useTheme() {
  return useAppTheme();
}
