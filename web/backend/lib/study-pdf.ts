import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { StoreError } from './store-error';
import type { StudyPage } from './study-types';

const active = { extract: 0, preview: 0 };
export function processPdf(bytes: Uint8Array, page?: number): Promise<{ pages?: StudyPage[]; png?: Uint8Array }> {
  const kind = page === undefined ? 'extract' : 'preview';
  if (active[kind] >= (kind === 'extract' ? 1 : 2)) return Promise.reject(new StoreError('PDF processing is busy. Please retry shortly.', 503));
  active[kind]++;
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.execPath, ['--max-old-space-size=192', resolve(process.cwd(), 'scripts/study-pdf-worker.mjs')], {
      serialization: 'advanced',
      stdio: ['ignore','ignore','ignore','ipc'],
      env: { NODE_ENV: process.env.NODE_ENV, SystemRoot: process.env.SystemRoot, PATH: process.env.PATH },
    });
    let settled = false;
    const finish = (error?: Error, value?: { pages?: StudyPage[]; png?: Uint8Array }) => {
      if (settled) return; settled = true; clearTimeout(timer); active[kind]--; child.kill();
      if (error) reject(error); else resolveResult(value!);
    };
    const timer = setTimeout(() => finish(new StoreError('PDF processing timed out. Try a smaller export.', 422)), 45_000);
    child.once('message', (result: { error?: string; pages?: StudyPage[]; png?: Uint8Array }) => {
      if (result.error) finish(new StoreError(result.error, 422)); else finish(undefined,result);
    });
    child.once('error', () => finish(new StoreError('PDF processing is unavailable. Please retry.', 503)));
    child.once('exit', () => finish(new StoreError('PDF processing stopped. Try a smaller export.', 422)));
    child.send({ bytes: Buffer.from(bytes), page }, error => { if (error) finish(new StoreError('PDF processing could not start.',503)); });
  });
}
