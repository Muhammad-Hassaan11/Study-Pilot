import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { SyncBadge } from '@/components/sync-badge';
import { useStudyTheme } from '@/theme/provider';
import { useOffline } from '@/lib/offline/connectivity';
import { getSyncState, subscribeSync } from '@/lib/offline/sync-runtime';

export function OverviewOfflineStatus({ footer = false }: { footer?: boolean }) {
  const offline = useOffline(), { colors } = useStudyTheme();
  const [sync, setSync] = useState(getSyncState), [dismissed, setDismissed] = useState(false);
  useEffect(() => subscribeSync(setSync), []);
  if (!offline && !sync.pending) return null;
  const automatic = Platform.OS !== 'web' && process.env.EXPO_PUBLIC_OFFLINE_SYNC_ENABLED !== 'false' && !['auth', 'review', 'protocol'].includes(sync.status);
  if (footer) return dismissed ? null : <View style={{ backgroundColor: colors.mint, borderRadius: 14, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <Icon name="check" color={colors.success}/><Txt style={{ flex: 1, fontSize: 13 }}>{Platform.OS === 'web' ? 'Reconnect to refresh your saved content.' : automatic ? "We'll sync automatically when you're back online and the app is open." : 'Your saved changes stay on this device. Review sync for next steps.'}</Txt>
    <Touch label="Dismiss sync message" onPress={() => setDismissed(true)}><Icon name="close" size={18}/></Touch>
  </View>;
  return <View style={{ gap: 8 }}>
    <View accessibilityLiveRegion="polite" style={{ padding: 16, borderRadius: 14, backgroundColor: colors.mint, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <Icon name="cloud-off" size={28}/><View style={{ flex: 1, minWidth: 100, gap: 3 }}><Txt variant="label">{offline ? "You're offline" : sync.status === 'syncing' ? 'Syncing your changes' : 'Changes saved locally'}</Txt><Txt style={{ fontSize: 13 }}>{Platform.OS === 'web' ? 'Saved content is available. Offline editing requires the mobile app.' : 'Your saved changes are kept on this device.'}</Txt></View>
      <Touch label="Sync status" onPress={() => router.push('/sync-status')} style={{paddingHorizontal:10,borderWidth:1,borderColor:colors.accent}}><Txt variant="label" style={{fontSize:13}}>Sync status</Txt></Touch>
    </View>
    <SyncBadge pending={sync.pending}/>
  </View>;
}
