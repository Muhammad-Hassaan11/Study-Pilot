import assert from 'node:assert/strict';
import test from 'node:test';
import { countUnsynced, describeUnsynced, findPhoneOnly, syncNow } from '../src/lib/offline/unsynced.ts';
import { isLoginRefusal, UNREACHABLE } from '../src/lib/network-error.ts';
import { assertLogin, loginAccess, SyncError } from '../src/lib/offline/sync-model.ts';
import { plannerFailing, recordFailing, storeFailing, syncProblem } from '../src/lib/offline/sync-retry.ts';

const store = (pending: number, conflicts = 0) => async () => JSON.stringify({ pending: Array(pending).fill({}), conflicts: Array(conflicts).fill({}) });
const nothing = async () => null;
const none = { planner: async () => [], notes: nothing, journal: nothing, careers: nothing };

test('sign-out counts planner, notes, journal and career changes and names them', async () => {
  assert.deepEqual(await countUnsynced(none), []);
  assert.deepEqual(await countUnsynced({ ...none, notes: store(0), careers: store(0) }), []);
  assert.deepEqual(await countUnsynced({ ...none, careers: store(1) }), [{ name: 'Career applications', count: 1 }]);
  const work = await countUnsynced({ planner: async () => [{ domain: 'academics' }, { domain: 'planner' }, { domain: 'planner' }], notes: store(1), journal: store(1, 1), careers: store(3) });
  assert.equal(describeUnsynced(work), 'Not in your account yet: Courses (1), Timetable and deadlines (2), Study notes (1), Journal (2), Career applications (3).');
});
test('work that cannot be read is reported, not counted as zero, and does not block the question', async () => {
  const work = await countUnsynced({ planner: async () => { throw new Error('closed'); }, notes: async () => { throw new Error('key lost'); }, journal: async () => '{"broken":1}', careers: async () => 'not json' });
  assert.deepEqual(work.map(w => w.count), [null, null, null, null]);
  assert.match(describeUnsynced(work), /Journal \(could not be checked\)/);
});
test('Sync now asks every store for an immediate attempt', async () => {
  const asked: unknown[] = [];
  await syncNow('me', async (owner, now) => { asked.push([owner, now]); }, [async () => { asked.push('notes'); }, undefined]);
  assert.deepEqual(asked, [['me', true], 'notes']);
});
test('only an answer from the server refuses a login', () => {
  for (const status of [401, 403]) assert.ok(isLoginRefusal({ message: 'no', status }));
  assert.ok(isLoginRefusal({ message: 'permission denied', code: '42501' }, 403));
  assert.ok(isLoginRefusal({ name: 'AuthSessionMissingError', message: 'x', status: 400 }));
  for (const error of [null, new TypeError('Failed to fetch'), { name: 'AuthRetryableFetchError', message: 'x', status: 0 }, { message: 'busy', status: 429 }, { message: 'down', status: 500 }])
    assert.ok(!isLoginRefusal(error));
  assert.ok(!isLoginRefusal({ code: 'PGRST202', message: 'missing' }, 404));
});
test('an expired login that could not be renewed for lack of an answer is not "Sign in again"', async () => {
  const now = 1_700_000_000_000, session = { user: { id: 'me' }, expires_at: now / 1000 + 60 };
  const access = (s: typeof session | null, error: unknown) => loginAccess(async () => assertLogin('me', s, error, now));
  assert.equal(await access(session, null), 'online');
  await assert.rejects(access(null, { name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 }), (e: SyncError) => e.code === 'NETWORK' && e.message === UNREACHABLE);
  assert.equal(await access(null, { name: 'AuthApiError', code: 'refresh_token_not_found', message: 'gone', status: 400 }), 'auth');
  assert.equal(await access(null, null), 'auth');
  assert.equal(await access({ ...session, user: { id: 'other' } }, null), 'auth');
});
test('notes, journal and careers keep the time of the first failure across a restart', async () => {
  const saved = new Map<string, string>(), start = 1_700_000_000_000, day = 24 * 60 * 60_000;
  const storage = { getItem: async (k: string) => saved.get(k) ?? null, setItem: async (k: string, v: string) => { saved.set(k, v); }, removeItem: async (k: string) => { saved.delete(k); } };
  await recordFailing(storage, 'k', storeFailing(true, 1, 1), start);
  // Restart two days later: the list is empty until it is loaded, then the first attempt fails again.
  for (const step of [storeFailing(false, 0, 0), storeFailing(true, 1, 0), storeFailing(true, 1, 1)]) await recordFailing(storage, 'k', step, start + 2 * day);
  assert.equal(saved.get('k'), String(start));
  assert.match(syncProblem({ pending: 1, failure: UNREACHABLE, failingSince: Number(saved.get('k')), now: start + 2 * day }), /more than a day/);
  await recordFailing(storage, 'k', storeFailing(true, 0, 0), start + 2 * day);
  assert.equal(saved.size, 0);
});
test('the planner state before the queue is read changes nothing', () => {
  assert.equal(plannerFailing({ status: 'idle', pending: 0 }), null);
  assert.equal(plannerFailing({ status: 'error', pending: 0 }), null);
  assert.equal(plannerFailing({ status: 'idle', pending: 0, empty: true }), false);
  assert.equal(plannerFailing({ status: 'synced', pending: 0 }), false);
  assert.equal(plannerFailing({ status: 'syncing', pending: 1 }), null);
  assert.equal(plannerFailing({ status: 'offline', pending: 1 }), true);
});

