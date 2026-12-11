// Overview entry card (spec mobile/025, W1): "Open wardrobe".
import { View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { useWardrobe } from './store';
import { Press, T, W } from './ui';

export function WardrobeEntry() {
  const w = useWardrobe();
  const n = w.store.items.length;
  return <Press label="Open wardrobe" testID="open-wardrobe" onPress={() => router.push('/wardrobe' as never)} style={{ backgroundColor: W.dark, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: W.teal, alignItems: 'center', justifyContent: 'center' }}><Icon name="sparkle" size={22} color="#FFFFFF" /></View>
    <View style={{ flex: 1 }}>
      <T weight="700" color="#FFFFFF" size={16}>Open wardrobe</T>
      <T size={12} color="#A8C7C0">{n ? `${n} items · outfit ideas from your own clothes` : 'Your AI stylist — add your clothes to start'}</T>
    </View>
    <Icon name="chevron" size={18} color="#FFFFFF" />
  </Press>;
}
