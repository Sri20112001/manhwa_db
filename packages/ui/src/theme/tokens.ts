import type { AccentColor } from '@manhwa/shared/types/filters';

export interface ColorTokens {
  background: string;
  surface: string;
  card: string;
  elevated: string;
  border: string;
  foreground: string;
  muted: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  onPrimary: string;
  ctaBg: string;
  ctaText: string;
  destructive: string;
  success: string;
  warning: string;
  info: string;
  ring: string;
}

export interface StatusTokens {
  ongoing: { bg: string; text: string };
  completed: { bg: string; text: string };
  hiatus: { bg: string; text: string };
}

export const darkColors: ColorTokens = {
  background: '#101012',
  surface: '#101012',
  card: '#101012',
  elevated: '#19191D',
  border: '#26262B',
  foreground: '#F2F2F3',
  muted: '#A3A3A8',
  primary: '#E27BA1',
  primaryHover: '#CC658B',
  primarySoft: 'rgba(226,123,161,0.14)',
  onPrimary: '#101012',
  ctaBg: '#F2F2F3',
  ctaText: '#101012',
  destructive: '#DC2626',
  success: '#6E8B74',
  warning: '#D49B54',
  info: '#A3A3A8',
  ring: '#F2F2F3',
};

export const amoledColors: ColorTokens = {
  ...darkColors,
  background: '#000000',
  surface: '#000000',
  card: '#000000',
  elevated: '#141417',
  border: '#222226',
};

export const lightColors: ColorTokens = {
  background: '#FAFAFA',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  elevated: '#EFEFF1',
  border: '#E4E4E7',
  foreground: '#101012',
  muted: '#5C5C66',
  primary: '#E27BA1',
  primaryHover: '#CC658B',
  primarySoft: 'rgba(226,123,161,0.16)',
  onPrimary: '#101012',
  ctaBg: '#101012',
  ctaText: '#FFFFFF',
  destructive: '#DC2626',
  success: '#15803D',
  warning: '#B45309',
  info: '#5C5C66',
  ring: '#101012',
};

/**
 * Publication-status colours. Backgrounds are translucent tints so the chips sit
 * naturally on any surface; dark modes use lighter text for legible contrast.
 */
export const statusTokensByMode: Record<'dark' | 'amoled' | 'light', StatusTokens> = {
  dark: {
    ongoing: { bg: 'rgba(226,123,161,0.14)', text: '#E27BA1' },
    completed: { bg: 'rgba(110,139,116,0.16)', text: '#8FB096' },
    hiatus: { bg: 'rgba(212,155,84,0.16)', text: '#D49B54' },
  },
  amoled: {
    ongoing: { bg: 'rgba(226,123,161,0.14)', text: '#E27BA1' },
    completed: { bg: 'rgba(110,139,116,0.16)', text: '#8FB096' },
    hiatus: { bg: 'rgba(212,155,84,0.16)', text: '#D49B54' },
  },
  light: {
    ongoing: { bg: 'rgba(226,123,161,0.18)', text: '#101012' },
    completed: { bg: 'rgba(21,128,61,0.10)', text: '#15803D' },
    hiatus: { bg: 'rgba(180,83,9,0.10)', text: '#B45309' },
  },
};

/** Default (dark) status palette, kept for callers that are not mode-aware. */
export const statusTokens: StatusTokens = statusTokensByMode.dark;

export const radius = { sm: 4, md: 8, lg: 16, xl: 16, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, '3xl': 48 } as const;

export const editorial = {
  paper: '#F2F2F3',
  hairline: 'rgba(242,242,243,0.12)',
  sage: '#6E8B74',
  vermilion: '#E27BA1',
} as const;

export const type = {
  display: { size: 27, weight: '700', lineHeight: 34 },
  h1: { size: 27, weight: '700', lineHeight: 34 },
  h2: { size: 19, weight: '700', lineHeight: 26 },
  h3: { size: 16, weight: '500', lineHeight: 22 },
  body: { size: 16, weight: '400', lineHeight: 24 },
  callout: { size: 14, weight: '400', lineHeight: 20 },
  caption: { size: 12, weight: '400', lineHeight: 16 },
  overline: { size: 12, weight: '500', lineHeight: 16, letterSpacing: 0.4 },
  micro: { size: 12, weight: '400', lineHeight: 16 },
} as const;

export const cover = { aspectRatio: 2 / 3, radius: 4, gap: 12 } as const;

export const icons = { stroke: 1.75, size: { nav: 23, action: 23, inline: 18 } } as const;

/** Alias kept for components that read icon geometry from the token module. */
export const iconTokens = icons;

export const glass = { background: 'rgba(0,0,0,0.6)' } as const;

/** Scrim used behind text that sits directly on cover art, in every theme. */
export const scrim = { strong: 'rgba(0,0,0,0.72)', soft: 'rgba(0,0,0,0.5)', text: '#FFFFFF' } as const;

export const ACCENT_PALETTES: Record<
  AccentColor,
  { primary: string; primaryHover: string; primarySoft: string; label: string }
> = {
  rose: {
    label: 'Rose',
    primary: '#9B3E64',
    primaryHover: '#903C5F',
    primarySoft: 'rgba(155,62,100,0.14)',
  },
  violet: {
    label: 'Violet',
    primary: '#8B5CF6',
    primaryHover: '#7C3AED',
    primarySoft: 'rgba(139,92,246,0.16)',
  },
  sapphire: {
    label: 'Sky Slate',
    primary: '#8AB4F8',
    primaryHover: '#72A1EE',
    primarySoft: 'rgba(138,180,248,0.16)',
  },
  emerald: {
    label: 'Emerald',
    primary: '#10B981',
    primaryHover: '#059669',
    primarySoft: 'rgba(16,185,129,0.16)',
  },
  amber: {
    label: 'Amber',
    primary: '#F59E0B',
    primaryHover: '#D97706',
    primarySoft: 'rgba(245,158,11,0.16)',
  },
  crimson: {
    label: 'Vermilion',
    primary: '#C94A38',
    primaryHover: '#B23D2D',
    primarySoft: 'rgba(201,74,56,0.16)',
  },
};

/**
 * Single editorial accent (#E27BA1). Saved accent values from older builds are ignored
 * so the app always uses the unified palette.
 */
export function getColorsWithAccent(mode: 'dark' | 'amoled' | 'light', _accent?: AccentColor): ColorTokens {
  return colorModes[mode];
}

export const colorModes = { dark: darkColors, amoled: amoledColors, light: lightColors } as const;

export const brand = {
  roseLight: '#D76A93',
  rose: '#9B3E64',
  roseDeep: '#6E2946',
  ink: '#0B0B0B',
  border: '#27272A',
  foreground: '#FAFAFA',
} as const;

export function hexToChannels(hex: string): string {
  const normalized = hex.replace('#', '');
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized;
  const int = Number.parseInt(value, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `${r} ${g} ${b}`;
}
