import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Card, ListScreen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useCourses } from '@/features/courses/provider';
import { useFoundation } from '@/features/foundation/provider';
import { usePlanner } from '@/features/planner/provider';
import { PlannerGate, PlannerNotice } from '@/features/planner/components';
import { usePlannerClock } from '@/features/planner/clock';
import { deadlineDate, dueKind, type Deadline } from '@/features/planner/model';
import { addDays, dateLabel, localParts } from '@/features/planner/time';
import { examCountdown, examSchedule } from '@/features/exams/model';
import { useStudyTheme } from '@/theme/provider';

type Entry = { key: string; title?: string; exam?: Deadline };
export default function Exams() { return <PlannerGate><Datesheet /></PlannerGate>; }

function Datesheet() {
  const { data } = usePlanner(), { data: academic } = useCourses(), { profile } = useFoundation();
  const { colors } = useStudyTheme();
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC', today = localParts(now, zone).date;
  const [browsed, setBrowsed] = useState<string | null>(null), [picked, setPicked] = useState<string | null>(null);
  const start = browsed ?? today, selected = picked ?? today;
  const schedule = examSchedule(data, academic.courses, now, zone), next = schedule.upcoming[0];
  const days = Array.from({ length: 5 }, (_, index) => addDays(start, index));
  const dated = [...schedule.upcoming, ...schedule.past];
  const selectedExams = dated.filter(item => deadlineDate(item, zone) === selected);
  const open = (item: Deadline) => router.push({ pathname: '/deadline-editor', params: { id: item.id } });
  const time = (item: Deadline) => dueKind(item) === 'datetime'
    ? new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(item.due)
    : 'Time not set';
  const move = (offset: number) => { const date = addDays(start, offset); setBrowsed(date); setPicked(date); };
  const groups = [
    { title: `Exams on ${dateLabel(selected, { day: 'numeric', month: 'short' })}`, items: selectedExams },
    { title: 'Upcoming exams', items: schedule.upcoming },
    { title: 'Past exams', items: schedule.past },
    { title: 'Unscheduled exams', items: schedule.unscheduled },
    { title: 'Completed exams', items: schedule.completed },
  ];
  const rows: Entry[] = groups.filter(group => group.items.length).flatMap(group => [
    { key: group.title, title: group.title }, ...group.items.map(exam => ({ key: `${group.title}:${exam.id}`, exam })),
  ]);
  const header = <><Brand /><View style={{ gap: 16 }}>
    <Txt variant="title" accessibilityRole="header" style={{ fontSize: 32 }}>Exam datesheet</Txt>
    <Txt variant="muted">All active courses · {dateLabel(start, { month: 'long', year: 'numeric' })}</Txt>
    <PlannerNotice />
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <Touch label="Previous five days" onPress={() => move(-5)}><Icon name="back" /></Touch>
      <Touch label="Today" onPress={() => { setBrowsed(null); setPicked(null); }}><Txt variant="label">Today</Txt></Touch>
      <Touch label="Next five days" onPress={() => move(5)}><Icon name="chevron" /></Touch>
    </View>
    <View style={{ flexDirection: 'row', gap: 6 }}>{days.map(date => {
      const count = dated.filter(item => deadlineDate(item, zone) === date).length, active = date === selected;
      return <Touch key={date} label={`${dateLabel(date)}, ${count} exams`} selected={active} onPress={() => setPicked(date)} style={{ flex: 1, alignItems: 'center', paddingVertical: 9, backgroundColor: active ? colors.accent : colors.surface }}>
        <Txt variant="label" style={{ color: active ? colors.onAccent : colors.ink }}>{Number(date.slice(-2))}</Txt>
        <Txt variant="small" style={{ color: active ? colors.onAccent : colors.secondary }}>{dateLabel(date, { weekday: 'short' })}</Txt>
        <Txt variant="small" style={{ color: active ? colors.onAccent : colors.secondary }}>{count ? `${count} •` : '—'}</Txt>
      </Touch>;
    })}</View>
    {next ? <Card style={{ borderLeftWidth: 5, borderLeftColor: colors.accent }}><Touch label={`Next exam: ${next.title}. Edit exam`} onPress={() => open(next)} style={{ padding: 16, gap: 7 }}>
      <Txt variant="small" style={{ color: colors.accent }}>NEXT EXAM · {examCountdown(deadlineDate(next, zone), today).toUpperCase()}</Txt>
      <Txt variant="section">{next.title}</Txt>
      <Txt>{dateLabel(deadlineDate(next, zone), { weekday: 'short', day: 'numeric', month: 'short' })} · {time(next)}</Txt>
      <Txt variant="muted">{next.location || 'Location not set'}{academic.courses.find(course => course.id === next.courseId)?.code ? ` · ${academic.courses.find(course => course.id === next.courseId)!.code}` : ''}</Txt>
    </Touch></Card> : <Card style={{ padding: 18, gap: 6 }}><Txt variant="section">No upcoming exams</Txt><Txt variant="muted">Add an exam to plan what comes next.</Txt></Card>}
    {!selectedExams.length && <Txt variant="muted">No exams on {dateLabel(selected, { day: 'numeric', month: 'short' })}.</Txt>}
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1 }}><Button title="Import from photo" secondary icon={<Icon name="upload" size={17} />} onPress={() => router.push('/exam-import' as never)} /></View>
      <View style={{ flex: 1 }}><Button title="Add exam" secondary onPress={() => router.push({ pathname: '/deadline-editor', params: { type: 'Exam' } })} /></View>
    </View>
  </View></>;
  return <ListScreen tab="Exams" data={rows} keyExtractor={entry => entry.key} header={header} footer={<Txt variant="small">Times shown in {zone}. Open an exam to edit its details.</Txt>} renderItem={entry => {
    if (!entry.exam) return <Txt variant="section" accessibilityRole="header">{entry.title}</Txt>;
    const exam = entry.exam, date = deadlineDate(exam, zone);
    return <Card><Touch label={`${exam.title}, ${date || 'Unscheduled'}, ${time(exam)}. Edit exam`} onPress={() => open(exam)} style={{ padding: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ backgroundColor: colors.mint, borderRadius: 10, padding: 9, minWidth: 52, alignItems: 'center' }}><Txt variant="label">{date ? Number(date.slice(-2)) : '—'}</Txt><Txt variant="small">{date ? dateLabel(date, { month: 'short' }).toUpperCase() : 'TBD'}</Txt></View>
      <View style={{ flex: 1, gap: 3 }}><Txt variant="label">{exam.title}</Txt><Txt variant="small">{time(exam)} · {exam.location || 'Location not set'}</Txt></View><Icon name="chevron" size={18} />
    </View></Touch></Card>;
  }} />;
}
