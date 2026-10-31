import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFoundation } from '@/features/foundation/provider';
import { dark, light, type Palette } from './tokens';

export type TextSize = 'default' | 'large';
// A display preference for this device, applied on top of the system font size.
export const textScales: Record<TextSize, number> = { default: 0.875, large: 1 };
const textSizeKey = 'studypilot.device.textSize.v2';
type Theme = { colors: Palette; isDark: boolean; textSize: TextSize; textScale: number; setTextSize: (value: TextSize) => Promise<void> };
const Context = createContext<Theme>({ colors: light, isDark: false, textSize: 'default', textScale: textScales.default, setTextSize: async () => {} });
export function StudyTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { profile } = useFoundation();
  const choice = profile?.appearance ?? 'system';
  const isDark = choice === 'dark' || (choice === 'system' && system === 'dark');
  const [textSize, setSize] = useState<TextSize>('default');
  useEffect(() => { let alive = true; AsyncStorage.getItem(textSizeKey).then(value => { if (alive && value === 'large') setSize('large'); }).catch(() => {}); return () => { alive = false; }; }, []);
  const setTextSize = useCallback(async (value: TextSize) => { setSize(value); await AsyncStorage.setItem(textSizeKey, value); }, []);
  return <Context.Provider value={{ colors: isDark ? dark : light, isDark, textSize, textScale: textScales[textSize], setTextSize }}>{children}</Context.Provider>;
}
export const useStudyTheme = () => useContext(Context);
