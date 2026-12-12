// Timetable (owner, 2026-12-12): Day is one clean card a class, Week is a table like the one a university prints.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { activePlanner } from '@/features/planner/active-planner';
import { Button, Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { validDate } from '@/features/courses/model';
import { usePlanner } from '@/features/planner/provider';
import { DeadlineRow, PlannerGate, PlannerNotice } from '@/features/planner/components';
import { usePlannerClock } from '@/features/planner/clock';
import { occurrences, type Occurrence } from '@/features/planner/model';
import { addDays, dateLabel, localParts, monday } from '@/features/planner/time';
import { shortName, spanText, subjectIcon, weekTable } from '@/features/planner/week-table';
import { useScreenReady } from '@/lib/perf';

type Course = ReturnType<typeof useCourses>['data']['courses'][number];
type Courses = ReadonlyMap<string, Course>;
const HOUR = 62, TIMES = 44;

export default function Timetable() {
  const planner = usePlanner(), courses = useCourses();
  useScreenReady('timetable', planner.ready && courses.ready);
  return <PlannerGate><Calendar /></PlannerGate>;
}

function Calendar() {
  const { data } = usePlanner(), { data: academic } = useCourses(), { profile, visit } = useFoundation(), { colors } = useStudyTheme();
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC', today = localParts(now, zone).date;
  const params = useLocalSearchParams<{ date?: string; course?: string }>();
  const selected = params.date && validDate(params.date) ? params.date : today, courseFilter = params.course;
  const select = (date: string) => router.setParams({ date });
  const [mode, setMode] = useState<'Day' | 'Week'>('Day'), [includeArchived, setIncludeArchived] = useState(false);
  useEffect(() => { visit('timetable'); }, [visit]);
  const week = monday(selected);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const source = useMemo(() => includeArchived || courseFilter ? data : activePlanner(data, academic.courses), [includeArchived, courseFilter, data, academic.courses]);
  // Expanded once per week/timezone/data change, not on every minute tick. `week` follows `selected`,
  // which follows `today`, so crossing midnight or changing week or timezone still recomputes.
  const byDate = useMemo(() => {
    const grouped = new Map<string, Occurrence[]>();
    for (const o of occurrences(source, week, addDays(week, 6), zone)) {
      if (courseFilter && o.courseId !== courseFilter) continue;
      const date = o.issue ? o.date : localParts(o.startAt, zone).date;
      grouped.set(date, [...(grouped.get(date) ?? []), o]);
    }
    return grouped;
  }, [source, courseFilter, week, zone]);
  const coming = useMemo(() => occurrences(source, today, addDays(today, 7), zone).filter(o => !o.cancelled && !o.issue && (!courseFilter || o.courseId === courseFilter)).sort((a, b) => a.startAt - b.startAt), [source, courseFilter, today, zone]);
  const next = coming.find(o => o.startAt > now);
  const courseById: Courses = useMemo(() => new Map(academic.courses.map(c => [c.id, c])), [academic.courses]);
  const nameOf = (o: Occurrence) => courseById.get(o.courseId)?.name || 'Course unavailable';
  const onDate = (date: string) => byDate.get(date) ?? [];
  const counted = (date: string) => onDate(date).filter(o => !o.cancelled && !o.issue);
  const open = (o: Occurrence) => router.push({ pathname: '/class-editor', params: { id: o.seriesId, date: o.date } });
  const add = () => router.push({ pathname: '/class-editor', params: { date: selected, course: params.course || '' } });

  const list = onDate(selected), total = counted(selected).length, left = counted(selected).filter(o => o.endAt > now).length;
  const summary = !total ? 'No classes' : selected === today ? (left ? `${left} left today` : 'All done today') : `${total} ${total === 1 ? 'class' : 'classes'}`;
  const range = `${dateLabel(week, { day: 'numeric', month: 'short' })} – ${dateLabel(days[6], { day: 'numeric', month: 'short' })}`;
  const exams = data.deadlines.filter(d => d.type === 'Exam' && !d.done && d.date === selected && (!d.courseId || academic.courses.some(c => c.id === d.courseId && !c.archived)));
  const whenNext = (o: Occurrence) => {
    const at = localParts(o.startAt, zone);
    return at.date === today ? `in ${spanText(o.startAt - now)}` : `${at.date === addDays(today, 1) ? 'tomorrow' : dateLabel(at.date, { weekday: 'long' })} at ${at.time}`;
  };
  const round = { width: 46, height: 46, borderRadius: 23, alignItems: 'center' as const };

  return <Screen tab="Timetable" scrollPerf="timetable" decorated={false}>
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Touch label="Import from photo" onPress={() => router.push('/timetable-import')} style={{ ...round, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}><Icon name="camera" size={21} /></Touch>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt variant="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 29 }}>{mode === 'Day' ? dateLabel(selected, { weekday: 'long' }) : week === monday(today) ? 'This week' : 'Week'}</Txt>
          <Txt variant="muted" style={{ fontSize: 14, textAlign: 'center' }}>{mode === 'Day' ? `${dateLabel(selected, { day: 'numeric', month: 'long' })} · ${summary}` : range}</Txt>
        </View>
        <Touch label="Add class" onPress={add} style={{ ...round, backgroundColor: colors.accent }}><Icon name="plus" size={22} color={colors.onAccent} /></Touch>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: colors.muted, borderRadius: 16, padding: 3 }}>
        {(['Day', 'Week'] as const).map(m => <Touch key={m} label={m} selected={mode === m} onPress={() => setMode(m)} style={{ flex: 1, alignItems: 'center', borderRadius: 13, backgroundColor: mode === m ? colors.surface : 'transparent' }}><Txt style={{ fontSize: 14.5, fontFamily: fonts.semibold, color: mode === m ? colors.ink : colors.secondary }}>{m}</Txt></Touch>)}
      </View>
      <PlannerNotice />
      {!!courseFilter && <Button title="Show all courses" secondary onPress={() => router.setParams({ course: '' })} />}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Touch label="Previous week" onPress={() => select(addDays(selected, -7))} style={{ alignItems: 'center' }}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={18} color={colors.secondary} /></View></Touch>
        {selected === today || (mode === 'Week' && week === monday(today))
          ? <Txt variant="small">{dateLabel(selected, { month: 'long', year: 'numeric' })}</Txt>
          : <Touch label="Go to today" onPress={() => select(today)} style={{ paddingHorizontal: 12 }}><Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold, color: colors.success }}>Go to today</Txt></Touch>}
        <Touch label="Next week" onPress={() => select(addDays(selected, 7))} style={{ alignItems: 'center' }}><Icon name="chevron" size={18} color={colors.secondary} /></Touch>
      </View>

      {mode === 'Day' ? <>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -8 }}>
          {days.map(date => {
            const on = date === selected, has = counted(date).length;
            return <Touch key={date} label={`${dateLabel(date)}, ${has} ${has === 1 ? 'class' : 'classes'}`} selected={on} onPress={() => select(date)} style={{ alignItems: 'center', gap: 4, minWidth: 44 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.accent : colors.muted, borderWidth: date === today && !on ? 1.5 : 0, borderColor: colors.focus }}><Txt style={{ fontSize: 15, fontFamily: fonts.semibold, color: on ? colors.onAccent : colors.ink }}>{Number(date.slice(8))}</Txt></View>
              <Txt style={{ fontSize: 11.5, color: on ? colors.ink : colors.secondary, fontFamily: on ? fonts.bold : fonts.regular }}>{dateLabel(date, { weekday: 'short' })}</Txt>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: has ? colors.success : 'transparent' }} />
            </Touch>;
          })}
        </View>
        {exams.map(d => <DeadlineRow key={d.id} item={d} now={now} zone={zone} />)}
        {list.map(o => <ClassCard key={o.id} o={o} course={courseById.get(o.courseId)} now={now} zone={zone} open={() => open(o)} />)}
        {!list.length && <View style={{ alignItems: 'center', gap: 8, paddingVertical: 40 }}>
          <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name="calendar" size={25} /></View>
          <Txt variant="section">No classes</Txt>
          <Txt variant="muted" style={{ textAlign: 'center', fontSize: 14.5 }}>{next ? `Your next class is ${nameOf(next)}, ${whenNext(next)}.` : 'Add a class with the plus button, or import a photo of your timetable.'}</Txt>
        </View>}
      </> : <>
        <WeekGrid dates={days} onDate={onDate} courses={courseById} today={today} now={now} zone={zone} open={open} pick={date => { select(date); setMode('Day'); }} />
        {days.some(date => onDate(date).some(o => o.issue || o.conflict)) && <Notice error>Some classes overlap or need a check. Open the day to see them.</Notice>}
        {next && <Touch label={`Next: ${nameOf(next)}, ${whenNext(next)}`} onPress={() => open(next)} style={{ backgroundColor: colors.mint, borderRadius: 18 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 }}><Icon name="clock" size={22} /><View style={{ flex: 1, gap: 2 }}><Txt variant="label" style={{ fontSize: 15 }}>Next: {nameOf(next)}</Txt><Txt variant="muted" style={{ fontSize: 13.5 }}>{next.room || 'Room not added'}, {whenNext(next)}</Txt></View></View></Touch>}
      </>}

      <View style={{ gap: 2 }}>
        {!courseFilter && academic.courses.some(c => c.archived) && <Touch label="Include archived courses" selected={includeArchived} onPress={() => setIncludeArchived(!includeArchived)}><Txt style={{ fontSize: 13.5 }}>{includeArchived ? '✓ ' : ''}Include archived courses</Txt></Touch>}
        <Txt variant="small">Times are in your study timezone: {zone.replaceAll('_', ' ')}.</Txt>
      </View>
    </View>
  </Screen>;
}

