import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyCv } from '../src/features/cv/model.ts';
import { checkMatch, cvText, inCv, normaliseSkill } from '../src/features/career/match.ts';

const cv = () => ({
  ...emptyCv('c', 'cv'), name: 'Ayesha Khan', email: 'ayesha@example.com', phone: '+92 300 1234567', linkedin: 'https://linkedin.com/in/ayesha', github: 'https://github.com/ayesha',
  headline: 'BS CS student', summary: 'Builds apps. Reach me at ayesha@example.com or 0300 1234567.', skills: ['React.js', 'SQL', 'C++'],
  photo: { on: true, updatedAt: 1 },
  projects: [{ id: 'p', title: 'Bus Tracker', subtitle: '', dates: '', location: '', bullets: ['Live map'], tech: ['Flutter', 'Firebase'], live: { on: true, url: 'https://bus.app' } }],
});

test('CV text for matching has no contact details, links or photo', () => {
  const text = cvText(cv());
  for (const bad of ['ayesha@example.com', '+92 300', '0300 1234567', 'linkedin.com', 'github.com', 'https://', 'Ayesha Khan', 'data:image']) assert.ok(!text.includes(bad), bad);
  assert.ok(text.includes('Skills: React.js, SQL, C++') && text.includes('Bus Tracker') && text.includes('Tech: Flutter, Firebase'));
});

test('skills are compared loosely: React.js, ReactJS and react are the same', () => {
  assert.equal(normaliseSkill('React.js'), 'react');
  assert.equal(normaliseSkill('ReactJS'), 'react');
  assert.equal(normaliseSkill(' Node.JS '), 'node');
  assert.equal(normaliseSkill('C++'), 'c++');
  const text = cvText(cv());
  assert.ok(inCv('react', text) && inCv('ReactJS', text) && inCv('c++', text) && inCv('firebase', text));
  assert.ok(!inCv('Java', text) && !inCv('Go', text));
});

test('a match keeps only skills that are really in the CV', () => {
  const text = cvText(cv());
  assert.deepEqual(checkMatch({ have: ['React', 'Docker', 'SQL'], missing: ['Docker', 'sql', 'Kubernetes'] }, text), { have: ['React', 'SQL'], missing: ['Docker', 'Kubernetes'] });
  assert.deepEqual(checkMatch({ have: 'nope', missing: null }, text), { have: [], missing: [] });
});
