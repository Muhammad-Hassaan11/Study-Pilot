import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return NextResponse.json({error:'Google sign-in is not configured. Contact the app operator.'},{status:503});
 const verifier=randomBytes(32).toString('base64url'),state=randomBytes(24).toString('hex'),callback=new URL('/auth/callback',request.url);callback.searchParams.set('state',state);
 const target=new URL('/auth/v1/authorize',url);target.searchParams.set('provider','google');target.searchParams.set('redirect_to',callback.toString());target.searchParams.set('code_challenge',createHash('sha256').update(verifier).digest('base64url'));target.searchParams.set('code_challenge_method','s256');
 const response=NextResponse.redirect(target);const options={httpOnly:true,secure:request.nextUrl.protocol==='https:',sameSite:'lax' as const,path:'/',maxAge:600};
 response.cookies.set('studypilot_pkce',verifier,options);response.cookies.set('studypilot_oauth_state',state,options);
 return response;
}
