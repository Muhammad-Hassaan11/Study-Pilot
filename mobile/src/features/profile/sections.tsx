// Profile sections (spec 027): This week, Achievements, My spaces, Kaivo AI can use.
// Only counts and names are shown: no money, journal text, workout details or other people's data (REQ-PRO-012).
import { useCallback, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { Card, Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { useFoundation } from '@/features/foundation/provider';
import { usePlanner } from '@/features/planner/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { activePlanner } from '@/features/planner/active-planner';
import { occurrences } from '@/features/planner/model';
import { localParts } from '@/features/planner/time';
import { useCourses } from '@/features/courses/provider';
import { useStudy } from '@/features/study/provider';
import { useWellness } from '@/features/wellness/provider';
import { useCareer } from '@/features/career/provider';
import { useClubs } from '@/features/clubs/provider';
import { openClub } from '@/features/clubs/components';
import { useRooms } from '@/features/rooms/provider';
import { fetchLocal, useAchievements } from '@/features/achievements/provider';
import { useAiUsage } from '@/features/ai/use-ai-usage';
import type { AiUsageKey } from '@/features/ai/usage-preferences';
import { ACTIVE_DAYS_GOAL, activeApplications, activeDays, countClasses, focusMinutes, formatFocus, weekRange } from './week-stats';

export function SectionTitle({ children }: { children: string }) {
  return <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19, marginTop: 22, marginBottom: 10 }}>{children}</Txt>;
}

function Bubble({ icon, size = 36 }: { icon: IconName; size?: number }) {
  const { colors } = useStudyTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={size * 0.55} /></View>;
}

function StatCard({ icon, value, label, a11y, href }: { icon: IconName; value: string | null; label: string; a11y: string; href: Href }) {
  const { colors } = useStudyTheme();
  return <Touch label={a11y} onPress={() => router.push(href)} style={{ flexGrow: 1, flexBasis: '46%', borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 12 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Bubble icon={icon} />
      <Txt style={{ flex: 1, fontSize: 15 }}>
        <Txt variant="label" style={{ fontSize: 17 }}>{value ?? '…'}</Txt> · {label}
      </Txt>
    </View>
  </Touch>;
}

export function WeekStats() {
  const { profile } = useFoundation(), planner = usePlanner(), { data: academic } = useCourses(), study = useStudy(), wellness = useWellness(), career = useCareer();
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC';
  const { from, to } = weekRange(localParts(now, zone).date);
  const classes = planner.ready ? countClasses(occurrences(activePlanner(planner.data, academic.courses), from, to, zone).map((o) => ({ ...o, date: localParts(o.startAt, zone).date })), from, to) : null;
  const focus = study.ready ? focusMinutes(study.data.credits, from, to) : null;
  const days = wellness.ready ? activeDays(wellness.sessions.map((s) => localParts(s.startedAt, zone).date), from, to) : null;
  // Career has no loading flag; its store reads from the device first, and an unused feature is 0.
  const apps = activeApplications(career.applications);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
    <StatCard icon="calendar" value={classes === null ? null : String(classes)} label={classes === 1 ? 'class' : 'classes'} a11y={`${classes ?? 'Loading'} classes this week. Open timetable`} href="/timetable" />
    <StatCard icon="clock" value={focus === null ? null : formatFocus(focus)} label="focus" a11y={`${focus === null ? 'Loading' : formatFocus(focus)} focus this week. Open focus`} href="/focus" />
    <StatCard icon="check" value={days === null ? null : `${days}/${ACTIVE_DAYS_GOAL}`} label="active days" a11y={`${days ?? 'Loading'} of ${ACTIVE_DAYS_GOAL} active days this week. Open wellness`} href="/wellness" />
    <StatCard icon="briefcase" value={String(apps)} label={apps === 1 ? 'application' : 'applications'} a11y={`${apps} active applications. Open career`} href="/career" />
  </View>;
}

export function Achievements() {
  const { ready, earned } = useAchievements();
  const open = () => router.push('/achievements' as never);
  return <View style={{ gap: 6 }}>
    {!ready ? <Txt variant="muted">…</Txt> : !earned.length ? <Txt variant="muted">Your achievements will appear here.</Txt> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 4 }}>
      {earned.map(({ badge }) => <Touch key={badge.id} label={`Achievement: ${badge.name}. See all achievements`} onPress={open} style={{ width: 84, alignItems: 'center', gap: 6 }}>
        <Bubble icon={badge.icon as IconName} size={56} />
        <Txt variant="small" numberOfLines={2} style={{ textAlign: 'center', fontSize: 12 }}>{badge.name}</Txt>
      </Touch>)}
    </ScrollView>}
    <Touch label="See all achievements" onPress={open} style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt variant="label" style={{ fontSize: 14 }}>See all achievements</Txt><Icon name="chevron" size={14} /></View>
    </Touch>
  </View>;
}

