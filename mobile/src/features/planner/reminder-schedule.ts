import { dueKind, occurrences, reminderInstants, type PlannerData, type ReminderRule } from './model.ts';
import { addDays, localParts } from './time.ts';
export type ScheduledReminder={id:string;target:string;at:number;title:string;timezone:string};
function fingerprint(value:string){let n=2166136261;for(const c of value){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0).toString(16);}
// Defaults for items without their own reminders, so reminders work until the student turns them off
// (Notification settings → device). Classes: 15 minutes before. Timed deadlines: a day and an hour before.
// Date-only deadlines: 9:00 the day before.
const rule=(id:string,minutes:number):ReminderRule=>({id,kind:'relative',minutes,date:'',time:'',timezone:'',fold:''});
export const DEFAULT_CLASS_RULES=[rule('default-15m',15)];
export const DEFAULT_DEADLINE_RULES=[rule('default-1d',1440),rule('default-1h',60)];
const dayBefore=(date:string,zone:string):ReminderRule[]=>date?[{id:'default-day-before',kind:'absolute',minutes:0,date:addDays(date,-1),time:'09:00',timezone:zone,fold:''}]:[];
const own=(rules:ReminderRule[]|undefined)=>!!rules&&rules.length>0;
export function plannerReminders(data:PlannerData,now:number,zone:string,days=30):ScheduledReminder[]{
 const results:ScheduledReminder[]=[],end=now+days*86400000;
 const push=(target:string,title:string,timezone:string,rules:{id:string;at:number}[])=>{for(const rule of rules)if(Number.isFinite(rule.at)&&rule.at>now&&rule.at<=end)results.push({id:`planning:${data.owner}:${target}:${rule.id}:${fingerprint(JSON.stringify([rule.at,timezone]))}`,target,at:rule.at,title,timezone});};
 for(const d of data.deadlines){if(d.done)continue;const kind=dueKind(d),anchor=kind==='datetime'?d.due:undefined;
  const rules=own(d.reminderRules)||d.reminders.length?d.reminderRules:kind==='datetime'?DEFAULT_DEADLINE_RULES:kind==='date'?dayBefore(d.date,d.timezone||zone):[];
  push(d.id,d.title,d.timezone,[...reminderInstants(rules,anchor),...d.reminders.map(m=>({id:`offset-${m}`,at:anchor===undefined?NaN:anchor-m*60000}))]);
 }
 // Include occurrences up to one year away: a large relative offset can trigger inside the window.
 const today=localParts(now,zone).date;
 const absolute=new Set<string>();
 for(const o of occurrences(data,today,addDays(today,365+days),zone))if(!o.cancelled&&!o.issue){push(o.id,'Class reminder',o.timezone,reminderInstants(!own(o.reminderRules)?DEFAULT_CLASS_RULES:o.reminderRules?.filter(r=>{if(r.kind!=='absolute')return true;const key=o.seriesId+':'+r.id+':'+r.date+':'+r.time;if(absolute.has(key))return false;absolute.add(key);return true;}),o.startAt));}
 const distinct=new Map<string,ScheduledReminder>();for(const r of results)distinct.set(r.id,r);
 return [...distinct.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}
