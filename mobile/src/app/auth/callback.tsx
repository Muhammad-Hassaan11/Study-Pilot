import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, Notice, Screen, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { isNetworkError, UNREACHABLE } from '@/lib/network-error';
import { useFoundation } from '@/features/foundation/provider';
import { takePendingInvite } from '@/features/rooms/invitation';

export default function AuthCallback(){
  const params=useLocalSearchParams<{code?:string;error?:string;error_description?:string}>();
  const [error,setError]=useState('');const ran=useRef(false);const {refresh,needsSteps,signedIn}=useFoundation();
  useEffect(()=>{
    if(ran.current)return;ran.current=true;
    async function complete(){
      if(params.error){setError('Google sign-in did not finish. Your existing workspace is preserved. If this Google account already belongs to another student account, no accounts have been merged.');return;}
      if(!supabase||typeof params.code!=='string'){setError('This sign-in link is incomplete or expired. Please return and try again.');return;}
      const result=await supabase.auth.exchangeCodeForSession(params.code);
      if(result.error){setError(isNetworkError(result.error)?UNREACHABLE:'This sign-in link could not be verified. Please return and try again.');return;}
      await refresh();
      // A new account answers the first-run steps first. The invite waits for their end.
      if(needsSteps()||!signedIn()){router.replace('/');return;}
      const invite=await takePendingInvite();router.replace(invite?{pathname:'/join-room',params:{token:invite}}:'/overview');
    }
    void complete();
  },[params,refresh,needsSteps,signedIn]);
  return <Screen><View style={{flex:1,justifyContent:'center',gap:20}}><Txt variant="title">{error?'Let’s try again.':'Opening your workspace…'}</Txt>{!!error&&<><Notice error>{error}</Notice><Button title="Return to Kaivo" onPress={()=>router.replace('/')}/></>}</View></Screen>;
}
