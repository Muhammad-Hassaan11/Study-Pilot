import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Card, ListScreen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { courseTotals } from '@/features/courses/model';
import { CoursesGate, LoadNotice, PeriodPicker } from '@/features/courses/components';
import { CourseSchedule } from '@/features/planner/course-summary';
import { CourseControls } from '@/features/controls/components';
import { useStudyTheme } from '@/theme/provider';
import { useScreenReady } from '@/lib/perf';

export default function CoursesScreen(){useScreenReady('courses',useCourses().ready);return <CoursesGate><CourseList/></CoursesGate>;}
function CourseList(){
  const {data,selectedPeriod,selectPeriod,showArchived:archived,setShowArchived:setArchived}=useCourses();
  const {visit}=useFoundation(),{colors}=useStudyTheme(),[actionsFor,setActionsFor]=useState<string|null>(null);
  useEffect(()=>visit('courses'),[visit]);
  const period=data.periods.find(p=>p.id===selectedPeriod);
  const courses=data.courses.filter(c=>c.periodId===selectedPeriod&&c.archived===archived);
  const totals=courseTotals(courses);
  const header=<><Brand/><View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:22}}><Txt variant="title" accessibilityRole="header">My courses</Txt><Button title="+ Add" disabled={!period} onPress={()=>router.push({pathname:'/course-editor',params:{period:selectedPeriod}})}/></View><LoadNotice/>
    {!data.periods.length?<Card style={{padding:22,gap:14}}><Icon name="book" size={32}/><Txt variant="section">A place for every course.</Txt><Txt variant="muted">Start with an academic period, like Fall 2026. Add dates only if you know them.</Txt><Button title="Add academic period" onPress={()=>router.push('/period-editor')}/></Card>:<View style={{gap:16}}><PeriodPicker periods={data.periods} value={selectedPeriod} onChange={selectPeriod}/><View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:8}}><Touch label="Edit academic period" onPress={()=>router.push({pathname:'/period-editor',params:{id:selectedPeriod}})}><Txt variant="small">Edit period</Txt></Touch><Touch label="Add academic period" onPress={()=>router.push('/period-editor')}><Txt variant="small">+ New period</Txt></Touch><Touch label={archived?'Show active courses':'Show archived courses'} onPress={()=>setArchived(!archived)}><Txt variant="small">{archived?'Show active':'View archived'}</Txt></Touch></View>{archived&&<Txt variant="section">Archived courses</Txt>}{!courses.length&&<Card style={{padding:22,gap:12}}><Txt variant="section">{archived?'No archived courses.':'Your semester starts here.'}</Txt><Txt variant="muted">{archived?'Courses you archive in this period will appear here.':'Add a course with just its name. Credits and grading can wait.'}</Txt>{!archived&&<Button title="Add course" onPress={()=>router.push({pathname:'/course-editor',params:{period:selectedPeriod}})}/>}</Card>}</View>}</>;
  return <ListScreen tab="Courses" data={courses} keyExtractor={course=>course.id} header={header} renderItem={course=><Card style={{borderLeftWidth:6,borderLeftColor:course.color||colors.border}}><Touch label={'Open '+course.name+(course.code?', '+course.code:'')} onPress={()=>router.push({pathname:'/course/[id]',params:{id:course.id}})}><View style={{padding:18,flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1,gap:11}}><View style={{gap:3}}><Txt variant="section">{course.name}</Txt><Txt variant="muted">{course.code||'Course code not added'}</Txt></View><View style={{flexDirection:'row',gap:9,alignItems:'center'}}><Icon name="cap" size={20}/><Txt style={{fontSize:14}}>{course.credits?course.credits+' credits':'Credits not added'}</Txt></View><View style={{flexDirection:'row',gap:9,alignItems:'center'}}><Icon name="calendar" size={20}/><CourseSchedule course={course.id}/></View></View><Icon name="chevron" size={20}/></View></Touch><Touch label={`Course actions for ${course.name}`} onPress={()=>setActionsFor(actionsFor===course.id?null:course.id)} style={{alignSelf:'flex-end',marginRight:12,marginBottom:8}}><Icon name="more"/></Touch>{actionsFor===course.id&&<View style={{padding:16}}><CourseControls course={course}/></View>}</Card>} footer={data.periods.length?<Txt variant="muted">{totals.count} {archived?'archived ':''}{totals.count===1?'course':'courses'} ? {totals.credits} {totals.missing?'known credits':'credits'}{totals.missing?` ? ${totals.missing} missing credits`:''}</Txt>:undefined}/>;
}
