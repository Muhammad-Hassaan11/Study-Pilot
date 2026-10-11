import { NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { getStore,StoreError } from '@/lib/store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function authorize(req:NextRequest){const key=process.env.STUDYPILOT_MODERATOR_KEY||'',supplied=req.headers.get('authorization')?.replace(/^Bearer /,'')||'';const a=Buffer.from(key),b=Buffer.from(supplied);if(a.length<32||a.length!==b.length||!timingSafeEqual(a,b)||!process.env.STUDYPILOT_REPORT_OPERATOR?.trim())throw new StoreError('Operator access is unavailable or credentials are invalid.',403);}
const headers={'Cache-Control':'no-store'};
const failure=(e:unknown)=>Response.json({error:e instanceof StoreError?e.message:'The study issue queue could not be updated.'},{status:e instanceof StoreError?e.status:500,headers});
export async function GET(req:NextRequest){try{authorize(req);return Response.json(getStore().practice.issueQueue(),{headers});}catch(e){return failure(e);}}
export async function POST(req:NextRequest){try{authorize(req);if(req.headers.get('origin')!==req.nextUrl.origin)throw new StoreError('Request origin is not allowed.',403);const reader=req.body?.getReader();if(!reader)throw new StoreError('Invalid request.',400);let size=0;const chunks:Uint8Array[]=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>10000){await reader.cancel();throw new StoreError('Request is too large.',413);}chunks.push(value);}let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{throw new StoreError('Invalid request.',400);}if(!body||typeof body.id!=='string'||typeof body.state!=='string'||typeof body.note!=='string')throw new StoreError('Invalid review.',400);getStore().practice.reviewIssue(body.id,body.state,body.note,process.env.STUDYPILOT_REPORT_OPERATOR!);return Response.json({ok:true},{headers});}catch(e){return failure(e);}}
