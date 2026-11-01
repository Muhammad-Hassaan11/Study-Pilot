import { useDraftGuard } from '@/features/courses/components';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Linking,ScrollView,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Button,Dialog,Field,Notice,PageHeader,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {useJournal} from '@/features/journal/provider';
import type {JournalEntry,JournalDraft} from '@/features/journal/model';
import {syncProblem} from '@/features/journal/view';
import {useCourses} from '@/features/courses/provider';
import {useFoundation} from '@/features/foundation/provider';
import {localParts} from '@/features/planner/time';
import {DatePickerField} from '@/components/date-time-picker';
import {Attachments} from '@/features/writing/attachments';
import {Emoji,MOODS,MOOD_LABEL,isMood} from '@/components/emoji';
import {NoteEditor} from '@/features/notes/editor';
import type {EditorAction,NoteEditorHandle} from '@/features/notes/editor-types';
import {notePlainText,noteToHTML,safeNoteURL,saveNoteHTML} from '@/features/notes/rich-content';
import {Mci,type MciName} from '@/features/wellness/icons';
import {useStudyTheme} from '@/theme/provider';
import {fonts} from '@/theme/tokens';
type Start={initialDate?:string;mood?:string;prompt?:string;tags?:string};
type Detail='attachment'|'course'|'tags';
const tools:{action:EditorAction;label:string;text:string}[]=[
 {action:'heading2',label:'Heading',text:'H'},{action:'bold',label:'Bold',text:'B'},
 {action:'unorderedList',label:'Bullet list',text:'•'},{action:'checkboxList',label:'Checklist',text:'☑'},
];
export default function JournalEntryScreen(){const params=useLocalSearchParams<{id?:string;date?:string;mood?:string;prompt?:string;tags?:string}>(),journal=useJournal();if(!journal.ready)return <Screen><Notice>{journal.error||'Opening your journal...'}</Notice></Screen>;return <OpenedEntry key={params.id||'new'} requestedId={params.id} start={{initialDate:params.date,mood:params.mood,prompt:params.prompt,tags:params.tags}}/>;}
function OpenedEntry({requestedId,start}:{requestedId?:string;start:Start}){const journal=useJournal();const [entry,setEntry]=useState(()=>journal.entries.find(e=>e.id===requestedId));const found=journal.entries.find(e=>e.id===requestedId);if(!entry&&found)setEntry(found);if(requestedId&&!entry)return <Screen><Notice error>This entry is unavailable.</Notice><Button title="Back to journal" onPress={()=>router.dismissTo('/journal' as never)}/></Screen>;return <Editor entry={entry} start={start}/>;}