function SpaceRow({ icon, title, detail, badge, label, onPress, first }: { icon: IconName; title: string; detail?: string; badge?: string; label: string; onPress: () => void; first: boolean }) {
  const { colors } = useStudyTheme();
  return <Touch label={label} onPress={onPress} style={{ borderRadius: 0, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, paddingHorizontal: 14, paddingVertical: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon name={icon} size={22} />
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Txt style={{ fontSize: 15, flexShrink: 1 }}>{title}{detail ? <Txt variant="muted" style={{ fontSize: 14 }}> · {detail}</Txt> : null}</Txt>
        {!!badge && <View style={{ backgroundColor: colors.mint, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}><Txt variant="small" style={{ fontSize: 11, color: colors.ink, letterSpacing: 0.5 }}>{badge}</Txt></View>}
      </View>
      <Icon name="chevron" size={16} />
    </View>
  </Touch>;
}

/** Clubs, project rooms and CVs. Returns null (section hidden) when every group is empty. */
export function MySpaces() {
  const { account } = useFoundation(), clubs = useClubs(), rooms = useRooms(), owner = account?.id ?? '';
  const [cvs, setCvs] = useState<{ owner: string; count: number } | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!owner) return;
    // Shared with achievements: throttled, so CVs are not decrypted twice per focus.
    void fetchLocal(owner).then((v) => { if (active) setCvs({ owner, count: v.cvCount ?? 0 }); }).catch(() => {});
    return () => { active = false; };
  }, [owner]));
  const cvCount = cvs && cvs.owner === owner ? cvs.count : 0;
  const rows: { key: string; icon: IconName; title: string; detail?: string; badge?: string; label: string; onPress: () => void }[] = [
    ...clubs.clubs.map((c) => ({ key: 'c' + c.id, icon: 'people' as IconName, title: c.name, badge: c.role.toUpperCase(), label: `${c.name}, ${c.role}. Open club`, onPress: () => openClub(c.id) })),
    ...rooms.rooms.map((r) => ({ key: 'r' + r.id, icon: 'folder' as IconName, title: r.name, detail: `${r.members.length} ${r.members.length === 1 ? 'member' : 'members'}`, label: `${r.name}, ${r.members.length} members. Open project room`, onPress: () => router.push({ pathname: '/room', params: { id: r.id } }) })),
    ...(cvCount ? [{ key: 'cv', icon: 'document' as IconName, title: 'My CV', detail: `${cvCount} ${cvCount === 1 ? 'CV' : 'CVs'}`, label: `My CV, ${cvCount} CVs. Open CVs`, onPress: () => router.push('/cv-list') }] : []),
  ];
  if (!rows.length) return null;
  return <>
    <SectionTitle>My spaces</SectionTitle>
    <Card>{rows.map(({ key, ...row }, i) => <SpaceRow key={key} {...row} first={i === 0} />)}</Card>
  </>;
}

const aiRows: [AiUsageKey, IconName, string][] = [
  ['classes', 'cap', 'Classes & deadlines'],
  ['hisaab', 'chart', 'Hisaab summary'],
  ['wellness', 'smile', 'Wellness summary'],
  ['career', 'briefcase', 'Career & CV'],
  ['journal', 'book', 'Journal'],
];

export function AiUsageSection() {
  const { colors } = useStudyTheme(), usage = useAiUsage();
  return <View style={{ gap: 8 }}>
    <Card>{aiRows.map(([key, icon, label], i) => <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
      <Icon name={icon} size={20} />
      <Txt style={{ flex: 1, fontSize: 15 }}>{label}</Txt>
      <Switch accessibilityLabel={`Kaivo AI can use ${label}`} disabled={!usage.ready || !usage.value} value={usage.value?.[key] ?? false} onValueChange={(on) => void usage.set(key, on)} trackColor={{ true: colors.accent, false: colors.border }} />
    </View>)}</Card>
    <Txt variant="small">Kaivo AI will respect these choices in an upcoming update.</Txt>
  </View>;
}
