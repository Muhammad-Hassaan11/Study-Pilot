import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Redirect, router, useLocalSearchParams, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Button, Dialog, Field, Notice, Txt } from '@/components/ui';
import { useLms } from '@/features/lms/provider';
import {
  answeredCount, answeredText, clockText, createSaver, finishWords, isAnswered, nextTick, optionsOf, resumeAt, timeLabel, timeWarning, type SaveState,
} from '@/features/lms/quiz';
import type { Attempt, AttemptQuestion, LmsSource } from '@/features/lms/types';
import { CardList, Choice, DonePage, FixedTopPage, LmsRow, MainButton, NotAvailable, PageTitle, Placeholder, say } from '@/features/lms/ui';
import { useSteadyRead } from '@/features/lms/use-read';
import { courseTitle, whenText } from '@/features/lms/view';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

/** A running quiz, or its result. The item page starts it. */
export default function LmsQuiz() {
  const { id } = useLocalSearchParams<{ id: string }>(), { source, zone } = useLms();
  const [lost, setLost] = useState(false);
  const { result, now, reload } = useSteadyRead(id, async (from) => {
    const item = await from.item(id, 'learn');
    if (!item.quiz) throw new Error('Not a quiz');
    const [{ course }, attempt] = await Promise.all([from.course(item.courseId, 'learn'), from.attempt(id)]);
    return { title: item.title, course, attempt, sentLine: from.sentLine };
  });
  if (result.state === 'loading') return <Placeholder label="Opening the quiz" cards={[4]} />;
  if (result.state === 'failed' || !source) return <NotAvailable retry={reload} />;
  const { title, course, attempt, sentLine } = result.value, itemPage = `/lms/item/${encodeURIComponent(id)}`;
  if (!attempt) return <Redirect href={itemPage as never} />;
  if (attempt.finishedAt !== null) {
    return <DonePage title="Submitted" note={sentLine} button="Back to course" onPress={() => router.dismissTo(`/lms/course/${encodeURIComponent(course.id)}` as never)} lines={[
      title, courseTitle(course), answeredText(attempt), whenText(attempt.finishedAt, now, zone),
      ...(attempt.finishedAt >= attempt.endsAt ? ['The time ended, so your saved answers were submitted.'] : []),
      ...(lost ? ['Your last change could not be saved in time.'] : []),
    ]} />;
  }
  if (!attempt.questions.length) return <NotAvailable retry={reload} />;
  return <Running key={attempt.id} attempt={attempt} source={source} itemPage={itemPage} onLost={() => setLost(true)} onOver={reload} />;
}

/** Counted every time from the moment it ends, so a phone that slept shows the right time at once. */
function useTimeLeft(endsAt: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = () => { clearTimeout(timer); const left = endsAt - Date.now(); if (left >= 0) timer = setTimeout(tick, nextTick(left)); };
    const tick = () => { setNow(Date.now()); wait(); };
    wait();
    const back = AppState.addEventListener('change', (state) => { if (state === 'active') tick(); });
    return () => { clearTimeout(timer); back.remove(); };
  }, [endsAt]);
  return endsAt - now;
}

