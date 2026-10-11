import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Brand, Button, Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { useCourses } from '@/features/courses/provider';
import { LoadNotice, PeriodPicker } from '@/features/courses/components';
import { Choices } from '@/features/planner/components';
import { useFoundation } from '@/features/foundation/provider';
import { useGrading } from '@/features/grading/provider';
import { courseCalculation, emptyCourseGrading, semesterCalculation } from '@/features/grading/model';
import { GradingGate, GradingNotice } from '@/features/grading/components';
import { useStudyTheme } from '@/theme/provider';
export default function GPA(){return <GradingGate><Planner/></GradingGate>;}
function Planner(){
  const params=useLocalSearchParams<{period?:string;course?:string}>(),c=useCourses(),g=useGrading(),{colors}=useStudyTheme(),{visit}=useFoundation();
  const initial=c.data.courses.find(c=>c.id===params.course);
  const [period,setPeriod]=useState(initial?.periodId||params.period||c.selectedPeriod),[courseId,setCourse]=useState(initial?.id||'');
  const courses=c.data.courses.filter(c=>c.periodId===period),course=courses.find(c=>c.id===courseId)??courses[0];
  const config=g.data.courses[course?.id??'']??emptyCourseGrading(),calc=courseCalculation(config,g.data.rules),semester=semesterCalculation(g.data,c.data.courses,period);
  useEffect(()=>visit('gpa'),[visit]);
  return <Screen tab="Overview"><Brand back/><View style={{gap:16}}><Txt variant="title" accessibilityRole="header">Academic progress</Txt><LoadNotice/><GradingNotice/>
    <PeriodPicker periods={c.data.periods} value={period} onChange={id=>{setPeriod(id);c.selectPeriod(id);setCourse('');}}/>
    <Card style={{padding:4}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}><Touch label="Attendance" onPress={()=>router.replace({pathname:'/attendance',params:{period}})} style={{flex:1,minWidth:110,padding:10}}><Txt style={{textAlign:'center'}}>Attendance</Txt></Touch><Touch label="GPA planner" selected style={{flex:1,minWidth:110,padding:10,backgroundColor:colors.mint}}><Txt style={{textAlign:'center'}}>GPA planner</Txt></Touch></View></Card>
    <Card style={{padding:16,gap:8}}><Txt>Semester target</Txt><Txt variant="label" style={{fontSize:28}}>{semester.goal?.value?`${semester.goal.value} / ${semester.goalRule?.maximum}`:'Not set'}</Txt><Txt variant="small">An independent goal, not your achieved GPA or an automatic course target.</Txt><Button title="Edit semester goal" secondary disabled={!period} onPress={()=>router.push({pathname:'/semester-goal',params:{period}})}/></Card>
    {course?<><Choices label="Course" options={courses.map(c=>({id:c.id,name:c.name}))} value={course.id} onChange={setCourse}/>
      <Card style={{padding:16,gap:14}}><Txt variant="label">{calc.rule?`${calc.rule.name} · Version ${calc.rule.version}`:'Percentage-only planning'}</Txt><Button title="Edit grades" secondary onPress={()=>router.push({pathname:'/grading-rules',params:{course:course.id}})}/>
        <Txt>Target grade for this course</Txt><Txt variant="label">{config.target?config.target.kind==='raw'?`${config.target.value}% raw target`:`${config.target.value} · ${calc.target?.fixed()??'Needs review'}% · ${calc.rule?.bands.find(b=>b.label===config.target?.value)?.points??'Unavailable'} points`:'Not set'}</Txt>
        <Button title="Edit course target" secondary onPress={()=>router.push({pathname:'/assessment-editor',params:{course:course.id}})}/>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:20}}><View style={{flex:1,minWidth:110}}><Txt>Earned</Txt><Txt variant="label">{calc.earned.fixed()} / {calc.completed.fixed()}</Txt></View><View style={{flex:1,minWidth:110}}><Txt>Remaining</Txt><Txt variant="label">{calc.remaining.fixed()} points</Txt></View></View><Txt variant="small">Weighted course points, not GPA grade points.</Txt>
        <Notice error={calc.state==='Target unreachable'||calc.state==='Unsupported grading policy'}>{calc.state}: {calc.advice}</Notice>
        {calc.minimum&&<View style={{padding:12,borderRadius:10,backgroundColor:colors.muted}}><Txt variant="label">{calc.pending[0].title}: at least {calc.minimum.fixed()} / {calc.pending[0].maximum}</Txt><Txt variant="small">Allowed mark increment: {calc.pending[0].increment}. Only remaining assessment.</Txt></View>}
        {calc.grade&&<Txt>Raw {calc.earned.fixed(4)}% → {calc.grade.label} · {calc.grade.points} points. No rounding before grading; version {calc.rule?.version}.</Txt>}
      </Card>
      {!!calc.chart.length&&<Card style={{padding:16,gap:12}}><Txt variant="label">Course score breakdown (out of 100)</Txt><View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{calc.chart.map(tile=><View key={tile.label} style={{flexGrow:1,flexBasis:'43%',padding:14,borderRadius:10,backgroundColor:colors.muted}}><Txt variant="label" style={{fontSize:25}}>{tile.value.fixed()}</Txt><Txt>{tile.label}</Txt></View>)}</View><Txt variant="small">Highest possible course score: {calc.maximum.fixed()}%</Txt></Card>}
      <Button title="Edit assessment marks" onPress={()=>router.push({pathname:'/assessment-editor',params:{course:course.id}})}/>
    </>:<><Notice>Add a course before entering assessment marks.</Notice><Button title="My courses" onPress={()=>router.push('/courses')}/></>}
    <Card style={{padding:16,gap:10}}><Txt variant="section">{semester.complete?'Final semester GPA':'GPA from completed courses'}</Txt><Txt variant="label" style={{fontSize:28}}>{semester.gpa?.fixed()??'Unavailable'}</Txt><Txt>{semester.included.length} of {courses.length} courses · {semester.credits.fixed()} included credits</Txt>
      {semester.incompatible&&<Notice error>Saved results use incompatible scales. No combined GPA is shown; matching maxima alone do not establish compatibility.</Notice>}
      {semester.targetMet!==null&&<Txt>{semester.targetMet?'The computed raw GPA meets the goal.':'The computed raw GPA is below the goal, even if its display rounds to that goal.'}{!semester.complete?' This is a partial result.':''}</Txt>}
      {semester.excluded.map(e=><Txt key={e.course.id} variant="small">{e.course.name}: {e.reason}{e.course.credits?` · ${e.course.credits} credits excluded`:' · Credits unknown'}</Txt>)}
    </Card>
  </View></Screen>;
}
