import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { isOnline, loadError, onReconnect } from '@/lib/network';
import { DRAFT_KEPT, OFFLINE_DRAFT, serverError } from '@/lib/network-error';
import { supabase } from '@/lib/supabase';
import { perf } from '@/lib/perf';
import { useRoomSignals } from '@/lib/realtime/room-signals';
import { cacheKey } from './offline-cache';
import { roomCache } from './offline-cache-store';
import { useFoundation } from '../foundation/provider';
import { useRooms } from './provider';
import type { Message } from './collaboration';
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
    /** Last loaded messages per room, in memory only, so reopening a chat paints at once. Cleared like drafts and on background. */
    recentMessages: (room: string) => Message[] | undefined;
    rememberMessages: (room: string, items: Message[]) => void;
};
const Context = createContext<Collaboration | null>(null);
export function CollaborationProvider({ children }: {
    children: ReactNode;
}) {
    const { account } = useFoundation();
    return <Owned key={account?.id ?? 'none'} owner={account?.id ?? ''}>{children}</Owned>;
}
function Owned({ children, owner }: {
    children: ReactNode;
    owner: string;
}) {
    const { available, rooms, ready, refresh } = useRooms(), alive = useRef(true), drafts = useRef<Collaboration['drafts']['current']>({}), messages = useRef<Record<string, Message[]>>({});
    const recentMessages = useCallback((room: string) => messages.current[room], []);
    const rememberMessages = useCallback((room: string, items: Message[]) => { if (!alive.current || (AppState.currentState !== 'active' && AppState.currentState !== null)) return; if (items.length) messages.current[room] = items; else delete messages.current[room]; }, []);
    useEffect(() => { alive.current = true; return () => { alive.current = false; drafts.current = {}; messages.current = {}; }; }, []);
    // Collaboration content is never kept while the app is in the background.
    useEffect(() => { const subscription = AppState.addEventListener('change', state => { if (state !== 'active') messages.current = {}; }); return () => subscription.remove(); }, []);
    useEffect(() => { if (ready)
        for (const store of [drafts.current, messages.current])
            for (const id of Object.keys(store))
                if (!rooms.some(r => r.id === id))
                    delete store[id]; }, [rooms, ready]);
    const request = useCallback(async <T,>(action: string, args: Record<string, unknown> = {}): Promise<T> => {
        if (!supabase || !available || !alive.current)
            throw new Error('Connect a Google account to use room collaboration.');
        // Offline, room reads come from the encrypted copy of their last successful load.
        const key = owner ? cacheKey(action, args) : null, cache = owner ? roomCache(owner) : null;
        const saved = async () => { const hit = key && cache ? await cache.get<T>(key) : undefined; if (hit !== undefined) perf.record(`rpc:collaboration:${action}`, 0, 'cached'); return hit; };
        const online = await perf.time('rpc:collaboration:network-check', () => isOnline());
        if (!online) {
            if (action === 'message-states') return [] as T;
            const hit = await saved();
            if (hit !== undefined && alive.current) return hit;
            throw new Error(OFFLINE_DRAFT);
        }
        if (!alive.current)
            throw new Error('Your account changed.');
        const details=['react','reactions','pin-resource','save-reminder','reminder-status'].includes(action);
        const client = supabase;
        const { data, error, status } = await perf.time(`rpc:collaboration:${action}`, async () => await client.rpc(details?'mobile_room_details':'mobile_collaboration_api', { action, args }), r => r.error ? `error ${r.error.code}` : 'ok');
        if (!alive.current)
            throw new Error('Your account changed.');
        // No error code means the request never reached the server (network dropped mid-call).
        if (error && !error.code) {
            const hit = await saved();
            if (hit !== undefined && alive.current) return hit;
        }
        if (error) {
            if(['PGRST202','PGRST205','42883','42P01'].includes(error.code))throw new Error('Project collaboration needs a server update. Your draft is kept here. Please retry after the update.');
            if (['42501', '28000', 'PGRST301'].includes(error.code)) {
                if (typeof args.room === 'string') {
                    delete drafts.current[args.room];
                    delete messages.current[args.room];
                    void cache?.dropRoom(args.room);
                }
                void refresh();
            }
            throw Object.assign(serverError(error, status, ['42501', '28000', '22023', '40001', 'P0002'].includes(error.code) ? error.message : 'This room could not save or load that. Try again later.', DRAFT_KEPT), { code: error.code });
        }
        if (key && cache) void cache.set(key, data);
        return data as T;
    }, [available, refresh, owner]);
    return <Context.Provider value={{ request, drafts, recentMessages, rememberMessages, setDraft: (room, draft) => { drafts.current[room] = draft; } }}>{children}</Context.Provider>;
}
export function useCollaboration() { const value = useContext(Context); if (!value)
    throw new Error('CollaborationProvider missing'); return value; }
const collectionSignal: Record<string, string> = { resources: 'mobile_room_resources', reminders: 'mobile_room_reminders' };
export function useRoomCollection<T>(room: string, action: string) {
    const { request } = useCollaboration(), { rooms } = useRooms(), allowed = rooms.some(r => r.id === room);
    const [items, setItems] = useState<T[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [version, setVersion] = useState(0);
    const [hasMore,setHasMore]=useState(false),[loadingMore,setLoadingMore]=useState(false);
    const moreBusy=useRef(false);
    useRoomSignals(allowed ? [room] : [], ['subscribed', collectionSignal[action] ?? action], () => setVersion(v => v + 1));
    useEffect(() => {
        let alive = true, busy = false;
        async function load() {
            if (busy || !alive) return;
            if (!allowed) { setItems([]);setHasMore(false);setLoading(false);return; }
            busy = true;
            try {
                const value = await request<T[]>(action, { room });
                if (alive) { setItems(value);setHasMore(action==='resources'&&value.length===50);setError(''); }
            } catch (e) {
                if (alive) { setItems([]);setHasMore(false);setError(loadError(e)); }
            } finally { busy = false; if (alive) setLoading(false); }
        }
        void load();
        const timer = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null) void load(); }, 30000);
        const subscription = AppState.addEventListener('change', state => { if (state === 'active') void load(); else {setItems([]);setHasMore(false);} });
        const back = onReconnect(() => void load());
        return () => { alive = false; clearInterval(timer); subscription.remove(); back(); };
    }, [room, action, allowed, request, version]);
    async function loadMore(){
        if(action!=='resources'||!allowed||!hasMore||moreBusy.current||!items.length)return;
        moreBusy.current=true;setLoadingMore(true);
        const last=items[items.length-1] as {id:string;at:string};
        try{const page=await request<T[]>(action,{room,beforeAt:last.at,beforeId:last.id});
            setItems(current=>[...current,...page.filter(row=>!current.some(item=>(item as {id:string}).id===(row as {id:string}).id))]);
            setHasMore(page.length===50);setError('');
        }catch(e){setError((e as Error).message);}finally{moreBusy.current=false;setLoadingMore(false);}
    }
    return { items: allowed ? items : [], error, loading, hasMore, loadingMore, loadMore, refresh: () => setVersion(v => v + 1) };
}
