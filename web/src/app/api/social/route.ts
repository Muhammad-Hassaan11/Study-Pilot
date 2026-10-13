import { NextRequest, NextResponse } from 'next/server';
import { getStore, StoreError } from '@/lib/store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
function failure(error:unknown){return reply({error:error instanceof StoreError?error.message:'This section could not be loaded or saved. Your draft is kept; try again.'},error instanceof StoreError?error.status:500);}
export async function GET(request:NextRequest){
  try {
    const social=getStore().social,token=request.cookies.get('studypilot_session')?.value || '',q=request.nextUrl.searchParams;
    const page=Number(q.get('page') || 1);if(!Number.isInteger(page) || page<1) return reply({error:'Invalid page.'},400);
    if(q.has('invite'))return reply(social.invite(q.get('invite')!));
    if(q.has('room')){const libraryPage=Number(q.get('libraryPage')||1);if(!Number.isInteger(libraryPage)||libraryPage<1||libraryPage>1000)return reply({error:'Invalid Library page.'},400);return reply(social.room(token,q.get('room')!,q.get('before') || '',page,libraryPage));}
    if(q.has('question') || q.has('questions'))return reply({error:'Subject Q&A has been removed.'},410);
    return reply({...social.home(token),latestQuestion:null,communityPosting:false});
  }catch(error){return failure(error);}
}
export async function POST(request:NextRequest){
  if(request.headers.get('origin')!==request.nextUrl.origin || !request.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Request origin is not allowed.'},403);
  try {
    const raw=await request.text();if(raw.length>25000)return reply({error:'Request is too large.'},413);
    let body;try{body=JSON.parse(raw);}catch{return reply({error:'Invalid request.'},400);}
    if(!body || typeof body.kind!=='string' || typeof body.requestId!=='string' || !body.payload || typeof body.payload!=='object' || Array.isArray(body.payload))return reply({error:'Invalid request.'},400);
    if(['question','answer','question.solve'].includes(body.kind))return reply({error:'Subject Q&A has been removed.'},410);
    return reply(getStore().social.mutate(request.cookies.get('studypilot_session')?.value || '',body.requestId,body.kind,body.payload));
  }catch(error){return failure(error);}
}
