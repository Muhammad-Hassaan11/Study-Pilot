import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useFoundation } from '@/features/foundation/provider';
import { onReconnect } from '@/lib/network';
import { supabase } from '@/lib/supabase';
import { markSync } from './sync-health';
import { plannerFailing } from './sync-retry';
import { getSyncState, requestSync, stopSync, subscribeSync } from './sync-runtime';

export function OfflineSyncLifecycle(){
  const {account}=useFoundation();
  const owner=account?.kind==='google'?account.id:'';
  useEffect(()=>{
    if(Platform.OS==='web'||!owner)return;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const run=(retryNow=false)=>{if(AppState.currentState==='active')void requestSync(owner,retryNow);};
    const unsubscribe=subscribeSync(next=>{
      if(timer)clearTimeout(timer);
      void markSync(owner,'planner',plannerFailing(next));
      if(next.retryAt && AppState.currentState==='active')timer=setTimeout(()=>run(),Math.max(1000,next.retryAt-Date.now()));
    });
    const app=AppState.addEventListener('change',status=>{if(timer)clearTimeout(timer);if(status==='active')run();});
    const network=onReconnect(()=>run(true));
    const auth=supabase?.auth.onAuthStateChange(event=>{
      if(event==='TOKEN_REFRESHED')setTimeout(()=>run(),0);
    });
    // Recover even if the OS misses a reconnect event or startup failed.
    const recovery=setInterval(()=>{
      const state=getSyncState();
      // A retry that is already planned keeps its own time.
      if(state.pending && !(state.retryAt && state.retryAt>Date.now()) && ['offline','error','protocol'].includes(state.status))run();
    },60_000);
    run();
    return()=>{clearInterval(recovery);if(timer)clearTimeout(timer);unsubscribe();app.remove();network();auth?.data.subscription.unsubscribe();stopSync();};
  },[owner]);
  return null;
}
