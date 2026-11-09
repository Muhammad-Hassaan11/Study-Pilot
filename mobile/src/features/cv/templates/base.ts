import { LEVELS, entryDates, visibleSections, type Cv, type CvEntry, type CvSection } from '../model.ts';

// Shared pieces for the HTML templates. Templates are pure: Cv in, HTML string out.
// The same HTML is shown in the preview and printed to PDF, so what the student sees is what they get.

export type Accent = { name: string; fill: string; onFill: string; heading: string; soft: string; deep: string };
export type Ctx = { cv: Cv; photo: string | null; accent: Accent; placeholders: boolean };
// A template returns page shells and the blocks that flow into them. Each shell has a `.main`
// slot and may have a `.side` slot; the paginator moves blocks to a new page when a slot is full.
export type Parts = { css: string; first: string; next: string; main: string[]; side: string[] };

// One family everywhere (at most two fonts per CV): Calibri where the device has it, then metric-compatible
// Carlito, then the system sans (Roboto on Android). No serif or script fonts.
export const SANS = `Calibri, Carlito, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`;
export const SERIF = SANS;

export function esc(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// Plain text with line breaks kept.
export const text = (value: string) => esc(value.trim()).replace(/\n+/g, '<br>');
const join = (parts: string[], sep: string) => parts.filter(p => p.trim()).map(esc).join(sep);

export const TITLES: Record<Exclude<CvSection, 'personal' | 'custom'>, string> = {
  summary: 'Summary', education: 'Education', experience: 'Experience', projects: 'Projects', certificates: 'Certificates',
  awards: 'Awards', skills: 'Skills', languages: 'Languages', interests: 'Interests', references: 'References',
};

export function nameHtml(ctx: Ctx) {
  const name = ctx.cv.name.trim();
  return name ? esc(name) : ctx.placeholders ? '<span class="ph">Your name</span>' : '';
}
export function headlineHtml(ctx: Ctx) {
  const headline = ctx.cv.headline.trim();
  return headline ? esc(headline) : ctx.placeholders ? '<span class="ph">Your headline</span>' : '';
}
// The photo slot disappears completely when the photo is off or missing (FR-012).
export const photoHtml = (ctx: Ctx, cls: string) => ctx.cv.photo.on && ctx.photo ? `<img class="${cls}" src="${ctx.photo}" alt="">` : '';
export const hasPhoto = (ctx: Ctx) => !!(ctx.cv.photo.on && ctx.photo);

// Contact lines. Links only for email, phone and https addresses (FR-011).
export function contacts(cv: Cv) {
  const web = (v: string) => /^https:\/\//i.test(v.trim()) ? v.trim() : '';
  return [
    cv.email.trim() && { label: 'Email', text: cv.email.trim(), href: `mailto:${cv.email.trim()}` },
    cv.phone.trim() && { label: 'Phone', text: cv.phone.trim(), href: `tel:${cv.phone.replace(/[^\d+]/g, '')}` },
    cv.location.trim() && { label: 'Location', text: cv.location.trim(), href: '' },
    cv.linkedin.trim() && { label: 'LinkedIn', text: cv.linkedin.trim().replace(/^https?:\/\/(www\.)?/i, ''), href: web(cv.linkedin) },
    cv.github.trim() && { label: 'GitHub', text: cv.github.trim().replace(/^https?:\/\/(www\.)?/i, ''), href: web(cv.github) },
    cv.portfolioOn && cv.website.trim() && { label: 'Portfolio', text: cv.website.trim().replace(/^https?:\/\//i, ''), href: web(cv.website) },
  ].filter(Boolean) as { label: string; text: string; href: string }[];
}
export const contactLink = (c: { text: string; href: string }) => c.href ? `<a href="${esc(c.href)}">${esc(c.text)}</a>` : esc(c.text);

const webLink = (label: string, l: CvEntry['live']) => {
  const url = l?.on ? l.url.trim() : '';
  if (!url) return '';
  const shown = esc(url.replace(/^https?:\/\/(www\.)?/i, ''));
  return /^https:\/\//i.test(url) ? `${label} <a href="${esc(url)}">${shown}</a>` : `${label} ${shown}`;
};
// One entry. Education shows no location (spec change 2026-11-09); projects show their links and tech.
function entry(e: CvEntry, section: CvSection) {
  const dates = entryDates(e, section);
  const top = e.title.trim() || dates ? `<div class="e-top"><span class="e-title">${esc(e.title.trim())}</span>${dates ? `<span class="e-date">${esc(dates)}</span>` : ''}</div>` : '';
  const sub = join(section === 'education' || section === 'projects' ? [e.subtitle] : [e.subtitle, e.location], ' · ');
  const extra = [
    section === 'education' && e.grade?.trim() ? `CGPA / Grade: ${esc(e.grade.trim())}` : '',
    section === 'projects' && e.tech?.length ? `Tech: ${e.tech.map(esc).join(', ')}` : '',
    [webLink('Live:', e.live), webLink('Code:', e.repo), webLink('Link:', e.link)].filter(Boolean).join(' · '),
  ].filter(Boolean);
  const bullets = e.bullets.filter(b => b.trim());
  if (!top && !sub && !extra.length && !bullets.length) return '';
  return `<div class="entry" dir="auto">${top}${sub ? `<div class="e-sub">${sub}</div>` : ''}${extra.map(x => `<div class="e-sub">${x}</div>`).join('')}${bullets.length ? `<ul>${bullets.map(b => `<li>${text(b)}</li>`).join('')}</ul>` : ''}</div>`;
}

// One section as flow blocks: the title travels with the first item, so a title never ends a page alone (FR-014).
export function sectionBlocks(cv: Cv, section: CvSection, title: (t: string) => string): string[] {
  const items = sectionItems(cv, section);
  if (!items) return [];
  const [head, ...rest] = items.items;
  return [`<section class="sec sec-${section}">${title(items.title)}${head}</section>`, ...rest.map(i => `<div class="sec sec-more sec-${section}">${i}</div>`)];
}

function sectionItems(cv: Cv, section: CvSection): { title: string; items: string[] } | null {
  const chips = (list: string[]) => list.map(s => s.trim()).filter(Boolean);
  switch (section) {
    case 'personal': return null;
    case 'summary': return cv.summary.trim() ? { title: TITLES.summary, items: [`<p class="summary" dir="auto">${text(cv.summary)}</p>`] } : null;
    case 'skills': case 'interests': {
      const list = chips(cv[section]);
      return list.length ? { title: TITLES[section], items: [`<ul class="chips">${list.map(s => `<li dir="auto">${esc(s)}</li>`).join('')}</ul>`] } : null;
    }
    case 'languages': {
      const list = cv.languages.filter(l => l.name.trim());
      return list.length ? { title: TITLES.languages, items: [`<ul class="langs">${list.map(l => `<li><span dir="auto">${esc(l.name.trim())}</span><em>${LEVELS[l.level]}</em></li>`).join('')}</ul>`] } : null;
    }
    case 'references': {
      if (cv.references.onRequest) return { title: TITLES.references, items: ['<p class="summary">Available on request.</p>'] };
      const list = cv.references.entries.map(e => entry(e, 'references')).filter(Boolean);
      return list.length ? { title: TITLES.references, items: list } : null;
    }
    case 'custom': return null;
    default: {
      const list = cv[section].map(e => entry(e, section)).filter(Boolean);
      return list.length ? { title: TITLES[section], items: list } : null;
    }
  }
}

// Custom sections each become their own titled section.
export function customBlocks(cv: Cv, title: (t: string) => string) {
  return cv.custom.filter(c => c.title.trim() || c.body.trim()).map(c => `<section class="sec sec-custom">${title(esc(c.title.trim() || 'More'))}<p class="summary" dir="auto">${text(c.body)}</p></section>`);
}

// Blocks for the given sections, in the student's order, keeping only sections the kind shows.
export function blocksFor(cv: Cv, which: (s: CvSection) => boolean, title: (t: string) => string) {
  return visibleSections(cv).filter(which).flatMap(s => s === 'custom' ? customBlocks(cv, title) : sectionBlocks(cv, s, title));
}

export const SIDE_SECTIONS: CvSection[] = ['skills', 'languages', 'interests'];

// Common page and entry styles. Sizes are in points so the PDF matches print conventions.
export const BASE_CSS = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
html, body { margin: 0; padding: 0; background: #fff }
body { font-family: ${SANS}; font-size: 10.5pt; line-height: 1.4; color: #1B1F2A; -webkit-print-color-adjust: exact; print-color-adjust: exact }
#src { position: absolute; left: -10000px; top: 0; width: 210mm }
.page { width: 210mm; height: 297mm; position: relative; overflow: hidden; background: #fff; display: flex; flex-direction: column; break-after: page; page-break-after: always }
.page:last-child { break-after: auto; page-break-after: auto }
.main, .side { min-height: 0; overflow: hidden }
a { color: inherit; text-decoration: none }
p { margin: 0 }
ul { margin: 0; padding: 0 }
.ph { color: #9AA1AD }
.sec { padding-bottom: 3.2mm }
.sec-more { padding-top: 0 }
.entry { padding-bottom: 2.6mm }
.e-top { display: flex; justify-content: space-between; gap: 4mm; align-items: baseline }
.e-title { font-weight: 700; font-size: 11pt }
.e-date { font-size: 9.5pt; color: #5B6270; white-space: nowrap; flex-shrink: 0 }
.e-sub { color: #5B6270; font-size: 10pt }
.entry ul { padding-left: 4.2mm; margin-top: 1mm }
.entry li { margin: 0.4mm 0 }
.chips { list-style: none; display: flex; flex-wrap: wrap; gap: 1.6mm 4mm }
.langs { list-style: none }
.langs li { display: flex; justify-content: space-between; gap: 3mm; padding: 0.6mm 0 }
.langs em { font-style: normal; color: #5B6270 }
`;

// Flows the blocks into pages. It runs once in the preview; the result, with this script and
// the preview-only styles removed, is the exact HTML that is printed.
const PAGINATE = `(function(){
var src=document.getElementById('src'),pages=document.getElementById('pages'),list=[];
function page(i){while(list.length<=i){var t=document.getElementById(list.length?'next':'first');list.push(pages.appendChild(t.content.firstElementChild.cloneNode(true)));}return list[i];}
function full(s){return s.scrollHeight>s.clientHeight+1;}
function flow(name){var blocks=[].slice.call(src.querySelectorAll('[data-flow="'+name+'"] > *'));var i=0,slot=page(0).querySelector('.'+name);
 for(var k=0;k<blocks.length;k++){var b=blocks[k];if(!slot)return;slot.appendChild(b);
  if(full(slot)&&slot.children.length>1){slot.removeChild(b);i++;slot=page(i).querySelector('.'+name);if(slot)slot.appendChild(b);}}}
page(0);flow('main');flow('side');src.parentNode.removeChild(src);
[].slice.call(document.querySelectorAll('template')).forEach(function(t){t.parentNode.removeChild(t);});
var me=document.getElementById('paginate');me.parentNode.removeChild(me);
var preview=document.getElementById('preview'),styleText=preview?preview.outerHTML:'';if(preview)preview.parentNode.removeChild(preview);
var html='<!DOCTYPE html>'+document.documentElement.outerHTML;if(preview)document.head.appendChild(preview);
document.body.setAttribute('data-pages',String(list.length));
var msg=JSON.stringify({type:'cv-ready',pages:list.length,html:html});
if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(msg);else if(window.parent!==window)window.parent.postMessage(msg,'*');
window.__cvReady={pages:list.length,html:html};
})();`;

export function documentHtml(title: string, parts: Parts, accent: Accent) {
  const vars = `:root{--fill:${accent.fill};--on:${accent.onFill};--head:${accent.heading};--soft:${accent.soft};--deep:${accent.deep}}`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=794"><title>${esc(title)}</title>`
    + `<style>${vars}${BASE_CSS}${parts.css}</style></head><body>`
    + `<template id="first">${parts.first}</template><template id="next">${parts.next}</template>`
    + `<div id="src"><div data-flow="main">${parts.main.join('')}</div><div data-flow="side">${parts.side.join('')}</div></div>`
    + `<div id="pages"></div><script id="paginate">${PAGINATE}</script></body></html>`;
}
