import { createClient } from 'npm:@supabase/supabase-js@2';
import { checkUrl, isPublicAddress, parseJobPage } from '../_shared/career-jobs.ts';

// Reads the public job details of one page a student pasted (spec mobile/023 FR-003): only its
// JobPosting JSON-LD and Open Graph tags. Indeed and LinkedIn pages are never fetched (D1).
// Guards: https only, public addresses only (checked again on every redirect), 3 redirects,
// 10 seconds, 2 MB, HTML only, no cookies, and a per-student limit.
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
const MAX_BYTES=2_000_000,TIMEOUT=10_000,MAX_REDIRECTS=3,LIMIT=20,WINDOW=3_600_000;
// Per-instance limit. Edge instances are short-lived, so this is a brake, not an exact quota.
const recent=new Map<string,number[]>();
function allow(user:string){const now=Date.now(),list=(recent.get(user)??[]).filter(t=>now-t<WINDOW);if(list.length>=LIMIT)return false;list.push(now);recent.set(user,list);return true;}

async function resolvesPublic(host:string){
 if(/^[\d.]+$/.test(host)||host.includes(':'))return isPublicAddress(host);
 const answers=(await Promise.all([Deno.resolveDns(host,'A').catch(()=>[]),Deno.resolveDns(host,'AAAA').catch(()=>[])])).flat() as string[];
 return answers.length>0&&answers.every(isPublicAddress);
}

async function readPage(start:string){
 let url=checkUrl(start);
 for(let hop=0;hop<=MAX_REDIRECTS;hop++){
  if(!await resolvesPublic(url.hostname.replace(/^\[|\]$/g,'')))throw new Error('That link could not be read.');
  const res=await fetch(url,{redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(TIMEOUT),headers:{'User-Agent':'StudyPilot/1.0 (+job link preview)','Accept':'text/html'}});
  if(res.status>=300&&res.status<400){const next=res.headers.get('location');await res.body?.cancel();if(!next)break;url=checkUrl(new URL(next,url).toString());continue;}
  if(!res.ok){await res.body?.cancel();throw new Error('That page could not be opened.');}
  if(!/text\/html|application\/xhtml/i.test(res.headers.get('content-type')??'')){await res.body?.cancel();throw new Error('That link is not a web page.');}
  const reader=res.body?.getReader();if(!reader)throw new Error('That page could not be opened.');
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES){await reader.cancel();throw new Error('That page is too large to read.');}chunks.push(value);}
  const bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
  return {html:new TextDecoder().decode(bytes),url:url.toString()};
 }
 throw new Error('That link redirects too many times.');
}

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return Response.json({error:'Use POST.'},{status:405,headers});
 try{
  const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!;
  const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')??''}},auth:{persistSession:false}});
  const [{data:{user},error},access]=await Promise.all([client.auth.getUser(),client.rpc('mobile_google_access')]);
  if(error||!user)return Response.json({error:'Sign in with Google.'},{status:401,headers});
  if(access.error||access.data!==true)return Response.json({error:'Google sign-in required.'},{status:403,headers});
  if(Number(req.headers.get('content-length'))>4000)throw new Error('Request too large.');
  const input=await req.json();
  if(typeof input.url!=='string'||input.url.length>2000)throw new Error('Paste a job link.');
  if(!allow(user.id))return Response.json({error:'Too many links at once. Try again later, or paste the job text.'},{status:429,headers});
  const page=await readPage(input.url);
  return Response.json({url:page.url,...parseJobPage(page.html)},{headers});
 }catch(e){
  return Response.json({error:e instanceof Error?e.message:'That link could not be read.'},{status:400,headers});
 }
});
