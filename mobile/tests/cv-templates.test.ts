import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyCv, type Cv } from '../src/features/cv/model.ts';
import { ACCENTS, TEMPLATES, fileName, renderCv } from '../src/features/cv/templates/index.ts';
import { esc } from '../src/features/cv/templates/base.ts';

const PHOTO = 'data:image/jpeg;base64,/9j/AAAA';
const entry = (id: string, title: string, extra: Partial<Cv['education'][number]> = {}) => ({ id, title, subtitle: '', dates: '', location: '', bullets: [], ...extra });
function sample(): Cv {
  const cv = emptyCv('s', 'cv');
  return { ...cv, name: 'Ayesha Fernández', headline: 'BS Computer Science', email: 'ayesha@example.com', phone: '+92 300 1234567', location: 'Lahore', linkedin: 'https://www.linkedin.com/in/ayesha',
    summary: 'میں ایک طالب علم ہوں\nBuilds student apps.', education: [entry('e', 'BS Computer Science', { subtitle: 'FAST', dates: '2022 – 2026' })],
    experience: [entry('x', 'Intern', { subtitle: 'Acme', bullets: ['Built a planner', ''] })], skills: ['TypeScript', 'React Native'],
    languages: [{ id: 'l', name: 'Urdu', level: 'native' }], photo: { on: true, updatedAt: 1 } };
}
// Relative luminance contrast (WCAG).
function contrast(a: string, b: string) {
  const lum = (hex: string) => { const [r, g, bl] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('nine templates with the right filters', () => {
  assert.deepEqual(TEMPLATES.map(t => t.id), ['classic', 'header-band', 'dark-sidebar', 'soft-sidebar', 'timeline', 'accent-minimal', 'section-bars', 'framed', 'horizon']);
  assert.deepEqual(TEMPLATES.filter(t => t.photoSlot).map(t => t.id), ['header-band', 'dark-sidebar', 'soft-sidebar', 'timeline', 'horizon']);
  assert.deepEqual(TEMPLATES.filter(t => t.ats).map(t => t.id), ['classic', 'accent-minimal', 'section-bars']);
});

test('every accent pairing has at least 4.5:1 contrast', () => {
  for (const [id, a] of Object.entries(ACCENTS)) {
    assert.ok(contrast(a.fill, a.onFill) >= 4.5, `${id} fill`);
    assert.ok(contrast(a.heading, '#FFFFFF') >= 4.5, `${id} heading on white`);
    assert.ok(contrast(a.heading, a.soft) >= 4.5, `${id} heading on soft`);
    assert.ok(contrast('#1B1F2A', a.soft) >= 4.5, `${id} text on soft`);
    assert.ok(contrast(a.deep, '#FFFFFF') >= 4.5, `${id} white on deep`);
  }
});

for (const t of TEMPLATES) test(`${t.name}: content, escaping, photo and empty sections`, () => {
  const cv = sample();
  const { html } = renderCv({ ...cv, design: { template: t.id, accent: 'rust' } }, { photo: PHOTO });
  assert.ok(html.includes('Ayesha Fernández'));
  assert.ok(html.includes('میں ایک طالب علم ہوں'));
  assert.ok(html.includes('dir="auto"'));
  assert.ok(html.includes('2022 – 2026') && html.includes('Built a planner') && html.includes('Native'));
  assert.ok(html.includes(`src="${PHOTO}"`));
  assert.ok(html.includes('--fill:#A4471F'));
  assert.ok(html.includes('href="mailto:ayesha@example.com"') && html.includes('href="https://www.linkedin.com/in/ayesha"'));
  // Empty sections and empty bullets leave nothing behind.
  assert.ok(!html.includes('sec-projects') && !html.includes('sec-awards') && !html.includes('<li></li>'));
  // Photo off, or on without a picture, removes the slot.
  assert.ok(!renderCv({ ...cv, design: { template: t.id, accent: 'rust' }, photo: { on: false, updatedAt: 1 } }, { photo: PHOTO }).html.includes('<img'));
  assert.ok(!renderCv({ ...cv, design: { template: t.id, accent: 'rust' } }).html.includes('<img'));
  // Student text is escaped and cannot add markup or links.
  const bad = renderCv({ ...cv, design: { template: t.id, accent: 'forest' }, name: '<script>alert(1)</script>', website: 'javascript:alert(1)', experience: [entry('x', '<img src=x onerror=alert(1)>')] }).html;
  assert.ok(!bad.includes('<script>alert') && !bad.includes('<img src=x') && !bad.includes('href="javascript:'));
  // Placeholders only in the carousel.
  const blank = emptyCv('b');
  assert.ok(renderCv(blank, { template: t.id, placeholders: true }).html.includes('Your name'));
  assert.ok(!renderCv(blank, { template: t.id }).html.includes('Your name'));
});

test('kind decides which sections are drawn', () => {
  const cv = { ...sample(), certificates: [entry('c', 'AWS Cloud Practitioner')] };
  assert.ok(renderCv(cv).html.includes('AWS Cloud Practitioner'));
  const resume = { ...cv, kind: 'resume' as const };
  assert.ok(!renderCv(resume).html.includes('AWS Cloud Practitioner'));
  assert.ok(renderCv({ ...resume, extra: ['certificates'] }).html.includes('AWS Cloud Practitioner'));
  assert.ok(!renderCv(cv).html.includes('Available on request.'));
  assert.ok(renderCv({ ...cv, references: { ...cv.references, on: true } }).html.includes('Available on request.'));
});

test('entries without a location or dates have no stray separators', () => {
  const cv = { ...sample(), experience: [entry('x', 'Intern', { subtitle: 'Acme' })] };
  const html = renderCv(cv).html;
  assert.ok(html.includes('<div class="e-sub">Acme</div>'));
  assert.ok(!html.includes(' · </div>') && !html.includes('<span class="e-date"></span>'));
});

test('escaping and file names', () => {
  assert.equal(esc(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  assert.equal(fileName(sample()), 'Ayesha Fernández CV.pdf');
  assert.equal(fileName({ ...emptyCv('x'), name: 'A/B: C?' }), 'A B C Resume.pdf');
  assert.equal(fileName(emptyCv('x')), 'Untitled resume Resume.pdf');
});

test('the carousel sample fills empty parts only and is never the default', () => {
  const blank = emptyCv('b', 'cv');
  const full = renderCv({ ...blank, photo: { on: true, updatedAt: 1 } }, { template: 'dark-sidebar', sample: true }).html;
  assert.ok(full.includes('Zara Qureshi') && full.includes('Campus Bus Tracker') && full.includes('<img'));
  const mine = renderCv({ ...blank, name: 'Ali Raza' }, { sample: true }).html;
  assert.ok(mine.includes('Ali Raza') && !mine.includes('Zara Qureshi') && mine.includes('Campus Bus Tracker'));
  assert.ok(!renderCv(blank).html.includes('Zara Qureshi'));
  assert.deepEqual(TEMPLATES.map(t => t.name), ['Scholar', 'Banner', 'Midnight', 'Meadow', 'Pathway', 'Spotlight', 'Compass', 'Gallery', 'Horizon']);
});

test('new fields: GitHub, portfolio switch, education grade without location, project links and tech, certificate link', () => {
  const base = sample();
  const html = renderCv({ ...base, github: 'https://github.com/ayesha', website: 'https://ayesha.dev', portfolioOn: false,
    education: [{ ...entry('e', 'BS CS', { subtitle: 'FAST', location: 'Lahore' }), start: { y: 2022, m: 9 }, current: true, expected: { y: 2026, m: 6 }, grade: '3.6 / 4.0' }],
    projects: [{ ...entry('p', 'Bus Tracker'), tech: ['Flutter', 'Firebase'], live: { on: true, url: 'https://bus.app' }, repo: { on: false, url: 'https://github.com/x/y' } }],
    certificates: [{ ...entry('c', 'UX Basics', { subtitle: 'Coursera' }), start: { y: 2024, m: 3 }, link: { on: true, url: 'https://cert.example/1' } }] }).html;
  assert.ok(html.includes('github.com/ayesha') && !html.includes('ayesha.dev'));
  assert.ok(html.includes('Sep 2022 – Expected Jun 2026') && html.includes('CGPA / Grade: 3.6 / 4.0') && !html.includes('FAST · Lahore'));
  assert.ok(html.includes('Tech: Flutter, Firebase') && html.includes('href="https://bus.app"') && !html.includes('github.com/x/y'));
  assert.ok(html.includes('Mar 2024') && html.includes('href="https://cert.example/1"'));
  assert.ok(renderCv({ ...base, website: 'https://ayesha.dev', portfolioOn: true }).html.includes('ayesha.dev'));
});
