// Choose a PDF, render up to five pages on the phone and read them with on-device OCR (spec 034).
// The picked copy is deleted as soon as the pages are rendered; rendered pages are deleted by discardPdf
// (called from discardImage on cancel, error, leaving the screen or after saving).
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { pageCount, pdfRenderAvailable, renderPage, type RenderedPage } from '../../../modules/pdf-render';
import { recognizeText } from '@/features/ocr/recognize';
import type { OcrResult } from '@/features/ocr/text';
import { checkPicked, combinePages, hasText, pagesToRead, pdfErrorMessage, PDF_MESSAGES, RENDER_MAX_SIDE } from './model';

export { pdfRenderAvailable };
export type PdfPages = { pages: RenderedPage[]; total: number; note: string };

const remove = (uri: string) => { try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* cache cleanup is best effort */ } };
export function discardPdf(pdf: PdfPages | undefined) { pdf?.pages.forEach(p => remove(p.uri)); }

/** Picks a PDF and renders its pages. Page 1 also becomes a JPEG (preview and "Scan with AI"). Null when cancelled. */
export async function pickPdf(): Promise<{ uri: string; base64: string; pdf: PdfPages } | null> {
  if (!pdfRenderAvailable) throw new Error(PDF_MESSAGES.unavailable);
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf'], copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const pages: RenderedPage[] = [];
  try {
    const problem = checkPicked(asset);
    if (problem) throw new Error(problem);
    const total = await pageCount(asset.uri);
    if (!total) throw new Error(PDF_MESSAGES.empty);
    const { pages: indexes, note } = pagesToRead(total);
    for (const i of indexes) pages.push(await renderPage(asset.uri, i, RENDER_MAX_SIDE));
    const first = pages[0];
    const context = ImageManipulator.manipulate(first.uri);
    if (Math.max(first.width, first.height) > 1600) context.resize(first.width >= first.height ? { width: 1600 } : { height: 1600 });
    const output = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    return { uri: output.uri, base64: output.base64 || '', pdf: { pages, total, note } };
  } catch (e) {
    discardPdf({ pages, total: 0, note: '' });
    throw new Error(pdfErrorMessage(e));
  } finally {
    remove(asset.uri);
  }
}

/** OCR of every rendered page, joined in page order. Throws the "no readable text" message for scanned PDFs. */
export async function readPdfText(pdf: PdfPages): Promise<OcrResult> {
  const read: { ocr: OcrResult | null; height: number }[] = [];
  for (const page of pdf.pages) read.push({ ocr: await recognizeText(page.uri), height: page.height });
  const combined = combinePages(read);
  if (!hasText(combined)) throw new Error(PDF_MESSAGES.noText);
  return combined;
}
