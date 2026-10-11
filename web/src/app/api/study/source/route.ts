import { NextRequest } from 'next/server';
import { getStore, StoreError } from '@/lib/store';
import { processPdf } from '@/lib/study-pdf';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('studypilot_session')?.value || '', id = req.nextUrl.searchParams.get('id') || '';
    const row = getStore().study.source(token,id);
    if (!['source-ready','partial','insufficient'].includes(row.state)) throw new StoreError('This source is not ready.',409);
    const page = req.nextUrl.searchParams.get('page');
    const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' };
    if (page !== null) {
      const number = Number(page);
      if (!Number.isInteger(number) || number < 1 || number > JSON.parse(row.pages).length) throw new StoreError('Page not found.',404);
      const result = await processPdf(row.bytes,number);
      getStore().study.source(token,id); // Recheck after asynchronous rendering/deletion.
      return new Response(new Uint8Array(result.png!), { headers: { ...headers, 'Content-Type':'image/png' } });
    }
    return new Response(new Uint8Array(row.bytes), { headers: { ...headers, 'Content-Type':'application/pdf', 'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(row.filename)}`, 'Content-Security-Policy':"default-src 'none'; sandbox" } });
  } catch (error) {
    return Response.json({ error: error instanceof StoreError ? error.message : 'Source preview unavailable. Try downloading the PDF.' }, { status: error instanceof StoreError ? error.status : 500, headers: { 'Cache-Control':'no-store' } });
  }
}
