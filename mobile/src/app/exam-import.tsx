// Import exams from a photo of the datesheet (owner request 2026-12-10). Take or choose a photo, review what was
// read, untick anything wrong, then add the exams to the planner (they show on Exam Datesheet with reminders).
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useCourses } from '@/features/courses/provider';
import { useFoundation } from '@/features/foundation/provider';
import { usePlanner } from '@/features/planner/provider';
import { PlannerGate } from '@/features/planner/components';
import type { DeadlineDraft } from '@/features/planner/model';
import { dateLabel, localParts } from '@/features/planner/time';
import { usePlannerClock } from '@/features/planner/clock';
import { useNotifications } from '@/features/rooms/notifications';
import { discardImage, pickTimetable, type ImportImage } from '@/features/timetable-import/image';
import { pickPdf, pdfRenderAvailable } from '@/features/pdf/read';
import { aiPageNote, PDF_MESSAGES } from '@/features/pdf/model';
import { fullDate, matchCourse, scanDatesheetSmart, type ScannedExam } from '@/features/exams/import';
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { useStudyTheme } from '@/theme/provider';

export default function ExamImport() { return <PlannerGate><Importer /></PlannerGate>; }

type Row = ScannedExam & { key: string; on: boolean; full: string; courseId: string; courseName: string };

