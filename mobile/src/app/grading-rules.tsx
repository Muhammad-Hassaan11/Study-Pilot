import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { Button, Card, Field, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { useCourses } from '@/features/courses/provider';
import { useGrading } from '@/features/grading/provider';
import { courseCalculation, emptyCourseGrading, exampleRules, validateRule, type RuleDraft } from '@/features/grading/model';
import { GradingGate, gradingBack, useGradingEditor } from '@/features/grading/components';
import { useStudyTheme } from '@/theme/provider';
export default function Rules(){return <GradingGate><Editor/></GradingGate>;}
function Editor(){
  const g=useGrading(),c=useCourses(),{colors}=useStudyTheme();
  const {course}=useLocalSearchParams<{course?:string}>();
  const nextVersion=(g.data.rules.find(r=>r.id===g.data.defaultRule)?.version??0)+1;
  const courseRule=course?g.data.courses[course]?.ruleId:undefined;
  const current=g.data.rules.find(r=>r.id===(courseRule||g.data.defaultRule));
  const [draft,setDraft]=useState<RuleDraft>(()=>current?{name:current.name,maximum:current.maximum,rounding:current.rounding,bands:current.bands}:exampleRules());
  const active=c.data.courses.filter(c=>!c.archived&&!courseCalculation(g.data.courses[c.id]??emptyCourseGrading(),g.data.rules).final);
  const [applyTo,setApplyTo]=useState(active.map(c=>c.id)),[review,setReview]=useState(false),[id]=useState(randomUUID);
  const fields=useRef<Record<string,TextInput|null>>({}),[showErrors,setShowErrors]=useState(false);
  const errors=validateRule(draft),editor=useGradingEditor({draft,applyTo}),disabled=editor.saving||editor.saved;
  const update=(d:RuleDraft)=>{setDraft(d);setReview(false);};
  function preview(){setShowErrors(true);const invalid=Object.keys(errors)[0];if(invalid){fields.current[invalid]?.focus();editor.setError(errors[invalid]);return;}setReview(true);}
  return <Screen footer={<View style={{gap:8}}>{editor.saved?<Button title="Done" onPress={gradingBack}/>:<Button title={review?'Confirm and save grading version':'Review grading system'} busy={editor.saving} disabled={editor.conflict} onPress={()=>review?void editor.submit({kind:'rule',id,draft,applyTo,revision:0,operation:''}):preview()}/>}</View>}><PageHeader title="University grading" back={gradingBack}/><View style={{gap:18}}>
    <Txt variant="muted">Enter your university’s fixed marks ranges.</Txt>
    {!current&&<Notice>Example values · replace with your university’s rules. These are unsaved examples until you review and save.</Notice>}
    <Field ref={r=>{fields.current.name=r;}} label="System name" value={draft.name} editable={!disabled} error={showErrors?errors.name:undefined} onChangeText={name=>update({...draft,name})}/>
    <Field ref={r=>{fields.current.maximum=r;}} label="Maximum GPA" value={draft.maximum} keyboardType="decimal-pad" editable={!disabled} error={showErrors?errors.maximum:undefined} onChangeText={maximum=>update({...draft,maximum})}/>
    <Txt variant="label">Marks (%) · Grade · Points</Txt>
    {draft.bands.map((band,index)=><Card key={index} style={{padding:14,gap:12}}><Txt variant="label">Grade band {index+1}</Txt>
      {(['lower','upper','label','points'] as const).map(key=><Field key={key} ref={r=>{fields.current[`bands.${index}.${key}`]=r;}} label={`${key==='lower'?'Lower marks (%)':key==='upper'?'Upper marks (%)':key==='label'?'Grade label':'Grade points'} · row ${index+1}`} keyboardType={key==='label'?'default':'decimal-pad'} value={band[key]} editable={!disabled} error={showErrors?errors[`bands.${index}.${key}`]:undefined} onChangeText={value=>update({...draft,bands:draft.bands.map((b,i)=>i===index?{...b,[key]:value}:b)})}/>)}
      <Button title={`Remove grade ${index+1}`} secondary disabled={disabled} onPress={()=>update({...draft,bands:draft.bands.filter((_,i)=>i!==index)})}/>
    </Card>)}
    <Button title="+ Add grade" secondary disabled={disabled||draft.bands.length>=30} onPress={()=>update({...draft,bands:[...draft.bands,{lower:'',upper:'',label:'',points:''}]})}/>
    <Card style={{padding:14,gap:8}}><Txt variant="label">Rounding</Txt><Txt>No rounding before grading</Txt><Txt variant="small">Lower boundaries are inclusive; upper boundaries are exclusive, except the top band includes 100. Up to two decimal places.</Txt></Card>
    <Notice error={!!Object.keys(errors).length}>{Object.keys(errors).length?Object.values(errors).join('\n'):'All marks from 0–100 are covered. Grade labels, points, and scale are valid.'}</Notice>
    <Txt variant="section">Apply the new version to</Txt><Txt variant="small">Completed and archived courses keep their saved version. You can deliberately remap one from its assessment editor.</Txt>
    {active.map(course=><Touch key={course.id} label={`Apply grading to ${course.name}`} selected={applyTo.includes(course.id)} disabled={disabled} onPress={()=>{setApplyTo(ids=>ids.includes(course.id)?ids.filter(id=>id!==course.id):[...ids,course.id]);setReview(false);}} style={{padding:12,borderColor:colors.border,backgroundColor:applyTo.includes(course.id)?colors.mint:colors.surface}}><Txt>{applyTo.includes(course.id)?'✓ ':''}{course.name}</Txt></Touch>)}
    {review&&<Notice>Save version {nextVersion}. {applyTo.length} active courses will use it. Original scores and prior rule versions are retained. {applyTo.filter(id=>{const t=g.data.courses[id]?.target;return t?.kind==='grade'&&!draft.bands.some(b=>b.label.trim()===t.value);}).length} course targets reference a removed grade and will need review. New courses can explicitly select these rules in their assessment editor.</Notice>}
    {editor.conflict&&<Txt>Current saved system: {current?`${current.name}, version ${current.version}, maximum ${current.maximum}`:'None'}</Txt>}
    {editor.feedback}
  </View>{editor.guard}</Screen>;
}
