import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, codeReady, codeText } from '../src/features/lms/class-code.ts';
import { createPoller, EVERY, hasConnection } from '../src/features/lms/demo/class-poll.ts';
import {
  emptyOutbox, freshCount, join, joinedKey, markSeen, ON_TEACHERS_PHONE, outboxKey, parseJoined, parseOutbox, published, sendClass, takeRead, toSend,
  unsent, waits, withClass, withoutWork, type Joined, type Outbox,
} from '../src/features/lms/demo/class-sync.ts';
import {
  ClassError, classError, createCall, createLink, HINTS, joinProblem, toClassItem, type ClassItem, type ClassLink, type ClassRead,
} from '../src/features/lms/demo/class-wire.ts';
import { applyPublish, applyStart, applySubmit, emptyDemo, okItem, parseDemo, resolveItem } from '../src/features/lms/demo/model.ts';
import { currentWeek, seed } from '../src/features/lms/demo/seed.ts';
import { addPublished, mergeDemo, newOwn, startShared } from '../src/features/lms/demo/split.ts';
import { optionsOf } from '../src/features/lms/quiz.ts';
import type { LmsDraft, Question } from '../src/features/lms/types.ts';
import { server } from './lms-class-server.ts';

const DAY = 86_400_000, Z = 'Asia/Karachi', T0 = Date.parse('2026-12-09T06:00:00Z'); // a Wednesday
const question = (id: string, o: Partial<Question> = {}): Question =>
  ({ id, kind: 'choice', text: 'Q', options: ['yes', 'no'], correct: 'yes', marks: 1, reviewed: true, ...o });
const draft = (o: Partial<LmsDraft> = {}): LmsDraft => ({
  id: 'd1', type: 'assignment', courseId: 'cs110-t', week: 14, title: 'New task', note: 'Read', attachment: null, opens: T0, due: T0 + 3 * DAY, marks: 10,
  fileTypes: ['pdf'], allowLate: false, notify: false, group: null, minutes: null, questions: [], updatedAt: 0, ...o,
});
const quiz = (o: Partial<LmsDraft> = {}) => draft({ id: 'z1', type: 'quiz', title: 'Quiz: Arrays', fileTypes: [], minutes: 10, questions: [question('q1')], ...o });
/** What a teacher account has on its phone after publishing. */
function teacher(drafts: LmsDraft[], start = T0) {
  let state = newOwn('t', 'teach', start), shared = startShared(null, start, Z);
  for (const d of drafts) {
    const after = applyPublish(state, d, `op-${d.id}`, d.opens ?? start).state;
    shared = addPublished(shared, 't', state, after);
    state = after;
  }
  return shared;
}
const send = (drafts: LmsDraft[], start = T0) => published(teacher(drafts, start), 't', Z, T0);
const item = (id: string, o: Partial<ClassItem> = {}): ClassItem => ({ ...send([draft({ id })])[0], ...o });
const read = (items: ClassItem[], version = 1) => ({ status: 'ok' as const, version, ids: items.map((i) => i.id), items });
const student = (start = T0) => mergeDemo(newOwn('s', 'learn', start), null, seed(start, Z));

/** The teacher's app around sendClass: it stores the outbox after every step. */
function desk(link: ClassLink) {
  const d = { items: [] as ClassItem[], box: emptyOutbox('t'), saves: 0 };
  const sync = (make = true) => sendClass({ link, box: d.box, items: () => d.items, make, keep: async (b: Outbox) => { d.box = b; d.saves++; } });
  /** Reset or Remove. */
  const clear = (items: ClassItem[] = []) => { d.items = items; d.box = { ...d.box, clear: true }; };
  return { d, sync, clear };
}
const ok = (answer: ClassRead) => { assert.equal(answer.status, 'ok'); return answer as Extract<ClassRead, { status: 'ok' }>; };

// ---- the code ----

