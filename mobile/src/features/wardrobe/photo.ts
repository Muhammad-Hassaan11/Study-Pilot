// Wardrobe photo pipeline (spec mobile/025, background.md): pick or capture → on-device cut-out → square card + thumbnail.
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { removeBackground } from '../../../modules/cutout';

export const CARD = '#F4F4F6';
const web = Platform.OS === 'web';
export type Shot = { original: string; processed: string; cutout: boolean; reason: string };

async function render(uri: string, resize: { width?: number; height?: number } | null, crop?: { originX: number; originY: number; width: number; height: number }, base64 = false) {
  const ctx = ImageManipulator.manipulate(uri);
  if (crop) ctx.crop(crop);
  if (resize) ctx.resize(resize);
  const img = await ctx.renderAsync();
  return img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64 });
}

// Square centre crop at 1024 — the fallback when the cut-out is not trustworthy.
async function squareCrop(uri: string, w: number, h: number) {
  const side = Math.min(w, h);
  const out = await render(uri, { width: 1024 }, { originX: Math.round((w - side) / 2), originY: Math.round((h - side) / 2), width: side, height: side });
  return out.uri;
}

export async function capture(camera: boolean, autoCutout: boolean): Promise<Shot | null> {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access in Settings, or choose a photo from the gallery.');
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled || !result.assets[0]) return null;
  const a = result.assets[0];
  // Normalise orientation and size first (≤ 1600 px), so the segmenter and fallback see the same image.
  const big = Math.max(a.width, a.height) > 1600;
  const base = await render(a.uri, big ? (a.width >= a.height ? { width: 1600 } : { height: 1600 }) : null);
  if (autoCutout) {
    const cut = await removeBackground(base.uri, CARD, 1024);
    if (cut.ok) return { original: base.uri, processed: cut.uri, cutout: true, reason: '' };
    return { original: base.uri, processed: await squareCrop(base.uri, base.width, base.height), cutout: false, reason: cut.reason === 'unavailable' ? 'unavailable' : 'failed' };
  }
  return { original: base.uri, processed: await squareCrop(base.uri, base.width, base.height), cutout: false, reason: 'off' };
}

export async function originalShot(shot: Shot): Promise<Shot> {
  const probe = await render(shot.original, null);
  return { ...shot, processed: await squareCrop(shot.original, probe.width, probe.height), cutout: false, reason: 'original' };
}

// Small JPEG (≤ ~600 KB base64) for AI tagging; only the processed card is sent.
export async function forAi(uri: string) {
  const out = await render(uri, { width: 640 }, undefined, true);
  return out.base64 ?? '';
}

// Photos live in the app's document folder per account; on the web they are kept as data URLs.
function folder(owner: string) {
  const dir = new Directory(Paths.document, 'wardrobe', owner);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}
async function keep(uri: string, owner: string, name: string, width: number) {
  const out = await render(uri, { width }, undefined, web);
  if (web) return 'data:image/jpeg;base64,' + out.base64;
  const file = new File(folder(owner), name);
  if (file.exists) file.delete();
  new File(out.uri).copy(file);
  return file.uri;
}
export async function store(shot: Shot, owner: string, id: string) {
  const [photo, thumb, original] = await Promise.all([keep(shot.processed, owner, `${id}.jpg`, 1024), keep(shot.processed, owner, `${id}-t.jpg`, 320), keep(shot.original, owner, `${id}-o.jpg`, 1600)]);
  return { photo, thumb, original };
}
// Back photo (requirements R-X5): same cut-out pipeline, stored next to the front as <id>-b.jpg.
export async function storeBack(shot: Shot, owner: string, id: string) {
  return keep(shot.processed, owner, `${id}-b.jpg`, 1024);
}
export function discard(owner: string, id: string) {
  if (web) return;
  for (const n of [`${id}.jpg`, `${id}-t.jpg`, `${id}-o.jpg`, `${id}-b.jpg`]) { try { const f = new File(folder(owner), n); if (f.exists) f.delete(); } catch {} }
}
export function discardAll(owner: string) { if (!web) try { const d = folder(owner); if (d.exists) d.delete(); } catch {} }