const doc = (value: unknown) => async () => JSON.stringify(value);
const emptyPhone = { hisaab: nothing, cvs: nothing, oldCv: nothing, wardrobe: nothing, wellness: nothing, activities: nothing, roomDraft: nothing };
test('work that exists only on this phone is named, so signing out never deletes it unseen', async () => {
  assert.deepEqual(await findPhoneOnly(emptyPhone), []);
  // Documents the app writes by itself hold no work.
  assert.deepEqual(await findPhoneOnly({
    ...emptyPhone, cvs: doc([]), hisaab: doc({ setup: null, categories: [{ id: 'food' }], expenses: [], reports: {}, settings: { learned: {} } }),
    wardrobe: doc({ items: [], outfits: [], wears: [], savings: [], avatar: { created: false } }), wellness: doc({ sessions: [], moods: [] }), activities: doc({ book: { draft: null, saved: [], enabled: true } }),
  }), []);
  assert.deepEqual((await findPhoneOnly({
    hisaab: doc({ setup: null, expenses: [{}] }), cvs: doc([{}]), oldCv: nothing, wardrobe: doc({ items: [{}] }), wellness: doc({ moods: [{}] }), activities: doc({ book: { saved: [{}] } }), roomDraft: doc({ id: 'r' }),
  })).map(w => w.name), ['Hisaab', 'CVs', 'Wardrobe', 'Wellness', 'Activities', 'Room draft']);
  assert.deepEqual((await findPhoneOnly({ ...emptyPhone, oldCv: async () => 'plain text from an old version' })).map(w => w.name), ['CVs']);
});
test('phone-only work that cannot be read is still named', async () => {
  const broken = async () => { throw new Error('key lost'); };
  const work = await findPhoneOnly({ ...emptyPhone, hisaab: broken, cvs: async () => 'not json', wardrobe: doc(null) });
  assert.deepEqual(work.map(w => [w.name, w.count]), [['Hisaab', null], ['CVs', null], ['Wardrobe', null]]);
});
test('the sign-out text separates what can sync from what cannot', () => {
  const phone = { name: 'Hisaab', count: 1, phoneOnly: true as const }, waiting = { name: 'Journal', count: 2 };
  assert.equal(describeUnsynced([phone]), 'Only on this phone: Hisaab. Signing out deletes this for good.');
  assert.equal(describeUnsynced([waiting, phone, { ...phone, name: 'CVs' }]), 'Not in your account yet: Journal (2).\nOnly on this phone: Hisaab, CVs. Signing out deletes this for good.');
});
