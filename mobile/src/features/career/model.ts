export const careerStatuses=['Saved','Applied','Assessment','Interview','Offer','Rejected','Withdrawn'] as const;
export type CareerStatus=typeof careerStatuses[number];
export const jobTypes=['Full-time','Part-time','Internship','Graduate program','Apprenticeship','Freelance','Scholarship','University placement','Other'] as const;
export const arrangements=['On-site','Hybrid','Remote'] as const;
export type CareerDocument={id:string;name:string;kind:string;mimeType:string;size:number;uri:string;attachedAt:number;cvSnapshot?:boolean};
export type CareerNote={id:string;text:string;createdAt:number;aiAssisted?:boolean};
export type CareerActivity={id:string;text:string;createdAt:number;aiAssisted?:boolean};
export type NextStep={kind:string;title:string;at:string;location:string;reminderMinutes:number|null;complete?:boolean;notificationId?:string};
export type CareerApplication={id:string;owner:string;company:string;companyWebsite:string;companyLocation:string;title:string;jobType:string;department:string;location:string;arrangement:string;compensation:string;jobLink:string;description:string;status:CareerStatus;applicationDate:string;nextStep:NextStep|null;documents:CareerDocument[];notes:CareerNote[];activity:CareerActivity[];draft:boolean;archived:boolean;createdAt:number;updatedAt:number;revision:number;deleted:boolean};
export type CareerDraft=Omit<CareerApplication,'id'|'owner'|'createdAt'|'updatedAt'|'revision'|'deleted'|'activity'> & {activity?:CareerActivity[]};
export type CareerStore={owner:string;applications:CareerApplication[];pending:{operation:string;application:CareerApplication}[]};
export const emptyCareer=(owner:string):CareerStore=>({owner,applications:[],pending:[]});
export const careerKey=(owner:string)=>`studypilot.career.v1.${owner}`;
export function parseCareer(raw:string|null,owner:string):CareerStore{try{const value=JSON.parse(raw??'null') as CareerStore;if(value?.owner===owner&&Array.isArray(value.applications)&&Array.isArray(value.pending))return value;}catch{}return emptyCareer(owner);}
export function validateCareer(draft:Pick<CareerDraft,'company'|'title'|'status'|'applicationDate'|'nextStep'>){const errors:Record<string,string>={};if(!draft.company.trim())errors.company='Enter the company name.';if(!draft.title.trim())errors.title='Enter the job title.';if(!careerStatuses.includes(draft.status))errors.status='Choose an application status.';if(draft.status!=='Saved'&&!draft.applicationDate)errors.applicationDate='Choose the application date.';if(draft.nextStep?.at&&!draft.nextStep.complete&&Date.parse(draft.nextStep.at)<=Date.now())errors.nextStep='Choose a future date and time, or mark this step complete.';return errors;}
export function importantAt(item:CareerApplication){return item.nextStep?.complete?Number.MAX_SAFE_INTEGER:Date.parse(item.nextStep?.at??'')||Number.MAX_SAFE_INTEGER;}
export function filterCareer(items:CareerApplication[],query:string,status:CareerStatus|null,archived=false){const q=query.trim().toLowerCase();return items.filter(x=>!x.deleted&&x.archived===archived&&(!status||x.status===status)&&(!q||[x.company,x.title,x.location,...x.notes.map(n=>n.text)].some(v=>v.toLowerCase().includes(q)))).sort((a,b)=>importantAt(a)-importantAt(b)||b.updatedAt-a.updatedAt);}
export function blankCareer():CareerDraft{return {company:'',companyWebsite:'',companyLocation:'',title:'',jobType:'Full-time',department:'',location:'',arrangement:'On-site',compensation:'',jobLink:'',description:'',status:'Saved',applicationDate:'',nextStep:null,documents:[],notes:[],draft:false,archived:false};}
