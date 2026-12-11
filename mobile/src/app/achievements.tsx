// Achievements (spec 028 REQ-ACH-030/031): every badge with progress; unlocked first, then locked by progress.
import { View } from 'react-native';
import { router } from 'expo-router';
import { PageHeader, Screen, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { useAchievements } from '@/features/achievements/provider';
import type { BadgeProgress } from '@/features/achievements/model';
import { dateLabel, localParts } from '@/features/planner/time';

// Distance badges store metres; show km.
const km = (row: BadgeProgress) => row.badge.unit === 'm';
const figure = (row: BadgeProgress, n: number) => (km(row) ? `${Math.floor(n / 100) / 10}` : String(n));
const progressText = (row: BadgeProgress) => `${figure(row, row.current)}/${figure(row, row.target)}${km(row) ? ' km' : ''}`;

function Tile({ row, zone }: { row: BadgeProgress; zone: string }) {
  const { colors } = useStudyTheme();
  const on = row.unlockedAt !== null;
  const date = on ? dateLabel(localParts(row.unlockedAt!, zone).date, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const ratio = Math.min(1, row.current / row.target);
  const status = on ? `Unlocked · ${date}` : progressText(row);
  return <View accessible accessibilityLabel={`${row.badge.name}. ${row.badge.description} ${on ? `Unlocked ${date}.` : `Progress ${progressText(row)}.`}`} style={{ width: '48%', minHeight: 44, gap: 8, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: on ? colors.goldLine : colors.border, backgroundColor: on ? colors.goldSoft : colors.surface }}>
    <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.gold : colors.muted, opacity: on ? 1 : 0.35 }}>
      <Icon name={row.badge.icon as IconName} size={22} color={on ? colors.onGold : colors.secondary} />
    </View>
    <Txt style={{ fontFamily: fonts.display, fontSize: 16, color: on ? colors.ink : colors.secondary }}>{row.badge.name}</Txt>
    <Txt variant="small" style={{ color: colors.secondary }}>{row.badge.description}</Txt>
    <View style={{ height: 6, borderRadius: 3, backgroundColor: on ? colors.goldLine : colors.border, opacity: on ? 1 : 0.5 }}>
      <View style={{ width: `${Math.round(ratio * 100)}%`, height: 6, borderRadius: 3, backgroundColor: colors.focus }} />
    </View>
    <Txt variant="small" style={{ fontFamily: fonts.semibold }}>{status}</Txt>
  </View>;
}

export default function Achievements() {
  const { profile } = useFoundation();
  const { ready, all } = useAchievements();
  const zone = profile?.timezone || 'UTC';
  return <Screen>
    <PageHeader title="Achievements" back={() => router.back()} />
    {!ready ? <Txt variant="muted">Loading…</Txt> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
      {all.map((row) => <Tile key={row.badge.id} row={row} zone={zone} />)}
    </View>}
  </Screen>;
}
