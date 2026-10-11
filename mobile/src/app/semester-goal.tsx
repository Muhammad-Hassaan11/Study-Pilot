import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useCourses } from '@/features/courses/provider';
import { Choices } from '@/features/planner/components';
import { useGrading } from '@/features/grading/provider';
import { GradingGate, gradingBack, useGradingEditor } from '@/features/grading/components';
import { decimal } from '@/features/grading/exact';
export default function Goal(){return <GradingGate><Editor/></GradingGate>;}
function Editor(){
  const params=useLocalSearchParams<{period?:string}>(),c=useCourses(),g=useGrading(),period=params.period||c.selectedPeriod;
  const [draft,setDraft]=useState(g.data.goals[period]??{ruleId:g.data.defaultRule,value:''}),[error,setError]=useState('');
  const field=useRef<TextInput>(null),editor=useGradingEditor(draft),rule=g.data.rules.find(r=>r.id===draft.ruleId);
  function submit(){setError('');try{if(!rule)throw new Error('Select saved grading rules.');decimal(draft.value,'Semester goal','0',rule.maximum,true);}catch(e){setError((e as Error).message);field.current?.focus();return;}void editor.submit({kind:'goal',id:period,draft,revision:0,operation:''});}
  return <Screen footer={<View style={{gap:8}}><Button title="Save semester goal" busy={editor.saving} disabled={!period||!editor.dirty||editor.conflict} onPress={submit}/>{editor.saved&&<Button title="Done" secondary onPress={gradingBack}/>}</View>}><PageHeader title="Semester goal" back={gradingBack}/><View style={{gap:18}}><Txt variant="section">{c.data.periods.find(p=>p.id===period)?.name||'Choose a period in the GPA planner first'}</Txt><Notice>This is your independent goal. Saving it does not assign course targets or change actual GPA.</Notice>
    <Choices label="Goal scale" value={draft.ruleId} options={g.data.rules.map(r=>({id:r.id,name:`${r.name} · version ${r.version} · / ${r.maximum}`}))} disabled={editor.saving} onChange={ruleId=>setDraft({...draft,ruleId})}/>
    {!g.data.rules.length&&<Button title="Set up grading rules" secondary onPress={()=>router.push('/grading-rules')}/>}
    <Field ref={field} label="Semester GPA goal" value={draft.value} editable={!editor.saving} keyboardType="decimal-pad" hint={`0–${rule?.maximum??'scale maximum'}, up to two decimals. Blank clears the goal.`} error={error} onChangeText={value=>setDraft({...draft,value})}/>
    {editor.conflict&&<Txt>Current saved goal: {g.data.goals[period]?.value||'Not set'}</Txt>}{editor.feedback}
  </View>{editor.guard}</Screen>;
}