test('a typed or pasted code becomes 6 digits', () => {
  assert.equal(cleanCode('482 913'), '482913');
  assert.equal(cleanCode(' Class code: 482-913.\n'), '482913');
  assert.equal(cleanCode('4829137'), '482913');
  assert.equal(codeReady('48291'), false);
  assert.equal(codeReady('482913'), true);
  assert.equal(codeText('482913'), '482 913');
});

// ---- what is sent ----

test('only the allowed fields are sent: no answers, no attachment, no student work', () => {
  const shared = teacher([
    draft({ attachment: { uri: 'file:///private/brief.pdf', name: 'SECRET-NAME.pdf', size: 5 } }),
    quiz({ questions: [question('q1'), question('q2', { kind: 'truefalse', options: ['True', 'False'], correct: 'SECRET-TRUE' }),
      question('q3', { kind: 'short', options: ['SECRET-OPTION'], correct: 'SECRET-SHORT' })] }),
  ]);
  shared.entries[0].item.submission = { at: 1, files: [{ name: 'SECRET-WORK.pdf', size: 1 }] };
  const [task, test1] = published(shared, 't', Z, T0), text = JSON.stringify([task, test1]);
  assert.deepEqual(Object.keys(task).sort(), ['allowLate', 'courseId', 'due', 'fileTypes', 'group', 'hasFile', 'id', 'marks', 'note', 'opens', 'quiz', 'title', 'type', 'week']);
  assert.equal(task.hasFile, true);
  assert.equal(task.quiz, null);
  assert.doesNotMatch(text, /SECRET|correct|reviewed|submission|uri|private/);
  assert.deepEqual(test1.quiz!.questions.map((q) => [Object.keys(q).sort().join(), q.options]),
    [['yes', 'no'], [], []].map((o) => ['id,kind,marks,options,text', o]));
  assert.equal(test1.hasFile, false);
  assert.deepEqual(toClassItem(JSON.parse(text)[1]), test1);
});
test('only this account\'s published work is sent, with its notice, oldest first', () => {
  const shared = teacher([draft({ notify: true }), quiz()]), first = shared.entries[0];
  shared.entries.push({ ...first, owner: 'other', item: { ...first.item, id: 'x' } });
  assert.deepEqual(published(shared, 't', Z, T0).map((i) => [i.id, i.type]), [['d1', 'assignment'], ['d1-notice', 'notice'], ['z1', 'quiz']]);
  assert.deepEqual(published(null, 't', Z, T0), []);
  assert.equal(toSend({ ...first.item, published: 'draft' }, [], T0, Z, T0), null);
  assert.equal(toSend({ ...first.item, type: 'material' }, [], T0, Z, T0), null);
});
test('an item is in the right week on a phone whose demo started in another week', () => {
  const opens = T0 + 7 * DAY, week = currentWeek(T0, opens, Z); // published next week, for that week
  assert.equal(week, 15);
  const joined = join(null, 's', '482913', read(send([draft({ week, opens, due: opens + DAY })]))).joined;
  for (const start of [T0 - 7 * DAY, T0, T0 + 7 * DAY]) {
    assert.equal(withClass(student(start), joined, Z).state.items.find((i) => i.id === 'd1')!.week, currentWeek(start, opens, Z));
  }
  assert.equal(send([draft({ week: 0 })])[0].week, 0);
});

// ---- the teacher's phone ----

