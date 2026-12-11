import test from 'node:test';
import assert from 'node:assert/strict';
import { blankCareer, parseCareer, saveStamp, type CareerApplication } from '../src/features/career/model.ts';
import { classifyInput, findDuplicate, hasJobText, indeedSearchUrl, jobText, normaliseLink, toDraft } from '../src/features/career/jobs.ts';

let n = 0;
const id = () => `a${++n}`;
const app = (over: Partial<CareerApplication> = {}): CareerApplication => ({ ...blankCareer(), id: id(), owner: 'u', createdAt: 0, updatedAt: 0, revision: 1, deleted: false, activity: [], ...over });

test('older career rows still parse, and the new fields are optional', () => {
  const old = { owner: 'u', applications: [{ ...blankCareer(), id: 'x', owner: 'u', createdAt: 1, updatedAt: 1, revision: 1, deleted: false, activity: [] }], pending: [] };
  const store = parseCareer(JSON.stringify(old), 'u');
  assert.equal(store.applications.length, 1);
  assert.equal(store.applications[0].deadline, undefined);
});

test('a status change is recorded on its own; other edits keep the status time', () => {
  const prior = app({ status: 'Saved', statusChangedAt: 100, updatedAt: 100 });
  const moved = saveStamp({ ...prior, status: 'Applied' }, prior, 500, false, id);
  assert.equal(moved.statusChangedAt, 500);
  assert.deepEqual(moved.activity.filter(a => a.kind === 'status').map(a => [a.from, a.to]), [['Saved', 'Applied']]);
  const edited = saveStamp({ ...prior, status: 'Saved' }, prior, 900, false, id);
  assert.equal(edited.statusChangedAt, 100);
  assert.equal(edited.activity.some(a => a.kind === 'status'), false);
  assert.equal(saveStamp({ status: 'Saved' }, undefined, 700, true, id).statusChangedAt, 700);
});

test('pasted input: the link is found, and Indeed or LinkedIn pages are never fetched', () => {
  const pasted = classifyInput('Junior Developer at Acme, Lahore. Apply: https://acme.pk/careers/42?utm_source=wa. React and SQL needed.');
  assert.equal(pasted.url, 'https://acme.pk/careers/42?utm_source=wa');
  assert.equal(pasted.host, 'acme.pk');
  assert.equal(pasted.blocked, false);
  assert.ok(pasted.text.startsWith('Junior Developer at Acme') && !pasted.text.includes('https://'));
  assert.equal(hasJobText(pasted), true);
  for (const link of ['https://www.indeed.com/viewjob?jk=1', 'https://pk.indeed.com/viewjob?jk=1', 'https://indeed.com.pk/x', 'https://www.linkedin.com/jobs/view/1', 'https://lnkd.in/abc']) assert.equal(classifyInput(link).blocked, true, link);
  assert.equal(classifyInput('https://notindeed.com/job').blocked, false);
  assert.equal(classifyInput('x'.repeat(20500)).cut, true);
  assert.equal(classifyInput('just a short line').url, null);
});

test('duplicates: same link (ignoring tracking) or same company and title', () => {
  const apps = [app({ company: 'Acme', title: 'Junior Developer', jobLink: 'https://Acme.pk/careers/42/' })];
  assert.ok(findDuplicate(apps, { jobLink: 'https://acme.pk/careers/42?utm_source=wa', company: '', title: '' }));
  assert.ok(findDuplicate(apps, { jobLink: '', company: ' acme ', title: 'junior  developer' }));
  assert.equal(findDuplicate(apps, { jobLink: '', company: 'Acme', title: 'Designer' }), null);
  assert.equal(findDuplicate([{ ...apps[0], deleted: true }], { jobLink: '', company: 'Acme', title: 'Junior Developer' }), null);
  assert.equal(normaliseLink('https://x.com/a/?gclid=1&id=5#top'), 'x.com/a?id=5');
});

test('extracted data is cleaned before it fills the form', () => {
  const { draft, aiFields } = toDraft({ company: ' Acme ', title: 'Intern', jobType: 'Gig', arrangement: 'Remote', deadline: '2026-13-40', skills: ['React', 'React', '', 5], description: 'x'.repeat(2000) }, 'https://acme.pk/1');
  assert.equal(draft.company, 'Acme');
  assert.equal(draft.jobType, 'Full-time'); // not in the app's list → left at the form default
  assert.equal(draft.arrangement, 'Remote');
  assert.equal(draft.deadline, '');
  assert.deepEqual(draft.skills, ['React']);
  assert.equal(draft.description.length, 1500);
  assert.equal(draft.status, 'Saved');
  assert.equal(draft.source, 'paste');
  assert.deepEqual(aiFields, ['company', 'title', 'arrangement', 'description', 'skills']);
});

test('Indeed search opens the normal website with the role and city', () => {
  assert.equal(indeedSearchUrl('React developer', 'Lahore'), 'https://pk.indeed.com/jobs?q=React+developer&l=Lahore');
  assert.equal(indeedSearchUrl('', ''), 'https://pk.indeed.com/jobs');
});

test('quiet saves (snoozing a nudge) add no history entry', () => {
  const prior = app({ status: 'Applied', activity: [{ id: 'x', text: 'Application created', createdAt: 1 }] });
  assert.equal(saveStamp({ ...prior, nudge: { done: true } }, prior, 2, false, id, true).activity.length, 1);
  assert.equal(saveStamp({ ...prior, status: 'Interview' }, prior, 2, false, id, true).activity.filter(a => a.kind === 'status').length, 1);
  assert.equal(saveStamp({ status: 'Saved' }, undefined, 2, false, id, true).activity.length, 1);
});

test('job text for AI holds the job only', () => {
  assert.equal(jobText({ title: 'Intern ', company: 'Acme', location: 'Lahore', description: 'Build apps.', skills: ['React'] }), 'Intern at Acme\nLahore\nBuild apps.\nSkills: React');
  assert.equal(jobText({ title: 'Intern', company: '', location: '', description: '' }), 'Intern');
});