function Editor({entry,start}:{entry?:JournalEntry;start:Start}){
 const journal=useJournal(),courses=useCourses(),{profile}=useFoundation(),{colors}=useStudyTheme(),{initialDate,prompt}=start;const [id]=useState(()=>entry?.id??randomUUID());
 const [draft,setDraft]=useState<JournalDraft>(()=>entry?{...entry}:{date:initialDate||localParts(Date.now(),profile?.timezone||'UTC').date,title:'',body:'',tags:start.tags?start.tags.split(',').map(t=>t.trim()).filter(Boolean):[],mood:start.mood&&isMood(start.mood)?start.mood:'',courseId:'',attachments:[],draft:true,aiAssisted:false});
 // Older entries are plain text; they open formatted and are saved back as rich text once edited.
 const [initialHTML]=useState(()=>noteToHTML(entry?.body??''));
 const [open,setOpen]=useState<Detail|''>(''),[dirty,setDirty]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[remove,setRemove]=useState(false),[busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false),[active,setActive]=useState<string[]>([]);
 const [leaving,setLeaving]=useState(false);
 const editor=useRef<NoteEditorHandle>(null);
 const guard=useDraftGuard(dirty,busy);
 useEffect(()=>{if(leaving)router.dismissTo('/journal' as never);},[leaving]);
 const openedRevision=useRef(entry?.revision??0),saveChain=useRef(Promise.resolve());
 const latest=useRef(journal);useEffect(()=>{latest.current=journal;},[journal]);const version=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const persist=useCallback((value:JournalDraft)=>{const work=saveChain.current.then(async()=>{const saved=await latest.current.save(value,id,openedRevision.current);openedRevision.current=saved.revision;});saveChain.current=work.catch(()=>{});return work;},[id]);
 function update(patch:Partial<JournalDraft>){version.current++;setDraft(d=>({...d,...patch}));setDirty(true);setStatus('Unsaved changes');}
 // A new entry is only stored once it has words, a title or a file, so opening and leaving never leaves an empty draft.
 const blank=(d:JournalDraft)=>!openedRevision.current&&!notePlainText(d.body)&&!d.title.trim()&&!d.attachments.length;
 useEffect(()=>{if(!dirty)return;const ticket=version.current;timer.current=setTimeout(()=>{if(blank(draft)){setDirty(false);setStatus('');return;}void persist({...draft,draft:true}).then(()=>{if(ticket===version.current){setStatus('Saved on this device');setDirty(false);}}).catch(e=>setError(e.message));},900);return()=>{if(timer.current)clearTimeout(timer.current);};},[draft,dirty,id,persist]);
 async function save(asDraft:boolean){if(timer.current)clearTimeout(timer.current);setBusy(true);setError('');try{const html=ready&&editor.current?await editor.current.html():null;const value={...draft,...(html===null?{}:{body:saveNoteHTML(html)}),draft:asDraft};if(asDraft&&blank(value)){setDirty(false);setLeaving(true);return true;}await persist(value);setDirty(false);setLeaving(true);return true;}catch(e){setError(e instanceof Error?e.message:'Could not save. Your writing is still here.');return false;}finally{setBusy(false);}}
 function format(action:EditorAction){editor.current?.format(action==='heading2'&&active.includes('heading2')?'paragraph':action);}
 async function openLink(url:string){const safe=safeNoteURL(url);if(safe)try{await Linking.openURL(safe);}catch{setError('This link could not be opened.');}}
 const course=courses.data.courses.find(c=>c.id===draft.courseId),tags=draft.tags.filter(Boolean);
 const details:{key:Detail;icon:MciName;text:string}[]=[
  {key:'attachment',icon:'paperclip',text:draft.attachments.length?`Attachment (${draft.attachments.length})`:'Attachment'},
  {key:'course',icon:'school',text:course?.name??'Course'},
  {key:'tags',icon:'pound',text:tags.length?`Tags (${tags.length})`:'Tags'},
 ];
 return <Screen decorated={false}><PageHeader title="Your journal" back={()=>{if(!dirty)router.back();else void save(draft.draft);}}/><View style={{gap:16}}><Txt variant="title">{entry?'Your entry':'Today’s entry'}</Txt><Txt variant="muted">{Number.isNaN(Date.parse(draft.date+'T12:00:00'))?'Choose an entry date':new Date(draft.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</Txt>
 {!entry&&!!prompt&&<View style={{backgroundColor:colors.goldSoft,borderWidth:1,borderColor:colors.goldLine,borderRadius:14,padding:12,gap:2}}><Txt variant="small" style={{fontSize:11}}>Today’s prompt</Txt><Txt variant="label" style={{fontSize:15,fontFamily:fonts.display}}>{prompt}</Txt></View>}
 <View style={{gap:8}}><Txt variant="label">How was today?</Txt><View style={{flexDirection:'row',justifyContent:'space-between'}}>{MOODS.map(m=>{const on=draft.mood===m;return <Touch key={m} label={`${MOOD_LABEL[m]}${on?', selected':''}`} selected={on} onPress={()=>update({mood:on?'':m})} style={{alignItems:'center',gap:4,flex:1}}><View style={{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:on?colors.mint:colors.surface,borderWidth:on?2:1,borderColor:on?colors.accent:colors.border}}><Emoji name={m} size={26}/></View><Txt style={{fontSize:12,fontFamily:on?fonts.bold:fonts.regular,color:on?colors.ink:colors.secondary}}>{MOOD_LABEL[m]}</Txt></Touch>;})}</View>{!!draft.mood&&!isMood(draft.mood)&&<Txt variant="small">Earlier mood: {draft.mood}</Txt>}</View>
 <Field label="Title (optional)" placeholder="Give your day a name, if you like" value={draft.title} maxLength={160} onChangeText={title=>update({title})}/>
 <View style={{borderWidth:1,borderColor:colors.border,borderRadius:16,backgroundColor:colors.surface,overflow:'hidden'}}>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={{borderBottomWidth:1,borderColor:colors.border,backgroundColor:colors.muted}} contentContainerStyle={{padding:5,gap:2}}>
   {tools.map(tool=><Touch key={tool.action} label={tool.label} selected={active.includes(tool.action)} disabled={!ready||busy} onPress={()=>format(tool.action)} style={{width:44,minWidth:44,borderRadius:8,alignItems:'center',backgroundColor:active.includes(tool.action)?colors.mint:'transparent'}}><Txt style={{fontFamily:tool.action==='bold'||tool.action==='heading2'?fonts.bold:fonts.regular,fontSize:18,color:active.includes(tool.action)?colors.success:colors.ink}}>{tool.text}</Txt></Touch>)}
   <Touch label="Undo" disabled={!ready||busy} onPress={()=>format('undo')} style={{width:44,minWidth:44,alignItems:'center'}}><Txt>↶</Txt></Touch><Touch label="Redo" disabled={!ready||busy} onPress={()=>format('redo')} style={{width:44,minWidth:44,alignItems:'center'}}><Txt>↷</Txt></Touch>
  </ScrollView>
  <NoteEditor ref={editor} initialHTML={initialHTML} colors={colors} placeholder="Start anywhere. This page is yours." onReady={()=>setReady(true)} onSelection={setActive} onChange={value=>update({body:saveNoteHTML(value)})} onLink={url=>void openLink(url)}/>
 </View>
 <DatePickerField label="Entry date" value={draft.date} onChange={date=>update({date})}/>
 <View style={{gap:10}}>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{details.map(d=>{const on=open===d.key;return <Touch key={d.key} label={`${d.text}${on?', open':''}`} selected={on} onPress={()=>setOpen(on?'':d.key)} style={{minHeight:40,borderRadius:20,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderColor:on?colors.accent:colors.border,backgroundColor:on?colors.mint:colors.surface,maxWidth:'100%'}}><Mci name={d.icon} size={15} color={colors.ink}/><Txt numberOfLines={1} style={{fontSize:13,flexShrink:1}}>{d.text}</Txt></Touch>;})}</View>
  {open==='attachment'&&<Attachments value={draft.attachments} onChange={attachments=>update({attachments})}/>}
  {open==='course'&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[{id:'',name:'No course'},...courses.data.courses.filter(c=>!c.archived)].map(c=>{const on=draft.courseId===c.id;return <Touch key={c.id||'none'} label={`${c.name}${on?', selected':''}`} selected={on} onPress={()=>update({courseId:c.id})} style={{minHeight:38,borderRadius:19,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderColor:on?colors.accent:colors.border,backgroundColor:on?colors.mint:colors.surface,maxWidth:'100%'}}>{on&&<Icon name="check" size={13} color={colors.success}/>}<Txt numberOfLines={1} style={{fontSize:13,flexShrink:1}}>{c.name}</Txt></Touch>;})}</View>}
  {open==='tags'&&<Field label="Tags" hint="Separate with commas. Add gym or wellness to show it under Wellness." placeholder="exams, friends, gym" value={draft.tags.join(', ')} onChangeText={value=>update({tags:value.split(',').map(t=>t.trim())})}/>}
 </View>
 {!!error&&<Notice error>{error}</Notice>}<Txt variant="small">{busy?'Saving…':status}{journal.pending?' · Pending sync':''}</Txt>{syncProblem(journal.syncMessage)&&<Txt variant="small" style={{color:colors.danger}}>{journal.syncMessage}</Txt>}
 <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Save draft" secondary busy={busy} onPress={()=>void save(true)}/></View><View style={{flex:1}}><Button title="Save entry" busy={busy} onPress={()=>void save(false)}/></View></View>
 {entry&&<Button title="Delete entry" secondary onPress={()=>setRemove(true)}/>}</View>
 <Dialog visible={remove} title="Delete this entry?" onClose={()=>setRemove(false)} actions={<View style={{gap:10}}><Button title="Confirm delete" danger onPress={()=>{if(timer.current)clearTimeout(timer.current);setDirty(false);void journal.remove(id,openedRevision.current).then(()=>router.dismissTo('/journal' as never)).catch(e=>{setError(e.message);setRemove(false);});}}/><Button title="Keep entry" secondary onPress={()=>setRemove(false)}/></View>}>This removes the entry and its attachments when your devices sync.</Dialog>
 {guard}</Screen>;
}
