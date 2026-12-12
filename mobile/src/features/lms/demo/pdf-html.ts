// Slides as printable HTML, and safe file names (spec 031). Pure.
import type { SlidePage } from '../types.ts';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Keeps letters (any script), digits, dots, dashes and underscores. Never empty, never a path, at most 80 long. */
export function safeName(name: string): string {
  const clean = name.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-').replace(/\.{2,}/g, '.').replace(/^[-.]+|[-.]+$/g, '');
  if (clean.length <= 80) return clean || 'file';
  const dot = clean.lastIndexOf('.'), ext = dot > 0 && clean.length - dot <= 10 ? clean.slice(dot) : '';
  return clean.slice(0, 80 - ext.length) + ext;
}

/** A safe name that always ends in .pdf: some apps look at the ending only. */
export const pdfName = (name: string): string => { const safe = safeName(name); return /.\.pdf$/i.test(safe) ? safe : `${safe.slice(0, 76)}.pdf`; };

export const PAGE = { width: 842, height: 595 };
export function pagesHtml(title: string, pages: readonly SlidePage[]): string {
  const words = (lines: readonly string[] = []) => lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('');
  const body = pages.map((p, i) => `<section><h1>${escapeHtml(p.title)}</h1>${words(p.lines)}`
    + (p.code ? `<pre>${escapeHtml(p.code.join('\n'))}</pre>` : '') + words(p.after)
    + `<footer>${i + 1} of ${pages.length}</footer></section>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>`
    + '@page{size:842px 595px;margin:0}*{box-sizing:border-box}body{margin:0;font-family:sans-serif;color:#091C30}'
    + 'section{min-height:594px;padding:44px 64px 60px;position:relative;page-break-after:always}section:last-child{page-break-after:auto}'
    + 'h1{font-size:32px;margin:0 0 20px}p{font-size:19px;line-height:1.45;margin:0 0 10px;white-space:pre-wrap}pre{font-family:monospace;font-size:17px;line-height:1.4;margin:4px 0 14px;padding:12px 16px;background:#EFF2ED;border-radius:8px;white-space:pre-wrap}footer{position:absolute;left:64px;bottom:26px;font-size:12px;color:#52677A}'
    + `</style></head><body>${body}</body></html>`;
}
