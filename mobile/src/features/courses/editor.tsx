import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Field, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { CoursesGate, LoadNotice, MissingCourse, PeriodPicker, SavedConflict, useDraftGuard } from './components';
import { useCourses } from './provider';
import { Choices } from '../planner/components';
import { parseTerm, termName, termYears, terms, type Term } from './period-name';
import { courseColors, validateCourse, validatePeriod, type Change, type CourseDraft, type PeriodDraft } from './model';
import {DatePickerField} from '@/components/date-time-picker';

export function AcademicEditor({ kind }: { kind: 'course' | 'period' }) {
  return <CoursesGate><Editor kind={kind}/></CoursesGate>;
}
function Editor({ kind }: { kind: 'course' | 'period' }) {
  const params = useLocalSearchParams<{ id?: string; period?: string }>();
  const { data, save, refresh, selectedPeriod, selectPeriod } = useCourses();
  const { colors } = useStudyTheme();
  const [id] = useState(() => params.id || randomUUID());
  const existingCourse = data.courses.find(c => c.id === id);
  const existingPeriod = data.periods.find(p => p.id === id);
  const [course, setCourse] = useState<CourseDraft>(() => existingCourse ? { periodId: existingCourse.periodId, name: existingCourse.name, code: existingCourse.code, credits: existingCourse.credits, color: existingCourse.color } : { periodId: params.period || selectedPeriod, name: '', code: '', credits: '', color: '' });
  const [period, setPeriod] = useState<PeriodDraft>(() => // Older free-text period names open already converted to the guessed Fall/Spring term, ready to save.
    existingPeriod ? { name: (({ term, year }) => termName(term, year))(parseTerm(existingPeriod.name, existingPeriod.start)), start: existingPeriod.start, end: existingPeriod.end } : { name: termName(parseTerm('', '').term, parseTerm('', '').year), start: '', end: '' });
  const draft = kind === 'course' ? course : period;
  const [baseline, setBaseline] = useState(() => JSON.stringify(kind === 'period' && existingPeriod ? { name: existingPeriod.name, start: existingPeriod.start, end: existingPeriod.end } : draft));
  const [revision, setRevision] = useState(data.revision);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false); const [saved, setSaved] = useState(false);
  const attempt = useRef<Change | null>(null); const inFlight = useRef(false);
  const fields = useRef<Record<string, TextInput | null>>({});
  const dirty = baseline !== JSON.stringify(draft);
  const guard = useDraftGuard(dirty, saving);
  const exists = kind === 'course' ? existingCourse : existingPeriod;
  if (params.id && !exists) return <MissingCourse/>;
  function back() { if (router.canGoBack()) router.back(); else router.replace('/courses'); }
  function editCourse<K extends keyof CourseDraft>(key: K, value: CourseDraft[K]) { setCourse(old => ({ ...old, [key]: value })); setSaved(false); }
  function editPeriod<K extends keyof PeriodDraft>(key: K, value: PeriodDraft[K]) { setPeriod(old => ({ ...old, [key]: value })); setSaved(false); }
  async function submit() {
    if (inFlight.current) return;
    const validation = kind === 'course' ? validateCourse(course, data.periods) : validatePeriod(period);
    if (kind === 'period' && data.periods.some(p => p.id !== id && p.name === period.name)) validation.name = `${period.name} already exists. Choose another term or year.`;
    setErrors(validation); setError(''); setSaved(false);
    const invalid = Object.keys(validation)[0];
    if (invalid) { fields.current[invalid]?.focus(); return; }
    const candidate: Change = kind === 'course' ? { kind, id, draft: course, revision, operation: '' } : { kind, id, draft: period, revision, operation: '' };
    // Keep the operation identity until its exact draft or expected revision changes.
    if (!attempt.current || JSON.stringify({ ...attempt.current, operation: '' }) !== JSON.stringify(candidate)) attempt.current = { ...candidate, operation: randomUUID() };
    inFlight.current = true; setSaving(true);
    try {
      const next = await save(attempt.current);
      setRevision(next.revision); setBaseline(JSON.stringify(draft)); setSaved(true);
      if (kind === 'period') selectPeriod(id); else selectPeriod(course.periodId);
      attempt.current = null;
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Your draft is still here.'); }
    finally { inFlight.current = false; setSaving(false); }
  }
  const chosen = parseTerm(period.name, period.start);
  const title = `${exists ? 'Edit' : 'Add'} ${kind === 'course' ? 'course' : 'academic period'}`;
  return <Screen footer={<View style={{ gap: 8 }}><Button title={saving ? 'Saving…' : kind === 'course' ? 'Save course' : 'Save period'} busy={saving} disabled={(!dirty && !!exists) || revision !== data.revision} onPress={() => void submit()}/>{saved && !dirty && <Button title="Done" secondary onPress={back}/>}</View>}>
    <PageHeader title={title} back={back} onCancel={back}/><View style={{ gap: 22 }}><LoadNotice/>
      <Txt variant="muted">{kind === 'course' ? 'Start with what you know. You can add academic details later.' : 'Choose the term and year. Dates are optional.'}</Txt>
      {kind === 'course' ? <>
        <View style={{ gap: 7 }}><Txt variant="label">Academic period</Txt><PeriodPicker periods={data.periods} value={course.periodId} onChange={value => editCourse('periodId', value)} disabled={saving || !!existingCourse}/>{!!errors.periodId && <Notice error>{errors.periodId}</Notice>}{existingCourse && <Txt variant="small">Retakes belong to a new course instance; this course stays in its original period.</Txt>}</View>
        <Field ref={ref => { fields.current.name = ref; }} label="Course name" value={course.name} onChangeText={value => editCourse('name', value)} error={errors.name} hint="Required · up to 160 characters" editable={!saving}/>
        <Field ref={ref => { fields.current.code = ref; }} label="Course code (optional)" value={course.code} onChangeText={value => editCourse('code', value)} error={errors.code} hint="Up to 40 characters" editable={!saving}/>
        <Field ref={ref => { fields.current.credits = ref; }} label="Credits (optional)" keyboardType="decimal-pad" value={course.credits} onChangeText={value => editCourse('credits', value)} error={errors.credits} hint="0.01–999.99 · up to two decimal places. Leave blank if unknown." editable={!saving}/>
        <View style={{ gap: 10 }}><Txt variant="label">Course color (optional)</Txt><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{courseColors.map(color => <Touch key={color.name} label={color.name} selected={course.color === color.value} disabled={saving} onPress={() => editCourse('color', color.value)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderWidth: 2, borderColor: course.color === color.value ? colors.focus : colors.border, backgroundColor: colors.surface }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: color.value || colors.border }}/><Txt variant="small">{color.name}</Txt></View></Touch>)}</View></View>
        <Notice>Add classes from the course details after saving.</Notice>
      </> : <>
        <Choices label="Term" options={terms.map(t => ({ id: t, name: t }))} value={chosen.term} disabled={saving} onChange={value => editPeriod('name', termName(value as Term, chosen.year))}/>
        <Choices label="Year" options={termYears(new Date(), chosen.year).map(y => ({ id: String(y), name: String(y) }))} value={String(chosen.year)} disabled={saving} onChange={value => editPeriod('name', termName(chosen.term, Number(value)))}/>
        {existingPeriod && existingPeriod.name !== period.name && <Txt variant="small">Saving renames “{existingPeriod.name}” to {period.name}.</Txt>}
        {!!errors.name && <Notice error>{errors.name}</Notice>}
        <DatePickerField label="Start date (optional)" years={{ back: 6 }} value={period.start} onChange={value => editPeriod('start', value)} error={errors.start} disabled={saving} optional/>
        <DatePickerField label="End date (optional)" years={{ back: 6 }} value={period.end} onChange={value => editPeriod('end', value)} error={errors.end} disabled={saving} optional/>
        <Notice>Leaving dates blank keeps them unknown. Editing this period changes its label and boundaries for all its courses.</Notice>
      </>}
      {saved && !dirty && <Notice>{kind === 'course' ? 'Course saved.' : 'Academic period saved.'}</Notice>}
      {!!error && <><Notice error>{error}</Notice><Button title="Reload saved data (keep draft)" secondary disabled={saving} onPress={() => void refresh()}/></>}
      <SavedConflict expected={revision} onReview={() => { setRevision(data.revision); attempt.current = null; setError(''); }}/>
      {revision !== data.revision && <Card style={{ padding: 16, gap: 7 }}><Txt variant="label">Current saved values</Txt>{kind === 'course' && existingCourse ? <Txt>{existingCourse.name} · {existingCourse.code || 'No code'} · {existingCourse.credits || 'Unknown'} credits</Txt> : kind === 'period' && existingPeriod ? <Txt>{existingPeriod.name} · {existingPeriod.start || 'Start unknown'} · {existingPeriod.end || 'End unknown'}</Txt> : <Txt>This is a new record. Other records in your workspace changed.</Txt>}</Card>}
    </View>{guard}
  </Screen>;
}
