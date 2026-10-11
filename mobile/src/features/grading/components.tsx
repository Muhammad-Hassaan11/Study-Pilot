import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useCourses } from '../courses/provider';
import { useDraftGuard } from '../courses/components';
import { useGrading } from './provider';
import { courseCalculation, emptyCourseGrading, semesterCalculation, type GradingChange } from './model';

export function GradingGate({children}:{children:ReactNode}) {
  const g=useGrading(),c=useCourses();
  if(!g.ready||!c.ready)return <Screen><PageHeader title="Academic progress" back={()=>router.replace('/overview')}/>{g.loading||c.loading?<ActivityIndicator/>:<View style={{gap:12}}><Notice error>{g.error||c.error||'Grading unavailable.'}</Notice><Button title="Try again" onPress={()=>{void g.refresh();void c.refresh();}}/></View>}</Screen>;
  return children;
}
export function GradingNotice() {const g=useGrading();return g.error?<View style={{gap:10}}><Notice error>{g.error} Showing last loaded data.</Notice><Button title="Reload grading" secondary onPress={()=>void g.refresh()}/></View>:null;}
export function useGradingEditor(draft:unknown) {
  const g=useGrading();const [baseline,setBaseline]=useState(JSON.stringify(draft)),[revision,setRevision]=useState(g.data.revision);
  const [saving,setSaving]=useState(false),[saved,setSaved]=useState(false),[error,setError]=useState('');
  const attempt=useRef<GradingChange|null>(null),busy=useRef(false);
  const dirty=baseline!==JSON.stringify(draft),conflict=revision!==g.data.revision,guard=useDraftGuard(dirty,saving);
  async function submit(change:GradingChange) {
    if(busy.current)return;
    const candidate={...change,revision,operation:''};
    if(!attempt.current||JSON.stringify({...attempt.current,operation:''})!==JSON.stringify(candidate))attempt.current={...candidate,operation:randomUUID()};
    busy.current=true;setSaving(true);setError('');setSaved(false);
    try{const next=await g.save(attempt.current);setRevision(next.revision);setBaseline(JSON.stringify(draft));setSaved(true);attempt.current=null;}
    catch(e){setError((e as Error).message);}finally{busy.current=false;setSaving(false);}
  }
  const feedback=<><GradingNotice/>{!!error&&<><Notice error>{error}</Notice><Button title="Reload saved data (keep draft)" secondary disabled={saving} onPress={()=>void g.refresh()}/></>}{conflict&&<><Notice>Grading changed while you were editing. Review the current saved values shown below, then choose whether to apply this draft.</Notice><Button title="Use my draft with latest saved data" secondary disabled={saving} onPress={()=>{setRevision(g.data.revision);attempt.current=null;setError('');}}/></>}<Txt accessibilityLiveRegion="polite">{saving?'Saving…':saved&&!dirty?'Changes saved.':dirty?'Unsaved changes':'Current saved values'}</Txt></>;
  return {submit,saving,saved:saved&&!dirty,dirty,conflict,guard,feedback,setError};
}
export const gradingBack=()=>router.canGoBack()?router.back():router.replace('/gpa');
export function GradingOverview() {
  const g=useGrading(),c=useCourses();if(!g.ready||!c.ready)return null;
  const s=semesterCalculation(g.data,c.data.courses,c.selectedPeriod);
  return <Card style={{padding:18,gap:10}}><Txt variant="section">Academic progress</Txt><Txt>{s.gpa?`${s.complete?'Final semester GPA':'GPA from completed courses'}: ${s.gpa.fixed()}`:'GPA unavailable until compatible final results and credits are saved.'}</Txt><Txt variant="small">{s.included.length} included · {s.excluded.length} excluded{s.incompatible?' · Incompatible scales':''}</Txt><Button title="Open GPA planner" secondary onPress={()=>router.push({pathname:'/gpa',params:{period:c.selectedPeriod}})}/></Card>;
}
export function CourseGradingSummary({id}:{id:string}) {
  const g=useGrading();if(!g.ready)return <Notice>Grading is loading or unavailable. Open the GPA planner to retry.</Notice>;
  const c=courseCalculation(g.data.courses[id]??emptyCourseGrading(),g.data.rules);
  return <Card style={{padding:18,gap:10}}><Txt variant="label">Grading breakdown</Txt>{c.rows.map(row=><Txt key={row.id} variant="small">{row.title}: {row.weight}%</Txt>)}<Txt>Total weight: {c.total.fixed()}%</Txt><Txt>{c.earned.fixed()} earned / {c.completed.fixed()} assessed weighted course points</Txt><Txt variant="muted">{c.state}</Txt><Txt variant="small">{c.rule?`${c.rule.name} · Version ${c.rule.version}`:'No grading rules saved for this course.'}</Txt><Button title="Plan my grade" secondary onPress={()=>router.push({pathname:'/gpa',params:{course:id}})}/></Card>;
}