test('work published offline is kept and sent later', async () => {
  const { s, link } = server(), { d, sync } = desk(link);
  d.items = send([draft(), quiz()]); s.down = true;
  assert.equal((await sync()).problem, null); // the waiting line says it, not an error
  assert.equal(unsent(d.items, d.box).length, 2);
  assert.equal(d.box.code, null);
  s.down = false;
  await sync();
  assert.equal(unsent(d.items, d.box).length, 0);
  assert.equal(d.box.code, '482913');
  assert.deepEqual(s.items.map((i) => i.item.id), ['d1', 'z1']);
  s.calls.length = 0;
  const { saves } = d;
  await sync();
  assert.deepEqual(s.calls, ['mine']); // nothing is sent twice
  assert.equal(d.saves, saves);
  assert.deepEqual(parseOutbox(JSON.stringify(d.box), 't'), d.box);
});
test('a retry after a lost answer adds nothing twice, and Reset can still take the item away', async () => {
  const { s, link } = server(), { d, sync, clear } = desk(link);
  d.items = send([draft()]); s.loseAnswer = true;
  await sync();
  assert.equal(unsent(d.items, d.box).length, 1);
  await sync();
  assert.equal(s.items.length, 1);
  assert.equal(unsent(d.items, d.box).length, 0);
  d.items = [...d.items, item('d2')]; s.loseAnswer = true;
  await sync();
  clear();
  await sync();
  assert.deepEqual(s.items, []);
});
test('a class that ended gets a new code and everything goes again', async () => {
  const { s, link, expire } = server(), { d, sync } = desk(link);
  d.items = send([draft(), quiz()]);
  await sync();
  expire();
  await sync();
  assert.equal(d.box.code, '482914');
  assert.equal(s.items.length, 2);
  // It may also end between two items.
  expire();
  const save = link.save;
  let ended = false;
  link.save = async (i) => { if (i.id === 'z1' && !ended) { ended = true; expire(); } return save(i); };
  await sync();
  assert.deepEqual(s.items.map((i) => i.item.id).sort(), ['d1', 'z1']);
  assert.equal(d.box.code, s.code);
});
test('Reset and Remove take the items away, also later; after Remove no class is made', async () => {
  const { s, link } = server(), { d, sync, clear } = desk(link);
  d.items = send([draft(), quiz()]);
  await sync();
  clear([item('d9')]); s.down = true;
  await sync();
  assert.equal(d.box.clear, true);
  s.down = false;
  await sync();
  assert.deepEqual(s.items.map((i) => i.item.id), ['d9']);
  clear(); s.calls.length = 0;
  await sync(false);
  assert.deepEqual(s.calls, ['remove ', 'remove d9']);
  assert.deepEqual(s.items, []);
  const other = server();
  await desk(other.link).sync(false);
  assert.equal(other.s.code, null);
});
test('more than 50 removals go in parts', async () => {
  const { s, link } = server(), { d, sync, clear } = desk(link), remove = link.remove, sizes: number[] = [];
  s.code = '482913';
  s.items = Array.from({ length: 60 }, (_, i) => ({ item: item(`i${i}`), version: i }));
  clear();
  link.remove = (ids) => { sizes.push(ids.length); return remove(ids); };
  await sync();
  assert.deepEqual(sizes, [0, 50, 10]);
  assert.equal(d.box.clear, false);
});
test('another phone of the same teacher never loses its items', async () => {
  const { s, link } = server(), a = desk(link), b = desk(link);
  a.d.items = [item('a')]; b.d.items = [item('b')];
  for (const phone of [a, b, a, b]) await phone.sync();
  assert.deepEqual(s.items.map((i) => i.item.id), ['a', 'b']);
});
test('a refused item is named and the others still go; a full class stops', async () => {
  const { s, link } = server(), { d, sync, clear } = desk(link);
  d.items = send([draft({ title: 'Bad one' }), quiz()]); s.refuse = 'd1';
  assert.equal((await sync()).problem, 'Bad one: This could not be sent to students.');
  assert.deepEqual(s.items.map((i) => i.item.id), ['z1']);
  assert.equal(s.calls.filter((c) => c === 'save d1').length, 1);
  s.refuse = ''; clear(Array.from({ length: 52 }, (_, i) => item(`n${i}`))); s.calls.length = 0;
  assert.match((await sync()).problem!, /up to 50 items/);
  assert.equal(unsent(d.items, d.box).length, 2);
  assert.equal(s.calls.filter((c) => c.startsWith('save')).length, 51);
});
test('work published while sending goes in the same round, and a full disk is an error', async () => {
  const { s, link } = server(), { d, sync } = desk(link), save = link.save;
  d.items = [item('a')];
  link.save = async (i) => { if (i.id === 'a') d.items = [...d.items, item('b')]; return save(i); };
  await sync();
  assert.equal(s.items.length, 2);
  await assert.rejects(sendClass({ link, box: emptyOutbox('t'), items: () => d.items, make: true, keep: async () => { throw new Error('disk full'); } }), /disk full/);
});

