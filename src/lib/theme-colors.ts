export type ThemeMode = 'light' | 'dark';

export const palette = {
  light: {
    bg: '#F7F7F8',
    card: '#FFFFFF',
    elevated: '#F0F0F3',
    text: '#1A1A1A',
    muted: '#6B7280',
    border: '#E5E7EB',
    chip: '#2A2A2A',
  },
  dark: {
    bg: '#000000',
    card: '#1A1A1A',
    elevated: '#242424',
    text: '#FFFFFF',
    muted: '#9CA3AF',
    border: '#2A2A2A',
    chip: '#2A2A2A',
  },
} as const;

export function colors(mode: ThemeMode) {
  return palette[mode];
}
