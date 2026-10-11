import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { getNetworkStateAsync } from 'expo-network';
import { supabase } from '@/lib/supabase';
import { useFoundation } from '../foundation/provider';
import type { Room } from './model';

type State = { rooms: Room[]; loading: boolean; ready: boolean; error: string };
type Rooms = State & { available: boolean; refresh: () => Promise<void>; request: <T>(action: string, args?: Record<string, unknown>) => Promise<T> };
const Context = createContext<Rooms | null>(null);
export function RoomsProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  return <OwnedRooms key={account?.id ?? 'signed-out'} owner={account?.id ?? ''} available={!!account && account.kind !== 'device' && !!supabase}>{children}</OwnedRooms>;
}
function OwnedRooms({ owner, available, children }: { owner: string; available: boolean; children: ReactNode }) {
  const [state, setState] = useState<State>({ rooms: [], loading: available, ready: false, error: '' });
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
      if (error.code === '42501' || error.code === '28000' || error.code === 'PGRST301') {
        sequence.current++;
        setState({ rooms: [], ready: false, loading: false, error: 'Access ended. Reload Rooms or sign in again.' });
      }
      throw new Error(['42501', '28000', '22023', '40001', 'P0002'].includes(error.code) ? error.message : 'Rooms could not connect. Your draft is kept here. Check your connection and retry.');
    }
    return data as T;
  }, [available]);
  const refresh = useCallback(async () => {
    if (!available || refreshing.current || !alive.current) return;
    refreshing.current = true;
    const ticket = ++sequence.current;
    try {
      const rooms = await request<Room[]>('list');
      if (alive.current && ticket === sequence.current) setState({ rooms, loading: false, ready: true, error: '' });
    } catch (e) {
      // Fail closed: private content is not retained when membership cannot be checked.
      if (alive.current && ticket === sequence.current) setState({ rooms: [], loading: false, ready: false, error: (e as Error).message });
    } finally { refreshing.current = false; }
  }, [available, request]);
  useEffect(() => {
    alive.current = true;
    const initial = setTimeout(() => void refresh(), 0);
    const interval = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null) void refresh(); }, 30000);
    const listener = AppState.addEventListener('change', status => {
      if (status === 'active') void refresh();
      else { sequence.current++; setState({ rooms: [], ready: false, loading: true, error: '' }); }
    });
    return () => { alive.current = false; clearTimeout(initial); clearInterval(interval); listener.remove(); };
  }, [refresh, owner]);
  return <Context.Provider value={{ ...state, available, request, refresh }}>{children}</Context.Provider>;
}
export function useRooms() {
  const value = useContext(Context);
  if (!value) throw new Error('RoomsProvider is missing.');
  return value;
}
