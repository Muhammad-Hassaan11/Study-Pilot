import { Attachments } from '@/features/writing/attachments';
import { useRef, useState } from 'react';
import { Linking, ScrollView, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Dialog, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useCourses } from '@/features/courses/provider';
import { useNotes } from '@/features/notes/provider';
import { noteCategories, type NoteCategory, type CourseNote } from '@/features/notes/model';
import { notePlainText, noteToHTML, safeNoteURL, saveNoteHTML } from '@/features/notes/rich-content';
import { NoteEditor } from '@/features/notes/editor';
import type { EditorAction, NoteEditorHandle } from '@/features/notes/editor-types';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const pad=(n:number)=>String(n).padStart(2,'0');
const iso=(d:Date)=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

export default function CourseNoteScreen(){
 const params=useLocalSearchParams<{course:string;id?:string}>(),notes=useNotes();
 if(!notes.ready&&notes.error)return <Screen><Notice error>{notes.error}</Notice><Button title="Study Notes" onPress={()=>router.dismissTo('/notes')}/></Screen>;
 if(!notes.ready)return <Screen><Txt>Loading note…</Txt></Screen>;
 return <OpenedNote key={params.id||'new'} requestedId={params.id} initialCourse={params.course}/>;
}
function OpenedNote({requestedId,initialCourse}:{requestedId?:string;initialCourse:string}){const notes=useNotes();const [existing,setExisting]=useState(()=>notes.notes.find(note=>note.id===requestedId));const found=notes.notes.find(n=>n.id===requestedId);if(!existing&&found)setExisting(found);if(requestedId&&!existing)return <Screen><Notice error>This note could not be found.</Notice><Button title="Back" onPress={()=>router.back()}/></Screen>;return <CourseNoteEditor existing={existing} initialCourse={initialCourse}/>;}

