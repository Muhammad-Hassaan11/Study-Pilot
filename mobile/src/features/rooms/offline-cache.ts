// Last successful room reads, so rooms open offline. The app persists it encrypted per account
// (see offline-cache-store.ts); this module holds only the rules and is storage-agnostic.
type Entry = { value: unknown; at: number };
export type CacheIO = { read: () => Promise<string | null>; write: (value: string) => Promise<void> };

const roomReads: Record<string, true> = { messages: true, reactions: true, resources: true, reminders: true, activity: true };
// Read results worth keeping. Older-history pages (beforeAt) stay online-only.
export function cacheKey(action: string, args: Record<string, unknown> = {}): string | null {
  if (action === 'alerts') return 'alerts';
  if (action === 'list') return 'list';
  if (!roomReads[action] || typeof args.room !== 'string' || args.beforeAt !== undefined) return null;
  return `${action}:${args.room}`;
}

export function createRoomCache(io: CacheIO, options: { delay?: number } = {}) {
  let data: Record<string, Entry> | null = null, loading: Promise<Record<string, Entry>> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null, closed = false, saving = Promise.resolve();
  const load = () => {
    if (data) return Promise.resolve(data);
    loading ??= io.read().then(raw => {
      let parsed: unknown = null;
      try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = null; }
      // A newer write may have landed while reading; keep it.
      data = { ...(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, Entry> : {}), ...(data ?? {}) };
      return data;
    }).catch(() => (data ??= {}));
    return loading;
  };
  const persist = () => {
    if (closed || timer) return;
    timer = setTimeout(() => { timer = null; if (!closed && data) { const snapshot = JSON.stringify(data); saving = saving.then(() => io.write(snapshot)).catch(() => {}); } }, options.delay ?? 800);
  };
  const removeWhere = async (drop: (key: string) => boolean) => {
    const store = await load(); let changed = false;
    for (const key of Object.keys(store)) if (drop(key)) { delete store[key]; changed = true; }
    if (changed) persist();
  };
  return {
    async get<T>(key: string): Promise<T | undefined> { return (await load())[key]?.value as T | undefined; },
    async set(key: string, value: unknown) { if (closed) return; (await load())[key] = { value, at: Date.now() }; persist(); },
    // Lost access to one room: forget everything cached for it.
    dropRoom(room: string) { return removeWhere(key => key.endsWith(':' + room)); },
    // Only rooms the account still belongs to keep cached content.
    keepRooms(rooms: readonly string[]) { const keep = new Set(rooms); return removeWhere(key => key.includes(':') && !keep.has(key.slice(key.indexOf(':') + 1))); },
    async flush() { if (timer) { clearTimeout(timer); timer = null; if (!closed && data) { const snapshot = JSON.stringify(data); saving = saving.then(() => io.write(snapshot)).catch(() => {}); } } await saving; },
    close() { closed = true; if (timer) clearTimeout(timer); timer = null; data = {}; },
  };
}
export type RoomCache = ReturnType<typeof createRoomCache>;
