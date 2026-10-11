import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { useCourses } from '@/features/courses/provider';
import { LoadNotice, useDraftGuard } from '@/features/courses/components';
import { Choices, PlannerGate, PlannerNotice } from '@/features/planner/components';
import { usePlanner } from '@/features/planner/provider';
import { occurrenceOn, type PlannerChange } from '@/features/planner/model';
import { usePlannerClock } from '@/features/planner/clock';
import { attendanceHistory, eligible, type AttendanceStatus } from '@/features/attendance/model';
import { useStudyTheme } from '@/theme/provider';
const statuses: AttendanceStatus[] = ['Attended', 'Missed', 'Unmarked'];
const back = () => router.canGoBack() ? router.back() : router.replace('/attendance');

export default function HistoryScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  return <PlannerGate>{params.id && params.date ? <Mark key={params.id + params.date} id={params.id} date={params.date}/> : <History/>}</PlannerGate>;
}
function History() {
  const params = useLocalSearchParams<{ period?: string; course?: string }>();
  const { data, selectedPeriod } = useCourses(), planner = usePlanner(), now = usePlannerClock(), { colors } = useStudyTheme();
  const period = params.period || selectedPeriod;
  const [course, setCourse] = useState(params.course || ''), [filter, setFilter] = useState('All'), [limit, setLimit] = useState(40);
  const courses = useMemo(() => data.courses.filter(c => c.periodId === period), [data.courses, period]);
  const history = useMemo(() => attendanceHistory(planner.data, courses, now), [planner.data, courses, now]);
  const rows = history.filter(o => (!course || o.courseId === course) && (filter === 'All' || o.status === filter));
  return <Screen><PageHeader title="Attendance history" back={back}/><View style={{ gap: 14 }}><LoadNotice/><PlannerNotice/>
    <Txt variant="muted">{data.periods.find(p => p.id === period)?.name || 'Period unavailable'}. Only started, non-cancelled classes can be marked. All counts use recorded history, regardless of these filters.</Txt>
    <Choices label="Course" value={course} options={[{ id: '', name: 'All courses' }, ...courses.map(c => ({ id: c.id, name: c.name }))]} onChange={id => { setCourse(id); setLimit(40); }}/>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{['All', ...statuses].map(status => <Touch key={status} label={`${status} attendance`} selected={filter === status} onPress={() => { setFilter(status); setLimit(40); }} style={{ padding: 10, backgroundColor: filter === status ? colors.mint : colors.surface, borderColor: colors.border }}><Txt>{status}</Txt></Touch>)}</View>
    {!rows.length && <Notice>{history.length ? 'No classes match these filters.' : 'No eligible classes yet. Add dated classes to your timetable; future and cancelled classes cannot be marked.'}</Notice>}
    {rows.slice(0, limit).map(o => <Card key={o.id} style={{ padding: 16, gap: 9 }}><Txt variant="label">{courses.find(c => c.id === o.courseId)?.name}</Txt><Txt>{o.date} · {o.start}–{o.end} · {o.timezone}</Txt><Txt>{o.room || 'Room not added'}</Txt><Txt>Saved status: {o.status}</Txt><Button title={`Edit attendance ${o.date} ${o.start} ${courses.find(c => c.id === o.courseId)?.name}`} secondary onPress={() => router.push({ pathname: '/attendance-history', params: { id: o.seriesId, date: o.date } })}/></Card>)}
    {rows.length > limit && <Button title="Show more classes" secondary onPress={() => setLimit(n => n + 40)}/>}
  </View></Screen>;
}
function Mark({ id, date }: { id: string; date: string }) {
  const planner = usePlanner(), { data } = useCourses(), now = usePlannerClock(), { colors } = useStudyTheme();
  const series = planner.data.series.find(s => s.id === id);
  const o = series ? occurrenceOn(series, date) : null;
  const course = data.courses.find(c => c.id === o?.courseId);
  const canonical = planner.data.attendance?.[id + ':' + date]?.status ?? 'Unmarked';
  const [value, setValue] = useState<AttendanceStatus>(canonical), [baseline, setBaseline] = useState(canonical), [revision, setRevision] = useState(planner.data.revision);
  const [saving, setSaving] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState('');
  const busy = useRef(false), attempt = useRef<PlannerChange | null>(null);
  const guard = useDraftGuard(value !== baseline, saving);
  const conflict = revision !== planner.data.revision;
  if (!eligible(o, now) || !course) return <Screen><PageHeader title="Class unavailable" back={back}/><Notice>This class is unavailable, future, cancelled, or needs its time corrected. Attendance cannot be changed.</Notice></Screen>;
  async function submit() {
    if (busy.current) return;
    const candidate: PlannerChange = { kind: 'attendance', id, date, status: value, revision, operation: '' };
    if (!attempt.current || JSON.stringify({ ...attempt.current, operation: '' }) !== JSON.stringify(candidate)) attempt.current = { ...candidate, operation: randomUUID() };
    busy.current = true; setSaving(true); setSaved(false); setError('');
    try { const next = await planner.save(attempt.current); setRevision(next.revision); setBaseline(value); setSaved(true); attempt.current = null; }
    catch (e) { setError((e as Error).message); }
    finally { busy.current = false; setSaving(false); }
  }
  return <Screen footer={<View style={{ gap: 8 }}><Button title={saving ? 'Saving…' : 'Save attendance'} busy={saving} disabled={value === baseline || conflict} onPress={() => void submit()}/>{saved && <Button title="Done" secondary onPress={back}/>}</View>}><PageHeader title="Mark attendance" back={back}/><View style={{ gap: 18 }}><LoadNotice/><PlannerNotice/>
    <Txt variant="section">{course.name}</Txt><Txt>{o.date} · {o.start}–{o.end} · {o.timezone}</Txt><Txt>{o.room || 'Room not added'}</Txt><Txt>Saved status: {canonical}</Txt>
    <View style={{ gap: 8 }}>{statuses.map(status => <Touch key={status} label={status} selected={value === status} disabled={saving} onPress={() => { setValue(status); setSaved(false); setError(''); }} style={{ padding: 14, borderColor: colors.border, backgroundColor: value === status ? colors.mint : colors.surface }}><Txt variant="label">{status}</Txt></Touch>)}</View>
    <Txt variant="small">Unmarked clears the recorded result and removes it from the ratio. Nothing changes until you save.</Txt>
    {!!error && <><Notice error>{error}</Notice><Button title="Reload saved data (keep draft)" secondary onPress={() => void planner.refresh()}/></>}
    {conflict && <><Notice>Saved planner data changed. Review the saved status above before applying your draft.</Notice><Button title="Use my draft with latest saved data" secondary disabled={saving} onPress={() => { setRevision(planner.data.revision); attempt.current = null; setError(''); }}/></>}
    <Txt accessibilityLiveRegion="polite">{saving ? 'Saving…' : saved ? 'Attendance saved.' : value !== baseline ? 'Unsaved changes' : 'Choose an attendance status'}</Txt>
  </View>{guard}</Screen>;
}
