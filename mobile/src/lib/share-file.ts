// Files handed to the phone's share sheet. On Android shareAsync resolves when the sheet closes, which can be before the
// receiving app has read the file, so a shared file is kept for a while instead of being deleted at once. Everything lives
// in one cache folder (these can be private: CVs, room files) and is removed by age at the next share and fully on sign-out.
import type { File } from 'expo-file-system';
import type * as SharingTypes from 'expo-sharing';

export const SHARED_DIR = 'shared';
export const SHARED_MAX_AGE_MS = 60 * 60 * 1000;

/** Names to delete: everything when `all`, otherwise files older than the age limit or of unknown age. */
export function staleShared(entries: { name: string; modified?: number | null }[], now: number, all = false, maxAge = SHARED_MAX_AGE_MS): string[] {
  return entries.filter(e => all || typeof e.modified !== 'number' || !Number.isFinite(e.modified) || now - e.modified > maxAge).map(e => e.name);
}

/** When a share folder was made, from its own name ("<ms>-<random>"). The phone may not report a folder's time. */
export function sharedAt(folder: string): number | undefined {
  const ms = /^(\d{12,14})-/.exec(folder)?.[1];
  return ms ? Number(ms) : undefined;
}

/** A file name that cannot leave its folder: illegal characters become spaces; empty, "." and ".." get a default. */
export function safeShareName(name: string): string {
  const clean = name.replace(/[\\/:*?"<>|]+/g, ' ').trim();
  return clean === '' || /^\.+$/.test(clean) ? 'shared-file' : clean;
}

/** Removes old shares (all when `all`). Each share is its own folder. Never throws; one unreadable entry is skipped. */
export async function pruneShared(all = false): Promise<void> {
  try {
    const { Directory, Paths } = await import('expo-file-system');
    const root = new Directory(Paths.cache, SHARED_DIR);
    if (!root.exists) return;
    const entries = root.list().map(e => {
      return { entry: e, name: e.name, modified: sharedAt(e.name) };
    });
    const old = new Set(staleShared(entries, Date.now(), all));
    for (const { entry, name } of entries) if (old.has(name)) { try { entry.delete(); } catch { /* removed on the next pass */ } }
  } catch { /* nothing to clean, or the folder is unreadable */ }
}
/** A fresh folder for one share, holding a file with the normal name, so another share never touches it. Old shares are cleaned first. */
export async function sharedTarget(name: string): Promise<File> {
  await pruneShared();
  const { Directory, File: F, Paths } = await import('expo-file-system');
  const dir = new Directory(Paths.cache, SHARED_DIR, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  dir.create({ intermediates: true, idempotent: true });
  return new F(dir, safeShareName(name));
}
/** Shares the file and leaves it for the receiving app. If sharing fails its folder is deleted at once. */
export async function shareKept(file: File, options: SharingTypes.SharingOptions): Promise<void> {
  try {
    const Sharing = await import('expo-sharing');
    await Sharing.shareAsync(file.uri, options);
  } catch (error) {
    discardShared(file);
    throw error;
  }
}
/** Deletes a shared file and the folder made for it. Never throws. */
export function discardShared(file: File): void {
  try { if (file.exists) file.delete(); } catch { /* cleaned later */ }
  try { file.parentDirectory.delete(); } catch { /* already gone */ }
}
