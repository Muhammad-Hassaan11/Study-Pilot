import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { useFoundation } from '@/features/foundation/provider';
import { supabase } from '@/lib/supabase';
import { getSyncState, requestSync, stopSync, subscribeSync } from './sync-runtime';

export function OfflineSyncLifecycle(){
  const {account}=useFoundation();
  const owner=account?.kind==='google'?account.id:'';
  useEffect(()=>{
    if(Platform.OS==='web'||!owner)return;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const run=()=>{if(AppState.currentState==='active')void requestSync(owner);};
    const unsubscribe=subscribeSync(next=>{
      if(timer)clearTimeout(timer);
      if(next.retryAt && AppState.currentState==='active')timer=setTimeout(run,Math.max(1000,next.retryAt-Date.now()));
    });
    const app=AppState.addEventListener('change',status=>{if(timer)clearTimeout(timer);if(status==='active')run();});
    const network=addNetworkStateListener(value=>{if(value.isConnected!==false&&value.isInternetReachable!==false)run();});
    const auth=supabase?.auth.onAuthStateChange(event=>{
      if(event==='TOKEN_REFRESHED')setTimeout(run,0);
    });
    // Recover even if the OS misses a reconnect event or startup failed.
    const recovery=setInterval(()=>{
      const state=getSyncState();
      if(state.pending && ['offline','error','protocol'].includes(state.status))run();
    },60_000);
    run();
    return()=>{clearInterval(recovery);if(timer)clearTimeout(timer);unsubscribe();app.remove();network.remove();auth?.data.subscription.unsubscribe();stopSync();};
  },[owner]);
  return null;
}
