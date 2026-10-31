import { useDraftGuard } from '@/features/courses/components';
import {useCallback,useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Button,Dialog,Field,Notice,PageHeader,Screen,Txt} from '@/components/ui';
import {useJournal} from '@/features/journal/provider';
import type {JournalEntry,JournalDraft} from '@/features/journal/model';
import {useCourses} from '@/features/courses/provider';
import {useFoundation} from '@/features/foundation/provider';
import {localParts} from '@/features/planner/time';
import {WritingAssistant} from '@/features/writing/assistant';
import {DatePickerField} from '@/components/date-time-picker';
import {Attachments} from '@/features/writing/attachments';
export default function JournalEntryScreen(){const params=useLocalSearchParams<{id?:string;date?:string}>(),journal=useJournal();if(!journal.ready)return <Screen><Notice>{journal.error||'Opening your journal...'}</Notice></Screen>;return <OpenedEntry key={params.id||'new'} requestedId={params.id} initialDate={params.date}/>;}
function OpenedEntry({requestedId,initialDate}:{requestedId?:string;initialDate?:string}){const journal=useJournal();const [entry,setEntry]=useState(()=>journal.entries.find(e=>e.id===requestedId));const found=journal.entries.find(e=>e.id===requestedId);if(!entry&&found)setEntry(found);if(requestedId&&!entry)return <Screen><Notice error>This entry is unavailable.</Notice><Button title="Back to journal" onPress={()=>router.dismissTo('/journal' as never)}/></Screen>;return <Editor entry={entry} initialDate={initialDate}/>;}

function Editor({entry,initialDate}:{entry?:JournalEntry;initialDate?:string}){
 const journal=useJournal(),courses=useCourses(),{profile}=useFoundation();const [id]=useState(()=>entry?.id??randomUUID());
 const [draft,setDraft]=useState<JournalDraft>(()=>entry?{...entry}:{date:initialDate||localParts(Date.now(),profile?.timezone||'UTC').date,title:'',body:'',tags:[],mood:'',courseId:'',attachments:[],draft:true,aiAssisted:false});
 const [details,setDetails]=useState(false),[dirty,setDirty]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[remove,setRemove]=useState(false),[task,setTask]=useState(''),[busy,setBusy]=useState(false);
 const [leaving,setLeaving]=useState(false);
 const guard=useDraftGuard(dirty,busy);
 useEffect(()=>{if(leaving)router.dismissTo('/journal' as never);},[leaving]);
 const openedRevision=useRef(entry?.revision??0),saveChain=useRef(Promise.resolve());
 const latest=useRef(journal);useEffect(()=>{latest.current=journal;},[journal]);const version=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const persist=useCallback((value:JournalDraft)=>{const work=saveChain.current.then(async()=>{const saved=await latest.current.save(value,id,openedRevision.current);openedRevision.current=saved.revision;});saveChain.current=work.catch(()=>{});return work;},[id]);
 function update(patch:Partial<JournalDraft>){version.current++;setDraft(d=>({...d,...patch}));setDirty(true);setStatus('Unsaved changes');}
 useEffect(()=>{if(!dirty)return;const ticket=version.current;timer.current=setTimeout(()=>{void persist({...draft,draft:true}).then(()=>{if(ticket===version.current){setStatus('Saved on this device');setDirty(false);}}).catch(e=>setError(e.message));},900);return()=>{if(timer.current)clearTimeout(timer.current);};},[draft,dirty,id,persist]);
 async function save(asDraft:boolean,leave=true){if(timer.current)clearTimeout(timer.current);setBusy(true);setError('');try{await persist({...draft,draft:asDraft});setDirty(false);if(leave)setLeaving(true);return true;}catch(e){setError(e instanceof Error?e.message:'Could not save. Your writing is still here.');return false;}finally{setBusy(false);}}
 return <Screen decorated={false}><PageHeader title="Your journal" back={()=>{if(!dirty)router.back();else void save(draft.draft);}}/><View style={{gap:18}}><Txt variant="title">{entry?'Your entry':'Today’s entry'}</Txt><Txt variant="muted">{Number.isNaN(Date.parse(draft.date+'T12:00:00'))?'Choose an entry date':new Date(draft.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</Txt>
 <Field label="Your words" placeholder="Start anywhere. This page is yours." value={draft.body} onChangeText={body=>update({body})} multiline maxLength={50000} style={{minHeight:300,textAlignVertical:'top',lineHeight:28}}/>
 <Field label="Title (optional)" placeholder="Give your day a name, if you like" value={draft.title} maxLength={160} onChangeText={title=>update({title})}/>
 <DatePickerField label="Entry date" value={draft.date} onChange={date=>update({date})}/>
 <Button title={details?'Hide optional details':'Add details (optional)'} secondary onPress={()=>setDetails(!details)}/>
 {details&&<View style={{gap:14}}><Field label="Personal tags" placeholder="Separate with commas" value={draft.tags.join(', ')} onChangeText={value=>update({tags:value.split(',').map(t=>t.trim())})}/><Field label="Mood (optional)" placeholder="In your own words" value={draft.mood} onChangeText={mood=>update({mood})}/><Txt variant="label">Link to a course (optional)</Txt><View style={{gap:6}}><Button title="No course" secondary={!!draft.courseId} onPress={()=>update({courseId:''})}/>{courses.data.courses.filter(c=>!c.archived).map(c=><Button key={c.id} title={c.name} secondary={draft.courseId!==c.id} onPress={()=>update({courseId:c.id})}/>)}</View><Attachments value={draft.attachments} onChange={attachments=>update({attachments})}/><Field label="Turn a thought into a task" placeholder="Only this text will be copied" value={task} onChangeText={setTask}/><Button title="Review task or reminder" secondary disabled={!task.trim()||busy} onPress={()=>void save(true,false).then(saved=>{if(!saved)return;router.push({pathname:'/deadline-editor',params:{title:task,course:draft.courseId,fromJournal:'true'}});})}/><Txt variant="small">Review the task and reminder settings before saving. Your entry stays private.</Txt></View>}
 <WritingAssistant kind="journal" body={draft.body} onDraft={(body,title)=>update({body,title:title||draft.title,aiAssisted:true})}/>
 {draft.aiAssisted&&<Notice>AI assistance · Reviewed text. You can edit it freely.</Notice>}
 {!!error&&<Notice error>{error}</Notice>}<Txt variant="small">{busy?'Saving…':status}{journal.pending?' · Pending sync':''}</Txt><Notice>{journal.syncMessage}</Notice><Notice>Private to you. A new entry can be added at any time, including on the same day.</Notice>
 <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Save draft" secondary busy={busy} onPress={()=>void save(true)}/></View><View style={{flex:1}}><Button title="Save entry" busy={busy} onPress={()=>void save(false)}/></View></View>
 {entry&&<Button title="Delete entry" secondary onPress={()=>setRemove(true)}/>}</View>
 <Dialog visible={remove} title="Delete this entry?" onClose={()=>setRemove(false)} actions={<View style={{gap:10}}><Button title="Confirm delete" danger onPress={()=>{if(timer.current)clearTimeout(timer.current);setDirty(false);void journal.remove(id,openedRevision.current).then(()=>router.dismissTo('/journal' as never)).catch(e=>{setError(e.message);setRemove(false);});}}/><Button title="Keep entry" secondary onPress={()=>setRemove(false)}/></View>}>This removes the entry and its attachments when your devices sync.</Dialog>
 {guard}</Screen>;
}
