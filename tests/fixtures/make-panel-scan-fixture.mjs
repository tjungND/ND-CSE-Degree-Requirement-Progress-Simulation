// Generates tests/fixtures/panel-scan-transcript.pdf (DGS 2026-12-07: a
// scanned record with three course tables side by side on each page, ruled
// lines between them, read no course at all): an IMAGE-ONLY page, 150 dpi, in
// that layout — "Type   Course Title   Credits   Grade" three times across, a
// type code before each title, grades of the Korean scale (A0 for a plain A),
// titles too long for their cell wrapped around their values (which are
// centred on them), a winter session after the fall of its year, a term spent
// at another school ("(EXU, <start>~<end>)", its rows printed with no type),
// and a term header with words before its season. The e2e reads it through
// the app's OCR (scripts/e2e/drive-transcript.mjs). Every word and figure is
// invented (CLAUDE.md: nothing from a transcript on GitHub).
//
// Drawn with @napi-rs/canvas, which pdfjs-dist installs as an optional
// dependency (dev only — the committed PDF needs nothing):
//   node tests/fixtures/make-panel-scan-fixture.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { createCanvas } from '@napi-rs/canvas';

const here = dirname(fileURLToPath(import.meta.url));

// A4 landscape (842 × 595 pt) at 150 dpi.
const W = 1754;
const H = 1240;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#ffffff';
ctx.fillRect(0, 0, W, H);
ctx.fillStyle = '#000000';
ctx.strokeStyle = '#000000';
ctx.textBaseline = 'middle';
const FONT = 'Times New Roman, Times, serif';
const text = (s, x, y, size = 20, align = 'left') => {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
};
const line = (x0, y0, x1, y1, width = 2, dash = []) => {
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
};

// The heading and the student's box.
text('Example Institute of Science and Technology', 60, 60, 24);
text('Official Academic Transcript', W / 2, 100, 40, 'center');
line(55, 140, 1700, 140);
text('Student Name   :  SAMPLE STUDENT', 65, 162, 18);
text('Degree :  Bachelor', 620, 162, 18);
text('Degree Conferral Date  :  May 20, 2031', 1150, 162, 18);
text('Student No.   :  0000000', 65, 192, 18);
text('Department  :  School of Invented Studies', 620, 192, 18);

// The tables: three panels between four ruled lines.
const TOP = 215;
const BOTTOM = 860;
const X = [55, 603, 1151, 1700];
line(55, TOP, 1700, TOP);
line(55, TOP + 40, 1700, TOP + 40);
line(55, BOTTOM, 1700, BOTTOM);
// The frame runs the whole record, the lines between the tables the tables alone.
line(55, 140, 55, 1010);
line(1700, 140, 1700, 1010);
line(603, TOP, 603, BOTTOM);
line(1151, TOP, 1151, BOTTOM);
line(55, 1010, 1700, 1010);

const PITCH = 30;
const panel = (k, items) => {
  const x = X[k];
  text('Type', x + 30, TOP + 20, 17);
  text('Course Title', x + 200, TOP + 20, 17, 'center');
  text('Credits', x + 420, TOP + 20, 17, 'center');
  text('Grade', x + 500, TOP + 20, 17, 'center');
  let y = TOP + 40 + 26;
  for (const item of items) {
    if (item.term) {
      text(item.term, x + 274, y, 20, 'center');
      y += PITCH + 4;
    } else if (item.totals) {
      line(x + 25, y - 14, x + 520, y - 14, 1, [3, 3]);
      for (const [label, value] of item.totals) {
        text(label, x + 30, y, 18);
        text(`:  ${value}`, x + 250, y, 18);
        y += PITCH - 4;
      }
      line(x + 25, y - 12, x + 520, y - 12, 1, [3, 3]);
      y += 10;
    } else {
      // A row: its title's lines, its values centred on them.
      const lines = item.title;
      const mid = y + ((lines.length - 1) * PITCH) / 2;
      lines.forEach((t, i) => text(t, x + 80, y + i * PITCH));
      if (item.type) text(item.type, x + 30, mid);
      text(item.credits, x + 420, mid, 20, 'center');
      text(item.grade, x + 500, mid, 20, 'center');
      y += lines.length * PITCH + 6;
    }
  }
};
const row = (type, title, credits, grade) => ({ type, title: Array.isArray(title) ? title : [title], credits, grade });
panel(0, [
  { term: 'Spring 2028' },
  row('LM', 'Lantern Optics Workshop I', '1', 'A0'),
  row('LM', 'Lantern Optics I', '3', 'A-'),
  row('LM', ['Harbour Rhetoric: Signals and', 'Tidal Letters'], '2', 'A+'),
  row('LM', 'Tidal Systems', '3', 'B0'),
  { totals: [['Attempted Credits', '9'], ['Earned Credits', '9'], ['Grade Point Average', '3.65 (91.5/100)']] },
  { term: 'Fall 2028' },
  row('QM', 'Beacon Design', '3', 'B+'),
  row('QM', 'Harbour Mapping Studio', '3', 'A0'),
]);
panel(1, [
  row('QM', ['Lantern Survey I - Mapping of', 'Harbour Signals across', 'Tidal Basins'], '3', 'S'),
  row('QM', 'Beacon Theory', '3', 'C-'),
  { totals: [['Attempted Credits', '12'], ['Earned Credits', '12'], ['Grade Point Average', '3.20 (86.0/100)']] },
  { term: 'Winter 2028' },
  row('QM', 'Lantern Practicum', '2', 'S'),
  { totals: [['Attempted Credits', '2'], ['Earned Credits', '2']] },
]);
panel(2, [
  { term: 'Summer 2029 (EXCH)' },
  { term: '(EXU, 2029/07/02~2029/08/09)' },
  row('', 'Beacon Engineering', '4', 'C+'),
  row('', 'Harbour Logic', '4', 'B+'),
  { totals: [['Attempted Credits', '8'], ['Earned Credits', '8'], ['Grade Point Average', '3.05']] },
  { term: 'Distance Study via Example Platform, Fall 2029' },
  row('QM', ['Lantern Signals Practitioner', 'Award'], '2', 'S'),
  { totals: [['Cumulative Attempted Credits', '27'], ['Cumulative Earned Credits', '27']] },
]);

