// Exam datesheet import from a photo (owner request 2026-12-10). Uses the same `timetable-import` Edge Function
// with kind:"exams". The schema is shared with the server (features/timetable-import/schema.ts), and both validate.
import { supabase } from '@/lib/supabase';
import { perf } from '@/lib/perf';
import { scanErrorMessage } from '@/features/timetable-import/errors';
import type { ImportImage } from '@/features/timetable-import/image';
import { parseExams, type ExtractedExam } from '@/features/timetable-import/schema';
import { recognizeText } from '@/features/ocr/recognize';
import { parseExamText, validExams } from '@/features/ocr/parse-exams';
import { scanWithFallback } from '@/features/ocr/flow';
import { isOnline } from '@/features/ocr/online';
import { readPdfOrServer } from '@/features/timetable-import/image';

export type ScannedExam = ExtractedExam;

export async function scanDatesheet(image: ImportImage, signal: AbortSignal) {
  if (!supabase) throw new Error('Sign in to scan your datesheet.');
  const client = supabase;
  const result = await perf.time('api:exam-import', () => client.functions.invoke('timetable-import', { body: { kind: 'exams', mimeType: 'image/jpeg', image: image.base64 }, signal }),
    r => r.error ? `error ${r.error.context?.status ?? ''}` : `ok ${Math.round(image.base64.length * 3 / 4 / 1024)}KB`);
  if (result.error) throw new Error(await scanErrorMessage(result.error));
  let parsed: ReturnType<typeof parseExams>;
  try { parsed = parseExams({ datesheet_found: result.data?.datesheet_found, exams: result.data?.exams }); }
  catch { throw new Error('The datesheet could not be read reliably. Try a clearer photo.'); }
  if (!parsed.datesheet_found || !parsed.exams.length) throw new Error('No exams were found. Choose a photo showing the full datesheet.');
  return parsed.exams;
}

export { fullDate, matchCourse } from './import-model';

/** Spec 029 REQ-OCR: on-device read first when "Offline photo scan" is on, else (or with forceAi) the server scan. */
export async function scanDatesheetSmart(image: ImportImage, signal: AbortSignal, o: { onDevice: boolean; forceAi?: boolean }) {
  // A PDF is always read on the phone first (all rendered pages); "Scan with AI" sends page 1 only (spec 034).
  const pdf = image.pdf && !o.forceAi ? await readPdfOrServer(image.pdf) : null;
  return scanWithFallback<ScannedExam[]>({
    device: async () => { const ocr = pdf ?? await recognizeText(image.uri); return ocr ? parseExamText(ocr).exams : null; },
    server: () => scanDatesheet(image, signal),
    count: validExams,
    online: isOnline,
    skipDevice: image.pdf && !o.forceAi ? pdf === null : !o.onDevice || o.forceAi,
  });
}
