import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { randomUUID } from 'expo-crypto';
import { useFoundation } from '@/features/foundation/provider';
import { readPrivate, writePrivate } from '@/features/writing/private-storage';
import {
  emptyWellness,
  parseWellness,
  serializeWellness,
  sortedSessions,
  upsertSession,
  removeSession,
  patchNote,
  validateDraft,
  upsertMood,
  moodFor,
  todayDate,
  type DailyMood,
  type Feeling,
  type SessionDraft,
  type WellnessStore,
  type WorkoutExercise,
  type WorkoutSession,
} from './model';
import type { CatalogEntry } from './catalog';

export type WorkoutDraft = {
  exercises: CatalogEntry[];
  startedAt: number;
} | null;



type Value = {
  ready: boolean;
  error: string;
  sessions: WorkoutSession[];
  todayMood: DailyMood | undefined;
  draft: WorkoutDraft;
  startDraft: () => void;
  setDraftExercises: (exercises: CatalogEntry[]) => void;
  clearDraft: () => void;
  getSession: (id: string) => WorkoutSession | undefined;
  createSession: (draft: SessionDraft) => Promise<WorkoutSession>;
  updateNote: (id: string, note: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  setTodayMood: (feeling: Feeling, note?: string) => Promise<void>;
};

const Context = createContext<Value | null>(null);

const storageKey = (owner: string) => `studypilot.wellness.v1.${owner}`;

export function WellnessProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  const owner = account?.kind === 'google' ? account.id : '';
  return <Owned key={account?.id ?? 'none'} owner={owner}>{children}</Owned>;
}

function Owned({ owner, children }: { owner: string; children: ReactNode }) {
  const [store, setStore] = useState<WellnessStore>(() => emptyWellness(owner));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<WorkoutDraft>(null);
  const current = useRef(store);
  const alive = useRef(true);
  const tail = useRef<Promise<unknown>>(Promise.resolve());

  const persist = useCallback(
    (change: (s: WellnessStore) => WellnessStore) => {
      const work = tail.current.then(async () => {
        if (!alive.current) throw new Error('Account changed.');
        const next = change(current.current);
        if (owner) await writePrivate(owner, storageKey(owner), serializeWellness(next));
        current.current = next;
        if (alive.current) setStore(next);
      });
      tail.current = work.catch(() => {});
      return work;
    },
    [owner],
  );

  useEffect(() => {
    alive.current = true;
    if (!owner) {
      current.current = emptyWellness(owner);
      setStore(current.current);
      setReady(true);
      return () => {
        alive.current = false;
      };
    }
    void readPrivate(owner, storageKey(owner))
      .then((raw) => {
        if (!alive.current) return;
        current.current = parseWellness(raw, owner);
        setStore(current.current);
        setReady(true);
      })
      .catch(() => {
        if (alive.current) setError('Your saved workouts could not be opened. Stored data has not been changed.');
      });
    return () => {
      alive.current = false;
    };
  }, [owner]);

  const startDraft = useCallback(() => {
    setDraft({ exercises: [], startedAt: Date.now() });
  }, []);
  const setDraftExercises = useCallback((exercises: CatalogEntry[]) => {
    setDraft((prior) => ({
      exercises,
      startedAt: prior?.startedAt ?? Date.now(),
    }));
  }, []);
  const clearDraft = useCallback(() => setDraft(null), []);

  const getSession = useCallback(
    (id: string) => current.current.sessions.find((s) => s.id === id),
    [],
  );

  const createSession = useCallback(
    async (sessionDraft: SessionDraft) => {
      if (!owner) throw new Error('Sign in to save workouts.');
      validateDraft(sessionDraft);
      const now = Date.now();
      const session: WorkoutSession = {
        id: randomUUID(),
        owner,
        startedAt: sessionDraft.startedAt,
        feeling: sessionDraft.feeling,
        note: sessionDraft.note,
        exercises: sessionDraft.exercises.map<WorkoutExercise>((entry, index) => ({
          id: randomUUID(),
          catalogId: entry.catalogId,
          name: entry.name,
          group: entry.group,
          sets: entry.sets ?? 3,
          reps: entry.reps ?? 8,
          position: index,
        })),
        createdAt: now,
        updatedAt: now,
      };
      await persist((s) => upsertSession(s, session));
      return session;
    },
    [owner, persist],
  );

  const updateNote = useCallback(
    async (id: string, note: string) => {
      if (note.length > 2000) throw new Error('Keep the note under 2,000 characters.');
      await persist((s) => patchNote(s, id, note));
    },
    [persist],
  );

  const deleteSession = useCallback(
    async (id: string) => {
      await persist((s) => removeSession(s, id));
    },
    [persist],
  );

  const setTodayMood = useCallback(
    async (feeling: Feeling, note = '') => {
      await persist((s) =>
        upsertMood(s, { date: todayDate(), feeling, note, updatedAt: Date.now() }),
      );
    },
    [persist],
  );

  const todayMood = moodFor(store, todayDate());

  return (
    <Context.Provider
      value={{
        ready,
        error,
        sessions: sortedSessions(store),
        todayMood,
        draft,
        startDraft,
        setDraftExercises,
        clearDraft,
        getSession,
        createSession,
        updateNote,
        deleteSession,
        setTodayMood,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useWellness(): Value {
  const value = useContext(Context);
  if (!value) throw new Error('WellnessProvider missing');
  return value;
}
