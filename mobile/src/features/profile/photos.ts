import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase';
import { isNetworkError, serverError, UNREACHABLE } from '@/lib/network-error';
import { pickImage, putFile, discard } from '../clubs/media';

// Photo URLs by user id. A user's photo is only returned to people who share a club or room
// with them (checked on the server), so null also means "not visible to you".
type Entry = { url: string | null; until: number };
const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
let queued = new Set<string>(), timer: ReturnType<typeof setTimeout> | null = null, version = 0;
const notify = () => { version++; for (const l of listeners) l(); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => version;

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Sign in with Google to use profile photos.');
  const { data, error } = await supabase.functions.invoke('mobile-profile-photo', { body });
  if (error) {
    let message = isNetworkError(error) ? UNREACHABLE : 'Your photo could not be changed. Try again later.';
    try { const detail = await (error as { context?: Response }).context?.json(); if (typeof detail?.error === 'string') message = detail.error; } catch { /* keep the generic message */ }
    throw new Error(message);
  }
  return data as T;
}

// Ids asked for in the same moment are fetched together in one request.
function request(id: string) {
  queued.add(id);
  timer ??= setTimeout(() => {
    const ids = [...queued]; queued = new Set(); timer = null;
    void call<{ photos: Record<string, string | null>; expiresAt: number }>({ action: 'urls', users: ids }).then(result => {
      for (const id of ids) cache.set(id, { url: result.photos[id] ?? null, until: result.expiresAt - 60000 });
      notify();
    }).catch(() => { for (const id of ids) cache.set(id, { url: null, until: Date.now() + 60000 }); notify(); });
  }, 50);
}

export function useUserPhoto(userId: string | undefined | null) {
  useSyncExternalStore(subscribe, snapshot);
  const entry = userId ? cache.get(userId) : undefined;
  // Fetch when there is no entry yet or it has expired (re-checked whenever the entry changes).
  useEffect(() => {
    if (!userId) return;
    const current = cache.get(userId);
    if ((!current || current.until < Date.now()) && !queued.has(userId)) request(userId);
  }, [userId, entry]);
  return entry?.url ?? null;
}

// Asks the server now for the user's own photo link (custom or Google), skipping the cache.
export async function ownPhotoUrl(userId: string) {
  const result = await call<{ photos: Record<string, string | null> }>({ action: 'urls', users: [userId] });
  return result.photos[userId] ?? null;
}

export function forgetPhoto(userId: string) { cache.delete(userId); notify(); }
export function forgetAllPhotos() { cache.clear(); notify(); }

export type MyPhoto = { photoPath: string | null; useGoogle: boolean; googleUrl: string | null };
export async function myPhoto(): Promise<MyPhoto> {
  if (!supabase) throw new Error('Sign in with Google to use profile photos.');
  const { data, error, status } = await supabase.rpc('mobile_profile_api', { action: 'me', args: {} });
  if (error) throw serverError(error, status);
  return data as MyPhoto;
}
async function profileAction<T>(action: string, args: Record<string, unknown> = {}) {
  if (!supabase) throw new Error('Sign in with Google to use profile photos.');
  const { data, error, status } = await supabase.rpc('mobile_profile_api', { action, args });
  if (error) throw serverError(error, status);
  return data as T;
}

// Pick (square crop), upload, save as the profile photo, then remove the replaced file.
export async function changeProfilePhoto(userId: string, camera: boolean) {
  const picked = await pickImage('square', camera);
  if (!picked) return false;
  try {
    const { path, url } = await call<{ path: string; url: string }>({ action: 'upload-url', size: picked.size });
    await putFile(url, picked);
    const result = await profileAction<{ replaced: string | null }>('set-photo', { path });
    if (result.replaced) void call({ action: 'purge', path: result.replaced }).catch(() => {});
    forgetPhoto(userId);
    return true;
  } finally { discard(picked); }
}
export async function removeProfilePhoto(userId: string) {
  const result = await profileAction<{ replaced: string | null }>('remove-photo');
  if (result.replaced) void call({ action: 'purge', path: result.replaced }).catch(() => {});
  forgetPhoto(userId);
}
export async function setGooglePhoto(userId: string, on: boolean) {
  await profileAction('use-google', { on });
  forgetPhoto(userId);
}
