export type ThemeMode = 'light' | 'dark';

export type ThemeColors = {
  bg: string;
  card: string;
  elevated: string;
  text: string;
  muted: string;
  border: string;
  chip: string;
  primary: string;
  primaryMuted: string;
  statusActive: string;
  statusExpiring: string;
  statusExpired: string;
  statusNew: string;
};

export type ThemePresetId =
  | 'red-black'
  | 'ocean-blue'
  | 'emerald-green'
  | 'royal-purple'
  | 'sunset-orange'
  | 'midnight-indigo'
  | 'rose-gold'
  | 'slate-grey';

export type ThemePreset = {
  id: ThemePresetId;
  name: string;
  light: ThemeColors;
  dark: ThemeColors;
};

function makePreset(
  id: ThemePresetId,
  name: string,
  primary: string,
  primaryMuted: string,
  extras?: Partial<{ lightBg: string; darkBg: string; darkCard: string }>
): ThemePreset {
  return {
    id,
    name,
    light: {
      bg: extras?.lightBg ?? '#F7F7F8',
      card: '#FFFFFF',
      elevated: '#F0F0F3',
      text: '#1A1A1A',
      muted: '#6B7280',
      border: '#E5E7EB',
      chip: '#ECECF0',
      primary,
      primaryMuted,
      statusActive: '#22C55E',
      statusExpiring: '#F59E0B',
      statusExpired: '#E0301E',
      statusNew: '#3B82F6',
    },
    dark: {
      bg: extras?.darkBg ?? '#000000',
      card: extras?.darkCard ?? '#1A1A1A',
      elevated: '#242424',
      text: '#FFFFFF',
      muted: '#9CA3AF',
      border: '#2A2A2A',
      chip: '#2A2A2A',
      primary,
      primaryMuted,
      statusActive: '#22C55E',
      statusExpiring: '#F59E0B',
      statusExpired: '#E0301E',
      statusNew: '#3B82F6',
    },
  };
}

export const THEME_PRESETS: ThemePreset[] = [
  makePreset('red-black', 'Red & Black', '#E0301E', 'rgba(224,48,30,0.16)'),
  makePreset('ocean-blue', 'Ocean Blue', '#2563EB', 'rgba(37,99,235,0.16)', {
    darkCard: '#0F172A',
    darkBg: '#020617',
  }),
  makePreset('emerald-green', 'Emerald Green', '#059669', 'rgba(5,150,105,0.16)', {
    darkCard: '#0B1F17',
    darkBg: '#03140E',
  }),
  makePreset('royal-purple', 'Royal Purple', '#7C3AED', 'rgba(124,58,237,0.16)', {
    darkCard: '#1A102B',
    darkBg: '#0B0614',
  }),
  makePreset('sunset-orange', 'Sunset Orange', '#EA580C', 'rgba(234,88,12,0.16)', {
    darkCard: '#1F140C',
    darkBg: '#120A05',
  }),
  makePreset('midnight-indigo', 'Midnight Indigo', '#4F46E5', 'rgba(79,70,229,0.16)', {
    darkCard: '#12122A',
    darkBg: '#07071A',
  }),
  makePreset('rose-gold', 'Rose Gold', '#E11D48', 'rgba(225,29,72,0.16)', {
    lightBg: '#FFF7F8',
    darkCard: '#1F1014',
    darkBg: '#12070A',
  }),
  makePreset('slate-grey', 'Slate Grey', '#64748B', 'rgba(100,116,139,0.2)', {
    darkCard: '#1E293B',
    darkBg: '#0F172A',
  }),
];

export const DEFAULT_PRESET_ID: ThemePresetId = 'red-black';

export function getPreset(id: ThemePresetId | string | null | undefined): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[0];
}

export function colorsFor(presetId: ThemePresetId | string, mode: ThemeMode): ThemeColors {
  const preset = getPreset(presetId);
  return preset[mode];
}
