import { CourseControls } from '@/features/controls/components';
import { CourseSchedule } from '@/features/planner/course-summary';
import { CourseGradingSummary } from '@/features/grading/components';
import { View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Card, Notice, Row, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { CoursesGate, LoadNotice, MissingCourse } from '@/features/courses/components';
import { useCourses } from '@/features/courses/provider';
import { useStudyTheme } from '@/theme/provider';

export default function CourseScreen() { return <CoursesGate><CourseDetail/></CoursesGate>; }
function CourseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { data, selectPeriod } = useCourses();
  const { colors } = useStudyTheme(); const { fontScale, width } = useWindowDimensions();
  const course = data.courses.find(c => c.id === id); if (!course) return <MissingCourse/>;
  const period = data.periods.find(p => p.id === course.periodId);
  const back = () => { selectPeriod(course.periodId); router.navigate('/courses'); };
  return <Screen><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 25 }}><Touch label="Back to my courses" onPress={back}><Icon name="back"/></Touch><Txt variant="label" style={{ flex: 1 }}>Course details</Txt><Touch label="Edit course" onPress={() => router.push({ pathname: '/course-editor', params: { id: course.id } })}><Txt variant="label">Edit</Txt></Touch></View>
    <View style={{ gap: 16 }}><LoadNotice/><View style={{ gap: 7 }}><Txt variant="title" accessibilityRole="header">{course.name}</Txt>{course.code ? <View style={{ alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: colors.mint }}><Txt>{course.code}</Txt></View> : <Txt variant="muted">Course code not added</Txt>}<Txt variant="small">{period?.name}</Txt></View>
      {course.archived && <Notice>This course is archived. Its saved details are preserved and excluded from active course totals.</Notice>}
      <View style={{ flexDirection: fontScale > 1.3 || width < 350 ? 'column' : 'row', gap: 12 }}><Card style={{ flex: 1, padding: 17, gap: 7 }}><Icon name="cap"/><Txt variant="label">{course.credits || 'Not added'}</Txt><Txt variant="muted">Credits</Txt></Card><Card style={{ flex: 1, padding: 17, gap: 7 }}><Icon name="globe"/><CourseSchedule course={course.id} roomsOnly/><Txt variant="muted">Room</Txt></Card></View>
      <Card style={{padding:12,gap:8}}><CourseSchedule course={course.id}/><Row icon="calendar" title="Class schedule" detail="Open this course’s timetable or add a class." onPress={() => router.push({ pathname: '/timetable', params: { course: course.id } })} last/></Card>
      <Card><Row icon="chart" title="Attendance requirement" detail={course.attendanceRequirement ? course.attendanceRequirement + '% minimum' : 'Not set'} onPress={() => router.push({ pathname: '/attendance-requirement', params: { course: course.id } })} last/></Card>
      <CourseGradingSummary id={course.id}/>
      <Card><Row icon="chart" title="University grading" detail="Review saved grading versions" onPress={() => router.push({pathname:'/grading-rules',params:{course:course.id}})} last/></Card>
      <Card><Row icon="chart" title="View attendance" detail="Recorded classes and shortage guidance" onPress={() => router.push({ pathname: '/attendance', params: { course: course.id, period: course.periodId } })}/></Card>
      <CourseControls course={course}/>
    </View>
  </Screen>;
}