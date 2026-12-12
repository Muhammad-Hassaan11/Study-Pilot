// The class code on the two home pages (spec 031, Task 9, ui-v2-class-code.png).
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Dialog, Notice, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { codeText } from './class-code';
import { useLms } from './provider';
import type { LmsClassState } from './types';
import { CardList, LmsRow } from './ui';
import { useRead } from './use-read';

export const WAITING = "Will reach students when University LMS is open and you're online.";
/** What the page after publishing says: only what is true at this moment. */
export function useDelivery(itemId: string): string {
  const { result } = useRead(`delivery ${itemId}`, async (source) => ({ ...await source.classroom.delivery(itemId), line: source.publishedLine }));
  const { state, reason, line } = result.state === 'ready' ? result.value : { state: 'sending', reason: null, line: '' };
  if (state === 'sent') return line;
  return `Saved on this phone. ${state === 'waiting' ? WAITING : state === 'failed' ? `It has not reached students. ${reason}` : 'Sending to students.'}`;
}

/** The teacher's code. Nothing before there is one, except that published work is waiting. */
export function ClassCode({ room: { code, waiting, problem } }: { room: LmsClassState }) {
  const { colors } = useStudyTheme(), note = waiting > 0 ? WAITING : 'Students enter this to see your work.';
  if (!code && !waiting && !problem) return null;
  return <View style={{ marginTop: 18, gap: 10 }}>
    {code ? <Card style={{ borderRadius: 18, padding: 18, backgroundColor: colors.mint, borderColor: colors.mint }}>
      {/* Digit by digit, or a screen reader says a large number. */}
      <View accessible accessibilityLabel={`Class code ${[...code].join(' ')}. ${note}`} style={{ gap: 4 }}>
        <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.success }}>Class code</Txt>
        <Txt style={{ fontSize: 26, fontFamily: fonts.bold, letterSpacing: 1 }}>{codeText(code)}</Txt>
        <Txt style={{ fontSize: 13 }}>{note}</Txt>
      </View>
    </Card> : waiting > 0 && <Txt variant="muted" style={{ fontSize: 13.5 }}>{WAITING}</Txt>}
    {!!problem && <Notice error>{problem}</Notice>}
  </View>;
}

const enter = () => router.navigate('/lms/join' as never);
/** The student's class: join one, or see and leave the joined one. */
export function ClassRow({ room: { code, fresh, ended, problem } }: { room: LmsClassState }) {
  const { source } = useLms();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function leave() {
    if (busy) return;
    setBusy(true); setError('');
    try { await source?.classroom.leave(); setOpen(false); } catch { setError('You could not leave the class. Try again.'); } finally { setBusy(false); }
  }
  const title = code ? `Class ${codeText(code)}` : 'Join a class';
  const detail = !code ? 'Enter the code from your teacher' : ended ? 'This class has ended. Ask for the new code.' : problem ?? (fresh ? `${fresh} new from your teacher` : 'Nothing new');
  return <View style={{ marginTop: 14 }}>
    <CardList><LmsRow icon="people" title={title} detail={detail} status={{ kind: code && !ended && !problem ? 'done' : 'go' }}
      label={`${code ? `Class ${[...code].join(' ')}` : title}. ${detail}${detail.endsWith('.') ? '' : '.'}`} onPress={code ? () => { setError(''); setOpen(true); } : enter} /></CardList>
    <Dialog visible={open} title={title} onClose={() => { if (!busy) setOpen(false); }} actions={<View style={{ gap: 10 }}>
      {!!error && <Notice error>{error}</Notice>}
      <Button title="Enter another code" secondary disabled={busy} onPress={() => { setOpen(false); enter(); }} />
      <Button title="Leave class" danger busy={busy} onPress={() => void leave()} />
      <Button title="Cancel" secondary disabled={busy} onPress={() => setOpen(false)} />
    </View>}>Leaving removes what this teacher published, and the work you did on it. Another code replaces this class.</Dialog>
  </View>;
}
