import test from 'node:test';
import assert from 'node:assert/strict';
import { badges, dequeueUnlocks, emptyPending, enqueueUnlocks, pendingFor, countExams, countInterviews, countJournal, dataFrom, emptyData, evaluate, forOwner, longestRunMeters, parseUnlocked, progressAll, progressOf, reconcile, totalMeters } from '../src/features/achievements/model.ts';

const def = (id: string) => badges.find((b) => b.id === id)!;
const d = (o: Partial<ReturnType<typeof emptyData>>) => ({ ...emptyData(), ...o });

test('badge ids are unique, no streaks, no money', () => {
  assert.equal(new Set(badges.map((b) => b.id)).size, badges.length);
  assert.ok(!badges.some((b) => /streak|rupee|spend/i.test(b.id + b.name)));
});
test('cv-ready needs one CV', () => {
  assert.equal(def('cv-ready').progress(d({ cvCount: 0 })), 0);
  assert.equal(def('cv-ready').progress(d({ cvCount: 2 })), 2);
  assert.equal(progressOf(def('cv-ready'), d({ cvCount: 2 })), 1);
});
test('first-5k tracks the longest run in metres, capped at 5 km', () => {
  assert.equal(def('first-5k').target, 5000);
  assert.equal(progressOf(def('first-5k'), d({ longestRunMeters: 4900 })), 4900);
  assert.equal(def('first-5k').progress(d({ longestRunMeters: 4999 })) >= 5000, false);
  assert.equal(def('first-5k').progress(d({ longestRunMeters: 5000 })) >= 5000, true);
  assert.equal(progressOf(def('first-5k'), d({ longestRunMeters: 9000 })), 5000);
  assert.equal(def('first-5k').progress(d({ longestRunMeters: NaN })), 0);
});
test('distance-50 sums finished activity metres', () => {
  assert.equal(totalMeters([{ meters: 20000, state: 'saved' }, { meters: 31000, state: 'saved' }, { meters: 9000, state: 'recording' }, { meters: -5 }]), 51000);
  assert.equal(def('distance-50').progress(d({ totalMeters: 49999 })) >= 50000, false);
  assert.equal(def('distance-50').progress(d({ totalMeters: 50000 })) >= 50000, true);
});
test('exam badges: first at 1, exam-ready at 5', () => {
  assert.equal(def('first-exam').progress(d({ examCount: 1 })) >= 1, true);
  assert.equal(def('exam-ready').progress(d({ examCount: 4 })) >= 5, false);
  assert.equal(def('exam-ready').progress(d({ examCount: 5 })) >= 5, true);
});
test('journal-writer counts non-deleted, non-draft entries to 10; money-keeper counts entries to 30', () => {
  assert.equal(countJournal([{}, { deleted: true }, { draft: true }, {}]), 2);
  assert.equal(def('journal-writer').target, 10);
  assert.equal(def('journal-writer').progress(d({ journalCount: 10 })) >= 10, true);
  assert.equal(def('money-keeper').target, 30);
  assert.equal(def('money-keeper').progress(d({ expenseCount: 29 })) >= 30, false);
});
test('owner isolation: state for another account or no account is ignored', () => {
  const tagged = { owner: 'a', value: { x: 1 } };
  assert.deepEqual(forOwner(tagged, 'a'), { x: 1 });
  assert.equal(forOwner(tagged, 'b'), undefined);
  assert.equal(forOwner(tagged, ''), undefined);
  assert.equal(forOwner(null, 'a'), undefined);
  // A's unlock map never leaks into B's evaluation.
  const view = evaluate(emptyData(), forOwner(tagged.owner === 'a' ? { owner: 'a', value: { 'cv-ready': 5 } } : null, 'b') ?? {});
  assert.equal(view.earned.length, 0);
});
test('edge cases: empty stored map with no data is unchanged; junk timestamps; non-status interview entry', () => {
  assert.equal(reconcile(emptyData(), {}, 1).changed, false);
  assert.deepEqual(parseUnlocked('{"a":0,"b":null}'), {});
  assert.equal(countInterviews([{ status: 'Applied', activity: [{ kind: 'note', to: 'Interview' }] }, { status: 'Applied' }]), 0);
});
test('longestRunMeters counts saved runs only, not walks or drafts', () => {
  assert.equal(longestRunMeters([{ kind: 'Walk', meters: 9000, state: 'saved' }, { kind: 'Run', meters: 3000, state: 'saved' }, { kind: 'Run', meters: 8000, state: 'recording' }]), 3000);
  assert.equal(longestRunMeters([]), 0);
});
test('club-member and exam-ready count', () => {
  assert.equal(def('club-member').progress(d({ clubCount: 1 })), 1);
  assert.equal(def('club-member').progress(d({ clubCount: -3 })), 0);
  assert.equal(countExams([{ type: 'Task' }, { type: 'Exam' }, { type: 'Exam' }]), 2);
  assert.equal(def('exam-ready').progress(d({ examCount: 0 })), 0);
});
test('first-interview counts Interview/Offer status or interview history, ignoring deleted', () => {
  const apps = [
    { status: 'Interview' },
    { status: 'Offer' },
    { status: 'Rejected', activity: [{ kind: 'status', to: 'Interview' }] },
    { status: 'Applied' },
    { status: 'Interview', deleted: true },
  ];
  assert.equal(countInterviews(apps), 3);
  assert.equal(countInterviews([]), 0);
});
test('parseUnlocked: corrupt storage is empty (null), valid map kept, junk dropped', () => {
  assert.equal(parseUnlocked(null), null);
  assert.equal(parseUnlocked('{oops'), null);
  assert.equal(parseUnlocked('[1]'), null);
  assert.deepEqual(parseUnlocked('{"a":5,"b":"x","c":-1}'), { a: 5 });
});
test('first run backfills silently; later unlocks are new', () => {
  const first = reconcile(d({ cvCount: 1, clubCount: 1 }), null, 100);
  assert.deepEqual(first.map, { 'cv-ready': 100, 'club-member': 100 });
  assert.deepEqual(first.fresh, []);
  assert.ok(first.changed);
  const empty = reconcile(emptyData(), null, 100);
  assert.deepEqual(empty.map, {});
  assert.ok(empty.changed);
  const later = reconcile(d({ cvCount: 1, clubCount: 1, examCount: 1 }), first.map, 200);
  assert.deepEqual(later.fresh, ['first-exam']);
  assert.equal(later.map['cv-ready'], 100);
  assert.equal(reconcile(d({ cvCount: 1 }), { 'cv-ready': 100 }, 300).changed, false);
});
test('once unlocked, stays unlocked when data drops', () => {
  const r = reconcile(emptyData(), { 'club-member': 50 }, 300);
  assert.equal(r.map['club-member'], 50);
  assert.deepEqual(r.fresh, []);
  assert.equal(evaluate(emptyData(), r.map).earned.length, 1);
});
test('earned is newest first with latest; next is the closest locked badge', () => {
  const view = evaluate(emptyData(), { 'cv-ready': 10, 'club-member': 30, 'first-exam': 20 });
  assert.deepEqual(view.earned.map((e) => e.badge.id), ['club-member', 'first-exam', 'cv-ready']);
  assert.equal(view.latest?.badge.id, 'club-member');
  assert.ok(view.next);
  const none = evaluate(emptyData(), {});
  assert.equal(none.latest, null);
  assert.equal(none.next?.current, 0);
});
test('next is null when every badge is unlocked', () => {
  const all = Object.fromEntries(badges.map((b, i) => [b.id, i + 1]));
  assert.equal(evaluate(emptyData(), all).next, null);
});
test('next picks highest progress ratio among locked badges', () => {
  const custom = [
    { id: 'x', name: 'X', icon: 'i', description: '', target: 10, progress: (q: { cvCount: number }) => q.cvCount },
    { id: 'y', name: 'Y', icon: 'i', description: '', target: 4, progress: (q: { clubCount: number }) => q.clubCount },
  ] as never;
  const n = evaluate(d({ cvCount: 5, clubCount: 3 }), {}, custom).next;
  assert.equal(n?.badge.id, 'y');
  assert.deepEqual([n?.current, n?.target], [3, 4]);
});
test('fault isolation: unknown sources count as 0 and only their badges stay locked', () => {
  const data = dataFrom({ cvCount: 1, journalCount: null, examCount: undefined, expenseCount: NaN, clubCount: 2 });
  assert.equal(data.journalCount, 0);
  assert.equal(data.examCount, 0);
  const r = reconcile(data, {}, 10);
  assert.deepEqual(Object.keys(r.map).sort(), ['club-member', 'cv-ready']);
  assert.equal(evaluate(data, r.map).earned.length, 2);
  assert.ok(evaluate(data, r.map).next);
  assert.deepEqual(dataFrom({}), emptyData());
});

