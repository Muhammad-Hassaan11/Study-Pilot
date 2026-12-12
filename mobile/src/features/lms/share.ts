// The phone's share sheet for LMS files. Each function throws when the sheet cannot be shown.
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { sharePdf } from './share-pdf';
import type { LmsSource, Picked } from './types';

async function ready() {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
}
export async function shareFile(file: Picked): Promise<void> {
  await ready();
  await Sharing.shareAsync(file.uri, { dialogTitle: file.name });
}
/** Shares the slides as a PDF: the downloaded file when there is one, otherwise a new one. */
export async function shareSlides(source: LmsSource, itemId: string, title: string): Promise<void> {
  await ready();
  await sharePdf(() => source.pdf(itemId), (uri) => Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' }),
    (uri) => { const file = new File(uri); if (file.exists) file.delete(); });
}
