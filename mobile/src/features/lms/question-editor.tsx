// One question of a quiz, for the teacher (spec 031, Task 7).
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Button, Dialog, Field, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { FieldError, FormButton, NumberRow } from './form';
import { fromForm, KINDS, questionForm, withoutOption, type QuestionForm } from './teach';
import type { Question } from './types';
import { Choice, FixedTopPage, IconButton, MainButton, useStacked } from './ui';
import { MAX_OPTIONS, questionProblem, type QuestionProblem } from './validate';

/** Every change goes to the draft at once, as a question that still needs a look. Done checks it and marks it as reviewed. */
export function EditQuestion({ question, index, count, onChange, onDone, onClose, onMove, onDelete }: {
  question: Question; index: number; count: number; onChange: (next: Question) => void; onDone: (next: Question) => void;
  onClose: () => void; onMove: (by: 1 | -1) => void; onDelete: () => void;
}) {
  const { colors } = useStudyTheme(), stacked = useStacked(), { id } = question;
  const [form, setForm] = useState(() => questionForm(question)), [problem, setProblem] = useState<QuestionProblem | null>(null), [asking, setAsking] = useState(false);
  const { kind, options, pick } = form;
  function change(part: Partial<QuestionForm>) {
    const next = { ...form, ...part };
    setForm(next); setProblem(null);
    onChange(fromForm(id, next, false));
  }
  function done() {
    const next = fromForm(id, form, true), found = questionProblem(next);
    if (found) setProblem(found); else onDone(next);
  }
  const errorAt = (field: QuestionProblem['field']) => (problem?.field === field ? problem.text : undefined);

  return <>
    <FixedTopPage at={id} close onBack={onClose} top={<Txt variant="muted" accessibilityRole="header" style={{ flex: 1, fontSize: 13.5, textAlign: 'center', marginRight: 28 }}>{`Question ${index + 1}`}</Txt>}
      footer={<MainButton title="Done" onPress={done} />}>
      <View style={{ gap: 22, marginTop: 6 }}>
        <View style={{ flexDirection: stacked ? 'column' : 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: colors.muted }}>{KINDS.map((k) => {
          const on = k.kind === kind;
          return <Touch key={k.kind} label={k.name} selected={on} onPress={() => { if (!on) change({ kind: k.kind }); }}
            style={{ flexGrow: 1, alignItems: 'center', paddingHorizontal: 6, borderRadius: 11, backgroundColor: on ? colors.surface : 'transparent' }}>
            <Txt style={{ fontSize: 13.5, fontFamily: on ? fonts.bold : fonts.medium }}>{k.tab}</Txt>
          </Touch>;
        })}</View>
        <Field label="Question" value={form.text} onChangeText={(text) => change({ text })} error={errorAt('text')} multiline style={{ minHeight: 84, textAlignVertical: 'top' }} />
        {kind === 'short' ? <Field label="Expected answer" hint="Students do not see this." value={form.short} onChangeText={(short) => change({ short })} error={errorAt('answers')} autoComplete="off" />
          : <View style={{ gap: 10 }}>
            <Txt variant="label">Answers <Txt variant="muted" style={{ fontSize: 13.5 }}>· tap the correct one</Txt></Txt>
            {kind === 'truefalse' ? ['True', 'False'].map((fact) => <Choice key={fact} text={fact} selected={form.fact === fact} onPress={() => change({ fact })} />)
              : options.map((text, i) => <AnswerRow key={i} number={i + 1} text={text} correct={pick === i} onPick={() => change({ pick: i })}
                onText={(value) => change({ options: options.map((o, n) => (n === i ? value : o)) })} onRemove={options.length > 2 ? () => change(withoutOption(form, i)) : null} />)}
            <FieldError>{errorAt('answers')}</FieldError>
            {kind === 'choice' && options.length < MAX_OPTIONS && <FormButton dashed title="Add an answer" onPress={() => change({ options: [...options, ''] })} />}
          </View>}
        <NumberRow label="Marks" value={form.marks} error={errorAt('marks')} onChange={(marks) => change({ marks })} />
        <View style={{ flexDirection: stacked ? 'column' : 'row', justifyContent: 'space-between' }}>
          <MainButton kind="text" title="Move up" disabled={index === 0} onPress={() => onMove(-1)} />
          <MainButton kind="text" title="Move down" disabled={index === count - 1} onPress={() => onMove(1)} />
          <MainButton kind="text" title="Delete" label="Delete question" onPress={() => setAsking(true)} />
        </View>
      </View>
    </FixedTopPage>
    <Dialog visible={asking} title={`Delete question ${index + 1}?`} onClose={() => setAsking(false)} actions={<View style={{ gap: 10 }}>
      <Button title="Delete" danger onPress={onDelete} />
      <Button title="Cancel" secondary onPress={() => setAsking(false)} />
    </View>}>This cannot be undone.</Dialog>
  </>;
}

/** The circle marks the correct answer, and the text beside it can be changed. */
function AnswerRow({ number, text, correct, onPick, onText, onRemove }: { number: number; text: string; correct: boolean; onPick: () => void; onText: (text: string) => void; onRemove: (() => void) | null }) {
  const { colors, textScale } = useStudyTheme(), [focus, setFocus] = useState(false);
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, borderRadius: 16, borderWidth: 1.5, paddingLeft: 6, paddingRight: onRemove ? 4 : 14,
    borderColor: correct || focus ? colors.focus : colors.border, backgroundColor: correct ? colors.mint : colors.surface }}>
    <Pressable accessibilityRole="radio" accessibilityLabel={`Answer ${number} is correct`} accessibilityState={{ checked: correct }} aria-checked={correct} onPress={onPick}
      style={({ pressed }) => ({ width: 44, minHeight: 56, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: correct ? 7 : 1.5, borderColor: correct ? colors.focus : colors.secondary }} />
    </Pressable>
    <TextInput accessibilityLabel={`Answer ${number}`} placeholder={`Answer ${number}`} placeholderTextColor={colors.secondary} value={text} onChangeText={onText} autoComplete="off"
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} selectionColor={colors.mintStrong}
      style={{ flex: 1, minWidth: 0, minHeight: 56, paddingHorizontal: 6, fontSize: 16 * textScale, fontFamily: correct ? fonts.semibold : fonts.medium, color: colors.ink, outlineWidth: 0 }} />
    {onRemove && <IconButton icon="close" label={`Remove answer ${number}`} onPress={onRemove} />}
  </View>;
}
