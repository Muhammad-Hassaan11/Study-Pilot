import { View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from './icon';
import { Touch, Txt } from './ui';

export function SyncBadge({ pending, detail }: { pending: number; detail?: string }) {
  if (pending <= 0) return null;
  const label = `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to sync`;
  return <Touch label={`${label}. ${detail ? detail + '. ' : ''}Review sync`} onPress={() => router.push('/sync-status')} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
    <View style={{ backgroundColor: '#FFE1A3', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, flexDirection: 'row', gap: 7, alignItems: 'center' }}>
      <Icon name="clock" size={16} color="#49320C"/>
      <Txt accessibilityLiveRegion="polite" style={{ color: '#49320C', fontSize: 13 }}>{label}{detail ? ` · ${detail}` : ''}</Txt>
    </View>
  </Touch>;
}
