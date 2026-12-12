import * as Picker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { File } from 'expo-file-system';
import { uploadAsync, FileSystemUploadType } from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { isNetworkError, UNREACHABLE } from '@/lib/network-error';
import { FILE_MAX, PHOTO_MAX, VIDEO_MAX, VIDEO_SECONDS } from './model';

export type LocalMedia = { uri: string; ext: string; mime: string; size: number; width?: number; height?: number; durationS?: number; name?: string };
type Kind = 'photo' | 'thumb' | 'video' | 'file' | 'avatar' | 'cover';

const web = Platform.OS === 'web';
// On the web, picked files are blob: URLs; on phones they are files in the app cache.
async function sizeOf(uri: string) {
  if (web) { try { return (await (await fetch(uri)).blob()).size; } catch { return 0; } }
  try { return new File(uri).size ?? 0; } catch { return 0; }
}

export async function compress(uri: string, width: number, height: number, max: number): Promise<LocalMedia> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > max) context.resize(width >= height ? { width: max } : { height: max });
  const rendered = await context.renderAsync();
  const out = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: out.uri, ext: 'jpg', mime: 'image/jpeg', size: await sizeOf(out.uri), width: out.width, height: out.height };
}

export async function pickPhoto(camera: boolean): Promise<LocalMedia | null> {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access in Settings, or choose a photo.');
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled) return null;
  const asset = result.assets[0], photo = await compress(asset.uri, asset.width, asset.height, 1600);
  if (photo.size > PHOTO_MAX) throw new Error('This photo is too large. Choose a smaller one.');
  return photo;
}

// A cropped image for a club photo (square) or cover (wide), kept small for quick loading.
export async function pickImage(shape: 'square' | 'wide', camera = false): Promise<LocalMedia | null> {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access in Settings, or choose a photo.');
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 1, allowsEditing: true, aspect: shape === 'square' ? [1, 1] : [16, 9] });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return compress(asset.uri, asset.width, asset.height, shape === 'square' ? 512 : 1600);
}

export async function pickVideo(): Promise<LocalMedia | null> {
  const result = await Picker.launchImageLibraryAsync({ mediaTypes: ['videos'], videoMaxDuration: VIDEO_SECONDS, quality: 1 });
  if (result.canceled) return null;
  const asset = result.assets[0], durationS = (asset.duration ?? 0) / 1000, size = asset.fileSize ?? await sizeOf(asset.uri);
  const name = (asset.fileName ?? asset.uri).toLowerCase();
  if (asset.mimeType ? asset.mimeType !== 'video/mp4' : !name.endsWith('.mp4')) throw new Error('Choose an MP4 video recorded on your phone.');
  if (durationS > VIDEO_SECONDS + 1) throw new Error('Choose a video of 60 seconds or less.');
  if (size > VIDEO_MAX) throw new Error('Choose a video under 50 MB.');
  return { uri: asset.uri, ext: 'mp4', mime: 'video/mp4', size, width: asset.width, height: asset.height, durationS };
}

// A small JPEG still for the showcase card; videos never autoplay in lists.
// Browsers cannot make one, so web posts show a plain video tile instead.
export async function videoThumbnail(video: LocalMedia): Promise<LocalMedia | null> {
  if (web) return null;
  const still = await getThumbnailAsync(video.uri, { time: 1000, quality: 0.8 });
  return compress(still.uri, still.width, still.height, 640);
}

const fileTypes: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
export async function pickFile(): Promise<LocalMedia | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: [...new Set(Object.values(fileTypes))], copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0], ext = (asset.name.split('.').pop() ?? '').toLowerCase().replace('jpeg', 'jpg');
  if (!fileTypes[ext]) throw new Error('Choose a PDF, Word, PowerPoint, Excel, PNG or JPEG file.');
  const size = asset.size ?? await sizeOf(asset.uri);
  if (size > FILE_MAX) throw new Error('Choose a file under 10 MB.');
  return { uri: asset.uri, ext, mime: fileTypes[ext], size, name: asset.name };
}

// Only the app's own cache copies are removed, never a file in the user's gallery.
export function discard(media: LocalMedia | null) {
  try { if (media && !web && /\/cache\//i.test(media.uri)) { const file = new File(media.uri); if (file.exists) file.delete(); } } catch { /* the OS clears its cache too */ }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Sign in with Google to use clubs.');
  const { data, error } = await supabase.functions.invoke('mobile-club-media', { body });
  if (error) {
    let message = isNetworkError(error) ? UNREACHABLE : 'This photo, video or file could not be handled. Try again later.';
    try { const detail = await (error as { context?: Response }).context?.json(); if (typeof detail?.error === 'string') message = detail.error; } catch { /* keep the generic message */ }
    throw new Error(message);
  }
  return data as T;
}

// Uploads straight from the file on the phone to a one-time signed URL; nothing is held in memory.
export async function upload(club: string, kind: Kind, media: LocalMedia) {
  const { path, url } = await call<{ path: string; url: string }>({ action: 'upload-url', club, kind, ext: media.ext, size: media.size });
  await putFile(url, media);
  return path;
}
// Sends a picked file to a one-time signed upload URL.
export async function putFile(url: string, media: LocalMedia) {
  const headers = { 'Content-Type': media.mime, 'x-upsert': 'false' };
  let status: number;
  try {
    status = web
      ? (await fetch(url, { method: 'PUT', headers, body: await (await fetch(media.uri)).blob() })).status
      : (await uploadAsync(url, media.uri, { httpMethod: 'PUT', uploadType: FileSystemUploadType.BINARY_CONTENT, headers })).status;
  } catch (e) {
    // The native uploader wraps the phone's own connection error in a longer message.
    if (isNetworkError(e) || /resolve host|failed to connect|connection (abort|reset)|timed? ?out|network connection/i.test(String(e))) throw new Error(UNREACHABLE);
    throw e;
  }
  if (status < 200 || status >= 300) throw new Error('Upload did not finish. Try again.');
}

export const verifyFile = (club: string, path: string, filename: string) => call<{ ok: boolean }>({ action: 'verify-file', club, path, filename });
export const purge = (club: string, paths: string[]) => paths.length ? call<{ removed: string[] }>({ action: 'purge', club, paths }).catch(() => ({ removed: [] })) : Promise.resolve({ removed: [] });
export const purgeClub = (club: string) => call<{ ok: boolean }>({ action: 'purge-club', club });

// Signed read URLs last an hour; keep them until shortly before they expire.
const urls = new Map<string, { url: string; until: number }>();
export async function mediaUrls(club: string, paths: (string | null | undefined)[]) {
  const now = Date.now(), wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const missing = wanted.filter(p => (urls.get(p)?.until ?? 0) < now);
  for (let i = 0; i < missing.length; i += 60) {
    const result = await call<{ urls: Record<string, string>; expiresAt: number }>({ action: 'read-urls', club, paths: missing.slice(i, i + 60) });
    for (const [path, url] of Object.entries(result.urls)) urls.set(path, { url, until: result.expiresAt - 60000 });
  }
  return Object.fromEntries(wanted.flatMap(p => { const hit = urls.get(p); return hit ? [[p, hit.url]] : []; })) as Record<string, string>;
}
export function forgetMediaUrls() { urls.clear(); }
