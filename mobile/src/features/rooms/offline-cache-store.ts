import { readPrivate, writePrivate } from '../writing/private-storage';
import { createRoomCache, type RoomCache } from './offline-cache';

// Encrypted with the account's private key. The name ends with the owner id, so sign-out cleanup
// removes it with the account's other local data.
export const roomCacheName = (owner: string) => `studypilot.rooms.offline.v1.${owner}`;
const caches = new Map<string, RoomCache>();
export function roomCache(owner: string) {
  let cache = caches.get(owner);
  if (!cache) {
    const name = roomCacheName(owner);
    cache = createRoomCache({ read: () => readPrivate(owner, name), write: value => writePrivate(owner, name, value) });
    caches.set(owner, cache);
  }
  return cache;
}
export function forgetRoomCache(owner: string) { caches.get(owner)?.close(); caches.delete(owner); }
