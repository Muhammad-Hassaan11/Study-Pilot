import type {CareerApplication,CareerStatus} from './model.ts';
// Board, follow-up nudges and progress (023 Part B). Pure and clock-free: callers pass `now`.

export const DAY=86400000;
export const FOLLOW_UP_DAYS=7,SNOOZE_DAYS=3,DEADLINE_DAYS=2;
export type Column='Saved'|'Applied'|'Assessment'|'Interview'|'Offer'|'Closed';
export const COLUMNS:Column[]=['Saved','Applied','Assessment','Interview','Offer','Closed'];
export const columnOf=(status:CareerStatus):Column=>status==='Rejected'||status==='Withdrawn'?'Closed':status;
const live=(apps:CareerApplication[])=>apps.filter(a=>!a.deleted&&!a.archived);

export function columns(apps:CareerApplication[]){
 const out=Object.fromEntries(COLUMNS.map(c=>[c,[] as CareerApplication[]])) as Record<Column,CareerApplication[]>;
 for(const a of live(apps))out[columnOf(a.status)].push(a);
 for(const c of COLUMNS)out[c].sort((a,b)=>b.updatedAt-a.updatedAt);
 return out;
}

// The device's local date as YYYY-MM-DD.
export function dayOf(ms:number){const d=new Date(ms);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
const dayNumber=(day:string)=>Math.round(Date.parse(`${day}T00:00:00Z`)/DAY);
const daysBetween=(from:string,to:string)=>dayNumber(to)-dayNumber(from);

export type Nudge={id:string;app:CareerApplication;kind:'follow-up'|'deadline';text:string};
const quiet=(a:CareerApplication,now:number)=>!a.nudge?.done&&!((a.nudge?.snoozedUntil??0)>now);
const futureStep=(a:CareerApplication,now:number)=>!!a.nextStep&&!a.nextStep.complete&&Date.parse(a.nextStep.at)>now;
// Follow up after 7 days in Applied with nothing planned; warn about Saved jobs closing within 2 days.
export function nudges(apps:CareerApplication[],now:number):Nudge[]{
 const today=dayOf(now),out:Nudge[]=[];
 for(const a of live(apps)){
  if(!quiet(a,now))continue;
  if(a.status==='Applied'&&a.applicationDate&&daysBetween(a.applicationDate,today)>=FOLLOW_UP_DAYS&&!futureStep(a,now)&&now-(a.statusChangedAt??a.updatedAt)>=FOLLOW_UP_DAYS*DAY)
   out.push({id:`follow-${a.id}`,app:a,kind:'follow-up',text:`No reply from ${a.company||'this employer'} yet. Follow up?`});
  if(a.status==='Saved'&&a.deadline){const left=daysBetween(today,a.deadline);if(left>=0&&left<=DEADLINE_DAYS)out.push({id:`deadline-${a.id}`,app:a,kind:'deadline',text:`${a.title||'This job'} closes ${left===0?'today':left===1?'tomorrow':`on ${a.deadline}`}.`});}
 }
 return out.sort((x,y)=>(x.kind==='deadline'?0:1)-(y.kind==='deadline'?0:1));
}
export const snoozeUntil=(now:number)=>now+SNOOZE_DAYS*DAY;

// This Monday-to-Sunday week's applications against the goal, and totals per status.
export function weekStats(apps:CareerApplication[],now:number,goal:number){
 const today=dayOf(now),d=new Date(now),monday=dayOf(now-((d.getDay()+6)%7)*DAY);
 const applied=live(apps).filter(a=>a.status!=='Saved'&&a.applicationDate&&a.applicationDate>=monday&&a.applicationDate<=today).length;
 const totals=Object.fromEntries(COLUMNS.map(c=>[c,0])) as Record<Column,number>;for(const a of live(apps))totals[columnOf(a.status)]++;
 const g=Math.max(1,Math.min(30,Math.round(goal)||5));
 return {applied,goal:g,reached:applied>=g,totals,weekStart:monday};
}

// Of the applications that left Saved, the share that reached Assessment, Interview or Offer.
// Hidden (null) until there are at least 3, so a single result doesn't read as a trend.
const REPLIED:CareerStatus[]=['Assessment','Interview','Offer'];
export function responseRate(apps:CareerApplication[]){
 const left=live(apps).filter(a=>a.status!=='Saved'||a.activity.some(x=>x.kind==='status'&&x.from==='Saved'));
 if(left.length<3)return null;
 const reached=left.filter(a=>REPLIED.includes(a.status)||a.activity.some(x=>x.kind==='status'&&!!x.to&&REPLIED.includes(x.to)));
 return {left:left.length,reached:reached.length,rate:reached.length/left.length};
}
