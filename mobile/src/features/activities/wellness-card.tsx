// Activities entry inside Wellness (owner decision 2026-11-26): this week's distance, with a bar a day.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useStudyTheme } from '@/theme/provider';
import { read, subscribe } from './storage';
import { week } from './model';
import { WeekBars } from './week-bars';
import { usePlannerClock } from '@/features/planner/clock';

export function ActivitiesCard() {
  const { account } = useFoundation();
  const { colors } = useStudyTheme(), now = usePlannerClock();
  const owner = account?.kind === 'google' ? account.id : '';
  const [days, setDays] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!owner) return;
    let alive = true;
    const apply = (saved: Parameters<typeof week>[0]) => { const w = week(saved, new Date(), 1); if (alive) { setDays(w.days); setCount(w.count); } };
    void read(owner).then(b => apply(b.saved)).catch(() => {});
    const off = subscribe((o, b) => { if (o === owner) apply(b.saved); });
    return () => { alive = false; off(); };
  }, [owner]);
  const total = days.reduce((a, b) => a + b, 0);
  return <Card style={{ padding: 0 }}>
    <Touch label="Open Activities" onPress={() => router.push('/activities' as never)} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 106, height: 60, borderRadius: 16, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><WeekBars days={days} today={new Date(now).getDay()} height={32} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="label" style={{ fontSize: 16 }}>Activities</Txt>
        <Txt variant="small">{owner ? `${(total / 1000).toFixed(1)} km this week · ${count} ${count === 1 ? 'activity' : 'activities'}` : 'Sign in with Google to record runs and walks'}</Txt>
        <Txt variant="small" style={{ color: colors.success }}>Runs, walks, rides and hikes</Txt>
      </View>
      <Icon name="chevron" size={16} color={colors.secondary} />
    </Touch>
  </Card>;
}
