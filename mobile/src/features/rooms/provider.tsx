import AsyncStorage from '@react-native-async-storage/async-storage';
import { roomCacheKey, roomDraftKey, roomAccessDenied, parseRoomCache, parseRoomDraft, type LocalRoomDraft } from './local-model';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { getNetworkStateAsync } from 'expo-network';
import { supabase } from '@/lib/supabase';
import { useRoomSignals } from '@/lib/realtime/room-signals';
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
    if (['create','join','task'].includes(action)) {
      const network=await getNetworkStateAsync();
      if(network.isConnected===false||network.isInternetReachable===false)throw new Error('You are offline. Your draft is kept here; reconnect before saving.');
      if(!alive.current)throw new Error('Your account changed. Reopen Rooms.');
    }
    const { data, error } = await supabase.rpc('mobile_rooms_api', { action, args });
    if (!alive.current) throw new Error('Your account changed. Reopen Rooms.');
    if (error) {
      if (roomAccessDenied(error.code)) {
        setCached(false);
        sequence.current++;
        setState({ rooms: [], ready: false, loading: false, error: 'Access ended. Reload Rooms or sign in again.' });
        await writeLocal(()=>AsyncStorage.removeItem(roomCacheKey(owner))).catch(()=>{if(alive.current)setStorageError('Saved previews could not be removed from this device.');});
      }
      throw new Error(['42501', '28000', '22023', '40001', 'P0002'].includes(error.code) ? error.message : 'Rooms could not connect. Your draft is kept here. Check your connection and retry.');
    }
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
        await writeLocal(()=>AsyncStorage.setItem(roomCacheKey(owner),JSON.stringify(rooms))).catch(()=>{if(alive.current)setStorageError('Room previews could not be saved for offline use.');});
      }
    } catch (e) {
      if (alive.current && ticket === sequence.current) {setCached(true);setState(previous=>({ ...previous, loading: false, ready: true, error: (e as Error).message }));}
    } finally { refreshing.current = false; }
  }, [available, request, owner, writeLocal]);
  useEffect(() => {
    alive.current = true;
    void AsyncStorage.multiGet([roomCacheKey(owner),roomDraftKey(owner)]).then(values=>{
      if(!alive.current)return;
      setDraft(parseRoomDraft(values[1][1]));
      if(sequence.current===0){const rooms=parseRoomCache(values[0][1]);setCached(rooms.length>0);setState(previous=>({...previous,rooms,ready:rooms.length>0}));}
    }).catch(()=>{if(alive.current)setStorageError('Saved rooms or drafts could not be loaded.');}).finally(()=>{if(alive.current){setLocalReady(true);void refresh();}});
    const interval = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null) void refresh(); }, 30000);
    const listener = AppState.addEventListener('change', status => {
      if (status === 'active') void refresh();

    });
    return () => { alive.current = false; clearInterval(interval); listener.remove(); };
  }, [refresh, owner]);
  useRoomSignals(state.rooms.map(r => r.id), ['mobile_rooms', 'mobile_room_members', 'mobile_room_tasks'], () => { void refresh(); });
  return <Context.Provider value={{ ...state, cached, draft, localReady, storageError, saveDraft, clearDraft, available, request, refresh }}>{children}</Context.Provider>;
}
export function useRooms() {
  const value = useContext(Context);
  if (!value) throw new Error('RoomsProvider is missing.');
  return value;
}