// ---- the student's phone ----

test('new and changed items arrive, and ids that are no longer listed go', async () => {
  const { s, link } = server();
  await link.save(item('a')); await link.save(item('b'));
  const { joined } = join(null, 's', s.code!, ok(await link.read(s.code!, 0)));
  assert.deepEqual(joined.items.map((i) => i.id), ['a', 'b']);
  assert.equal(takeRead(joined, await link.read(s.code!, joined.since)).joined, joined); // nothing new: nothing to write or draw
  await link.save(item('a', { title: 'Changed' })); await link.save(item('c')); await link.remove(['b']);
  const next = takeRead(joined, await link.read(s.code!, joined.since));
  assert.deepEqual(next.joined.items.map((i) => [i.id, i.title]), [['a', 'Changed'], ['c', 'New task']]);
  assert.deepEqual(next.gone, ['b']);
  assert.deepEqual(parseJoined(JSON.stringify(next.joined), 's'), next.joined);
  assert.equal(parseJoined(JSON.stringify(next.joined), 'other'), null);
  assert.equal(parseJoined('{broken', 's'), null);
});
test('a lost connection, a limit or an ended class never removes items', async () => {
  const { joined } = join(null, 's', '482913', read([item('a')], 5)), { s, link } = server();
  s.down = true;
  await assert.rejects(link.read('482913', 5), (e: ClassError) => e.reason === 'offline');
  assert.equal(takeRead(joined, { status: 'limited', retryAt: T0 }).joined, joined);
  const ended = takeRead(joined, { status: 'not-found' });
  assert.deepEqual([ended.joined.ended, ended.joined.items.length, ended.gone], [true, 1, []]);
  assert.equal(takeRead(ended.joined, { status: 'not-found' }).joined, ended.joined);
});
test('scheduled work and its notice stay hidden until it opens', () => {
  const { joined } = join(null, 's', '482913', read(send([draft({ opens: T0 + DAY, notify: true }), draft({ id: 'd2' })])));
  const shown = (now: number) => joined.items.filter((i) => !waits(i, joined.items, now)).map((i) => i.id);
  assert.deepEqual(shown(T0), ['d2']);
  assert.deepEqual(shown(T0 + DAY), ['d1', 'd1-notice', 'd2']);
  assert.deepEqual([freshCount(joined, T0), freshCount(joined, T0 + DAY)], [1, 2]);
});
test('the count of new work: no notices, no other group, and not what was opened', () => {
  const items = send([draft({ notify: true }), draft({ id: 'p', type: 'project', group: 'Group B' })]);
  const { joined } = join(null, 's', '482913', read(items));
  assert.equal(freshCount(joined, T0), 1);
  const opened = markSeen(joined, 'd1');
  assert.equal(freshCount(opened, T0), 0);
  assert.equal(markSeen(opened, 'd1'), opened);
  assert.equal(freshCount(takeRead(opened, { ...read(items, 2), items: [{ ...items[0], title: 'Changed' }] }).joined, T0), 0);
});
test('a class item behaves like any other: it can be handed in, and a quiz has no answers on this phone', () => {
  const items = send([draft({ attachment: { uri: 'u', name: 'n.pdf', size: 1 } }), quiz({ questions: [question('q1', { kind: 'truefalse', options: [], correct: 'True' })] })]);
  const { state, added } = withClass(student(), join(null, 's', '482913', read(items)).joined, Z);
  assert.deepEqual([...added], ['d1', 'z1']);
  assert.ok(state.items.every(okItem));
  const task = state.items.find((i) => i.id === 'd1')!;
  assert.deepEqual(task.attachment, ON_TEACHERS_PHONE);
  assert.equal(resolveItem(state, task, T0).status, 'todo');
  const after = applyStart(applySubmit(state, 'd1', [{ name: 'a.pdf', size: 1 }], 'op', T0), 'z1', 'try', T0);
  assert.equal(after.submissions.d1.files[0].name, 'a.pdf');
  assert.deepEqual(optionsOf(after.attempts.z1.questions[0]), ['True', 'False']);
  assert.equal(after.questions.z1[0].correct, '');
});
test('leaving removes the student\'s work on the class and nothing else', () => {
  const done = { at: 1, files: [] };
  const own = { ...emptyDemo('s', T0), submissions: { a: done, seed: done, both: done },
    attempts: { z: { id: 't', itemId: 'z', startedAt: 1, endsAt: 2, answers: {}, finishedAt: null, questions: [] } } };
  const left = withoutWork(own, ['a', 'z', 'both'], new Set(['both'])); // "both" is on this phone too
  assert.deepEqual([Object.keys(left.submissions), Object.keys(left.attempts)], [['seed', 'both'], []]);
  assert.ok(parseDemo(JSON.stringify(left), 's'));
  assert.equal(withoutWork(own, ['nothing'], new Set()), own);
});
test('joining another class replaces the first; the same class under a new code keeps the work', () => {
  const first = join(null, 's', '111111', read([item('a'), item('b')], 9)).joined;
  const other = join(first, 's', '222222', read([item('c')], 3));
  assert.deepEqual([other.gone, other.joined.items.map((i) => i.id), other.joined.code, other.joined.since], [['a', 'b'], ['c'], '222222', 3]);
  const same = join({ ...markSeen(first, 'a'), ended: true }, 's', '333333', read([item('a'), item('b')], 12));
  assert.deepEqual([same.gone, same.joined.fresh, same.joined.ended], [[], ['b'], false]);
});
test('teacher and student on the same phone: no duplicate, and the copy with the file wins', () => {
  const shared = teacher([draft({ attachment: { uri: 'u', name: 'n.pdf', size: 1 } }), quiz()]);
  const { joined } = join(null, 's', '482913', read([...published(shared, 't', Z, T0), item('remote')]));
  const { state, added } = withClass(mergeDemo(newOwn('s', 'learn', T0), shared, seed(T0, Z)), joined, Z);
  assert.equal(new Set(state.items.map((i) => i.id)).size, state.items.length);
  assert.equal(state.items.find((i) => i.id === 'd1')!.attachment!.uri, 'u');
  assert.deepEqual([...added], ['remote']);
  assert.equal(withClass(state, null, Z).state, state);
});
test('the student\'s document goes at sign-out, the teacher\'s stays with the published work', () => {
  assert.ok(joinedKey('me').endsWith('me'));
  assert.ok(!outboxKey('me').endsWith('me'));
  assert.deepEqual(parseOutbox(JSON.stringify({ ...emptyOutbox('me'), ids: [1] }), 'me'), emptyOutbox('me'));
});

