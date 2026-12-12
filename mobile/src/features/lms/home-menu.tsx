import { useState } from 'react';
import { View } from 'react-native';
import { Button, Dialog, Notice } from '@/components/ui';
import { useLms } from './provider';
import { IconButton, useLeave } from './ui';

type Step = 'menu' | 'reset' | 'remove';

/** The small "more" button beside the title of a side's home page: leave the LMS, or reset or remove the demo.
 *  It is the only place for these, so every home page must show it. Nothing for a source that is not a demo. */
export function DemoMenu() {
  const { source, view, reset, remove } = useLms(), leave = useLeave();
  const [step, setStep] = useState<Step | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!source?.badge) return null;
  const teach = view === 'teach';
  const show = (next: Step | null) => { setError(''); setStep(next); };
  async function act(kind: 'reset' | 'remove') {
    if (busy) return;
    setBusy(true); setError('');
    // After Remove the page is no longer allowed, and the layout falls back to the start page by itself.
    try { await (kind === 'reset' ? reset() : remove()); setStep(null); }
    catch { setError(kind === 'reset' ? 'The demo could not be reset. Try again.' : 'The demo could not be removed. Try again.'); }
    finally { setBusy(false); }
  }

  const text = {
    menu: teach ? "The courses here are made up. What you publish goes to Kaivo's server, so students with your class code can see it. Attached files stay on this phone."
      : 'The courses here are made up. Your submitted work and quiz answers stay on this phone.',
    reset: teach ? 'This deletes your drafts and everything you published in the demo. It also goes away for the students in your class when you\'re online. The dates start again from today for everyone on this phone.'
      : 'This deletes your submitted work, quiz answers and downloads in the demo. If a new week has started, the dates also move to this week, for everyone on this phone.',
    remove: teach ? 'This deletes your drafts and everything you published in the demo, and closes it. It also goes away for the students in your class when you\'re online.'
      : 'This deletes your submitted work, quiz answers and downloads in the demo, leaves your class, and closes it.',
  };
  const now = step ?? 'menu';
  return <>
    <IconButton icon="more" label="Demo options" onPress={() => show('menu')} />
    <Dialog visible={step !== null} onClose={() => { if (!busy) show(null); }}
      title={now === 'menu' ? 'Demo' : now === 'reset' ? 'Reset demo?' : 'Remove demo?'}
      actions={<View style={{ gap: 10 }}>
        {!!error && <Notice error>{error}</Notice>}
        {now === 'menu' ? <>
          <Button title="Leave University LMS" secondary onPress={() => { show(null); leave(); }} />
          <Button title="Reset demo" secondary onPress={() => show('reset')} />
          <Button title="Remove demo" secondary onPress={() => show('remove')} />
        </> : <Button title={now === 'reset' ? 'Reset demo' : 'Remove demo'} danger busy={busy} onPress={() => void act(now)} />}
        <Button title="Cancel" secondary disabled={busy} onPress={() => show(null)} />
      </View>}>{text[now]}</Dialog>
  </>;
}
