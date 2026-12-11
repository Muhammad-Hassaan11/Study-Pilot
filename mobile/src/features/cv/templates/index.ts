import type { AccentId, Cv, TemplateId } from '../model.ts';
import { documentHtml, type Accent, type Ctx, type Parts } from './base.ts';
import { SAMPLE_PHOTO, withSample } from './sample.ts';
import { accentMinimal, classic, compass, gallery, horizon, darkSidebar, headerBand, softSidebar, timeline } from './layouts.ts';

export type { Accent } from './base.ts';
// photoSlot: designed around a photo ("With photo" filter). ats: one column, read top to bottom.
export type TemplateInfo = { id: TemplateId; name: string; photoSlot: boolean; ats: boolean; render: (ctx: Ctx) => Parts };
export const TEMPLATES: TemplateInfo[] = [
  { id: 'classic', name: 'Scholar', photoSlot: false, ats: true, render: classic },
  { id: 'header-band', name: 'Banner', photoSlot: true, ats: false, render: headerBand },
  { id: 'dark-sidebar', name: 'Midnight', photoSlot: true, ats: false, render: darkSidebar },
  { id: 'soft-sidebar', name: 'Meadow', photoSlot: true, ats: false, render: softSidebar },
  { id: 'timeline', name: 'Pathway', photoSlot: true, ats: false, render: timeline },
  { id: 'accent-minimal', name: 'Spotlight', photoSlot: false, ats: true, render: accentMinimal },
  { id: 'section-bars', name: 'Compass', photoSlot: false, ats: true, render: compass },
  { id: 'framed', name: 'Gallery', photoSlot: false, ats: false, render: gallery },
  { id: 'horizon', name: 'Horizon', photoSlot: true, ats: false, render: horizon },
];
export const templateInfo = (id: TemplateId) => TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0];

// Paper colours, not app colours: they live here because the document is always white paper.
// Every pairing is checked for 4.5:1 contrast in tests/cv-templates.test.ts.
export const ACCENTS: Record<AccentId, Accent> = {
  forest: { name: 'Forest', fill: '#1F3A2E', onFill: '#FFFFFF', heading: '#1F3A2E', soft: '#E6F0EA', deep: '#1F3A2E' },
  mint: { name: 'Mint', fill: '#CDEBDC', onFill: '#10291F', heading: '#1E6B4F', soft: '#ECF7F1', deep: '#1E5641' },
  gold: { name: 'Gold', fill: '#F6C453', onFill: '#2B1D00', heading: '#8A5A00', soft: '#FDF3DA', deep: '#5A3D00' },
  rust: { name: 'Rust', fill: '#A4471F', onFill: '#FFFFFF', heading: '#A4471F', soft: '#F7E7DF', deep: '#7A3315' },
  navy: { name: 'Navy', fill: '#1D3557', onFill: '#FFFFFF', heading: '#1D3557', soft: '#E5ECF5', deep: '#1D3557' },
};
export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[];

export type RenderOptions = { template?: TemplateId; accent?: AccentId; photo?: string | null; placeholders?: boolean; sample?: boolean };
// The whole document as one HTML string (FR-010). The preview runs its paginator once and hands
// back the final static HTML, which is what gets printed.
// sample: fill empty parts with a made-up student so the carousel shows a full page (never printed).
export function renderCv(cv: Cv, options: RenderOptions = {}) {
  if (options.sample) { cv = withSample(cv); options = { ...options, photo: options.photo ?? (cv.photo.on ? SAMPLE_PHOTO : null) }; }
  const info = templateInfo(options.template ?? cv.design.template), accent = ACCENTS[options.accent ?? cv.design.accent] ?? ACCENTS.forest;
  const parts = info.render({ cv, photo: options.photo ?? null, accent, placeholders: !!options.placeholders });
  const title = `${cv.name.trim() || cv.title.trim() || 'Untitled'} ${cv.kind === 'cv' ? 'CV' : 'Resume'}`;
  return { html: documentHtml(title, parts, accent), title };
}

// "Ayesha Khan Resume.pdf" (FR-032).
export function fileName(cv: Cv) {
  const base = (cv.name.trim() || cv.title.trim() || 'Untitled').replace(/[\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${base} ${cv.kind === 'cv' ? 'CV' : 'Resume'}.pdf`;
}
