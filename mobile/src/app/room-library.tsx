import {LibraryList} from '@/features/rooms/library-list';
import { useRef, useState } from 'react';
import { View, type TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Dialog, Field, Notice, PageHeader, Screen } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { useCollaboration, useRoomCollection } from '@/features/rooms/collaboration-provider';
import { safeUrl, type Resource } from '@/features/rooms/collaboration';
import { Choices } from '@/features/planner/components';
import { useDraftGuard } from '@/features/courses/components';
export default function Library() {
    const { id } = useLocalSearchParams<{
        id: string;
    }>(), rooms = useRooms(), room = rooms.rooms.find(r => r.id === id);
    if (!room)
        return <Screen><PageHeader title="Library" back={() => router.back()}/><Notice>This room is unavailable.</Notice></Screen>;
    return <LibraryContent key={id} id={id}/>;
}
function LibraryContent({id}:{id:string}) {
 const room=useRooms().rooms.find(r=>r.id===id)!;
 const data=useRoomCollection<Resource>(id,'resources');
 const [editing,setEditing]=useState<Resource|'new'|null>(null);
 if(editing)return <ResourceEditor key={editing==='new'?'new':editing.id} room={id} current={editing==='new'?undefined:editing} latest={data.items} finish={()=>{setEditing(null);data.refresh();}}/>;
 return <LibraryList room={room} onEdit={setEditing} data={data}/>;
}
function ResourceEditor({ room, current, latest, finish }: {
    room: string;
    current?: Resource;
    latest: Resource[];
    finish: () => void;
}) {
    const { request } = useCollaboration(), [id] = useState(current?.id ?? randomUUID()), [revision, setRevision] = useState(current?.revision ?? 0);
    const [draft, setDraft] = useState({ kind: current?.kind ?? 'note', title: current?.title ?? '', body: current?.body ?? '', url: current?.url ?? '' });
    const [baseline] = useState(JSON.stringify(draft)), [error, setError] = useState(''), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false), [discard, setDiscard] = useState(false);
    const working = useRef(false), attempt = useRef({ key: '', operation: '' }), title = useRef<TextInput>(null), url = useRef<TextInput>(null);
    const guard = useDraftGuard(!saved && baseline !== JSON.stringify(draft), busy), canonical = latest.find(r => r.id === id), conflict = !!current && canonical?.revision !== revision;
    function close() { if (busy)
        return; if (!saved && baseline !== JSON.stringify(draft))
        setDiscard(true);
    else
        finish(); }
    async function save() {
        if (working.current)
            return;
        if (!draft.title.trim() || draft.title.length > 160) {
            setError('Enter a title of 1–160 characters.');
            title.current?.focus();
            return;
        }
        if (draft.kind === 'link' && !safeUrl(draft.url)) {
            setError('Enter a safe HTTP or HTTPS URL without credentials.');
            url.current?.focus();
            return;
        }
        if (draft.body.length > 10000) {
            setError('Keep the note within 10,000 characters.');
            return;
        }
        const args = { room, id, revision, ...draft, url: draft.kind === 'link' ? draft.url : '' }, key = JSON.stringify(args);
        if (attempt.current.key !== key)
            attempt.current = { key, operation: randomUUID() };
        working.current = true;
        setBusy(true);
        setError('');
        try {
            await request('resource', { ...args, operation: attempt.current.operation });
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
    return <Screen><PageHeader title={current ? 'Edit resource' : 'Add resource'} back={close}/><View style={{ gap: 16 }}>{saved ? <><Notice>Resource saved.</Notice><Button title="Done" onPress={finish}/></> : <><Choices label="Resource type" value={draft.kind} options={[{ id: 'note', name: 'Note' }, { id: 'link', name: 'Link' }]} disabled={busy} onChange={kind => setDraft({ ...draft, kind: kind as 'note' | 'link' })}/><Field ref={title} label="Title" value={draft.title} editable={!busy} onChangeText={title => setDraft({ ...draft, title })}/>{draft.kind === 'link' && <Field ref={url} label="URL" autoCapitalize="none" value={draft.url} editable={!busy} onChangeText={url => setDraft({ ...draft, url })}/>}<Field label="Note" multiline value={draft.body} editable={!busy} onChangeText={body => setDraft({ ...draft, body })}/>{!!error && <Notice error>{error}</Notice>}{conflict && <><Notice>Saved entry changed: {canonical?.title ?? 'Unavailable'}. {canonical?.body} {canonical?.url}</Notice>{canonical && <Button title="Apply draft to latest version" secondary onPress={() => setRevision(canonical.revision)}/>}</>}<Button needsInternet="Needs internet. Your text is kept." title="Save resource" busy={busy} disabled={conflict} onPress={() => void save()}/><Button title="Cancel" secondary disabled={busy} onPress={close}/></>}</View>{guard}<Dialog visible={discard} title="Discard resource draft?" onClose={() => setDiscard(false)} actions={<><Button title="Keep editing" onPress={() => setDiscard(false)}/><Button title="Discard changes" secondary onPress={finish}/></>}>Your changes have not been saved.</Dialog></Screen>;
}
