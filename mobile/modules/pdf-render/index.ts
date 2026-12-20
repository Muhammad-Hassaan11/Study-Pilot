// PDF page rendering with Android's PdfRenderer (spec 034). Android only; `pdfRenderAvailable` is false where the
// native module is missing (web, iOS, builds made before this module existed), so callers hide "Choose PDF".
import { requireOptionalNativeModule } from 'expo-modules-core';

export type RenderedPage = { uri: string; width: number; height: number };
type Native = { pageCount(uri: string): Promise<number>; renderPage(uri: string, index: number, maxSide: number): Promise<RenderedPage> };
const native = requireOptionalNativeModule<Native>('PdfRender');

export const pdfRenderAvailable = !!native;
function need(): Native {
  if (!native) throw Object.assign(new Error('Reading PDFs needs the latest version of the app.'), { code: 'PDF_UNAVAILABLE' });
  return native;
}
export const pageCount = (uri: string) => need().pageCount(uri);
export const renderPage = (uri: string, index: number, maxSide: number) => need().renderPage(uri, index, maxSide);
