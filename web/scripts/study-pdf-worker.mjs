// A short-lived process bounds parser time and JS heap. This is not an OS sandbox.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { fileURLToPath } from 'node:url';

process.once('message', async ({ bytes, page: pageNumber }) => {
  let task;
  try {
    const root = new URL('./', import.meta.resolve('pdfjs-dist/package.json'));
    const assetPath = (folder) => fileURLToPath(new URL(folder, root)).replaceAll('\\', '/');
    task = getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, useSystemFonts: false,
      stopAtErrors: true, verbosity: 0, maxImageSize: 4_000_000,
      standardFontDataUrl: assetPath('standard_fonts/'),
      cMapUrl: assetPath('cmaps/'), cMapPacked: true,
      wasmUrl: assetPath('wasm/') });
    const pdf = await task.promise;
    if (pdf.numPages > 50) throw new Error('PDFs may have at most 50 pages. Export a smaller file.');
    const metadata = await pdf.getMetadata();
    if (metadata.info.EncryptFilterName) throw new Error('Encrypted PDFs are unsupported. Export an unencrypted PDF.');
    if (pageNumber !== undefined) {
      if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.numPages) throw new Error('Page not found.');
      const page = await pdf.getPage(pageNumber), base = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 1400 / base.width, 1800 / base.height);
      const viewport = page.getViewport({ scale });
      const canvas = pdf.canvasFactory.create(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvasContext: canvas.context, viewport, annotationMode: 0 }).promise;
      process.send({ png: canvas.canvas.toBuffer('image/png') });
    } else {
      const pages = [];
      let total = 0;
      for (let number = 1; number <= pdf.numPages; number++) {
        try {
          const page = await pdf.getPage(number), content = await page.getTextContent();
          const text = content.items.filter(item => typeof item.str === 'string').map(item => item.str + (item.hasEOL ? '\n' : ' ')).join('').trim();
          total += text.length;
          if (text.length > 100_000 || total > 1_000_000) throw new Error('TEXT_LIMIT');
          pages.push({ number, text, quality: text ? 'text' : 'no-text' });
          page.cleanup();
        } catch (error) {
          if (error.message === 'TEXT_LIMIT') throw new Error('PDF text exceeds processing limits. Export a smaller file.');
          pages.push({ number, text: '', quality: 'failed' });
        }
      }
      process.send({ pages });
    }
  } catch (error) {
    process.send({ error: error.name === 'PasswordException' ? 'Encrypted PDFs are unsupported. Export an unencrypted PDF.' : error.message?.startsWith('PDF') || error.message?.startsWith('Encrypted') ? error.message : 'This PDF could not be read. Export a new PDF and retry.' });
  } finally {
    await task?.destroy();
    process.disconnect();
  }
});
