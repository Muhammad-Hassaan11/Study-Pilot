// The rules of a running quiz: time left, saving answers, and what is answered (spec 031, Task 5).
// Pure: the clock and the timers are passed in, so tests run it without a phone.
import type { Attempt, AttemptQuestion } from './types.ts';
import { many } from './view.ts';

const SECOND = 1000, MINUTE = 60 * SECOND;

// ---- time ----

/** "09:42", "1:05:00". Rounds up, so 00:00 is shown only when the time is over. */
export function clockText(left: number): string {
  const s = Math.max(0, Math.ceil(left / SECOND)), two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), rest = `${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  return h ? `${h}:${rest}` : rest;
}
/** For the screen reader. Whole minutes only, so the label does not change every second. */
export const timeLabel = (left: number): string => (left < MINUTE ? 'Less than 1 minute left' : `${many(Math.floor(left / MINUTE), 'minute')} left`);
/** What to announce when the time left was `before` and is now `left`: once at 5 minutes and once at 1 minute.
 *  After the phone slept it names the time that is really left. */
export function timeWarning(before: number, left: number): string | null {
  const crossed = [5 * MINUTE, MINUTE].some((mark) => before > mark && left <= mark);
  return crossed && left > 0 ? `${many(Math.ceil(left / MINUTE), 'minute')} left` : null;
}
/** Milliseconds until the shown time changes, or until just after the end. */
export const nextTick = (left: number): number => (Math.max(0, left) % SECOND) + 1;
/** Typing is saved after 800 ms of rest. Close to the end it is sooner, so the last words still arrive in time. */
export const saveDelay = (left: number): number => Math.max(0, Math.min(800, left - 500));

// ---- answers ----

export const optionsOf = (q: AttemptQuestion): string[] => (q.kind === 'truefalse' ? ['True', 'False'] : q.options);
export const isAnswered = (answers: Record<string, string>, id: string): boolean => !!answers[id]?.trim();
export const answeredCount = (questions: readonly AttemptQuestion[], answers: Record<string, string>): number =>
  questions.filter((q) => isAnswered(answers, q.id)).length;
export const answeredText = (a: Pick<Attempt, 'questions' | 'answers'>): string =>
  `${answeredCount(a.questions, a.answers)} of ${a.questions.length} answered`;
/** Where a quiz opens: the first question without an answer, or the last one. */
export function resumeAt(questions: readonly AttemptQuestion[], answers: Record<string, string>): number {
  const open = questions.findIndex((q) => !isAnswered(answers, q.id));
  return open < 0 ? Math.max(0, questions.length - 1) : open;
}
export function finishWords(missing: number): string {
  const final = 'You cannot change your answers after this.';
  return missing ? `${many(missing, 'question')} ${missing === 1 ? 'is' : 'are'} not answered. ${final}` : final;
}

// ---- saving ----

/** 'saved' only after the source confirmed the newest answer. 'failed' is tried again by itself. */
export type SaveState = 'idle' | 'waiting' | 'saved' | 'failed';
export type Saver = {
  /** Keeps an answer. A choice is saved at once, typing after a rest (see saveDelay); more typing starts the rest again. */
  set(id: string, value: string, typed: boolean): void;
  /** Saves now. true when nothing is left unsaved. */
  flush(): Promise<boolean>;
  /** Saves once more and stops trying, so a closed screen never writes over a newer one. */
  close(): void;
};
export function createSaver({ save, endsAt, now, after, onState }: {
  save: (answers: Record<string, string>) => Promise<void>;
  endsAt: number;
  now: () => number;
  /** Starts a timer and returns a function that stops it. */
  after: (ms: number, run: () => void) => () => void;
  onState: (state: SaveState) => void;
}): Saver {
  const unsaved = new Map<string, string>();
  let running: Promise<boolean> | null = null, stopTimer: (() => void) | null = null, fails = 0, closed = false;

  const cancel = () => { stopTimer?.(); stopTimer = null; };
  const plan = (ms: number) => { cancel(); stopTimer = after(ms, () => { stopTimer = null; void flush(); }); };
  // `running` is cleared before returning, so an answer given right after is never missed.
  async function drain(): Promise<boolean> {
    while (unsaved.size) {
      const batch = [...unsaved];
      try { await save(Object.fromEntries(batch)); } catch {
        running = null;
        onState('failed');
        fails++;
        // The wait never runs past the end, so there is always one more try just before it.
        if (!closed && now() <= endsAt) plan(Math.min(10 * SECOND, SECOND * 2 ** fails, Math.max(250, endsAt - now() - 500)));
        return false;
      }
      fails = 0;
      for (const [id, value] of batch) if (unsaved.get(id) === value) unsaved.delete(id);
    }
    running = null;
    onState('saved');
    return true;
  }
  function flush(): Promise<boolean> {
    if (running) return running;
    cancel();
    if (!unsaved.size) return Promise.resolve(true);
    running = drain();
    return running;
  }
  return {
    set(id, value, typed) {
      if (closed) return;
      unsaved.set(id, value);
      onState('waiting');
      const delay = typed ? saveDelay(endsAt - now()) : 0;
      if (delay > 0) plan(delay); else void flush();
    },
    flush,
    close() { closed = true; cancel(); void flush(); },
  };
}
