import { useEffect, useRef, useState } from 'react';
import { Image, Platform, ScrollView, Switch, View } from 'react-native';
import { Modal } from '@/components/modal';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand, Button, Card, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { StripBar } from '@/components/offline-strip';
import { quietText } from '@/lib/network-error';
import { DatePickerField, TimePickerField } from '@/components/date-time-picker';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { useDraftGuard } from '@/features/courses/components';
import { usePlanner } from '@/features/planner/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { Choices, PlannerGate } from '@/features/planner/components';
import { addDays, localParts, monday } from '@/features/planner/time';
import type { PlannerChange } from '@/features/planner/model';
import { useStudyTheme } from '@/theme/provider';
import { days } from '@/features/timetable-import/schema';
import { conflicts, draftFor, linkCourses, newCourses, proposalErrors, saveImport, startFor, withNewCourses, type Proposal } from '@/features/timetable-import/model';
import type { Change, Course } from '@/features/courses/model';
import { discardImage, pickTimetable, scanTimetableSmart, type ImportImage } from '@/features/timetable-import/image';
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { pickPdf, pdfRenderAvailable } from '@/features/pdf/read';
import { aiPageNote, PDF_MESSAGES } from '@/features/pdf/model';

export default function ImportRoute() {
  const {account}=useFoundation();
  return <PlannerGate><ImportScreen key={account?.id}/></PlannerGate>;
}
function ImportScreen() {
  const {profile}=useFoundation(), {data:academics,selectedPeriod,save:saveCourse}=useCourses(), {data,save,refresh,error:plannerError}=usePlanner(), {colors}=useStudyTheme();
  const timezone=profile?.timezone||'UTC', now=usePlannerClock();
  const period=academics.periods.find(p=>p.id===selectedPeriod);
  // Classes start from this week's Monday, so the current week of the timetable shows the whole schedule.
  const [from,setFrom]=useState(()=>[monday(localParts(Date.now(),timezone).date),period?.start||''].sort().at(-1)!);
  const [until,setUntil]=useState(()=>period?.end||addDays(from,112));
  const [step,setStep]=useState<1|2|3>(1),[image,setImage]=useState<ImportImage|null>(null),[rows,setRows]=useState<Proposal[]>([]);
  const [edit,setEdit]=useState<Proposal|null>(null),[photo,setPhoto]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[acknowledged,setAcknowledged]=useState(''),[done,setDone]=useState(false);
  const insets=useSafeAreaInsets();
  const [offline,setOffline]=useState(''),[scanSource,setScanSource]=useState<'device'|'ai'|null>(null);
  const smart=useSmartSettings(), onDevice=!!smart.value?.photoScan;
  const [accepted,setAccepted]=useState(0),[started,setStarted]=useState(false),[total,setTotal]=useState(0),[reloaded,setReloaded]=useState(false),[courseCount,setCourseCount]=useState(0);
  const pending=useRef<PlannerChange[]>([]), cursor=useRef(0), lock=useRef(false), source=useRef<ImportImage|null>(null), abort=useRef<AbortController|null>(null), alive=useRef(true);
  // Courses this import adds, with fixed operation ids so a retry never creates a course twice.
  const created=useRef<{course:Course;operation:string}[]>([]);
  const guard=useDraftGuard(!done&&(!!image||rows.length>0),busy);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort();discardImage(source.current);};},[]);
  const selected=rows.filter(r=>!r.skipped);
  const planned=withNewCourses(rows,academics,selectedPeriod);
  const adding=newCourses(rows,academics,selectedPeriod);
  const issues=step===3&&!started?conflicts(rows,planned,data,timezone,from,until):[];
  const invalid=selected.some(r=>proposalErrors(r,planned,timezone,from,until).length>0);
  const fingerprint=JSON.stringify({rows,from,until,timezone,revision:data.revision,academicRevision:academics.revision});
  const ack=acknowledged===fingerprint;
  function updateRow(row:Proposal) {setRows(old=>old.map(r=>r.id===row.id?row:r));}
  const pdfNote=image?.pdf?[image.pdf.note,aiPageNote(image.pdf.total)].filter(Boolean).join(' '):'';
  async function pick(camera:boolean|'pdf') {
    if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try {
      const result=camera==='pdf'?await pickPdf():await pickTimetable(camera);
      if(!alive.current){discardImage(result);return;}
      if(result){discardImage(source.current);source.current=result;setImage(result);setOffline('');}
    }catch(e){if(alive.current)setError((e as Error).message);}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  // On-device first (spec 029 REQ-OCR); "Scan with AI" sends the same photo to the existing server scan.
  async function scan(forceAi=false) {
    if(!image||lock.current)return;lock.current=true;setBusy(true);setError('');setOffline('');
    const controller=new AbortController();abort.current=controller;
    const timer=setTimeout(()=>controller.abort(),60000);
    try{
      const outcome=await scanTimetableSmart(image,controller.signal,{onDevice,forceAi});
      if(!alive.current||controller.signal.aborted)return;
      if('offline' in outcome){setOffline(outcome.offline);setStep(1);return;}
      const result=outcome.result;setScanSource(outcome.source);
      setRows(linkCourses(result.classes.map(c=>({...c,id:randomUUID(),courseId:'',reviewed:false,skipped:false})),academics,selectedPeriod,randomUUID));
      setStep(2);
    }catch(e){
      // A PDF with no readable text keeps page 1, so the student can still choose "Scan with AI" (spec 034).
      if(alive.current&&image.pdf&&(e as Error).message===PDF_MESSAGES.noText){setOffline(PDF_MESSAGES.noText);setStep(1);return;}
      if(alive.current)setError(controller.signal.aborted?'Scan stopped. You can scan again whenever you are ready.':(e as Error).message);}
    finally{clearTimeout(timer);lock.current=false;if(alive.current)setBusy(false);}
  }
  async function confirm() {
    if(lock.current)return;
    if(!started&&(invalid||!selected.length||issues.some(i=>i.kind!=='overlap')||(issues.length&&!ack)))return;
    lock.current=true;setBusy(true);setError('');setReloaded(false);
    try {
      if(!started) {
        created.current=adding.map(course=>({course,operation:randomUUID()}));
        setCourseCount(adding.length);
        pending.current=selected.map((p,i)=>({kind:'class',id:p.id,operation:randomUUID(),revision:data.revision+i,from:startFor(p,from),draft:draftFor(p,planned,timezone,until)}));
        setTotal(pending.current.length);
        setStarted(true);
      }
      // New courses are saved first, so each class has its course in My Courses before it is added.
      let revision=academics.revision;
      for(const {course,operation} of created.current){
        if(academics.courses.some(c=>c.id===course.id))continue;
        if(!alive.current)throw new Error('Import stopped.');
        const {id,archived,...draft}=course;
        const change:Change={kind:'course',id,operation,revision,draft};
        revision=(await saveCourse(change)).revision;
      }
      await saveImport(pending.current,cursor.current,change=>{
        if(!alive.current)throw new Error('Import stopped.');
        return save(change);
      },count=>{cursor.current=count;if(alive.current)setAccepted(count);});
      if(alive.current){setDone(true);discardImage(source.current);source.current=null;setImage(null);}
    }catch(e){if(alive.current)setError(`${quietText((e as Error).message)} ${cursor.current} classes accepted so far. Retry resumes this import.`);}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  function viewTimetable() {
    // Open on the first day from today that has an imported class.
    const today=localParts(now,timezone).date;
    const date=Array.from({length:7},(_,i)=>addDays(today,i)).find(d=>selected.some(r=>r.recurrence==='once'?r.date===d:r.day===days[new Date(d+'T12:00:00Z').getUTCDay()]))||today;
    router.replace({pathname:'/timetable',params:{date,course:''}});
  }
  const back=()=>{if(busy)return;if(edit){setEdit(null);setError('');}else if(step>1&&!started){setStep(step===3?2:1);setError('');}else router.back();};
  if(done)return <Screen tab="Timetable"><Brand/><Txt variant="title">Timetable added</Txt><Notice>{accepted} classes{courseCount?` and ${courseCount} new ${courseCount===1?'course':'courses'}`:''} {Platform.OS==='web'?'saved to your account.':'saved on this device.'}</Notice><Button title="View timetable" onPress={viewTimetable}/></Screen>;
  const footer=edit?<Button title="Save correction" onPress={()=>{
    const next=linkCourses(rows.map(r=>r.id===edit.id?{...edit,reviewed:true}:r),academics,selectedPeriod,randomUUID);
    const problems=proposalErrors(next.find(r=>r.id===edit.id)!,withNewCourses(next,academics,selectedPeriod),timezone,from,until);
    if(problems.length){setError(problems.join(' '));return;}setRows(next);setEdit(null);setError('');
  }}/>:step===1?<Button title={busy?'Reading your timetable…':'Scan timetable'} busy={busy} disabled={!image||!period||!smart.ready} onPress={()=>void scan()}/>:step===2?<Button title="Continue to final review" disabled={invalid||!selected.length} onPress={()=>{setError('');setStep(3);}}/>:<Button title={started?`Resume import (${accepted}/${total})`:`Add ${selected.length} ${selected.length===1?'class':'classes'}`} busy={busy} disabled={!started&&(invalid||!selected.length||issues.some(i=>i.kind!=='overlap')||(issues.length>0&&!ack))} onPress={()=>void confirm()}/>;
  return <Screen tab="Timetable" footer={footer}>
    <PageHeader title="Kaivo" back={back}/>
    <View style={{gap:18}}>
      <Txt variant="small">{step} of 3 · {timezone}</Txt>
      <Txt variant="title">{edit?'Check the details':step===1?'Import your timetable':step===2?'Review your classes':'Ready to add'}</Txt>
      {!!error&&<Notice error>{error}</Notice>}
      {!!offline&&!edit&&step===1&&<Txt variant="small">{offline}</Txt>}
      {!!pdfNote&&!edit&&step<3&&<Txt variant="small">{pdfNote}</Txt>}
      {image&&<Card style={{padding:10,gap:8}}><Image source={{uri:image.uri}} accessibilityLabel={image.pdf?"Page 1 of the selected PDF":"Selected timetable photo"} resizeMode="contain" style={{width:'100%',height:step===1?240:130}}/><Button secondary title="View photo" onPress={()=>setPhoto(true)}/></Card>}
      {step===1&&!edit&&<>
        {period?<Txt variant="small">Courses from the photo are added to {period.name} in My Courses.</Txt>:<><Notice>Add an academic period, like Fall 2026, before scanning. New courses from the photo are saved in it.</Notice><Button secondary title="Add academic period" onPress={()=>router.push('/period-editor')}/></>}
        <Txt variant="muted">Take a clear photo or choose a screenshot. We’ll prepare classes for you to review.</Txt>
        <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Take photo" disabled={busy} onPress={()=>void pick(true)}/></View><View style={{flex:1}}><Button secondary title="Choose image" disabled={busy} onPress={()=>void pick(false)}/></View></View>
        {pdfRenderAvailable?<Button secondary title="Choose PDF" disabled={busy} onPress={()=>void pick('pdf')}/>:Platform.OS==='android'&&<Txt variant="small">Choosing a PDF needs the latest version of the app.</Txt>}
        <Card style={{padding:18,gap:12}}><Txt variant="section">For best results</Txt><Txt>Keep the full table visible.</Txt><Txt>Avoid blur and shadows.</Txt><Txt>Use one timetable per import.</Txt></Card>
        <Txt variant="small">{image?.pdf?'Kaivo reads the PDF on this phone. If it can’t, scanning sends page 1 to our AI service.':onDevice?'Kaivo first reads the photo on this phone. If it can’t, scanning sends the image to our AI service.':'Scanning sends this image to our AI service.'} Kaivo does not store the uploaded file on its server.</Txt>
        {!!offline&&<Button needsInternet secondary title="Scan with AI" disabled={busy||!image||!period} onPress={()=>void scan(true)}/>}
        {busy&&<Button secondary title="Stop waiting" onPress={()=>abort.current?.abort()}/>}
      </>}
      {step===2&&!edit&&<>
        {scanSource==='device'&&!started&&<><Txt variant="small">Read on this phone. If something looks off, scan the same photo with AI.</Txt><Button needsInternet secondary title="Scan with AI" disabled={busy} onPress={()=>void scan(true)}/></>}
        <Notice>{selected.length} selected · {selected.filter(r=>proposalErrors(r,planned,timezone,from,until).length).length} need review{adding.length?` · ${adding.length} new ${adding.length===1?'course':'courses'}`:''}</Notice>
        {/* Classes repeat weekly across the academic period; dates are asked only when the period has none. */}
        {period?.start&&period?.end?<Txt variant="small">Classes repeat weekly until {period.end}. Courses not in My Courses yet are added there when you confirm.</Txt>:<>
        <DatePickerField label="Classes start on" value={from} onChange={setFrom}/>
        <DatePickerField label="Classes end on" value={until} onChange={setUntil}/>
        <Txt variant="small">Your academic period has no dates, so choose when these classes run. They repeat weekly. Courses not in My Courses yet are added there when you confirm.</Txt></>}
        {rows.map(row=>{
          const problems=proposalErrors(row,planned,timezone,from,until);
          return <Card key={row.id} style={{padding:16,gap:9,opacity:row.skipped?.55:1,borderColor:!row.skipped&&problems.length?'#C58424':colors.border}}>
            <Txt variant="section">{row.course||'Course unclear'}</Txt><Txt>{row.day||'Day unclear'} · {row.start||'--:--'}–{row.end||'--:--'}</Txt><Txt variant="small">{row.room||'Room not added'} · {!row.courseId?'Course name needed':academics.courses.some(c=>c.id===row.courseId)?'In My Courses':'New course'}</Txt>
            {!row.skipped&&problems.length>0&&<Txt style={{color:colors.secondary}}>Needs review: {problems.join(' ')}</Txt>}
            <Button title="Edit details" secondary onPress={()=>{setEdit({...row});setError('');}}/>
            <Button title={row.skipped?'Include class':'Skip class'} secondary onPress={()=>updateRow({...row,skipped:!row.skipped})}/>
          </Card>;
        })}
      </>}
      {edit&&<>
        <Notice>{edit.review_reason||'Check this class against the source photo. Missing values will not be guessed.'}</Notice>
        <Field label="Course name" value={edit.course||''} maxLength={160} hint={!edit.course?.trim()?undefined:linkCourses([edit],academics,selectedPeriod,()=>'new')[0].courseId==='new'?'New course, added to My Courses when you confirm.':'Already in My Courses.'} onChangeText={v=>setEdit({...edit,course:v||null})}/>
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
        <Card style={{padding:18,gap:14}}><Txt variant="section">Schedule preview</Txt>{selected.map(r=><View key={r.id}><Txt variant="label">{planned.courses.find(c=>c.id===r.courseId)?.name}{academics.courses.some(c=>c.id===r.courseId)?'':' · New'}</Txt><Txt variant="small">{r.recurrence==='once'?r.date:`Every ${r.day}`} · {r.start}–{r.end} · {r.room||'Room not added'}</Txt></View>)}</Card>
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
        {started&&reloaded&&!plannerError&&<Button needsInternet={Platform.OS==='web'} secondary title="Review remaining classes" disabled={busy} onPress={()=>{
          const savedIds=new Set([...pending.current.slice(0,cursor.current).map(c=>c.id),...data.series.map(s=>s.id)]);
          if(selected.every(r=>savedIds.has(r.id))){setAccepted(total);setDone(true);discardImage(source.current);source.current=null;setImage(null);return;}
          setRows(old=>old.filter(r=>!savedIds.has(r.id)));pending.current=[];cursor.current=0;
          setAccepted(0);setTotal(0);setStarted(false);setReloaded(false);setError('Already saved classes have been excluded. Review the remaining classes against the latest timetable.');setStep(2);
        }}/>}
      </>}
      <Txt variant="small">{started?'Some classes may already be saved. Resume to finish.':'Nothing is added until you confirm.'}</Txt>
    </View>
    <Modal visible={photo} onRequestClose={()=>setPhoto(false)}><View style={{flex:1,backgroundColor:colors.background,padding:24,paddingTop:Math.max(55,insets.top+12)}}><Button title="Close photo" onPress={()=>setPhoto(false)}/><ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={{flexGrow:1}}>{image&&<Image source={{uri:image.uri}} resizeMode="contain" style={{width:'100%',height:650}}/>}</ScrollView></View><StripBar/></Modal>
    {guard}
  </Screen>;
}
