import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { useRooms } from '@/features/rooms/provider';
import { inviteToken, type Room } from '@/features/rooms/model';
import { rememberInvite, takePendingInvite } from '@/features/rooms/invitation';
type Preview = { name: string; subject: string; count: number; joined: boolean };
export default function JoinRoom() {
  const { token: param } = useLocalSearchParams<{token?:string}>();
  const foundation = useFoundation(), rooms = useRooms();
  const [input,setInput] = useState(param ?? ''), [preview,setPreview] = useState<Preview | null>(null), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const ticket = useRef(0), working = useRef(false), operation = useRef(randomUUID());
  const token = inviteToken(input);
  useEffect(() => { ticket.current++; }, [foundation.account?.id, token]);
  useEffect(() => () => { ticket.current++; }, []);
  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current=true; setBusy(true); setError('');
    try { await action(); } catch(e) { setError((e as Error).message); }
    finally { working.current=false; setBusy(false); }
  }
  async function inspect() {
    if (!token) { setError('Paste a valid invitation link or code.'); return; }
    const current = ++ticket.current;
    const result = await rooms.request<Preview>('preview',{token});
    if (current===ticket.current) setPreview(result);
  }
  async function join() {
    const room = await rooms.request<Room>('join',{token,operation:operation.current});
    await rooms.refresh(); router.replace({pathname:'/room',params:{id:room.id}});
  }
  async function authenticate(){
    if(token)await rememberInvite(token);
    await foundation.google();
    // Nobody is signed in: closed, or the profile did not load. The invite stays stored, and the app's start opens it.
    if(!foundation.signedIn())return;
    // A new account answers the first-run steps first. The invite waits for their end.
    if(foundation.needsSteps()){router.replace('/');return;}
    const pending=await takePendingInvite();
    if(pending)router.replace({pathname:'/join-room',params:{token:pending}});
  }
  return <Screen><PageHeader title="Join a private room" back={() => foundation.account ? router.replace('/rooms') : router.replace('/')}/><View style={{gap:18}}>
    <Txt variant="muted">An invite lets you preview the room name and subject. You join only when you choose to.</Txt>
    <Field label="Invite link or code" value={input} autoCapitalize="none" editable={!busy} onChangeText={value => {setInput(value);setPreview(null);operation.current=randomUUID();}}/>
    {!foundation.account ? <><Notice>Sign in to preview this invitation. Joining always needs your explicit choice.</Notice><Button needsInternet title="Continue with Google" secondary busy={busy} onPress={()=>void run(()=>authenticate())}/></> : !rooms.available ? <Notice>Private rooms require a verified Google account.</Notice> : <>
      {!foundation.profile?.name.trim() && <Button title="Add your name" secondary onPress={() => router.push({pathname:'/profile',params:{edit:'1'}})}/>}
      <Button needsInternet title="Preview invitation" busy={busy} onPress={() => void run(inspect)}/>
      {preview && <Card style={{padding:18,gap:12}}><Txt variant="section">{preview.name}</Txt><Txt>{preview.subject}</Txt><Txt variant="muted">{preview.count} of 10 places filled</Txt><Button needsInternet title={preview.joined?'Open joined room':'Join room'} busy={busy} disabled={!foundation.profile?.name.trim() || (!preview.joined && preview.count>=10)} onPress={() => void run(join)}/>{preview.count>=10&&!preview.joined&&<Notice>This room is full.</Notice>}</Card>}
    </>}{!!error&&<Notice error>{error}</Notice>}
  </View></Screen>;
}
