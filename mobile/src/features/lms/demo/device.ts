// The phone side of the demo: AsyncStorage, the demo folder, expo-print (spec 031).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { classOnline, linkFor } from './class-link.ts';
import { createQueue, forgetDemo, openDemo, startDemo, switchDemo, type DemoDeps, type DemoSource, type Temporary } from './source.ts';
import type { LmsView } from '../types.ts';

const web = Platform.OS === 'web';
const ROOT = 'lms-demo';
const folderOf = (name: string) => new Directory(Paths.document, ROOT, name);
const within = (uri: string, folder: string) => uri.startsWith(`${folderOf(folder).uri.replace(/\/+$/, '')}/`);
const temporary = (which: Temporary) => new Directory(Paths.cache, ROOT, which);
async function copyTo(from: File, dir: Directory, name: string): Promise<string> {
  const target = new File(dir, name);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  drop(target);
  try { await from.copy(target); } catch (e) { drop(target); throw e; }
  return target.uri;
}
const drop = (file: File | Directory) => { if (file.exists) file.delete(); };

const deps: DemoDeps = {
  storage: { get: (k) => AsyncStorage.getItem(k), set: (k, v) => AsyncStorage.setItem(k, v), remove: (k) => AsyncStorage.removeItem(k) },
  // The browser has no app folder and no silent PDF printing: attachments keep the picker's address there.
  files: {
    canPrint: () => !web && !!requireOptionalNativeModule('ExpoPrint'),
    owns: (uri, folder) => !web && within(uri, folder),
    async copy(uri, folder, name) {
      if (web) return uri;
      return copyTo(new File(uri), folderOf(folder), name);
    },
    async print(html, size, which, name) {
      if (web || !requireOptionalNativeModule('ExpoPrint')) throw new Error('Update the app to make PDF files.');
      const Print = await import('expo-print');
      const printed = new File((await Print.printToFileAsync({ html, ...size })).uri);
      try { return await copyTo(printed, temporary(which), name); } finally { drop(printed); }
    },
    async lend(folder, saved, name) {
      const file = web ? null : new File(folderOf(folder), saved);
      return file?.exists ? copyTo(file, temporary('share'), name) : null;
    },
    async clearTemporary(which) { if (!web) drop(temporary(which)); },
    async remove(uri) { if (!web) drop(new File(uri)); },
    async removeNamed(folder, name) { if (!web) drop(new File(folderOf(folder), name)); },
    async clear(folder) { if (!web) drop(folderOf(folder)); },
  },
  now: () => Date.now(),
  id: () => randomUUID(),
  link: linkFor, online: classOnline,
  queue: createQueue(), // one queue for the whole app, so two accounts never write the shared document at once
};

const open = new Set<DemoSource>();
const track = <T extends DemoSource | null>(source: T): T => { if (source) open.add(source); return source; };
/** Opens this account's demo. `side` is the one its role decides, or null when the role decides nothing. The work of the
 *  other side is hidden, not deleted (owner, 2026-12-12). */
export async function openOnPhone(owner: string, zone: string, side: LmsView | null = null): Promise<DemoSource | null> {
  const source = track(await openDemo(deps, owner, zone));
  if (!source || !side || source.views[0] === side) return source;
  closeOnPhone(source);
  return switchDemo(deps, owner, zone, side).then(track);
}
export const startOnPhone = (owner: string, zone: string, view: LmsView) => startDemo(deps, owner, zone, view).then(track);
export function closeOnPhone(source: DemoSource) { source.close(); open.delete(source); }

/** Sign-out: removes this account's demo data and folder. Published work stays for the other accounts on this phone.
 *  Never throws, and gives up waiting after 3 seconds, so it cannot hold up sign-out. */
export async function forgetLmsDemo(owner: string): Promise<void> {
  for (const source of [...open]) if (source.owner === owner) closeOnPhone(source);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([forgetDemo(deps, owner, false).catch(() => {}), new Promise<void>((done) => { timer = setTimeout(done, 3000); })]);
  clearTimeout(timer);
}
