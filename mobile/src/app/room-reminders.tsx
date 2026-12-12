import { useRef, useState } from 'react';
import { Platform, View, type TextInput } from 'react-native';
import { useNotifications } from '@/features/rooms/notifications';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Dialog, Field, Notice, PageHeader, Screen } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { useCollaboration, useRoomCollection } from '@/features/rooms/collaboration-provider';
import {ReminderList as StyledReminderList} from '@/features/rooms/reminder-list';
import { reminderTypes, safeUrl, type Reminder } from '@/features/rooms/collaboration';
import { Choices } from '@/features/planner/components';
import { useDraftGuard } from '@/features/courses/components';
import { localParts, localCandidates, resolveLocal } from '@/features/planner/time';
import { TimeFields } from '@/features/rooms/components';
import { validateTime, type Room, type TimeDraft } from '@/features/rooms/model';
export default function Reminders() {
    const { id } = useLocalSearchParams<{
        id: string;
    }>(), room = useRooms().rooms.find(r => r.id === id);
    if (!room)
        return <Screen><PageHeader title="Room reminders" back={() => router.back()}/><Notice>This room is unavailable.</Notice></Screen>;
    return <ReminderList key={id} room={room}/>;
}
function ReminderList({room}:{room:Room}) {
 const data=useRoomCollection<Reminder>(room.id,'reminders');
 const [editing,setEditing]=useState<Reminder|'new'|null>(null);
 if(editing)return <ReminderEditor key={editing==='new'?'new':editing.id} room={room} current={editing==='new'?undefined:editing} latest={data.items} finish={()=>{setEditing(null);data.refresh();}}/>;
 return <StyledReminderList room={room} onEdit={setEditing} data={data}/>;
}
function ReminderEditor({ room, current, latest, finish }: {
    room: Room;
    current?: Reminder;
    latest: Reminder[];
    finish: () => void;
}) {
    const { request } = useCollaboration(), [id] = useState(current?.id ?? randomUUID()), [revision, setRevision] = useState(current?.revision ?? 0);
    const notifications = useNotifications(), deviceReady = Platform.OS === 'web' || (notifications.preferences.device && notifications.permission === 'granted');
    const [initialTime] = useState(() => Date.now() + 3600000);
    const zone = current?.timezone ?? room.timezone, parts = localParts(current ? Date.parse(current.due) : initialTime, zone);
    const [draft, setDraft] = useState({ kind: current?.kind ?? 'Practice session', title: current?.title ?? '', task_id: current?.task_id ?? '', notes: current?.notes ?? '', location: current?.location ?? '', url: current?.url ?? '', cancelled: current?.cancelled ?? false,assignees:current?.assignees??[] as string[] });
    const [time, setTime] = useState<TimeDraft>(() => ({ date: parts.date, time: parts.time, timezone: zone, fold: current ? (localCandidates(parts.date, parts.time, zone).at(-1) === Date.parse(current.due) ? 'later' : 'earlier') : '' }));
    const [baseline] = useState(JSON.stringify({ draft, time })), [errors, setErrors] = useState<Record<string, string>>({}), [error, setError] = useState(''), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false), [discard, setDiscard] = useState(false);
    const dirty = !saved && baseline !== JSON.stringify({ draft, time }), guard = useDraftGuard(dirty, busy), fields = useRef<Record<string, TextInput | null>>({}), working = useRef(false), attempt = useRef({ key: '', operation: '' });
    const canonical = latest.find(r => r.id === id), conflict = !!current && canonical?.revision !== revision;
    function close() { if (busy)
        return; if (dirty)
        setDiscard(true);
    else
        finish(); }
    async function save() {
        if (working.current)
            return;
        const e = validateTime(time);
        if (!draft.title.trim() || draft.title.length > 160)
            e.title = 'Enter a title of 1–160 characters.';
        if (draft.url && !safeUrl(draft.url))
            e.url = 'Use a safe HTTP or HTTPS URL without credentials.';
        if (draft.notes.length > 4000)
            e.notes = 'Use at most 4,000 characters.';
        if (draft.location.length > 300)
            e.location = 'Use at most 300 characters.';
        setErrors(e);
        if (Object.keys(e).length) {
            fields.current[Object.keys(e)[0]]?.focus();
            return;
        }
        const args = { room: room.id, id, revision, ...draft, task_id: draft.task_id || null, timezone: time.timezone, due: new Date(resolveLocal(time.date, time.time, time.timezone, time.fold)).toISOString() }, key = JSON.stringify(args);
        if (attempt.current.key !== key)
            attempt.current = { key, operation: randomUUID() };
        working.current = true;
        setBusy(true);
        setError('');
        try {
            await request('save-reminder', { ...args, operation: attempt.current.operation });
            setSaved(true);
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            working.current = false;
            setBusy(false);
        }
    }
    return <Screen><PageHeader title={current ? 'Edit reminder' : 'Create reminder'} back={close}/><View style={{ gap: 16 }}>{saved ? <><Notice>Reminder saved. Any older revision is no longer eligible for in-app delivery.</Notice>{!deviceReady && <><Notice>Turn on device notifications to get this reminder while Kaivo is closed.</Notice><Button title="Set up reminders" secondary onPress={() => router.push('/notification-settings')}/></>}<Button title="Done" onPress={finish}/></> : <><Choices label="Event type" value={draft.kind} options={reminderTypes.map(t => ({ id: t, name: t }))} disabled={busy} onChange={kind => setDraft({ ...draft, kind: kind as Reminder['kind'] })}/><Field ref={v => { fields.current.title = v; }} label="Title" error={errors.title} editable={!busy} value={draft.title} onChangeText={title => setDraft({ ...draft, title })}/><TimeFields value={time} onChange={setTime} disabled={busy} errors={errors} register={(k, v) => { fields.current[k] = v; }}/><View style={{gap:8}}><Button title={draft.assignees.length?'Notify all members':'All members selected'} secondary onPress={()=>setDraft({...draft,assignees:[]})}/>{room.members.map(member=><Button key={member.id} title={`${draft.assignees.includes(member.id)?'✓ ':''}${member.name}`} secondary onPress={()=>setDraft({...draft,assignees:draft.assignees.includes(member.id)?draft.assignees.filter(id=>id!==member.id):[...draft.assignees,member.id]})}/>)}</View><Choices label="Linked task" value={draft.task_id} options={[{ id: '', name: 'No task' }, ...room.tasks.filter(t => t.deletedAt === null).map(t => ({ id: t.id, name: t.title }))]} disabled={busy} onChange={task_id => setDraft({ ...draft, task_id })}/>{(['notes', 'location', 'url'] as const).map(key => <Field key={key} ref={v => { fields.current[key] = v; }} label={key === 'url' ? 'Link' : key === 'notes' ? 'Notes' : 'Location'} error={errors[key]} value={draft[key]} multiline={key === 'notes'} editable={!busy} onChangeText={value => setDraft({ ...draft, [key]: value })}/>)}<Choices label="Event status" value={draft.cancelled ? 'cancelled' : 'active'} options={[{ id: 'active', name: 'Active' }, { id: 'cancelled', name: 'Cancelled' }]} disabled={busy} onChange={value => setDraft({ ...draft, cancelled: value === 'cancelled' })}/>{!!error && <Notice error>{error}</Notice>}{conflict && <><Notice>Saved event changed: {canonical?.title ?? 'Unavailable'} · {canonical?.due} · {canonical?.notes}</Notice>{canonical && <Button title="Apply draft to latest revision" secondary onPress={() => setRevision(canonical.revision)}/>}</>}<Button needsInternet="Needs internet. Your text is kept." title="Save reminder" busy={busy} disabled={conflict} onPress={() => void save()}/><Button title="Cancel" secondary disabled={busy} onPress={close}/></>}</View>{guard}<Dialog visible={discard} title="Discard unsaved reminder?" onClose={() => setDiscard(false)} actions={<><Button title="Keep editing" onPress={() => setDiscard(false)}/><Button title="Discard changes" secondary onPress={finish}/></>}>Your changes have not been saved.</Dialog></Screen>;
}
