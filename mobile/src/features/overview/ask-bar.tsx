// Ask Kaivo bar (spec 028 REQ-OV-030/031). The planner screen does not take a voice route param yet,
// so the mic opens the planner like the text does (the planner has its own mic).
import { View } from 'react-native';
import { router } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';

export function AskBar() {
  const { colors } = useStudyTheme();
  const open = () => router.push('/ai-planner');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingLeft: 6, paddingRight: 4, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.gold }}>
      <Touch label="Ask Kaivo: plan my evening" onPress={open} style={{ flex: 1, borderRadius: 999, paddingHorizontal: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="sparkle" size={14} color={colors.focus} filled />
          <Txt variant="muted" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>Ask Kaivo: plan my evening…</Txt>
        </View>
      </Touch>
      <Touch label="Ask Kaivo by voice" onPress={open} style={{ borderRadius: 22 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="mic" size={18} color={colors.onGold} />
        </View>
      </Touch>
    </View>
  );
}
