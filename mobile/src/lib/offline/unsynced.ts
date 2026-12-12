// What signing out would lose: changes saved on this phone that are not in the account yet. Pure, so it is tested.
/** phoneOnly: this kind of work is never sent to the account, so syncing cannot save it. */
export type Unsynced = { name: string; count: number | null; phoneOnly?: true };
type Reader = () => Promise<string | null>;
const planner: Record<string, string> = { academics: 'Courses', planner: 'Timetable and deadlines', grading: 'Grades', profile: 'Profile', study: 'Focus' };

/** One line per kind of work. count is null when the saved copy could not be read: it may still hold work, so it is never counted as zero. */
export async function countUnsynced(sources: { planner: () => Promise<{ domain: string }[]>; notes: Reader; journal: Reader; careers: Reader }): Promise<Unsynced[]> {
  const found: Unsynced[] = [];
  try {
    const counts = new Map<string, number>();
    for (const { domain } of await sources.planner()) counts.set(domain, (counts.get(domain) ?? 0) + 1);
    for (const [domain, count] of counts) found.push({ name: planner[domain] ?? domain, count });
  } catch { found.push({ name: 'Planner', count: null }); }
  for (const [name, read] of [['Study notes', sources.notes], ['Journal', sources.journal], ['Career applications', sources.careers]] as const) {
    try {
      const raw = await read();
      if (!raw) continue;
      const saved = JSON.parse(raw) as { pending?: unknown; conflicts?: unknown };
      if (!Array.isArray(saved.pending)) throw new Error('Unreadable');
      const count = saved.pending.length + (Array.isArray(saved.conflicts) ? saved.conflicts.length : 0);
      if (count) found.push({ name, count });
    } catch { found.push({ name, count: null }); }
  }
  return found;
}

const size = (value: unknown) => Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value).length : 0;
const fields = (...names: string[]) => (doc: Record<string, unknown>) => names.reduce((sum, name) => sum + size(doc[name]), 0);
type PhoneStores = { hisaab: Reader; cvs: Reader; oldCv: Reader; wardrobe: Reader; wellness: Reader; activities: Reader; roomDraft: Reader };
/** Work that lives only on this phone. Documents that hold nothing the student made are left out. */
export async function findPhoneOnly(stores: PhoneStores): Promise<Unsynced[]> {
  const found: Unsynced[] = [];
  const kinds: [string, Reader, (doc: Record<string, unknown>) => number][] = [
    ['Hisaab', stores.hisaab, fields('setup', 'expenses', 'reports', 'incomes', 'goals', 'goalMoves', 'people', 'ledger')],
    ['CVs', stores.cvs, size],
    ['Wardrobe', stores.wardrobe, fields('items', 'outfits', 'wears', 'savings')],
    ['Wellness', stores.wellness, fields('sessions', 'moods')],
    ['Activities', stores.activities, doc => { const book = doc.book as Record<string, unknown>; return size(book.saved) + (book.draft ? 1 : 0); }],
    ['Room draft', stores.roomDraft, size],
  ];
  for (const [name, read, count] of kinds) {
    try {
      const raw = await read();
      if (!raw) { if (name === 'CVs' && (await stores.oldCv())?.trim()) found.push({ name, count: 1, phoneOnly: true }); continue; }
      const doc = JSON.parse(raw) as Record<string, unknown> | null;
      if (!doc || typeof doc !== 'object') throw new Error('Unreadable');
      const held = count(doc);
      if (held) found.push({ name, count: held, phoneOnly: true });
    } catch { found.push({ name, count: null, phoneOnly: true }); }
  }
  return found;
}
export function describeUnsynced(work: Unsynced[]) {
  const waiting = work.filter(w => !w.phoneOnly), phone = work.filter(w => w.phoneOnly);
  return [
    waiting.length ? `Not in your account yet: ${waiting.map(w => `${w.name} (${w.count ?? 'could not be checked'})`).join(', ')}.` : '',
    phone.length ? `Only on this phone: ${phone.map(w => w.name).join(', ')}. Signing out deletes this for good.` : '',
  ].filter(Boolean).join('\n');
}

/** "Sync now": every store gets one attempt at once, also a change that is waiting for its next planned try. */
export async function syncNow(owner: string, requestSync: (owner: string, retryNow: boolean) => Promise<void>, stores: ((() => Promise<void>) | undefined)[]) {
  await Promise.all([requestSync(owner, true), ...stores.map(run => run?.())]);
}
