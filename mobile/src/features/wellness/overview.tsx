import { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Card, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { useWellness } from './provider';
import { WeekRing } from './components/week-ring';
import { RecentMomentsList } from './components/recent-moments-list';
import { FeelingPill } from './components/feeling-pill';
import { FEELINGS } from './model';

export function WellnessOverviewScreen() {
  const { colors } = useStudyTheme();
  const { sessions, ready, todayMood, setTodayMood } = useWellness();

  const activeDays = useMemo(() => weekActiveDays(sessions.map((s) => s.startedAt)), [sessions]);
  const streak = useMemo(() => activeDaysStreak(sessions.map((s) => s.startedAt)), [sessions]);

  return (
    <Screen tab="More">
      <Brand back />
      <View style={{ gap: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="title" style={{ lineHeight: 40 }}>Wellness, your way</Txt>
            <Txt variant="muted" style={{ fontSize: 16 }}>
              Small moments count.
            </Txt>
          </View>
          <Card style={{ paddingVertical: 10, paddingHorizontal: 14, marginTop: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Txt style={{ fontSize: 18 }}>🔥</Txt>
              <View style={{ gap: 1 }}>
                <Txt variant="section" style={{ fontSize: 15, lineHeight: 18 }}>
                  {streak}-day
                </Txt>
                <Txt variant="small">wellness streak</Txt>
              </View>
            </View>
          </Card>
        </View>

        <WeekRing activeDays={activeDays} goal={3} />

        <Touch
          label="Log workout"
          onPress={() => router.push({ pathname: '/wellness-log' as never })}
          style={{
            backgroundColor: colors.accent,
            borderRadius: 16,
            paddingVertical: 20,
            paddingHorizontal: 18,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: colors.focus,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="plus" size={24} color={colors.onAccent} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Txt variant="section" style={{ color: colors.onAccent, fontSize: 22 }}>
              Log workout
            </Txt>
            <Txt style={{ color: colors.onAccent, fontSize: 14 }}>
              Choose exercises in a few taps
            </Txt>
          </View>
          <Icon name="chevron" size={20} color={colors.onAccent} />
        </Touch>

        <Card style={{ padding: 18, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt variant="section" style={{ flex: 1, fontSize: 20 }}>
              How are you feeling?
            </Txt>
            <Touch
              label="Add a note"
              onPress={() => router.push({ pathname: '/journal' as never })}
              style={{
                flexDirection: 'row',
                gap: 6,
                alignItems: 'center',
                paddingVertical: 6,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: colors.muted,
              }}
            >
              <Icon name="edit" size={12} color={colors.ink} />
              <Txt variant="small">Add a note</Txt>
            </Touch>
          </View>
          <View style={{ flexDirection: 'row', gap: 4, justifyContent: 'space-between' }}>
            {FEELINGS.map((f) => (
              <FeelingPill
                key={f}
                feeling={f}
                selected={todayMood?.feeling === f}
                onPress={() => void setTodayMood(f, todayMood?.note ?? '').catch(() => {})}
              />
            ))}
          </View>
        </Card>

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt variant="section" style={{ flex: 1, fontSize: 24 }}>
              Recent moments
            </Txt>
            {sessions.length > 5 && (
              <Txt variant="small" style={{ color: colors.success }}>
                See all
              </Txt>
            )}
          </View>
          {!ready && <Txt variant="muted">Opening your workouts…</Txt>}
          {ready && <RecentMomentsList sessions={sessions.slice(0, 5)} />}
        </View>

        <Button
          title="Reflect in Daily Journal"
          secondary
          onPress={() => router.push({ pathname: '/journal' as never })}
        />
      </View>
    </Screen>
  );
}

function startOfWeekMonday(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d.getTime();
}

function weekActiveDays(timestamps: number[]): boolean[] {
  const start = startOfWeekMonday(Date.now());
  const days = Array.from({ length: 7 }, () => false);
  for (const ts of timestamps) {
    const diff = Math.floor((ts - start) / 86400000);
    if (diff >= 0 && diff < 7) days[diff] = true;
  }
  return days;
}

function activeDaysStreak(timestamps: number[]): number {
  if (!timestamps.length) return 0;
  const dayKeys = new Set(
    timestamps.map((ts) => {
      const d = new Date(ts);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }),
  );
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  while (dayKeys.has(cursor.getTime())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
