// Pull down to refresh, the same on every page (owner, 2026-12-12). Anything that loads from the server adds itself here.
type Job = () => unknown;
const jobs = new Set<Job>();
export function onPull(job: Job) { jobs.add(job); return () => { jobs.delete(job); }; }

/** Runs every load once and ends when all are done, or after the limit. One failed load never stops the others. */
export async function refreshAll(limit = 12_000): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const all = Promise.allSettled([...jobs].map(async job => job()));
  await Promise.race([all, new Promise(done => { timer = setTimeout(done, limit); })]);
  clearTimeout(timer);
}

/** Pages where something is being written or chosen: a pull there would only get in the way. */
export const canPull = (path: string) => !/(editor|setup|import|callback|migration|sign-in|onboarding|customize|\/join-|-post$|course-note|journal-entry|hisaab-report$|wellness-log|cv-(builder|improve|style|attach)|lms\/(create|quiz|submit|join|slides)|activities\/(live|ready|type|permission|recovery|manual|result|story))/.test(path);
