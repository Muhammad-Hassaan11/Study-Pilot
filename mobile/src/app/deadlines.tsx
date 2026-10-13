import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Brand, Button, Card, ListScreen, Touch, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { activePlanner } from '@/features/planner/active-planner';
import { Chips, DeadlineRow, PlannerGate, PlannerNotice } from '@/features/planner/components';
import { usePlannerClock } from '@/features/planner/clock';
import { addDays } from '@/features/planner/time';
import { validDate } from '@/features/courses/model';
import { dueKind, deadlineDate, deadlineOverdue, compareDeadlines, type Deadline } from '@/features/planner/model';

type Entry={key:string;title?:string;item?:Deadline};
export default function Deadlines(){return <PlannerGate><List/></PlannerGate>;}
function List(){
  const {data:academic}=useCourses(),{data}=usePlanner(),{profile,visit}=useFoundation();
  const [includeArchived,setIncludeArchived]=useState(false),[filter,setFilter]=useState('All');
  const now=usePlannerClock(),zone=profile?.timezone||'UTC';
  const params=useLocalSearchParams<{week?:string;status?:string}>();
  const status=params.status==='Done'?'Done':'Pending',week=params.week&&validDate(params.week)?params.week:'';
  const setStatus=(value:string)=>router.setParams({status:value});
  useEffect(()=>visit('deadlines'),[visit]);
  const types:Record<string,string>={Tasks:'Task',Reminders:'Reminder',Assignments:'Assignment',Quizzes:'Quiz',Exams:'Exam',Projects:'Project'};
  const items=(includeArchived?data:activePlanner(data,academic.courses)).deadlines.filter(d=>d.done===(status==='Done')&&(filter==='All'||d.type===types[filter])&&(!week||(deadlineDate(d,zone)>=week&&deadlineDate(d,zone)<=addDays(week,6)))).sort(compareDeadlines);
  const groups=status==='Done'?[{title:'Completed',items}]:[{title:'Overdue',items:items.filter(d=>deadlineOverdue(d,now))},{title:'Upcoming',items:items.filter(d=>dueKind(d)!=='none'&&!deadlineOverdue(d,now))},{title:'No due date',items:items.filter(d=>dueKind(d)==='none')}];
  const rows:Entry[]=groups.filter(g=>g.items.length).flatMap(g=>[{key:`header-${g.title}`,title:`${g.title} ? ${g.items.length}`},...g.items.map(item=>({key:item.id,item}))]);
  const header=<><Brand/><View style={{gap:20}}><View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8}}><Txt variant="title" accessibilityRole="header">Deadlines</Txt><Button title="+ Add" secondary onPress={()=>router.push('/deadline-editor')}/></View><PlannerNotice/><Touch label="Include archived courses" selected={includeArchived} onPress={()=>setIncludeArchived(!includeArchived)}><Txt>{includeArchived?'? ':''}Include archived courses</Txt></Touch><Chips options={['Pending','Done']} value={status} onChange={setStatus}/><Chips options={['All','Tasks','Assignments','Quizzes','Exams','Projects','Reminders']} value={filter} onChange={setFilter}/>{!!week&&<><Txt variant="small">Week: {week} ? {addDays(week,6)} ? {zone}</Txt><Button title="Clear week filter" secondary onPress={()=>router.setParams({week:''})}/></>}{!items.length&&<Card style={{padding:22,gap:10}}><Txt variant="section">{data.deadlines.length?'No matching deadlines':'A little room to plan.'}</Txt><Txt variant="muted">{data.deadlines.length?'Try another filter or switch Pending and Done.':'Add your first assignment, quiz, exam, or project.'}</Txt></Card>}</View></>;
  return <ListScreen tab="More" data={rows} keyExtractor={row=>row.key} header={header} renderItem={row=>row.item?<DeadlineRow item={row.item} now={now} zone={zone}/>:<Txt variant="section">{row.title}</Txt>} footer={<Txt variant="small">Tap the circle when you finish. Done items can be reopened. Times use {zone}.</Txt>}/>;
}
