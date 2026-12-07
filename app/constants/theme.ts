/**
 * Shop to Own design tokens. Every colour, size and font in the app comes from here.
 *
 * Direction: calm, editorial, paper-like. Warm paper, near-black ink, one deep green accent.
 * Hairlines separate content instead of boxes. Serif for headings and large figures,
 * sans for reading, tabular numerals wherever money lines up.
 */
import type { TextStyle } from 'react-native'

export const color = {
  paper: '#F6F4EF',
  /** A half-step darker than paper, for pressed rows and the camera frame's surround. */
  paperDeep: '#ECE8DF',
  ink: '#14130F',
  /** Secondary text. 7.1:1 on paper. */
  inkSoft: '#57534A',
  /** Tertiary text and placeholders. 4.6:1 on paper, so still readable. */
  inkFaint: '#6F6A60',
  hairline: '#D8D2C6',
  accent: '#1F5E4B',
  accentPressed: '#174837',
  onAccent: '#F6F4EF',
  up: '#2E6A4F',
  down: '#9B3D2E',
  /** Notices that need attention but are not errors (region restrictions, simulations). */
  caution: '#7A5A12',
  cautionWash: '#F1EAD6',
  camera: '#0E0D0A',
} as const

/** 4-point spacing scale. */
export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const

export const radius = {
  /** Buttons and inputs: soft enough to feel touchable, not pill-shaped. */
  control: 6,
  /** Product photos and logos. */
  image: 4,
  round: 999,
} as const

export const hairline = 1

export const font = {
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_600SemiBold',
} as const

/**
 * One type scale, roughly a 1.25 ratio from a 16 pt body.
 * Line heights are generous for the serif, tighter for the sans.
 */
export const type = {
  display: { fontFamily: font.serif, fontSize: 44, lineHeight: 48, color: color.ink, letterSpacing: -0.5 },
  title: { fontFamily: font.serif, fontSize: 32, lineHeight: 36, color: color.ink, letterSpacing: -0.3 },
  heading: { fontFamily: font.serif, fontSize: 24, lineHeight: 30, color: color.ink },
  figure: { fontFamily: font.serif, fontSize: 28, lineHeight: 32, color: color.ink, fontVariant: ['tabular-nums'] },
  body: { fontFamily: font.sans, fontSize: 16, lineHeight: 24, color: color.ink },
  bodyStrong: { fontFamily: font.sansMedium, fontSize: 16, lineHeight: 24, color: color.ink },
  small: { fontFamily: font.sans, fontSize: 14, lineHeight: 20, color: color.inkSoft },
  smallStrong: { fontFamily: font.sansMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  caption: { fontFamily: font.sans, fontSize: 12, lineHeight: 16, color: color.inkFaint },
  money: { fontFamily: font.sansMedium, fontSize: 16, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  button: { fontFamily: font.sansBold, fontSize: 16, lineHeight: 20, letterSpacing: 0.1 },
} satisfies Record<string, TextStyle>

/** Minimum touch target (Android guidance is 48 dp). */
export const touch = 48

export const gutter = space[5]
