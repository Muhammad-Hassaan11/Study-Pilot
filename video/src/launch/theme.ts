// Launch video design system (Phase 3). One source of truth for colour, type and spacing.
import { loadFont } from '@remotion/google-fonts/Inter';

const inter = loadFont('normal', { weights: ['400', '500', '600', '700', '800'], subsets: ['latin'] });

export const color = {
  bg: '#07120D',        // page background
  glow: '#063E2B',      // soft background glow
  accent: '#7BE59A',    // the one accent
  accentInk: '#052014', // text on accent
  ink: '#F2EFE6',       // primary text
  muted: '#8FA79A',     // secondary text
  surface: '#0E1E17',   // cards
  surface2: '#13291F',  // raised cards / inputs
  line: '#1D3A2B',      // borders
  frame: '#0A0F0C',     // phone body
} as const;

export const font = { family: inter.fontFamily } as const;

export const type = {
  hero: { fontSize: 112, fontWeight: 800, letterSpacing: -4, lineHeight: 1.02 },
  title: { fontSize: 72, fontWeight: 700, letterSpacing: -2.5, lineHeight: 1.05 },
  body: { fontSize: 34, fontWeight: 500, letterSpacing: -0.5, lineHeight: 1.35 },
  ui: { fontSize: 22, fontWeight: 600, letterSpacing: -0.2, lineHeight: 1.3 },
  small: { fontSize: 16, fontWeight: 500, letterSpacing: 0, lineHeight: 1.3 },
} as const;

// 4-point spacing scale.
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48, xxxl: 80 } as const;
export const radius = { sm: 10, md: 16, lg: 24, xl: 36, pill: 999 } as const;

// Shared motion presets: every animation uses one of these springs or eases (never linear).
export const springs = {
  soft: { damping: 200, mass: 1 },         // no overshoot, cinematic
  snappy: { damping: 18, mass: 0.7 },      // UI pop with a tiny overshoot
  bouncy: { damping: 11, mass: 0.6 },      // playful hits
} as const;
