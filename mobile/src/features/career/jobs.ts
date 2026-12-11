import {arrangements,blankCareer,jobTypes,type CareerApplication,type CareerDraft} from './model.ts';
// Turning a pasted job (link and/or text) into a draft application (023 Part A). Pure: no React or Expo.

export const MAX_INPUT=20000;
// Never fetched (023 D1, FR-002): their terms forbid automated access. The link is still saved.
const BLOCKED=[/(^|\.)indeed\.com$/i,/(^|\.)indeed\.com\.pk$/i,/(^|\.)linkedin\.com$/i,/^lnkd\.in$/i];
export const isBlockedHost=(host:string)=>BLOCKED.some(r=>r.test(host));

export type JobInput={url:string|null;host:string|null;blocked:boolean;text:string;cut:boolean};
// The first web link in the input, its host, and the text (capped at 20,000 characters).
export function classifyInput(raw:string):JobInput{
 const cut=raw.length>MAX_INPUT,input=raw.slice(0,MAX_INPUT).trim();
 const found=/https?:\/\/[^\s<>"')]+/i.exec(input);let url:string|null=null,host:string|null=null;
 if(found){try{const u=new URL(found[0].replace(/[.,;]+$/,''));url=u.toString();host=u.hostname.toLowerCase();}catch{/* not a usable link */}}
 const text=(found?input.replace(found[0],' '):input).replace(/[ \t]+/g,' ').trim();
 return {url,host,blocked:!!host&&isBlockedHost(host),text,cut};
}
// Enough text to send to AI, rather than asking for more.
export const hasJobText=(input:JobInput)=>input.text.length>=40;

// Same job: the same link (ignoring tracking parameters, case of the host and a trailing slash),
// or the same company and title.
export function normaliseLink(link:string){
 try{const u=new URL(link.trim());u.hash='';for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid|ref|trk|refId|trackingId)/i.test(k))u.searchParams.delete(k);return `${u.hostname.toLowerCase()}${u.pathname.replace(/\/+$/,'')}${u.search}`;}catch{return link.trim().toLowerCase();}
}
const same=(a:string,b:string)=>!!a.trim()&&a.trim().toLowerCase().replace(/\s+/g,' ')===b.trim().toLowerCase().replace(/\s+/g,' ');
export function findDuplicate(apps:CareerApplication[],job:{jobLink:string;company:string;title:string}){
 const link=job.jobLink.trim()?normaliseLink(job.jobLink):'';
 return apps.find(a=>!a.deleted&&(link&&a.jobLink.trim()&&normaliseLink(a.jobLink)===link||same(a.company,job.company)&&same(a.title,job.title)))??null;
}

// What the AI (or a page's JobPosting data) returns; anything not in the input is left empty.
export type ExtractedJob={company:string;title:string;location:string;arrangement:string;jobType:string;compensation:string;deadline:string;description:string;skills:string[]};
const clip=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const isDay=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(`${v}T00:00:00Z`));
// Cleans extracted data and builds a draft. Values outside the app's lists become empty (FR-004).
export function toDraft(raw:Partial<Record<keyof ExtractedJob,unknown>>,link:string|null,source:'paste'|'share'|'search'='paste'):{draft:CareerDraft&{deadline:string;skills:string[];source:typeof source};aiFields:string[]}{
 const job:ExtractedJob={company:clip(raw.company,120),title:clip(raw.title,140),location:clip(raw.location,120),
  arrangement:(arrangements as readonly string[]).includes(raw.arrangement as string)?raw.arrangement as string:'',
  jobType:(jobTypes as readonly string[]).includes(raw.jobType as string)?raw.jobType as string:'',
  compensation:clip(raw.compensation,80),deadline:isDay(clip(raw.deadline,10))?clip(raw.deadline,10):'',description:clip(raw.description,1500),
  skills:Array.isArray(raw.skills)?[...new Set(raw.skills.filter((s):s is string=>typeof s==='string').map(s=>s.trim().slice(0,40)).filter(Boolean))].slice(0,20):[]};
 const base=blankCareer();
 const draft={...base,company:job.company,title:job.title,location:job.location,arrangement:job.arrangement||base.arrangement,jobType:job.jobType||base.jobType,compensation:job.compensation,jobLink:link??'',description:job.description,deadline:job.deadline,skills:job.skills,source};
 const aiFields=(['company','title','location','arrangement','jobType','compensation','deadline','description','skills'] as const).filter(k=>Array.isArray(job[k])?(job[k] as string[]).length>0:!!job[k]);
 return {draft,aiFields};
}

// Opens Indeed's normal website search in the browser. A plain link, not an API (D1).
export function indeedSearchUrl(role:string,city:string){
 const q=new URLSearchParams();if(role.trim())q.set('q',role.trim());if(city.trim())q.set('l',city.trim());
 return `https://pk.indeed.com/jobs${q.toString()?`?${q}`:''}`;
}

// The job as plain text for AI (match, prep, tailoring): title, company, place, description and skills only.
export function jobText(a:{title:string;company:string;location:string;description:string;skills?:string[]}){
 return [`${a.title.trim()}${a.company.trim()?` at ${a.company.trim()}`:''}`,a.location.trim(),a.description.trim(),a.skills?.length?`Skills: ${a.skills.join(', ')}`:''].filter(Boolean).join('\n').slice(0,8000);
}
