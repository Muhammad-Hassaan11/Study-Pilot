import { readPrivate, writePrivate } from '../writing/private-storage';
import { emptyBook, type Book } from './model';
const key = (owner: string) => 'studypilot.activities.v1.' + owner;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<(owner: string, book: Book) => void>();
export function subscribe(fn: (owner: string, b: Book) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export async function read(owner: string): Promise<Book> {
  const raw = await readPrivate(owner, key(owner));
  if (!raw) return emptyBook();
  const result = JSON.parse(raw);
  if (result.owner !== owner || !Array.isArray(result.book?.saved))
    throw Error('Unable to open your activities.');
  return result.book;
}
export function update(owner: string, change: (book: Book) => Book) {
  const commit = async () => {
    if (!owner) throw Error('Sign in to record activities.');
    const old = await read(owner),
      book = change(old);
    if (book !== old) {
      await writePrivate(owner, key(owner), JSON.stringify({ owner, book }));
      listeners.forEach((f) => f(owner, book));
    }
    return book;
  };
  const op = queue.then(() =>
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(key(owner), commit)
      : commit(),
  );
  queue = op.catch(() => {});
  return op;
}
