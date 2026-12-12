// Exam datesheet (owner, 2026-12-12): every exam once, each as a card like an exam slip.
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useCourses } from '@/features/courses/provider';
import { useFoundation } from '@/features/foundation/provider';
import { usePlanner } from '@/features/planner/provider';
import { PlannerGate, PlannerNotice } from '@/features/planner/components';
import { usePlannerClock } from '@/features/planner/clock';
import { deadlineDate, dueKind, type Deadline } from '@/features/planner/model';
import { dateLabel, localParts } from '@/features/planner/time';
import { daysUntil, examSchedule } from '@/features/exams/model';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const STUB = 88;

export default function Exams() { return <PlannerGate><Datesheet /></PlannerGate>; }

function Datesheet() {
  const { data } = usePlanner(), { data: academic } = useCourses(), { profile } = useFoundation(), { colors } = useStudyTheme(), [finished, setFinished] = useState(false);
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC', today = localParts(now, zone).date;
  const schedule = examSchedule(data, academic.courses, now, zone);
  const over = [...schedule.past, ...schedule.completed].sort((a, b) => (deadlineDate(b, zone) || '').localeCompare(deadlineDate(a, zone) || ''));
  const courseOf = (item: Deadline) => academic.courses.find(c => c.id === item.courseId);
  const open = (item: Deadline) => router.push({ pathname: '/deadline-editor', params: { id: item.id } });
  const add = () => router.push({ pathname: '/deadline-editor', params: { type: 'Exam' } });
  const scan = () => router.push('/exam-import' as never);
  const time = (item: Deadline) => dueKind(item) === 'datetime' ? new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(item.due) : 'Time not set';
  const left = (item: Deadline) => { const days = daysUntil(deadlineDate(item, zone), today); return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days`; };
  // The course is named only when the title does not already say it.
  const subject = (item: Deadline) => { const name = courseOf(item)?.name ?? ''; return name && !item.title.toLowerCase().includes(name.toLowerCase()) ? name : ''; };
  const round = { width: 46, height: 46, borderRadius: 23, alignItems: 'center' as const };

  const fact = (label: string, value: string, color: string, end = false) => <View style={{ flexShrink: 1, alignItems: end ? 'flex-end' : 'flex-start' }}><Txt style={{ fontSize: 11.5, color: colors.secondary }}>{label}</Txt><Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold, color }}>{value}</Txt></View>;
  const notch = { position: 'absolute' as const, left: STUB - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border };
  const slip = (item: Deadline, done = false) => {
    const date = deadlineDate(item, zone), color = courseOf(item)?.color, status = done ? (item.done ? 'Done' : 'Passed') : date ? left(item) : 'No date';
    const near = !done && !!date && daysUntil(date, today) <= 3;
    return <Card key={item.id} style={{ borderRadius: 20, opacity: done ? 0.65 : 1 }}><Touch label={`${item.title}, ${date ? dateLabel(date) : 'no date yet'}, ${time(item)}, ${item.location || 'place not set'}, ${status}. Edit exam`} onPress={() => open(item)} style={{ borderRadius: 18, borderWidth: 0 }}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: STUB, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: color ? color + '4D' : colors.mint }}>
          {date ? <><Txt style={{ fontSize: 12.5 }}>{dateLabel(date, { weekday: 'short' })}</Txt><Txt style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36 }}>{Number(date.slice(-2))}</Txt><Txt style={{ fontSize: 12.5 }}>{dateLabel(date, { month: 'short' })}</Txt></> : <Icon name="calendar" size={27} />}
        </View>
        <View style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 15, gap: 10, borderLeftWidth: 1.5, borderLeftColor: colors.border, borderStyle: 'dashed' }}>
          <View style={{ gap: 2 }}><Txt style={{ fontFamily: fonts.display, fontSize: 16, lineHeight: 21 }}>{item.title}</Txt>{!!subject(item) && <Txt variant="muted" style={{ fontSize: 13 }}>{subject(item)}</Txt>}</View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>{fact('Time', time(item), colors.ink)}{fact('Place', item.location || 'Not set', colors.ink)}{fact(done || !date ? 'Status' : daysUntil(date, today) > 1 ? 'In' : 'When', status, near ? colors.danger : colors.ink, true)}</View>
        </View>
        <View pointerEvents="none" style={[notch, { top: -10 }]} /><View pointerEvents="none" style={[notch, { bottom: -10 }]} />
      </View>
    </Touch></Card>;
  };

  return <Screen tab="Exams" decorated={false}><View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}><Txt variant="title" accessibilityRole="header" style={{ fontSize: 28 }}>Exams</Txt><Txt variant="muted" style={{ fontSize: 14 }}>{schedule.upcoming.length ? `${schedule.upcoming.length} left` : 'Your datesheet'}</Txt></View>
      <Touch label="Import from photo" onPress={scan} style={{ ...round, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}><Icon name="camera" size={21} /></Touch>
      <Touch label="Add exam" onPress={add} style={{ ...round, backgroundColor: colors.accent }}><Icon name="plus" size={22} color={colors.onAccent} /></Touch>
    </View>
    <PlannerNotice />
    {!schedule.upcoming.length && !schedule.unscheduled.length && <Card style={{ padding: 22, gap: 12 }}><Txt variant="section">{over.length ? 'No exams left' : 'No exams yet'}</Txt><Txt variant="muted">Add an exam, or take a photo of your datesheet.</Txt><Button title="Import datesheet from photo" onPress={scan} /></Card>}
    {schedule.upcoming.map(item => slip(item))}
    {schedule.unscheduled.length > 0 && <Txt variant="section" accessibilityRole="header" style={{ fontSize: 17, marginTop: 6 }}>No date yet</Txt>}
    {schedule.unscheduled.map(item => slip(item))}
    {over.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}><Txt variant="muted" style={{ fontSize: 14 }}>{over.length} {over.length === 1 ? 'exam' : 'exams'} finished · </Txt><Touch label={finished ? 'Hide finished exams' : 'Show finished exams'} onPress={() => setFinished(!finished)}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.success }}>{finished ? 'Hide' : 'Show'}</Txt></Touch></View>}
    {finished && over.map(item => slip(item, true))}
    <Txt variant="small">Times are in your study timezone: {zone.replaceAll('_', ' ')}.</Txt>
  </View></Screen>;
}