function Running({ attempt, source, itemPage, onLost, onOver }: { attempt: Attempt; source: LmsSource; itemPage: string; onLost: () => void; onOver: () => void }) {
  const { id, questions, endsAt } = attempt, count = questions.length;
  const { colors } = useStudyTheme(), navigation = useNavigation();
  // The answers on screen. They are the student's own and never come from a later read.
  const [answers, setAnswers] = useState(attempt.answers);
  const [index, setIndex] = useState(() => resumeAt(questions, attempt.answers));
  const [place, setPlace] = useState<'question' | 'check' | 'change'>('question'); // 'change' is a question opened from the check page
  const [saving, setSaving] = useState<SaveState>('idle');
  const [saver] = useState(() => createSaver({
    save: (changed) => source.saveAnswers(id, changed), endsAt, now: () => Date.now(), onState: setSaving,
    after: (ms, run) => { const timer = setTimeout(run, ms); return () => clearTimeout(timer); },
  }));
  const [leave, setLeave] = useState<{ go: () => void } | null>(null), [stuck, setStuck] = useState(false);
  const [finishing, setFinishing] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  const left = useTimeLeft(endsAt), over = left < 0;

  // Leaving the screen or the app saves what was typed last.
  useEffect(() => {
    const away = AppState.addEventListener('change', (state) => { if (state !== 'active') void saver.flush(); });
    return () => { away.remove(); saver.close(); };
  }, [saver]);

  const end = useEffectEvent(async () => {
    if (!(await saver.flush())) onLost();
    // The source counts an attempt as finished after its time, also when this cannot be written.
    await source.finishAttempt(id).catch(() => {});
    onOver();
  });
  useEffect(() => { if (over) void end(); }, [over]);

  const before = useRef(left), [warning, setWarning] = useState('');
  const warn = useEffectEvent(() => {
    const words = timeWarning(before.current, left);
    before.current = left;
    if (words) { say(words); setWarning(words); }
  });
  useEffect(() => { warn(); }, [left]);

  const where = place === 'check' ? 'Check your answers' : `Question ${index + 1} of ${count}`;
  const said = useRef(where);
  useEffect(() => {
    if (said.current === where) return;
    said.current = where;
    if (Platform.OS === 'ios') say(where); // Android and the browser read the live region below
  }, [where]);

  // From the check page, the phone's own back goes to the questions, like the arrow on screen.
  usePreventRemove(true, ({ data }) => {
    if (place === 'check') setPlace('question');
    else { setStuck(false); setLeave({ go: () => navigation.dispatch(data.action) }); }
  });
  const close = () => { if (router.canGoBack()) router.back(); else router.replace(itemPage as never); };
  async function goAway() {
    if (!leave || lock.current) return;
    if (!stuck) {
      lock.current = true; setBusy(true);
      const saved = await saver.flush();
      lock.current = false; setBusy(false);
      if (!saved) { setStuck(true); return; }
    }
    leave.go();
  }

  function answer(q: AttemptQuestion, value: string, typed = false) {
    setAnswers((a) => ({ ...a, [q.id]: value }));
    saver.set(q.id, value, typed);
  }
  async function finish() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (!(await saver.flush())) setError('Your last answer could not be saved. Free some space on your phone and try again.');
      else await source.finishAttempt(id); // the page then reads the finished attempt and shows the result
    } catch { setError('The quiz could not be submitted. Your answers are still here. Try again.'); }
    finally { lock.current = false; setBusy(false); }
  }

  const time = <Txt accessibilityRole="timer" accessibilityLabel={timeLabel(left)} style={{ fontSize: 16, fontFamily: fonts.bold, fontVariant: ['tabular-nums'], color: left <= 60_000 ? colors.danger : colors.ink }}>{clockText(left)}</Txt>;
  const spoken = <Txt aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>{Platform.OS === 'web' ? warning : ''}</Txt>;
  const question = questions[index], missing = count - answeredCount(questions, answers);
  const dialogs = <>
    <Dialog visible={!!leave && !over} title="Leave the quiz?" onClose={() => { if (!busy) setLeave(null); }} actions={<View style={{ gap: 10 }}>
      {stuck && <Notice error>Your last answer is not saved yet. Stay here and it will be tried again.</Notice>}
      <Button title="Stay in the quiz" onPress={() => setLeave(null)} disabled={busy} />
      <Button title={stuck ? 'Leave without it' : 'Leave'} secondary busy={busy} onPress={() => void goAway()} />
    </View>}>The time keeps running while you are away. You can come back until it ends. Then your saved answers are submitted.</Dialog>
    <Dialog visible={finishing && !over} title="Finish the quiz?" onClose={() => { if (!busy) setFinishing(false); }} actions={<View style={{ gap: 10 }}>
      {!!error && <Notice error>{error}</Notice>}
      <Button title={error ? 'Try again' : 'Finish quiz'} busy={busy} onPress={() => void finish()} />
      <Button title="Keep working" secondary disabled={busy} onPress={() => setFinishing(false)} />
    </View>}>{finishWords(missing)}</Dialog>
  </>;

  if (place === 'check') {
    return <>
      <FixedTopPage at="check" close={false} onBack={() => setPlace('question')} top={<View style={{ flex: 1, alignItems: 'flex-end' }}>{time}{spoken}</View>}
        footer={<MainButton title="Finish quiz" disabled={over} onPress={() => { setError(''); setFinishing(true); }} />}>
        <PageTitle title="Check your answers" detail={answeredText({ questions, answers })} />
        <View style={{ marginTop: 20 }}><CardList>{questions.map((q, i) => {
          const given = isAnswered(answers, q.id) ? answers[q.id].trim() : '';
          return <LmsRow key={q.id} lead={<Txt style={{ fontSize: 15.5, fontFamily: fonts.semibold, minWidth: 16 }}>{i + 1}</Txt>} title={q.text} detail={given || 'Not answered'}
            status={given ? { kind: 'go' } : { kind: 'text', text: 'Answer', urgent: true }} disabled={over}
            label={`Question ${i + 1}. ${q.text} ${given ? `Your answer: ${given}. Change it.` : 'Not answered. Answer it.'}`} onPress={() => { setIndex(i); setPlace('change'); }} />;
        })}</CardList></View>
        {saving === 'failed' && <SaveLine state={saving} />}
      </FixedTopPage>
      {dialogs}
    </>;
  }
  const toCheck = place === 'change' || index === count - 1;
  return <>
    <FixedTopPage at={question.id} close onBack={close} top={<>
      <View aria-hidden style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.border, marginRight: 12 }}>
        <View style={{ width: `${((index + 1) / count) * 100}%`, height: 5, borderRadius: 3, backgroundColor: colors.focus }} />
      </View>
      {time}{spoken}
    </>} footer={<View style={{ gap: 4 }}>
      <MainButton title={toCheck ? 'Check your answers' : 'Next'} disabled={over} onPress={() => { if (toCheck) setPlace('check'); else setIndex(index + 1); }} />
      {place === 'question' && <MainButton kind="text" title="Previous" disabled={over || index === 0} onPress={() => setIndex(index - 1)} />}
    </View>}>
      <Txt variant="muted" aria-live="polite" accessibilityLabel={where} style={{ fontSize: 13.5, marginTop: 16 }}>{`${index + 1} of ${count}`}</Txt>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 24, marginTop: 6, marginBottom: 22 }}>{question.text}</Txt>
      {question.kind === 'short'
        ? <Field key={question.id} label="Your answer" value={answers[question.id] ?? ''} onChangeText={(value) => answer(question, value, true)} onBlur={() => void saver.flush()}
          maxLength={500} autoComplete="off" returnKeyType="done" editable={!over} />
        : <View accessibilityRole="radiogroup" accessibilityLabel={question.text} style={{ gap: 12 }}>
          {optionsOf(question).map((text) => <Choice key={text} text={text} selected={answers[question.id] === text} disabled={over} onPress={() => answer(question, text)} />)}
        </View>}
      <SaveLine state={saving} />
    </FixedTopPage>
    {dialogs}
  </>;
}

/** "Saved" is here only after the source confirmed it. */
function SaveLine({ state }: { state: SaveState }) {
  const { colors } = useStudyTheme();
  return <Txt variant="muted" aria-live="polite" style={{ fontSize: 13.5, marginTop: 14, ...(state === 'failed' ? { color: colors.danger } : null) }}>
    {state === 'saved' ? 'Saved' : state === 'failed' ? 'Not saved yet. Trying again.' : ' '}</Txt>;
}
