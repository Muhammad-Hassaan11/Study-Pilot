import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Field, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { MissingCourse } from '@/features/courses/components';
import { useCourses } from '@/features/courses/provider';
import { Choices } from '@/features/planner/components';
import { useGrading } from '@/features/grading/provider';
import { assessmentTypes, courseCalculation, emptyCourseGrading, validateAssessments, type CourseGrading } from '@/features/grading/model';
import { GradingGate, gradingBack, useGradingEditor } from '@/features/grading/components';
import { decimal } from '@/features/grading/exact';
import { useStudyTheme } from '@/theme/provider';
export default function Assessments(){return <GradingGate><Editor/></GradingGate>;}
function Editor(){
  const {course:id}=useLocalSearchParams<{course:string}>(),c=useCourses(),g=useGrading(),{colors}=useStudyTheme();
  const course=c.data.courses.find(c=>c.id===id),canonical=g.data.courses[id]??emptyCourseGrading();
  const [draft,setDraft]=useState<CourseGrading>(()=>g.data.courses[id]??emptyCourseGrading(g.data.defaultRule));
  const [errors,setErrors]=useState<Record<string,string>>({}),[review,setReview]=useState(false),fields=useRef<Record<string,TextInput|null>>({});
  const editor=useGradingEditor(draft),rule=g.data.rules.find(r=>r.id===draft.ruleId),prior=courseCalculation(canonical,g.data.rules);
  const remapping=prior.final&&canonical.ruleId!==draft.ruleId;
  const update=(next:CourseGrading)=>{setDraft(next);setReview(false);};
  if(!course)return <MissingCourse/>;
  function submit(){
    const e=validateAssessments(draft.assessments);
    if(draft.target?.kind==='raw')try{decimal(draft.target.value,'Target');}catch(error){e.target=(error as Error).message;}
    if(draft.target?.kind==='grade'&&!rule?.bands.some(b=>b.label===draft.target?.value))e.target='Select a grade from the chosen saved rule version.';
    setErrors(e);if(Object.keys(e).length){fields.current[Object.keys(e)[0]]?.focus();editor.setError(Object.values(e)[0]);return;}
    if(remapping&&!review){setReview(true);return;}
    void editor.submit({kind:'course',id,draft,revision:0,operation:''});
  }
  return <Screen footer={<View style={{gap:8}}><Button title={remapping&&review?'Confirm remap and save':'Save assessment marks'} busy={editor.saving} disabled={editor.conflict||!editor.dirty} onPress={submit}/>{editor.saved&&<Button title="Done" secondary onPress={gradingBack}/>}</View>}><PageHeader title="Assessment marks" back={gradingBack}/><View style={{gap:18}}><Txt variant="section">{course.name}</Txt>
    <Choices label="Grading version" value={draft.ruleId} options={[{id:'',name:'Percentage only · no grade points'},...g.data.rules.map(r=>({id:r.id,name:`${r.name} · version ${r.version} · / ${r.maximum}`}))]} disabled={editor.saving} onChange={ruleId=>update({...draft,ruleId})}/>
    <Choices label="Target type" value={draft.target?.kind??'none'} options={[{id:'none',name:'No course target'},{id:'raw',name:'Raw percentage'},{id:'grade',name:'Saved grade'}]} disabled={editor.saving} onChange={kind=>update({...draft,target:kind==='none'?null:{kind:kind as 'raw'|'grade',value:''}})}/>
    {draft.target?.kind==='raw'&&<Field ref={r=>{fields.current.target=r;}} label="Raw course target (%)" value={draft.target.value} keyboardType="decimal-pad" editable={!editor.saving} error={errors.target} onChangeText={value=>update({...draft,target:{kind:'raw',value}})}/>}
    {draft.target?.kind==='grade'&&<><Choices label="Target grade" value={draft.target.value} options={rule?.bands.map(b=>({id:b.label,name:`${b.label} · ${b.lower}% · ${b.points} points`}))??[]} disabled={editor.saving||!rule} onChange={value=>update({...draft,target:{kind:'grade',value}})}/>{(!rule||errors.target)&&<Notice error>{errors.target||'Save or select grading rules first, or use a raw percentage target.'}</Notice>}</>}
    <Touch label="Course has unsupported hurdles or bonuses" selected={draft.unsupported} disabled={editor.saving} onPress={()=>update({...draft,unsupported:!draft.unsupported})} style={{padding:12,borderColor:colors.border,backgroundColor:draft.unsupported?colors.mint:colors.surface}}><Txt>{draft.unsupported?'✓ ':''}This course has hurdles, bonuses, or other grading exceptions</Txt></Touch>
    {draft.assessments.map((a,index)=><Card key={a.id} style={{padding:14,gap:12}}><Txt variant="label">Assessment {index+1}</Txt>
      {(['title','maximum','weight','increment'] as const).map(key=><Field key={key} ref={r=>{fields.current[`assessments.${index}.${key}`]=r;}} label={`${key==='title'?'Title':key==='maximum'?'Maximum marks':key==='weight'?'Weight (%)':'Allowed mark increment (optional)'} · assessment ${index+1}`} value={a[key]} keyboardType={key==='title'?'default':'decimal-pad'} editable={!editor.saving} error={errors[`assessments.${index}.${key}`]} onChangeText={value=>update({...draft,assessments:draft.assessments.map((row,i)=>i===index?{...row,[key]:value}:row)})}/>)}
      <Choices label={`Type · assessment ${index+1}`} value={a.type} options={assessmentTypes.map(name=>({id:name,name}))} disabled={editor.saving} onChange={type=>update({...draft,assessments:draft.assessments.map((row,i)=>i===index?{...row,type}:row)})}/>
      <Touch label={`Ungraded assessment ${index+1}`} selected={a.score===''} disabled={editor.saving} onPress={()=>update({...draft,assessments:draft.assessments.map((row,i)=>i===index?{...row,score:row.score===''?'0':''}:row)})} style={{padding:12,backgroundColor:a.score===''?colors.mint:colors.muted}}><Txt>{a.score===''?'✓ Ungraded':'Scored · tap to clear to ungraded'}</Txt></Touch>
      <Field ref={r=>{fields.current[`assessments.${index}.score`]=r;}} label={`Score · assessment ${index+1}`} value={a.score} keyboardType="decimal-pad" editable={!editor.saving} hint="Blank is ungraded. Enter 0 explicitly for a scored zero." error={errors[`assessments.${index}.score`]} onChangeText={score=>update({...draft,assessments:draft.assessments.map((row,i)=>i===index?{...row,score}:row)})}/>
      <Button title={`Remove assessment ${index+1}`} secondary disabled={editor.saving} onPress={()=>update({...draft,assessments:draft.assessments.filter((_,i)=>i!==index)})}/>
    </Card>)}
    <Button title="+ Add assessment" secondary disabled={editor.saving||draft.assessments.length>=100} onPress={()=>update({...draft,assessments:[...draft.assessments,{id:randomUUID(),title:'',type:'Quiz',maximum:'100',weight:'',score:'',increment:''}]})}/>
    <Notice>Weights must total exactly 100% before definitive planning. Incomplete weights can be saved as setup. Use up to two decimals. Leave the increment blank when unknown.</Notice>
    {remapping&&<Notice>Historical remap: {prior.rule?.name??'Percentage only'} (version {prior.rule?.version??'none'}) → {rule?.name??'Percentage only'} (version {rule?.version??'none'}). The saved raw score is {prior.earned.fixed(4)}%. Original rule versions remain available. Review your marks and target before confirming.</Notice>}
    {review&&<Notice>Confirming will deliberately remap this completed course to the selected version and save the marks shown above.</Notice>}
    {editor.conflict&&<Txt>Current saved values: {canonical.assessments.map(a=>`${a.title}: ${a.score||'Ungraded'}/${a.maximum} at ${a.weight}%`).join('; ')||'No assessments'} · Rule {g.data.rules.find(r=>r.id===canonical.ruleId)?.name??'None'}</Txt>}
    {editor.feedback}
  </View>{editor.guard}</Screen>;
}
