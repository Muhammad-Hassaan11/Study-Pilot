import { Emoji, MOOD_LABEL, type EmojiName } from '@/components/emoji';
import type { Effort, Feeling } from './model';

export { Emoji };
export const FEELING_LABEL: Record<Feeling, string> = MOOD_LABEL;

// The face shown for a saved workout: its effort, or the feeling older workouts recorded.
export function sessionEmoji(session: { effort?: Effort; feeling?: Feeling }): EmojiName | null {
  return session.effort ?? session.feeling ?? null;
}
