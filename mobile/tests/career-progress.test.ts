import test from 'node:test';
import assert from 'node:assert/strict';
import { blankCareer, type CareerApplication, type CareerStatus } from '../src/features/career/model.ts';
import { DAY, columns, dayOf, nudges, responseRate, snoozeUntil, weekStats } from '../src/features/career/progress.ts';

let n = 0;
const app = (over: Partial<CareerApplication> = {}): CareerApplication => ({ ...blankCareer(), id: `a${++n}`, owner: 'u', company: 'Acme', title: 'Intern', createdAt: 0, updatedAt: 0, revision: 1, deleted: false, activity: [], ...over });
// Wednesday 18 November 2026, noon local time.
const NOW = new Date(2026, 10, 18, 12).getTime();
const daysAgo = (d: number) => dayOf(NOW - d * DAY);

test('board columns follow the statuses; rejected and withdrawn are Closed; archived are hidden', () => {
  const apps = (['Saved', 'Applied', 'Interview', 'Rejected', 'Withdrawn'] as CareerStatus[]).map(status => app({ status }));
  const c = columns([...apps, app({ status: 'Offer', archived: true }), app({ status: 'Offer', deleted: true })]);
  assert.deepEqual(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.length])), { Saved: 1, Applied: 1, Assessment: 0, Interview: 1, Offer: 0, Closed: 2 });
});

test('follow-up nudge at 7 days in Applied, not at 6; snooze and done hide it', () => {
  const applied = (d: number, over: Partial<CareerApplication> = {}) => app({ status: 'Applied', applicationDate: daysAgo(d), statusChangedAt: NOW - d * DAY, ...over });
  assert.equal(nudges([applied(7)], NOW).length, 1);
  assert.equal(nudges([applied(6)], NOW).length, 0);
  assert.equal(nudges([applied(9, { nudge: { snoozedUntil: snoozeUntil(NOW) } })], NOW).length, 0);
  assert.equal(nudges([applied(9, { nudge: { snoozedUntil: NOW - 1 } })], NOW).length, 1);
  assert.equal(nudges([applied(9, { nudge: { done: true } })], NOW).length, 0);
  // A planned next step or a recent status change means nothing to chase yet.
  assert.equal(nudges([applied(9, { nextStep: { kind: 'Interview', title: '', at: new Date(NOW + DAY).toISOString(), location: '', reminderMinutes: null } })], NOW).length, 0);
  assert.equal(nudges([applied(9, { statusChangedAt: NOW - 2 * DAY })], NOW).length, 0);
  assert.equal(nudges([applied(7)], NOW)[0].text, 'No reply from Acme yet. Follow up?');
});

test('deadline nudges for Saved jobs closing within two days', () => {
  const saved = (d: number) => app({ status: 'Saved', deadline: dayOf(NOW + d * DAY) });
  assert.deepEqual(nudges([saved(0), saved(1), saved(2), saved(3), saved(-1)], NOW).map(x => x.text), ['Intern closes today.', 'Intern closes tomorrow.', `Intern closes on ${dayOf(NOW + 2 * DAY)}.`]);
});

test('weekly count runs Monday to Sunday', () => {
  const apps = [app({ status: 'Applied', applicationDate: '2026-11-16' }), app({ status: 'Interview', applicationDate: '2026-11-18' }), app({ status: 'Applied', applicationDate: '2026-11-15' }), app({ status: 'Saved' })];
  const w = weekStats(apps, NOW, 5);
  assert.deepEqual([w.applied, w.goal, w.reached, w.weekStart], [2, 5, false, '2026-11-16']);
  assert.equal(weekStats(apps, NOW, 2).reached, true);
  assert.equal(weekStats(apps, NOW, 99).goal, 30);
  // On Monday the week starts that day; the Sunday before belongs to last week.
  const monday = new Date(2026, 10, 16, 9).getTime();
  assert.equal(weekStats(apps, monday, 5).applied, 1);
  assert.equal(w.totals.Saved, 1);
});

test('response rate is hidden below three and counts past interviews', () => {
  assert.equal(responseRate([app({ status: 'Applied' }), app({ status: 'Offer' })]), null);
  const moved = (from: CareerStatus, to: CareerStatus) => ({ id: 's', text: '', createdAt: 1, kind: 'status' as const, from, to });
  const apps = [
    ...Array.from({ length: 6 }, () => app({ status: 'Applied' })),
    app({ status: 'Interview' }), app({ status: 'Offer' }),
    app({ status: 'Rejected', activity: [moved('Saved', 'Applied'), moved('Applied', 'Interview'), moved('Interview', 'Rejected')] }),
    app({ status: 'Withdrawn', activity: [moved('Saved', 'Withdrawn')] }),
    app({ status: 'Saved' }),
  ];
  assert.deepEqual(responseRate(apps), { left: 10, reached: 3, rate: 0.3 });
});
