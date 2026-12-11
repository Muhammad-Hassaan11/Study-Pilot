import { useState } from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button, Dialog, Notice } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { pendingOperations, requestSync, loadOfflineStudy } from '@/lib/offline/sync-runtime';

// Sign-out entry point (moved unchanged from the Account and data screen) so Settings and Account share
// the exact same flow, including the unsynced-changes warning.
export function SignOutButton(){
 const {account,signOut}=useFoundation();const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [pending,setPending]=useState(0),[discard,setDiscard]=useState(false);
 async function open(){setBusy(true);setError('');try{if(account&&Platform.OS!=='web')await loadOfflineStudy(account.id,await AsyncStorage.getItem(`studypilot.study.v1.${account.id}`));setPending(account?(await pendingOperations(account.id)).length:0);setDiscard(false);setConfirm(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function act(){setBusy(true);setError('');try{await signOut(discard);router.replace('/');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function sync(){if(!account)return;setBusy(true);try{await requestSync(account.id);setPending((await pendingOperations(account.id)).length);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <>
  <Button title="Sign out" secondary busy={busy} onPress={()=>void open()}/>{!confirm&&!!error&&<Notice error>{error}</Notice>}
  <Dialog visible={confirm} title={discard?'Discard unsynced work?':'Sign out of Kaivo?'} onClose={()=>{if(!busy)setConfirm(false);}} actions={<View style={{gap:10}}>
    {pending>0&&!discard?<><Notice>{pending} pending changes are saved on this device.</Notice><Button title="Sync now" busy={busy} onPress={()=>void sync()}/><Button title="Review sync status" secondary disabled={busy} onPress={()=>{setConfirm(false);router.push('/sync-status');}}/><Button title="Discard and sign out…" danger disabled={busy} onPress={()=>setDiscard(true)}/></>:<Button title={discard?'Discard local changes and sign out':'Sign out'} danger={discard} busy={busy} onPress={()=>void act()}/>}
    {!!error&&<Notice error>{error}</Notice>}<Button title="Cancel" secondary disabled={busy} onPress={()=>setConfirm(false)}/>
  </View>}>{discard?'Unsynced work will be permanently removed from this device. Changes already received by the server remain in your account.':'Your cloud account remains. Sync pending work before removing the local copy.'}</Dialog>
 </>;
}
