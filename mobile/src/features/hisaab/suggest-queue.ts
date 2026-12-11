import { emptyCorrections, parseCorrections, recordCorrection, serialiseCorrections, suggestKey, type Corrections } from './suggest.ts';

export type CorrectionIo = { read: (owner: string, key: string) => Promise<string | null>; write: (owner: string, key: string, value: string) => Promise<void> };

// Pure store logic over an injected storage: owner-keyed, failures give an empty store,
// and writes are queued per owner so quick taps never overwrite each other.
export function createCorrectionStore(io: CorrectionIo) {
  const queues = new Map<string, Promise<unknown>>();
  async function load(owner: string): Promise<Corrections> {
    if (!owner) return emptyCorrections('');
    try { return parseCorrections(await io.read(owner, suggestKey(owner)), owner); } catch { return emptyCorrections(owner); }
  }
  function save(owner: string, title: string, category: string): Promise<Corrections | null> {
    if (!owner) return Promise.resolve(null);
    const run = async () => {
      const next = recordCorrection(await load(owner), title, category);
      await io.write(owner, suggestKey(owner), serialiseCorrections(next));
      return next;
    };
    const job = (queues.get(owner) ?? Promise.resolve()).then(run).catch(() => null);
    queues.set(owner, job);
    return job;
  }
  return { load, save };
}
