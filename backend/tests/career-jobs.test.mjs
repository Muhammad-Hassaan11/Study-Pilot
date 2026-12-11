import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMatch, checkUrl, cleanJob, cleanPrep, inCv, isBlockedHost, isPublicAddress, parseJobPage } from '../supabase/functions/_shared/career-jobs.ts';

test('only https links on public sites can be read; Indeed and LinkedIn never', () => {
  assert.equal(checkUrl('https://acme.pk/careers/42').hostname, 'acme.pk');
  for (const [link, message] of [
    ['http://acme.pk/job', /Only https/],
    ['https://www.indeed.com/viewjob?jk=1', /paste it instead/],
    ['https://pk.indeed.com/viewjob?jk=1', /paste it instead/],
    ['https://www.linkedin.com/jobs/view/1', /paste it instead/],
    ['https://lnkd.in/x', /paste it instead/],
    ['https://127.0.0.1/a', /could not be read/],
    ['https://10.0.0.5/a', /could not be read/],
    ['https://169.254.169.254/latest', /could not be read/],
    ['https://[::1]/a', /could not be read/],
    ['https://localhost/a', /could not be read/],
    ['https://acme.pk:8443/a', /could not be read/],
    ['https://user:pw@acme.pk/a', /could not be read/],
    ['not a link', /could not be read/],
  ]) assert.throws(() => checkUrl(link), message, link);
  assert.equal(isBlockedHost('notindeed.com'), false);
});

test('private, loopback, link-local and reserved addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '999.1.1.1'])
    assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '104.16.0.1', '2606:4700::1111', '::ffff:8.8.8.8']) assert.equal(isPublicAddress(ip), true, ip);
});

test('JobPosting JSON-LD and Open Graph are read from a page; nothing else', () => {
  const html = `<html><head><meta property="og:title" content="Junior Developer – Acme"><meta name="og:description" content="Join us &amp; build apps">
  <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"x"},{"@type":"JobPosting","title":"Junior Developer",
  "hiringOrganization":{"@type":"Organization","name":"Acme"},"description":"<p>Build <b>React</b> apps.</p><ul><li>SQL</li></ul>","employmentType":"INTERN",
  "validThrough":"2026-12-01T23:59","jobLocation":{"@type":"Place","address":{"addressLocality":"Lahore","addressCountry":"PK"}},
  "baseSalary":{"currency":"PKR","value":{"minValue":60000,"maxValue":80000,"unitText":"MONTH"}},"skills":"React, SQL"}]}</script></head><body>secret page text</body></html>`;
  const page = parseJobPage(html);
  assert.deepEqual(page.job, { company: 'Acme', title: 'Junior Developer', location: 'Lahore, PK', compensation: 'PKR 60000–80000 per month', arrangement: '', jobType: 'Internship', deadline: '2026-12-01', description: 'Build React apps.\nSQL', skills: ['React', 'SQL'] });
  assert.equal(page.title, 'Junior Developer – Acme');
  assert.equal(page.description, 'Join us & build apps');
  assert.ok(!JSON.stringify(page).includes('secret page text'));
  assert.deepEqual(parseJobPage('<html><script type="application/ld+json">{broken</script></html>'), { job: null, title: '', description: '' });
  assert.equal(parseJobPage('<script type="application/ld+json">{"@type":"JobPosting","title":"Dev","jobLocationType":"TELECOMMUTE"}</script>').job.location, 'Remote');
});

test('extracted jobs are re-checked: lists, lengths and dates', () => {
  const job = cleanJob({ company: ' Acme ', title: 'Intern', arrangement: 'Anywhere', jobType: 'Internship', deadline: 'next week', description: 'x'.repeat(3000), skills: ['React', 'React', 7, ''], compensation: 5 });
  assert.deepEqual({ ...job, description: job.description.length }, { company: 'Acme', title: 'Intern', location: '', compensation: '', arrangement: '', jobType: 'Internship', deadline: '', description: 1500, skills: ['React'] });
});

test('a CV match keeps only skills that are really in the CV', () => {
  const cv = 'Skills: React.js, SQL, C++\nProjects:\nBus Tracker\nTech: Flutter, Firebase';
  assert.ok(inCv('ReactJS', cv) && inCv('firebase', cv) && !inCv('Java', cv));
  assert.deepEqual(checkMatch({ have: ['React', 'Docker', 'SQL'], missing: ['Docker', 'sql', 'Kubernetes'], suggestions: ['Have you used Docker?', 1] }, cv),
    { have: ['React', 'SQL'], missing: ['Docker', 'Kubernetes'], suggestions: ['Have you used Docker?'] });
});

test('interview prep needs exactly eight questions', () => {
  const q = i => ({ question: `Question ${i}?`, tip: 'Be honest.' });
  assert.equal(cleanPrep({ questions: Array.from({ length: 10 }, (_, i) => q(i)) }).questions.length, 8);
  assert.throws(() => cleanPrep({ questions: [q(1), { question: '' }] }), /could not be prepared/);
});

test('job search input, cache keys and Jooble results are cleaned', async () => {
  const { cleanSearch, searchKey, normaliseJooble } = await import('../supabase/functions/_shared/career-jobs.ts');
  assert.deepEqual(cleanSearch({ keywords: ' React developer ', location: 'Lahore', page: 9 }), { keywords: 'React developer', location: 'Lahore', page: 1 });
  assert.throws(() => cleanSearch({ keywords: 'x' }), /Type a role/);
  assert.equal(searchKey({ keywords: 'React  Developer', location: 'LAHORE', page: 2 }), 'jooble|react developer|lahore|2');
  const result = normaliseJooble({ totalCount: 57, jobs: [
    { id: 123, title: '<b>React</b> Developer', company: 'Acme', location: 'Lahore', snippet: '&nbsp;Build <b>apps</b>...', salary: '60000 - 80000 PKR', type: 'Full-time', link: 'https://jooble.org/desc/123', updated: '2026-11-08T10:00:00' },
    { id: 4, title: 'Bad link', link: 'javascript:alert(1)' }, { id: 5, title: '', link: 'https://x.y' }, 'junk'] });
  assert.equal(result.total, 57);
  assert.deepEqual(result.jobs, [{ id: '123', title: 'React Developer', company: 'Acme', location: 'Lahore', snippet: 'Build apps...', salary: '60000 - 80000 PKR', type: 'Full-time', updated: '2026-11-08T10:00:00', url: 'https://jooble.org/desc/123', source: 'Jooble' }]);
  assert.deepEqual(normaliseJooble(null), { total: 0, jobs: [] });
});

test('job search tables apply and are closed to students', async () => {
  const { PGlite } = await import('@electric-sql/pglite');
  const { readFile } = await import('node:fs/promises');
  const db = new PGlite();
  try {
    await db.exec('create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);');
    await db.exec(await readFile(new URL('../supabase/migrations/202611090001_mobile_job_search.sql', import.meta.url), 'utf8'));
    await db.exec(`insert into public.mobile_job_search_cache(key,results) values('k','{"jobs":[]}')`);
    await assert.rejects(db.transaction(async tx => { await tx.exec('set local role authenticated'); await tx.query('select * from public.mobile_job_search_cache'); }), /permission denied/);
    await assert.rejects(db.transaction(async tx => { await tx.exec('set local role anon'); await tx.query('select * from public.mobile_job_search_log'); }), /permission denied/);
  } finally { await db.close(); }
});
