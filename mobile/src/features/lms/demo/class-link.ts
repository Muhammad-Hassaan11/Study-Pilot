// The only LMS file that may use the network (spec 031, Task 9). A test checks it. It calls the four functions of the
// class code and nothing else. What they send and answer, and the rules of a call, are in class-wire.ts.
import { getNetworkStateAsync } from 'expo-network';
import { isNetworkError } from '@/lib/network-error';
import { supabase } from '@/lib/supabase';
import { hasConnection } from './class-poll.ts';
import { createCall, createLink, type ClassLink } from './class-wire.ts';

export const classOnline = (): Promise<boolean> => getNetworkStateAsync().then(hasConnection, () => true);

/** Calls for one account. */
export const linkFor = (owner: string): ClassLink => {
  const client = supabase;
  if (!client) return createLink(async () => ({ data: null, error: { unreachable: true } }));
  return createLink(createCall({
    owner, ms: 15_000, isNetworkError,
    session: async () => { const { data, error } = await client.auth.getSession(); return { owner: data.session?.user.id ?? null, error }; },
    rpc: async (name, args, stop) => client.rpc(name, args).abortSignal(stop),
  }));
};
