import type { AcademicData } from '../../features/courses/model.ts';
import type { GradingData } from '../../features/grading/model.ts';
import { occurrences, type PlannerData } from '../../features/planner/model.ts';
import { addDays, localParts } from '../../features/planner/time.ts';
import type { StudyDocument } from './personal-domain.ts';

export type ArchiveWorkspace={academics:AcademicData;planner:PlannerData;grading:GradingData;study:StudyDocument};
export type ArchiveReview={academics:number;planner:number;grading:number;study:number};
export function archiveVersions(w:ArchiveWorkspace):ArchiveReview{
  return {academics:w.academics.revision,planner:w.planner.revision,grading:w.grading.revision,study:w.study.revision};
}
export function archiveImpact(w:ArchiveWorkspace,target:string,archived:boolean,now:number){
  const course=w.academics.courses.find(c=>c.id===target);
  if(!course)throw new Error('Course unavailable.');
  const series=w.planner.series.filter(s=>s.versions[0]?.courseId===target),ids=new Set(series.map(s=>s.id));
  const conflicts:{date:string}[]=[];
  if(!archived){
    const today=localParts(now,'UTC').date;
    const active=new Set(w.academics.courses.filter(c=>!c.archived||c.id===target).map(c=>c.id));
    const all=occurrences(w.planner,today,addDays(today,56),'UTC').filter(o=>!o.cancelled&&!o.issue&&active.has(o.courseId));
    for(const a of all.filter(o=>o.courseId===target&&o.startAt>now)){
      if(all.some(b=>b.courseId!==target&&b.id!==a.id&&a.startAt<b.endAt&&b.startAt<a.endAt))conflicts.push({date:a.date});
      if(conflicts.length>=50)break;
    }
  }
  return {name:course.name,code:course.code,series:series.length,exceptions:series.reduce((sum,s)=>sum+s.exceptions.length,0),
    deadlines:w.planner.deadlines.filter(d=>d.courseId===target).length,assessments:w.grading.courses[target]?.assessments.length??0,
    attendance:Object.keys(w.planner.attendance??{}).filter(key=>ids.has(key.split(':')[0])).length,conflicts};
}
