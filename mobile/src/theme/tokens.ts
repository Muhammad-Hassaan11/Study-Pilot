export const fonts = {
  display: 'PlusJakartaSans_700Bold',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
};

export const light = {
  background: '#FAFAF4', surface: '#FDFDF9', ink: '#091C30', secondary: '#52677A',
  border: '#D8E1E1', mint: '#DCF3E2', mintStrong: '#ADDDBE', accent: '#103747',
  onAccent: '#E1F8E7', muted: '#EFF2ED', success: '#08705A', danger: '#BB272E',
  dangerSurface: '#FCECE8', ornament: '#B9E2CA', focus: '#237760',
  warningMuted: '#FFE1A3', warningLabel: '#49320C',
  tileSelectedBg: '#1F3A2E', tileSelectedFg: '#FDFDF9',
  tileMutedBg: '#DCF3E2', tileMutedFg: '#1F3A2E',
  feelingGreatBg: '#C8E6CC', feelingGoodBg: '#DCF3E2', feelingOkayBg: '#FBE6A8',
  feelingLowBg: '#CFE1F2', feelingTiredBg: '#DED1EE',
  completedChipBg: '#1F3A2E', completedChipFg: '#E1F8E7',
  gold: '#FFC35C', goldSoft: '#FFF1D6', goldLine: '#F3D6A0', amber: '#E0A12E', onGold: '#091C30',
  scrim: '#06152188',
};
export type Palette = typeof light;
export const dark: Palette = {
  background: '#0E1D25', surface: '#152833', ink: '#F1F5EA', secondary: '#B4C5CE',
  border: '#344B55', mint: '#264D40', mintStrong: '#426D55', accent: '#B6EACB',
  onAccent: '#102E29', muted: '#20343D', success: '#A3E2C2', danger: '#FFB2AF',
  dangerSurface: '#422C33', ornament: '#365C4B', focus: '#B6EACB',
  warningMuted: '#4A3A1F', warningLabel: '#F3DCA6',
  tileSelectedBg: '#B6EACB', tileSelectedFg: '#102E29',
  tileMutedBg: '#264D40', tileMutedFg: '#B6EACB',
  feelingGreatBg: '#2E5A3D', feelingGoodBg: '#264D40', feelingOkayBg: '#5A4A1E',
  feelingLowBg: '#2A3F55', feelingTiredBg: '#3C2F55',
  completedChipBg: '#B6EACB', completedChipFg: '#102E29',
  gold: '#FFC35C', goldSoft: '#3B3018', goldLine: '#6B5426', amber: '#F0B44A', onGold: '#091C30',
  scrim: '#000000AA',
};
export const layout = { inset: 22, radius: 14, touch: 48, maxWidth: 540 };

// Accent presets recolor highlights only. Background, text, status and feeling colors stay put.
export type Accent = 'mint' | 'ocean' | 'lavender' | 'mango' | 'rose';
type AccentKeys = 'mint' | 'mintStrong' | 'accent' | 'onAccent' | 'ornament' | 'focus' | 'tileSelectedBg' | 'tileSelectedFg' | 'tileMutedBg' | 'tileMutedFg' | 'completedChipBg' | 'completedChipFg';
type AccentSet = Pick<Palette, AccentKeys>;
const tone = (soft: string, strong: string, deep: string, onDeep: string, ornament: string, focus: string, selected: string): AccentSet => ({
  mint: soft, mintStrong: strong, accent: deep, onAccent: onDeep, ornament, focus,
  tileSelectedBg: selected, tileSelectedFg: onDeep, tileMutedBg: soft, tileMutedFg: selected,
  completedChipBg: selected, completedChipFg: onDeep,
});
const night = (soft: string, strong: string, light: string, onLight: string, ornament: string): AccentSet => ({
  mint: soft, mintStrong: strong, accent: light, onAccent: onLight, ornament, focus: light,
  tileSelectedBg: light, tileSelectedFg: onLight, tileMutedBg: soft, tileMutedFg: light,
  completedChipBg: light, completedChipFg: onLight,
});
export const accents: { value: Accent; label: string; swatch: string; light?: AccentSet; dark?: AccentSet }[] = [
  { value: 'mint', label: 'Mint', swatch: '#4FA07A' },
  { value: 'ocean', label: 'Ocean', swatch: '#3A78C2',
    light: tone('#DCEBFA', '#A9CBEE', '#12305A', '#E3EFFC', '#B6D3F0', '#2A62A8', '#1C3557'),
    dark: night('#1F3B5A', '#35587F', '#B5D3F5', '#0E2340', '#2E4D6E') },
  { value: 'lavender', label: 'Lavender', swatch: '#7B61C9',
    light: tone('#E9E1F7', '#C9B8EB', '#2E1F5C', '#EEE8FB', '#D3C6EF', '#5B43A8', '#352866'),
    dark: night('#36295A', '#52417F', '#D2C4F5', '#1E1540', '#43356B') },
  { value: 'mango', label: 'Mango', swatch: '#E39A2D',
    light: tone('#FCEBD2', '#F3C98F', '#4A2A08', '#FDEFD9', '#F5D4A6', '#A35A00', '#4A2E10'),
    dark: night('#4A3519', '#6E5023', '#FFD39A', '#3A2206', '#5A4220') },
  { value: 'rose', label: 'Rose', swatch: '#D2557A',
    light: tone('#FBE1E8', '#EFB3C3', '#5A1A2E', '#FDE8EE', '#F2C3CF', '#A8325A', '#5A2235'),
    dark: night('#4D2633', '#73394C', '#F7BFCF', '#3D1220', '#5E3040') },
];
export function paletteFor(isDark: boolean, accent: Accent): Palette {
  const base = isDark ? dark : light;
  const set = accents.find(a => a.value === accent);
  const over = set && (isDark ? set.dark : set.light);
  return over ? { ...base, ...over } : base;
}
