import type { ReactNode } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';

export function TitleHeader({ title, subtitle, right, onBack }: { title: string; subtitle: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
      <Touch label="Back" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} style={{ width: 40, minHeight: 48, alignItems: 'flex-start', justifyContent: 'center' }}>
        <Icon name="back" size={22} />
      </Touch>
      <View style={{ flex: 1, minWidth: 0, paddingTop: 4 }}>
        <Txt variant="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 28, lineHeight: 34 }}>{title}</Txt>
        <Txt variant="muted" numberOfLines={1} style={{ fontSize: 14 }}>{subtitle}</Txt>
      </View>
      {right}
    </View>
  );
}
