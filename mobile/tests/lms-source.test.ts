import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, pagesHtml, pdfName, safeName } from '../src/features/lms/demo/pdf-html.ts';
import { createQueue, forgetDemo, openDemo, startDemo, switchDemo, type DemoDeps } from '../src/features/lms/demo/source.ts';
import { hiddenKey, ownKey, parseShared, SHARED_KEY } from '../src/features/lms/demo/split.ts';
import { isDue } from '../src/features/lms/rules.ts';
import type { LmsDraft, Question } from '../src/features/lms/types.ts';
import { finalDraft, newDraft } from '../src/features/lms/teach.ts';
import { sharePdf } from '../src/features/lms/share-pdf.ts';
import { dueNext } from '../src/features/lms/view.ts';
import { joinedKey, outboxKey } from '../src/features/lms/demo/class-sync.ts';
import { server } from './lms-class-server.ts';

const DAY = 86_400_000, MIN = 60_000, Z = 'Asia/Karachi';
const T0 = Date.parse('2026-12-09T06:00:00Z'); // a Wednesday

/** Phones with the same `net` share one class server. */
function phone(net = server()) {
  const data = new Map<string, string>(), files = new Map<string, string>([['picker/brief.pdf', 'x'], ['picker/b.pdf', 'y']]);
  let n = 0;
  const p = {
    now: T0, failClear: false, failSet: null as null | ((key: string) => boolean), beforeSet: null as null | (() => void), prints: 0, printing: null as null | Promise<void>, online: true, tick: () => {},
  };
  const deps: DemoDeps = {
    storage: {
      async get(k) { return data.get(k) ?? null; },
      async set(k, v) { p.beforeSet?.(); if (p.failSet?.(k)) throw new Error('disk full'); data.set(k, v); },
      async remove(k) { data.delete(k); },
    },
    files: {
      canPrint: () => true,
      owns: (uri, folder) => uri.startsWith(`demo/${folder}/`),
      async copy(uri, folder, name) {
        if (!files.has(uri)) throw new Error('missing');
        const to = `demo/${folder}/${name}`;
        files.set(to, files.get(uri)!);
        return to;
      },
      async print(html, _size, which, name) { p.prints++; await p.printing; const uri = `cache/${which}/${name}`; files.set(uri, html); return uri; },
      async lend(folder, saved, name) {
        const from = files.get(`demo/${folder}/${saved}`);
        if (from === undefined) return null;
        files.set(`cache/share/${name}`, from);
        return `cache/share/${name}`;
      },
      async clearTemporary(which) { for (const k of [...files.keys()]) if (k.startsWith(`cache/${which}/`)) files.delete(k); },
      async remove(uri) { files.delete(uri); },
      async removeNamed(folder, name) { files.delete(`demo/${folder}/${name}`); },
      async clear(folder) {
        if (p.failClear) throw new Error('busy');
        for (const k of [...files.keys()]) if (k.startsWith(`demo/${folder}/`)) files.delete(k);
      },
    },
    now: () => p.now, id: () => `id${++n}`, queue: createQueue(),
    link: () => net.link, online: async () => p.online,
    timer: { set: (run) => { p.tick = run; return 1; }, clear: () => { p.tick = () => {}; } },
  };
  const inFolder = (folder: string) => [...files.keys()].filter((k) => k.startsWith(`demo/${folder}/`));
  return { data, files, p, deps, inFolder };
}
const question = (id: string): Question => ({ id, kind: 'choice', text: 'Q', options: ['SECRET-YES', 'no'], correct: 'SECRET-YES', marks: 1, reviewed: true });
const draft = (o: Partial<LmsDraft> = {}): LmsDraft => ({
  id: 'd1', type: 'assignment', courseId: 'cs110-t', week: 14, title: 'New task', note: '', attachment: null, opens: T0, due: T0 + 3 * DAY, marks: 10,
  fileTypes: ['pdf'], allowLate: false, notify: false, group: null, minutes: null, questions: [], updatedAt: 0, ...o,
});
const quiz = (o: Partial<LmsDraft> = {}) => draft({ id: 'z1', type: 'quiz', fileTypes: [], minutes: 10, questions: [question('q1')], ...o });
const brief = { uri: 'picker/brief.pdf', name: 'My brief.pdf', size: 10 };
const pdf = [{ uri: 'picker/b.pdf', name: 'b.pdf', size: 10 }];

test('off by default; a started demo is still there after a restart, and its side is fixed', async () => {
  const { deps, data } = phone();
  assert.equal(await openDemo(deps, 'stu', Z), null);
  assert.equal(data.size, 0);
  await (await startDemo(deps, 'stu', Z, 'learn')).submit('it101-p1', pdf, 'op');
  const again = (await openDemo(deps, 'stu', Z))!;
  assert.equal((await again.item('it101-p1', 'learn')).status, 'submitted');
  assert.deepEqual((await startDemo(deps, 'stu', Z, 'teach')).views, ['learn']);
});

test('each side sees its own courses, with week, due count and nearest date', async () => {
  const { deps } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn'), t = await startDemo(deps, 'tea', Z, 'teach');
  const mine = await s.courses('learn');
  assert.equal(mine.length, 6);
  assert.deepEqual(mine.map((c) => c.dueCount), [1, 1, 0, 0, 0, 1]);
  assert.ok(mine.every((c) => c.week === 14 && c.students === null));
  assert.equal(mine[0].nextDue, (await s.item('cs110-t-q1', 'learn')).due);
  assert.deepEqual((await t.courses('teach')).map((c) => c.students), [42, 42, 48]);
  assert.equal((await t.item('cs110-t-a1', 'teach')).submission, null);
  const { weeks } = await s.course('cs110-t', 'learn');
  assert.deepEqual(weeks.map((w) => w.n), Array.from({ length: 16 }, (_, i) => i));
  await assert.rejects(s.courses('teach'));
  await assert.rejects(t.item('cs110-t-a1', 'learn'));
  await assert.rejects(t.course('ph120', 'teach'));
});

test('the loop: published work reaches a student account that started on another day, in the right week', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  p.now = T0 + 2 * DAY; // same week, another day
  await t.publish(draft({ attachment: brief, notify: true, due: p.now + 3 * DAY }), 'op1');
  await t.saveDraft(draft({ id: 'later' }));
  const s = await startDemo(deps, 'stu', Z, 'learn');
  const { weeks } = await s.course('cs110-t', 'learn');
  const got = weeks[14].items.find((i) => i.id === 'd1')!;
  assert.equal(got.status, 'todo');
  assert.match(got.attachment!.uri, /^demo\/shared\/id\d+-My-brief\.pdf$/);
  assert.ok(weeks[0].items.some((i) => i.title === 'New: New task'));
  // A week later a new account moves the phone's start: the item is now last week's, with its real dates.
  p.now = T0 + 7 * DAY;
  const later = await startDemo(deps, 'new', Z, 'learn');
  const moved = await later.course('cs110-t', 'learn');
  assert.equal(moved.course.week, 14);
  assert.equal(moved.weeks[13].items.find((i) => i.id === 'd1')!.due, got.due);
  // The first accounts follow the same start when they open again, and so do their drafts.
  const back = (await openDemo(deps, 'stu', Z))!;
  assert.ok((await back.course('cs110-t', 'learn')).weeks[13].items.some((i) => i.id === 'd1'));
  assert.equal((await (await openDemo(deps, 'tea', Z))!.drafts())[0].week, 13);
});

