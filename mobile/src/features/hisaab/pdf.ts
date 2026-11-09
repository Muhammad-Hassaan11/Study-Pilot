import { formatRs as M, longDate, monthName, weekdayShort } from './format.ts';
import { goalSaved, type CategoryIcon, type HisaabStore } from './model.ts';
import { pct, pctSmart, type Period, type PeriodReport } from './report.ts';

// A small PDF writer (Helvetica, WinAnsi text, rectangles, lines and circles) so the report can be
// built on the device without a print engine. Coordinates are in points from the top left of an A4 page.

const HELV_W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 556, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 556, 611, 556, 556, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 556, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500];
const HELV_BW = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 761, 556, 556, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 556, 611, 556, 556, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 556, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556];
const WIN: Record<string, number> = { '•': 149, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '×': 215, '€': 128, '™': 153, '–': 150, '—': 151 };

// Keeps only characters Helvetica can show in WinAnsi; anything else is dropped.
export function pdfSafe(value: unknown) {
  let out = '';
  for (const ch of String(value ?? '')) {
    const c = ch.codePointAt(0)!;
    if (c >= 32 && c <= 126) out += ch;
    else if (WIN[ch]) out += String.fromCharCode(WIN[ch]);
    else if (c >= 160 && c <= 255) out += ch;
    else if (ch === '−') out += '-';
    else if (ch === '\n' || ch === '\t') out += ' ';
  }
  return out.replace(/\s+/g, ' ').trim();
}

type TextOptions = { size?: number; bold?: boolean; color?: string; align?: 'left' | 'right' | 'center'; max?: number };

