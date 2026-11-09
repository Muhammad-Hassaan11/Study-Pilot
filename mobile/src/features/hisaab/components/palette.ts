import { useStudyTheme } from '@/theme/provider';

// Colours only Hisaab uses (illustrations, dusk sky, category circles). Everything else comes from the theme.
const light = {
  glassFill: 'rgba(255,255,255,0.6)', glassLine: '#9EC3CA', glassShine: 'rgba(255,255,255,0.95)',
  liquidTop: '#FFD98A', liquidBottom: '#F2AE45', liquidLine: '#E9A23A', coin: '#4A3A1F', blush: '#F6B3A6', face: '#5A4630',
  dusk: ['#2C2E6F', '#5D5998', '#E8A88E'] as [string, string, string], star: '#FFF4D6', moon: '#FFE2A0',
  gaugeTrack: '#E7ECEA', gaugeStart: '#8FD3A8', gaugeMid: '#FFC35C', gaugeEnd: '#F08A6C',
  bar: '#D6DCD9', amberBar: '#E9A93B', streak: '#F07F2D', streakSoft: '#FFE6D2',
  credit: '#1E8F66', creditSoft: '#DCF3E2', creditRing: '#2FA77B', debit: '#C2333A', debitSoft: '#FCE4E1', debitRing: '#D9534F', settledRing: '#B9C3C6',
  receipt: '#FFFFFF', paperLine: '#D8E1E1',
  // The glass gullak on Home and in setup.
  pot: { glass: 'rgba(255,255,255,0.9)', neck: 'rgba(255,255,255,0.9)', line: '#191B3A', shine: 0.8, shineColor: '#FFFFFF', liquid: '#FFB23F', bubble: 'rgba(255,255,255,0.75)', blush: '#FF7A9A', sweat: '#7CC4FF', coin: '#FFC94D', coinEdge: '#C98500' },
  // Text on the always-dark dusk sky and on the orange streak badge, and on the light chips over the sky.
  onDusk: '#FFFFFF', duskChipInk: '#091C30',
  cat: {
    burger: ['#CDEFD8', '#2F7D57'], rickshaw: ['#FBDCA0', '#8A5A0B'], books: ['#F8C1B3', '#9A3B2A'], phone: ['#D3DCE4', '#3B5266'],
    popcorn: ['#FCD9C0', '#A04A2A'], cap: ['#E0D4F4', '#4E3A86'], dots: ['#E3E8E5', '#52677A'], letter: ['#E3E8E5', '#091C30'],
  } as Record<string, [string, string]>,
};
export type HisaabPalette = typeof light;
const dark: HisaabPalette = {
  glassFill: 'rgba(255,255,255,0.08)', glassLine: '#6E98A1', glassShine: 'rgba(255,255,255,0.35)',
  liquidTop: '#F6C66B', liquidBottom: '#D9932F', liquidLine: '#C98A2C', coin: '#F3DCA6', blush: '#C77E73', face: '#2B1F10',
  dusk: ['#14163A', '#2F2C60', '#7A5157'] as [string, string, string], star: '#FFF4D6', moon: '#FFD98A',
  gaugeTrack: '#2A3F48', gaugeStart: '#5DB383', gaugeMid: '#F2B248', gaugeEnd: '#E07657',
  bar: '#3A4F58', amberBar: '#F2B248', streak: '#FF9C55', streakSoft: '#4A2F1C',
  credit: '#8FE0B8', creditSoft: '#1F4636', creditRing: '#5CC79A', debit: '#FFB2AF', debitSoft: '#4A2A30', debitRing: '#F07F7A', settledRing: '#5B6C72',
  receipt: '#1B3140', paperLine: '#344B55',
  pot: { glass: 'rgba(255,255,255,0.07)', neck: '#1E2142', line: '#E9E9F7', shine: 0.22, shineColor: '#FFFFFF', liquid: '#FFB547', bubble: 'rgba(255,255,255,0.75)', blush: '#FF7A9A', sweat: '#7CC4FF', coin: '#FFC94D', coinEdge: '#C98500' },
  onDusk: '#FFFFFF', duskChipInk: '#091C30',
  cat: {
    burger: ['#2A5C43', '#BFF0D2'], rickshaw: ['#5A4520', '#FFDDA0'], books: ['#5C3329', '#FFC6B6'], phone: ['#2F4250', '#D3DCE4'],
    popcorn: ['#5A3A28', '#FFD3B5'], cap: ['#3D3361', '#E0D4F4'], dots: ['#2A3F48', '#B4C5CE'], letter: ['#2A3F48', '#F1F5EA'],
  },
};

export function useHisaabColors() {
  const { colors, isDark } = useStudyTheme();
  return { colors, isDark, h: isDark ? dark : light };
}
