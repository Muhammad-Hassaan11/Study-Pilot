import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Card, Screen, Touch, Txt } from '@/components/ui';
import { Icon, Orbit } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { Ring } from '@/features/study/overview';
import { useWellness } from './provider';
import { entriesFor } from './catalog';
import { FEELINGS, sessionGroups, sessionTitle, type WorkoutSession } from './model';
import { Emoji, FEELING_LABEL, sessionEmoji } from './emoji';
import { GroupIcon, Mci } from './icons';
import { TitleHeader } from '@/components/title-header';
import { CalorieCard, WorkoutReminderCard } from './plan-cards';
import { ActivitiesCard } from '@/features/activities/wellness-card';

const WEEK_GOAL = 3;
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WellnessOverviewScreen() {
  const { colors } = useStudyTheme();
  const { profile, account } = useFoundation();
  const { sessions, ready, todayMood, setTodayMood, startDraft, setDraftExercises } = useWellness();
  const now = usePlannerClock();
  const [all, setAll] = useState(false);
  const stamps = useMemo(() => sessions.map((s) => s.startedAt), [sessions]);
  const week = useMemo(() => weekActiveDays(stamps, now), [stamps, now]);
  const streak = useMemo(() => activeDaysStreak(stamps, now), [stamps, now]);
  const active = week.filter(Boolean).length;
  const todayIndex = (new Date(now).getDay() + 6) % 7;
  const last = sessions[0];

  function repeat(session: WorkoutSession) {
    startDraft();
    setDraftExercises(entriesFor(session.exercises));
    router.push({ pathname: '/wellness-log' as never });
  }

  return (
    <Screen tab="Wellness">
      <View style={{ gap: 16 }}>
        <TitleHeader
          title="Wellness"
          subtitle="Small moments count."
          right={<Touch label="Open profile" onPress={() => router.push('/profile')} style={{ minHeight: 48 }}><Avatar name={profile?.name ?? ''} size={40} userId={account?.id} /></Touch>}
        />

        <Card style={{ backgroundColor: colors.accent, borderWidth: 0, paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Orbit />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Txt numberOfLines={1} style={{ color: colors.onAccent, fontSize: 13 }}>Weekly goal</Txt>
            <Txt variant="section" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: colors.onAccent, fontSize: 22 }}>
              <Txt variant="section" style={{ color: colors.mintStrong, fontSize: 22 }}>{Math.min(active, WEEK_GOAL)} of {WEEK_GOAL}</Txt> active days
            </Txt>
          </View>
          <Ring value={active / WEEK_GOAL} size={62} stroke={6} color={colors.mintStrong} track={colors.onAccent + '33'} label={`${active} of ${WEEK_GOAL} active days this week`}>
            <Txt style={{ color: colors.onAccent, fontSize: 15, fontFamily: fonts.bold }}>{Math.min(active, WEEK_GOAL)}/{WEEK_GOAL}</Txt>
          </Ring>
        </Card>

        <View style={{ gap: 8 }}>
          <Txt variant="section" numberOfLines={1} style={{ fontSize: 18 }}>This week</Txt>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {DAY_NAMES.map((day, i) => {
              const today = i === todayIndex, done = week[i];
              return (
                <View
                  key={day}
                  accessible
                  accessibilityLabel={`${day}${today ? ', today' : ''}, ${done ? 'active' : 'no workout'}`}
                  style={{ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 10, borderRadius: 12, borderWidth: today ? 1.5 : 1, borderColor: today ? colors.gold : done ? colors.mint : colors.border, backgroundColor: today ? colors.goldSoft : done ? colors.mint : colors.surface }}
                >
                  <Txt numberOfLines={1} style={{ fontSize: 11 }}>{day}</Txt>
                  {done
                    ? <Mci name={today ? 'dumbbell' : 'arm-flex'} size={20} color={colors.tileMutedFg} />
                    : <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: colors.secondary }} />}
                </View>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 2, backgroundColor: colors.mint, borderRadius: 14, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }} accessible accessibilityLabel={`${streak} day streak`}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Emoji name="flame" size={22} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt numberOfLines={1} style={{ fontSize: 24, fontFamily: fonts.display, lineHeight: 28 }}>{streak}</Txt>
              <Txt variant="small" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>day streak</Txt>
            </View>
          </View>
          <Touch label="Log workout" onPress={() => router.push({ pathname: '/wellness-log' as never })} style={{ flex: 3, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={20} color={colors.onAccent} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt variant="label" numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.display }}>Log workout</Txt>
              <Txt variant="small" numberOfLines={2} style={{ fontSize: 11 }}>Pick exercises in a few taps</Txt>
            </View>
            <Icon name="chevron" size={15} color={colors.secondary} />
          </Touch>
        </View>

        {/* Activities lives inside Wellness (owner decision 2026-11-26), above the workout reminder (2026-12-12). */}
        <ActivitiesCard />
        <WorkoutReminderCard owner={account?.id ?? ''} />

        <Card style={{ padding: 14, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Txt variant="section" numberOfLines={1} style={{ flex: 1, fontSize: 17 }}>How are you feeling?</Txt>
            <Touch label="Add a note" onPress={() => router.push({ pathname: '/journal-entry' as never, params: { mood: todayMood?.feeling ?? '', tags: 'wellness' } })} style={{ paddingHorizontal: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Txt style={{ fontSize: 13, color: colors.success, fontFamily: fonts.semibold }}>Add a note</Txt><Icon name="arrow" size={13} color={colors.success} /></View>
            </Touch>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {FEELINGS.map((f) => {
              const on = todayMood?.feeling === f;
              return (
                <Touch key={f} label={`${FEELING_LABEL[f]}${on ? ', selected' : ''}`} selected={on} onPress={() => void setTodayMood(f, todayMood?.note ?? '').catch(() => {})} style={{ flex: 1, alignItems: 'center', gap: 6, borderWidth: 0, backgroundColor: 'transparent' }}>
                  <View style={{ width: on ? 56 : 50, height: on ? 56 : 50, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.mint : colors.surface, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.border }}>
                    <Emoji name={f} size={on ? 32 : 28} />
                  </View>
                  <Txt numberOfLines={1} style={{ fontSize: 12, fontFamily: on ? fonts.bold : fonts.regular, color: on ? colors.ink : colors.secondary }}>{FEELING_LABEL[f]}</Txt>
                </Touch>
              );
            })}
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1, padding: 12, gap: 10 }}>
            {last ? <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><GroupIcon group={sessionGroups(last)[0] ?? 'chest'} size={20} color={colors.tileMutedFg} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>Last workout</Txt>
                  <Txt variant="label" numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.display }}>{sessionTitle(last)}</Txt>
                  <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{relative(last.startedAt, now)} · {last.exercises.length} exercises</Txt>
                </View>
              </View>
              <Touch label={`Repeat ${sessionTitle(last)}`} onPress={() => repeat(last)} style={{ alignSelf: 'flex-start', borderWidth: 1.5, borderColor: colors.accent, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="refresh" size={14} color={colors.accent} />
                <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.accent }}>Repeat</Txt>
              </Touch>
            </> : <>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Mci name="dumbbell" size={20} color={colors.tileMutedFg} /></View>
              <Txt variant="label" numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.display }}>No workouts yet</Txt>
              <Txt variant="small" numberOfLines={2} style={{ fontSize: 11 }}>Your last workout shows here.</Txt>
            </>}
          </Card>
          <Touch label="Reflect in Daily Journal" onPress={() => router.push({ pathname: '/journal' as never })} style={{ flex: 1, padding: 12, gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Mci name="leaf" size={20} color={colors.tileMutedFg} /></View>
            <Txt variant="label" numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.display }}>Daily Journal</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>Write how today went</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.success }}>Reflect</Txt><Icon name="arrow" size={13} color={colors.success} /></View>
          </Touch>
        </View>

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Txt variant="section" numberOfLines={1} style={{ flex: 1, fontSize: 18 }}>Recent moments</Txt>
            {sessions.length > 3 && (
              <Touch label={all ? 'Show fewer' : 'See all workouts'} onPress={() => setAll(!all)} style={{ paddingHorizontal: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Txt style={{ fontSize: 13, color: colors.success }}>{all ? 'Show fewer' : 'See all'}</Txt><Icon name="chevron" size={13} color={colors.success} /></View>
              </Touch>
            )}
          </View>
          {!ready ? <Txt variant="muted">Opening your workouts…</Txt>
            : !sessions.length ? <Card style={{ padding: 14 }}><Txt variant="muted" style={{ fontSize: 13 }}>Your workouts will appear here after you log one.</Txt></Card>
            : <Card style={{ padding: 0 }}>
              {(all ? sessions : sessions.slice(0, 3)).map((session, index) => {
                const face = sessionEmoji(session);
                return (
                  <Touch key={session.id} label={`Open ${sessionTitle(session)}, ${relative(session.startedAt, now)}`} onPress={() => router.push({ pathname: '/wellness-session/[sessionId]' as never, params: { sessionId: session.id } })} style={{ borderRadius: 0, borderTopWidth: index ? 1 : 0, borderTopColor: colors.border, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><GroupIcon group={sessionGroups(session)[0] ?? 'chest'} size={20} color={colors.tileMutedFg} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Txt variant="label" numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.display }}>{sessionTitle(session)}</Txt>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Txt variant="small" numberOfLines={1} style={{ fontSize: 11, flexShrink: 1 }}>{relative(session.startedAt, now)} · {session.exercises.length} exercises{face ? ' ·' : ''}</Txt>
                        {face && <Emoji name={face} size={14} />}
                      </View>
                    </View>
                    <Icon name="chevron" size={15} color={colors.secondary} />
                  </Touch>
                );
              })}
            </Card>}
        </View>

        <CalorieCard owner={account?.id ?? ''} />
      </View>
    </Screen>
  );
}

export function relative(timestamp: number, now: number): string {
  const day = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const diff = Math.round((day(now) - day(timestamp)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return new Date(timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function startOfWeekMonday(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

function weekActiveDays(timestamps: number[], now: number): boolean[] {
  const start = startOfWeekMonday(now);
  const days = Array.from({ length: 7 }, () => false);
  for (const ts of timestamps) {
    const diff = Math.floor((ts - start) / 86400000);
    if (diff >= 0 && diff < 7) days[diff] = true;
  }
  return days;
}

function activeDaysStreak(timestamps: number[], now: number): number {
  const dayKeys = new Set(timestamps.map((ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }));
  let streak = 0;
  const cursor = new Date(now);
  cursor.setHours(0, 0, 0, 0);
  while (dayKeys.has(cursor.getTime())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
