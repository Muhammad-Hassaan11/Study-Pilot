import { createClient } from 'npm:@supabase/supabase-js@2';
import { unzipSync } from 'npm:fflate@0.8.2';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { validateFile } from '../_shared/validate-file.mjs';

// Club media lives in the private club-media bucket. Every request is checked against club
// membership with the caller's own token before a signed URL is issued or an object removed.
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
const BUCKET='club-media';
const KINDS:Record<string,{exts:string[];max:number}>={
 photo:{exts:['jpg','webp'],max:8000000},
 thumb:{exts:['jpg'],max:2000000},
 avatar:{exts:['jpg'],max:2000000},
 cover:{exts:['jpg'],max:4000000},
 video:{exts:['mp4'],max:50000000},
 file:{exts:['pdf','png','jpg','docx','pptx','xlsx'],max:10000000},
};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const inClub=(club:string,path:unknown)=>typeof path==='string'&&path.startsWith(club+'/')&&/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{3,4}$/i.test(path);

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 try{
  const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')??''}},auth:{persistSession:false}});
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)return Response.json({error:'Sign in to continue.'},{status:401,headers});
  if(Number(req.headers.get('content-length'))>64000)throw new Error('Request too large.');
  const input=await req.json();
  if(typeof input.club!=='string'||!uuid.test(input.club))throw new Error('Choose a club.');
  // Membership (and role) comes from the same RPC the app uses, under the caller's identity.
  const {data:profile,error:access}=await client.rpc('mobile_clubs_api',{action:'read',args:{club:input.club}});
  if(access||!profile)throw new Error('Club unavailable or membership ended.');
  const service=createClient(url,secret,{auth:{persistSession:false}});
  const storage=service.storage.from(BUCKET);

  if(input.action==='upload-url'){
   const rule=KINDS[input.kind],ext=String(input.ext??'').toLowerCase();
   if(!rule||!rule.exts.includes(ext))throw new Error('This file type is not supported.');
   if(!Number.isFinite(input.size)||input.size<=0||input.size>rule.max)throw new Error(`Keep ${input.kind==='video'?'videos':input.kind==='file'?'files':'photos'} under ${Math.round(rule.max/1000000)} MB.`);
   const path=`${input.club}/${crypto.randomUUID()}.${ext}`;
   const {data,error}=await storage.createSignedUploadUrl(path);
   if(error||!data)throw new Error('Upload could not start. Try again.');
   return Response.json({path,url:data.signedUrl},{headers});
  }
  if(input.action==='read-urls'){
   const paths:unknown[]=Array.isArray(input.paths)?input.paths.slice(0,60):[];
   const own=paths.filter(p=>inClub(input.club,p)) as string[];
   if(!own.length)return Response.json({urls:{}},{headers});
   const {data,error}=await storage.createSignedUrls(own,3600);
   if(error)throw new Error('Media could not be opened.');
   const urls:Record<string,string>={};for(const item of data??[])if(item.path&&item.signedUrl)urls[item.path]=item.signedUrl;
   return Response.json({urls,expiresAt:Date.now()+3500000},{headers});
  }
  if(input.action==='verify-file'){
   // Documents are checked by content, not by the name or type the phone reported.
   if(!inClub(input.club,input.path)||typeof input.filename!=='string'||input.filename.length>200)throw new Error('Invalid file.');
   const {data,error}=await storage.download(input.path);
   if(error||!data)throw new Error('The upload has not finished. Try again.');
   const bytes=new Uint8Array(await data.arrayBuffer());
   try{await validateFile(bytes,input.filename,{unzip:unzipSync,loadPdf:(b:Uint8Array)=>PDFDocument.load(b,{throwOnInvalidObject:true})});}
   catch(e){await storage.remove([input.path]);throw e;}
   return Response.json({ok:true},{headers});
  }
  if(input.action==='purge'){
   // Only objects that no live post or file still uses can be removed.
   const paths=(Array.isArray(input.paths)?input.paths.slice(0,20):[]).filter((p:unknown)=>inClub(input.club,p)) as string[];
   if(!paths.length)return Response.json({removed:[]},{headers});
   const list=paths.map(p=>`"${p}"`).join(',');
   const [{data:posts},{data:files},{data:clubs}]=await Promise.all([
    service.from('mobile_club_posts').select('media_path,thumb_path').eq('club_id',input.club).is('deleted_at',null).or(`media_path.in.(${list}),thumb_path.in.(${list})`),
    service.from('mobile_club_files').select('path').eq('club_id',input.club).is('deleted_at',null).in('path',paths),
    service.from('mobile_clubs').select('avatar_path,cover_path').eq('id',input.club),
   ]);
   const used=new Set<string>([...(posts??[]).flatMap(p=>[p.media_path,p.thumb_path]),...(files??[]).map(f=>f.path),...(clubs??[]).flatMap(c=>[c.avatar_path,c.cover_path])].filter(Boolean));
   const removable=paths.filter(p=>!used.has(p));
   if(removable.length)await storage.remove(removable);
   return Response.json({removed:removable},{headers});
  }
  if(input.action==='purge-club'){
   // Called by the owner right before deleting the club.
   if(profile.role!=='owner')throw new Error('Only the club owner can delete the club.');
   for(;;){
    const {data}=await storage.list(input.club,{limit:100});
    if(!data?.length)break;
    await storage.remove(data.map(o=>`${input.club}/${o.name}`));
    if(data.length<100)break;
   }
   return Response.json({ok:true},{headers});
  }
  throw new Error('Unsupported media action.');
 }catch(error){return Response.json({error:error instanceof Error?error.message:'Media request failed.'},{status:400,headers});}
});
