import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getStore } from '@/lib/store';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 try{
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY,code=request.nextUrl.searchParams.get('code'),state=request.nextUrl.searchParams.get('state')||'',expected=request.cookies.get('studypilot_oauth_state')?.value||'',verifier=request.cookies.get('studypilot_pkce')?.value;
  if(!url||!key||!code||!verifier||!expected||state.length!==expected.length||!timingSafeEqual(Buffer.from(state),Buffer.from(expected)))throw new Error('Invalid callback');
  const tokenResponse=await fetch(`${url}/auth/v1/token?grant_type=pkce`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({auth_code:code,code_verifier:verifier}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!tokenResponse.ok)throw new Error('Exchange failed');const session=await tokenResponse.json();
  const verified=await fetch(`${url}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${session.access_token}`},cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!verified.ok)throw new Error('Verification failed');const user=await verified.json();if(!user.identities?.some((i:{provider:string})=>i.provider==='google'))throw new Error('Google required');
  const legacy=request.cookies.get('studypilot_session')?.value||'';
  const result=getStore().createGoogle(user.id,'UTC',legacy);
  const response=NextResponse.redirect(new URL(result.importProof?'/migration':'/overview',request.url));const options={httpOnly:true,secure:request.nextUrl.protocol==='https:',sameSite:'lax' as const,path:'/',maxAge:Math.min(3600,session.expires_in||3600)};
  response.cookies.set('studypilot_session',result.token,options);response.cookies.set('studypilot_google_access',session.access_token,options);if(result.importProof)response.cookies.set('studypilot_import_proof',result.importProof,options);else response.cookies.delete('studypilot_import_proof');
  response.cookies.delete('studypilot_pkce');response.cookies.delete('studypilot_oauth_state');return response;
 }catch{return NextResponse.redirect(new URL('/?auth_error=google_sign_in_failed',request.url));}
}
