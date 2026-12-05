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
  | 'slate-grey'
  | 'neutral-grey'
  | 'mono';

export type ThemePreset = {
  id: ThemePresetId;
  name: string;
  light: ThemeColors;
  dark: ThemeColors;
};

type SurfaceExtras = Partial<{
  lightBg: string;
  lightCard: string;
  lightElevated: string;
  lightChip: string;
  lightBorder: string;
  lightMuted: string;
  lightText: string;
  darkBg: string;
  darkCard: string;
  darkElevated: string;
  darkChip: string;
  darkBorder: string;
  darkMuted: string;
  darkText: string;
}>;

function makePreset(
  id: ThemePresetId,
  name: string,
  primary: string,
  primaryMuted: string,
  extras?: SurfaceExtras
): ThemePreset {
  return {
    id,
    name,
    light: {
      bg: extras?.lightBg ?? '#F7F7F8',
      card: extras?.lightCard ?? '#FFFFFF',
      elevated: extras?.lightElevated ?? '#F0F0F3',
      text: extras?.lightText ?? '#1A1A1A',
      muted: extras?.lightMuted ?? '#6B7280',
      border: extras?.lightBorder ?? '#E5E7EB',
      chip: extras?.lightChip ?? '#ECECF0',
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
      elevated: extras?.darkElevated ?? '#242424',
      text: extras?.darkText ?? '#FFFFFF',
      muted: extras?.darkMuted ?? '#9CA3AF',
      border: extras?.darkBorder ?? '#2A2A2A',
      chip: extras?.darkChip ?? '#2A2A2A',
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
    darkElevated: '#1E293B',
    darkChip: '#1E293B',
    darkBorder: '#334155',
  }),
  makePreset('emerald-green', 'Emerald Green', '#059669', 'rgba(5,150,105,0.16)', {
    darkCard: '#0B1F17',
    darkBg: '#03140E',
    darkElevated: '#123528',
    darkChip: '#123528',
    darkBorder: '#1A4D3A',
  }),
  makePreset('royal-purple', 'Royal Purple', '#7C3AED', 'rgba(124,58,237,0.16)', {
    darkCard: '#1A102B',
    darkBg: '#0B0614',
    darkElevated: '#2A1A45',
    darkChip: '#2A1A45',
    darkBorder: '#3B2760',
  }),
  makePreset('sunset-orange', 'Sunset Orange', '#EA580C', 'rgba(234,88,12,0.16)', {
    darkCard: '#1F140C',
    darkBg: '#120A05',
    darkElevated: '#332015',
    darkChip: '#332015',
    darkBorder: '#4A2E1C',
  }),
  makePreset('midnight-indigo', 'Midnight Indigo', '#4F46E5', 'rgba(79,70,229,0.16)', {
    darkCard: '#12122A',
    darkBg: '#07071A',
    darkElevated: '#1C1C3D',
    darkChip: '#1C1C3D',
    darkBorder: '#2A2A55',
  }),
  makePreset('rose-gold', 'Rose Gold', '#E11D48', 'rgba(225,29,72,0.16)', {
    lightBg: '#FFF7F8',
    darkCard: '#1F1014',
    darkBg: '#12070A',
    darkElevated: '#331820',
    darkChip: '#331820',
    darkBorder: '#4A2430',
  }),
  makePreset('slate-grey', 'Slate Grey', '#64748B', 'rgba(100,116,139,0.2)', {
    darkCard: '#1E293B',
    darkBg: '#0F172A',
    darkElevated: '#334155',
    darkChip: '#334155',
    darkBorder: '#475569',
  }),
  // True neutral gray (not blue-slate)
  makePreset('neutral-grey', 'Neutral Grey', '#737373', 'rgba(115,115,115,0.18)', {
    lightBg: '#F5F5F5',
    lightCard: '#FFFFFF',
    lightElevated: '#EBEBEB',
    lightChip: '#E5E5E5',
    lightBorder: '#D4D4D4',
    lightMuted: '#737373',
    darkBg: '#0A0A0A',
    darkCard: '#171717',
    darkElevated: '#262626',
    darkChip: '#262626',
    darkBorder: '#404040',
    darkMuted: '#A3A3A3',
  }),
  makePreset('mono', 'White · Gray · Black', '#171717', 'rgba(23,23,23,0.12)', {
    lightBg: '#FFFFFF',
    lightCard: '#F5F5F5',
    lightElevated: '#EBEBEB',
    lightChip: '#E5E5E5',
    lightBorder: '#D4D4D4',
    lightMuted: '#737373',
    lightText: '#0A0A0A',
    darkBg: '#000000',
    darkCard: '#171717',
    darkElevated: '#262626',
    darkChip: '#262626',
    darkBorder: '#404040',
    darkMuted: '#A3A3A3',
    darkText: '#FAFAFA',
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
