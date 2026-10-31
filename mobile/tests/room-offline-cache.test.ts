import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheKey, createRoomCache } from '../src/features/rooms/offline-cache.ts';

const memory = (initial: string | null = null) => { const io = { stored: initial, writes: 0, read: async () => io.stored, write: async (v: string) => { io.stored = v; io.writes++; } }; return io; };

test('only current room reads are cached; history pages stay online', () => {
  assert.equal(cacheKey('messages', { room: 'a' }), 'messages:a');
  assert.equal(cacheKey('messages', { room: 'a', beforeAt: 'x' }), null);
  assert.equal(cacheKey('resources', { room: 'a' }), 'resources:a');
  assert.equal(cacheKey('alerts'), 'alerts');assert.equal(cacheKey('list'), 'list');
  assert.equal(cacheKey('send', { room: 'a' }), null);assert.equal(cacheKey('message-states', { room: 'a' }), null);
});

test('cached reads survive a restart and are written in one batch', async () => {
  const io = memory(), cache = createRoomCache(io, { delay: 5 });
  await cache.set('messages:a', [{ id: 1 }]);await cache.set('reminders:a', []);
  await cache.flush();assert.equal(io.writes, 1);
  const again = createRoomCache(io);assert.deepEqual(await again.get('messages:a'), [{ id: 1 }]);
});

test('losing a room forgets its content; unreadable storage starts empty', async () => {
  const io = memory(), cache = createRoomCache(io, { delay: 5 });
  for (const key of ['messages:a', 'reactions:a', 'messages:b', 'alerts', 'list']) await cache.set(key, key);
  await cache.dropRoom('a');
  assert.equal(await cache.get('messages:a'), undefined);assert.equal(await cache.get('messages:b'), 'messages:b');
  await cache.keepRooms([]);
  assert.equal(await cache.get('messages:b'), undefined);assert.equal(await cache.get('alerts'), 'alerts');
  assert.equal(await createRoomCache(memory('not json')).get('alerts'), undefined);
});

test('a closed cache (signed out) never writes again', async () => {
  const io = memory(), cache = createRoomCache(io, { delay: 5 });
  await cache.set('alerts', 1);cache.close();await new Promise(r => setTimeout(r, 20));
  assert.equal(io.writes, 0);await cache.set('alerts', 2);await cache.flush();assert.equal(io.writes, 0);
});
