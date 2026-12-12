import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, KeyboardAvoidingView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import {BottomTabs, Button, Dialog, LoadError, NeedsInternet, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import {Icon} from '@/components/icon';
import {loadError,useOffline} from '@/lib/network';
import {NOT_LOADED} from '@/lib/network-error';
import {fonts} from '@/theme/tokens';
import * as Linking from 'expo-linking';
import {copyInviteText} from '@/features/rooms/clipboard';
import {ChatMessage} from '@/features/rooms/chat-message';
import {VoiceDraft} from '@/features/rooms/voice-draft';
import {RoomButton,RoomIconButton,useRoomColors} from '@/features/rooms/presentation';
import { useRooms } from '@/features/rooms/provider';
import { useFoundation } from '@/features/foundation/provider';
import { useCollaboration, useRoomCollection } from '@/features/rooms/collaboration-provider';
import { mergeMessages, messageError,reactionEmojis,reuseUnchanged,safeUrl,type Reaction,type Reminder, type Message, type Resource } from '@/features/rooms/collaboration';
import { Choices } from '@/features/planner/components';
import { RoomHeader, RoomTabs } from '@/features/rooms/collaboration-components';
import { useScreenReady, useScrollFrames } from '@/lib/perf';
import { subscribeRoomSignals } from '@/lib/realtime/room-signals';
const noReactions: Reaction[] = [];
const chatSignals = new Set(['subscribed', 'mobile_room_messages', 'mobile_message_reactions', 'mobile_room_members', 'mobile_rooms']);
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
    const { request, drafts, recentMessages, rememberMessages, setDraft: keepDraft } = useCollaboration(), { rooms } = useRooms(), room = rooms.find(r => r.id === id)!, colors=useRoomColors(), insets = useSafeAreaInsets();
    const resources = useRoomCollection<Resource>(id, 'resources');
    const reminders=useRoomCollection<Reminder>(id,'reminders');
    const [reactions,setReactions]=useState<Reaction[]>([]),[reactionTarget,setReactionTarget]=useState<Message|null>(null),[reactionBusy,setReactionBusy]=useState(false),[menu,setMenu]=useState<Message|null>(null),[meeting,setMeeting]=useState(false),[emojis,setEmojis]=useState(false);
    const offline=useOffline();
    const reactionWork=useRef(false),reactionAttempt=useRef({key:'',operation:''});
    const [draft, setDraft] = useState(() => drafts.current[id] ?? { body: '', task: '', resource: '', id: randomUUID(), operation: randomUUID() });
    // Seed from this session's in-memory copy so reopening a chat paints at once; the poll below refreshes it.
    const [items, setItems] = useState<Message[]>(() => recentMessages(id) ?? []), [error, setError] = useState(''), [loadProblem, setLoadProblem] = useState(''), [loading, setLoading] = useState(() => !recentMessages(id)), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [chooser, setChooser] = useState(false), [more, setMore] = useState(true), [newMessages, setNewMessages] = useState(false), [retry, setRetry] = useState(0), [pinning, setPinning] = useState(''), [notice, setNotice] = useState('');
    const loaded = useRef<string[]>([]);
    useScreenReady('chat', !loading);
    const chatFrames = useScrollFrames('chat');
    const list = useRef<FlatList<Message>>(null), atBottom = useRef(true), working = useRef(false), alive = useRef(true), oldest = useRef<Message | undefined>(recentMessages(id)?.at(-1)), pinOps = useRef<Record<string, string>>({});
    useEffect(() => { loaded.current = items.map(m => m.id); rememberMessages(id, items); }, [items, id, rememberMessages]);
    useEffect(() => { keepDraft(id, draft); }, [draft, keepDraft, id]);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
        let active = true, polling = false, again = false, live = false, last = 0;
        async function load() {
            if (!active)
                return;
            if (polling) {
                again = true;
                return;
            }
            polling = true;
            last = Date.now();
            try {
                const recent = await request<Message[]>('messages', { room: id });
                const checked = loaded.current.length ? await request<Message[]>('message-states', { room: id, ids: loaded.current }) : [];
                const value = mergeMessages(checked, recent);
                if (active) {
                    setItems(previous => { if (previous.length && value.some(m => !previous.some(p => p.id === m.id)) && !atBottom.current)
                        setNewMessages(true); const merged = reuseUnchanged(previous, mergeMessages(previous, value)); oldest.current = merged.at(-1); return merged; });
                    setLoadProblem('');
                    setLoading(false);
                }
                // Reaction availability must not prevent the conversation from opening, so messages show first.
                const reactionValues=active?await request<Reaction[]>('reactions',{room:id,ids:value.map(m=>m.id)}).catch(()=>null):null;
                if(active&&reactionValues&&!reactionWork.current)setReactions(previous=>JSON.stringify(previous)===JSON.stringify(reactionValues)?previous:reactionValues);
            }
            catch (e) {
                if (active) {
                    // Hide the messages only when the server refuses them, not when it does not answer.
                    if (['42501', '28000', 'PGRST301'].includes((e as { code?: string }).code ?? '')) {
                        setItems([]);
                        setReactions([]);
                    }
                    setLoadProblem(loadError(e));
                }
            }
            finally {
                polling = false;
                if (active)
                    setLoading(false);
                if (again && active) {
                    again = false;
                    void load();
                }
            }
        }
        const foreground = () => AppState.currentState === 'active' || AppState.currentState === null;
        void load();
        // While the realtime channel is joined, polling is only a 15 s safety net.
        const timer = setInterval(() => { if (foreground() && (!live || Date.now() - last >= 15000))
            void load(); }, 1500);
        const stopSignals = subscribeRoomSignals(id, kind => { if (foreground() && chatSignals.has(kind))
            void load(); }, value => { live = value; });
        const subscription = AppState.addEventListener('change', state => { if (state === 'active')
            void load();
        else
            setItems([]); });
        return () => { active = false; clearInterval(timer); subscription.remove(); stopSignals(); };
    }, [id, request, retry]);
    function update(patch: Partial<typeof draft>) { setDraft({ ...draft, ...patch, id: randomUUID(), operation: randomUUID() }); setFailed(false); }
    async function older() { if (working.current || !oldest.current)
        return; working.current = true; setBusy(true); setError(''); try {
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
    async function react(message:Message,emoji:string,mine:boolean){
        if(reactionWork.current)return;
        const args={room:id,id:message.id,emoji,active:!mine},key=JSON.stringify(args);
        if(reactionAttempt.current.key!==key)reactionAttempt.current={key,operation:randomUUID()};
        reactionWork.current=true;setReactionBusy(true);setError('');
        try{await request('react',{...args,operation:reactionAttempt.current.operation});const result=await request<Reaction[]>('reactions',{room:id,ids:items.map(m=>m.id)});if(alive.current){setReactions(result);setReactionTarget(null);}}
        catch(e){if(alive.current)setError((e as Error).message);}
        finally{reactionWork.current=false;if(alive.current)setReactionBusy(false);}
    }
    // Stable row props so memoized ChatMessage rows skip re-rendering on unchanged poll ticks.
    const reactionsByMessage=useMemo(()=>{const grouped=new Map<string,Reaction[]>();for(const r of reactions)grouped.set(r.message,[...(grouped.get(r.message)??[]),r]);return grouped;},[reactions]);
    const reactLatest=useRef(react);
    useEffect(()=>{reactLatest.current=react;});
    const onReact=useCallback((message:Message,emoji:string,mine:boolean)=>void reactLatest.current(message,emoji,mine),[]);
    const renderItem=useCallback(({item}:{item:Message})=><ChatMessage item={item} room={room} resources={resources.items} reactions={reactionsByMessage.get(item.id)??noReactions} onMenu={setMenu} onPicker={setReactionTarget} onReact={onReact} onError={setError} disabled={reactionBusy}/>,[room,resources.items,reactionsByMessage,onReact,reactionBusy]);
    const meetings=reminders.items.filter(r=>!r.cancelled&&!r.completed_at&&safeUrl(r.url));
    return <View style={{flex:1,backgroundColor:colors.background}}><View style={{flex:1,width:'100%',maxWidth:540,alignSelf:'center',paddingTop:insets.top}}><KeyboardAvoidingView style={{flex:1}} behavior="padding">
      <View style={{paddingHorizontal:16,paddingTop:14,gap:12}}><RoomHeader room={room} variant="chat" onCall={()=>setMeeting(true)}/><RoomTabs room={id} active="Chat"/>
       <Touch label="View final submission" onPress={()=>router.push({pathname:'/room-reminders',params:{id}})} style={{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderWidth:1,borderColor:'#F1DFBD',borderRadius:11,backgroundColor:colors.amber}}><Icon name="pin" size={21} color="#BD7A09"/><Txt variant="label" style={{fontSize:13,flex:1}}>Final submission · {new Date(room.due).toLocaleDateString(undefined,{day:'numeric',month:'short',timeZone:room.timezone})}</Txt><View style={{paddingHorizontal:14,paddingVertical:7,backgroundColor:colors.gold,borderRadius:9}}><Txt variant="label" style={{fontSize:12,color:'#103747'}}>View</Txt></View></Touch>
       {!!error&&<Notice error>{error}</Notice>}{!!loadProblem&&<View style={{gap:5}}><LoadError error={loadProblem} loaded={!!items.length}/>{loadProblem!==NOT_LOADED&&<Button title="Retry chat history" secondary onPress={()=>setRetry(v=>v+1)}/>}</View>}{!!notice&&<Txt accessibilityLiveRegion="polite" variant="small">{notice}</Txt>}
      </View>
      {loading?<View style={{flex:1,justifyContent:'center'}}><ActivityIndicator/></View>:<FlatList ref={list} {...chatFrames} style={{flex:1}} data={items} inverted keyExtractor={item=>item.id} keyboardShouldPersistTaps="handled" maintainVisibleContentPosition={{minIndexForVisible:0}} contentContainerStyle={{padding:16,gap:22}} onScroll={event=>{atBottom.current=event.nativeEvent.contentOffset.y<60;if(atBottom.current)setNewMessages(false);}} scrollEventThrottle={100} ListEmptyComponent={loadProblem?null:<Txt variant="muted">Start the conversation. Share an idea with your group.</Txt>} ListFooterComponent={more&&items.length>=50?<Button title="Load older messages" secondary busy={busy} onPress={()=>void older()}/>:null} renderItem={renderItem}/>}
      {newMessages&&<Button title="New messages" onPress={()=>{list.current?.scrollToOffset({offset:0,animated:false});setNewMessages(false);}}/>}
      <View style={{padding:12,gap:8}}>
       {chooser&&<View style={{gap:10,padding:12,borderWidth:1,borderColor:colors.border,borderRadius:14,backgroundColor:colors.surface}}><Choices label="Task reference" value={draft.task} options={[{id:'',name:'No task'},...room.tasks.filter(t=>t.deletedAt===null).map(t=>({id:t.id,name:t.title}))]} disabled={busy} onChange={task=>update({task})}/><Choices label="Resource reference" value={draft.resource} options={[{id:'',name:'No resource'},...resources.items.map(r=>({id:r.id,name:r.title}))]} disabled={busy} onChange={resource=>update({resource})}/><Button title="Upload or add a resource" secondary onPress={()=>router.push({pathname:'/room-library',params:{id}})}/><Button title="Done attaching" secondary onPress={()=>setChooser(false)}/></View>}
       {!!(draft.task||draft.resource)&&<View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="link" size={15}/><Txt variant="small" style={{flex:1}}>{[room.tasks.find(t=>t.id===draft.task)?.title,resources.items.find(r=>r.id===draft.resource)?.title].filter(Boolean).join(' · ')}</Txt><RoomIconButton label="Remove attachments" icon="close" onPress={()=>update({task:'',resource:''})}/></View>}
       {emojis&&<View style={{flexDirection:'row',justifyContent:'space-between',backgroundColor:colors.mint,borderRadius:14}}>{reactionEmojis.map(emoji=><Touch key={emoji} label={`Insert ${emoji}`} disabled={busy} onPress={()=>update({body:draft.body+emoji})} style={{minWidth:32,flex:1,alignItems:'center'}}><Txt style={{fontSize:21}}>{emoji}</Txt></Touch>)}</View>}
       <View style={{flexDirection:'row',gap:7,alignItems:'flex-end'}}><RoomIconButton label="Attach task or resource" icon="plus" disabled={busy} onPress={()=>setChooser(!chooser)} style={{width:42,minWidth:42,height:48,borderRadius:24,backgroundColor:colors.soft}}/><View style={{flex:1,flexDirection:'row',alignItems:'flex-end',borderWidth:1,borderColor:colors.border,borderRadius:25,backgroundColor:colors.surface,paddingLeft:12,paddingRight:2}}><TextInput accessibilityLabel="Message your group" placeholder="Message your group..." placeholderTextColor={colors.secondary} value={draft.body} onChangeText={body=>update({body})} multiline editable={!busy} maxLength={4000} style={{flex:1,minWidth:0,minHeight:48,maxHeight:110,paddingVertical:13,fontSize:14,fontFamily:fonts.regular,color:colors.ink}}/><RoomIconButton label="Insert emoji" icon="smile" disabled={busy} onPress={()=>setEmojis(!emojis)} style={{width:31,minWidth:31}}/><VoiceDraft disabled={busy} onText={text=>update({body:[draft.body,text].filter(Boolean).join(' ')})}/></View><RoomIconButton label={failed?'Retry send':'Send'} icon="send" busy={busy} disabled={!draft.body.trim()||offline} onPress={()=>void send()} color="#103747" style={{height:48,width:48,borderRadius:24,backgroundColor:colors.gold}}/></View>
       {offline?<NeedsInternet text="Needs internet. Your text is kept."/>:failed&&<Txt variant="small">Not sent. Your text is kept. Tap Send to try again.</Txt>}
      </View>
     </KeyboardAvoidingView><BottomTabs active="Rooms"/></View>
     <Dialog visible={!!reactionTarget} title="React to message" onClose={()=>!reactionBusy&&setReactionTarget(null)} actions={<View style={{gap:10}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{reactionEmojis.map(emoji=><Touch key={emoji} label={`React ${emoji}`} disabled={reactionBusy} onPress={()=>reactionTarget&&void react(reactionTarget,emoji,reactions.some(r=>r.message===reactionTarget.id&&r.emoji===emoji&&r.mine))} style={{width:56,height:50,alignItems:'center',backgroundColor:colors.soft}}><Txt style={{fontSize:27}}>{emoji}</Txt></Touch>)}</View>{reactionBusy&&<ActivityIndicator/>}{!!error&&<Notice error>{error}</Notice>}<Button title="Close reactions" secondary disabled={reactionBusy} onPress={()=>setReactionTarget(null)}/></View>}>Tap an emoji to add it. Tap your selected reaction again to remove it.</Dialog>
     <Dialog visible={!!menu} title="Message actions" onClose={()=>setMenu(null)} actions={<View style={{gap:10}}><Button title="Pin to Library" busy={!!pinning} onPress={()=>{if(menu)void pin(menu).then(()=>setMenu(null));}}/><Button title="Copy message" secondary onPress={()=>{if(menu)void copyInviteText(menu.body).then(()=>{setNotice('Message copied.');setMenu(null);}).catch(()=>setError('Could not copy the message.'));}}/><Button title="Report message" secondary onPress={()=>{if(menu){router.push({pathname:'/room-report',params:{id,target:menu.id,kind:'message'}});setMenu(null);}}}/><Button title="Close" secondary onPress={()=>setMenu(null)}/></View>}>{menu?.body??''}</Dialog>
     <Dialog visible={meeting} title="Project meeting" onClose={()=>setMeeting(false)} actions={<View style={{gap:10}}>{meetings.map(r=><RoomButton key={r.id} title={`Join ${r.title}`} icon="video" onPress={()=>void Linking.openURL(r.url).catch(()=>setError('Could not open the meeting link.'))}/>)}<Button title="Create or edit a meeting" secondary onPress={()=>{setMeeting(false);router.push({pathname:'/room-reminders',params:{id}});}}/><Button title="Close" secondary onPress={()=>setMeeting(false)}/></View>}>{meetings.length?'Choose a saved meeting link.':'Add your video meeting link to a room reminder to share it with everyone.'}</Dialog>
    </View>;
}
