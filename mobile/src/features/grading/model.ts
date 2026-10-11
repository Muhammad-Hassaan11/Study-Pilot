import type { AcademicData, Course } from '../courses/model.ts';
import { Q, decimal, sum } from './exact.ts';
export type Band = { lower: string; upper: string; label: string; points: string };
export type RuleDraft = { name: string; maximum: string; rounding: 'none'; bands: Band[] };
export type Rule = RuleDraft & { id: string; family: string; version: number };
export type Assessment = { id: string; title: string; type: string; maximum: string; weight: string; score: string; increment: string };
export type Target = { kind: 'raw' | 'grade'; value: string };
export type CourseGrading = { ruleId: string; assessments: Assessment[]; target: Target | null; unsupported: boolean };
export type Goal = { ruleId: string; value: string };
export type GradingData = { owner: string; revision: number; rules: Rule[]; defaultRule: string; courses: Record<string, CourseGrading>; goals: Record<string, Goal>; receipts: Record<string, string> };
export type GradingChange = { operation: string; revision: number; id: string } & (
  { kind: 'rule'; draft: RuleDraft; applyTo: string[] } |
  { kind: 'course'; draft: CourseGrading } |
  { kind: 'goal'; draft: Goal }
);
export const gradingKey = (owner: string) => 'studypilot.grading.v1.' + owner;
export const emptyGrading = (owner: string): GradingData => ({ owner, revision: 0, rules: [], defaultRule: '', courses: {}, goals: {}, receipts: {} });
export const emptyCourseGrading = (ruleId = ''): CourseGrading => ({ ruleId, assessments: [], target: null, unsupported: false });
export const assessmentTypes = ['Quiz', 'Midterm', 'Final exam', 'Assignment', 'Project', 'Other'];
export const exampleRules = (): RuleDraft => ({ name: 'My university scale', maximum: '4.00', rounding: 'none', bands: [
  { lower:'85',upper:'100',label:'A',points:'4.00' }, { lower:'80',upper:'85',label:'A−',points:'3.67' },
  { lower:'75',upper:'80',label:'B+',points:'3.33' }, { lower:'70',upper:'75',label:'B',points:'3.00' },
  { lower:'65',upper:'70',label:'C+',points:'2.50' }, { lower:'60',upper:'65',label:'C',points:'2.00' },
  { lower:'50',upper:'60',label:'D',points:'1.00' }, { lower:'0',upper:'50',label:'F',points:'0.00' },
] });
function check(errors: Record<string,string>, key: string, work: () => unknown) { try { work(); } catch (e) { errors[key] = (e as Error).message; } }
export function validateRule(d: RuleDraft) {
  const e: Record<string,string> = {};
  if (typeof d.name !== 'string' || !d.name.trim() || d.name.trim().length > 100) e.name='Enter a system name of 1–100 characters.';
  check(e,'maximum',()=>decimal(d.maximum,'Maximum GPA','0.01','100'));
  if (d.rounding !== 'none') e.rounding='Only no rounding before grading is supported.';
  if (!Array.isArray(d.bands) || !d.bands.length || d.bands.length > 30) return { ...e, bands:'Add 1–30 grade bands.' };
  const labels=new Set<string>();
  d.bands.forEach((b,i)=>{
    if (typeof b.label !== 'string' || !b.label.trim() || b.label.trim().length > 30 || labels.has(b.label.trim().toLowerCase())) e[`bands.${i}.label`]='Use a unique grade label of 1–30 characters.';
    else labels.add(b.label.trim().toLowerCase());
    check(e,`bands.${i}.lower`,()=>decimal(b.lower,'Lower boundary'));
    check(e,`bands.${i}.upper`,()=>{decimal(b.upper,'Upper boundary');if (!e[`bands.${i}.lower`] && Q.of(b.lower).cmp(b.upper)>=0) throw new Error('Upper boundary must exceed lower boundary.');});
    check(e,`bands.${i}.points`,()=>decimal(b.points,'Grade points','0',e.maximum?'100':d.maximum));
  });
  if (!Object.keys(e).some(k=>k.includes('.lower')||k.includes('.upper'))) {
    const sorted=d.bands.map((b,i)=>({...b,index:i})).sort((a,b)=>Q.of(a.lower).cmp(b.lower));
    let end=Q.of(0), points=Q.of(0);
    for (const b of sorted) {
      if (Q.of(b.lower).cmp(end)!==0) e[`bands.${b.index}.lower`]=`${Q.of(b.lower).cmp(end)>0?'Gap':'Overlap'} at ${end.fixed()}–${b.lower}%.`;
      end=Q.of(b.upper);
      if (!e[`bands.${b.index}.points`]) { if (Q.of(b.points).cmp(points)<0) e[`bands.${b.index}.points`]='Points must not decrease as marks increase.';points=Q.of(b.points); }
    }
    if (end.cmp(100)!==0) e.bands='Grade ranges must cover through 100%.';
  }
  return e;
}
export function validateAssessments(rows: Assessment[]) {
  const e: Record<string,string>={};
  if (!Array.isArray(rows) || rows.length>100) return {assessments:'Use at most 100 assessments.'};
  const ids=new Set<string>();
  rows.forEach((a,i)=>{
    if (!a.id || ids.has(a.id)) e[`assessments.${i}.id`]='Assessment identity must be unique.'; ids.add(a.id);
    if (typeof a.title!=='string'||!a.title.trim()||a.title.trim().length>160) e[`assessments.${i}.title`]='Enter an assessment title of 1–160 characters.';
    if (!assessmentTypes.includes(a.type)) e[`assessments.${i}.type`]='Choose an assessment type.';
    check(e,`assessments.${i}.maximum`,()=>decimal(a.maximum,'Maximum marks','0.01','1000000'));
    check(e,`assessments.${i}.weight`,()=>decimal(a.weight,'Weight','0.01','100'));
    check(e,`assessments.${i}.score`,()=>decimal(a.score,'Score','0',e[`assessments.${i}.maximum`]?'1000000':a.maximum,true));
    check(e,`assessments.${i}.increment`,()=>{
      decimal(a.increment,'Allowed mark increment','0.01',e[`assessments.${i}.maximum`]?'1000000':a.maximum,true);
      if (a.increment && !e[`assessments.${i}.maximum`] && Q.of(a.maximum).div(a.increment).d!==1n) throw new Error('Maximum must be a whole multiple of the mark increment.');
      if (a.increment && a.score!=='' && !e[`assessments.${i}.score`] && Q.of(a.score).div(a.increment).d!==1n) throw new Error('Score must follow the allowed mark increment.');
    });
  });
  return e;
}
export function mapGrade(raw: Q, rule: Rule) {
  return rule.bands.find(b=>raw.cmp(b.lower)>=0 && (raw.cmp(b.upper)<0 || (raw.cmp(100)===0 && Q.of(b.upper).cmp(100)===0))) ?? null;
}
export function courseCalculation(config: CourseGrading, rules: Rule[]) {
  const rule=rules.find(r=>r.id===config.ruleId), rows=config.assessments;
  const scored=rows.filter(a=>a.score!==''), pending=rows.filter(a=>a.score==='');
  const total=sum(rows.map(a=>Q.of(a.weight))), earned=sum(scored.map(a=>Q.of(a.score).div(a.maximum).mul(a.weight)));
  const completed=sum(scored.map(a=>Q.of(a.weight))), remaining=sum(pending.map(a=>Q.of(a.weight))), lost=completed.sub(earned), maximum=earned.add(remaining);
  const valid=rows.length>0 && total.cmp(100)===0, final=valid&&!pending.length&&!config.unsupported;
  const targetBand=config.target?.kind==='grade'?rule?.bands.find(b=>b.label===config.target?.value):undefined;
  const target=config.target?.kind==='raw'?Q.of(config.target.value):targetBand?Q.of(targetBand.lower):null;
  let state='Set a course target', advice='Choose a raw percentage or a grade from saved rules.';
  let required: Q|null=null, minimum: Q|null=null;
  if (config.unsupported) { state='Unsupported grading policy';advice='Hurdles, bonuses, and other exceptions need institutional guidance. Definitive planning and GPA are withheld.'; }
  else if (!valid) { state='Incomplete assessment weights';advice=`Weights total ${total.fixed()}%. ${total.cmp(100)<0?Q.of(100).sub(total).fixed()+'% missing':total.sub(100).fixed()+'% excess'}. A total of exactly 100% is required.`; }
  else if (final) {state='Final result';advice=`Final raw score ${earned.fixed(4)}%.${target?earned.cmp(target)>=0?' Course target met.':' Course target not met.':''}`;}
  else if (config.target?.kind==='grade'&&!target) { state=rule?'Removed target needs review':'Missing grading rules';advice='Select a target from this course’s saved grading version, or use a raw percentage.'; }
  else if (target) {
    const needed=target.sub(earned);
    if (needed.cmp(0)<=0) {state='Target secured';advice='Earned weighted points already meet this target under the configured simple weighting rules.';}
    else if (needed.cmp(remaining)>0) {state='Target unreachable';advice=`Short by ${needed.sub(remaining).fixed(2,true)} weighted course points even with full remaining marks.`;}
    else {
      state=scored.length?'Remaining work needed':'No marks recorded'; required=needed.mul(100).div(remaining);
      advice=`Need at least ${required.fixed(2,true)}% on remaining weighted work to reach ${target.fixed()}%.${pending.length>1?' This is an aggregate weighted condition, not a minimum on each assessment.':''}`;
      if (pending.length===1&&pending[0].increment) minimum=new Q(needed.mul(pending[0].maximum).div(pending[0].weight).div(pending[0].increment).ceil()).mul(pending[0].increment);
    }
  } else if (!scored.length) {state='No marks recorded';advice='Ungraded assessments are not failing grades. Add a target to plan remaining work.';}
  const needed=target?target.sub(earned):Q.of(0), chartNeeded=needed.cmp(0)<0?Q.of(0):needed.cmp(remaining)>0?remaining:needed;
  return {rule,rows,scored,pending,total,earned,completed,remaining,lost,maximum,valid,final,target,state,advice,required,minimum,grade:final&&rule?mapGrade(earned,rule):null,
    chart:valid&&!config.unsupported? [{label:'Earned',value:earned},{label:needed.cmp(remaining)>0?'Available remaining':'Needed',value:chartNeeded},{label:'Extra possible',value:remaining.sub(chartNeeded)},{label:'Already lost',value:lost}]:[]};
}
export function semesterCalculation(data: GradingData, courses: Course[], periodId: string) {
  const selected=courses.filter(c=>c.periodId===periodId), excluded: {course:Course;reason:string}[]=[], included:{course:Course;points:Q;credits:Q;rule:Rule}[]=[];
  for (const course of selected) {
    const calc=courseCalculation(data.courses[course.id]??emptyCourseGrading(),data.rules);
    const reason= !course.credits?'Credits missing':!calc.valid?'Assessment weights incomplete':!calc.final?'Awaiting results or unsupported policy':!calc.rule?'Grading rules not set':!calc.grade?'Final grade unavailable':'';
    if (reason) excluded.push({course,reason}); else included.push({course,points:Q.of(calc.grade!.points),credits:Q.of(course.credits),rule:calc.rule!});
  }
  const goal=data.goals[periodId], goalRule=data.rules.find(r=>r.id===goal?.ruleId);
  const compatibility=(r:Rule)=>r.family+'/'+Q.of(r.maximum).fixed();
  const scales=new Set([...included.map(i=>compatibility(i.rule)),...(goal?.value&&goalRule?[compatibility(goalRule)]:[])]);
  const incompatible=scales.size>1, credits=sum(included.map(i=>i.credits)), quality=sum(included.map(i=>i.points.mul(i.credits)));
  const gpa=included.length&&!incompatible?quality.div(credits):null, complete=selected.length>0&&!excluded.length&&!incompatible;
  return {included,excluded,credits,quality,gpa,complete,incompatible,goal,goalRule,targetMet:gpa&&goal?.value?gpa.cmp(goal.value)>=0:null};
}
function validateCourse(d:CourseGrading, rules:Rule[]) {
  const e=validateAssessments(d.assessments);
  if (typeof d.unsupported!=='boolean') e.unsupported='Choose a grading policy.';
  if (typeof d.ruleId!=='string'||(d.ruleId&&!rules.some(r=>r.id===d.ruleId))) e.ruleId='Choose saved grading rules.';
  if (d.target!==null) {
    if (d.target?.kind==='raw') check(e,'target',()=>decimal(d.target!.value,'Target'));
    else if (d.target?.kind!=='grade'||typeof d.target.value!=='string'||!d.target.value.trim()) e.target='Choose a raw percentage or grade target.';
  }
  return e;
}
export function applyGradingChange(current:GradingData, change:GradingChange, academics:AcademicData):GradingData {
  if (current.owner!==academics.owner) throw new Error('Workspace identity changed.');
  if (!change.id||!change.operation||!Number.isSafeInteger(change.revision)) throw new Error('Invalid change identity.');
  const fingerprint=JSON.stringify(change);
  if (current.receipts[change.operation]) { if(current.receipts[change.operation]!==fingerprint) throw new Error('This retry has different data.'); return current; }
  if(current.revision!==change.revision) throw new Error('Grading changed elsewhere. Reload saved data and review your draft.');
  const next={...current,rules:[...current.rules],courses:{...current.courses},goals:{...current.goals},revision:current.revision+1,receipts:{...current.receipts,[change.operation]:fingerprint}};
  if(change.kind==='rule') {
    const errors=validateRule(change.draft);if(Object.keys(errors).length)throw new Error(Object.values(errors)[0]);
    if(current.rules.some(r=>r.id===change.id))throw new Error('A saved rule version cannot be overwritten.');
    if(current.rules.length>=200)throw new Error('Grading version limit reached.');
    const previous=current.rules.find(r=>r.id===current.defaultRule);
    const rule:Rule={...change.draft,name:change.draft.name.trim(),bands:change.draft.bands.map(b=>({...b,label:b.label.trim()})),id:change.id,family:previous?.family??change.id,version:(previous?.version??0)+1};
    next.rules.push(rule);next.defaultRule=rule.id;
    if(!Array.isArray(change.applyTo)||new Set(change.applyTo).size!==change.applyTo.length)throw new Error('Review affected courses.');
    for(const id of change.applyTo) {
      const course=academics.courses.find(c=>c.id===id),config=current.courses[id]??emptyCourseGrading();
      if(!course||course.archived||courseCalculation(config,current.rules).final)throw new Error('Completed or archived courses retain their version. Remap each deliberately from its editor.');
      next.courses[id]={...config,ruleId:rule.id};
    }
  } else if(change.kind==='course') {
    if(!academics.courses.some(c=>c.id===change.id))throw new Error('Course unavailable.');
    const errors=validateCourse(change.draft,current.rules);if(Object.keys(errors).length)throw new Error(Object.values(errors)[0]);
    next.courses[change.id]=change.draft;
  } else if(change.kind==='goal') {
    if(!academics.periods.some(p=>p.id===change.id))throw new Error('Period unavailable.');
    const rule=current.rules.find(r=>r.id===change.draft.ruleId);
    if(!rule)throw new Error('Choose a saved grading scale.');
    decimal(change.draft.value,'Semester goal','0',rule.maximum,true);
    next.goals[change.id]=change.draft;
  }
  return next;
}
export function parseGrading(raw:string|null,owner:string):GradingData {
  if(!raw)return emptyGrading(owner);
  try {
    const d=JSON.parse(raw) as GradingData;
    if(d.owner!==owner||!Number.isSafeInteger(d.revision)||d.revision<0||!Array.isArray(d.rules)||typeof d.defaultRule!=='string')throw new Error();
    for(const obj of [d.courses,d.goals,d.receipts])if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error();
    if(new Set(d.rules.map(r=>r.id)).size!==d.rules.length)throw new Error();
    for(const r of d.rules)if(!r.id||!r.family||!Number.isSafeInteger(r.version)||r.version<1||Object.keys(validateRule(r)).length)throw new Error();
    if(d.defaultRule&&!d.rules.some(r=>r.id===d.defaultRule))throw new Error();
    for(const c of Object.values(d.courses))if(Object.keys(validateCourse(c,d.rules)).length)throw new Error();
    for(const g of Object.values(d.goals)){const r=d.rules.find(r=>r.id===g.ruleId);if(!r)throw new Error();decimal(g.value,'Goal','0',r.maximum,true);}
    return d;
  }catch{throw new Error('Saved grading could not be read. Stored data has not been replaced.');}
}