function ClassCard({ o, course, now, zone, open }: { o: Occurrence; course?: Course; now: number; zone: string; open: () => void }) {
  const { colors } = useStudyTheme(), name = course?.name || 'Course unavailable';
  const ok = !o.issue && !o.cancelled, live = ok && o.startAt <= now && now < o.endAt, done = ok && o.endAt <= now;
  const time = o.issue ? `${o.start} – ${o.end}` : `${localParts(o.startAt, zone).time} – ${localParts(o.endAt, zone).time}`;
  const state = o.cancelled ? 'Cancelled' : live ? `Now, ${spanText(o.endAt - now)} left` : done ? 'Finished' : '';
  return <Card style={{ borderRadius: 18, borderWidth: live ? 2 : 1, borderColor: live ? colors.focus : colors.border }}>
    <Touch label={`Open ${name}, ${time}${state ? `, ${state}` : ''}`} onPress={open} style={{ borderRadius: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 13, opacity: done || o.cancelled ? 0.6 : 1 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: course?.color ? course.color + '40' : colors.mint }}><Icon name={subjectIcon(name)} size={22} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="label" style={{ fontSize: 16, textDecorationLine: o.cancelled ? 'line-through' : 'none' }}>{name}</Txt>
          <Txt variant="muted" style={{ fontSize: 13.5 }}>{time} · {o.room || 'Room not added'}</Txt>
        </View>
        {live ? <View style={{ alignItems: 'center', gap: 2 }}><View style={{ backgroundColor: colors.mint, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}><Txt style={{ fontSize: 12.5, fontFamily: fonts.bold, color: colors.success }}>Now</Txt></View><Txt variant="small" style={{ fontSize: 11 }}>{spanText(o.endAt - now)} left</Txt></View>
          : done ? <Icon name="check" size={20} color={colors.success} /> : o.cancelled ? <Txt variant="small">Cancelled</Txt> : null}
      </View>
      {(o.conflict || !!o.issue) && <View style={{ paddingHorizontal: 13, paddingBottom: 13, gap: 8 }}>{o.conflict && <Notice error>Overlaps another class.</Notice>}{!!o.issue && <Notice error>{o.issue} Open this class to fix it.</Notice>}</View>}
    </Touch>
  </Card>;
}

function WeekGrid({ dates, onDate, courses, today, now, zone, open, pick }: { dates: string[]; onDate: (date: string) => Occurrence[]; courses: Courses; today: string; now: number; zone: string; open: (o: Occurrence) => void; pick: (date: string) => void }) {
  const { colors } = useStudyTheme(), [width, setWidth] = useState(0);
  const table = weekTable(dates, onDate, zone), hours = (table.to - table.from) / 60;
  // Six or seven days, or large text, get a table that scrolls sideways instead of unreadable columns.
  const column = Math.max(56, (width - TIMES) / table.days.length), current = localParts(now, zone), minute = Number(current.time.slice(0, 2)) * 60 + Number(current.time.slice(3));
  const todayColumn = table.days.indexOf(today);
  return <Card style={{ borderRadius: 20 }}><View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    {width > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={{ width: TIMES + column * table.days.length }}>
      <View style={{ flexDirection: 'row', backgroundColor: colors.muted }}><View style={{ width: TIMES }} />
        {table.days.map(date => <Touch key={date} label={`Open ${dateLabel(date)}`} onPress={() => pick(date)} style={{ width: column, alignItems: 'center', borderRadius: 0, backgroundColor: date === today ? colors.accent : 'transparent', paddingVertical: 5 }}><Txt style={{ fontSize: 12.5, fontFamily: fonts.bold, color: date === today ? colors.onAccent : colors.ink }}>{dateLabel(date, { weekday: 'short' })}</Txt><Txt style={{ fontSize: 11.5, color: date === today ? colors.onAccent : colors.secondary }}>{Number(date.slice(8))}</Txt></Touch>)}
      </View>
      <View style={{ height: hours * HOUR }}>
        {todayColumn >= 0 && <View style={{ position: 'absolute', top: 0, bottom: 0, left: TIMES + todayColumn * column, width: column, backgroundColor: colors.mint, opacity: 0.35 }} />}
        {Array.from({ length: hours }, (_, i) => <View key={i} style={{ position: 'absolute', top: i * HOUR, left: 0, right: 0, height: HOUR, borderTopWidth: 1, borderTopColor: colors.border }}><Txt style={{ width: TIMES, textAlign: 'center', fontSize: 11, paddingTop: 4, color: colors.secondary }}>{String(table.from / 60 + i).padStart(2, '0')}:00</Txt></View>)}
        {table.days.map((date, i) => <View key={date} style={{ position: 'absolute', top: 0, bottom: 0, left: TIMES + i * column, borderLeftWidth: 1, borderLeftColor: colors.border }} />)}
        {table.blocks.map(b => {
          const course = courses.get(b.o.courseId), name = course?.name || 'Class', w = column / b.lanes;
          return <Touch key={b.o.id} label={`${name}, ${dateLabel(table.days[b.day])}, ${localParts(b.o.startAt, zone).time} to ${localParts(b.o.endAt, zone).time}, ${b.o.room || 'room not added'}`} onPress={() => open(b.o)}
            style={{ position: 'absolute', minWidth: 0, minHeight: 0, left: TIMES + b.day * column + b.lane * w + 2, width: w - 3, top: (b.start - table.from) / 60 * HOUR + 2, height: Math.max(22, (b.end - b.start) / 60 * HOUR - 3), borderRadius: 9, overflow: 'hidden', alignItems: 'center', backgroundColor: colors.surface }}>
            <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: course?.color ? course.color + '59' : colors.mint }} />
            <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 13, lineHeight: 17, fontFamily: fonts.bold }}>{shortName(name)}</Txt>
            {b.end - b.start >= 45 && !!b.o.room && <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 10.5, lineHeight: 14, color: colors.ink }}>{b.o.room}</Txt>}
          </Touch>;
        })}
        {todayColumn >= 0 && minute >= table.from && minute <= table.to && <View pointerEvents="none" style={{ position: 'absolute', left: TIMES + todayColumn * column, width: column, top: (minute - table.from) / 60 * HOUR, borderTopWidth: 2, borderTopColor: colors.danger }} />}
      </View>
    </View></ScrollView>}
  </View></Card>;
}