function Importer() {
  const { colors } = useStudyTheme();
  const planner = usePlanner(), { data: academic } = useCourses(), { profile } = useFoundation(), notifications = useNotifications(), now = usePlannerClock();
  const zone = profile?.timezone || 'UTC', today = localParts(now, zone).date;
  const [step, setStep] = useState<'pick' | 'scan' | 'review' | 'save'>('pick');
  const [rows, setRows] = useState<Row[]>([]), [error, setError] = useState(''), [offline, setOffline] = useState(''), [source, setSource] = useState<'device' | 'ai' | null>(null);
  const smart = useSmartSettings(), onDevice = !!smart.value?.photoScan;
  const [pdfNote, setPdfNote] = useState('');
  const image = useRef<ImportImage | null>(null), abort = useRef<AbortController | null>(null);
  useEffect(() => () => { abort.current?.abort(); discardImage(image.current); }, []);

  async function start(camera: boolean | 'pdf') {
    setError(''); setOffline('');
    try {
      const picked = camera === 'pdf' ? await pickPdf() : await pickTimetable(camera);
      if (!picked) return;
      discardImage(image.current); image.current = picked;
      setPdfNote(picked.pdf ? [picked.pdf.note, aiPageNote(picked.pdf.total)].filter(Boolean).join(' ') : '');
      await read(false);
    } catch (e) {
      setError((e as Error).message || 'The scan could not be completed.');
    }
  }

  // On-device first (spec 029 REQ-OCR); "Scan with AI" sends the same photo to the existing server scan.
  async function read(forceAi: boolean) {
    const picked = image.current;
    if (!picked) return;
    const reviewing = forceAi && rows.length > 0;
    setError(''); setOffline(''); setStep('scan');
    let keep = false;
    try {
      abort.current = new AbortController();
      const outcome = await scanDatesheetSmart(picked, abort.current.signal, { onDevice, forceAi });
      if ('offline' in outcome) { keep = true; setOffline(outcome.offline); setStep('pick'); return; }
      keep = outcome.source === 'device';
      setSource(outcome.source);
      setRows(outcome.result.map((x, i) => {
        const course = matchCourse(x.course, academic.courses);
        return { ...x, key: String(i), on: !!x.date, full: fullDate(x.date, today), courseId: course?.id ?? '', courseName: course?.name ?? '' };
      }));
      setStep('review');
    } catch (e) {
      // A failed "Scan with AI" from the review keeps the rows read on the phone (and the photo, to try again).
      if (reviewing) { keep = true; setStep('review'); if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'The scan could not be completed.'); return; }
      if ((e as Error).name === 'AbortError') { setStep('pick'); return; }
      // A PDF with no readable text keeps page 1, so the student can still choose "Scan with AI".
      if (picked.pdf && (e as Error).message === PDF_MESSAGES.noText) { keep = true; setOffline(PDF_MESSAGES.noText); setStep('pick'); return; }
      setError((e as Error).message || 'The scan could not be completed.');
      setStep('pick');
    } finally {
      // The photo stays on the phone only while "Scan with AI" can still use it.
      if (!keep) { discardImage(image.current); image.current = null; }
    }
  }

  async function save() {
    const chosen = rows.filter(r => r.on && r.full);
    if (!chosen.length) return;
    setStep('save'); setError('');
    try {
      let revision = planner.data.revision;
      for (const r of chosen) {
        const title = `${r.courseName || r.course || 'Exam'} exam`.slice(0, 160);
        const draft: DeadlineDraft = {
          title, courseId: r.courseId, type: 'Exam', subtype: '',
          date: r.full, time: r.start || '23:59', dueKind: r.start ? 'datetime' : 'date', end: r.end || undefined,
          location: r.room || '', timezone: zone, fold: 'earlier', notes: 'Imported from a datesheet photo.',
          reminders: [...notifications.preferences.offsets],
        };
        const data = await planner.save({ kind: 'deadline', id: randomUUID(), draft, operation: '', revision });
        revision = data.revision;
      }
      router.replace('/exams');
    } catch (e) {
      setError((e as Error).message || 'Some exams could not be saved. Please try again.');
      setStep('review');
    }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/exams'));
  const count = rows.filter(r => r.on && r.full).length;
  const toggle = (key: string) => setRows(list => list.map(r => r.key === key ? { ...r, on: !r.on } : r));

  return <Screen>
    <PageHeader title="Import datesheet" back={back} />
    <View style={{ gap: 14 }}>
      {!!error && <Notice error>{error}</Notice>}
      {!!offline && <Txt variant="small">{offline}</Txt>}
      {!!pdfNote && step !== 'save' && <Txt variant="small">{pdfNote}</Txt>}
      {!!offline && step === 'pick' && <Button needsInternet title="Scan with AI" secondary onPress={() => void read(true)} />}

      {step === 'pick' && <>
        <Card style={{ padding: 18, gap: 8, backgroundColor: colors.mint }}>
          <Icon name="cap" size={26} />
          <Txt variant="section">Snap your exam datesheet</Txt>
          <Txt variant="muted">Kaivo reads each paper{"'"}s course, date, time and room. You check everything before it is added.</Txt>
        </Card>
        {/* Wait for the Smart switches to load, so a stored "off" is respected before any on-device read. */}
        <Button title="Take photo" disabled={!smart.ready} onPress={() => void start(true)} />
        <Button title="Choose photo" secondary disabled={!smart.ready} onPress={() => void start(false)} />
        {pdfRenderAvailable ? <Button title="Choose PDF" secondary disabled={!smart.ready} onPress={() => void start('pdf')} />
          : Platform.OS === 'android' && <Txt variant="small">Choosing a PDF needs the latest version of the app.</Txt>}
        <Txt variant="small">Tip: a straight, well-lit photo of the whole datesheet works best. The photo is not kept.</Txt>
      </>}

      {step === 'scan' && <Card style={{ padding: 24, gap: 12, alignItems: 'center' }}>
        <ActivityIndicator />
        <Txt variant="section">Reading your datesheet…</Txt>
        <Button title="Cancel" secondary onPress={() => abort.current?.abort()} />
      </Card>}

      {(step === 'review' || step === 'save') && <>
        {source === 'device' && <Txt variant="small">Read on this phone. If something looks off, scan the same photo with AI.</Txt>}
        {source === 'device' && <Button needsInternet title="Scan with AI" secondary onPress={() => void read(true)} disabled={step === 'save'} />}
        <Txt variant="muted">Found {rows.length} exam{rows.length === 1 ? '' : 's'}. Untick anything that looks wrong. You can edit any exam later.</Txt>
        {rows.map(r => <Card key={r.key} style={{ borderColor: r.needs_review ? colors.gold : colors.border }}>
          <Touch label={`${r.on ? 'Remove' : 'Include'} ${r.course ?? 'exam'}`} selected={r.on} onPress={() => toggle(r.key)} disabled={!r.full || step === 'save'} style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ backgroundColor: colors.mint, borderRadius: 10, padding: 9, minWidth: 52, alignItems: 'center' }}>
                <Txt variant="label">{r.full ? Number(r.full.slice(-2)) : '—'}</Txt>
                <Txt variant="small">{r.full ? dateLabel(r.full, { month: 'short' }).toUpperCase() : 'DATE?'}</Txt>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="label" numberOfLines={1}>{r.courseName || r.course || 'Course not read'}</Txt>
                <Txt variant="small" numberOfLines={1}>{r.start ? `${r.start}${r.end ? '–' + r.end : ''}` : 'Time not read'} · {r.room || 'Room not read'}</Txt>
                {!r.courseId && <Txt variant="small" style={{ color: colors.secondary }}>Not linked to a course</Txt>}
                {r.needs_review && <Txt variant="small" style={{ color: colors.warningLabel }}>⚠ {r.review_reason}</Txt>}
              </View>
              <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: r.on ? colors.accent : colors.border, backgroundColor: r.on ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{r.on && <Icon name="check" size={14} color={colors.onAccent} />}</View>
            </View>
          </Touch>
        </Card>)}
        <Button title={step === 'save' ? 'Adding…' : `Add ${count} exam${count === 1 ? '' : 's'}`} onPress={() => void save()} disabled={!count || step === 'save'} />
        <Button title="Scan another photo" secondary onPress={() => { setRows([]); setSource(null); discardImage(image.current); image.current = null; setPdfNote(''); setStep('pick'); }} disabled={step === 'save'} />
      </>}
    </View>
  </Screen>;
}
