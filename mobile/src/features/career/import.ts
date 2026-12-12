import {randomUUID} from 'expo-crypto';
import {supabase} from '@/lib/supabase';
import {isNetworkError,UNREACHABLE} from '@/lib/network-error';
import {aiRequest} from '@/features/ai/client';
import {classifyInput,hasJobText,toDraft,type ExtractedJob} from './jobs';
import type {CareerDraft} from './model';
// Reading a pasted job (023 Part A): AI for text, the safe page reader for other sites' links.
// Indeed and LinkedIn pages are never fetched; the student pastes their text instead (D1).

export type Imported={draft:CareerDraft;aiFields:string[];notice:string;cut:boolean};

async function readPage(url:string){
 if(!supabase)throw new Error('Sign in to read job links.');
 const {data,error}=await supabase.functions.invoke('mobile-job-page',{body:{url}});
 if(error){let message=isNetworkError(error)?UNREACHABLE:'That link could not be read. Paste the job text instead.';try{const detail=await error.context?.json();if(detail?.error)message=detail.error;}catch{}throw new Error(message);}
 return data as {url:string;job:ExtractedJob|null;title:string;description:string};
}
const extract=(text:string)=>aiRequest<ExtractedJob>({action:'job-extract',id:randomUUID(),text});

// Never throws for AI or network problems: the form opens with what is known and a notice (FR-006).
export async function readJob(raw:string,source:'paste'|'share'='paste'):Promise<Imported|{needText:string}>{
 const input=classifyInput(raw),link=input.url;
 if(!hasJobText(input)){
  if(!link)return {needText:'Paste the job advertisement, or a link to it.'};
  if(input.blocked)return {needText:'Indeed and LinkedIn pages can’t be read automatically. Open the job, copy its text, and paste it here with the link.'};
  try{
   const page=await readPage(link);
   if(page.job&&(page.job.title||page.job.company))return {...toDraft(page.job,page.url,source),notice:'Filled from the job page. Check every field before saving.',cut:input.cut};
   const text=[page.title,page.description].filter(Boolean).join('\n');
   if(text.length<40)return {needText:'That page doesn’t show the job details. Copy the job text and paste it here.'};
   return await fromText(text,link,input.cut,source);
  }catch(e){return {needText:e instanceof Error?e.message:'That link could not be read. Paste the job text instead.'};}
 }
 return fromText(input.text,link,input.cut,source);
}
async function fromText(text:string,link:string|null,cut:boolean,source:'paste'|'share'):Promise<Imported>{
 try{return {...toDraft(await extract(text),link,source),notice:'Filled by AI from the job you pasted. Check every field before saving.',cut};}
 catch{const empty=toDraft({},link,source);return {...empty,draft:{...empty.draft,description:text.slice(0,1500)},notice:'AI is not available. Fill in the details yourself.',cut};}
}

// Hands the imported draft to the existing editor (the approved form doubles as the review screen).
let waiting:Imported|null=null;
export const handOff=(value:Imported)=>{waiting=value;};
export const takeImported=()=>{const v=waiting;waiting=null;return v;};
// Text shared into the app waits here until Paste a job opens.
let sharedText:string|null=null;
export const handOffShared=(text:string)=>{sharedText=text;};
export const takeShared=()=>{const v=sharedText;sharedText=null;return v;};
