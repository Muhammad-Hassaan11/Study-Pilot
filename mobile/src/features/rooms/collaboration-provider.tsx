import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { getNetworkStateAsync } from 'expo-network';
import { supabase } from '@/lib/supabase';
import { useFoundation } from '../foundation/provider';
import { useRooms } from './provider';
type ChatDraft = {
    body: string;
    task: string;
    resource: string;
    id: string;
    operation: string;
};
type Collaboration = {
    setDraft: (room: string, draft: ChatDraft) => void;
    request: <T>(action: string, args?: Record<string, unknown>) => Promise<T>;
    drafts: React.MutableRefObject<Record<string, {
        body: string;
        task: string;
        resource: string;
        id: string;
        operation: string;
    }>>;
};
const Context = createContext<Collaboration | null>(null);
export function CollaborationProvider({ children }: {
    children: ReactNode;
}) {
    const { account } = useFoundation();
    return <Owned key={account?.id ?? 'none'}>{children}</Owned>;
}
function Owned({ children }: {
    children: ReactNode;
}) {
    const { available, rooms, ready, refresh } = useRooms(), alive = useRef(true), drafts = useRef<Collaboration['drafts']['current']>({});
    useEffect(() => { alive.current = true; return () => { alive.current = false; drafts.current = {}; }; }, []);
    useEffect(() => { if (ready)
        for (const id of Object.keys(drafts.current))
            if (!rooms.some(r => r.id === id))
                delete drafts.current[id]; }, [rooms, ready]);
    const request = useCallback(async <T,>(action: string, args: Record<string, unknown> = {}): Promise<T> => {
        if (!supabase || !available || !alive.current)
            throw new Error('Connect a Google account to use room collaboration.');
        const network = await getNetworkStateAsync();
        if (network.isConnected === false || network.isInternetReachable === false)
            throw new Error('You are offline. Reconnect and retry; your draft is retained.');
        if (!alive.current)
            throw new Error('Your account changed.');
        const { data, error } = await supabase.rpc('mobile_collaboration_api', { action, args });
        if (!alive.current)
            throw new Error('Your account changed.');
        if (error) {
            if (['42501', '28000', 'PGRST301'].includes(error.code)) {
                if (typeof args.room === 'string')
                    delete drafts.current[args.room];
                void refresh();
            }
            throw new Error(['42501', '28000', '22023', '40001', 'P0002'].includes(error.code) ? error.message : 'Collaboration could not save or load. Check your connection and retry.');
        }
        return data as T;
    }, [available, refresh]);
    return <Context.Provider value={{ request, drafts, setDraft: (room, draft) => { drafts.current[room] = draft; } }}>{children}</Context.Provider>;
}
export function useCollaboration() { const value = useContext(Context); if (!value)
    throw new Error('CollaborationProvider missing'); return value; }
export function useRoomCollection<T>(room: string, action: string) {
    const { request } = useCollaboration(), { rooms } = useRooms(), allowed = rooms.some(r => r.id === room);
    const [items, setItems] = useState<T[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [version, setVersion] = useState(0);
    useEffect(() => {
        let alive = true, busy = false;
        async function load() {
            if (busy || !alive)
                return;
            if (!allowed) {
                setItems([]);
                setLoading(false);
                return;
            }
            busy = true;
            try {
                const value = await request<T[]>(action, { room });
                if (alive) {
                    setItems(value);
                    setError('');
                }
            }
            catch (e) {
                if (alive) {
                    setItems([]);
                    setError((e as Error).message);
                }
            }
            finally {
                busy = false;
                if (alive)
                    setLoading(false);
            }
        }
        void load();
        const timer = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null)
            void load(); }, 30000);
        const subscription = AppState.addEventListener('change', state => { if (state === 'active')
            void load();
        else
            setItems([]); });
        return () => { alive = false; clearInterval(timer); subscription.remove(); };
    }, [room, action, allowed, request, version]);
    return { items: allowed ? items : [], error, loading, refresh: () => setVersion(v => v + 1) };
}
