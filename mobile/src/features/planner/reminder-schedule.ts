import { dueKind, occurrences, reminderInstants, type PlannerData } from './model.ts';
import { addDays, localParts } from './time.ts';
export type ScheduledReminder={id:string;target:string;at:number;title:string;timezone:string};
function fingerprint(value:string){let n=2166136261;for(const c of value){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0).toString(16);}
export function plannerReminders(data:PlannerData,now:number,zone:string,days=30):ScheduledReminder[]{
 const results:ScheduledReminder[]=[],end=now+days*86400000;
 const push=(target:string,title:string,timezone:string,revision:string,rules:{id:string;at:number}[])=>{for(const rule of rules)if(Number.isFinite(rule.at)&&rule.at>now&&rule.at<=end)results.push({id:`planning:${data.owner}:${target}:${rule.id}:${fingerprint(revision)}`,target,at:rule.at,title,timezone});};
 for(const d of data.deadlines){if(d.done)continue;const anchor=dueKind(d)==='datetime'?d.due:undefined;
  push(d.id,d.title,d.timezone,String(d.reminderRevision),[...reminderInstants(d.reminderRules,anchor),...d.reminders.map(m=>({id:`offset-${m}`,at:anchor===undefined?NaN:anchor-m*60000}))]);
 }
 // Include occurrences up to one year away: a large relative offset can trigger inside the window.
 const today=localParts(now,zone).date;
 const absolute=new Set<string>();
 for(const o of occurrences(data,today,addDays(today,365+days),zone))if(!o.cancelled&&!o.issue){push(o.id,'Class reminder',o.timezone,JSON.stringify([o.startAt,o.reminderRules]),reminderInstants(o.reminderRules?.filter(r=>{if(r.kind!=='absolute')return true;const key=o.seriesId+':'+r.id+':'+r.date+':'+r.time;if(absolute.has(key))return false;absolute.add(key);return true;}),o.startAt));}
 const distinct=new Map<string,ScheduledReminder>();for(const r of results)distinct.set(r.id,r);
 return [...distinct.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}
