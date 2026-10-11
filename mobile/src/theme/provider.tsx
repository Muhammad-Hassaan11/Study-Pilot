import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useFoundation } from '@/features/foundation/provider';
import { dark, light, type Palette } from './tokens';

const Context = createContext<{ colors: Palette; isDark: boolean }>({ colors: light, isDark: false });
export function StudyTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const { profile } = useFoundation();
  const choice = profile?.appearance ?? 'system';
  const isDark = choice === 'dark' || (choice === 'system' && system === 'dark');
  return <Context.Provider value={{ colors: isDark ? dark : light, isDark }}>{children}</Context.Provider>;
}
export const useStudyTheme = () => useContext(Context);