export class MiniPDF {
  readonly W = 595.28;
  readonly H = 841.89;
  pages: string[][] = [];
  ops: string[] = [];
  constructor() { this.addPage(); }
  addPage() { this.ops = []; this.pages.push(this.ops); return this; }
  private y(y: number) { return (this.H - y).toFixed(2); }
  private rgb(hex: string) {
    const h = hex.replace('#', '');
    return [0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
  }
  rect(x: number, y: number, w: number, h: number, o: { fill?: string; stroke?: string; lw?: number; r?: number } = {}) {
    if (o.fill) this.ops.push(`${this.rgb(o.fill)} rg`);
    if (o.stroke) this.ops.push(`${this.rgb(o.stroke)} RG ${o.lw ?? 0.6} w`);
    const r = Math.min(o.r ?? 0, w / 2, h / 2);
    if (r > 0.1) {
      const k = 0.5523 * r, X = (v: number) => v.toFixed(2), Y = (v: number) => this.y(v);
      this.ops.push([
        `${X(x + r)} ${Y(y)} m`, `${X(x + w - r)} ${Y(y)} l`,
        `${X(x + w - r + k)} ${Y(y)} ${X(x + w)} ${Y(y + r - k)} ${X(x + w)} ${Y(y + r)} c`, `${X(x + w)} ${Y(y + h - r)} l`,
        `${X(x + w)} ${Y(y + h - r + k)} ${X(x + w - r + k)} ${Y(y + h)} ${X(x + w - r)} ${Y(y + h)} c`, `${X(x + r)} ${Y(y + h)} l`,
        `${X(x + r - k)} ${Y(y + h)} ${X(x)} ${Y(y + h - r + k)} ${X(x)} ${Y(y + h - r)} c`, `${X(x)} ${Y(y + r)} l`,
        `${X(x)} ${Y(y + r - k)} ${X(x + r - k)} ${Y(y)} ${X(x + r)} ${Y(y)} c h`,
      ].join(' '));
    } else this.ops.push(`${x.toFixed(2)} ${this.y(y + h)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    this.ops.push(o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S');
  }
  line(x1: number, y1: number, x2: number, y2: number, color: string, lw = 0.6) {
    this.ops.push(`${this.rgb(color)} RG ${lw} w ${x1.toFixed(2)} ${this.y(y1)} m ${x2.toFixed(2)} ${this.y(y2)} l S`);
  }
  poly(pts: [number, number][], color: string) {
    this.ops.push(`${this.rgb(color)} rg ${pts.map((p, i) => `${p[0].toFixed(2)} ${this.y(p[1])} ${i ? 'l' : 'm'}`).join(' ')} h f`);
  }
  circle(cx: number, cy: number, r: number, color: string) {
    const k = 0.5523 * r, X = (v: number) => v.toFixed(2), Y = (v: number) => this.y(v);
    this.ops.push(`${this.rgb(color)} rg ${X(cx + r)} ${Y(cy)} m ${X(cx + r)} ${Y(cy - k)} ${X(cx + k)} ${Y(cy - r)} ${X(cx)} ${Y(cy - r)} c ${X(cx - k)} ${Y(cy - r)} ${X(cx - r)} ${Y(cy - k)} ${X(cx - r)} ${Y(cy)} c ${X(cx - r)} ${Y(cy + k)} ${X(cx - k)} ${Y(cy + r)} ${X(cx)} ${Y(cy + r)} c ${X(cx + k)} ${Y(cy + r)} ${X(cx + r)} ${Y(cy + k)} ${X(cx + r)} ${Y(cy)} c f`);
  }
  // A small up or down triangle, so a change never relies on colour alone.
  arrow(x: number, y: number, up: boolean, color: string, s = 6) {
    this.poly(up ? [[x, y + s * 0.85], [x + s, y + s * 0.85], [x + s / 2, y]] : [[x, y], [x + s, y], [x + s / 2, y + s * 0.85]], color);
  }
  textWidth(value: string, size: number, bold = false) {
    const W = bold ? HELV_BW : HELV_W, s = pdfSafe(value);
    let w = 0;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); w += c >= 32 && c <= 255 ? W[c - 32] : 556; }
    return w * size / 1000;
  }
  text(value: string, x: number, y: number, o: TextOptions = {}) {
    const size = o.size ?? 10, bold = !!o.bold;
    let s = pdfSafe(value);
    if (o.max && this.textWidth(s, size, bold) > o.max) {
      while (s.length > 1 && this.textWidth(`${s}...`, size, bold) > o.max) s = s.slice(0, -1);
      s = `${s.trimEnd()}...`;
    }
    const w = this.textWidth(s, size, bold);
    const xx = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
    this.ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${this.rgb(o.color ?? '#191B3A')} rg ${xx.toFixed(2)} ${this.y(y)} Td (${escape(s)}) Tj ET`);
    return w;
  }
  wrap(value: string, size: number, bold: boolean, maxW: number) {
    const lines: string[] = [];
    let cur = '';
    for (const word of pdfSafe(value).split(' ')) {
      const t = cur ? `${cur} ${word}` : word;
      if (this.textWidth(t, size, bold) > maxW && cur) { lines.push(cur); cur = word; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  output(info: { title?: string; author?: string } = {}) {
    const n = this.pages.length, objs: string[] = [], pageIds: number[] = [], contentIds: number[] = [];
    let id = 5;
    for (let i = 0; i < n; i++) { pageIds.push(id++); contentIds.push(id++); }
    const infoId = id;
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = `<< /Type /Pages /Kids [${pageIds.map(i => `${i} 0 R`).join(' ')}] /Count ${n} >>`;
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    this.pages.forEach((ops, i) => {
      const stream = ops.join('\n');
      objs[pageIds[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[i]} 0 R >>`;
      objs[contentIds[i]] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    });
    objs[infoId] = `<< /Title (${escape(pdfSafe(info.title ?? 'Report'))}) /Author (${escape(pdfSafe(info.author ?? ''))}) /Producer (StudyPilot) /Creator (StudyPilot Hisaab) >>`;
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offsets: number[] = [];
    for (let i = 1; i < objs.length; i++) { offsets[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }
}

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

// Print colours: fixed, because paper is always light.
const C = {
  ink: '#191B3A', ink2: '#565A79', ink3: '#6F7290', line: '#E5E6EF', axis: '#C9CBDD', zebra: '#F7F8FC', paper: '#F4F5FA',
  mango: '#FFB23F', good: '#0A7A3E', bad: '#C42A30', goodMark: '#12A150', badMark: '#E5484D', bar: '#4B4E78', soft: '#B9BBD6', white: '#FFFFFF',
};
const CAT: Record<CategoryIcon, string> = { burger: '#2F7D57', rickshaw: '#C98500', books: '#C2553F', phone: '#3B5266', popcorn: '#D0662F', cap: '#6A52B3', dots: '#7C8DA0', letter: '#091C30' };

const compact = (v: number) => v >= 1000 ? `Rs ${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : `Rs ${Math.round(v)}`;
const dayName = (date: string) => `${weekdayShort(date)} ${Number(date.slice(8, 10))}`;
const fullDate = (date: string) => `${Number(date.slice(8, 10))} ${monthName(date)} ${date.slice(0, 4)}`;

export const pdfName = (period: Period) => `Hisaab_${period.title.replace(/\s+/g, '_')}_${period.start}_to_${period.end}.pdf`;

export function reportPdf(store: HisaabStore, rep: PeriodReport, meta: { period: Period; range: string; name: string }, today: string) {
  const pdf = new MiniPDF(), { period, range } = meta, name = meta.name || 'you';
  const X0 = 40, X1 = pdf.W - 40, CW = X1 - X0, BOTTOM = pdf.H - 56;
  let y = 0;
  const newPage = () => {
    pdf.addPage();
    pdf.rect(0, 0, pdf.W, 34, { fill: C.ink });
    pdf.text(`Hisaab  ${period.title}`, X0, 21, { size: 9, bold: true, color: C.white });
    pdf.text(range, X1, 21, { size: 9, color: C.soft, align: 'right' });
    y = 62;
  };
  const ensure = (h: number) => { if (y + h > BOTTOM) newPage(); };
  const section = (title: string, sub?: string) => {
    ensure(60);
    pdf.text(title, X0, y, { size: 14, bold: true });
    if (sub) pdf.text(sub, X1, y, { size: 9, color: C.ink3, align: 'right' });
    pdf.rect(X0, y + 7, 26, 2.4, { fill: C.mango, r: 1.2 });
    y += 26;
  };
  const delta = (x: number, yy: number, v: number, pv: number, upGood: boolean) => {
    if (!rep.prev.has || !pv) { pdf.text('No earlier data', x, yy, { size: 8, color: C.ink3 }); return; }
    const ch = (v - pv) / pv;
    if (Math.abs(ch) < 0.005) { pdf.text('Same as before', x, yy, { size: 8, color: C.ink3 }); return; }
    const up = ch > 0, good = up === upGood;
    pdf.arrow(x, yy - 6.2, up, good ? C.goodMark : C.badMark, 6.5);
    pdf.text(`${pctSmart(ch)} ${up ? 'more' : 'less'} vs earlier`, x + 10, yy, { size: 8, bold: true, color: good ? C.good : C.bad });
  };

  // Cover band with a little gullak mark.
  pdf.rect(0, 0, pdf.W, 156, { fill: C.ink });
  pdf.circle(X0 + 13, 47, 12, C.mango);
  pdf.rect(X0 + 7, 30, 12, 6, { fill: C.mango, r: 2 });
  pdf.rect(X0 + 7.5, 44, 11, 2.6, { fill: C.ink, r: 1.3 });
  pdf.text('Hisaab', X0 + 33, 51, { size: 13, bold: true, color: C.white });
  pdf.text(`Generated ${fullDate(today)}`, X1, 51, { size: 9, color: C.soft, align: 'right' });
  pdf.text(period.title, X0, 100, { size: 27, bold: true, color: C.white });
  pdf.text(range, X0, 122, { size: 11.5, color: C.mango });
  pdf.text(`Prepared for ${name}. Stored on your phone, exported by you.`, X0, 140, { size: 9, color: C.soft });
  y = 182;

  const tiles: [string, number, number, boolean][] = [
    ['Money in', rep.income, rep.prev.income, true], ['Spent', rep.spent, rep.prev.spent, false],
    ['Saved', rep.saved, rep.prev.saved, true], [rep.left >= 0 ? 'Left over' : 'Short by', rep.left, rep.prev.left, true],
  ];
  const tw = (CW - 30) / 4;
  tiles.forEach(([label, v, pv, upGood], i) => {
    const x = X0 + i * (tw + 10);
    pdf.rect(x, y, tw, 76, { fill: C.paper, r: 9 });
    pdf.text(label, x + 12, y + 20, { size: 9, color: C.ink3 });
    pdf.text(M(v), x + 12, y + 45, { size: 15, bold: true, max: tw - 22 });
    delta(x + 12, y + 63, v, pv, upGood);
  });
  y += 96;
  const strip: [string, string][] = [
    ['Savings rate', rep.income ? pct(rep.saved / rep.income) : '0%'], ['Daily average', M(rep.avg)],
    ['No spend days', String(rep.noSpend)], ['Evening reports', `${rep.reported} of ${rep.elapsed}`],
  ];
  const sw = CW / strip.length;
  strip.forEach(([label, val], i) => {
    const x = X0 + i * sw;
    if (i) pdf.line(x, y - 2, x, y + 30, C.line, 0.7);
    pdf.text(label, x + (i ? 12 : 0), y + 8, { size: 8.5, color: C.ink3 });
    pdf.text(val, x + (i ? 12 : 0), y + 25, { size: 12, bold: true, max: sw - 16 });
  });
  y += 56;

  section('Where the money went', `${M(rep.spent)} in total`);
  if (!rep.byCategory.length) { pdf.text('No spending in this period.', X0, y, { size: 10, color: C.ink3 }); y += 20; }
  else {
    // Budgets are per pay month, so "Of budget" only shows on month reports.
    const showBudget = period.kind === 'month' || period.kind === 'last';
    const amtX = X1 - (showBudget ? 120 : 60), shareX = X1 - (showBudget ? 70 : 0), maxS = rep.byCategory[0].spent;
    pdf.text('Category', X0 + 16, y, { size: 8, color: C.ink3 });
    pdf.text('Amount', amtX, y, { size: 8, color: C.ink3, align: 'right' });
    pdf.text('Share', shareX, y, { size: 8, color: C.ink3, align: 'right' });
    if (showBudget) pdf.text('Of budget', X1, y, { size: 8, color: C.ink3, align: 'right' });
    y += 10;
    for (const c of rep.byCategory) {
      ensure(24);
      pdf.circle(X0 + 4, y + 8, 3.6, CAT[c.category.icon] ?? C.bar);
      pdf.text(c.category.name, X0 + 16, y + 11.5, { size: 10, max: 120 });
      const bx = X0 + 150, bw = CW - 150 - (showBudget ? 190 : 130);
      pdf.rect(bx, y + 5, bw, 6, { fill: C.paper, r: 3 });
      pdf.rect(bx, y + 5, Math.max(3, bw * c.spent / maxS), 6, { fill: C.bar, r: 3 });
      pdf.text(M(c.spent), amtX, y + 11.5, { size: 10, bold: true, align: 'right' });
      pdf.text(pct(c.share), shareX, y + 11.5, { size: 10, color: C.ink2, align: 'right' });
      if (showBudget) {
        const budget = c.category.budget, over = !!budget && c.spent > budget;
        pdf.text(budget ? `${pct(c.spent / budget)}${over ? ' (over)' : ''}` : 'No budget', X1, y + 11.5, { size: 10, bold: over, color: over ? C.bad : C.ink2, align: 'right' });
      }
      y += 22;
    }
  }
  y += 14;

  section('Day to day spending', `Average ${M(rep.avg)} a day`);
  ensure(160);
  {
    const ch = 118, base = y + ch, days = rep.daily;
    const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
    const ymax = nice(Math.max(1, ...days.map(d => d.spent), rep.avg));
    const ax = X0 + 46, aw = CW - 46;
    for (let i = 0; i <= 2; i++) {
      const yy = base - ch * i / 2;
      pdf.line(ax, yy, X1, yy, i ? C.line : C.axis, i ? 0.5 : 0.8);
      pdf.text(compact(ymax * i / 2), ax - 8, yy + 3, { size: 8, color: C.ink3, align: 'right' });
    }
    const slot = aw / days.length, bw = Math.min(18, slot * 0.62), every = days.length <= 10 ? 1 : days.length <= 16 ? 2 : 5;
    days.forEach((d, i) => {
      const x = ax + i * slot + (slot - bw) / 2;
      if (d.spent > 0) {
        const h = Math.max(1.5, ch * d.spent / ymax);
        pdf.rect(x, base - h, bw, h, { fill: C.bar, r: Math.min(2.5, bw / 2) });
        pdf.rect(x, base - Math.min(h, 3), bw, Math.min(h, 3), { fill: C.bar });
      }
      if (i % every === 0 || i === days.length - 1) pdf.text(days.length <= 10 ? dayName(d.date) : String(Number(d.date.slice(8, 10))), x + bw / 2, base + 13, { size: 7.5, color: C.ink3, align: 'center' });
    });
    if (rep.avg > 0) {
      const ay = base - ch * rep.avg / ymax, lab = `Average ${compact(rep.avg)}`, lw = pdf.textWidth(lab, 7.5, true) + 10;
      pdf.line(ax, ay, X1, ay, C.mango, 1.2);
      pdf.rect(X1 - lw, ay - 13, lw, 11, { fill: C.mango, r: 3 });
      pdf.text(lab, X1 - lw / 2, ay - 4.6, { size: 7.5, bold: true, align: 'center' });
    }
    y = base + 34;
  }

  if (rep.insights.length) {
    section('What stood out');
    for (const ins of rep.insights) {
      const lines = pdf.wrap(ins.text, 10, false, CW - 22);
      ensure(lines.length * 14 + 8);
      pdf.circle(X0 + 4, y + 4, 3.2, ins.tone === 'good' ? C.goodMark : ins.tone === 'warn' ? C.mango : C.bar);
      lines.forEach((l, i) => pdf.text(l, X0 + 16, y + 8 + i * 14, { size: 10 }));
      y += lines.length * 14 + 8;
    }
    y += 8;
  }
  y += 10;

  if (y + 140 > BOTTOM) newPage();
  section('Every entry', `${rep.entries.length} entr${rep.entries.length === 1 ? 'y' : 'ies'}`);
  const cols = { item: X0 + 8, cat: X0 + 232, type: X0 + 352, amt: X1 };
  const head = () => {
    pdf.rect(X0, y - 4, CW, 18, { fill: C.paper, r: 4 });
    pdf.text('Item', cols.item, y + 8, { size: 8, bold: true, color: C.ink2 });
    pdf.text('Category', cols.cat, y + 8, { size: 8, bold: true, color: C.ink2 });
    pdf.text('Type', cols.type, y + 8, { size: 8, bold: true, color: C.ink2 });
    pdf.text('Amount', cols.amt - 8, y + 8, { size: 8, bold: true, color: C.ink2, align: 'right' });
    y += 22;
  };
  head();
  const typeName = { expense: 'Spent', income: 'Money in', allowance: 'Money in', saved: 'Saved' };
  const dates = [...new Set(rep.entries.map(e => e.date))];
  if (!dates.length) { pdf.text('Nothing was logged in this period.', X0, y + 4, { size: 10, color: C.ink3 }); y += 20; }
  for (const d of dates) {
    const list = rep.entries.filter(e => e.date === d), spent = list.reduce((s, e) => e.kind === 'expense' ? s + e.amount : s, 0);
    if (y + 40 > BOTTOM) { newPage(); head(); }
    pdf.text(longDate(d), X0, y + 8, { size: 9.5, bold: true });
    pdf.text(spent ? `Spent ${M(spent)}` : 'No spending', cols.amt - 8, y + 8, { size: 8.5, color: C.ink3, align: 'right' });
    y += 16;
    list.forEach((e, i) => {
      if (y + 18 > BOTTOM) { newPage(); head(); }
      if (i % 2 === 0) pdf.rect(X0, y - 2, CW, 17, { fill: C.zebra, r: 3 });
      const inc = e.kind === 'income' || e.kind === 'allowance';
      pdf.text(e.label, cols.item, y + 10, { size: 9, max: 210 });
      pdf.text(e.detail, cols.cat, y + 10, { size: 9, color: C.ink2, max: 112 });
      pdf.text(typeName[e.kind], cols.type, y + 10, { size: 9, color: C.ink2 });
      pdf.text(`${inc ? '+' : e.kind === 'expense' ? '-' : ''}${M(e.amount)}`, cols.amt - 8, y + 10, { size: 9, bold: true, color: inc ? C.good : C.ink, align: 'right' });
      y += 17;
    });
    y += 8;
  }

  if (store.goals.length) {
    y += 22;
    section('Savings goals', `${M(store.goalMoves.reduce((s, m) => s + m.amount, 0))} saved in total`);
    for (const g of store.goals) {
      ensure(40);
      const saved = goalSaved(store, g.id), progress = Math.min(1, saved / g.target);
      pdf.text(g.name, X0, y + 10, { size: 10.5, bold: true, max: 200 });
      pdf.text(`${M(saved)} of ${M(g.target)}`, X1, y + 10, { size: 9.5, color: C.ink2, align: 'right' });
      pdf.rect(X0, y + 17, CW, 7, { fill: C.paper, r: 3.5 });
      pdf.rect(X0, y + 17, Math.max(7, CW * progress), 7, { fill: C.mango, r: 3.5 });
      pdf.text(`${Math.round(progress * 100)}% there. ${g.doneAt || progress >= 1 ? 'Done.' : `${M(g.target - saved)} to go.`}`, X0, y + 37, { size: 8.5, color: C.ink3 });
      y += 48;
    }
  }

  const reports = rep.daily.filter(d => store.reports[d.date]).map(d => store.reports[d.date]);
  if (reports.length) {
    y += 14;
    section('Evening reports', `${reports.length} of ${rep.elapsed} days reported`);
    for (const r of [...reports].reverse()) {
      ensure(18);
      const diff = r.safeAtStart - r.total;
      pdf.text(longDate(r.date), X0, y + 10, { size: 9, max: 150 });
      pdf.text(`Spent ${M(r.total)}`, X0 + 160, y + 10, { size: 9, color: C.ink2 });
      pdf.text(`Safe ${M(r.safeAtStart)}`, X0 + 260, y + 10, { size: 9, color: C.ink3 });
      pdf.text(r.nothing ? 'No spend day' : diff >= 0 ? `Under by ${M(diff)}` : `Over by ${M(-diff)}`, X1, y + 10, { size: 9, bold: true, color: r.nothing || diff >= 0 ? C.good : C.bad, align: 'right' });
      y += 16;
    }
  }

  const total = pdf.pages.length;
  pdf.pages.forEach((ops, i) => {
    pdf.ops = ops;
    pdf.line(X0, pdf.H - 38, X1, pdf.H - 38, C.line, 0.6);
    pdf.text(`Hisaab report for ${name}, ${range}`, X0, pdf.H - 24, { size: 8, color: C.ink3, max: CW - 80 });
    pdf.text(`Page ${i + 1} of ${total}`, X1, pdf.H - 24, { size: 8, color: C.ink3, align: 'right' });
  });
  return pdf.output({ title: `${period.title}, ${range}`, author: name });
}

