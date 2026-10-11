import { NextRequest } from 'next/server';
import { getStore,StoreError } from '@/lib/store';
import { validateFile } from '@/lib/file-validation';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const failure=(e:unknown)=>Response.json({error:e instanceof StoreError?e.message:'File transfer failed. Please retry.'},{status:e instanceof StoreError?e.status:500,headers:{'Cache-Control':'no-store'}});
export async function GET(req:NextRequest){try{
  const {item,bytes}=getStore().social.file(req.cookies.get('studypilot_session')?.value || '',req.nextUrl.searchParams.get('room') || '',req.nextUrl.searchParams.get('id') || '');
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':item.mime,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(item.filename)}`,'Content-Length':String(bytes.length),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; sandbox"}});
}catch(e){return failure(e);}}
export async function POST(req:NextRequest){try{
  if(req.headers.get('origin')!==req.nextUrl.origin)throw new StoreError('Request origin is not allowed.',403);
  const token=req.cookies.get('studypilot_session')?.value || '';getStore().read(token);
  if(Number(req.headers.get('content-length') || 0)>10_050_000)throw new StoreError('File request is too large.',413);
  const reader=req.body?.getReader();if(!reader)throw new StoreError('Choose a file.',400);
  const chunks:Uint8Array[]=[];let total=0;
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>10_050_000){await reader.cancel();throw new StoreError('File request is too large.',413);}chunks.push(value);}
  const form=await new Response(Buffer.concat(chunks),{headers:{'Content-Type':req.headers.get('content-type') || ''}}).formData();
  const file=form.get('file');if(!(file instanceof File))throw new StoreError('Choose a file.',400);
  const bytes=new Uint8Array(await file.arrayBuffer()),mime=validateFile(file.name,bytes);
  const result=getStore().social.upload(token,String(form.get('requestId')),String(form.get('roomId')),String(form.get('title')),file.name,mime,bytes,String(form.get('replaceId') || ''),Number(form.get('version') || 0));
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e);}}