// ---- the link ----

test('the four calls, and what comes back is checked', async () => {
  const calls: unknown[] = [], one = item('a');
  let data: unknown = { code: '482913', version: 7, ids: ['a'] };
  const link = createLink(async (name, args) => { calls.push([name, args]); return { data, error: null }; });
  assert.deepEqual(await link.mine(), { code: '482913', ids: ['a'] });
  await link.save(one);
  data = { code: null, version: null, ids: [] };
  assert.deepEqual(await link.remove(['a']), { code: null, ids: [] });
  data = { status: 'ok', version: 8, ids: ['a', 'bad'], items: [{ ...one, publishedAt: 5, correct: 'x' }, { id: 'bad', title: 5 }] };
  assert.deepEqual(await link.read('482913', 3), { status: 'ok', version: 8, ids: ['a', 'bad'], items: [one] });
  assert.deepEqual(calls, [['lms_demo_class', undefined], ['lms_demo_save', { item: one }], ['lms_demo_remove', { ids: ['a'] }], ['lms_demo_read', { code: '482913', since: 3 }]]);
  for (data of [null, 'x', { status: 'ok' }, { status: 'limited' }, { status: 'ok', version: 1, ids: [1], items: [] }, { code: 'abc', ids: [] }]) {
    await assert.rejects(link.read('482913', 0), (e: ClassError) => e.reason === 'server');
    await assert.rejects(link.mine(), (e: ClassError) => e.reason === 'server');
  }
});
test('every refusal of the server is one plain sentence', async () => {
  for (const hint of ['BAD_ITEM', 'BAD_QUESTION', 'ITEM_TOO_LARGE', 'HAS_ANSWERS', 'CLASS_FULL', 'NO_CODE_FREE', 'BAD_CODE', 'BAD_IDS']) {
    assert.ok(HINTS[hint], hint);
    const link = createLink(async () => ({ data: null, error: { hint, code: '22023', unreachable: false } }));
    await assert.rejects(link.mine(), (e: ClassError) => /^[A-Z].*\.$/.test(e.message) && !/[_{}]/.test(e.message));
  }
  assert.equal(classError({ unreachable: true }).reason, 'offline');
  assert.equal(classError({ code: '28000', unreachable: false }).reason, 'account');
  assert.equal(classError({ code: 'XX000', hint: 'OTHER', unreachable: false }).message, 'Something went wrong. Try again.');
});
test('a wrong code and a limit are said plainly, with the time to wait', () => {
  assert.equal(joinProblem(read([]), T0), null);
  assert.equal(joinProblem({ status: 'not-found' }, T0), 'No class has this code. Check it with your teacher.');
  assert.equal(joinProblem({ status: 'limited', retryAt: T0 + 34.2 * 60_000 }, T0), 'Too many wrong codes. Try again in 35 minutes.');
  assert.equal(joinProblem({ status: 'limited', retryAt: T0 - 1 }, T0), 'Too many wrong codes. Try again in 1 minute.');
});

