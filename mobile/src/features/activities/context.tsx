import {
  useCallback,
  useContext,
  createContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from 'react';
import { View, Text, AppState } from 'react-native';
import { useFoundation } from '../foundation/provider';
import { read, subscribe, update } from './storage';
import { stopTracking } from './tracker';
import { type Book } from './model';
import { Action, Page } from './ui';
function useStateFor(owner: string) {
  const [book, setBook] = useState<Book | null>(null),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  const lock = useRef(false);
  const reload = useCallback(async () => {
    try {
      setBook(await read(owner));
      setError('');
    } catch {
      setError('Unable to open activities on this device.');
    }
  }, [owner]);
  useEffect(() => {
    let active = true,
      changed = false;
    const off = subscribe((id, b) => {
      if (id === owner) {
        changed = true;
        setBook(b);
      }
    });
    void read(owner)
      .then((b) => {
        if (active && !changed) setBook(b);
      })
      .catch(() => {
        if (active) setError('Unable to open activities on this device.');
      });
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') void reload();
    });
    return () => {
      active = false;
      off();
      listener.remove();
    };
  }, [owner, reload]);
  const run = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Action failed. Please try again.',
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  return {
    owner,
    book,
    error,
    setError,
    run,
    pending,
    reload,
    change: (fn: (b: Book) => Book) => update(owner, fn),
  };
}
const Context = createContext<ReturnType<typeof useStateFor> | null>(null);
function Owned({ owner, children }: { owner: string; children: ReactNode }) {
  const state = useStateFor(owner);
  return (
    <Context.Provider value={state}>
      <View style={{ flex: 1 }}>
        {!!state.error && (
          <Text
            accessibilityRole="alert"
            onPress={() => state.setError('')}
            style={{ padding: 12, backgroundColor: '#ffe6c7' }}
          >
            {state.error}
          </Text>
        )}
        {state.book ? (
          children
        ) : (
          <Page bar="Activities">
            {state.error ? (
              <Action title="Try again" onPress={state.reload} />
            ) : (
              <Text>Opening activities…</Text>
            )}
          </Page>
        )}
      </View>
    </Context.Provider>
  );
}
export function ActivitiesProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  return account?.kind === 'google' ? (
    <Owned key={account.id} owner={account.id}>
      {children}
    </Owned>
  ) : null;
}
export function useActivities() {
  const c = useContext(Context);
  if (!c || !c.book) throw Error('Activity store unavailable');
  return { ...c, book: c.book };
}
export function AccountTrackerGuard() {
  const { account, loading } = useFoundation();
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (loading) return;
    const id = account?.id ?? '';
    if (prev.current !== null && prev.current !== id)
      void stopTracking().catch(() => {});
    prev.current = id;
  }, [account?.id, loading]);
  return null;
}
