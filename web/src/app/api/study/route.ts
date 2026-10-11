import { NextRequest } from 'next/server';
import { getStore, StoreError } from '@/lib/store';
import { processPdf } from '@/lib/study-pdf';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
const failure = (error: unknown) => Response.json({ error: error instanceof StoreError ? error.message : 'Study Help could not complete this request. Please retry.' }, { status: error instanceof StoreError ? error.status : 500, headers });
const token = (req: NextRequest) => req.cookies.get('studypilot_session')?.value || '';
export async function GET(req: NextRequest) {
  try { return Response.json(getStore().study.list(token(req)), { headers }); } catch (error) { return failure(error); }
}
export async function POST(req: NextRequest) {
  try {
    if (req.headers.get('origin') !== req.nextUrl.origin) throw new StoreError('Request origin is not allowed.', 403);
    const session = token(req), store = getStore(); store.read(session);
    const multipart = req.headers.get('content-type')?.startsWith('multipart/form-data');
    const limit = multipart ? 10_050_000 : 4096;
    const reader = req.body?.getReader(); if (!reader) throw new StoreError('Request is empty.',400);
    let total = 0; const chunks: Uint8Array[] = [];
    while (true) {
      const { done,value } = await reader.read(); if (done) break;
      total += value.length; if (total > limit) { await reader.cancel(); throw new StoreError('Request is too large.',413); } chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    if (multipart) {
      let form: FormData;
      try { form = await new Response(bytes, { headers: { 'Content-Type': req.headers.get('content-type')! } }).formData(); } catch { throw new StoreError('Invalid upload.',400); }
      const file = form.get('file'); if (!(file instanceof File) || form.getAll('file').length !== 1) throw new StoreError('Choose one PDF.',400);
      const started = store.study.begin(session, { requestId: String(form.get('requestId') || ''), title: String(form.get('title') || ''), filename: file.name, bytes: new Uint8Array(await file.arrayBuffer()), replaceId: String(form.get('replaceId') || ''), expectedRevision: String(form.get('expectedRevision') || '') });
      if (!started.reused) {
        try {
          const source = store.study.source(session, started.revision.id);
          const result = await processPdf(source.bytes);
          store.study.finish(session,source.id,result.pages!);
        } catch (error) {
          // Deletion/session expiry wins; a late worker must never recreate content.
          try { store.study.fail(session, started.revision.id, error instanceof StoreError ? error.message : 'PDF processing failed. Please retry.'); } catch { /* Already inaccessible. */ }
        }
      }
      return Response.json({ ...store.study.list(session), selectedRevision: started.revision.id, reused: started.reused }, { headers });
    }
    let input;
    try { input = JSON.parse(bytes.toString()); } catch { throw new StoreError('Invalid request.',400); }
    if (!input || typeof input.id !== 'string') throw new StoreError('Invalid study operation.',400);
    if (input.kind === 'cancel') store.study.cancel(session,input.id);
    else if (input.kind === 'delete') {
      if (input.confirmation !== 'DELETE') throw new StoreError('Confirm permanent document deletion.',400);
      store.study.delete(session,input.id);
    } else throw new StoreError('This operation is not available.',400);
    return Response.json(store.study.list(session), { headers });
  } catch (error) { return failure(error); }
}
