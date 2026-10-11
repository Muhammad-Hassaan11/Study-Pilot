import { createClient } from 'npm:@supabase/supabase-js@2';
import { unzipSync } from 'npm:fflate@0.8.2';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { validateFile } from '../_shared/validate-file.mjs';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 try{
   const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
   const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')??''}},auth:{persistSession:false}});
   const {data:{user},error:authError}=await client.auth.getUser();if(authError||!user)return Response.json({error:'Sign in to continue.'},{status:401,headers});
   // Bound raw input before JSON parsing; do not trust the supplied MIME or size.
   if(Number(req.headers.get('content-length'))>14000000)throw new Error('File request too large.');
   const reader=req.body?.getReader();if(!reader)throw new Error('Missing request.');let size=0;const chunks:Uint8Array[]=[];
   while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>14000000){await reader.cancel();throw new Error('File request too large.');}chunks.push(value);}
   const body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}const input=JSON.parse(new TextDecoder().decode(body));
   if(input.action==='download'){
     const {data,error}=await client.rpc('mobile_file_read',{room_id:input.room,resource_id:input.id});if(error)throw new Error(error.message);
     const bytes=Uint8Array.from(data.hex.match(/.{2}/g)??[],(h:string)=>parseInt(h,16));
     return new Response(bytes,{headers:{...headers,'Content-Type':data.type,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(data.filename)}`}});
   }
   const {error:access}=await client.rpc('mobile_rooms_api',{action:'read',args:{room:input.room}});if(access)throw new Error('Room unavailable or membership ended.');
   if(typeof input.base64!=='string'||typeof input.filename!=='string'||input.filename.length>240)throw new Error('Invalid file.');
   const binary=atob(input.base64),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
   const media=await validateFile(bytes,input.filename,{unzip:unzipSync,loadPdf:(b:Uint8Array)=>PDFDocument.load(b,{throwOnInvalidObject:true})});
   const service=createClient(url,secret,{auth:{persistSession:false}});
   const hexParts:string[]=[];for(let start=0;start<bytes.length;start+=8192)hexParts.push(Array.from(bytes.subarray(start,start+8192),b=>b.toString(16).padStart(2,'0')).join(''));
   const {data,error}=await service.rpc('mobile_file_commit',{actor_id:user.id,args:{room:input.room,id:input.id,operation:input.operation,revision:input.revision,title:input.title,filename:input.filename},bytes_hex:hexParts.join(''),media});
   if(error)throw new Error(error.message);return Response.json(data,{headers});
 }catch(error){return Response.json({error:error instanceof Error?error.message:'File transfer failed.'},{status:400,headers});}
});
