export const fonts = {
  display: 'DMSerifDisplay_400Regular',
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
};
export type Palette = typeof light;
export const dark: Palette = {
  background: '#0E1D25', surface: '#152833', ink: '#F1F5EA', secondary: '#B4C5CE',
  border: '#344B55', mint: '#264D40', mintStrong: '#426D55', accent: '#B6EACB',
  onAccent: '#102E29', muted: '#20343D', success: '#A3E2C2', danger: '#FFB2AF',
  dangerSurface: '#422C33', ornament: '#365C4B', focus: '#B6EACB',
};
export const layout = { inset: 22, radius: 14, touch: 48, maxWidth: 540 };
