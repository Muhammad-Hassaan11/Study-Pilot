import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand,Button,Card,Screen,Touch,Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useNotes } from '@/features/notes/provider';
import { notePreview } from '@/features/notes/model';
import { useCourses } from '@/features/courses/provider';
export default function Notes(){const notes=useNotes(),courses=useCourses(),items=[...notes.notes].sort((a,b)=>b.updatedAt-a.updatedAt);return <Screen tab="Notes"><Brand/><View style={{gap:14}}><Txt variant="title">Notes</Txt><Txt variant="muted">Your course notes in one place.</Txt>{items.map(note=><Card key={note.id}><Touch label={`Open ${note.title}`} onPress={()=>router.push({pathname:'/course-note' as never,params:{course:note.courseId,id:note.id}})} style={{padding:15}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Icon name={note.pinned?'sparkle':'document'}/><View style={{flex:1}}><Txt variant="label">{note.title}</Txt><Txt variant="small">{courses.data.courses.find(c=>c.id===note.courseId)?.name||'Course'} · {note.category}</Txt><Txt variant="muted" numberOfLines={2}>{notePreview(note.content)||'Empty note'}</Txt></View><Icon name="chevron"/></View></Touch></Card>)}{!items.length&&<Card style={{padding:18,gap:10}}><Txt variant="muted">Create your first note from a course.</Txt><Button title="My Courses" onPress={()=>router.push('/courses')}/></Card>}</View></Screen>;}
