import { NextRequest, NextResponse } from 'next/server';
import { getStore } from '@/lib/store';
export const runtime='nodejs';

async function verified(request:NextRequest){
 const access=request.cookies.get('studypilot_google_access')?.value;
 const token=request.cookies.get('studypilot_session')?.value;
 const proof=request.cookies.get('studypilot_import_proof')?.value;
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!access||!token||!proof||!url||!key)throw new Error('Sign in with Google from the original workspace to continue.');
 const response=await fetch(`${url}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Google session could not be verified. Reconnect and try again.');
 const user=await response.json();
 if(!user.identities?.some((i:{provider:string})=>i.provider==='google')||getStore().googleIdentity(token)!==user.id)throw new Error('Account changed. Sign in again.');
 return {token,proof};
}
export async function GET(request:NextRequest){try{const {token,proof}=await verified(request);return NextResponse.json(getStore().previewLegacyImport(token,proof));}catch(error){return NextResponse.json({error:(error as Error).message},{status:403});}}
export async function POST(request:NextRequest){
 if(request.headers.get('origin')!==request.nextUrl.origin)return NextResponse.json({error:'Request origin is not allowed.'},{status:403});
 try{const {token,proof}=await verified(request);const result=getStore().commitLegacyImport(token,proof);return NextResponse.json(result);}catch(error){return NextResponse.json({error:(error as Error).message},{status:403});}
}
