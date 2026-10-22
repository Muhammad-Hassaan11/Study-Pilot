import { useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, ScrollView, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Brand, Button, Card, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { DatePickerField, TimePickerField } from '@/components/date-time-picker';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { useDraftGuard } from '@/features/courses/components';
import { usePlanner } from '@/features/planner/provider';
import { Choices, PlannerGate } from '@/features/planner/components';
import { addDays, localParts } from '@/features/planner/time';
import type { PlannerChange } from '@/features/planner/model';
import { useStudyTheme } from '@/theme/provider';
import { days } from '@/features/timetable-import/schema';
import { conflicts, draftFor, normalize, proposalErrors, saveImport, startFor, type Proposal } from '@/features/timetable-import/model';
import { discardImage, pickTimetable, scanTimetable, type ImportImage } from '@/features/timetable-import/image';

export default function ImportRoute() {
  const {account}=useFoundation();
  return <PlannerGate><ImportScreen key={account?.id}/></PlannerGate>;
}
function ImportScreen() {
  const {profile}=useFoundation(), {data:academics,selectedPeriod}=useCourses(), {data,save,refresh,error:plannerError}=usePlanner(), {colors}=useStudyTheme();
  const timezone=profile?.timezone||'UTC';
  const period=academics.periods.find(p=>p.id===selectedPeriod);
  const [from,setFrom]=useState(()=>[localParts(Date.now(),timezone).date,period?.start||''].sort().at(-1)!);
  const [until,setUntil]=useState(()=>period?.end||addDays(from,112));
  const [step,setStep]=useState<1|2|3>(1),[image,setImage]=useState<ImportImage|null>(null),[rows,setRows]=useState<Proposal[]>([]);
  const [edit,setEdit]=useState<Proposal|null>(null),[photo,setPhoto]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[acknowledged,setAcknowledged]=useState(''),[done,setDone]=useState(false);
  const [accepted,setAccepted]=useState(0),[started,setStarted]=useState(false),[total,setTotal]=useState(0),[reloaded,setReloaded]=useState(false);
  const pending=useRef<PlannerChange[]>([]), cursor=useRef(0), lock=useRef(false), source=useRef<ImportImage|null>(null), abort=useRef<AbortController|null>(null), alive=useRef(true);
  const guard=useDraftGuard(!done&&(!!image||rows.length>0),busy);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort();discardImage(source.current);};},[]);
  const selected=rows.filter(r=>!r.skipped);
  const issues=step===3&&!started?conflicts(rows,academics,data,timezone,from,until):[];
  const invalid=selected.some(r=>proposalErrors(r,academics,timezone,from,until).length>0);
  const fingerprint=JSON.stringify({rows,from,until,timezone,revision:data.revision,academicRevision:academics.revision});
  const ack=acknowledged===fingerprint;
  function updateRow(row:Proposal) {setRows(old=>old.map(r=>r.id===row.id?row:r));}
  async function pick(camera:boolean) {
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try {
      const result=await pickTimetable(camera);
      if(!alive.current){discardImage(result);return;}
      if(result){discardImage(source.current);source.current=result;setImage(result);}
    }catch(e){if(alive.current)setError((e as Error).message);}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  async function scan() {
    if(!image||lock.current)return;lock.current=true;setBusy(true);setError('');
    const controller=new AbortController();abort.current=controller;
    const timer=setTimeout(()=>controller.abort(),60000);
    try{
      const result=await scanTimetable(image,controller.signal);
      if(!alive.current||controller.signal.aborted)return;
      setRows(result.classes.map(c=>{
        const matches=academics.courses.filter(v=>!v.archived&&v.periodId===selectedPeriod&&normalize(v.name)===normalize(c.course||''));
        return {...c,id:randomUUID(),courseId:matches.length===1?matches[0].id:'',reviewed:false,skipped:false};
      }));
      setStep(2);
    }catch(e){if(alive.current)setError(controller.signal.aborted?'Scan stopped. A started scan may still count towards your daily allowance.':(e as Error).message);}
    finally{clearTimeout(timer);lock.current=false;if(alive.current)setBusy(false);}
  }
  async function confirm() {
    if(lock.current)return;
    if(!started&&(invalid||!selected.length||issues.some(i=>i.kind!=='overlap')||(issues.length&&!ack)))return;
    lock.current=true;setBusy(true);setError('');setReloaded(false);
    try {
      if(!started) {
        pending.current=selected.map((p,i)=>({kind:'class',id:p.id,operation:randomUUID(),revision:data.revision+i,from:startFor(p,from),draft:draftFor(p,academics,timezone,until)}));
        setTotal(pending.current.length);
        setStarted(true);
      }
      await saveImport(pending.current,cursor.current,change=>{
        if(!alive.current)throw new Error('Import stopped.');
        return save(change);
      },count=>{cursor.current=count;if(alive.current)setAccepted(count);});
      if(alive.current){setDone(true);discardImage(source.current);source.current=null;setImage(null);}
    }catch(e){if(alive.current)setError(`${(e as Error).message} ${cursor.current} classes accepted so far. Retry resumes this import.`);}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  const back=()=>{if(busy)return;if(edit){setEdit(null);setError('');}else if(step>1&&!started){setStep(step===3?2:1);setError('');}else router.back();};
  if(done)return <Screen tab="Timetable"><Brand/><Txt variant="title">Timetable added</Txt><Notice>{accepted} classes {Platform.OS==='web'?'saved to your account.':'saved on this device. Account sync follows your normal connection status.'}</Notice><Button title="View timetable" onPress={()=>router.replace('/timetable')}/></Screen>;
  const footer=edit?<Button title="Save correction" onPress={()=>{
    const corrected={...edit,reviewed:true};
    const problems=proposalErrors(corrected,academics,timezone,from,until);
    if(problems.length){setError(problems.join(' '));return;}updateRow(corrected);setEdit(null);setError('');
  }}/>:step===1?<Button title={busy?'Reading your timetable…':'Scan timetable'} busy={busy} disabled={!image||!academics.courses.some(c=>!c.archived)} onPress={()=>void scan()}/>:step===2?<Button title="Continue to final review" disabled={invalid||!selected.length} onPress={()=>{setError('');setStep(3);}}/>:<Button title={started?`Resume import (${accepted}/${total})`:`Add ${selected.length} ${selected.length===1?'class':'classes'}`} busy={busy} disabled={!started&&(invalid||!selected.length||issues.some(i=>i.kind!=='overlap')||(issues.length>0&&!ack))} onPress={()=>void confirm()}/>;
  return <Screen tab="Timetable" footer={footer}>
    <PageHeader title="StudyPilot" back={back}/>
    <View style={{gap:18}}>
      <Txt variant="small">{step} of 3 · {timezone}</Txt>
      <Txt variant="title">{edit?'Check the details':step===1?'Import your timetable':step===2?'Review your classes':'Ready to add'}</Txt>
      {!!error&&<Notice error>{error}</Notice>}
      {image&&<Card style={{padding:10,gap:8}}><Image source={{uri:image.uri}} accessibilityLabel="Selected timetable photo" resizeMode="contain" style={{width:'100%',height:step===1?240:130}}/><Button secondary title="View photo" onPress={()=>setPhoto(true)}/></Card>}
      {step===1&&!edit&&<>
        {!academics.courses.some(c=>!c.archived)&&<Notice>Add your courses in My Courses before scanning, so each detected class has a place to save.</Notice>}
        <Txt variant="muted">Take a clear photo or choose a screenshot. We’ll prepare classes for you to review.</Txt>
        <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Take photo" disabled={busy} onPress={()=>void pick(true)}/></View><View style={{flex:1}}><Button secondary title="Choose image" disabled={busy} onPress={()=>void pick(false)}/></View></View>
        <Card style={{padding:18,gap:12}}><Txt variant="section">For best results</Txt><Txt>Keep the full table visible.</Txt><Txt>Avoid blur and shadows.</Txt><Txt>Use one timetable per import.</Txt></Card>
        <Txt variant="small">Scanning sends this image to our AI service. Up to 3 scans per study day. StudyPilot does not store the uploaded photo on its server.</Txt>
        {busy&&<Button secondary title="Stop waiting" onPress={()=>abort.current?.abort()}/>}
      </>}
      {step===2&&!edit&&<>
        <Notice>{selected.length} selected · {selected.filter(r=>proposalErrors(r,academics,timezone,from,until).length).length} need review</Notice>
        <DatePickerField label="First recurrence date" value={from} onChange={setFrom}/>
        <DatePickerField label="Last recurrence date" value={until} onChange={setUntil}/>
        <Txt variant="small">Choose the dates for this import. Classes repeat weekly within these dates. Link each class to a course you already added in My Courses.</Txt>
        {rows.map(row=>{
          const problems=proposalErrors(row,academics,timezone,from,until);
          return <Card key={row.id} style={{padding:16,gap:9,opacity:row.skipped?.55:1,borderColor:!row.skipped&&problems.length?'#C58424':colors.border}}>
            <Txt variant="section">{row.course||'Course unclear'}</Txt><Txt>{row.day||'Day unclear'} · {row.start||'--:--'}–{row.end||'--:--'}</Txt><Txt variant="small">{row.room||'Room not added'} · {academics.courses.find(c=>c.id===row.courseId)?.name||'Choose an existing course'}</Txt>
            {!row.skipped&&problems.length>0&&<Txt style={{color:colors.secondary}}>Needs review: {problems.join(' ')}</Txt>}
            <Button title="Edit details" secondary onPress={()=>{setEdit({...row});setError('');}}/>
            <Button title={row.skipped?'Include class':'Skip class'} secondary onPress={()=>updateRow({...row,skipped:!row.skipped})}/>
          </Card>;
        })}
      </>}
      {edit&&<>
        <Notice>{edit.review_reason||'Check this class against the source photo. Missing values will not be guessed.'}</Notice>
        <Field label="Detected course name" value={edit.course||''} maxLength={160} onChangeText={v=>setEdit({...edit,course:v||null})}/>
        <Choices label="Save to course" value={edit.courseId} options={academics.courses.filter(c=>!c.archived).map(c=>({id:c.id,name:`${c.name} · ${academics.periods.find(p=>p.id===c.periodId)?.name||''}`}))} onChange={v=>setEdit({...edit,courseId:v})}/>
        <Choices label="Day" value={edit.day||''} options={days.map(d=>({id:d,name:d.charAt(0).toUpperCase()+d.slice(1)}))} onChange={v=>setEdit({...edit,day:v as Proposal['day']})}/>
        <TimePickerField label="Start time" value={edit.start||''} onChange={v=>setEdit({...edit,start:v})}/>
        <TimePickerField label="End time" value={edit.end||''} onChange={v=>setEdit({...edit,end:v})}/>
        <Field label="Room (optional)" value={edit.room||''} maxLength={160} onChangeText={v=>setEdit({...edit,room:v||null})}/>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Txt>Repeat weekly</Txt><Switch accessibilityLabel="Repeat weekly" value={edit.recurrence!=='once'} onValueChange={v=>setEdit({...edit,recurrence:v?'weekly':'once',date:edit.date||from})}/></View>
        {edit.recurrence==='once'?<DatePickerField label="Class date" value={edit.date||from} onChange={v=>setEdit({...edit,date:v})}/>:<Txt variant="small">Repeats weekly from {from} to {until}. To change these dates, return to the review list.</Txt>}
        <Button title="Skip this class" secondary onPress={()=>{updateRow({...edit,skipped:true});setEdit(null);setError('');}}/>
      </>}
      {step===3&&!edit&&<>
        <Notice>{selected.length} {selected.length===1?'class':'classes'} ready · {selected.filter(r=>r.reviewed).length} reviewed · {from} to {until}</Notice>
        <Card style={{padding:18,gap:14}}><Txt variant="section">Schedule preview</Txt>{selected.map(r=><View key={r.id}><Txt variant="label">{academics.courses.find(c=>c.id===r.courseId)?.name}</Txt><Txt variant="small">{r.recurrence==='once'?r.date:`Every ${r.day}`} · {r.start}–{r.end} · {r.room||'Room not added'}</Txt></View>)}</Card>
        <Txt variant="small">You can edit these classes in your timetable after importing.</Txt>
        <Txt variant="section">Before you confirm</Txt>
        {issues.length?issues.map((i,n)=><Notice key={n} error={i.kind!=='overlap'}>{i.message}</Notice>):<Notice>No duplicate or overlapping classes found in the selected date range.</Notice>}
        {issues.some(i=>i.kind==='overlap')&&!started&&<Button title={ack?'Scheduling warnings acknowledged':'Keep these overlapping classes'} secondary onPress={()=>setAcknowledged(fingerprint)}/>}
        {!started&&<Button title="Back to review" secondary onPress={()=>setStep(2)}/>}
        {started&&<Notice>{accepted} of {total} accepted. Editing is locked while this import finishes. Retry uses the same class IDs.</Notice>}
        {started&&!!error&&<Button secondary title="Reload saved timetable" disabled={busy} onPress={async()=>{
          if(lock.current)return;lock.current=true;setBusy(true);
          try{await refresh();if(alive.current)setReloaded(true);}finally{lock.current=false;if(alive.current)setBusy(false);}
        }}/>}
        {started&&reloaded&&!!plannerError&&<Notice error>{plannerError}</Notice>}
        {started&&reloaded&&!plannerError&&<Button secondary title="Review remaining classes" disabled={busy} onPress={()=>{
          const savedIds=new Set([...pending.current.slice(0,cursor.current).map(c=>c.id),...data.series.map(s=>s.id)]);
          if(selected.every(r=>savedIds.has(r.id))){setAccepted(total);setDone(true);discardImage(source.current);source.current=null;setImage(null);return;}
          setRows(old=>old.filter(r=>!savedIds.has(r.id)));pending.current=[];cursor.current=0;
          setAccepted(0);setTotal(0);setStarted(false);setReloaded(false);setError('Already saved classes have been excluded. Review the remaining classes against the latest timetable.');setStep(2);
        }}/>}
      </>}
      <Txt variant="small">{started?'Some classes may already be saved. Resume to finish.':'Nothing is added until you confirm.'}</Txt>
    </View>
    <Modal visible={photo} onRequestClose={()=>setPhoto(false)}><View style={{flex:1,backgroundColor:colors.background,padding:24,paddingTop:55}}><Button title="Close photo" onPress={()=>setPhoto(false)}/><ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={{flexGrow:1}}>{image&&<Image source={{uri:image.uri}} resizeMode="contain" style={{width:'100%',height:650}}/>}</ScrollView></View></Modal>
    {guard}
  </Screen>;
}
