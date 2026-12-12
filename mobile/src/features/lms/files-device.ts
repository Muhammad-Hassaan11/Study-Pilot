// The phone side of "Submit your work": file picker, camera, photos, and one PDF from photos (spec 031).
// Every error here is a sentence for the student. A cancelled picker gives an empty list.
import * as Documents from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Images from 'expo-image-picker';
import { Platform } from 'react-native';
import { A4, photosHtml, pickerTypes } from './submit';
import type { FileKind, Picked } from './types';

const web = Platform.OS === 'web';
const SIDE = 1600; // enough to read handwriting on an A4 page, and small enough for 10 MB
export type Shot = { uri: string; size: number; ext: 'jpg' | 'png' };

const sizeOf = (uri: string): number => { try { return (!web && new File(uri).size) || 0; } catch { return 0; } };
/** false when the phone has cleared a file that was chosen before. A browser keeps it while the page is open. */
export const stillThere = (uri: string): boolean => { if (web) return true; try { return new File(uri).exists; } catch { return false; } };
/** Deletes a temporary copy. A file outside the app's cache is never touched. */
export function discard(uri: string): void {
  try {
    if (web) { if (uri.startsWith('blob:')) URL.revokeObjectURL(uri); return; }
    if (!uri.startsWith(Paths.cache.uri)) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch { /* the phone clears its cache by itself */ }
}

export async function pickFiles(kinds: readonly FileKind[]): Promise<Picked[]> {
  try {
    const result = await Documents.getDocumentAsync({ type: pickerTypes(kinds), multiple: true, copyToCacheDirectory: true, base64: false });
    return result.canceled ? [] : result.assets.map((a) => ({ uri: a.uri, name: a.name, size: a.size ?? sizeOf(a.uri) }));
  } catch { throw new Error('The file could not be added. Your phone may be full. Free some space, or choose another file.'); }
}

/** Photos straight from the camera are too large to send, so each becomes a smaller JPEG copy. */
async function shrink(asset: Images.ImagePickerAsset): Promise<Shot> {
  if (web) return { uri: asset.uri, size: asset.fileSize ?? asset.file?.size ?? 0, ext: asset.mimeType === 'image/png' ? 'png' : 'jpg' };
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > SIDE) context.resize(asset.width >= asset.height ? { width: SIDE } : { height: SIDE });
  const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return { uri: saved.uri, size: sizeOf(saved.uri), ext: 'jpg' };
}
export async function pickPhotos(camera: boolean, limit: number): Promise<Shot[]> {
  if (camera && !web && !(await Images.requestCameraPermissionsAsync()).granted) {
    throw new Error('Kaivo may not use the camera. Allow it in your phone\'s Settings, or choose a photo or a file instead.');
  }
  let result: Images.ImagePickerResult;
  try {
    result = await (camera ? Images.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : Images.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: true, selectionLimit: limit, orderedSelection: true }));
  } catch { throw new Error(camera ? 'The camera could not be opened. Choose a photo or a file instead.' : 'Your photos could not be opened. Choose a file instead.'); }
  if (result.canceled) return [];
  const shots: Shot[] = [];
  try {
    for (const asset of result.assets) shots.push(await shrink(asset));
    return shots;
  } catch {
    for (const shot of shots) discard(shot.uri);
    throw new Error('The photo could not be added. Your phone may be full. Free some space and try again.');
  } finally { if (!web) for (const asset of result.assets) discard(asset.uri); }
}

/** Only where `source.can.files` is true. */
export async function photosToPdf(uris: readonly string[], name: string): Promise<Picked> {
  let made = '';
  try {
    const images: string[] = [];
    for (const uri of uris) images.push(await new File(uri).base64());
    const Print = await import('expo-print');
    made = (await Print.printToFileAsync({ html: photosHtml(images), ...A4 })).uri;
    const size = sizeOf(made);
    if (!size) throw new Error('empty');
    return { uri: made, name, size };
  } catch {
    if (made) discard(made);
    throw new Error('The PDF could not be made. Your phone may be full. Free some space and try again. Your photos are still here.');
  }
}
