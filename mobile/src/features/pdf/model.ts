// Pure helpers for reading a PDF timetable or datesheet on the phone (spec 034). No React Native imports, so the
// node tests can load this file directly.
import type { OcrResult } from '../ocr/text.ts';

export const MAX_PDF_PAGES = 5;
export const MAX_PDF_BYTES = 20 * 1024 * 1024;
/** Longest side of a rendered page: about 2x the page, enough for OCR without huge bitmaps. */
export const RENDER_MAX_SIDE = 2500;

export const PDF_MESSAGES = {
  notPdf: 'This file is not a PDF. Choose a PDF, or take a photo instead.',
  password: 'This PDF is password protected. Remove the password, or take a screenshot and choose it as a photo.',
  broken: 'This PDF could not be opened. It may be damaged. Try another copy or a photo.',
  tooLarge: 'This PDF is larger than 20 MB. Choose a smaller file or a photo.',
  noText: 'This PDF may be a scan with no text we can read. Try a clearer copy or a photo.',
  empty: 'This PDF has no pages.',
  unavailable: 'Reading PDFs needs the latest version of the app.',
  failed: 'This PDF could not be read. Try again, or choose a photo.',
} as const;

/** True when the picked file looks like a PDF by its type or name. */
export function isPdf(file: { name?: string | null; mimeType?: string | null }) {
  const mime = (file.mimeType ?? '').toLowerCase();
  if (mime === 'application/pdf' || mime === 'application/x-pdf') return true;
  return !mime || mime === 'application/octet-stream' ? /\.pdf$/i.test(file.name ?? '') : false;
}

/** Problem with the picked file before opening it, or null when it can be read. */
export function checkPicked(file: { name?: string | null; mimeType?: string | null; size?: number | null }): string | null {
  if (!isPdf(file)) return PDF_MESSAGES.notPdf;
  if ((file.size ?? 0) > MAX_PDF_BYTES) return PDF_MESSAGES.tooLarge;
  return null;
}

/** Which pages (0-based) are read, and a note when some are left out. */
export function pagesToRead(count: number, max = MAX_PDF_PAGES): { pages: number[]; note: string } {
  const n = Math.max(0, Math.floor(count));
  const pages = Array.from({ length: Math.min(n, max) }, (_, i) => i);
  return { pages, note: n > max ? `This PDF has ${n} pages. Only the first ${max} are read.` : '' };
}

/** Note shown with "Scan with AI": the server scan takes one image, so only page 1 is sent. */
export const aiPageNote = (pages: number) => (pages > 1 ? 'Scan with AI sends only page 1 of this PDF.' : '');

/**
 * Joins OCR from several pages in page order. Line frames of each page are moved below the previous page, so the
 * row grouping in ocr/text.ts never mixes lines from two pages.
 */
export function combinePages(pages: { ocr: OcrResult | null; height: number }[]): OcrResult {
  let offset = 0;
  const blocks: OcrResult['blocks'] = [];
  const texts: string[] = [];
  for (const page of pages) {
    if (page.ocr) {
      if (page.ocr.text.trim()) texts.push(page.ocr.text.trim());
      for (const b of page.ocr.blocks) {
        blocks.push({ text: b.text, lines: b.lines.map(l => (l.frame ? { text: l.text, frame: { ...l.frame, top: l.frame.top + offset } } : { text: l.text })) });
      }
    }
    offset += Math.max(0, page.height) + 100;
  }
  return { text: texts.join('\n'), blocks };
}

export const hasText = (ocr: OcrResult) => /[A-Za-z0-9]{2,}/.test(ocr.text);

/** Native and picker errors to one calm sentence. Unknown errors never show raw details. */
export function pdfErrorMessage(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  switch (e?.code) {
    case 'PDF_PASSWORD': return PDF_MESSAGES.password;
    case 'PDF_INVALID': case 'PDF_PAGE': return PDF_MESSAGES.broken;
    case 'PDF_UNAVAILABLE': return PDF_MESSAGES.unavailable;
  }
  const message = e?.message ?? '';
  if ((Object.values(PDF_MESSAGES) as string[]).includes(message)) return message;
  if (/password|encrypt/i.test(message)) return PDF_MESSAGES.password;
  return PDF_MESSAGES.failed;
}