test('a student never receives answers, drafts, other accounts\' work or another group\'s project', async () => {
  const { deps, data } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.publish(quiz(), 'op1');
  await t.publish(draft({ id: 'b', type: 'project', group: 'Group B', title: 'HIDDEN-B', notify: true }), 'op2');
  await t.saveDraft(draft({ id: 'dd', title: 'HIDDEN-DRAFT' }));
  const other = await startDemo(deps, 'other', Z, 'learn');
  await other.submit('it101-p1', [{ ...pdf[0], name: 'HIDDEN-FILE.pdf' }], 'x');
  const a = await other.startAttempt('z1');
  await other.saveAnswers(a.id, { q1: 'HIDDEN-ANSWER' });
  const s = await startDemo(deps, 'stu', Z, 'learn');
  assert.equal(await s.attempt('z1'), null);
  assert.equal((await s.item('it101-p1', 'learn')).submission, null);
  const seen: unknown[] = [await s.recent(), await s.drafts(), await s.startAttempt('z1'), await s.attempt('z1'), await s.startAttempt('cs110-t-q1')];
  for (const c of await s.courses('learn')) seen.push(c, await s.course(c.id, 'learn'), await s.groups(c.id));
  seen.push(await s.item('z1', 'learn'));
  const text = JSON.stringify(seen);
  assert.ok(text.includes('SECRET-YES'), 'the option itself is shown');
  for (const bad of ['"correct"', '"reviewed"', 'HIDDEN']) assert.ok(!text.includes(bad), bad);
  for (const call of [() => s.item('b', 'learn'), () => s.item('dd', 'learn'), () => s.suggestQuestions('cs110-t', 14),
    () => s.publish(draft(), 'o'), () => s.saveDraft(draft()), () => s.deleteDraft('dd')]) {
    await assert.rejects(call);
  }
  // Nor is any answer stored with the student's data or held by the source.
  assert.ok(!data.get(ownKey('stu'))!.includes('"correct"'));
  const held = JSON.stringify((s as unknown as { state: unknown }).state);
  assert.ok(held.includes('"correct":""') && !/"correct":"[^"]/.test(held));
});

test('double submit and double publish change nothing; a published draft does not come back', async () => {
  const { deps, p } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn'), t = await startDemo(deps, 'tea', Z, 'teach');
  await Promise.all([s.submit('it101-p1', pdf, 'op'), s.submit('it101-p1', pdf, 'op')]);
  p.now += MIN;
  await s.submit('it101-p1', pdf, 'op');
  assert.equal((await s.item('it101-p1', 'learn')).submission!.at, T0);
  await t.saveDraft(draft({ attachment: brief }));
  await Promise.all([t.publish(draft({ attachment: brief }), 'a'), t.publish(draft({ attachment: brief }), 'a')]);
  await t.publish(draft({ attachment: brief }), 'b');
  await t.saveDraft(draft()); // a late autosave
  assert.deepEqual(await t.drafts(), []);
  assert.equal((await t.recent()).filter((i) => i.id === 'd1').length, 1);
  assert.equal((await t.recent())[0].id, 'd1');
});

test('refused work says why', async () => {
  const { deps } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn'), t = await startDemo(deps, 'tea', Z, 'teach');
  await assert.rejects(s.submit('it101-p1', [{ uri: 'a', name: 'a.exe', size: 1 }], '1'), /files are accepted/);
  await assert.rejects(s.submit('ph120-a1', pdf, '2'), /cannot be submitted/);
  await assert.rejects(s.startAttempt('ph120-q1'), /not open/);
  await assert.rejects(t.publish(draft({ title: '' }), '3'), /Add a title/);
  await assert.rejects(t.publish(draft({ courseId: 'ph120' }), '4'), /your classes/);
  await assert.rejects(t.publish(quiz({ questions: [{ ...question('q'), reviewed: false }] }), '5'), /Review/);
});

test('a quiz that allows late work leaves both due counts after its due time', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.publish(quiz({ allowLate: true, due: T0 + DAY }), 'a');
  const s = await startDemo(deps, 'stu', Z, 'learn');
  const counts = async () => [(await s.courses('learn'))[0].dueCount, (await t.courses('teach'))[0].dueCount];
  p.now = T0 + DAY;
  assert.deepEqual(await counts(), [2, 2]); // with the seeded quiz
  p.now++;
  assert.deepEqual(await counts(), [1, 1]);
});

test('submitting on a full phone changes nothing, and the same operation can be tried again', async () => {
  const { deps, p } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn'), files = [{ uri: 'a', name: 'a.pdf', size: 5 }];
  let fail = true;
  p.failSet = () => fail;
  await assert.rejects(s.submit('it101-p1', files, 'op'), /Free some space/);
  assert.equal((await s.item('it101-p1', 'learn')).submission, null);
  fail = false;
  await s.submit('it101-p1', files, 'op');
  const at = (await s.item('it101-p1', 'learn')).submission!.at;
  p.now += 1000;
  await s.submit('it101-p1', files, 'op');
  assert.equal((await s.item('it101-p1', 'learn')).submission!.at, at);
});

test('quiz: a failed save keeps the answers saved before, and the time ends without a write', async () => {
  const { deps, p } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn'), a = await s.startAttempt('cs110-t-q1');
  await s.saveAnswers(a.id, { 'cs110-t-q1-1': '0' });
  p.failSet = () => true;
  await assert.rejects(s.saveAnswers(a.id, { 'cs110-t-q1-1': '1' }), /Free some space/);
  assert.equal((await s.attempt('cs110-t-q1'))!.answers['cs110-t-q1-1'], '0');
  p.now = a.endsAt + 1;
  await assert.rejects(s.finishAttempt(a.id));
  const done = (await (await openDemo(deps, 'stu', Z))!.attempt('cs110-t-q1'))!;
  assert.deepEqual([done.finishedAt, done.answers], [a.endsAt, { 'cs110-t-q1-1': '0' }]);
});