// The foot.
text('This record is invented for the self-check’s tests; it names no real person or school.', 65, 900, 17);
text('Office of Academic Records', 1300, 960, 22);

const rgba = ctx.getImageData(0, 0, W, H).data;
const gray = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) gray[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);

// One page, the image over all of it, and no text: a scan.
const scanPdf = (pixels, colorSpace) => {
  const image = deflateSync(pixels, { level: 9 });
  const content = 'q 842 0 0 595 0 0 cm /Im1 Do Q';
  const parts = [];
  const offsets = [0];
  let length = 0;
  const push = (chunk) => {
    const b = typeof chunk === 'string' ? Buffer.from(chunk, 'latin1') : chunk;
    parts.push(b);
    length += b.length;
  };
  push('%PDF-1.4\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>',
    [`<< /Length ${content.length} >>\nstream\n`, Buffer.from(content, 'latin1'), '\nendstream'],
    [`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /${colorSpace} /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.length} >>\nstream\n`, image, '\nendstream'],
  ];
  objects.forEach((body, i) => {
    offsets.push(length);
    push(`${i + 1} 0 obj\n`);
    for (const piece of Array.isArray(body) ? body : [body]) push(piece);
    push('\nendobj\n');
  });
  const xref = length;
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objects.length; i++) push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(parts);
};
writeFileSync(join(here, 'panel-scan-transcript.pdf'), scanPdf(gray, 'DeviceGray'));
console.log('wrote tests/fixtures/panel-scan-transcript.pdf');

// The same page under five red seals (red-team RT-286): over the heading, the
// student's box and the registrar's line — none touches a table. They lower
// the page's reading enough that the cleaned copy is read too, and it used to
// be read as ONE page: the rows strung across the three tables and three of
// the ten courses were lost. Each seal multiplies the paper by its ink: an
// outer ring 9 px wide, an inner ring, and inside it eight spokes and a
// circle (centre x, y and radius in pixels).
const INK = [215, 50, 30];
const SEALS = [[877, 100, 70], [250, 177, 36], [760, 177, 36], [1290, 165, 36], [1425, 955, 90]];
const rgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = rgba[i * 4 + k];
for (const [cx, cy, r] of SEALS) {
  for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d > r) continue;
      let inked = d > r - 9 || (d > r - 26 && d < r - 22);
      if (!inked && d < r - 34) {
        if (Math.abs(d - (r - 34) / 2) < 3) inked = true;
        for (let k = 0; k < 8 && !inked; k++) {
          const ux = Math.cos((k * Math.PI) / 4);
          const uy = Math.sin((k * Math.PI) / 4);
          if (dx * ux + dy * uy >= 0 && Math.abs(dy * ux - dx * uy) < 3) inked = true;
        }
      }
      if (!inked) continue;
      const i = (y * W + x) * 3;
      for (let k = 0; k < 3; k++) rgb[i + k] = Math.round((rgb[i + k] * INK[k]) / 255);
    }
  }
}
writeFileSync(join(here, 'panel-scan-sealed-transcript.pdf'), scanPdf(rgb, 'DeviceRGB'));
console.log('wrote tests/fixtures/panel-scan-sealed-transcript.pdf');
