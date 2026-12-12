import { CourseControls } from '@/features/controls/components';
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect,router,useLocalSearchParams } from 'expo-router';
import { Button,Card,Dialog,Notice,Screen,Touch,Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { CoursesGate,LoadNotice,MissingCourse } from '@/features/courses/components';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { addDays,localParts } from '@/features/planner/time';
import { deadlineInstant,dueKind,occurrences } from '@/features/planner/model';
import { usePlannerClock } from '@/features/planner/clock';
import { useFoundation } from '@/features/foundation/provider';
import { useStudyTheme } from '@/theme/provider';

const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const left=(at:number,now:number)=>{const mins=Math.ceil((at-now)/60000);if(mins<60)return `Starts in ${Math.max(0,mins)} min`;const d=Math.ceil(mins/1440);return d===1?'1 day':`${d} days`;};
export default function CourseScreen(){return <CoursesGate><CourseDetail/></CoursesGate>;}
function CourseDetail(){
 const {id,tab:initial}=useLocalSearchParams<{id:string;tab?:string}>(),courses=useCourses(),planner=usePlanner(),now=usePlannerClock(),{profile}=useFoundation(),{colors}=useStudyTheme();
 const [menu,setMenu]=useState(false),[manage,setManage]=useState(false);
 if(initial==='notes')return <Redirect href={{pathname:'/notes',params:{course:id}}}/>;
 const course=courses.data.courses.find(c=>c.id===id);if(!course)return <MissingCourse/>;const zone=profile?.timezone||'UTC';
 const series=planner.data.series.filter(s=>s.versions.at(-1)?.courseId===course.id&&!s.removedFrom),schedule=series[0]?.versions.at(-1);
 const next=occurrences({...planner.data,series},localParts(now,zone).date,addDays(localParts(now,zone).date,30),zone).find(o=>!o.cancelled&&!o.issue&&o.endAt>now);
 const upcoming=planner.data.deadlines.filter(d=>d.courseId===course.id&&!d.done).sort((a,b)=>(deadlineInstant(a)||Infinity)-(deadlineInstant(b)||Infinity)).slice(0,5);
 const tasks=planner.data.deadlines.filter(d=>d.courseId===course.id),completed=tasks.filter(d=>d.done).length,progress=tasks.length?Math.round(completed/tasks.length*100):0,nextTask=tasks.find(d=>!d.done);
 const header=schedule?`${days[schedule.days[0]]} · ${schedule.start}–${schedule.end} · ${schedule.room||'Location not added'}`:'Schedule not added';
 return <Screen tab="Courses"><View style={{gap:18}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Touch label="Back to my courses" onPress={()=>router.back()}><Icon name="back"/></Touch><Txt variant="brand" style={{flex:1,textAlign:'center'}}>Kaivo</Txt><Touch label="Course options" onPress={()=>setMenu(true)}><Icon name="more"/></Touch></View>
  <View style={{gap:4}}><Txt variant="small" style={{letterSpacing:2}}>{course.code||'COURSE'}</Txt><Txt variant="title">{course.name}</Txt><Txt variant="muted">{header}</Txt></View>
  <LoadNotice/>
  {manage&&<Card style={{padding:16,gap:10}}><CourseControls course={course}/><Button title="Close" secondary onPress={()=>setManage(false)}/></Card>}
   {next?<Card style={{padding:18,gap:10,backgroundColor:colors.accent,borderWidth:0}}><Txt variant="small" style={{color:colors.onAccent,letterSpacing:2}}>NEXT CLASS</Txt><View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{flex:1}}><Txt variant="section" style={{color:colors.onAccent}}>{localParts(next.startAt,zone).date===localParts(now,zone).date?'Today':new Date(next.startAt).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',timeZone:zone})} · {localParts(next.startAt,zone).time}–{localParts(next.endAt,zone).time}</Txt><Txt style={{color:colors.onAccent}}>{next.room||'Location not added'}</Txt></View><Txt style={{backgroundColor:colors.mint,padding:8,borderRadius:18}}>{left(next.startAt,now)}</Txt><Touch label="Open timetable event" onPress={()=>router.push({pathname:'/class-editor',params:{id:next.seriesId,date:next.date}})} style={{width:46,alignItems:'center',backgroundColor:colors.surface,borderRadius:23}}><Icon name="chevron"/></Touch></View></Card>:<Notice>No upcoming class is scheduled for this course.</Notice>}
   <View style={{gap:10}}><Txt variant="section">Up next</Txt>{upcoming.map(item=><Card key={item.id}><Touch label={`Open ${item.title}`} onPress={()=>router.push({pathname:'/deadline-editor',params:{id:item.id}})} style={{padding:14}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Icon name="document"/><View style={{flex:1}}><Txt variant="label">{item.title}</Txt><Txt variant="small">{dueKind(item)==='none'?'No due date':`${item.date}${item.time?' · '+item.time:''}`}</Txt></View>{dueKind(item)==='datetime'&&<Txt style={{color:colors.success}}>{left(item.due,now)}</Txt>}<Icon name="chevron" size={18}/></View></Touch></Card>)}{!upcoming.length&&<Txt variant="muted">No upcoming work for this course.</Txt>}</View>
   <Card style={{padding:18,gap:12,backgroundColor:colors.mint}}><View style={{flexDirection:'row',alignItems:'center'}}><View style={{flex:1}}><Txt variant="section">Study progress</Txt><Txt>{completed} of {tasks.length} topics or tasks complete</Txt></View><Txt variant="section">{progress}%</Txt></View><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:progress}} style={{height:8,borderRadius:4,backgroundColor:colors.border}}><View style={{height:8,borderRadius:4,width:`${progress}%`,backgroundColor:colors.accent}}/></View><Txt variant="small">Next topic</Txt><Txt>{nextTask?.title||'Add your next study task'}</Txt><Button title="Continue studying" secondary onPress={()=>router.push('/focus')}/></Card>
   <Button title="Open Study Notes" secondary onPress={()=>router.push({pathname:'/notes',params:{course:course.id}})}/>
 </View><Dialog visible={menu} title="Course options" onClose={()=>setMenu(false)} actions={<View style={{gap:10}}><Button title="Edit course" onPress={()=>{setMenu(false);router.push({pathname:'/course-editor',params:{id:course.id}});}}/><Button title={course.archived?'Restore or remove':'Archive or remove'} secondary onPress={()=>{setMenu(false);setManage(true);}}/><Button title="Close" secondary onPress={()=>setMenu(false)}/></View>}>Manage this course and its schedule.</Dialog>
 </Screen>;
}