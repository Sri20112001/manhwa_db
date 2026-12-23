import { vars } from 'nativewind';

import type { AccentColor, ThemeMode } from '@manhwa/shared/types/filters';

import { getColorsWithAccent, hexToChannels, statusTokensByMode } from './tokens';

type Vars = Record<string, string>;

export function buildThemeVars(mode: ThemeMode, accent: AccentColor = 'crimson'): Vars {
  const colors = getColorsWithAccent(mode, accent);
  const status = statusTokensByMode[mode] ?? statusTokensByMode.dark;
  return vars({
    '--background': hexToChannels(colors.background),
    '--surface': hexToChannels(colors.surface),
    '--card': hexToChannels(colors.card),
    '--elevated': hexToChannels(colors.elevated),
    '--border': hexToChannels(colors.border),
    '--foreground': hexToChannels(colors.foreground),
    '--muted': hexToChannels(colors.muted),
    '--primary': hexToChannels(colors.primary),
    '--primary-hover': hexToChannels(colors.primaryHover),
    '--primary-soft': colors.primarySoft,
    '--on-primary': hexToChannels(colors.onPrimary),
    '--cta-bg': hexToChannels(colors.ctaBg),
    '--cta-text': hexToChannels(colors.ctaText),
    '--destructive': hexToChannels(colors.destructive),
    '--success': hexToChannels(colors.success),
    '--warning': hexToChannels(colors.warning),
    '--info': hexToChannels(colors.info),
    '--ring': hexToChannels(colors.ring),
    '--status-ongoing-bg': status.ongoing.bg,
    '--status-ongoing-text': hexToChannels(status.ongoing.text),
    '--status-completed-bg': status.completed.bg,
    '--status-completed-text': hexToChannels(status.completed.text),
    '--status-hiatus-bg': status.hiatus.bg,
    '--status-hiatus-text': hexToChannels(status.hiatus.text),
  });
}

export const themeVars: Record<ThemeMode, Vars> = {
  dark: buildThemeVars('dark', 'crimson'),
  amoled: buildThemeVars('amoled', 'crimson'),
  light: buildThemeVars('light', 'crimson'),
};
