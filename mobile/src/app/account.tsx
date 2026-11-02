import { useState } from 'react';
import { View,Platform } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, Card, Dialog, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { pendingOperations, requestSync, loadOfflineStudy } from '@/lib/offline/sync-runtime';
import AsyncStorage from '@react-native-async-storage/async-storage';
export default function AccountScreen(){
 const {account,profile,signOut}=useFoundation();const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [pending,setPending]=useState(0),[discard,setDiscard]=useState(false);
 async function open(){setBusy(true);setError('');try{if(account&&Platform.OS!=='web')await loadOfflineStudy(account.id,await AsyncStorage.getItem(`studypilot.study.v1.${account.id}`));setPending(account?(await pendingOperations(account.id)).length:0);setDiscard(false);setConfirm(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function act(){setBusy(true);setError('');try{await signOut(discard);router.replace('/');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function sync(){if(!account)return;setBusy(true);try{await requestSync(account.id);setPending((await pendingOperations(account.id)).length);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <Screen><PageHeader title="Account and data" back={()=>router.canGoBack()?router.back():router.replace('/settings')}/>
  <View style={{gap:20}}><Card style={{padding:20,gap:15}}><Avatar name={profile?.name??''} size={58} userId={account?.id}/><Txt variant="section">{profile?.name||'Your workspace'}</Txt><Txt variant="muted">Google account · {account?.email}</Txt></Card>
  <Txt variant="section">Where your data lives</Txt><Txt>Changes save on this device first. Until synced, they are not backed up to your account. Uninstalling the app or clearing its storage can lose unsynced work. Sign-out clears your local account records and reminders.</Txt>
  <Button title="Sign out" secondary busy={busy} onPress={()=>void open()}/><Button title="Review legacy data import" secondary onPress={()=>router.push('/migration')}/>
  <Txt variant="section">Account deletion</Txt><Notice>Account deletion is not enabled. Transfer ownership of owned rooms and wait for acceptance, or delete those rooms, before requesting account removal from the operator. No account deletion has been scheduled.</Notice>{!!error&&<Notice error>{error}</Notice>}</View>
  <Dialog visible={confirm} title={discard?'Discard unsynced work?':'Sign out of StudyPilot?'} onClose={()=>{if(!busy)setConfirm(false);}} actions={<View style={{gap:10}}>
    {pending>0&&!discard?<><Notice>{pending} pending changes are saved on this device.</Notice><Button title="Sync now" busy={busy} onPress={()=>void sync()}/><Button title="Review sync status" secondary disabled={busy} onPress={()=>{setConfirm(false);router.push('/sync-status');}}/><Button title="Discard and sign out…" danger disabled={busy} onPress={()=>setDiscard(true)}/></>:<Button title={discard?'Discard local changes and sign out':'Sign out'} danger={discard} busy={busy} onPress={()=>void act()}/>}
    {!!error&&<Notice error>{error}</Notice>}<Button title="Cancel" secondary disabled={busy} onPress={()=>setConfirm(false)}/>
  </View>}>{discard?'Unsynced work will be permanently removed from this device. Changes already received by the server remain in your account.':'Your cloud account remains. Sync pending work before removing the local copy.'}</Dialog></Screen>;
}
