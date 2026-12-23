const { register } = require('tsx/cjs/api');

const unregister = register();
const { radius, space, type } = require('../../packages/ui/src/theme/tokens.ts');
unregister();

const REGULAR_FONT = 'IBMPlexSansKR_400Regular';

const px = (value) => `${value}px`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--background) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        card: 'rgb(var(--card) / <alpha-value>)',
        elevated: 'rgb(var(--elevated) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        foreground: 'rgb(var(--foreground) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        primary: 'rgb(var(--primary) / <alpha-value>)',
        'primary-hover': 'rgb(var(--primary-hover) / <alpha-value>)',
        'primary-soft': 'var(--primary-soft)',
        'on-primary': 'rgb(var(--on-primary) / <alpha-value>)',
        'cta-bg': 'rgb(var(--cta-bg) / <alpha-value>)',
        'cta-text': 'rgb(var(--cta-text) / <alpha-value>)',
        destructive: 'rgb(var(--destructive) / <alpha-value>)',
        success: 'rgb(var(--success) / <alpha-value>)',
        warning: 'rgb(var(--warning) / <alpha-value>)',
        info: 'rgb(var(--info) / <alpha-value>)',
        ring: 'rgb(var(--ring) / <alpha-value>)',
        status: {
          ongoing: {
            bg: 'var(--status-ongoing-bg)',
            text: 'rgb(var(--status-ongoing-text) / <alpha-value>)',
          },
          completed: {
            bg: 'var(--status-completed-bg)',
            text: 'rgb(var(--status-completed-text) / <alpha-value>)',
          },
          hiatus: {
            bg: 'var(--status-hiatus-bg)',
            text: 'rgb(var(--status-hiatus-text) / <alpha-value>)',
          },
        },
      },
      borderRadius: {
        sm: px(radius.sm),
        md: px(radius.md),
        lg: px(radius.lg),
        xl: px(radius.xl),
        pill: px(radius.pill),
      },
      fontSize: {
        display: [px(type.display.size), { lineHeight: px(type.display.lineHeight) }],
        h1: [px(type.h1.size), { lineHeight: px(type.h1.lineHeight) }],
        h2: [px(type.h2.size), { lineHeight: px(type.h2.lineHeight) }],
        h3: [px(type.h3.size), { lineHeight: px(type.h3.lineHeight) }],
        body: [px(type.body.size), { lineHeight: px(type.body.lineHeight) }],
        callout: [px(type.callout.size), { lineHeight: px(type.callout.lineHeight) }],
        caption: [px(type.caption.size), { lineHeight: px(type.caption.lineHeight) }],
        overline: [
          px(type.overline.size),
          { lineHeight: px(type.overline.lineHeight), letterSpacing: px(type.overline.letterSpacing) },
        ],
        micro: [px(type.micro.size), { lineHeight: px(type.micro.lineHeight) }],
      },
      spacing: {
        xs: px(space.xs),
        sm: px(space.sm),
        md: px(space.md),
        lg: px(space.lg),
        xl: px(space.xl),
        '2xl': px(space['2xl']),
        '3xl': px(space['3xl']),
      },
      fontFamily: {
        sans: [REGULAR_FONT],
        'inter-medium': ['IBMPlexSansKR_500Medium'],
        'inter-semibold': ['IBMPlexSansKR_500Medium'],
        'inter-bold': ['IBMPlexSansKR_700Bold'],
      },
    },
  },
  plugins: [
    // React Native text has no inherited font, so every text size also sets the regular
    // weight. Components come before utilities, which lets `font-inter-*` override it.
    ({ addComponents }) => {
      addComponents(
        Object.fromEntries(
          Object.keys(type).map((name) => [`.text-${name}`, { fontFamily: REGULAR_FONT }]),
        ),
      );
    },
  ],
};
