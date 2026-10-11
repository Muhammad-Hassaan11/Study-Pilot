import { useRef, useState } from 'react';
import { ActivityIndicator, View, type TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Dialog, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { useCollaboration, useRoomCollection } from '@/features/rooms/collaboration-provider';
import { RoomTabs, SafeLink } from '@/features/rooms/collaboration-components';
import { reminderTypes, safeUrl, upcomingReminders, type Reminder } from '@/features/rooms/collaboration';
import { Choices } from '@/features/planner/components';
import { useDraftGuard } from '@/features/courses/components';
import { exactDue, localParts, localCandidates, resolveLocal } from '@/features/planner/time';
import { usePlannerClock } from '@/features/planner/clock';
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
function ReminderList({ room }: {
    room: Room;
}) {
    const data = useRoomCollection<Reminder>(room.id, 'reminders'), now = usePlannerClock();
    const [editing, setEditing] = useState<Reminder | 'new' | null>(null), [error, setError] = useState('');
    if (editing)
        return <ReminderEditor room={room} current={editing === 'new' ? undefined : editing} latest={data.items} finish={() => { setEditing(null); data.refresh(); }}/>;
    const upcoming = upcomingReminders(data.items, room.tasks, now), other = data.items.filter(r => !upcoming.some(u => u.id === r.id));
    return <Screen><PageHeader title={`${room.name} · Reminders`} back={() => router.back()}/><View style={{ gap: 14 }}><RoomTabs room={room.id} active="Reminders"/><Button title="Create reminder" onPress={() => setEditing('new')}/><Notice>Structured events create in-app alerts at the event time. Chat alone never schedules an event. Background and closed-app room alerts are not enabled.</Notice>{data.loading && <ActivityIndicator />}{!!(data.error || error) && <><Notice error>{data.error || error}</Notice><Button title="Retry reminders" onPress={data.refresh}/></>}{[['Upcoming', upcoming], ['Past, cancelled, or completed', other]].map(([label, items]) => <View key={label as string} style={{ gap: 10 }}><Txt variant="section">{label as string}</Txt>{!(items as Reminder[]).length && <Txt variant="muted">No events in this section.</Txt>}{(items as Reminder[]).map(r => <Card key={r.id} style={{ padding: 16, gap: 8 }}><Txt variant="label">{r.title}{r.cancelled ? ' · Cancelled' : ''}</Txt><Txt>{r.kind} · {exactDue(Date.parse(r.due), r.timezone)}</Txt>{r.task_id && <Txt>Task: {room.tasks.find(t => t.id === r.task_id)?.title ?? 'Unavailable'}</Txt>}<Txt>{r.notes}</Txt><Txt>{r.location}</Txt><SafeLink url={r.url} onError={setError}/><Txt variant="small">Revision {r.revision} · Edited by {room.members.find(m => m.id === r.editor)?.name ?? 'Former member'} · {exactDue(Date.parse(r.edited_at), room.timezone)}</Txt><Button title={`Edit ${r.title}`} secondary onPress={() => setEditing(r)}/></Card>)}</View>)}</View></Screen>;
}
function ReminderEditor({ room, current, latest, finish }: {
    room: Room;
    current?: Reminder;
    latest: Reminder[];
    finish: () => void;
}) {
    const { request } = useCollaboration(), [id] = useState(current?.id ?? randomUUID()), [revision, setRevision] = useState(current?.revision ?? 0);
    const [initialTime] = useState(() => Date.now() + 3600000);
    const zone = current?.timezone ?? room.timezone, parts = localParts(current ? Date.parse(current.due) : initialTime, zone);
    const [draft, setDraft] = useState({ kind: current?.kind ?? 'Practice session', title: current?.title ?? '', task_id: current?.task_id ?? '', notes: current?.notes ?? '', location: current?.location ?? '', url: current?.url ?? '', cancelled: current?.cancelled ?? false });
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
            await request('reminder', { ...args, operation: attempt.current.operation });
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
    return <Screen><PageHeader title={current ? 'Edit reminder' : 'Create reminder'} back={close}/><View style={{ gap: 16 }}>{saved ? <><Notice>Reminder saved. Any older revision is no longer eligible for in-app delivery.</Notice><Button title="Done" onPress={finish}/></> : <><Choices label="Event type" value={draft.kind} options={reminderTypes.map(t => ({ id: t, name: t }))} disabled={busy} onChange={kind => setDraft({ ...draft, kind: kind as Reminder['kind'] })}/><Field ref={v => { fields.current.title = v; }} label="Title" error={errors.title} editable={!busy} value={draft.title} onChangeText={title => setDraft({ ...draft, title })}/><TimeFields value={time} onChange={setTime} disabled={busy} errors={errors} register={(k, v) => { fields.current[k] = v; }}/><Choices label="Linked task" value={draft.task_id} options={[{ id: '', name: 'No task' }, ...room.tasks.filter(t => t.deletedAt === null).map(t => ({ id: t.id, name: t.title }))]} disabled={busy} onChange={task_id => setDraft({ ...draft, task_id })}/>{(['notes', 'location', 'url'] as const).map(key => <Field key={key} ref={v => { fields.current[key] = v; }} label={key === 'url' ? 'Link' : key === 'notes' ? 'Notes' : 'Location'} error={errors[key]} value={draft[key]} multiline={key === 'notes'} editable={!busy} onChangeText={value => setDraft({ ...draft, [key]: value })}/>)}<Choices label="Event status" value={draft.cancelled ? 'cancelled' : 'active'} options={[{ id: 'active', name: 'Active' }, { id: 'cancelled', name: 'Cancelled' }]} disabled={busy} onChange={value => setDraft({ ...draft, cancelled: value === 'cancelled' })}/>{!!error && <Notice error>{error}</Notice>}{conflict && <><Notice>Saved event changed: {canonical?.title ?? 'Unavailable'} · {canonical?.due} · {canonical?.notes}</Notice>{canonical && <Button title="Apply draft to latest revision" secondary onPress={() => setRevision(canonical.revision)}/>}</>}<Button title="Save reminder" busy={busy} disabled={conflict} onPress={() => void save()}/><Button title="Cancel" secondary disabled={busy} onPress={close}/></>}</View>{guard}<Dialog visible={discard} title="Discard unsaved reminder?" onClose={() => setDiscard(false)} actions={<><Button title="Keep editing" onPress={() => setDiscard(false)}/><Button title="Discard changes" secondary onPress={finish}/></>}>Your changes have not been saved.</Dialog></Screen>;
}