// ---- when to ask ----

const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
function polling() {
  let timers: { run: () => void; ms: number }[] = [], free = () => {};
  const p = { asks: 0, atOnce: 0, most: 0, online: true, gate: Promise.resolve(), fail: false };
  const poller = createPoller({
    online: async () => p.online,
    async ask() { p.asks++; p.most = Math.max(p.most, ++p.atOnce); try { await p.gate; if (p.fail) throw new Error('x'); } finally { p.atOnce--; } },
    timer: { set: (run, ms) => { const t = { run, ms }; timers.push(t); return t; }, clear: (t) => { timers = timers.filter((x) => x !== t); } },
  });
  const tick = async () => { const due = timers; timers = []; for (const t of due) { assert.equal(t.ms, EVERY); t.run(); } await settle(); return due.length; };
  return { p, poller, tick, timers: () => timers.length, hold: () => { p.gate = new Promise((done) => { free = done; }); }, free: () => free() };
}
test('asks when the LMS opens and every 15 seconds, also after a failure', async () => {
  const { p, poller, tick } = polling();
  assert.equal(EVERY, 15_000);
  poller.open(); poller.open();
  await settle();
  assert.equal(p.asks, 1);
  p.fail = true;
  await tick(); await tick();
  assert.equal(p.asks, 3);
});
test('rests in the background and asks at once on return', async () => {
  const { p, poller, tick, timers } = polling();
  poller.open(); await settle();
  poller.front(false);
  assert.equal(timers(), 0);
  poller.front(true); poller.front(true); await settle();
  assert.equal(p.asks, 2);
  assert.equal(await tick(), 1);
});
test('asks nothing offline, and goes on when the connection is back', async () => {
  const { p, poller, tick } = polling();
  p.online = false;
  poller.open(); await settle(); await poller.refresh(); await settle(); await tick();
  assert.equal(p.asks, 0);
  p.online = true;
  await tick();
  assert.equal(p.asks, 1);
});
test('never two requests at once: a pull joins the running one, and joining a class waits for it', async () => {
  const { p, poller, timers, hold, free } = polling();
  hold(); poller.open(); await settle();
  let during = -1;
  const pull = poller.refresh(), joining = poller.only(async () => { during = p.atOnce; return 'joined'; });
  await settle();
  assert.deepEqual([p.asks, during, timers()], [1, -1, 0]);
  free(); await pull;
  assert.equal(await joining, 'joined');
  await settle();
  assert.deepEqual([p.asks, during, p.most, timers()], [1, 0, 1, 1]);
  await assert.rejects(poller.only(async () => { throw new Error('no class'); }), /no class/);
  await poller.refresh();
  assert.equal(p.asks, 2);
});
test('stops for good when the LMS closes or the user signs out', async () => {
  const { p, poller, tick, timers, hold, free } = polling();
  hold(); poller.open(); await settle();
  poller.close(); free(); await settle();
  assert.equal(timers(), 0);
  poller.front(false); poller.front(true); await poller.refresh(); await tick();
  assert.equal(p.asks, 1);
});