test('quiz: continues, refuses late answers, and counts as finished after its time', async () => {
  const { deps, p } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn');
  const a = await s.startAttempt('cs110-t-q1');
  p.now = a.endsAt;
  await s.saveAnswers(a.id, { 'cs110-t-q1-1': '0' });
  const again = (await openDemo(deps, 'stu', Z))!;
  assert.equal((await again.startAttempt('cs110-t-q1')).id, a.id);
  p.now = a.endsAt + 1;
  await assert.rejects(again.saveAnswers(a.id, { 'cs110-t-q1-1': '1' }), /ended/);
  const done = (await again.attempt('cs110-t-q1'))!;
  assert.equal(done.finishedAt, a.endsAt);
  assert.equal(done.answers['cs110-t-q1-1'], '0');
  await again.finishAttempt(a.id);
  await again.finishAttempt(a.id);
  assert.equal((await again.item('cs110-t-q1', 'learn')).status, 'submitted');
});

test('a failed save changes nothing, tells nobody, and does not block the next one', async () => {
  const { deps, p, data, inFolder } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  let told = 0;
  t.subscribe(() => { assert.ok(data.get(ownKey('tea'))!.includes('"drafts":[{'), 'told only after saving'); told++; });
  let fail = true;
  p.failSet = () => fail;
  const results = await Promise.allSettled([t.saveDraft(draft({ attachment: brief })), t.publish(draft({ attachment: brief }), 'x')]);
  assert.deepEqual(results.map((r) => r.status), ['rejected', 'rejected']);
  assert.equal(told, 0);
  assert.deepEqual([...inFolder('tea'), ...inFolder('shared')], []);
  fail = false;
  await t.saveDraft(draft({ attachment: brief }));
  assert.equal(told, 1);
  assert.equal((await t.drafts()).length, 1);
});

test('publishing is safe when only the second write fails', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.saveDraft(draft());
  p.failSet = (k) => k === ownKey('tea');
  assert.equal((await t.publish(draft(), 'x')).id, 'd1');
  p.failSet = null;
  const again = (await openDemo(deps, 'tea', Z))!;
  assert.deepEqual(await again.drafts(), []);
  await again.publish(draft(), 'y');
  assert.equal((await again.recent()).filter((i) => i.id === 'd1').length, 1);
});

test('attachments are copied once per pick, and replaced or deleted copies go away', async () => {
  const { deps, inFolder } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.saveDraft(draft({ attachment: brief }));
  await t.saveDraft(draft({ attachment: brief, title: 'x' }));
  assert.equal(inFolder('tea').length, 1);
  await t.saveDraft(draft({ attachment: (await t.drafts())[0].attachment }));
  assert.equal(inFolder('tea').length, 1);
  await t.saveDraft(draft({ attachment: pdf[0] }));
  assert.equal(inFolder('tea').length, 1);
  assert.match(inFolder('tea')[0], /-b\.pdf$/);
  await t.deleteDraft('d1');
  assert.deepEqual(inFolder('tea'), []);
  await t.saveDraft(draft({ attachment: brief }));
  await t.publish(draft({ attachment: brief }), 'p');
  assert.deepEqual([inFolder('tea').length, inFolder('shared').length], [0, 1]);
  await assert.rejects(t.saveDraft(draft({ id: 'd9', attachment: { uri: 'gone', name: 'g.pdf', size: 1 } })), /Choose it again/);
});

test('downloads survive a restart and leave no temporary files', async () => {
  const { deps, files, inFolder, p } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn'), id = 'cs110-t-w14-slides';
  p.failSet = () => true;
  await assert.rejects(s.download(id));
  assert.equal(inFolder('stu').length, 0);
  p.failSet = null;
  await s.download(id);
  await s.download(id);
  assert.equal(inFolder('stu').length, 1);
  assert.equal((await (await openDemo(deps, 'stu', Z))!.item(id, 'learn')).file!.downloaded, true);
  assert.ok(![...files.keys()].some((k) => k.startsWith('cache/')));
  assert.match(files.get(await s.pdf(id))!, /Creating an array/);
  await s.removeDownload(id);
  assert.equal(inFolder('stu').length, 0);
  assert.equal((await s.item(id, 'learn')).file!.downloaded, false);
});

test('every item and course id is refused when its course is not on this side', async () => {
  const { deps, data } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  const teacher: Record<string, () => Promise<unknown>> = {
    item: () => t.item('ph120-a1', 'teach'), course: () => t.course('ph120', 'teach'), groups: () => t.groups('ph120'),
    suggestQuestions: () => t.suggestQuestions('ph120', 14), pdf: () => t.pdf('ph120-w14-slides'), download: () => t.download('ph120-w14-slides'),
    removeDownload: () => t.removeDownload('ph120-w14-slides'), saveDraft: () => t.saveDraft(draft({ courseId: 'ph120' })),
    publish: () => t.publish(draft({ courseId: 'ph120' }), 'p'), submit: () => t.submit('ph120-a1', pdf, 's'),
    startAttempt: () => t.startAttempt('ph120-q1'), attempt: () => t.attempt('ph120-q1'),
  };
  for (const [name, call] of Object.entries(teacher)) await assert.rejects(call, /not available|your classes/, `teacher ${name}`);
  assert.ok((await t.recent()).every((i) => ['cs110-t', 'cs110-l', 'it101'].includes(i.courseId)));
  await t.saveDraft(draft({ courseId: '' })); // no class chosen yet
  // Every seeded course is on the student side, so use one that is on neither.
  await t.publish(draft({ id: 'w' }), 'w');
  await t.publish(quiz(), 'z');
  const doc = JSON.parse(data.get(SHARED_KEY)!);
  for (const e of doc.entries) e.item.courseId = 'elsewhere';
  data.set(SHARED_KEY, JSON.stringify(doc));
  const s = await startDemo(deps, 'stu', Z, 'learn');
  const student: Record<string, () => Promise<unknown>> = {
    item: () => s.item('w', 'learn'), course: () => s.course('elsewhere', 'learn'), groups: () => s.groups('elsewhere'), pdf: () => s.pdf('w'),
    download: () => s.download('w'), removeDownload: () => s.removeDownload('w'), submit: () => s.submit('w', pdf, 's'),
    startAttempt: () => s.startAttempt('z1'), attempt: () => s.attempt('z1'),
  };
  for (const [name, call] of Object.entries(student)) await assert.rejects(call, /not available/, `student ${name}`);
});

test('the chosen side survives sign-out, and only Remove demo clears it', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.saveDraft(draft());
  t.close();
  await forgetDemo(deps, 'tea', false); // sign-out
  const back = (await openDemo(deps, 'tea', Z))!;
  assert.deepEqual(back.views, ['teach']);
  assert.deepEqual(await back.drafts(), []);
  await back.reset();
  await forgetDemo(deps, 'tea', false);
  assert.deepEqual((await startDemo(deps, 'tea', Z, 'learn')).views, ['teach']);
  assert.equal(await openDemo(deps, 'someone', Z), null);
  await (await openDemo(deps, 'tea', Z))!.remove();
  assert.equal(await openDemo(deps, 'tea', Z), null);
  // A start that failed has not chosen a side.
  p.failSet = (k) => k === ownKey('tea');
  await assert.rejects(startDemo(deps, 'tea', Z, 'teach'));
  p.failSet = null;
  assert.equal(await openDemo(deps, 'tea', Z), null);
  assert.deepEqual((await startDemo(deps, 'tea', Z, 'learn')).views, ['learn']);
});

