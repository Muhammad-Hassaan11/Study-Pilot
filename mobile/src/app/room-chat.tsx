import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Avatar, Button, Card, Field, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { useFoundation } from '@/features/foundation/provider';
import { useStudyTheme } from '@/theme/provider';
import { useCollaboration, useRoomCollection } from '@/features/rooms/collaboration-provider';
import { mergeMessages, messageError, type Message, type Resource } from '@/features/rooms/collaboration';
import { Choices } from '@/features/planner/components';
import { SafeLink } from '@/features/rooms/collaboration-components';
import { exactDue } from '@/features/planner/time';
export default function Chat() {
    const { id } = useLocalSearchParams<{
        id: string;
    }>(), { account } = useFoundation(), room = useRooms().rooms.find(r => r.id === id);
    if (!room)
        return <Screen><PageHeader title="Room chat" back={() => router.back()}/><Notice>This room is unavailable.</Notice></Screen>;
    return <ChatContent key={`${account?.id}:${id}`} id={id}/>;
}
function ChatContent({ id }: {
    id: string;
}) {
    const { request, drafts, setDraft: keepDraft } = useCollaboration(), { rooms } = useRooms(), room = rooms.find(r => r.id === id)!, { account } = useFoundation(), { colors } = useStudyTheme(), insets = useSafeAreaInsets();
    const resources = useRoomCollection<Resource>(id, 'resources');
    const [draft, setDraft] = useState(() => drafts.current[id] ?? { body: '', task: '', resource: '', id: randomUUID(), operation: randomUUID() });
    const [items, setItems] = useState<Message[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [chooser, setChooser] = useState(false), [more, setMore] = useState(true), [newMessages, setNewMessages] = useState(false), [retry, setRetry] = useState(0), [pinning, setPinning] = useState(''), [notice, setNotice] = useState('');
    const loaded = useRef<string[]>([]);
    const list = useRef<FlatList<Message>>(null), atBottom = useRef(true), working = useRef(false), alive = useRef(true), oldest = useRef<Message | undefined>(undefined), pinOps = useRef<Record<string, string>>({});
    useEffect(() => { loaded.current = items.map(m => m.id); }, [items]);
    useEffect(() => { keepDraft(id, draft); }, [draft, keepDraft, id]);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
        let active = true, polling = false;
        async function load() {
            if (polling || !active)
                return;
            polling = true;
            try {
                const recent = await request<Message[]>('messages', { room: id });
                const checked = loaded.current.length ? await request<Message[]>('message-states', { room: id, ids: loaded.current }) : [];
                const value = mergeMessages(checked, recent);
                if (active) {
                    setItems(previous => { if (previous.length && value.some(m => !previous.some(p => p.id === m.id)) && !atBottom.current)
                        setNewMessages(true); const merged = mergeMessages(previous, value); oldest.current = merged.at(-1); return merged; });
                    setError('');
                }
            }
            catch (e) {
                if (active) {
                    setItems([]);
                    setError((e as Error).message);
                }
            }
            finally {
                polling = false;
                if (active)
                    setLoading(false);
            }
        }
        void load();
        const timer = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null)
            void load(); }, 1500);
        const subscription = AppState.addEventListener('change', state => { if (state === 'active')
            void load();
        else
            setItems([]); });
        return () => { active = false; clearInterval(timer); subscription.remove(); };
    }, [id, request, retry]);
    function update(patch: Partial<typeof draft>) { setDraft({ ...draft, ...patch, id: randomUUID(), operation: randomUUID() }); setFailed(false); }
    async function older() { if (working.current || !oldest.current)
        return; working.current = true; setBusy(true); try {
        const value = await request<Message[]>('messages', { room: id, beforeAt: oldest.current.at, beforeId: oldest.current.id });
        if (alive.current) {
            setMore(value.length === 50);
            setItems(previous => { const merged = mergeMessages(previous, value); oldest.current = merged.at(-1); return merged; });
        }
    }
    catch (e) {
        if (alive.current)
            setError((e as Error).message);
    }
    finally {
        working.current = false;
        if (alive.current)
            setBusy(false);
    } }
    async function send() {
        if (working.current)
            return;
        const validation = messageError(draft.body);
        if (validation) {
            setError(validation);
            return;
        }
        working.current = true;
        setBusy(true);
        setFailed(false);
        setError('');
        try {
            const value = await request<Message>('send', { room: id, id: draft.id, operation: draft.operation, body: draft.body, task_id: draft.task || null, resource_id: draft.resource || null });
            if (alive.current) {
                setItems(previous => mergeMessages(previous, [value]));
                setDraft({ body: '', task: '', resource: '', id: randomUUID(), operation: randomUUID() });
                setChooser(false);
                list.current?.scrollToOffset({ offset: 0, animated: false });
            }
        }
        catch (e) {
            if (alive.current) {
                setFailed(true);
                setError((e as Error).message);
            }
        }
        finally {
            working.current = false;
            if (alive.current)
                setBusy(false);
        }
    }
    async function pin(message: Message) { if (pinning)
        return; setPinning(message.id); setError(''); pinOps.current[message.id] ??= randomUUID(); try {
        await request('pin', { room: id, id: message.id, operation: pinOps.current[message.id] });
        if (alive.current) {
            setNotice('Saved in Library.');
            resources.refresh();
        }
    }
    catch (e) {
        if (alive.current)
            setError((e as Error).message);
    }
    finally {
        if (alive.current)
            setPinning('');
    } }
    return <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom }}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><View style={{ paddingHorizontal: 18, paddingTop: 12 }}><PageHeader title={room.name} back={() => router.back()}/><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Txt variant="muted">Room chat</Txt><Touch label="Open Library" onPress={() => router.push({ pathname: '/room-library', params: { id } })}><Txt>Library</Txt></Touch><Touch label="Room activity and reporting" onPress={() => router.push({ pathname: '/room-activity', params: { id } })}><Txt>•••</Txt></Touch></View>{!!error && <Notice error>{error}</Notice>}{!!notice && <Txt accessibilityLiveRegion="polite">{notice}</Txt>}{!!error && <Button title="Retry chat history" secondary onPress={() => setRetry(v => v + 1)}/>}</View>
 {loading ? <ActivityIndicator /> : <FlatList ref={list} data={items} inverted keyExtractor={item => item.id} keyboardShouldPersistTaps="handled" maintainVisibleContentPosition={{ minIndexForVisible: 0 }} contentContainerStyle={{ padding: 18, gap: 16 }} onScroll={event => { atBottom.current = event.nativeEvent.contentOffset.y < 60; if (atBottom.current)
            setNewMessages(false); }} scrollEventThrottle={100} ListEmptyComponent={<Txt>No messages yet.</Txt>} ListFooterComponent={more && items.length >= 50 ? <Button title="Load older messages" secondary busy={busy} onPress={() => void older()}/> : null} renderItem={({ item }) => {
                const name = room.members.find(m => m.id === item.author)?.name ?? 'Former member', task = room.tasks.find(t => t.id === item.task_id && t.deletedAt === null), resource = resources.items.find(r => r.id === item.resource_id);
                return <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}><Avatar name={name} size={36}/><View style={{ flex: 1, gap: 6 }}><Txt variant="small">{name} · {exactDue(Date.parse(item.at), room.timezone)}</Txt><Card style={{ padding: 12, gap: 10, backgroundColor: item.author === account?.id ? colors.mint : colors.surface }}><Txt selectable>{item.body}</Txt>{item.body.match(/https?:\/\/[^\s]+/g)?.filter((url, i, all) => all.indexOf(url) === i).map(url => <SafeLink key={url} url={url} onError={setError}/>)}{item.task_id && (task ? <Button title={`${task.status === 'Done' ? '✓ ' : ''}${task.title} · Open task`} secondary onPress={() => router.push({ pathname: '/room-task-editor', params: { room: id, id: task.id } })}/> : <Notice>Task unavailable.</Notice>)}{item.resource_id && (resource ? <Button title={`Open resource: ${resource.title}`} secondary onPress={() => router.push({ pathname: '/room-library', params: { id, resource: resource.id } })}/> : <Notice>Resource unavailable.</Notice>)}<Button title="Pin to Library" secondary busy={pinning === item.id} disabled={!!pinning} onPress={() => void pin(item)}/><Button title="Report message" secondary onPress={() => router.push({ pathname: '/room-report', params: { id, target: item.id, kind: 'message' } })}/><Txt variant="small">Sent</Txt></Card></View></View>;
            }}/>}{newMessages && <Button title="New messages ↓" onPress={() => { list.current?.scrollToOffset({ offset: 0, animated: false }); setNewMessages(false); }}/>}
 <View style={{ padding: 14, gap: 8, borderTopWidth: 1, borderTopColor: colors.border }}>{chooser && <><Choices label="Task reference" value={draft.task} options={[{ id: '', name: 'No task' }, ...room.tasks.filter(t => t.deletedAt === null).map(t => ({ id: t.id, name: t.title }))]} disabled={busy} onChange={task => update({ task })}/><Choices label="Resource reference" value={draft.resource} options={[{ id: '', name: 'No resource' }, ...resources.items.map(r => ({ id: r.id, name: r.title }))]} disabled={busy} onChange={resource => update({ resource })}/></>}<Field label="Message your group" value={draft.body} multiline editable={!busy} style={{ maxHeight: 150 }} onChangeText={body => update({ body })} hint="Enter adds a new line. Use Send to post."/><View style={{ flexDirection: 'row', gap: 10 }}><Touch label="Attach task or resource" disabled={busy} onPress={() => setChooser(!chooser)} style={{ flex: 1 }}><Txt>Attach</Txt></Touch><View style={{ flex: 2 }}><Button title={failed ? 'Retry send' : busy ? 'Sending…' : 'Send'} busy={busy} onPress={() => void send()}/></View></View>{failed && <Txt variant="small">Failed · Your draft is retained.</Txt>}</View></KeyboardAvoidingView></View>;
}
