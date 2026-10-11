import { NextRequest, NextResponse } from 'next/server';
import { getStore } from '@/lib/store';
export async function proxy(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path.startsWith('/api/auth/')||path==='/api/moderation'||path==='/api/study/issues')return NextResponse.next();
 const access=request.cookies.get('studypilot_google_access')?.value,token=request.cookies.get('studypilot_session')?.value,url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!access||!token||!url||!key)return NextResponse.json({error:'Continue with Google to access your workspace. Legacy records have not been deleted.'},{status:401});
 try{
  const response=await fetch(`${url}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error();const user=await response.json();if(!user.identities?.some((i:{provider:string})=>i.provider==='google')||getStore().googleIdentity(token)!==user.id)throw new Error();
  return NextResponse.next();
 }catch{return NextResponse.json({error:'Your Google session could not be verified. Reconnect or sign in again.'},{status:401});}
}
export const config={matcher:'/api/:path*'};