test('a student reset in the same week moves no dates for anyone', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.publish(draft({ week: 13 }), 'a');
  const s = await startDemo(deps, 'stu', Z, 'learn'), due = (await s.item('it101-p1', 'learn')).due;
  p.now = T0 + 2 * DAY;
  await s.reset();
  assert.equal(parseShared(await deps.storage.get(SHARED_KEY))!.startedAt, T0);
  assert.equal((await s.item('it101-p1', 'learn')).due, due);
  assert.equal((await (await openDemo(deps, 'tea', Z))!.item('d1', 'teach')).week, 13);
  p.now = T0 + 7 * DAY; // a new week: the start moves, and the item is one week further back
  await s.reset();
  assert.equal(parseShared(await deps.storage.get(SHARED_KEY))!.startedAt, p.now);
  const moved = await (await openDemo(deps, 'tea', Z))!.item('d1', 'teach');
  assert.deepEqual([moved.week, moved.due], [12, T0 + 3 * DAY]);
});

test('a teacher reset dates the demo from now for everyone, and keeps other teachers\' items as they are', async () => {
  const { deps, p } = phone();
  const t1 = await startDemo(deps, 't1', Z, 'teach'), t2 = await startDemo(deps, 't2', Z, 'teach');
  await t2.publish(draft({ id: 'd2' }), 'b');
  await startDemo(deps, 'stu', Z, 'learn');
  p.now = T0 + 2 * DAY; // Friday of the same week: the lab task would already be close to due
  await t1.reset();
  const seen = async () => {
    const s = (await openDemo(deps, 'stu', Z))!, { course, weeks } = await s.course('cs110-t', 'learn');
    const found = weeks.find((w) => w.items.some((i) => i.id === 'd2'))!;
    return { lab: (await s.item('cs110-l-a1', 'learn')).due, now: course.week, start: found.start, n: found.n, due: found.items.find((i) => i.id === 'd2')!.due };
  };
  assert.equal(parseShared(await deps.storage.get(SHARED_KEY))!.startedAt, p.now);
  const friday = await seen();
  assert.deepEqual(friday, { lab: Date.parse('2026-12-14T19:00:00Z'), now: 14, start: '2026-12-07', n: 14, due: T0 + 3 * DAY });
  p.now = T0 + 7 * DAY; // next week: the same calendar week is now number 13
  await t1.reset();
  assert.deepEqual(await seen(), { lab: Date.parse('2026-12-19T19:00:00Z'), now: 14, start: '2026-12-07', n: 13, due: T0 + 3 * DAY });
});

test('reset: a teacher clears what that account published, a student only their own work', async () => {
  const { deps, p, inFolder } = phone();
  const t1 = await startDemo(deps, 't1', Z, 'teach'), t2 = await startDemo(deps, 't2', Z, 'teach');
  await t1.publish(draft({ attachment: brief }), 'a');
  await t2.publish(draft({ id: 'd2', attachment: brief }), 'b');
  assert.ok(!(await t2.recent()).some((i) => i.id === 'd1'));
  const s = await startDemo(deps, 'stu', Z, 'learn');
  await s.submit('it101-p1', pdf, 'c');
  p.now += 7 * DAY;
  let told = 0;
  s.subscribe(() => { told++; });
  await s.reset();
  assert.equal(told, 1);
  assert.equal((await s.item('it101-p1', 'learn')).submission, null);
  const { course, weeks } = await s.course('cs110-t', 'learn');
  assert.equal(course.week, 14);
  assert.deepEqual(weeks[13].items.filter((i) => i.id.length === 2).map((i) => i.id), ['d1', 'd2']);
  await t1.reset();
  assert.deepEqual(t1.views, ['teach']);
  assert.deepEqual(parseShared(await deps.storage.get(SHARED_KEY))!.entries.map((e) => e.item.id), ['d2']);
  assert.equal(inFolder('shared').length, 1);
});

test('remove deletes the document and the folder, and nothing waiting brings them back', async () => {
  const { deps, p, data, inFolder } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.saveDraft(draft({ attachment: brief }));
  p.failClear = true;
  await assert.rejects(t.remove());
  assert.ok(data.has(ownKey('tea')));
  p.failClear = false;
  const [gone, late] = await Promise.allSettled([t.remove(), t.saveDraft(draft({ id: 'late' }))]);
  assert.deepEqual([gone.status, late.status], ['fulfilled', 'rejected']);
  assert.equal(data.has(ownKey('tea')), false);
  assert.deepEqual(inFolder('tea'), []);
  assert.equal(await openDemo(deps, 'tea', Z), null);
});

test('sign-out leaves published work; account deletion takes it out', async () => {
  const { deps, data, inFolder } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  await t.publish(quiz({ attachment: brief }), 'a');
  t.close();
  await forgetDemo(deps, 'tea', false);
  assert.equal(data.has(ownKey('tea')), false);
  const s = await startDemo(deps, 'stu', Z, 'learn');
  assert.equal((await s.item('z1', 'learn')).status, 'todo');
  await forgetDemo(deps, 'tea', true);
  assert.deepEqual(inFolder('shared'), []);
  await assert.rejects((await openDemo(deps, 'stu', Z))!.item('z1', 'learn'));
});

test('after the account changes nothing is written, returned or announced', async () => {
  const { deps, p, data } = phone();
  const s = await startDemo(deps, 'stu', Z, 'learn');
  let told = 0;
  s.subscribe(() => { told++; });
  p.beforeSet = () => { p.beforeSet = null; s.close(); }; // closes while the save is running
  await assert.rejects(s.submit('it101-p1', pdf, 'a'), /account changed/);
  const saved = data.get(ownKey('stu'));
  await assert.rejects(s.submit('cs110-l-a1', pdf, 'b'), /account changed/);
  await assert.rejects(s.courses('learn'), /account changed/);
  assert.equal(data.get(ownKey('stu')), saved);
  assert.equal(told, 0);
});

test('one corrupt document does not disable the other', async () => {
  for (const bad of ['{', '[]', '{"version":2}', 'null']) {
    const { deps, data, files, inFolder } = phone();
    const t = await startDemo(deps, 'tea', Z, 'teach');
    await t.publish(draft({ attachment: brief }), 'a');
    const s = await startDemo(deps, 'stu', Z, 'learn');
    await s.submit('d1', pdf, 'b');
    const shared = data.get(SHARED_KEY)!;
    data.set(SHARED_KEY, bad);
    const own = (await openDemo(deps, 'stu', Z))!;
    assert.equal((await own.courses('learn')).length, 6);
    await own.submit('it101-p1', pdf, 'c');
    await (await openDemo(deps, 'tea', Z))!.publish(draft({ id: 'd2' }), 'd'); // and publishing repairs it
    assert.equal(parseShared(data.get(SHARED_KEY)!)!.entries.length, 1);
    assert.deepEqual(inFolder('shared'), []); // the lost item's file went too
    data.set(SHARED_KEY, shared);
    data.set(ownKey('stu'), bad);
    files.set('demo/stu/lost.pdf', 'x');
    assert.equal((await (await openDemo(deps, 'stu', Z))!.item('d1', 'learn')).status, 'todo'); // empty, on the same side
    assert.deepEqual(inFolder('stu'), []);
  }
});

