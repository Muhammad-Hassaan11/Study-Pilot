import { useOffline } from '@/lib/network';
import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { useRooms } from '@/features/rooms/provider';
import { TimeFields, RoomsNotice } from '@/features/rooms/components';
import { validateRoom, type Room, type RoomDraft } from '@/features/rooms/model';
import { resolveLocal } from '@/features/planner/time';
import { useDraftGuard } from '@/features/courses/components';
const SAVED_LOCALLY='Draft saved on this device. Create the room when you are ready.';
export default function RoomEditor() {
  const {account}=useFoundation(),rooms=useRooms();
  if(!rooms.localReady)return <Screen><Txt>Loading saved draft...</Txt></Screen>;
  return <OwnedRoomEditor key={account?.id??'none'}/>;
}
function OwnedRoomEditor() {
  const offline=useOffline();
  const { profile } = useFoundation(), rooms = useRooms();
  const [draft, setDraft] = useState<RoomDraft>(rooms.draft?.value??{ name: '', subject: '', date: '', time: '', timezone: profile?.timezone || 'UTC', fold: '' });
  const [baseline, setBaseline] = useState(JSON.stringify(draft)), [id] = useState(()=>rooms.draft?.id??randomUUID());
  const [errors, setErrors] = useState<Record<string,string>>({}), [error,setError] = useState(''), [saving,setSaving] = useState(false), [saved,setSaved] = useState<Room | null>(null);
  const busy = useRef(false), attempt = useRef<{ key: string; operation: string } | null>(null), fields = useRef<Record<string,TextInput|null>>({});
  const [operation,setOperation]=useState(()=>rooms.draft?.operation??randomUUID());
  async function saveLocal(){
    if(busy.current)return;busy.current=true;setSaving(true);setError('');
    try{const nextOperation=rooms.draft&&JSON.stringify(rooms.draft.value)!==JSON.stringify(draft)?randomUUID():operation;setOperation(nextOperation);await rooms.saveDraft({id,operation:nextOperation,value:draft,savedAt:Date.now()});setBaseline(JSON.stringify(draft));setError(SAVED_LOCALLY);}
    catch(e){setError((e as Error).message);}finally{busy.current=false;setSaving(false);}
  }
  const guard = useDraftGuard(JSON.stringify(draft) !== baseline, saving);
  const back = () => router.back();
  async function save() {
    if (busy.current || offline || !rooms.localReady) return;
    const invalid = validateRoom(draft); setErrors(invalid);
    if (Object.keys(invalid).length) { const name=['name','subject','date','time','timezone'].find(key=>invalid[key])!;fields.current[name]?.focus();return; }
    const args = { id, name: draft.name.trim(), subject: draft.subject.trim(), due: new Date(resolveLocal(draft.date,draft.time,draft.timezone,draft.fold)).toISOString(), timezone: draft.timezone };
    const key = JSON.stringify(args);
    if (attempt.current?.key !== key) {
      const changed=attempt.current || (rooms.draft&&JSON.stringify(rooms.draft.value)!==JSON.stringify(draft));
      const nextOperation=changed?randomUUID():operation;
      attempt.current = { key, operation:nextOperation };setOperation(nextOperation);
    }
    busy.current = true; setSaving(true); setError('');
    try {
      await rooms.saveDraft({id,operation:attempt.current.operation,value:draft,savedAt:Date.now()});
      const room = await rooms.request<Room>('create', { ...args, operation: attempt.current.operation });
      setSaved(room); setBaseline(JSON.stringify(draft)); await rooms.clearDraft(); await rooms.refresh();
    } catch (e) { setError((e as Error).message); }
    finally { busy.current=false; setSaving(false); }
  }
  return <Screen><PageHeader title="Create room" back={back} onCancel={back}/><View style={{ gap: 18 }}><RoomsNotice/><Txt variant="muted">Start with just you. Invite up to nine more people; everyone has equal editing access.</Txt>
    <Field ref={input=>{fields.current.name=input;}} label="Room name" value={draft.name} error={errors.name} editable={rooms.localReady && !saving && !saved} onChangeText={name => setDraft({ ...draft,name })}/>
    <Field ref={input=>{fields.current.subject=input;}} label="Subject" value={draft.subject} error={errors.subject} editable={rooms.localReady && !saving && !saved} onChangeText={subject => setDraft({ ...draft,subject })}/>
    <Txt variant="section">Final submission</Txt><TimeFields value={draft} disabled={!rooms.localReady || saving || !!saved} errors={errors} register={(name,input)=>{fields.current[name]=input;}} onChange={time => setDraft({ ...draft, ...time })}/>
    {!!error && <Notice error={error!==SAVED_LOCALLY}>{error}</Notice>}
    {!saved&&<Button title="Save draft on this device" secondary busy={saving} disabled={!rooms.localReady} onPress={()=>void saveLocal()}/>}
    {saved ? <><Notice>Room saved.</Notice><Button title="Open room" onPress={() => router.replace({ pathname:'/room',params:{id:saved.id} })}/></> : <Button needsInternet title={saving ? 'Creating…' : 'Create room'} busy={saving} disabled={!rooms.localReady || !rooms.available || !profile?.name.trim()} onPress={() => void save()}/>}
  </View>{guard}</Screen>;
}
