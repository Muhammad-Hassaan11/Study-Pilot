import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Field, Notice, Txt } from '@/components/ui';
import {
  ClassField, closeForm, DueField, FormButton, FormTop, LeaveGuard, MoreRow, OpensField, SelectField, Spot, ToggleRow, useDraft, useDraftPage, useSpots, WeekField, type FormProps,
} from '@/features/lms/form';
import { Preview } from '@/features/lms/preview';
import { useDelivery } from '@/features/lms/class-card';
import { useLms } from '@/features/lms/provider';
import { EditQuestion } from '@/features/lms/question-editor';
import {
  addSamples, firstError, isBlank, moveQuestion, newQuestion, previewItem, previewQuestions, publishedLines, questionRow, questionsReason, quizLine, TIME_LIMITS,
} from '@/features/lms/teach';
import type { Question } from '@/features/lms/types';
import { CardList, DonePage, FixedTopPage, LmsRow, MainButton, NotAvailable, PageTitle, Placeholder, Section } from '@/features/lms/ui';
import { MAX_QUESTIONS } from '@/features/lms/validate';
import { many } from '@/features/lms/view';
import { fonts } from '@/theme/tokens';

/** A new quiz, or a saved draft (`draft`): first the details, then the questions. */
export default function LmsCreateQuiz() {
  const { draft: id } = useLocalSearchParams<{ draft?: string }>(), { source } = useLms();
  const { result, now, reload } = useDraftPage();
  if (result.state === 'loading') return <Placeholder label="Opening the form" cards={[1, 1, 1]} />;
  if (result.state === 'failed' || !source) return <NotAvailable retry={reload} />;
  const { draft } = result.value;
  if (draft && draft.type !== 'quiz') return <Redirect href={`/lms/create?draft=${encodeURIComponent(draft.id)}` as never} />;
  return <Form key={id ?? 'new'} {...result.value} type="quiz" source={source} now={now} />;
}

type Place = { at: 'details' } | { at: 'questions' } | { at: 'question'; id: string };