test('one bad entry in the shared document is dropped and the rest are kept', async () => {
  const { deps, data } = phone();
  await (await startDemo(deps, 'tea', Z, 'teach')).publish(draft(), 'a');
  const doc = JSON.parse(data.get(SHARED_KEY)!);
  assert.equal(doc.entries[0].owner, 'tea');
  doc.entries.push({ owner: 'tea', item: { id: 'bad' }, questions: [] }, null, { ...doc.entries[0], owner: '' },
    { ...doc.entries[0], item: { ...doc.entries[0].item, id: 'x', published: 'draft' } });
  assert.deepEqual(parseShared(JSON.stringify(doc))!.entries.map((e) => e.item.id), ['d1']);
});

test('slides become safe HTML, and file names are clean', () => {
  assert.equal(escapeHtml(`<b a="1">&'`), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;');
  const html = pagesHtml('<t>', [{ title: '<script>x</script>', lines: ['a < b & c'], code: ['if (a < b)', '  x = 1;'], after: ['done'] }]);
  assert.ok(html.includes('<pre>if (a &lt; b)\n  x = 1;</pre><p>done</p>'));
  assert.ok(!html.includes('<script>') && html.includes('a &lt; b &amp; c') && html.includes('1 of 1'));
  assert.equal(safeName('../../etc/pass wd.pdf'), 'etc-pass-wd.pdf');
  assert.equal(safeName('///'), 'file');
  assert.equal(safeName('رپورٹ 1.pdf'), 'رپورٹ-1.pdf');
  assert.ok(safeName(`${'a'.repeat(300)}.pdf`).length === 80 && safeName(`${'a'.repeat(300)}.pdf`).endsWith('.pdf'));
});

test('a course counts as due exactly what "Due next" can show, also for work without a date', async () => {
  const { deps, data } = phone();
  await startDemo(deps, 'tea', Z, 'teach').then((t) => t.publish(draft({ id: 'undated', courseId: 'it101', due: T0 + DAY }), 'op'));
  const doc = parseShared(data.get(SHARED_KEY)!)!;
  data.set(SHARED_KEY, JSON.stringify({ ...doc, entries: doc.entries.map((e) => ({ ...e, item: { ...e.item, due: null } })) }));
  const s = await startDemo(deps, 'stu', Z, 'learn');
  for (const c of await s.courses('learn')) {
    const items = (await s.course(c.id, 'learn')).weeks.flatMap((w) => w.items);
    assert.equal(c.dueCount, items.filter(isDue).length, c.id);
    assert.equal(c.nextDue, dueNext(items, T0)?.due ?? null, c.id);
  }
  const undated = await s.item('undated', 'learn');
  assert.deepEqual([undated.status, isDue(undated)], ['todo', false]);
});

test('a shared PDF stays for the app that receives it, and is cleared later', async () => {
  const { deps, files } = phone(), id = 'cs110-t-w14-slides', other = 'cs110-t-w13-slides';
  const s = await startDemo(deps, 'stu', Z, 'learn');
  const temporary = () => [...files.keys()].filter((k) => k.startsWith('cache/'));
  const sent: string[] = [], drop = (uri: string) => { files.delete(uri); };
  await sharePdf(() => s.pdf(id), async (uri) => { sent.push(uri); }, drop);
  assert.deepEqual(temporary(), sent);
  assert.match(sent[0], /\.pdf$/);
  // The next share clears the last one; a share that throws leaves nothing, even if deleting throws too.
  await sharePdf(() => s.pdf(other), async (uri) => { sent.push(uri); }, drop);
  assert.deepEqual(temporary(), [sent[1]]);
  await assert.rejects(sharePdf(() => s.pdf(id), async () => { throw new Error('no sheet'); }, drop), /no sheet/);
  assert.deepEqual(temporary(), []);
  await assert.rejects(sharePdf(() => s.pdf(id), async () => { throw new Error('no sheet'); }, () => { throw new Error('locked'); }), /no sheet/);
  // Opening, removing and signing out clear it.
  for (const end of [() => openDemo(deps, 'stu', Z), () => forgetDemo(deps, 'stu', false)]) {
    await s.pdf(id);
    assert.equal(temporary().length, 1);
    await end();
    assert.deepEqual(temporary(), []);
  }
  const again = (await openDemo(deps, 'stu', Z))!;
  await again.pdf(id);
  await again.remove();
  assert.deepEqual(temporary(), []);
});

test('sharing uses the downloaded file, and prints only when there is none', async () => {
  const { deps, files, p, inFolder } = phone(), id = 'cs110-t-w14-slides';
  const s = await startDemo(deps, 'stu', Z, 'learn');
  // Asking twice at the same moment makes one file.
  await Promise.all([s.download(id), s.download(id)]);
  assert.equal(p.prints, 1);
  files.set(inFolder('stu')[0], 'THE SAVED FILE');
  const uri = await s.pdf(id);
  assert.equal(files.get(uri), 'THE SAVED FILE');
  assert.match(uri, /Week-14-Arrays\.pdf$/);
  assert.equal(p.prints, 1);
  files.delete(inFolder('stu')[0]); // lost
  assert.match(files.get(await s.pdf(id))!, /Creating an array/);
  // A share while another deck is still being saved does not take its file away.
  let go = () => {};
  p.printing = new Promise((done) => { go = done; });
  const saving = s.download('cs110-t-w13-slides');
  p.printing = null;
  await s.pdf(id);
  go();
  await saving;
  assert.equal((await s.item('cs110-t-w13-slides', 'learn')).file!.downloaded, true);
  assert.deepEqual(['a/b', '???', 'x.PDF', '.pdf', 'n'.repeat(90)].map(pdfName), ['a-b.pdf', 'file.pdf', 'x.PDF', 'pdf.pdf', `${'n'.repeat(76)}.pdf`]);
});

test('a teacher\'s form reaches the student: status, due count, group and opening time, and drafts never do', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach'), s0 = await startDemo(deps, 'stu', Z, 'learn');
  const dueBefore = (await s0.courses('learn')).find((c) => c.id === 'it101')!.dueCount;
  const form = (id: string, o: Partial<LmsDraft>): LmsDraft => ({ ...newDraft({ id, type: 'project', week: 14, now: p.now, zone: Z }), courseId: 'it101', title: id, ...o });
  await t.saveDraft(form('draft', {}));
  for (const d of [form('for-a', { group: 'Group A', attachment: brief }), form('for-b', { group: 'Group B' }), form('later', { opens: T0 + DAY })]) await t.publish(finalDraft(d, p.now), `op-${d.id}`);
  const ids = async () => {
    const s = (await openDemo(deps, 'stu', Z))!;
    return { s, items: (await s.course('it101', 'learn')).weeks[14].items, due: (await s.courses('learn')).find((c) => c.id === 'it101')!.dueCount };
  };
  const first = await ids(), find = (id: string) => first.items.find((i) => i.id === id);
  assert.deepEqual([find('for-a')!.status, find('for-a')!.group, find('for-a')!.attachment!.name, find('later')!.status], ['todo', 'Group A', 'My brief.pdf', 'not-open']);
  assert.deepEqual([find('for-b'), find('draft')], [undefined, undefined]);
  assert.equal(first.due, dueBefore + 1);
  p.now = T0 + DAY;
  const then = await ids();
  assert.equal(then.items.find((i) => i.id === 'later')!.status, 'todo');
  assert.equal(then.due, dueBefore + 2);
  // The student hands in the work. The teacher's item stays as it was published: checking stays on the LMS website.
  await then.s.submit('for-a', pdf, 'sub');
  assert.equal((await then.s.item('for-a', 'learn')).status, 'submitted');
  const seen = (await (await openDemo(deps, 'tea', Z))!.recent()).find((i) => i.id === 'for-a')!;
  assert.deepEqual([seen.published, seen.submission], ['live', null]);
});

