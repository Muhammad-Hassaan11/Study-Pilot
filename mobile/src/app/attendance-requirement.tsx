import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { CoursesGate, LoadNotice, MissingCourse, SavedConflict, useDraftGuard } from '@/features/courses/components';
import { useCourses } from '@/features/courses/provider';
import type { Change } from '@/features/courses/model';
import { validRequirement } from '@/features/attendance/requirements';

export default function Requirement() { return <CoursesGate><Editor/></CoursesGate>; }
function Editor() {
  const { course: id } = useLocalSearchParams<{ course?: string }>();
  const { data, save, refresh } = useCourses();
  const course = data.courses.find(c => c.id === id);
  const canonical = id ? course?.attendanceRequirement ?? '' : data.defaultAttendance ?? '';
  const [value, setValue] = useState(canonical), [baseline, setBaseline] = useState(canonical), [revision, setRevision] = useState(data.revision);
  const [saving, setSaving] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState('');
  const field = useRef<TextInput>(null), attempt = useRef<Change | null>(null), busy = useRef(false);
  const guard = useDraftGuard(value !== baseline, saving);
  const back = () => router.canGoBack() ? router.back() : router.replace('/settings');
  if (id && !course) return <MissingCourse/>;
  async function submit() {
    if (busy.current) return;
    setSaved(false); setError('');
    if (!validRequirement(value)) { setError('Enter 0–100 with up to two decimals, or leave blank.'); field.current?.focus(); return; }
    const candidate: Change = { kind: id ? 'requirement' : 'defaultAttendance', id: id || 'default', value, revision, operation: '' };
    if (!attempt.current || JSON.stringify({ ...attempt.current, operation: '' }) !== JSON.stringify(candidate)) attempt.current = { ...candidate, operation: randomUUID() };
    busy.current = true; setSaving(true);
    try { const next = await save(attempt.current); setRevision(next.revision); setBaseline(value); setSaved(true); attempt.current = null; }
    catch (e) { setError((e as Error).message); }
    finally { busy.current = false; setSaving(false); }
  }
  return <Screen footer={<View style={{ gap: 8 }}><Button title={saving ? 'Saving…' : 'Save requirement'} busy={saving} disabled={value === baseline || revision !== data.revision} onPress={() => void submit()}/>{saved && <Button title="Done" secondary onPress={back}/>}</View>}>
    <PageHeader title={id ? 'Course requirement' : 'Default attendance'} back={back}/><View style={{ gap: 18 }}><LoadNotice/>
      <Txt variant="section">{course?.name || 'For new courses'}</Txt>
      <Notice>{id ? 'This requirement applies only to this course.' : 'Only courses created after this change inherit the default. Existing requirements remain unchanged.'}</Notice>
      <Field ref={field} label="Minimum attendance (%)" keyboardType="decimal-pad" value={value} editable={!saving} onChangeText={v => { setValue(v); setSaved(false); setError(''); }} error={error} hint="0–100, up to two decimals. Blank means unset; 0 means no minimum."/>
      {!!error && <Button title="Reload saved data (keep draft)" secondary disabled={saving} onPress={() => void refresh()}/>}
      {revision !== data.revision && <Txt>Current saved requirement: {canonical === '' ? 'Not set' : canonical + '%'}</Txt>}
      <SavedConflict expected={revision} onReview={() => { setRevision(data.revision); attempt.current = null; setError(''); }}/>
      <Txt accessibilityLiveRegion="polite">{saving ? 'Saving…' : saved ? 'Requirement saved.' : value !== baseline ? 'Unsaved changes' : 'Current saved requirement'}</Txt>
    </View>{guard}</Screen>;
}
