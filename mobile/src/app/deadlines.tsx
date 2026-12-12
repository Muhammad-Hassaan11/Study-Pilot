// Deadlines (owner, 2026-12-12): one checklist, closest first. The circle marks a thing done, the row opens it, and
// the line under it fills as the date gets close.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Dialog, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { validDate } from '@/features/courses/model';
import { usePlanner } from '@/features/planner/provider';
import { activePlanner } from '@/features/planner/active-planner';
import { Chips, PlannerGate, PlannerNotice } from '@/features/planner/components';
import { usePlannerClock } from '@/features/planner/clock';
import { addDays, dateLabel } from '@/features/planner/time';
import { compareDeadlines, deadlineDate, deadlineOverdue, type Deadline, type PlannerChange } from '@/features/planner/model';
import { deadlineGroups, dueWhen, timeUsed } from '@/features/planner/deadline-groups';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const types: Record<string, string> = { Tasks: 'Task', Reminders: 'Reminder', Assignments: 'Assignment', Quizzes: 'Quiz', Exams: 'Exam', Projects: 'Project' };
export default function Deadlines() { return <PlannerGate><List /></PlannerGate>; }

function List() {
  const { data: academic } = useCourses(), { data } = usePlanner(), { profile, visit } = useFoundation(), { colors } = useStudyTheme();
  const [includeArchived, setIncludeArchived] = useState(false), [filter, setFilter] = useState('All'), [options, setOptions] = useState(false);
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC', params = useLocalSearchParams<{ week?: string; status?: string }>();
  const week = params.week && validDate(params.week) ? params.week : '', [showDone, setShowDone] = useState(params.status === 'Done');
  useEffect(() => visit('deadlines'), [visit]);
  const all = (includeArchived ? data : activePlanner(data, academic.courses)).deadlines.filter(d => (filter === 'All' || d.type === types[filter]) && (!week || (deadlineDate(d, zone) >= week && deadlineDate(d, zone) <= addDays(week, 6))));
  const todo = all.filter(d => !d.done), done = all.filter(d => d.done).sort((a, b) => compareDeadlines(b, a)), late = todo.filter(d => deadlineOverdue(d, now)).length;
  const filtered = filter !== 'All' || includeArchived, round = { width: 46, height: 46, borderRadius: 23, alignItems: 'center' as const };
  const box = (items: Deadline[]) => <Card style={{ borderRadius: 20 }}>{items.map((item, i) => <Row key={item.id} item={item} now={now} zone={zone} first={!i} />)}</Card>;

  return <Screen tab="Deadlines" decorated={false}><View style={{ gap: 18 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}><Txt variant="title" accessibilityRole="header" style={{ fontSize: 28 }}>Deadlines</Txt><Txt variant="muted" style={{ fontSize: 14 }}>{todo.length ? `${todo.length} to do${late ? ` · ${late} late` : ''}` : 'Nothing to do'}</Txt></View>
      <Touch label={filtered ? 'Filter, on' : 'Filter'} onPress={() => setOptions(true)} style={{ ...round, borderWidth: 1, borderColor: filtered ? colors.focus : colors.border, backgroundColor: filtered ? colors.mint : colors.surface }}><Icon name="sort" size={20} /></Touch>
      <Touch label="Add deadline" onPress={() => router.push('/deadline-editor')} style={{ ...round, backgroundColor: colors.accent }}><Icon name="plus" size={22} color={colors.onAccent} /></Touch>
    </View>
    <PlannerNotice />
    {filtered && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Txt variant="muted" style={{ fontSize: 14, flex: 1 }}>{[filter === 'All' ? '' : filter, includeArchived ? 'with archived courses' : ''].filter(Boolean).join(', ')}</Txt><Touch label="Clear filter" onPress={() => { setFilter('All'); setIncludeArchived(false); }}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.success }}>Clear</Txt></Touch></View>}
    {!!week && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Txt variant="muted" style={{ fontSize: 14 }}>{dateLabel(week, { day: 'numeric', month: 'short' })} – {dateLabel(addDays(week, 6), { day: 'numeric', month: 'short' })}</Txt><Touch label="Clear week filter" onPress={() => router.setParams({ week: '' })}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.success }}>Show all</Txt></Touch></View>}
    {deadlineGroups(todo, now, zone).map(group => <View key={group.title} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 2 }}><Txt variant="section" accessibilityRole="header" style={{ fontSize: 17, color: group.late ? colors.danger : colors.ink }}>{group.title}</Txt><Txt variant="small">{group.items.length}</Txt></View>
      {box(group.items)}
    </View>)}
    {!todo.length && <View style={{ alignItems: 'center', gap: 8, paddingVertical: 34 }}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={25} color={colors.success} /></View>
      <Txt variant="section">{data.deadlines.length && (filtered || week) ? 'Nothing here' : done.length ? 'All done' : 'A little room to plan'}</Txt>
      <Txt variant="muted" style={{ textAlign: 'center', fontSize: 14.5 }}>{data.deadlines.length && (filtered || week) ? 'Clear the filter to see everything.' : done.length ? 'You have finished everything on your list.' : 'Add your first assignment, quiz, exam or project.'}</Txt>
    </View>}
    {done.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}><Txt variant="muted" style={{ fontSize: 14 }}>{done.length} done · </Txt><Touch label={showDone ? 'Hide done' : 'Show done'} onPress={() => setShowDone(!showDone)}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.success }}>{showDone ? 'Hide' : 'Show'}</Txt></Touch></View>}
    {showDone && done.length > 0 && box(done)}
  </View>
  <Dialog visible={options} title="Filter" onClose={() => setOptions(false)} actions={<View style={{ gap: 14 }}>
    <Chips options={['All', ...Object.keys(types)]} value={filter} onChange={setFilter} />
    <Touch label="Include archived courses" selected={includeArchived} onPress={() => setIncludeArchived(!includeArchived)}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: includeArchived ? colors.success : colors.secondary, alignItems: 'center', justifyContent: 'center' }}>{includeArchived && <Icon name="check" size={15} color={colors.success} />}</View><Txt>Include archived courses</Txt></View></Touch>
    <Button title="Show" onPress={() => setOptions(false)} />
  </View>}>Choose what to see.</Dialog>
  </Screen>;
}