test('sample questions come from the week of the slides, can be published after a review, and reach the student without answers', async () => {
  const { deps } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  assert.deepEqual(await t.suggestQuestions('cs110-t', 12), []);
  const questions = await t.suggestQuestions('cs110-t', 14), form = { ...newDraft({ id: 'quiz', type: 'quiz', week: 14, now: T0, zone: Z }), courseId: 'cs110-t', title: 'Arrays', questions };
  await assert.rejects(t.publish(finalDraft(form, T0), 'op'), /Review every question/);
  await t.publish(finalDraft({ ...form, questions: questions.map((x) => ({ ...x, reviewed: true })) }, T0), 'op');
  const attempt = await (await startDemo(deps, 'stu', Z, 'learn')).startAttempt('quiz');
  assert.equal(attempt.questions.length, questions.length);
  assert.ok(attempt.questions.every((x) => !('correct' in x) && !('reviewed' in x)));
});

test('publishing on a full phone says so in plain words, and works when tried again', async () => {
  const { deps, p } = phone();
  const t = await startDemo(deps, 'tea', Z, 'teach');
  p.failSet = () => true;
  await assert.rejects(t.publish(draft(), 'op'), /could not be saved on your phone/);
  p.failSet = null;
  assert.equal((await t.publish(draft(), 'op')).id, 'd1');
});

// ---- the class code ----

const settle = async () => { for (let i = 0; i < 300; i++) await Promise.resolve(); };
/** A teacher's and a student's phone with one server. */
async function two() {
  const net = server(), t = phone(net), s = phone(net);
  const teacher = await startDemo(t.deps, 'tea', Z, 'teach'), student = await startDemo(s.deps, 'stu', Z, 'learn');
  teacher.classroom.active(true); student.classroom.active(true);
  await settle();
  const poll = async () => { t.p.tick(); await settle(); s.p.tick(); await settle(); };
  return { net, t, s, teacher, student, poll };
}

