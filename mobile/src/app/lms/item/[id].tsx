import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Notice, Screen, Txt } from '@/components/ui';
import { useLms } from '@/features/lms/provider';
import { answeredText } from '@/features/lms/quiz';
import { shareFile } from '@/features/lms/share';
import type { Picked } from '@/features/lms/types';
import { BackButton, CardList, LmsRow, MainButton, NotAvailable, PageTitle, Placeholder } from '@/features/lms/ui';
import { useRead } from '@/features/lms/use-read';
import { courseTitle, detailsLine, dueText, isDone, mainAction, many, sizeText, statusLine } from '@/features/lms/view';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

/** One task, or the facts of a quiz before it starts. Slides, links and notices also have a page here. */
export default function LmsItemPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), { zone, source } = useLms(), { colors } = useStudyTheme();
  const { result, now, reload } = useRead(id, async (from) => {
    const item = await from.item(id, 'learn');
    const { course } = await from.course(item.courseId, 'learn');
    return { item, course, attempt: item.type === 'quiz' ? await from.attempt(id) : null, can: from.can, sentLine: from.sentLine };
  });
  const [starting, setStarting] = useState(false), [error, setError] = useState(''), lock = useRef(false);
  const read = result.state === 'ready';
  useEffect(() => { if (read) void source?.classroom.seen(id).catch(() => {}); }, [read, source, id]);
  if (result.state === 'loading') return <Placeholder label="Opening the page" lines={3} cards={[1]} />;
  if (result.state === 'failed') return <NotAvailable retry={reload} />;

  const { item, course, attempt, can, sentLine } = result.value;
  const line = statusLine(item, attempt, now, zone), action = mainAction(item, can, now);
  const done = isDone(item), quiz = item.type === 'quiz', details = quiz ? '' : detailsLine(item, now, zone);
  // The large line says when it is due, unless the work is already sent or not open yet.
  const alsoDue = (done || item.status === 'not-open') && item.due !== null ? dueText(item.due, now, zone) : '';
  // A quiz starts here and nowhere else, so opening a link to it never starts the clock.
  async function open() {
    if (!action?.href || !source || lock.current) return;
    if (quiz && item.status === 'todo') {
      lock.current = true; setStarting(true); setError('');
      try { await source.startAttempt(id); } catch (e) { setError(e instanceof Error ? e.message : 'The quiz could not be started. Try again.'); return; }
      finally { lock.current = false; setStarting(false); }
    }
    router.navigate(action.href as never); // a fast double tap must not open the page twice
  }
  return <Screen decorated={false} footer={action && <View style={{ gap: 10 }}>
    {!!error && <Notice error>{error}</Notice>}
    <MainButton title={action.title} disabled={!action.href} busy={starting} reason={action.reason} onPress={() => void open()} />
  </View>}>
    <BackButton />
    <PageTitle title={item.title} detail={courseTitle(course)} />
    <View style={{ gap: 22, marginTop: 22 }}>
      {line && <View style={{ gap: 4 }}>
        <Txt style={{ fontSize: 17, fontFamily: fonts.semibold, color: line.urgent ? colors.danger : colors.ink }}>{line.text}</Txt>
        {!!alsoDue && <Txt variant="muted" style={{ fontSize: 13.5 }}>{alsoDue}</Txt>}
      </View>}
      {done && <View style={{ gap: 10 }}>
        {!!item.submission?.files.length && <CardList>{item.submission.files.map((f, i) => <LmsRow key={i} icon="file" title={f.name}
          detail={sizeText(f.size)} status={{ kind: 'done' }} label={`${f.name}, ${sizeText(f.size)}, submitted.`} />)}</CardList>}
        {!!attempt?.questions.length && <Txt variant="muted" style={{ fontSize: 13.5 }}>{answeredText(attempt)}</Txt>}
        <Txt variant="muted" style={{ fontSize: 13.5 }}>{sentLine}</Txt>
      </View>}
      {!!item.note && <Txt style={{ fontSize: 15.5, lineHeight: 25 }}>{item.note}</Txt>}
      {item.attachment && <Attachment file={item.attachment} />}
      {item.file && <CardList><LmsRow icon="file" title={item.file.name} detail={many(item.file.pages.length, 'page')}
        label={`${item.file.name}, ${many(item.file.pages.length, 'page')}.`} /></CardList>}
      {item.quiz && !done && <QuizFacts minutes={item.quiz.minutes} questions={item.quiz.questions} />}
      {!!details && <Txt variant="muted" style={{ fontSize: 13.5 }}>{details}</Txt>}
    </View>
  </Screen>;
}

function QuizFacts({ questions, minutes }: { questions: number; minutes: number }) {
  const time = 'The time keeps running if you leave', saved = 'Your answers are saved as you go';
  return <CardList>
    <LmsRow title={many(questions, 'question')} label={`${many(questions, 'question')}.`} />
    <LmsRow title={many(minutes, 'minute')} detail={time} label={`${many(minutes, 'minute')}. ${time}.`} />
    <LmsRow title="One try" detail={saved} label={`One try. ${saved}.`} />
  </CardList>;
}

/** The phone's own sheet opens the file, because the app has no viewer for Word or PowerPoint files. */
function Attachment({ file }: { file: Picked }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  // From another phone: its name says where the file is.
  if (!file.uri) return <CardList><LmsRow icon="file" title={file.name} label={`${file.name}.`} /></CardList>;
  async function open() {
    if (busy) return;
    setBusy(true); setError('');
    try { await shareFile(file); } catch { setError('This file could not be opened on this device.'); } finally { setBusy(false); }
  }
  return <View style={{ gap: 10 }}>
    <CardList><LmsRow icon="file" title={file.name} detail="From your teacher" status={{ kind: 'go' }} label={`Open ${file.name}, from your teacher.`} onPress={() => void open()} /></CardList>
    {!!error && <Notice error>{error}</Notice>}
  </View>;
}
