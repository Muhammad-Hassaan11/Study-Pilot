import { Icon } from '@/components/icon';
import { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Notice, Txt } from '@/components/ui';
import { useCourses } from '../courses/provider';
import { usePlanner } from '../planner/provider';
import { usePlannerClock } from '../planner/clock';
import { useStudyTheme } from '@/theme/provider';
import { attendanceSummaries } from './model';

export function useAttendanceSummaries() {
  const courses = useCourses(), planner = usePlanner(), now = usePlannerClock();
  return useMemo(() => attendanceSummaries(planner.data, courses.data.courses, now), [planner.data, courses.data.courses, now]);
}
export function AttendanceCard({ item }: { item: ReturnType<typeof attendanceSummaries>[number] }) {
  const { colors, isDark } = useStudyTheme();
  const color = item.risk === 'below' ? colors.danger : item.risk === 'caution' ? (isDark ? '#FFD299' : '#854500') : colors.success;
  const surface = item.risk === 'below' ? colors.dangerSurface : item.risk === 'caution' ? (isDark ? '#46351F' : '#FFF0DC') : colors.mint;
  return <Card style={{ padding: 16, gap: 12 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}><Txt variant="section" style={{ flexShrink: 1 }}>{item.course.name}</Txt><Txt variant="label" style={{ fontSize: 28 }}>{item.display}</Txt></View>
    <Txt>{item.attended} of {item.total} attended</Txt>
    <View style={{ backgroundColor: colors.muted, borderRadius: 10, padding: 12 }}><Txt style={{ textAlign: 'center' }}>Minimum required: {item.requirement === null ? 'Not set' : `${item.requirement / 100}%`}</Txt></View>
    <View accessibilityRole="progressbar" accessibilityLabel={`${item.course.name} attendance`} accessibilityValue={{ min: 0, max: 100, now: item.percentage ?? 0, text: `${item.attended} attended, ${item.missed} missed. Requirement ${item.requirement === null ? 'not set' : item.requirement / 100 + ' percent'}.` }} style={{ height: 10, borderRadius: 5, backgroundColor: colors.border }}>
      <View style={{ height: 10, borderRadius: 5, width: `${item.percentage ?? 0}%`, backgroundColor: color }}/>
      {item.requirement !== null && <View style={{ position: 'absolute', top: -3, bottom: -3, left: `${Math.min(99.5, item.requirement / 100)}%`, width: 2, backgroundColor: colors.ink }}/>}</View>
    <View style={{ backgroundColor: surface, padding: 12, borderRadius: 10, gap: 4 }}><Txt variant="label" style={{ color }}>{item.label}</Txt><Txt style={{ color }}>{item.advice}</Txt></View>
    {!item.total && item.risk !== 'empty' && <Txt variant="small">No attendance recorded.</Txt>}
    {!!item.unmarked && <Notice>{item.unmarked} past or started {item.unmarked === 1 ? 'class is' : 'classes are'} unmarked. History is incomplete; unmarked classes are excluded from this ratio.</Notice>}
    <Button title={`Edit requirement for ${item.course.name}`} secondary onPress={() => router.push({ pathname: '/attendance-requirement', params: { course: item.course.id } })}/>
  </Card>;
}
export function AttendanceOverview() {
  const items = useAttendanceSummaries(), courses = useCourses(), planner = usePlanner();
  const item = items.find(i => !i.course.archived && i.course.periodId === courses.selectedPeriod && (i.risk === 'below' || i.risk === 'caution'));
  const { colors, isDark } = useStudyTheme();
  if (!courses.ready || !planner.ready) return <Txt variant="muted">Attendance is waiting for your planner and courses.</Txt>;
  if (!item) return null;
  return <Card style={{ padding: 18, gap: 10, backgroundColor: item.risk==='below'?colors.dangerSurface:isDark?'#46351F':'#FFF0DC' }}><View style={{flexDirection:"row",gap:10,alignItems:"center"}}><Icon name="bell"/><Txt variant="section">Attendance warning</Txt></View>
    <Txt variant="label">{item.course.name} ? {item.display}</Txt><Txt>Minimum {item.requirement! / 100}%. {item.label}. {item.advice}</Txt>{!!item.unmarked && <Txt variant="small">History incomplete: {item.unmarked} unmarked classes.</Txt>}
    <Button title={`View ${item.course.name} attendance`} secondary onPress={() => router.push({ pathname: '/attendance', params: { period: courses.selectedPeriod, course: item.course.id } })}/>
  </Card>;
}