function Form(props: FormProps) {
  const { courses, source, now } = props, { zone } = useLms();
  const form = useDraft(props), { draft, change, errors, published } = form, delivery = useDelivery(draft.id), { questions } = draft, { scroller, mark, show } = useSpots();
  const [place, showPlace] = useState<Place>({ at: draft.questions.length ? 'questions' : 'details' });
  const [more, setMore] = useState(false), [preview, setPreview] = useState(false), [samples, setSamples] = useState({ text: '', busy: false });
  const setPlace = (next: Place) => { form.moving(); showPlace(next); };
  const course = courses.find((c) => c.id === draft.courseId), at = Math.max(now, published?.at ?? 0);

  // A question that was never filled in goes away again.
  const closeQuestion = () => { if (questions.some(isBlank)) change({ questions: questions.filter((q) => !isBlank(q)) }); setPlace({ at: 'questions' }); };
  const inner = preview ? () => setPreview(false) : published ? null : place.at === 'question' ? closeQuestion : place.at === 'questions' ? () => setPlace({ at: 'details' }) : null;
  const guard = <LeaveGuard form={form} inner={inner} />;

  if (preview) {
    const shown = published?.draft ?? draft;
    return <>{guard}<Preview item={previewItem(shown, at)} questions={previewQuestions(shown)} course={course} now={at} zone={zone} close onClose={() => setPreview(false)} /></>;
  }
  if (published) {
    return <>{guard}<DonePage title="Published" lines={publishedLines(published.draft, course, published.at, zone)} note={delivery}
      button="Done" onPress={() => form.tap(() => router.dismissTo('/lms/teach' as never))} second={{ title: 'Preview as a student', onPress: () => form.tap(() => setPreview(true)) }} /></>;
  }

  /** Shows the first problem of the details. `questions` have their own words on the next page. */
  function detailsReady(): boolean {
    const found = { ...form.check(), questions: undefined }, first = firstError(found);
    if (!first) return true;
    if (place.at !== 'details') setPlace({ at: 'details' });
    if (first === 'opens') setMore(true);
    show(first);
    return false;
  }
  if (place.at === 'details') {
    return <>
      {guard}
      <FixedTopPage at="details" close onBack={closeForm} scroller={scroller} top={<FormTop saving={form.saving} onPreview={() => setPreview(true)} />}
        footer={<MainButton title="Next" label="Next: questions" onPress={() => form.tap(() => { if (detailsReady()) setPlace({ at: 'questions' }); })} />}>
        <PageTitle title="New quiz" />
        <View style={{ gap: 18, marginTop: 18 }}>
          <Spot field="title" mark={mark}><Field label="Title" value={draft.title} onChangeText={(title) => change({ title })} error={errors.title} autoComplete="off" /></Spot>
          <Spot field="courseId" mark={mark}><ClassField draft={draft} change={change} error={errors.courseId} courses={courses} /></Spot>
          <Spot field="due" mark={mark}><DueField draft={draft} change={change} error={errors.due} now={now} zone={zone} /></Spot>
          <Spot field="minutes" mark={mark}><SelectField label="Time limit" value={draft.minutes} error={errors.minutes} onChange={(minutes) => change({ minutes })}
            options={TIME_LIMITS.map((n) => ({ value: n, label: many(n, 'minute') }))} /></Spot>
          <MoreRow open={more} onPress={() => setMore(!more)} />
          {more && <Spot field="opens" mark={mark}><OpensField draft={draft} change={change} error={errors.opens} now={now} zone={zone} /></Spot>}
          {more && <WeekField draft={draft} change={change} course={course ?? courses[0]} />}
          {more && <ToggleRow label="Notify students now" value={draft.notify} onChange={(notify) => change({ notify })} />}
        </View>
      </FixedTopPage>
    </>;
  }

  const index = place.at === 'question' ? questions.findIndex((q) => q.id === place.id) : -1;
  if (place.at === 'question' && index >= 0) {
    const keep = (next: Question) => change({ questions: questions.map((q) => (q.id === next.id ? next : q)) });
    return <>{guard}<EditQuestion key={place.id} question={questions[index]} index={index} count={questions.length} onChange={keep}
      onDone={(next) => { keep(next); setPlace({ at: 'questions' }); }} onClose={closeQuestion}
      onMove={(by) => change({ questions: moveQuestion(questions, place.id, by) })}
      onDelete={() => { change({ questions: questions.filter((q) => q.id !== place.id) }); setPlace({ at: 'questions' }); }} /></>;
  }

  function add() {
    const fresh = newQuestion(randomUUID());
    change({ questions: [...questions, fresh] });
    setPlace({ at: 'question', id: fresh.id });
  }
  async function addReady() {
    if (samples.busy) return;
    setSamples({ text: '', busy: true });
    try {
      const found = await source.suggestQuestions(draft.courseId, draft.week), weeks: number[] = [];
      if (!found.length) for (let n = 1; n <= (course?.weeks ?? 0); n++) if ((await source.suggestQuestions(draft.courseId, n)).length) weeks.push(n);
      const { questions: next, problem } = addSamples(questions, found, draft.week, weeks);
      if (!problem) change({ questions: next });
      setSamples({ text: problem || source.suggestLine, busy: false });
    } catch { setSamples({ text: 'The sample questions could not be opened. Try again.', busy: false }); }
  }
  function publish() {
    if (detailsReady() && !form.check().questions) void form.publish();
  }
  const full = questions.length >= MAX_QUESTIONS, reason = questionsReason(questions) ?? errors.questions ?? null;
  return <>
    {guard}
    <FixedTopPage at="questions" close={false} onBack={() => setPlace({ at: 'details' })} top={<FormTop saving={form.saving} onPreview={() => setPreview(true)} />} footer={<View style={{ gap: 10 }}>
      {!!form.failed && <Notice error>{form.failed}</Notice>}
      <MainButton title="Publish quiz" disabled={reason !== null} reason={reason} busy={form.busy} onPress={() => form.tap(publish)} />
    </View>}>
      <PageTitle title={draft.title.trim() || 'New quiz'} detail={quizLine(draft, course, now, zone)} />
      <Section title="Questions">
        {questions.length > 0 && <CardList>{questions.map((q, i) => {
          const { review, ...row } = questionRow(q, i);
          return <LmsRow key={q.id} {...row} lead={<Txt style={{ fontSize: 15.5, fontFamily: fonts.semibold, minWidth: 16 }}>{i + 1}</Txt>}
            status={review ? { kind: 'text', text: 'Review', urgent: true } : { kind: 'go' }} onPress={() => setPlace({ at: 'question', id: q.id })} />;
        })}</CardList>}
        <FormButton dashed title="Add a question" disabled={full} onPress={add} />
        <FormButton title="Use sample questions" disabled={full || samples.busy} onPress={() => void addReady()} />
        {!!samples.text && <Txt variant="muted" aria-live="polite" style={{ fontSize: 13.5 }}>{samples.text}</Txt>}
      </Section>
    </FixedTopPage>
  </>;
}
