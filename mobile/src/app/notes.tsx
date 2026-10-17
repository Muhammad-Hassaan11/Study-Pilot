import { notePlainText } from '@/features/notes/rich-content';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Brand,Button,Card,Notice,Screen,Touch,Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useNotes } from '@/features/notes/provider';
import { notePreview } from '@/features/notes/model';
import { useCourses } from '@/features/courses/provider';
import { useStudyTheme } from '@/theme/provider';
import { WritingAssistant } from '@/features/writing/assistant';
export default function Notes(){
 const notes=useNotes(),courses=useCourses(),{colors}=useStudyTheme(),params=useLocalSearchParams<{course?:string}>();
 const [syncError,setSyncError]=useState(''),[chooseCourse,setChooseCourse]=useState(false);
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('All');
 const items=[...notes.notes].filter(n=>(!params.course||n.courseId===params.course)&&(filter==='All'||(filter==='Pinned'?n.pinned:n.category===filter))&&`${n.title} ${notePlainText(n.content)}`.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt);
 const ids=[...new Set(items.map(n=>n.courseId))],course=courses.data.courses.find(c=>c.id===params.course);
 return <Screen tab="Notes" decorated={false}><Brand back/><View style={{gap:18}}><View style={{gap:6}}><Txt variant="title">Study Notes</Txt><Txt variant="muted" style={{fontSize:18}}>Your course material, kept together.</Txt></View>
 {!!params.course&&<View style={{gap:8}}><Txt variant="section">{course?.name||'Course notes'}</Txt><Button title="All courses" secondary onPress={()=>router.setParams({course:''})}/></View>}
 <View style={{flexDirection:'row',gap:10,alignItems:'center'}}><TextInput accessibilityLabel="Search notes" placeholder="Search notes" placeholderTextColor={colors.secondary} value={search} onChangeText={setSearch} style={{flex:1,minWidth:0,minHeight:50,borderRadius:14,borderWidth:1,borderColor:colors.border,paddingHorizontal:12,color:colors.ink,fontSize:15,backgroundColor:colors.surface}}/><Touch label="New note" onPress={()=>router.push({pathname:'/course-note',params:{course:params.course??''}})} style={{paddingHorizontal:14,minHeight:50,borderRadius:25,backgroundColor:'#FFC35C'}}><Txt style={{color:'#091C30'}}>+ New note</Txt></Touch></View>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{['All','Pinned','Lecture','Revision'].map(value=><Touch key={value} label={`Filter ${value}`} selected={filter===value} onPress={()=>setFilter(value)} style={{paddingHorizontal:13,backgroundColor:filter===value?colors.accent:colors.surface,borderColor:colors.border}}><Txt style={{color:filter===value?colors.onAccent:colors.ink}}>{value}</Txt></Touch>)}</View>
 {!notes.ready&&<Txt>Loading your notes…</Txt>}{!!notes.error&&<><Notice error>{notes.error}</Notice><Button title="Retry sync" secondary onPress={()=>void notes.refresh()}/></>}{notes.pending>0&&<Txt variant="small">Saved on this device · Pending sync</Txt>}
 {!!syncError&&<Notice error>{syncError}</Notice>}
 {notes.conflicts.map(c=><Card key={c.id} style={{padding:16,gap:10}}><Txt variant="section">Two versions to review</Txt><Txt variant="label">This device: {c.local.title}</Txt><Txt>{notePreview(c.local.content)}</Txt><Txt variant="label">Other device: {c.remote.title}</Txt><Txt>{notePreview(c.remote.content)}</Txt><Button title="Keep both note versions" onPress={()=>void notes.keepBoth(c.id).catch(e=>setSyncError(e.message))}/></Card>)}
 {!params.course&&<View style={{gap:7}}><Touch label="Choose course" onPress={()=>setChooseCourse(!chooseCourse)}><Txt variant="small">{chooseCourse?'Hide courses':'Choose course'}</Txt></Touch>{chooseCourse&&courses.data.courses.filter(c=>!c.archived).map(c=><Button key={c.id} title={c.name} secondary onPress={()=>router.setParams({course:c.id})}/>)}</View>}
 {ids.map(id=>{const c=courses.data.courses.find(x=>x.id===id),group=items.filter(n=>n.courseId===id);return <Card key={id} style={{padding:6,backgroundColor:colors.mint,gap:7}}><Touch label={`Notes for ${c?.name||'course'}`} onPress={()=>router.setParams({course:id})} style={{padding:10}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Icon name="cap" size={30}/><View style={{flex:1}}><Txt variant="section">{c?.name||'Archived course'}{c?.code?` · ${c.code}`:''}</Txt><Txt variant="small">{group.length} {group.length===1?'note':'notes'}</Txt></View><Icon name="chevron"/></View></Touch>{group.map(note=><Card key={note.id}><Touch label={`Open note ${note.title}`} onPress={()=>router.push({pathname:'/course-note',params:{course:id,id:note.id}})} style={{padding:14}}><View style={{flexDirection:'row',gap:12,alignItems:'flex-start'}}><Icon name={note.pinned?'sparkle':'document'}/><View style={{flex:1,gap:5}}><Txt variant="section" style={{fontSize:21}}>{note.title}</Txt><Txt variant="small">{new Date(note.updatedAt).toLocaleDateString(undefined,{day:'numeric',month:'short'})} · {note.category}{note.draft?' · Draft':''}{note.aiAssisted?' · AI assistance':''}</Txt><Txt variant="muted" numberOfLines={2}>{notePreview(note.content)||'Empty note'}</Txt></View><Icon name="chevron" size={18}/></View></Touch></Card>)}</Card>;})}
 {notes.ready&&!items.length&&<Card style={{padding:22,gap:10}}><Txt variant="section">{search||filter!=='All'?'No matching notes.':'Your study notes will appear here.'}</Txt><Txt variant="muted">{search?'Try another search.':'Create a note and choose the course it belongs to.'}</Txt></Card>}
 {course&&<WritingAssistant kind="note" course={course.id} courseName={course.name} notes={items}/>}
 <Notice>Your existing course notes are here. Only you can see them.</Notice></View></Screen>;
}