test('progressAll lists unlocked first (newest first), then locked by progress descending', () => {
  const list = progressAll(d({ examCount: 3, journalCount: 5, expenseCount: 3 }), { 'cv-ready': 100, 'club-member': 200 });
  assert.equal(list.length, badges.length);
  assert.deepEqual(list.slice(0, 2).map((r) => r.badge.id), ['club-member', 'cv-ready']);
  assert.ok(list.slice(0, 2).every((r) => r.unlockedAt !== null && r.current === r.target));
  const locked = list.slice(2);
  assert.ok(locked.every((r) => r.unlockedAt === null));
  for (let i = 1; i < locked.length; i++) assert.ok(locked[i - 1].current / locked[i - 1].target >= locked[i].current / locked[i].target);
});
test('progressAll clamps progress and keeps unlocked badges complete after the source is gone', () => {
  const list = progressAll(d({ examCount: 99 }), { 'exam-ready': 5 });
  assert.equal(list.find((r) => r.badge.id === 'exam-ready')!.current, 5);
  assert.equal(list.find((r) => r.badge.id === 'first-exam')!.current, 1);
  assert.equal(progressAll(emptyData(), { 'cv-ready': 7 }).find((r) => r.badge.id === 'cv-ready')!.current, 1);
});

test('pending unlock queue: enqueue dedupes, owners are isolated, dequeue removes only shown ids', () => {
  let q = enqueueUnlocks(emptyPending, 'a', ['cv-ready', 'cv-ready', 'club-member']);
  assert.deepEqual(q.ids, ['cv-ready', 'club-member']);
  assert.equal(enqueueUnlocks(q, 'a', ['cv-ready']), q);
  assert.equal(enqueueUnlocks(q, '', ['x']), q);
  assert.deepEqual(pendingFor(q, 'b', []), []);
  assert.deepEqual(pendingFor(q, 'a', []), ['cv-ready', 'club-member']);
  q = dequeueUnlocks(q, 'a', ['cv-ready']);
  assert.deepEqual(q.ids, ['club-member']);
  assert.equal(dequeueUnlocks(q, 'b', ['club-member']), q);
  assert.deepEqual(enqueueUnlocks(q, 'b', ['first-exam']), { owner: 'b', ids: ['first-exam'] });
});
test('badges declare an explicit unit', () => {
  assert.deepEqual(badges.filter((b) => b.unit === 'm').map((b) => b.id), ['first-5k', 'distance-50']);
});