function Row({ item, now, zone, first }: { item: Deadline; now: number; zone: string; first: boolean }) {
  const { data: academic } = useCourses(), { data, save, refresh } = usePlanner(), { colors } = useStudyTheme(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  // The same change is sent again after a failure, so a lost answer never counts twice.
  const attempt = useRef<PlannerChange | null>(null), saving = useRef(false);
  const course = academic.courses.find(c => c.id === item.courseId), late = deadlineOverdue(item, now), when = dueWhen(item, now, zone), used = item.done ? null : timeUsed(item, now, zone);
  const detail = [course?.name ?? (item.courseId ? 'Course unavailable' : 'Personal'), item.subtype || item.type, item.location].filter(Boolean).join(' · ');
  async function toggle() {
    if (saving.current) return;
    saving.current = true; setBusy(true); setError('');
    attempt.current ??= { kind: 'complete', id: item.id, done: !item.done, revision: data.revision, operation: randomUUID() };
    try { await save(attempt.current); attempt.current = null; } catch (e) { setError((e as Error).message); } finally { saving.current = false; setBusy(false); }
  }
  return <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: colors.border }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 6 }}>
      <Touch label={(item.done ? 'Reopen ' : 'Complete ') + item.title} disabled={busy} onPress={() => void toggle()} style={{ width: 46, minHeight: 60, alignItems: 'center' }}>
        {busy ? <ActivityIndicator color={colors.accent} /> : <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: item.done ? 0 : 2.5, borderColor: course?.color || colors.secondary, backgroundColor: item.done ? colors.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{item.done && <Icon name="check" size={16} color={colors.background} />}</View>}
      </Touch>
      <Touch label={`Edit ${item.title}, ${detail}${when ? `, ${late ? 'late, ' : 'due '}${when}` : ', no due date'}`} onPress={() => router.push({ pathname: '/deadline-editor', params: { id: item.id } })} style={{ flex: 1, borderRadius: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingLeft: 4, paddingRight: 13, opacity: item.done ? 0.65 : 1 }}>
          <View style={{ flex: 1, gap: 2 }}><Txt variant="label" style={{ fontSize: 15.5, textDecorationLine: item.done ? 'line-through' : 'none' }}>{item.title}</Txt><Txt variant="muted" style={{ fontSize: 13 }}>{detail}</Txt></View>
          {!!when && <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: late ? colors.danger : colors.secondary }}>{when}</Txt>}
        </View>
        {used && <View testID="time-line" accessible={false} style={{ height: 5, borderRadius: 3, marginLeft: 4, marginRight: 13, marginBottom: 12, backgroundColor: colors.muted, overflow: 'hidden' }}><View style={{ height: 5, borderRadius: 3, width: `${Math.round(used.share * 100)}%`, backgroundColor: used.tone === 'now' ? colors.danger : used.tone === 'soon' ? colors.amber : colors.success }} /></View>}
      </Touch>
    </View>
    {!!error && <View style={{ padding: 12, paddingTop: 0, gap: 8 }}><Notice error>{error}</Notice><Button title="Reload before retry" secondary onPress={() => { attempt.current = null; setError(''); void refresh(); }} /></View>}
  </View>;
}
