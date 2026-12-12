import AsyncStorage from '@react-native-async-storage/async-storage';
import { roomCacheKey, roomDraftKey, roomAccessDenied, parseRoomCache, parseRoomDraft, type LocalRoomDraft } from './local-model';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { isOnline, loadError, onReconnect } from '@/lib/network';
import { DRAFT_KEPT, OFFLINE_DRAFT, serverError } from '@/lib/network-error';
import { supabase } from '@/lib/supabase';
import { useRoomSignals } from '@/lib/realtime/room-signals';
import { cacheKey } from './offline-cache';
import { roomCache } from './offline-cache-store';
import { useFoundation } from '../foundation/provider';
import type { Room } from './model';

type State = { rooms: Room[]; loading: boolean; ready: boolean; error: string };
type Rooms = State & { cached: boolean; draft: LocalRoomDraft | null; localReady: boolean; storageError: string; saveDraft: (draft: LocalRoomDraft) => Promise<void>; clearDraft: () => Promise<void>; available: boolean; refresh: () => Promise<void>; request: <T>(action: string, args?: Record<string, unknown>) => Promise<T> };
const Context = createContext<Rooms | null>(null);
export function RoomsProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  return <OwnedRooms key={account?.id ?? 'signed-out'} owner={account?.id ?? ''} available={!!account && account.kind !== 'device' && !!supabase}>{children}</OwnedRooms>;
}
function OwnedRooms({ owner, available, children }: { owner: string; available: boolean; children: ReactNode }) {
  const [state, setState] = useState<State>({ rooms: [], loading: available, ready: false, error: '' });
  const [cached,setCached]=useState(false),[draft,setDraft]=useState<LocalRoomDraft|null>(null),[localReady,setLocalReady]=useState(false),[storageError,setStorageError]=useState('');
  const storageQueue=useRef(Promise.resolve());
  const writeLocal=useCallback((work:()=>Promise<void>)=>{const next=storageQueue.current.then(()=>{if(!alive.current)throw new Error('Your account changed.');return work();});storageQueue.current=next.catch(()=>{});return next;},[]);
  const saveDraft=useCallback(async(value:LocalRoomDraft)=>{try{await writeLocal(()=>AsyncStorage.setItem(roomDraftKey(owner),JSON.stringify(value)));if(alive.current){setDraft(value);setStorageError('');}}catch{if(alive.current)setStorageError('Draft could not be saved on this device. Try saving again.');throw new Error('Draft could not be saved on this device.');}},[owner,writeLocal]);
  const clearDraft=useCallback(async()=>{await writeLocal(()=>AsyncStorage.removeItem(roomDraftKey(owner)));if(alive.current)setDraft(null);},[owner,writeLocal]);
  const alive = useRef(true), sequence = useRef(0), refreshing = useRef(false);
  const request = useCallback(async <T,>(action: string, args: Record<string, unknown> = {}): Promise<T> => {
    if (!available || !supabase || !alive.current) throw new Error('Private rooms require a connected Google account.');
    const cache=roomCache(owner),key=cacheKey(action,args);
    // The list has its own cached-first load below; activity is served from cache when offline.
    const saved=async()=>action==='activity'&&key?cache.get<T>(key):undefined;
    if (['create','join','task','activity'].includes(action)) {
      if(!(await isOnline())){
        const hit=await saved();if(hit!==undefined&&alive.current)return hit;
        throw new Error(OFFLINE_DRAFT);
      }
      if(!alive.current)throw new Error('Your account changed. Reopen Rooms.');
    }
    const { data, error, status } = await supabase.rpc('mobile_rooms_api', { action, args });
    if (!alive.current) throw new Error('Your account changed. Reopen Rooms.');
    if (error && !error.code) { const hit=await saved(); if(hit!==undefined&&alive.current)return hit; }
    if (error) {
      if (roomAccessDenied(error.code)) {
        setCached(false);
        sequence.current++;
        setState({ rooms: [], ready: false, loading: false, error: 'Access ended. Reload Rooms or sign in again.' });
        await cache.keepRooms([]);await cache.set('list',[]);
        await writeLocal(()=>AsyncStorage.removeItem(roomCacheKey(owner))).catch(()=>{if(alive.current)setStorageError('Saved previews could not be removed from this device.');});
      }
      throw serverError(error, status, ['42501', '28000', '22023', '40001', 'P0002'].includes(error.code) ? error.message : 'Rooms could not do that. Your draft is kept here. Try again later.', DRAFT_KEPT);
    }
    if (key) void cache.set(key,data);
    return data as T;
  }, [available, owner, writeLocal]);
  const refresh = useCallback(async () => {
    if (!available || refreshing.current || !alive.current) return;
    refreshing.current = true;
    setState(previous=>({...previous,loading:true}));
    const ticket = ++sequence.current;
    try {
      const rooms = await request<Room[]>('list');
      if (alive.current && ticket === sequence.current) {
        setCached(false);setState({ rooms, loading: false, ready: true, error: '' });
        await roomCache(owner).keepRooms(rooms.map(r=>r.id));
      }
    } catch (e) {
      if (alive.current && ticket === sequence.current) {setCached(true);setState(previous=>({ ...previous, loading: false, ready: true, error: loadError(e) }));}
    } finally { refreshing.current = false; }
  }, [available, request, owner]);
  useEffect(() => {
    alive.current = true;
    void (async()=>{
      const values=await AsyncStorage.multiGet([roomCacheKey(owner),roomDraftKey(owner)]);
      // Rooms used to be cached as plain text; move that copy into the encrypted cache once.
      const encrypted=await roomCache(owner).get<unknown>('list');
      const rooms=encrypted!==undefined?parseRoomCache(JSON.stringify(encrypted)):parseRoomCache(values[0][1]);
      if(encrypted===undefined&&values[0][1]){await roomCache(owner).set('list',rooms);await writeLocal(()=>AsyncStorage.removeItem(roomCacheKey(owner)));}
      if(!alive.current)return;
      setDraft(parseRoomDraft(values[1][1]));
      if(sequence.current===0){setCached(rooms.length>0);setState(previous=>({...previous,rooms,ready:rooms.length>0}));}
    })().catch(()=>{if(alive.current)setStorageError('Saved rooms or drafts could not be loaded.');}).finally(()=>{if(alive.current){setLocalReady(true);void refresh();}});
    const interval = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null) void refresh(); }, 30000);
    const listener = AppState.addEventListener('change', status => {
      if (status === 'active') void refresh();

    });
    const back = onReconnect(() => void refresh());
    return () => { alive.current = false; clearInterval(interval); listener.remove(); back(); };
  }, [refresh, owner, writeLocal]);
  useRoomSignals(state.rooms.map(r => r.id), ['mobile_rooms', 'mobile_room_members', 'mobile_room_tasks'], () => { void refresh(); });
  return <Context.Provider value={{ ...state, cached, draft, localReady, storageError, saveDraft, clearDraft, available, request, refresh }}>{children}</Context.Provider>;
}
export function useRooms() {
  const value = useContext(Context);
  if (!value) throw new Error('RoomsProvider is missing.');
  return value;
}
