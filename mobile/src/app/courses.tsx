// My courses (owner, 2026-12-12): one tile a course in its own colour, with the next class and work due.
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Dialog, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { courseTotals } from '@/features/courses/model';
import { CoursesGate, LoadNotice } from '@/features/courses/components';
import { usePlanner } from '@/features/planner/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { occurrences, type Occurrence } from '@/features/planner/model';
import { addDays, localParts } from '@/features/planner/time';
import { nextClassLine, subjectIcon } from '@/features/planner/week-table';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { useScreenReady } from '@/lib/perf';

export default function CoursesScreen() { useScreenReady('courses', useCourses().ready); return <CoursesGate><CourseList /></CoursesGate>; }

function CourseList() {
  const { data, selectedPeriod, selectPeriod, showArchived: archived, setShowArchived: setArchived } = useCourses(), planner = usePlanner();
  const { visit, profile } = useFoundation(), { colors } = useStudyTheme(), { width, fontScale } = useWindowDimensions(), [options, setOptions] = useState(false);
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC', today = localParts(now, zone).date;
  useEffect(() => visit('courses'), [visit]);
  const period = data.periods.find(p => p.id === selectedPeriod), courses = data.courses.filter(c => c.periodId === selectedPeriod && c.archived === archived), totals = courseTotals(courses);
  const week = useMemo(() => occurrences(planner.data, today, addDays(today, 7), zone).filter(o => !o.cancelled && !o.issue).sort((a, b) => a.startAt - b.startAt), [planner.data, today, zone]);
  const scheduled = useMemo(() => new Set(planner.data.series.filter(s => !s.removedFrom).map(s => s.versions.at(-1)?.courseId)), [planner.data.series]);
  const nextOf = (id: string): Occurrence | undefined => week.find(o => o.courseId === id && o.endAt > now);
  const dueOf = (id: string) => planner.data.deadlines.filter(d => d.courseId === id && !d.done && d.type !== 'Exam').length;
  const single = fontScale > 1.3 || width < 340; // large text or a very narrow phone: one tile a row
  const add = () => router.push({ pathname: '/course-editor', params: { period: selectedPeriod } });
  const leave = (go: () => void) => { setOptions(false); go(); };
  const sum = `${totals.count} ${archived ? 'archived ' : ''}${totals.count === 1 ? 'course' : 'courses'} · ${totals.credits} ${totals.missing ? 'known credits' : 'credits'}${totals.missing ? ` · ${totals.missing} missing credits` : ''}`;

  return <Screen tab="Courses" decorated={false}><View style={{ gap: 16 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Txt variant="title" accessibilityRole="header" style={{ fontSize: 28 }}>My courses</Txt>
        {!!data.periods.length && <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
          <Touch label="Choose academic period" onPress={() => setOptions(true)}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 8 }}><Txt style={{ fontSize: 14.5, fontFamily: fonts.semibold, color: colors.success }}>{period?.name ?? 'Choose a period'}</Txt><Icon name="down" size={15} color={colors.success} /></View></Touch>
          <Txt variant="muted" style={{ fontSize: 13.5 }}>{sum}</Txt>
        </View>}
      </View>
      {!!data.periods.length && <Touch label="Add course" disabled={!period} onPress={add} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', backgroundColor: colors.accent, opacity: period ? 1 : 0.5 }}><Icon name="plus" size={22} color={colors.onAccent} /></Touch>}
    </View>
    <LoadNotice />
    {!data.periods.length && <Card style={{ padding: 22, gap: 14 }}><Icon name="book" size={32} /><Txt variant="section">A place for every course.</Txt><Txt variant="muted">Start with an academic period, like Fall 2026. Add dates only if you know them.</Txt><Button title="Add academic period" onPress={() => router.push('/period-editor')} /></Card>}
    {archived && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Txt variant="section">Archived courses</Txt><Touch label="Show active courses" onPress={() => setArchived(false)}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.success }}>Show active</Txt></Touch></View>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {courses.map(course => {
        const due = dueOf(course.id), line = nextClassLine(nextOf(course.id), scheduled.has(course.id), now, zone), status = archived ? 'Archived' : !planner.ready ? '' : line;
        return <Touch key={course.id} label={`Open ${course.name}${course.code ? `, ${course.code}` : ''}`} hint={[status, due ? `${due} due` : ''].filter(Boolean).join(', ')} onPress={() => router.push({ pathname: '/course/[id]', params: { id: course.id } })}
          style={{ flexBasis: single ? '100%' : '46%', flexGrow: 1, maxWidth: single ? '100%' : '49%', minHeight: single ? 120 : 170, borderRadius: 22, justifyContent: 'flex-start', backgroundColor: course.color ? course.color + '4D' : colors.mint }}>
          <View style={{ flex: 1, padding: 13, gap: 14, justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={subjectIcon(course.name)} size={21} /></View>
              {due > 0 && <View style={{ backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 }}><Txt style={{ fontSize: 12.5, fontFamily: fonts.bold }}>{due} due</Txt></View>}
            </View>
            <View style={{ gap: 4 }}><Txt numberOfLines={3} style={{ fontFamily: fonts.display, fontSize: 16.5, lineHeight: 21 }}>{course.name}</Txt>{!!status && <Txt numberOfLines={2} style={{ fontSize: 12.5, lineHeight: 17 }}>{status}</Txt>}</View>
          </View>
        </Touch>;
      })}
    </View>
    {!!data.periods.length && !courses.length && <Card style={{ padding: 22, gap: 12 }}><Txt variant="section">{archived ? 'No archived courses.' : 'Your semester starts here.'}</Txt><Txt variant="muted">{archived ? 'Courses you archive in this period will appear here.' : 'Add a course with just its name, or import a photo of your timetable.'}</Txt>{!archived && <><Button title="Add your first course" onPress={add} /><Button title="Import timetable from photo" secondary onPress={() => router.push('/timetable-import')} /></>}</Card>}
  </View>
  <Dialog visible={options} title="Academic period" onClose={() => setOptions(false)} actions={<View style={{ gap: 10 }}>
    {data.periods.map(p => <Touch key={p.id} label={p.name} selected={p.id === selectedPeriod} onPress={() => leave(() => selectPeriod(p.id))} style={{ borderRadius: 14, borderWidth: 1, borderColor: p.id === selectedPeriod ? colors.focus : colors.border, backgroundColor: p.id === selectedPeriod ? colors.mint : colors.surface, minHeight: 50 }}><View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}><Txt variant="label" style={{ flex: 1 }}>{p.name}</Txt>{p.id === selectedPeriod && <Icon name="check" size={19} color={colors.success} />}</View></Touch>)}
    <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
    {!!period && <Button title="Edit academic period" secondary onPress={() => leave(() => router.push({ pathname: '/period-editor', params: { id: selectedPeriod } }))} />}
    <Button title="Add academic period" secondary onPress={() => leave(() => router.push('/period-editor'))} />
    <Button title={archived ? 'Show active courses' : 'Show archived courses'} secondary onPress={() => leave(() => setArchived(!archived))} />
    <Button title="Import timetable from photo" secondary onPress={() => leave(() => router.push('/timetable-import'))} />
    <Button title="Close" onPress={() => setOptions(false)} />
  </View>}>Choose the period to show.</Dialog>
  </Screen>;
}
