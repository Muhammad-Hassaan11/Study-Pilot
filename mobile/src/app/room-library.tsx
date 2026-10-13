import { FileTransfer } from '@/features/rooms/files';
import { useRef, useState } from 'react';
import { ActivityIndicator, View, type TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Dialog, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { useCollaboration, useRoomCollection } from '@/features/rooms/collaboration-provider';
import { RoomTabs, SafeLink } from '@/features/rooms/collaboration-components';
import { searchResources, safeUrl, type Resource } from '@/features/rooms/collaboration';
import { Choices } from '@/features/planner/components';
import { useDraftGuard } from '@/features/courses/components';
import { exactDue } from '@/features/planner/time';
export default function Library() {
    const { id } = useLocalSearchParams<{
        id: string;
    }>(), rooms = useRooms(), room = rooms.rooms.find(r => r.id === id);
    if (!room)
        return <Screen><PageHeader title="Library" back={() => router.back()}/><Notice>This room is unavailable.</Notice></Screen>;
    return <LibraryContent key={id} id={id}/>;
}
function LibraryContent({ id }: {
    id: string;
}) {
    const data = useRoomCollection<Resource>(id, 'resources'), { request } = useCollaboration(), room = useRooms().rooms.find(r => r.id === id)!;
    const [query, setQuery] = useState(''), [editing, setEditing] = useState<Resource | 'new' | null>(null), [remove, setRemove] = useState<Resource | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    const removing = useRef(false), operation = useRef('');
    async function removeEntry() { if (!remove || removing.current)
        return; removing.current = true; setBusy(true); setError(''); try {
        await request('remove-resource', { room: id, id: remove.id, revision: remove.revision, operation: operation.current });
        setRemove(null);
        data.refresh();
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        removing.current = false;
        setBusy(false);
    } }
    if (editing && editing !== 'new' && !data.loading && !data.error && !data.items.some(r => r.id === editing.id))
        return <Screen><PageHeader title="Resource unavailable" back={() => setEditing(null)}/><Notice>This resource is no longer available.</Notice></Screen>;
    if (editing)
        return <ResourceEditor key={editing === 'new' ? 'new' : editing.id} room={id} current={editing === 'new' ? undefined : editing} latest={data.items} finish={() => { setEditing(null); data.refresh(); }}/>;
    const items = searchResources(data.items, query), name = (author: string) => room.members.find(m => m.id === author)?.name ?? 'Former member';
    return <Screen><PageHeader title={`${room.name} · Library`} back={() => router.back()}/><View style={{ gap: 14 }}><RoomTabs room={id} active="Library"/><Field label="Search Library" value={query} onChangeText={setQuery}/><Button title="Add link or note" onPress={() => setEditing('new')}/><FileTransfer room={id} onSaved={data.refresh}/><Notice>PDF, PNG, JPEG, WebP, DOCX, XLSX, PPTX · up to 10,000,000 bytes. Downloads recheck membership. Copies you export cannot be revoked.</Notice>{data.loading && <ActivityIndicator />}{!!(error || data.error) && <><Notice error>{error || data.error}</Notice><Button title="Reload Library" onPress={data.refresh}/></>}{!data.loading && !data.error && !items.length && <Notice>{query ? 'No matching Library entries.' : 'No resources yet.'}</Notice>}{items.map(r => <Card key={r.id} style={{ padding: 16, gap: 8 }}><Txt variant="section">{r.title}</Txt><Txt variant="small">{r.kind} · {name(r.author)} · {exactDue(Date.parse(r.at), room.timezone)}</Txt><Txt selectable>{r.body}</Txt><SafeLink url={r.url} onError={setError}/><Txt variant="small">Edited by {name(r.editor)} · {exactDue(Date.parse(r.edited_at), room.timezone)}</Txt>{r.pinned_by && <Txt variant="small">Pinned by {name(r.pinned_by)} · {exactDue(Date.parse(r.pinned_at!), room.timezone)}</Txt>}<Button title="Report resource" secondary onPress={() => router.push({ pathname: '/room-report', params: { id, target: r.id, kind: 'resource' } })}/>{r.kind === 'file' ? <FileTransfer room={id} current={r} onSaved={data.refresh}/> : <Button title={`Edit ${r.title}`} secondary onPress={() => setEditing(r)}/>}<Button title={r.source ? 'Remove pin' : `Remove ${r.title}`} secondary onPress={() => { setRemove(r); operation.current = randomUUID(); }}/></Card>)}{data.hasMore&&<Button title={data.loadingMore?'Loading more?':'Load more Library entries'} secondary busy={data.loadingMore} onPress={()=>void data.loadMore()}/>} {query&&data.hasMore&&<Txt variant="small">Search covers loaded entries. Load more to search older items.</Txt>}</View><Dialog visible={!!remove} title="Remove Library entry?" onClose={() => { if (!busy)
        setRemove(null); }} actions={<><Button title="Remove entry" danger busy={busy} onPress={() => void removeEntry()}/><Button title="Keep entry" secondary disabled={busy} onPress={() => setRemove(null)}/></>}>This removes the Library entry. The original chat message remains.</Dialog></Screen>;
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
    return <Screen><PageHeader title={current ? 'Edit resource' : 'Add resource'} back={close}/><View style={{ gap: 16 }}>{saved ? <><Notice>Resource saved.</Notice><Button title="Done" onPress={finish}/></> : <><Choices label="Resource type" value={draft.kind} options={[{ id: 'note', name: 'Note' }, { id: 'link', name: 'Link' }]} disabled={busy} onChange={kind => setDraft({ ...draft, kind: kind as 'note' | 'link' })}/><Field ref={title} label="Title" value={draft.title} editable={!busy} onChangeText={title => setDraft({ ...draft, title })}/>{draft.kind === 'link' && <Field ref={url} label="URL" autoCapitalize="none" value={draft.url} editable={!busy} onChangeText={url => setDraft({ ...draft, url })}/>}<Field label="Note" multiline value={draft.body} editable={!busy} onChangeText={body => setDraft({ ...draft, body })}/>{!!error && <Notice error>{error}</Notice>}{conflict && <><Notice>Saved entry changed: {canonical?.title ?? 'Unavailable'}. {canonical?.body} {canonical?.url}</Notice>{canonical && <Button title="Apply draft to latest version" secondary onPress={() => setRevision(canonical.revision)}/>}</>}<Button title="Save resource" busy={busy} disabled={conflict} onPress={() => void save()}/><Button title="Cancel" secondary disabled={busy} onPress={close}/></>}</View>{guard}<Dialog visible={discard} title="Discard resource draft?" onClose={() => setDiscard(false)} actions={<><Button title="Keep editing" onPress={() => setDiscard(false)}/><Button title="Discard changes" secondary onPress={finish}/></>}>Your changes have not been saved.</Dialog></Screen>;
}
