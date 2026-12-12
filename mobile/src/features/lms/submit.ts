// The rules of the "Submit your work" page (spec 031, Task 5). Pure: no React or React Native imports.
import type { FileKind, LmsItem, Picked } from './types.ts';
import { validateFiles } from './validate.ts';
import { many, sizeText, typesText } from './view.ts';

export type Entry = Picked & { photo: boolean };
/** How photos are sent: together as one PDF, as they are, or not at all. */
export type PhotoWay = 'pdf' | 'photo' | null;
export const MAX_PHOTOS = 20;
type Rules = Pick<LmsItem, 'title' | 'fileTypes' | 'maxBytes'>;

export function photoWay(fileTypes: readonly FileKind[], canPrint: boolean): PhotoWay {
  const takes = (kind: FileKind) => !fileTypes.length || fileTypes.includes(kind);
  return canPrint && takes('pdf') ? 'pdf' : takes('jpg') ? 'photo' : null;
}

/** "PDF or DOCX, up to 10 MB" */
export const acceptLine = (item: Pick<LmsItem, 'fileTypes' | 'maxBytes'>): string =>
  [typesText(item.fileTypes), `up to ${sizeText(item.maxBytes)}`].filter(Boolean).join(', ');

const MIME: Partial<Record<FileKind, string>> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
/** What the system file picker shows. Phones do not agree on a type for CPP and ZIP files, so then it shows everything. */
export function pickerTypes(kinds: readonly FileKind[]): string[] {
  const known = kinds.flatMap((k) => MIME[k] ?? []);
  return known.length && known.length === kinds.length ? known : ['*/*'];
}

/** A file name from the title of the task: "Lab task 10 Temperatures photos.pdf" */
export const photosName = (title: string): string =>
  `${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim()} photos.pdf`.trim();
export function photoName(entries: readonly Entry[], ext: 'jpg' | 'png'): string {
  const used = entries.filter((e) => e.photo).map((e) => Number(/^Photo (\d+)/.exec(e.name)?.[1] ?? 0));
  return `Photo ${Math.max(0, ...used) + 1}.${ext}`;
}

/** The files as they will be sent. Before the PDF exists, the size of its photos stands in for its own size. */
export function planned(entries: readonly Entry[], way: PhotoWay, title: string): { name: string; size: number }[] {
  const photos = entries.filter((e) => e.photo);
  if (way !== 'pdf' || !photos.length) return [...entries];
  return [...entries.filter((e) => !e.photo), { name: photosName(title), size: photos.reduce((n, p) => n + p.size, 0) }];
}

/** Adds what fits the rules. `error` explains the first file that was refused; `refused` can be deleted. */
export function addFiles(entries: readonly Entry[], fresh: readonly Entry[], item: Rules, way: PhotoWay): { entries: Entry[]; refused: Entry[]; error: string } {
  let kept = [...entries], error = '';
  const refused: Entry[] = [];
  for (const file of fresh) {
    const next = [...kept, file];
    const problem = next.filter((e) => e.photo).length > MAX_PHOTOS ? `You can add up to ${MAX_PHOTOS} photos.`
      : !(file.size > 0) ? `${file.name} is empty.` : validateFiles(planned(next, way, item.title), item);
    if (!problem) { kept = next; continue; }
    refused.push(file);
    error ||= problem.startsWith(file.name) ? problem : `${file.name} was not added. ${problem}`;
  }
  return { entries: kept, refused, error };
}

/** The one question before the work is sent. */
export function confirmWords(item: Pick<LmsItem, 'title' | 'type' | 'group' | 'submission'>, files: readonly { name: string }[], late: boolean): { title: string; text: string } {
  return {
    title: `Submit ${many(files.length, 'file')} for ${item.title}?`,
    text: [
      files.map((f) => f.name).join('\n'),
      item.type === 'project' && item.group ? `You are submitting for ${item.group}.` : null,
      late ? 'The due time has passed, so this will be marked as late.' : null,
      item.submission ? 'This replaces what you submitted before.' : null,
    ].filter(Boolean).join('\n\n'),
  };
}

export const A4 = { width: 595, height: 842 };
/** One photo per A4 page. `images` are JPEG files as base64. */
export function photosHtml(images: readonly string[]): string {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:595px 842px;margin:0}*{box-sizing:border-box}body{margin:0}'
    + 'section{height:841px;padding:20px;display:flex;align-items:center;justify-content:center;overflow:hidden;page-break-after:always}section:last-child{page-break-after:auto}'
    + 'img{max-width:555px;max-height:800px}</style></head><body>'
    + images.map((data) => `<section><img src="data:image/jpeg;base64,${data}"></section>`).join('') + '</body></html>';
}
