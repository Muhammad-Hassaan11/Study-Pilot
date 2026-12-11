import { createClient } from 'npm:@supabase/supabase-js@2';
import { cleanSearch, normaliseJooble, searchKey } from '../_shared/career-jobs.ts';

// In-app job search (spec mobile/023 Part D) through Jooble. The key stays in Supabase secrets.
// The free key has a lifetime request quota, so every query is cached for 6 hours and real calls are
// limited per student (10 an hour) and for the whole app (JOB_SEARCH_DAILY_CAP a day, default 40).
// Secrets: JOOBLE_API_KEY (required), JOOBLE_DOMAIN (default jooble.org; a country key uses e.g. pk.jooble.org).
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
const CACHE_MS=6*3600_000,PER_HOUR=10;

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return Response.json({error:'Use POST.'},{status:405,headers});
 try{
  const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')??''}},auth:{persistSession:false}});
  const [{data:{user},error},access]=await Promise.all([client.auth.getUser(),client.rpc('mobile_google_access')]);
  if(error||!user)return Response.json({error:'Sign in with Google.'},{status:401,headers});
  if(access.error||access.data!==true)return Response.json({error:'Google sign-in required.'},{status:403,headers});
  if(Number(req.headers.get('content-length'))>2000)throw new Error('Request too large.');
  // The domain is part of the cache key, so changing to a country key never serves old results.
  const domain=(Deno.env.get('JOOBLE_DOMAIN')??'jooble.org').replace(/[^a-z0-9.-]/gi,'');
  const query=cleanSearch(await req.json()),key=`${domain}|${searchKey(query)}`;
  const service=createClient(url,secret,{auth:{persistSession:false}});

  const cached=await service.from('mobile_job_search_cache').select('results,created_at').eq('key',key).maybeSingle();
  if(cached.data&&Date.now()-Date.parse(cached.data.created_at)<CACHE_MS)return Response.json({...cached.data.results,cached:true},{headers});

  const apiKey=Deno.env.get('JOOBLE_API_KEY');
  if(!apiKey)return Response.json({error:'Job search is not set up yet. Paste a job instead.'},{status:503,headers});
  const hourAgo=new Date(Date.now()-3600_000).toISOString(),dayAgo=new Date(Date.now()-86400_000).toISOString();
  const [mine,all]=await Promise.all([
   service.from('mobile_job_search_log').select('id',{count:'exact',head:true}).eq('owner',user.id).gte('created_at',hourAgo),
   service.from('mobile_job_search_log').select('id',{count:'exact',head:true}).gte('created_at',dayAgo),
  ]);
  if((mine.count??0)>=PER_HOUR)return Response.json({error:'You have searched a lot this hour. Try again later, or paste a job.'},{status:429,headers});
  if((all.count??0)>=Number(Deno.env.get('JOB_SEARCH_DAILY_CAP')??'40'))return Response.json({error:'Job search is busy today. Try again tomorrow, or paste a job.'},{status:503,headers});

  await service.from('mobile_job_search_log').insert({owner:user.id});
  const res=await fetch(`https://${domain}/api/${encodeURIComponent(apiKey)}`,{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(10_000),
   body:JSON.stringify({keywords:query.keywords,location:query.location,page:String(query.page),ResultOnPage:'20'})});
  if(!res.ok){await res.body?.cancel();throw new Error(res.status===403?'Job search is not set up correctly.':'Job search is not available right now.');}
  const results={...normaliseJooble(await res.json()),source:'Jooble'};
  // Empty results are not cached, so a fixed key or a new day is not hidden behind an old miss.
  if(results.jobs.length)await service.from('mobile_job_search_cache').upsert({key,results,created_at:new Date().toISOString()});
  return Response.json({...results,cached:false},{headers});
 }catch(e){
  return Response.json({error:e instanceof Error?e.message:'Job search is not available right now.'},{status:400,headers});
 }
});
