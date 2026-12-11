import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import jpeg from 'npm:jpeg-js@0.4.4';
import { defaultTimetableModel, extractExams, extractWithProviders, groqProvider, ImportError } from './provider.ts';

const headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const MAX_BYTES = 6 * 1024 * 1024;
async function readInput(req: Request) {
  const reader=req.body?.getReader();
  if (!reader) throw new ImportError('INVALID_IMAGE',400,'Choose a timetable image.');
  const chunks:Uint8Array[]=[]; let size=0;
  while(true) {
    const {done,value}=await reader.read(); if(done)break;
    size+=value.length;
    if(size>MAX_BYTES*4/3+1024){await reader.cancel();throw new ImportError('UPLOAD_TOO_LARGE',413,'Choose an image smaller than 6 MB.');}
    chunks.push(value);
  }
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  try {
    const input=JSON.parse(new TextDecoder().decode(bytes));
    if(input.mimeType!=='image/jpeg'||typeof input.image!=='string'||!input.image.length||!/^[A-Za-z0-9+/]+={0,2}$/.test(input.image))throw new Error();
    const binary=atob(input.image);
    if(binary.length>MAX_BYTES)throw new ImportError('UPLOAD_TOO_LARGE',413,'Choose an image smaller than 6 MB.');
    const image=Uint8Array.from(binary,c=>c.charCodeAt(0));
    // Decode, not just extension/sniff validation. Bound decoder allocation for untrusted files.
    const decoded=jpeg.decode(image,{useTArray:true,tolerantDecoding:false,maxResolutionInMP:4,maxMemoryUsageInMB:48});
    if(!decoded.width||!decoded.height)throw new Error();
    return { image: input.image as string, kind: input.kind === 'exams' ? 'exams' as const : 'timetable' as const };
  } catch(e) {
    if(e instanceof ImportError)throw e;
    throw new ImportError('INVALID_IMAGE',400,'This image could not be read. Please choose another photo.');
  }
}
Deno.serve(async req=>{
  const requestId=crypto.randomUUID();
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return new Response(null,{status:405,headers});
  try {
    const url=Deno.env.get('SUPABASE_URL')!, key=Deno.env.get('SUPABASE_ANON_KEY')!;
    const client=createClient(url,key,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false}});
    const {data:{user},error}=await client.auth.getUser();
    if(error||!user)throw new ImportError('AUTH_REQUIRED',401,'Sign in to scan your timetable.');
    const providerKey=Deno.env.get('GROQ_API_KEY')?.trim(), model=Deno.env.get('TIMETABLE_IMPORT_GROQ_MODEL')?.trim()||defaultTimetableModel;
    if(!providerKey)throw new ImportError('AI_UNAVAILABLE',503,'Timetable scanning is not configured yet. You can still add classes manually.');
    const {image,kind}=await readInput(req);
    if(kind==='exams'){
      const exams=await extractExams(providerKey,model,image);
      if(!exams.datesheet_found||!exams.exams.length)throw new ImportError('NO_TIMETABLE_FOUND',422,'No exams were found. Choose a clear photo showing the whole datesheet.');
      return Response.json({...exams,provider:'groq',request_id:requestId},{headers});
    }
    const result=await extractWithProviders([groqProvider(providerKey,model)],image);
    if(!result.timetable_found||!result.classes.length)throw new ImportError('NO_TIMETABLE_FOUND',422,'No classes were found. Choose a clear photo showing the whole timetable. For an exam datesheet, use Exam Datesheet → Import from photo.');
    return Response.json({...result,request_id:requestId},{headers});
  } catch(e) {
    const error=e instanceof ImportError?e:new ImportError('INTERNAL_ERROR',500,'The scan could not be completed. Please try later.');
    return Response.json({error:{code:error.code,message:error.message,retryable:['AI_UNAVAILABLE','AI_TIMEOUT'].includes(error.code),request_id:requestId}},{status:error.status,headers});
  }
});
