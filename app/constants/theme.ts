/**
 * Shop to Own design tokens. Every colour, size and font in the app comes from here.
 *
 * Direction: editorial and bright. Clean paper, white cards, near-black ink, one vivid green accent
 * with a light green tint for selection, and a warm highlight used sparingly.
 * Hairlines separate content instead of boxes. Serif for headings and large figures,
 * sans for reading, tabular numerals wherever money lines up.
 */
import type { TextStyle } from 'react-native'

export const color = {
  /** Page background: a bright, clean paper rather than a grey one. */
  paper: '#FBFAF6',
  /** Cards, receipts and inputs sit on white so grouped content lifts off the page. */
  surface: '#FFFFFF',
  /** Pressed rows and image wells. */
  paperDeep: '#F1EEE6',
  ink: '#14130F',
  /** Secondary text. 7.6:1 on paper. */
  inkSoft: '#4F4B43',
  /** Tertiary text and placeholders. 4.8:1 on paper, so still readable. */
  inkFaint: '#6A655B',
  hairline: '#E4DED2',
  /** Brand green, more saturated than before so actions read as actions. 5.9:1 against white text. */
  accent: '#0F7A55',
  accentPressed: '#0A5F42',
  /** Light green tint for selected choices, positive notices and badges. */
  accentWash: '#E2F3EA',
  onAccent: '#FFFFFF',
  up: '#0F7A55',
  down: '#C2412D',
  downWash: '#FBE7E2',
  /** Notices that need attention but are not errors (region restrictions, simulations). */
  caution: '#8A5A00',
  cautionWash: '#FFF1D2',
  /** A warm highlight for small moments: the success check ring, the Seeker badge. */
  highlight: '#F4B62F',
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
  /** Buttons and inputs: soft and touchable, not pill-shaped. */
  control: 12,
  /** Cards and notices. */
  card: 16,
  /** Product photos and logos. */
  image: 10,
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
