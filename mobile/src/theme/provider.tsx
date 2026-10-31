import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFoundation } from '@/features/foundation/provider';
import { accents, light, paletteFor, type Accent, type Palette } from './tokens';

export type TextSize = 'default' | 'large';
// A display preference for this device, applied on top of the system font size.
export const textScales: Record<TextSize, number> = { default: 0.875, large: 1 };
const textSizeKey = 'studypilot.device.textSize.v2';
const accentKey = 'studypilot.device.accent.v1';
type Theme = { colors: Palette; isDark: boolean; textSize: TextSize; textScale: number; setTextSize: (value: TextSize) => Promise<void>; accent: Accent; setAccent: (value: Accent) => Promise<void> };
const Context = createContext<Theme>({ colors: light, isDark: false, textSize: 'default', textScale: textScales.default, setTextSize: async () => {}, accent: 'mint', setAccent: async () => {} });
export function StudyTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { profile } = useFoundation();
  const choice = profile?.appearance ?? 'system';
  const isDark = choice === 'dark' || (choice === 'system' && system === 'dark');
  const [textSize, setSize] = useState<TextSize>('default');
  const [accent, setAccentState] = useState<Accent>('mint');
  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet([textSizeKey, accentKey]).then(([[, size], [, saved]]) => {
      if (!alive) return;
      if (size === 'large') setSize('large');
      if (accents.some(a => a.value === saved)) setAccentState(saved as Accent);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const setTextSize = useCallback(async (value: TextSize) => { setSize(value); await AsyncStorage.setItem(textSizeKey, value); }, []);
  const setAccent = useCallback(async (value: Accent) => { setAccentState(value); await AsyncStorage.setItem(accentKey, value); }, []);
  const colors = useMemo(() => paletteFor(isDark, accent), [isDark, accent]);
  return <Context.Provider value={{ colors, isDark, textSize, textScale: textScales[textSize], setTextSize, accent, setAccent }}>{children}</Context.Provider>;
}
export const useStudyTheme = () => useContext(Context);
