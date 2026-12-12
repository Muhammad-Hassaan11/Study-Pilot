// What a student will see, for the teacher. Nothing can be sent or started here (spec 031, Tasks 6 and 7).
import { useState } from 'react';
import { View } from 'react-native';
import { Field, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { clockText, optionsOf } from './quiz';
import type { AttemptQuestion, LmsCourse, LmsItem } from './types';
import { CardList, Choice, FixedTopPage, LmsRow, MainButton, PageTitle } from './ui';
import { courseTitle, detailsLine, mainAction, many, statusLine } from './view';

const STUDENT = { files: true, submit: true, quiz: true, create: false };
const nothing = () => {};

/** `questions` are given only while the teacher still has the draft. */
export function Preview({ item, course, questions = [], now, zone, close, onClose }: {
  item: LmsItem; course: LmsCourse | undefined; questions?: AttemptQuestion[]; now: number; zone: string; close: boolean; onClose: () => void;
}) {
  const { colors } = useStudyTheme(), [index, setIndex] = useState(-1);
  const quiz = item.type === 'quiz', question = questions[index];
  const top = <Txt variant="muted" accessibilityRole="header" style={{ flex: 1, fontSize: 13.5, textAlign: 'center', marginRight: question ? 0 : 28 }}>What students see</Txt>;
  if (question) {
    const last = index === questions.length - 1;
    return <FixedTopPage at={question.id} close={close} onBack={onClose} top={<>{top}<Txt style={{ fontSize: 16, fontFamily: fonts.bold }}>{clockText((item.quiz?.minutes ?? 0) * 60_000)}</Txt></>}
      footer={<View style={{ gap: 4 }}>
        <MainButton title={last ? 'Close preview' : 'Next'} onPress={() => (last ? onClose() : setIndex(index + 1))} />
        <MainButton kind="text" title="Previous" onPress={() => setIndex(index - 1)} />
      </View>}>
      <Txt variant="muted" aria-live="polite" style={{ fontSize: 13.5, marginTop: 16 }}>{`${index + 1} of ${questions.length}`}</Txt>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 24, marginTop: 6, marginBottom: 22 }}>{question.text || 'No question yet'}</Txt>
      {question.kind === 'short' ? <Field label="Your answer" value="" editable={false} />
        : <View style={{ gap: 12 }}>{optionsOf(question).map((text, i) => <Choice key={i} text={text} selected={false} disabled onPress={nothing} />)}</View>}
    </FixedTopPage>;
  }

  const line = statusLine(item, null, now, zone), action = mainAction(item, STUDENT, now), details = quiz ? '' : detailsLine(item, now, zone);
  return <FixedTopPage at="item" close={close} onBack={onClose} top={top} footer={quiz && questions.length > 0
    ? <MainButton title="See the questions" onPress={() => setIndex(0)} />
    : action && <MainButton title={action.title} disabled reason={action.reason ?? (quiz ? 'Students start the quiz here.' : 'Students hand in their work here.')} onPress={nothing} />}>
    <PageTitle title={item.title} detail={course && courseTitle(course)} />
    <View style={{ gap: 22, marginTop: 22 }}>
      {line && <Txt style={{ fontSize: 17, fontFamily: fonts.semibold, color: line.urgent ? colors.danger : colors.ink }}>{line.text}</Txt>}
      {!!item.note && <Txt style={{ fontSize: 15.5, lineHeight: 25 }}>{item.note}</Txt>}
      {item.attachment && <CardList><LmsRow icon="file" title={item.attachment.name} detail="From your teacher" label={`${item.attachment.name}, from your teacher.`} /></CardList>}
      {item.quiz && <CardList>
        <LmsRow title={many(item.quiz.questions, 'question')} label={`${many(item.quiz.questions, 'question')}.`} />
        <LmsRow title={many(item.quiz.minutes, 'minute')} detail="The time keeps running if you leave" label={`${many(item.quiz.minutes, 'minute')}. The time keeps running if you leave.`} />
        <LmsRow title="One try" detail="Your answers are saved as you go" label="One try. Your answers are saved as you go." />
      </CardList>}
      {!!details && <Txt variant="muted" style={{ fontSize: 13.5 }}>{details}</Txt>}
    </View>
  </FixedTopPage>;
}
