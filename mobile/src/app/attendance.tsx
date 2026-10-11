import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Brand, Button, Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { LoadNotice, PeriodPicker } from '@/features/courses/components';
import { useCourses } from '@/features/courses/provider';
import { useFoundation } from '@/features/foundation/provider';
import { PlannerGate, PlannerNotice } from '@/features/planner/components';
import { AttendanceCard, useAttendanceSummaries } from '@/features/attendance/components';
import { useStudyTheme } from '@/theme/provider';

export default function Attendance() { return <PlannerGate><Progress/></PlannerGate>; }
function Progress() {
  const params = useLocalSearchParams<{ period?: string; course?: string }>();
  const { data, selectedPeriod, selectPeriod } = useCourses(), { visit } = useFoundation(), { colors } = useStudyTheme();
  const focused = data.courses.find(c => c.id === params.course);
  const [period, setPeriod] = useState(focused?.periodId || params.period || selectedPeriod);
  const [focus, setFocus] = useState(params.course || '');
  const items = useAttendanceSummaries().filter(i => i.course.periodId === period && (focus ? i.course.id === focus : !i.course.archived));
  useEffect(() => visit('attendance'), [visit]);
  return <Screen tab="Overview"><Brand back/><View style={{ gap: 16 }}>
    <Txt variant="title" accessibilityRole="header">Academic progress</Txt><LoadNotice/><PlannerNotice/>
    <PeriodPicker periods={data.periods} value={period} onChange={id => { setPeriod(id); selectPeriod(id); setFocus(''); }}/>
    <Card style={{ padding: 4 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}><Touch label="Attendance" selected style={{ flex: 1, minWidth: 110, padding: 10, backgroundColor: colors.mint }}><Txt style={{ textAlign: 'center' }}>Attendance</Txt></Touch><Touch label="GPA planner" onPress={() => router.replace({ pathname: '/gpa', params: { period, course: focus } })} style={{ flex: 1, minWidth: 110, padding: 10 }}><Txt style={{ textAlign: 'center' }}>GPA planner</Txt></Touch></View></Card>
    {!!focus && <Button title="Show all courses in this period" secondary onPress={() => setFocus('')}/>}
    {items.map(item => <AttendanceCard key={item.course.id} item={item}/>)}
    {!items.length && <><Notice>{focus ? 'This course is unavailable in this period.' : 'No active courses in this period. Add a course to get started.'}</Notice><Button title="My courses" secondary onPress={() => router.push('/courses')}/></>}
    <Txt variant="small">Based on recorded classes. Advice assumes consecutive next classes, not a known term-end schedule or institutional eligibility.</Txt>
    <Button title="Mark attendance" disabled={!items.length} onPress={() => router.push({ pathname: '/attendance-history', params: { period, course: focus } })}/>
  </View></Screen>;
}