test('from the teacher\'s phone to the student\'s, and back to an empty class', async () => {
  const { s, link } = server(), { d, sync, clear } = desk(link);
  d.items = send([quiz()]);
  await sync();
  let joined: Joined = join(null, 's', d.box.code!, ok(await link.read(d.box.code!, 0))).joined;
  d.items = send([quiz(), draft()]);
  await sync();
  joined = takeRead(joined, await link.read(joined.code, joined.since)).joined;
  assert.deepEqual(joined.items.map((i) => i.id), ['z1', 'd1']);
  clear();
  await sync();
  const end = takeRead(joined, await link.read(joined.code, joined.since));
  assert.deepEqual([end.joined.items, end.gone], [[], ['z1', 'd1']]);
  assert.equal(s.code, d.box.code);
});

// ---- the call itself ----

const network = (e: unknown) => e instanceof Error && e.message === 'Network request failed';
const never = new Promise<never>(() => {});
const calling = (o: Partial<Parameters<typeof createCall>[0]> = {}) => createCall({
  owner: 'me', ms: 20, isNetworkError: network, session: async () => ({ owner: 'me', error: null }), rpc: async () => ({ data: 1, error: null, status: 200 }), ...o,
});
test('one time limit covers the session and the call', async () => {
  const rpcs: string[] = [];
  let signal: AbortSignal | undefined;
  assert.deepEqual(await calling()('x'), { data: 1, error: null });
  assert.equal((await calling({ rpc: (_n, _a, s) => { signal = s; return never; } })('x')).error!.unreachable, true);
  assert.equal(signal!.aborted, true);
  let late = (_v: { owner: string | null; error: unknown }) => {};
  const slow = calling({ session: () => new Promise((done) => { late = done; }), rpc: async (n) => { rpcs.push(n); return { data: 1, error: null, status: 200 }; } });
  assert.equal((await slow('lms_demo_save')).error!.unreachable, true);
  late({ owner: 'me', error: null });
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(rpcs, []); // a late session sends nothing any more
});
test('a session that could not be refreshed without a connection is "unreachable", not "sign in"', async () => {
  const failed = new Error('Network request failed');
  assert.equal(classError((await calling({ session: async () => ({ owner: null, error: failed }) })('x')).error!).reason, 'offline');
  assert.equal(classError((await calling({ session: async () => { throw failed; } })('x')).error!).reason, 'offline');
  assert.equal(classError((await calling({ rpc: async () => { throw failed; } })('x')).error!).reason, 'offline');
  assert.equal(classError((await calling({ session: async () => ({ owner: null, error: null }) })('x')).error!).reason, 'account');
  assert.equal(classError((await calling({ session: async () => ({ owner: 'other', error: null }) })('x')).error!).reason, 'account');
  const refused = await calling({ rpc: async () => ({ data: null, error: { hint: 'BAD_ITEM', code: '22023' }, status: 400 }) })('x');
  assert.deepEqual(refused.error, { hint: 'BAD_ITEM', code: '22023', unreachable: false });
});
test('a connection that Android could not check still counts', () => {
  assert.equal(hasConnection({ isConnected: true, isInternetReachable: false }), true);
  assert.equal(hasConnection({}), true);
  assert.equal(hasConnection({ isConnected: false }), false);
});