test('class code: what is published arrives on another phone, also later, and an idle teacher asks nothing', async () => {
  const { net, teacher, student, poll } = await two();
  const { code } = await teacher.classroom.state();
  assert.equal(code, '482913');
  await teacher.publish(quiz(), 'op1'); await settle();
  await assert.rejects(student.classroom.join('111111'), /No class has this code/);
  await assert.rejects(student.classroom.join('12'), /6 digits/);
  await student.classroom.join(code!);
  assert.equal((await student.item('z1', 'learn')).title, 'New task');
  assert.deepEqual(await student.classroom.state(), { code, fresh: 1, waiting: 0, ended: false, problem: null });
  await student.classroom.seen('z1');
  assert.equal((await student.classroom.state()).fresh, 0);
  await teacher.publish(draft(), 'op2'); await poll();
  assert.equal((await student.item('d1', 'learn')).status, 'todo');
  const attempt = await student.startAttempt('z1');
  assert.equal('correct' in attempt.questions[0], false);
  net.s.calls.length = 0; await poll(); await poll();
  assert.ok(net.s.calls.length === 2 && net.s.calls.every((c) => c.startsWith('read')), net.s.calls.join());
  await assert.rejects(teacher.classroom.join(code!), /not available/);
});
test('class code: without a connection nothing is lost, and publishing never fails', async () => {
  const { net, t, s, teacher, student, poll } = await two();
  await student.classroom.join('482913');
  t.p.online = false;
  await teacher.publish(draft(), 'op'); await settle();
  assert.equal((await teacher.classroom.state()).waiting, 1);
  // Closed and opened again, still offline.
  teacher.close();
  const again = (await openDemo(t.deps, 'tea', Z))!;
  again.classroom.active(true); await settle();
  assert.deepEqual([(await again.classroom.state()).waiting, (await again.classroom.state()).code], [1, '482913']);
  t.p.online = true; await poll();
  assert.equal((await again.classroom.state()).waiting, 0);
  assert.equal((await student.item('d1', 'learn')).id, 'd1');
  // The phone says online, but the server does not answer.
  net.s.down = true; await poll();
  await assert.rejects(student.classroom.join('482913'), /Couldn't reach the server/);
  assert.equal((await student.item('d1', 'learn')).id, 'd1');
  s.p.online = false;
  student.close();
  assert.equal((await (await openDemo(s.deps, 'stu', Z))!.item('d1', 'learn')).id, 'd1');
});
test('class code: scheduled work is nowhere until it opens', async () => {
  const { s, teacher, student } = await two();
  const before = (await student.courses('learn')).find((c) => c.id === 'cs110-t')!.dueCount;
  await teacher.publish(quiz({ opens: T0 + DAY, notify: true }), 'op'); await settle();
  await student.classroom.join('482913');
  await assert.rejects(student.item('z1', 'learn'), /not available/);
  await assert.rejects(student.item('z1-notice', 'learn'), /not available/);
  await assert.rejects(student.startAttempt('z1'), /not available/);
  assert.equal((await student.courses('learn')).find((c) => c.id === 'cs110-t')!.dueCount, before);
  s.p.now = T0 + DAY;
  assert.equal((await student.item('z1', 'learn')).status, 'todo');
  assert.equal((await student.item('z1-notice', 'learn')).type, 'notice');
});
test('class code: leaving takes the items and the work on them, and nothing else', async () => {
  const { s, teacher, student } = await two();
  await teacher.publish(draft(), 'op'); await settle();
  await student.classroom.join('482913');
  await student.submit('d1', pdf, 'a'); await student.submit('it101-p1', pdf, 'b');
  s.p.online = false;
  await student.classroom.leave();
  await assert.rejects(student.item('d1', 'learn'), /not available/);
  assert.equal((await student.item('it101-p1', 'learn')).status, 'submitted');
  assert.doesNotMatch(s.data.get(ownKey('stu'))!, /"d1"/);
  assert.equal(s.data.has(joinedKey('stu')), false);
  assert.equal((await student.classroom.state()).code, null);
  s.p.online = true;
  await student.classroom.join('482913');
  assert.equal((await student.item('d1', 'learn')).status, 'todo');
});
test('class code: a teacher\'s Reset empties the class, also when it was offline; a student\'s Reset keeps the class', async () => {
  const { net, t, teacher, student, poll } = await two();
  await teacher.publish(draft(), 'op'); await settle();
  await student.classroom.join('482913');
  await student.submit('d1', pdf, 'a');
  await student.reset();
  assert.equal((await student.item('d1', 'learn')).status, 'todo');
  t.p.online = false;
  await teacher.reset(); await settle();
  assert.equal(net.s.items.length, 1);
  t.p.online = true; await poll();
  assert.equal(net.s.items.length, 0);
  await assert.rejects(student.item('d1', 'learn'), /not available/);
  assert.equal((await teacher.classroom.state()).code, '482913');
});
test('class code: Remove takes the items off the server, or the next teacher demo does', async () => {
  const { net, t, teacher } = await two();
  await teacher.publish(draft(), 'op'); await settle();
  await teacher.remove(); await settle();
  assert.equal(net.s.items.length, 0);
  const second = await startDemo(t.deps, 'tea', Z, 'teach');
  second.classroom.active(true); await settle();
  await second.publish(draft({ id: 'd2' }), 'op2'); await settle();
  net.s.down = true;
  await second.remove(); await settle();
  assert.equal(net.s.items.length, 1);
  net.s.down = false;
  (await startDemo(t.deps, 'tea', Z, 'teach')).classroom.active(true); await settle();
  assert.equal(net.s.items.length, 0);
});
test('class code: sign-out forgets the student\'s class and keeps the teacher\'s list; account deletion takes both', async () => {
  const { t, s, teacher, student } = await two();
  await teacher.publish(draft(), 'op'); await settle();
  await student.classroom.join('482913');
  await forgetDemo(s.deps, 'stu', false);
  assert.equal(s.data.has(joinedKey('stu')), false);
  await forgetDemo(t.deps, 'tea', false);
  assert.equal(t.data.has(outboxKey('tea')), true);
  await forgetDemo(t.deps, 'tea', true);
  assert.equal(t.data.has(outboxKey('tea')), false);
});
test('class code: an answer that arrives after the demo closed changes nothing', async () => {
  const { net, s, teacher, student } = await two();
  await student.classroom.join('482913');
  const saved = s.data.get(joinedKey('stu')), read = net.link.read;
  await teacher.publish(draft(), 'op'); await settle();
  let free = () => {};
  const gate = new Promise<void>((done) => { free = done; });
  net.link.read = async (code, since) => { await gate; return read(code, since); };
  s.p.tick(); await settle();
  student.close(); free(); await settle();
  assert.equal(s.data.get(joinedKey('stu')), saved);
  net.s.calls.length = 0; s.p.tick(); await settle();
  assert.deepEqual(net.s.calls, []);
});
test('class code: a refused item is named once and not sent again and again; a limit is respected', async () => {
  const { net, s, teacher, student, poll } = await two();
  net.s.refuse = 'd1';
  await teacher.publish(draft(), 'op'); await settle();
  assert.deepEqual([(await teacher.classroom.state()).problem, (await teacher.classroom.state()).waiting], ['New task: This could not be sent to students.', 0]);
  net.s.calls.length = 0; await poll();
  assert.deepEqual(net.s.calls, []);
  let asked = 0;
  net.link.read = async () => { asked++; return { status: 'limited', retryAt: s.p.now + 10 * MIN }; };
  for (let i = 0; i < 2; i++) await assert.rejects(student.classroom.join('482913'), /Too many wrong codes\. Try again in 10 minutes\./);
  assert.equal(asked, 1);
});
test('class code: an ended class says so and is not asked for again; the new code keeps the work', async () => {
  const { net, teacher, student, poll } = await two();
  await teacher.publish(draft(), 'op'); await settle();
  await student.classroom.join('482913');
  await student.submit('d1', pdf, 'a');
  net.expire(); await poll();
  assert.equal((await student.classroom.state()).ended, true);
  assert.equal((await student.item('d1', 'learn')).status, 'submitted');
  net.s.calls.length = 0; await poll();
  assert.deepEqual(net.s.calls, []);
  teacher.classroom.active(false); teacher.classroom.active(true); await settle(); // back to the front
  assert.equal((await teacher.classroom.state()).code, '482914');
  await student.classroom.join('482914');
  assert.equal((await student.item('d1', 'learn')).status, 'submitted');
  assert.equal((await student.classroom.state()).ended, false);
});

test('class code: "opens now" work shows at once on a phone whose clock is behind, in the right week', async () => {
  const { s, teacher, student } = await two();
  s.p.now = T0 - 5 * MIN;
  await teacher.publish(draft({ notify: true, due: T0 + 10 * DAY }), 'op'); await settle();
  await student.classroom.join('482913');
  assert.equal((await student.classroom.state()).fresh, 1);
  const item = await student.item('d1', 'learn');
  assert.deepEqual([item.status, item.week], ['todo', 14]);
  assert.equal((await student.item('d1-notice', 'learn')).type, 'notice');
  await student.submit('d1', pdf, 'a');
});
test('class code: scheduled work that opened before it could be sent shows at once too', async () => {
  const { s, t, teacher, student, poll } = await two();
  await student.classroom.join('482913');
  t.p.online = false;
  await teacher.publish(draft({ opens: T0 + MIN, notify: true }), 'op'); await settle();
  t.p.now = T0 + 2 * MIN; t.p.online = true; // the student's clock still says T0
  await poll();
  assert.equal((await student.item('d1', 'learn')).status, 'todo');
  assert.ok(await student.item('d1-notice', 'learn'));
  assert.equal(s.p.now, T0);
});
test('class code: Reset and Remove also clear items that another installation sent; nothing else does', async () => {
  const { net, t, teacher } = await two();
  await net.link.save({ ...net.s.items[0]?.item, id: 'old1' } as never);
  await teacher.publish(draft(), 'op'); await settle();
  assert.deepEqual(net.s.items.map((i) => i.item.id), ['old1', 'd1']); // normal use leaves the other phone's work alone
  t.p.online = false;
  await teacher.reset();
  await teacher.publish(draft({ id: 'd2' }), 'op2'); await settle();
  teacher.close(); // the mark is stored
  t.p.online = true;
  const again = (await openDemo(t.deps, 'tea', Z))!;
  again.classroom.active(true); await settle();
  assert.deepEqual(net.s.items.map((i) => i.item.id), ['d2']);
  // Done once: what another phone sends later stays.
  await net.link.save({ id: 'other' } as never);
  t.p.tick(); await settle();
  again.classroom.active(false); again.classroom.active(true); await settle();
  assert.deepEqual(net.s.items.map((i) => i.item.id), ['d2', 'other']);
  await again.remove(); await settle();
  assert.deepEqual(net.s.items, []);
});
test('class code: a Reset while something is being sent is not forgotten', async () => {
  const { net, t, teacher } = await two(), save = net.link.save;
  await save({ id: 'old1' } as never);
  let free = () => {};
  const gate = new Promise<void>((done) => { free = done; });
  net.link.save = async (i) => { await gate; return save(i); };
  await teacher.publish(draft(), 'op'); await settle();
  await teacher.reset();
  free(); await settle(); t.p.tick(); await settle();
  assert.deepEqual(net.s.items, []);
});
test('class code: a failed or corrupt read of the published work takes nothing off the server; Reset still does later', async () => {
  for (const broken of ['fails', 'corrupt']) {
    const { net, t, s, teacher, student, poll } = await two();
    await teacher.publish(draft(), 'op'); await settle();
    await student.classroom.join('482913');
    await student.submit('d1', pdf, 'a');
    teacher.close();
    const good = t.data.get(SHARED_KEY)!, get = t.deps.storage.get;
    if (broken === 'corrupt') t.data.set(SHARED_KEY, '{broken');
    else t.deps.storage.get = async (key) => { if (key === SHARED_KEY) throw new Error('read failed'); return get(key); };
    const bad = (await openDemo(t.deps, 'tea', Z))!;
    bad.classroom.active(true); await settle(); await poll();
    assert.deepEqual(net.s.items.map((i) => i.item.id), ['d1'], broken);
    assert.equal((await student.item('d1', 'learn')).status, 'submitted');
    // A new item after a corrupt document does not take the others away either.
    t.deps.storage.get = get;
    await bad.publish(draft({ id: 'd2' }), 'op2'); await settle();
    assert.deepEqual(net.s.items.map((i) => i.item.id), ['d1', 'd2'], broken);
    // Reset without a connection, then a failed read: nothing goes, and the mark stays.
    t.p.online = false; await bad.reset(); await settle(); bad.close(); t.p.online = true;
    t.deps.storage.get = async (key) => { if (key === SHARED_KEY) throw new Error('read failed'); return get(key); };
    const blind = (await openDemo(t.deps, 'tea', Z))!;
    blind.classroom.active(true); await settle();
    assert.equal(net.s.items.length, 2, broken);
    assert.match(t.data.get(outboxKey('tea'))!, /"clear":true/);
    blind.close(); t.deps.storage.get = get;
    const last = (await openDemo(t.deps, 'tea', Z))!;
    last.classroom.active(true); await settle();
    assert.deepEqual(net.s.items, [], broken);
    assert.ok(good && s.data);
  }
});
test('class code: a Reset while the answer of a send is being stored is not forgotten', async () => {
  const { net, t, teacher } = await two(), set = t.deps.storage.set;
  await net.link.save({ id: 'old1' } as never);
  // Writing takes a moment, and the writes may end in any order.
  let slow = 40;
  t.deps.storage.set = async (key, value) => {
    if (key === outboxKey('tea')) { const turns = slow; slow = 2; for (let i = 0; i < turns; i++) await Promise.resolve(); }
    return set(key, value);
  };
  await teacher.publish(draft(), 'op');
  await teacher.reset(); await settle(); t.p.tick(); await settle();
  assert.deepEqual(net.s.items, []);
});
test('class code: the student is told when the last check failed, until a good one', async () => {
  const { net, s, student, poll } = await two();
  await student.classroom.join('482913');
  const problem = async () => (await student.classroom.state()).problem;
  assert.equal(await problem(), null);
  s.p.online = false; await student.classroom.refresh();
  assert.equal(await problem(), 'Could not check for new work.');
  s.p.online = true; await settle(); await poll();
  assert.equal(await problem(), null);
  net.s.down = true; await poll();
  assert.equal(await problem(), 'Could not check for new work.');
  net.s.down = false; await poll();
  assert.equal(await problem(), null);
});
test('class code: the teacher can ask for one item whether it reached the class', async () => {
  const { net, t, teacher, poll } = await two(), state = async (id: string) => { const d = await teacher.classroom.delivery(id); return d.reason ?? d.state; };
  await teacher.publish(draft(), 'op');
  assert.equal(await state('d1'), 'sending');
  await settle();
  assert.equal(await state('d1'), 'sent');
  t.p.online = false; await teacher.publish(draft({ id: 'd2' }), 'op2'); await settle();
  assert.equal(await state('d2'), 'waiting');
  t.p.online = true; net.s.refuse = 'd2'; await poll();
  assert.equal(await state('d2'), 'This could not be sent to students.');
  await teacher.publish(draft({ id: 'd3' }), 'op3'); await settle(); // the refused one says nothing about this one
  assert.equal(await state('d3'), 'sent');
});

test('a new role hides the work of the other side, and changing back brings it back', async () => {
  const { deps, data } = phone();
  const teacher = await startDemo(deps, 'a', Z, 'teach');
  await teacher.saveDraft(draft({ id: 'mine' })); teacher.close();
  const student = (await switchDemo(deps, 'a', Z, 'learn'))!;
  assert.deepEqual([...student.views], ['learn']);
  assert.ok(data.has(hiddenKey('a', 'teach'))); student.close();
  assert.deepEqual([...(await openDemo(deps, 'a', Z))!.views], ['learn'], 'the next start opens the new side');
  const again = (await switchDemo(deps, 'a', Z, 'teach'))!;
  assert.deepEqual((await again.drafts()).map((d) => d.id), ['mine']);
  assert.equal(data.has(hiddenKey('a', 'teach')), false);
  await again.remove();
  assert.equal(data.has(ownKey('a')) || data.has(hiddenKey('a', 'learn')) || data.has(hiddenKey('a', 'teach')), false, 'Remove demo takes the hidden side too');
});
test('switching sides starts nothing after a sign-out, and a full phone keeps the side in use', async () => {
  const { deps, data, p } = phone();
  assert.equal(await switchDemo(deps, 'a', Z, 'learn'), null);
  const teacher = await startDemo(deps, 'a', Z, 'teach');
  await teacher.saveDraft(draft({ id: 'mine' })); teacher.close();
  p.failSet = () => true;
  await assert.rejects(switchDemo(deps, 'a', Z, 'learn'));
  p.failSet = null;
  assert.deepEqual((await (await openDemo(deps, 'a', Z))!.drafts()).map((d) => d.id), ['mine']);
  assert.equal(data.size > 0, true);
});
