import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Dialog, Notice } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { useNotesPassive } from '@/features/notes/provider';
import { useJournalPassive } from '@/features/journal/provider';
import { useCareerPassive } from '@/features/career/provider';
import { requestSync } from '@/lib/offline/sync-runtime';
import { describeUnsynced, syncNow, type Unsynced } from '@/lib/offline/unsynced';
import { unsyncedWork } from './unsynced';

// Sign-out entry point (moved unchanged from the Account and data screen) so Settings and Account share
// the exact same flow, including the unsynced-changes warning.
// `trigger` draws another control in place of the button (the first-run steps use their Back).
export function SignOutButton({trigger}:{trigger?:(open:()=>void)=>ReactNode}={}){
 const {account,signOut}=useFoundation();const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [work,setWork]=useState<Unsynced[]>([]),[discard,setDiscard]=useState(false);
 const notes=useNotesPassive(),journal=useJournalPassive(),careers=useCareerPassive();
 async function open(){setBusy(true);setError('');try{setWork(account?await unsyncedWork(account.id):[]);setDiscard(false);setConfirm(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function act(){setBusy(true);setError('');try{await signOut(discard);router.replace('/');}catch(e){const left=account&&!discard?await unsyncedWork(account.id):[];if(left.length)setWork(left);else setError((e as Error).message);}finally{setBusy(false);}}
 async function sync(){if(!account)return;setBusy(true);setError('');try{await syncNow(account.id,requestSync,[notes?.refresh,journal?.retry,careers?.refresh]);setWork(await unsyncedWork(account.id));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const waiting=work.some(w=>!w.phoneOnly),phoneOnly=work.some(w=>w.phoneOnly);
 return <>
  {trigger?trigger(()=>{if(!busy)void open();}):<Button title="Sign out" secondary busy={busy} onPress={()=>void open()}/>}{!confirm&&!!error&&<Notice error>{error}</Notice>}
  <Dialog visible={confirm} title={discard?(phoneOnly?'Delete this work for good?':'Discard unsynced work?'):'Sign out of Kaivo?'} onClose={()=>{if(!busy)setConfirm(false);}} actions={<View style={{gap:10}}>
    {work.length>0&&<Notice>{describeUnsynced(work)}</Notice>}
    {work.length>0&&!discard?<>{waiting&&<><Button title="Sync now" busy={busy} onPress={()=>void sync()}/><Button title="Review sync status" secondary disabled={busy} onPress={()=>{setConfirm(false);router.push('/sync-status');}}/></>}<Button title="Discard and sign out…" danger disabled={busy} onPress={()=>setDiscard(true)}/></>:<Button title={discard?'Discard local changes and sign out':'Sign out'} danger={discard} busy={busy} onPress={()=>void act()}/>}
    {!!error&&<Notice error>{error}</Notice>}<Button title="Cancel" secondary disabled={busy} onPress={()=>setConfirm(false)}/>
  </View>}>{discard?'Unsynced work will be permanently removed from this device. Changes already received by the server remain in your account.':waiting?'Your cloud account remains. Sync pending work before removing the local copy.':phoneOnly?'Some of your work is not stored in your account.':'Your cloud account remains.'}</Dialog>
 </>;
}
