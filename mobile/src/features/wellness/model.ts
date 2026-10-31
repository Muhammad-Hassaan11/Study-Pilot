import type { MuscleGroup } from './catalog';

export type Feeling = 'great' | 'good' | 'okay' | 'low' | 'tired';
export const FEELINGS: Feeling[] = ['great', 'good', 'okay', 'low', 'tired'];

export type WorkoutExercise = {
  id: string;
  catalogId: string;
  name: string;
  group: MuscleGroup;
  sets: number;
  reps: number;
  position: number;
};

export type WorkoutSession = {
  id: string;
  owner: string;
  startedAt: number;
  feeling: Feeling;
  note: string;
  exercises: WorkoutExercise[];
  createdAt: number;
  updatedAt: number;
};

export type DailyMood = { date: string; feeling: Feeling; note: string; updatedAt: number };

export type WellnessStore = {
  owner: string;
  sessions: WorkoutSession[];
  moods: DailyMood[];
};

export const emptyWellness = (owner: string): WellnessStore => ({ owner, sessions: [], moods: [] });

export function parseWellness(raw: string | null, owner: string): WellnessStore {
  if (!raw) return emptyWellness(owner);
  const value = JSON.parse(raw) as Partial<WellnessStore> & { owner: string };
  if (value.owner !== owner || !Array.isArray(value.sessions)) {
    throw new Error('Your saved workouts could not be read. They have not been changed.');
  }
  return { owner, sessions: value.sessions, moods: Array.isArray(value.moods) ? value.moods : [] };
}

export function serializeWellness(store: WellnessStore): string {
  return JSON.stringify(store);
}

export type SessionDraft = {
  startedAt: number;
  feeling: Feeling;
  note: string;
  exercises: Omit<WorkoutExercise, 'id' | 'position'>[];
};

export function validateDraft(draft: SessionDraft) {
  if (!FEELINGS.includes(draft.feeling)) throw new Error('Pick how you felt before saving the workout.');
  if (!draft.exercises.length) throw new Error('Add at least one exercise before saving.');
  if (draft.note.length > 2000) throw new Error('Keep the note under 2,000 characters.');
}

export function upsertMood(store: WellnessStore, mood: DailyMood): WellnessStore {
  return { ...store, moods: [...store.moods.filter((m) => m.date !== mood.date), mood] };
}

export function moodFor(store: WellnessStore, date: string): DailyMood | undefined {
  return store.moods.find((m) => m.date === date);
}

export function todayDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function sortedSessions(store: WellnessStore): WorkoutSession[] {
  return [...store.sessions].sort((a, b) => b.startedAt - a.startedAt);
}

export function upsertSession(store: WellnessStore, session: WorkoutSession): WellnessStore {
  return {
    ...store,
    sessions: [...store.sessions.filter((s) => s.id !== session.id), session],
  };
}

export function removeSession(store: WellnessStore, id: string): WellnessStore {
  return { ...store, sessions: store.sessions.filter((s) => s.id !== id) };
}

export function patchNote(store: WellnessStore, id: string, note: string): WellnessStore {
  return {
    ...store,
    sessions: store.sessions.map((s) =>
      s.id === id ? { ...s, note, updatedAt: Date.now() } : s,
    ),
  };
}
