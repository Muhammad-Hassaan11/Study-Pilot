// Study notes (owner, 2026-12-12): the last note on top, then one notebook a course. A notebook opens its own page.
import { useState, type ReactNode } from 'react';
import { TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useNotes } from '@/features/notes/provider';
import { notePreview, type CourseNote } from '@/features/notes/model';
import { notePlainText } from '@/features/notes/rich-content';
import { useCourses } from '@/features/courses/provider';
import { useFoundation } from '@/features/foundation/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { addDays, dateLabel, localParts } from '@/features/planner/time';
import { subjectIcon } from '@/features/planner/week-table';
import { WritingAssistant } from '@/features/writing/assistant';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const filters = ['All', 'Pinned', 'Lecture', 'Revision'];
const count = (n: number) => `${n} ${n === 1 ? 'note' : 'notes'}`;

export default function Notes() {
  const notes = useNotes(), { data: academic } = useCourses(), { profile } = useFoundation(), { colors } = useStudyTheme(), { width, fontScale } = useWindowDimensions(), params = useLocalSearchParams<{ course?: string }>();
  const now = usePlannerClock(), zone = profile?.timezone || 'UTC', today = localParts(now, zone).date;
  const [syncError, setSyncError] = useState(''), [searching, setSearching] = useState(false), [search, setSearch] = useState(''), [filter, setFilter] = useState('All');
  const courseOf = (id: string) => academic.courses.find(c => c.id === id), nameOf = (id: string) => courseOf(id)?.name || (id ? 'Other course' : 'No course');
  const when = (at: number) => { const date = localParts(at, zone).date; return date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : dateLabel(date, date.slice(0, 4) === today.slice(0, 4) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
  const open = (note: CourseNote) => router.push({ pathname: '/course-note', params: { course: note.courseId, id: note.id } });
  const add = () => router.push({ pathname: '/course-note', params: { course: params.course ?? '' } });
  const newest = [...notes.notes].sort((a, b) => b.updatedAt - a.updatedAt), word = search.trim().toLowerCase();
  const inside = params.course ? newest.filter(n => n.courseId === params.course) : newest;
  const shown = inside.filter(n => (filter === 'All' || (filter === 'Pinned' ? n.pinned : n.category === filter)) && `${n.title} ${notePlainText(n.content)}`.toLowerCase().includes(word)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const books = [...new Set(newest.map(n => n.courseId))].map(id => ({ id, list: newest.filter(n => n.courseId === id) })), last = newest[0];
  const course = params.course ? courseOf(params.course) : undefined, single = fontScale > 1.3 || width < 340, round = { width: 46, height: 46, borderRadius: 23, alignItems: 'center' as const };

  const tools = <View style={{ flexDirection: 'row', gap: 8 }}>
    <Touch label={searching ? 'Close search' : 'Search notes'} onPress={() => { setSearching(!searching); setSearch(''); if (!params.course) setFilter('All'); }} style={{ ...round, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}><Icon name={searching ? 'close' : 'search'} size={20} /></Touch>
    <Touch label="New note" onPress={add} style={{ ...round, backgroundColor: colors.accent }}><Icon name="plus" size={22} color={colors.onAccent} /></Touch>
  </View>;
  const field = searching && <TextInput autoFocus accessibilityLabel="Search in your notes" placeholder="Search your notes" placeholderTextColor={colors.secondary} value={search} onChangeText={setSearch} style={{ minHeight: 50, borderRadius: 17, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 15, color: colors.ink, fontSize: 15.5, fontFamily: fonts.regular, backgroundColor: colors.surface }} />;
  const chips = <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{filters.map(value => <Touch key={value} label={`Filter ${value}`} selected={filter === value} onPress={() => setFilter(value)} style={{ borderRadius: 22, borderWidth: 1, borderColor: filter === value ? colors.accent : colors.border, backgroundColor: filter === value ? colors.accent : colors.surface, paddingHorizontal: 14 }}><Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold, color: filter === value ? colors.onAccent : colors.ink }}>{value}</Txt></Touch>)}</View>;
  const row = (note: CourseNote) => <Card key={note.id} style={{ borderRadius: 18 }}><Touch label={`Open note ${note.title}`} hint={[params.course ? '' : nameOf(note.courseId), when(note.updatedAt), note.category, note.pinned ? 'pinned' : '', note.draft ? 'draft' : ''].filter(Boolean).join(', ')} onPress={() => open(note)} style={{ borderRadius: 16 }}>
    <View style={{ paddingVertical: 13, paddingHorizontal: 15, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt variant="label" style={{ flex: 1, fontSize: 15.5 }}>{note.title}</Txt>{note.pinned && <Icon name="pin" size={15} color={colors.success} />}<Txt variant="small">{when(note.updatedAt)}</Txt></View>
      <Txt variant="muted" numberOfLines={2} style={{ fontSize: 13.5, lineHeight: 19 }}>{notePreview(note.content) || 'Empty note'}</Txt>
      <Txt variant="small">{[params.course ? '' : nameOf(note.courseId), note.category, note.draft ? 'Draft' : '', note.aiAssisted ? 'AI assistance' : ''].filter(Boolean).join(' · ')}</Txt>
    </View>
  </Touch></Card>;
  const none = (title: string, text: string, button?: ReactNode) => <View style={{ alignItems: 'center', gap: 8, paddingVertical: 34 }}><View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name="book" size={25} /></View><Txt variant="section">{title}</Txt><Txt variant="muted" style={{ textAlign: 'center', fontSize: 14.5 }}>{text}</Txt>{button}</View>;
  // Problems that need the student, on both pages.
  const alerts = <>
    {!notes.ready && !notes.error && <Txt variant="muted">Opening your notes…</Txt>}
    {!!notes.error && <Notice error>{notes.error}</Notice>}{!!syncError && <Notice error>{syncError}</Notice>}
    {notes.conflicts.map(c => <Card key={c.id} style={{ padding: 16, gap: 10 }}><Txt variant="section">Two versions to review</Txt><Txt variant="label">This device: {c.local.title}</Txt><Txt>{notePreview(c.local.content)}</Txt><Txt variant="label">Other device: {c.remote.title}</Txt><Txt>{notePreview(c.remote.content)}</Txt><Button title="Keep both note versions" onPress={() => void notes.keepBoth(c.id).catch(e => setSyncError(e.message))} /></Card>)}
  </>;

  if (params.course) return <Screen tab="Notes" decorated={false}><View style={{ gap: 14 }}>
    <View style={{ borderRadius: 24, padding: 14, gap: 12, backgroundColor: course?.color ? course.color + '4D' : colors.mint }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Touch label="All notebooks" onPress={() => { setFilter('All'); setSearch(''); setSearching(false); router.setParams({ course: '' }); }} style={{ alignItems: 'flex-start' }}><Icon name="back" /></Touch>{tools}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={subjectIcon(nameOf(params.course))} size={23} /></View><View style={{ flex: 1 }}><Txt variant="title" accessibilityRole="header" style={{ fontSize: 23, lineHeight: 28 }}>{nameOf(params.course)}</Txt><Txt style={{ fontSize: 13.5 }}>{count(inside.length)}</Txt></View></View>
    </View>
    {alerts}{field}{inside.length > 0 && chips}
    {shown.map(row)}
    {notes.ready && !shown.length && (inside.length ? none('No matching notes', 'Try another word or filter.') : none('This notebook is empty', 'Write your first note for this course.', <Button title="Write a note" onPress={add} />))}
    {course && <WritingAssistant kind="note" course={course.id} courseName={course.name} notes={shown} />}
  </View></Screen>;

  return <Screen tab="Notes" decorated={false}><View style={{ gap: 16 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><Txt variant="title" accessibilityRole="header" style={{ fontSize: 28 }}>Study notes</Txt><Txt variant="muted" style={{ fontSize: 14 }}>{newest.length ? `${count(newest.length)} in ${books.length} ${books.length === 1 ? 'course' : 'courses'}` : 'Only you can see them'}</Txt></View>{tools}</View>
    {alerts}{field}
    {searching ? <>{chips}{shown.map(row)}{notes.ready && !shown.length && none('No matching notes', 'Try another word or filter.')}</> : <>
      {last && <Card style={{ borderRadius: 20 }}><Touch label={`Continue ${last.title}`} hint={`${nameOf(last.courseId)}, ${when(last.updatedAt)}`} onPress={() => open(last)} style={{ borderRadius: 18 }}>
        <View style={{ flexDirection: 'row' }}><View style={{ width: 7, backgroundColor: courseOf(last.courseId)?.color || colors.mintStrong }} /><View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 13, paddingRight: 14 }}>
          <View style={{ flex: 1, gap: 2 }}><Txt variant="small">{nameOf(last.courseId)} · {when(last.updatedAt)}</Txt><Txt numberOfLines={2} style={{ fontFamily: fonts.display, fontSize: 17, lineHeight: 22 }}>{last.title}</Txt><Txt variant="muted" numberOfLines={1} style={{ fontSize: 13 }}>{notePreview(last.content) || 'Empty note'}</Txt></View>
          <View style={{ backgroundColor: colors.accent, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 }}><Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold, color: colors.onAccent }}>Continue</Txt></View>
        </View></View>
      </Touch></Card>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 13 }}>{books.map(({ id, list }) => { const c = courseOf(id); return <Touch key={id || 'none'} label={`Open notebook ${nameOf(id)}`} hint={`${count(list.length)}, last ${when(list[0].updatedAt)}`} onPress={() => { setFilter('All'); router.push({ pathname: '/notes', params: { course: id } }); }} style={{ flexBasis: single ? '100%' : '45%', flexGrow: 1, maxWidth: single ? '100%' : '49%', borderRadius: 18 }}>
        <View style={{ paddingRight: 7, paddingBottom: 7 }}>
          <View style={{ position: 'absolute', top: 7, left: 9, right: 0, bottom: 0, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderTopLeftRadius: 8, borderBottomLeftRadius: 8, borderTopRightRadius: 18, borderBottomRightRadius: 18 }} />
          <View style={{ minHeight: single ? 120 : 164, flexDirection: 'row', overflow: 'hidden', backgroundColor: colors.surface, borderTopLeftRadius: 8, borderBottomLeftRadius: 8, borderTopRightRadius: 18, borderBottomRightRadius: 18 }}>
            <View style={{ width: 9, backgroundColor: c?.color || colors.mintStrong }} />
            <View style={{ flex: 1, justifyContent: 'space-between', gap: 14, padding: 12, backgroundColor: c?.color ? c.color + '4D' : colors.mint }}><Icon name={subjectIcon(nameOf(id))} size={25} /><View style={{ gap: 3 }}><Txt numberOfLines={3} style={{ fontFamily: fonts.display, fontSize: 16, lineHeight: 20 }}>{nameOf(id)}</Txt><Txt style={{ fontSize: 12.5, lineHeight: 17 }}>{count(list.length)}{'\n'}Last: {when(list[0].updatedAt)}</Txt></View></View>
          </View>
        </View>
      </Touch>; })}</View>
      {notes.ready && !newest.length && none('Your notebooks will appear here', 'Write a note and choose its course. Each course gets its own notebook.', <Button title="Write your first note" onPress={add} />)}
    </>}
  </View></Screen>;
}