function CourseNoteEditor({existing,initialCourse}:{existing?:CourseNote;initialCourse:string}){
 const courses=useCourses(),notes=useNotes(),{colors}=useStudyTheme(),editor=useRef<NoteEditorHandle>(null);
 const openedRevision=useRef(existing?.revision??0);
 // One id per editor and a synchronous guard: repeated Save taps update this note instead of creating copies.
 const [noteId]=useState(()=>existing?.id??randomUUID()),saving=useRef(false);
 const [courseId,setCourseId]=useState(existing?.courseId??initialCourse??''),[title,setTitle]=useState(existing?.title??''),[noteDate,setNoteDate]=useState(existing?.noteDate?.slice(0,10)??iso(new Date()));
 const [initialHTML]=useState(()=>noteToHTML(existing?.content??'')),[html,setHTML]=useState(initialHTML),[pinned,setPinned]=useState(existing?.pinned??false);
 const [attachments,setAttachments]=useState(existing?.attachments??[]),[relatedTopic,setRelatedTopic]=useState(existing?.relatedTopic??'');
 const [category,setCategory]=useState<NoteCategory>(existing?.category??'Lecture');
 const [busy,setBusy]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[changed,setChanged]=useState(false),[active,setActive]=useState<string[]>([]);
 const [courseOpen,setCourseOpen]=useState(false),[calendar,setCalendar]=useState(false),[remove,setRemove]=useState(false),[discard,setDiscard]=useState(false);
 const [linkOpen,setLinkOpen]=useState(false),[linkLabel,setLinkLabel]=useState(''),[linkUrl,setLinkUrl]=useState(''),[linkError,setLinkError]=useState('');
 const course=courses.data.courses.find(c=>c.id===courseId),plain=notePlainText(saveNoteHTML(html)),words=plain?plain.split(/\s+/).length:0;
 async function save(draft=false){
  if(!title.trim()){setError('Give your note a title.');return;}
  if(!course){setError('Choose a course for this note.');return;}
  if(saving.current)return;
  saving.current=true;setBusy(true);setError('');
  try{
   const current=await editor.current!.html(),content=saveNoteHTML(current);
   if(content.length>50000)throw new Error('This note is too long. Split it into two notes before saving.');
   const saved=await notes.save({courseId,title:title.trim(),content,category,pinned,draft,noteDate,attachments,relatedTopic,aiAssisted:existing?.aiAssisted??false},noteId,openedRevision.current);
   openedRevision.current=saved.revision;
   router.dismissTo({pathname:'/notes',params:{course:courseId}});
  }catch(e){setError(e instanceof Error?e.message:'Could not save. Your writing is still here.');}finally{saving.current=false;setBusy(false);}
 }
 function format(action:EditorAction){editor.current?.format(action==='heading2'&&active.includes('heading2')?'paragraph':action);}
 function addLink(){
  const url=safeNoteURL(linkUrl);
  if(!url){setLinkError('Enter a valid web address, including https://.');return;}
  editor.current?.link(linkLabel.trim(),url);setChanged(true);setLinkOpen(false);
 }
 async function openLink(url:string){const safe=safeNoteURL(url);if(safe)try{await Linking.openURL(safe);}catch{setError('This link could not be opened.');}}
 const tools:{action:EditorAction;label:string;text:string}[]=[
  {action:'heading2',label:'Heading',text:'H₁'},{action:'bold',label:'Bold',text:'B'},{action:'italic',label:'Italic',text:'I'},
  {action:'unorderedList',label:'Bullet list',text:'• ≡'},{action:'orderedList',label:'Numbered list',text:'1.'},{action:'checkboxList',label:'Checklist',text:'☑'},
 ];
 return <Screen decorated={false} footer={<View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name={changed?'document':'check'} size={15} color={colors.secondary}/><Txt variant="small" style={{flex:1}}>{busy?'Saving…':changed?'Unsaved changes':existing?'Saved note':'New note · tap Save when ready'}</Txt><Txt variant="small">{words} {words===1?'word':'words'}</Txt></View>}>
  <View style={{gap:18}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}><Touch label="Close note" onPress={()=>changed?setDiscard(true):router.back()}><Icon name="close"/></Touch><View style={{flex:1}}><Txt variant="section" style={{fontSize:23}}>{existing?'Study note':'New study note'}</Txt><Txt variant="small">Capture what matters.</Txt></View><Touch label="Save note" disabled={busy||!ready} onPress={()=>void save()} style={{backgroundColor:colors.accent,paddingHorizontal:18,borderRadius:20,opacity:(busy||!ready)?0.5:1}}><Txt style={{fontFamily:fonts.semibold,color:colors.onAccent,fontSize:14}}>{busy?'Saving…':'Save'}</Txt></Touch></View>
   <View style={{flexDirection:'row',gap:8}}><PickerButton label={course?.name??'Choose course'} icon="cap" onPress={()=>setCourseOpen(true)}/><PickerButton label={new Date(noteDate+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})} icon="calendar" onPress={()=>setCalendar(true)}/></View>
   <View style={{borderWidth:1,borderColor:colors.border,borderRadius:18,backgroundColor:colors.surface,overflow:'hidden'}}>
    <View style={{paddingHorizontal:16,paddingTop:18,paddingBottom:12,gap:8}}><Txt variant="small" style={{letterSpacing:1.5,fontSize:10,fontFamily:fonts.semibold}}>STUDY NOTES</Txt><TextInput accessibilityLabel="Note title" placeholder="Give your note a title" placeholderTextColor={colors.secondary} maxLength={160} value={title} onChangeText={value=>{setTitle(value);setChanged(true);}} multiline style={{fontFamily:fonts.display,fontSize:28,lineHeight:34,color:colors.ink,padding:0,minHeight:40}}/></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={{borderTopWidth:1,borderBottomWidth:1,borderColor:colors.border,backgroundColor:colors.muted}} contentContainerStyle={{padding:5,gap:2}}>
     {tools.map(tool=><Touch key={tool.action} label={tool.label} selected={active.includes(tool.action)} disabled={!ready||busy} onPress={()=>format(tool.action)} style={{width:42,minWidth:42,borderRadius:8,alignItems:'center',backgroundColor:active.includes(tool.action)?colors.mint:'transparent'}}><Txt style={{fontFamily:tool.action==='bold'?fonts.bold:fonts.regular,fontStyle:tool.action==='italic'?'italic':'normal',fontSize:19,color:active.includes(tool.action)?colors.success:colors.ink}}>{tool.text}</Txt></Touch>)}
     <Touch label="Add link" disabled={!ready||busy} onPress={()=>{setLinkLabel('');setLinkUrl('');setLinkError('');setLinkOpen(true);}} style={{width:42,minWidth:42,alignItems:'center'}}><Icon name="link" size={19}/></Touch>
     <Touch label="Undo" disabled={!ready||busy} onPress={()=>format('undo')} style={{width:42,minWidth:42,alignItems:'center'}}><Txt>↶</Txt></Touch><Touch label="Redo" disabled={!ready||busy} onPress={()=>format('redo')} style={{width:42,minWidth:42,alignItems:'center'}}><Txt>↷</Txt></Touch>
    </ScrollView>
    <NoteEditor ref={editor} initialHTML={initialHTML} colors={colors} onReady={()=>setReady(true)} onSelection={setActive} onChange={value=>{setHTML(value);setChanged(true);}} onLink={url=>void openLink(url)}/>
   </View>
   <View style={{flexDirection:'row',gap:8}}>{noteCategories.map(value=><Button key={value} title={value} secondary={category!==value} onPress={()=>{setCategory(value);setChanged(true);}}/>)}</View>
   <Field label="Related topic (optional)" value={relatedTopic} onChangeText={value=>{setRelatedTopic(value);setChanged(true);}}/>
   <Attachments value={attachments} onChange={value=>{setAttachments(value);setChanged(true);}}/>
   <Button title="Save draft" secondary disabled={busy||!ready} onPress={()=>void save(true)}/>
   {notes.pending>0&&<Txt variant="small">Saved on this device - Pending sync</Txt>}
   {existing?.aiAssisted&&<Notice>AI assistance - Review explanations against your course material.</Notice>}
   {!course&&<Touch label="Write in Daily Journal" onPress={()=>router.push('/journal' as never)}><Txt variant="muted">Writing about your day? Open Daily Journal. No course needed.</Txt></Touch>}
   <Txt variant="small">Select text to format it, or choose a style and start typing. Tap a checkbox to complete a task.</Txt>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Touch label={pinned?'Unpin note':'Pin note'} selected={pinned} onPress={()=>{setPinned(!pinned);setChanged(true);}} style={{paddingHorizontal:12,backgroundColor:pinned?colors.mint:colors.muted}}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Icon name="sparkle" size={16}/><Txt variant="small">{pinned?'Pinned note':'Pin note'}</Txt></View></Touch>{existing&&<Touch label="Delete note" onPress={()=>setRemove(true)}><Icon name="trash" size={20} color={colors.danger}/></Touch>}</View>
   {!!error&&<Notice error>{error}</Notice>}
  </View>
  <CourseDialog visible={courseOpen} close={()=>setCourseOpen(false)} courses={courses.data.courses.map(c=>({id:c.id,label:c.name}))} value={courseId} choose={value=>{setCourseId(value);setChanged(true);}}/>
  <Calendar visible={calendar} close={()=>setCalendar(false)} value={noteDate} choose={value=>{setNoteDate(value);setChanged(true);}}/>
  <Dialog visible={linkOpen} title="Add a link" onClose={()=>setLinkOpen(false)} actions={<View style={{gap:14}}><Field label="Link text (optional)" value={linkLabel} onChangeText={setLinkLabel} placeholder="Uses your selected text"/><Field label="Web address" value={linkUrl} onChangeText={setLinkUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://example.com" error={linkError}/><Button title="Insert link" onPress={addLink}/><Button title="Cancel" secondary onPress={()=>setLinkOpen(false)}/></View>}>Link to a study guide, article, or class resource.</Dialog>
  <Dialog visible={discard} title="Discard unsaved changes?" onClose={()=>setDiscard(false)} actions={<View style={{gap:10}}><Button title="Keep editing" onPress={()=>setDiscard(false)}/><Button title="Discard changes" secondary onPress={()=>router.back()}/></View>}>Save your note to keep your latest writing.</Dialog>
  <Dialog visible={remove} title="Delete this note?" onClose={()=>setRemove(false)} actions={<View style={{gap:10}}><Button title="Delete note" danger onPress={()=>void notes.remove(existing!.id,openedRevision.current).then(()=>router.back()).catch(()=>{setRemove(false);setError('Could not delete this note.');})}/><Button title="Keep note" secondary onPress={()=>setRemove(false)}/></View>}>This will remove the note from your course.</Dialog>
 </Screen>;
}
function PickerButton({label,icon,onPress}:{label:string;icon:'cap'|'calendar';onPress:()=>void}){const {colors}=useStudyTheme();return <Touch label={label} onPress={onPress} style={{flex:1,minWidth:0,padding:10,borderWidth:1,borderColor:colors.border,backgroundColor:icon==='cap'?colors.mint:colors.surface}}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Icon name={icon} size={18}/><Txt style={{fontSize:11,flex:1}} numberOfLines={1}>{label}</Txt><Icon name="chevron" size={13}/></View></Touch>}
function CourseDialog({visible,close,courses,value,choose}:{visible:boolean;close:()=>void;courses:{id:string;label:string}[];value:string;choose:(id:string)=>void}){return <Dialog visible={visible} title="Choose course" onClose={close} actions={<View style={{gap:6}}>{courses.map(c=><Button key={c.id} title={`${c.id===value?'✓ ':''}${c.label}`} secondary onPress={()=>{choose(c.id);close();}}/>)}</View>}>Select the course for this note.</Dialog>}
function Calendar({visible,close,value,choose}:{visible:boolean;close:()=>void;value:string;choose:(value:string)=>void}){const {colors}=useStudyTheme();const chosen=new Date(value+'T12:00:00'),[month,setMonth]=useState(new Date(chosen.getFullYear(),chosen.getMonth(),1)),first=month.getDay(),days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),cells=Array.from({length:first+days},(_,i)=>i<first?0:i-first+1);return <Dialog visible={visible} title={month.toLocaleDateString(undefined,{month:'long',year:'numeric'})} onClose={close} actions={<View style={{gap:8}}><View style={{flexDirection:'row'}}><Button title="‹" secondary onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}/><View style={{flex:1}}/><Button title="›" secondary onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}/></View><View style={{flexDirection:'row',flexWrap:'wrap'}}>{cells.map((day,i)=>day?<Touch key={i} label={`Choose ${day}`} onPress={()=>{choose(iso(new Date(month.getFullYear(),month.getMonth(),day)));close();}} style={{width:'14.28%',minWidth:0,height:40,alignItems:'center',backgroundColor:value===iso(new Date(month.getFullYear(),month.getMonth(),day))?colors.mint:'transparent'}}><Txt style={{fontSize:12}}>{day}</Txt></Touch>:<View key={i} style={{width:'14.28%',height:40}}/>)}</View></View>}>Choose the note date.</Dialog>}
