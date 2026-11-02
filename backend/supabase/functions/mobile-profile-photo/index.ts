import { createClient } from 'npm:@supabase/supabase-js@2';

// Profile photos live in the private profile-photos bucket under <uid>/. Who may see whose photo
// is decided by the mobile_profile_api 'photos' RPC, called with the caller's own token.
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
const BUCKET='profile-photos',MAX=2000000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 try{
  const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')??''}},auth:{persistSession:false}});
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)return Response.json({error:'Sign in to continue.'},{status:401,headers});
  if(Number(req.headers.get('content-length'))>16000)throw new Error('Request too large.');
  const input=await req.json();
  const service=createClient(url,secret,{auth:{persistSession:false}}),storage=service.storage.from(BUCKET);

  if(input.action==='upload-url'){
   if(!Number.isFinite(input.size)||input.size<=0||input.size>MAX)throw new Error('Choose a photo under 2 MB.');
   const path=`${user.id}/${crypto.randomUUID()}.jpg`;
   const {data,error}=await storage.createSignedUploadUrl(path);
   if(error||!data)throw new Error('Upload could not start. Try again.');
   return Response.json({path,url:data.signedUrl},{headers});
  }
  if(input.action==='urls'){
   const users=(Array.isArray(input.users)?input.users:[]).filter((u:unknown)=>typeof u==='string'&&uuid.test(u)).slice(0,100);
   if(!users.length)return Response.json({photos:{}},{headers});
   const {data,error}=await client.rpc('mobile_profile_api',{action:'photos',args:{users}});
   if(error)throw new Error('Photos could not load.');
   const allowed=(data??{}) as Record<string,{kind:'custom';path:string}|{kind:'google';url:string}|null>;
   const custom=Object.values(allowed).flatMap(p=>p?.kind==='custom'?[p.path]:[]);
   const signed:Record<string,string>={};
   if(custom.length){
    const {data:urls}=await storage.createSignedUrls(custom,3600);
    for(const item of urls??[])if(item.path&&item.signedUrl)signed[item.path]=item.signedUrl;
   }
   const photos:Record<string,string|null>={};
   for(const id of users){const p=allowed[id];photos[id]=!p?null:p.kind==='google'?p.url:signed[p.path]??null;}
   return Response.json({photos,expiresAt:Date.now()+3500000},{headers});
  }
  if(input.action==='purge'){
   // Only the caller's own old photo, and never the one currently in use.
   const path=String(input.path??'');
   if(!path.startsWith(user.id+'/')||!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/i.test(path))return Response.json({removed:false},{headers});
   const {data:row}=await service.from('student_profiles').select('photo_path').eq('id',user.id).maybeSingle();
   if(row?.photo_path===path)return Response.json({removed:false},{headers});
   await storage.remove([path]);
   return Response.json({removed:true},{headers});
  }
  throw new Error('Unsupported photo action.');
 }catch(error){return Response.json({error:error instanceof Error?error.message:'Photo request failed.'},{status:400,headers});}
});
