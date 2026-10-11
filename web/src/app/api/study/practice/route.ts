import { NextRequest } from 'next/server';
import { getStore,StoreError } from '@/lib/store';
import { generateQuiz,quizProviderStatus } from '@/lib/quiz-provider';
import { practiceReportingEnabled } from '@/lib/practice-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
const failure=(e:unknown)=>Response.json({error:e instanceof StoreError?e.message:'Practice could not complete this request. Your saved work is unchanged.'},{status:e instanceof StoreError?e.status:500,headers});
export async function GET(req:NextRequest){try{
  const token=req.cookies.get('studypilot_session')?.value||'',store=getStore(),source=req.nextUrl.searchParams.get('source')||'';
  if(req.nextUrl.searchParams.has('attempt'))return Response.json(store.practice.read(token,req.nextUrl.searchParams.get('attempt')!),{headers});
  if(req.nextUrl.searchParams.has('draft'))return Response.json({draft:store.practice.draft(token,source)},{headers});
  return Response.json({...store.practice.list(token,source),provider:quizProviderStatus(),reportingEnabled:practiceReportingEnabled()},{headers});
}catch(e){return failure(e);}}
export async function POST(req:NextRequest){try{
  if(req.headers.get('origin')!==req.nextUrl.origin||!req.headers.get('content-type')?.startsWith('application/json'))throw new StoreError('Request origin is not allowed.',403);
  const token=req.cookies.get('studypilot_session')?.value||'',store=getStore();store.read(token);
  const reader=req.body?.getReader();if(!reader)throw new StoreError('Request is empty.',400);
  const chunks:Uint8Array[]=[];let length=0;while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>60_000){await reader.cancel();throw new StoreError('Request is too large.',413);}chunks.push(value);}
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{throw new StoreError('Invalid request.',400);}
  if(!body||typeof body!=='object')throw new StoreError('Invalid operation.',400);
  const id=typeof body.id==='string'?body.id:'';
  switch(body.kind){
    case 'generate': {
      const provider=quizProviderStatus();
      if(!provider.enabled)throw new StoreError('Quiz generation is not configured. Saved quizzes and Ask AI remain available.',503);
      if(body.consent!==true)throw new StoreError('Review the provider disclosure before generating.',400);
      const started=store.practice.begin(token,{source:id,count:body.count,focus:body.focus??null,requestId:body.requestId,model:provider.model});
      if(!started.reused){try{const result=await generateQuiz(started.pages,started.job.count);store.practice.complete(token,started.job.id,result);}catch(error){try{store.practice.end(token,started.job.id,'failed',error instanceof StoreError?error.message:'Generation failed. Please try again.');}catch{/* Deleted or signed out. */}}}
      return Response.json({jobId:started.job.id,...store.practice.list(token,id)},{headers});
    }
    case 'cancel':store.practice.end(token,id,'cancelled','Cancelled. Later output will not be saved; provider work may already have occurred.');return Response.json({ok:true},{headers});
    case 'start':return Response.json(store.practice.start(token,id,body.requestId),{headers});
    case 'answer':return Response.json(store.practice.answer(token,id,body.version,body.question,body.option),{headers});
    case 'finish':return Response.json(store.practice.finish(token,id,body.version),{headers});
    case 'draft':return Response.json(store.practice.saveDraft(token,id,body.draft||{}),{headers});
    case 'report':if(!practiceReportingEnabled())throw new StoreError('Issue review is not configured. No report has been received.',503);return Response.json(store.practice.report(token,id,body.question,body.reason),{headers});
    default:throw new StoreError('Unknown practice operation.',400);
  }
}catch(e){return failure(e);}}
