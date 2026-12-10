// Generates tests/fixtures/grid-scan-transcript.pdf (DGS 2026-12-09, "Yes,
// try it": a scanned bachelor's record printed as one ruled table — a rule
// between every two cells and under every row — that read no course at all):
// an IMAGE-ONLY page, 150 dpi, in that layout — "Course   Category   Credit
// Score", the year's terms as headings across the table, the page a little
// skewed, the table printed over a light hatching, as security paper is. Read as a
// page the engine passes the hatched table by; read cell by cell
// (src/transcript/ocr-grid.ts) its rows come back. The e2e reads it through
// the app's OCR (scripts/e2e/drive-transcript.mjs). Every word and figure is
// invented (CLAUDE.md: nothing from a transcript on GitHub).
//
// Drawn with @napi-rs/canvas, which pdfjs-dist installs as an optional
// dependency (dev only — the committed PDF needs nothing):
//   node tests/fixtures/make-grid-scan-fixture.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { createCanvas } from '@napi-rs/canvas';

const here = dirname(fileURLToPath(import.meta.url));

// A4 portrait (595 × 842 pt) at 150 dpi.
const W = 1240;
const H = 1754;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#ffffff';
ctx.fillRect(0, 0, W, H);
ctx.fillStyle = '#111111';
ctx.strokeStyle = '#222222';
ctx.textBaseline = 'middle';
const FONT = 'Times New Roman, Times, serif';
const text = (s, x, y, size = 19, align = 'left') => {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
};
const line = (x0, y0, x1, y1, width = 2) => {
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
};

// A security print under the table: fine light hatching, as many
// registrars' papers carry (the heading above it printed clear).
ctx.save();
ctx.beginPath();
ctx.rect(0, 240, W, 560);
ctx.clip();
ctx.strokeStyle = '#b4b4b4';
ctx.lineWidth = 1;
for (let k = -H; k < W; k += 7) {
  ctx.beginPath();
  ctx.moveTo(k, 0);
  ctx.lineTo(k + H, H);
  ctx.stroke();
}
ctx.restore();
ctx.strokeStyle = '#222222';
// A scan is never quite square: the whole page a quarter of a degree turned.
ctx.translate(40, 20);
ctx.rotate(0.0045);

text('Example Polytechnic of Lanterns', W / 2 - 40, 90, 34, 'center');
text('Record of Undergraduate Studies', W / 2 - 40, 140, 26, 'center');
text('Student: SAMPLE STUDENT      Matriculated: 2030      Programme: Lantern Engineering', 80, 200, 19);

// The table: four columns, a rule between every two cells and under every row.
const cols = [70, 560, 660, 735, 810];
const ROW = 34;
const rows = [
  { head: ['Course', 'Category', 'Credit', 'Score'] },
  { term: 'Academic Year 2030-2031  1 Term' },
  { cells: ['Harbour Signals and Beacons', 'QC', '3', '88'] },
  { cells: ['Basics of Lantern Optics', 'QC', '4', '91'] },
  { cells: ['Tide Tables', 'QE', '2', 'B'] },
  { cells: ['Rope Work and Knots', 'QC', '1', '84'] },
  { cells: ['Coastal Mapping (I)', 'QC', '3.5', '79'] },
  { cells: ['Physical Training (I)', 'QP', '1', '95'] },
  { term: 'Academic Year 2030-2031  2 Term' },
  { cells: ['Star Charts and Almanacs', 'QC', '2.5', '86'] },
  { cells: ['Ship Stability', 'QC', '3', 'A'] },
  { cells: ['Lighthouse Keeping Drill', 'QE', '2', 'P'] },
  { cells: ['Weather Routing', 'QC', '4', '77'] },
  { cells: ['Physical Training (II)', 'QP', '1', '90'] },
];
const top = 250;
const bottom = top + ROW * rows.length;
line(cols[0], top, cols[cols.length - 1], top, 2.5);
rows.forEach((row, k) => {
  const y0 = top + ROW * k;
  const y1 = y0 + ROW;
  line(cols[0], y1, cols[cols.length - 1], y1, 2.5);
  const mid = (y0 + y1) / 2 + 1;
  if (row.term) {
    text(row.term, (cols[0] + cols[cols.length - 1]) / 2, mid, 20, 'center');
    return;
  }
  // The inner rules run through every row but the headings.
  for (const x of cols.slice(1, -1)) line(x, y0, x, y1, 2.5);
  const values = row.head ?? row.cells;
  text(values[0], cols[0] + 6, mid, 20);
  for (let c = 1; c < 4; c++) text(values[c], (cols[c] + cols[c + 1]) / 2, mid, 20, 'center');
});
line(cols[0], top, cols[0], bottom, 2.5);
line(cols[cols.length - 1], top, cols[cols.length - 1], bottom, 2.5);
text('Remarks: this record is invented for the self-check’s tests; it names no real person or school.', 80, bottom + 60, 17);
text('Registrar of the Example Polytechnic', 760, bottom + 140, 20);

const rgba = ctx.getImageData(0, 0, W, H).data;
const gray = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) gray[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
const image = deflateSync(gray, { level: 9 });
// One page, the image over all of it, and no text: a scan.
const content = 'q 595 0 0 842 0 0 cm /Im1 Do Q';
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
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>',
  [`<< /Length ${content.length} >>\nstream\n`, Buffer.from(content, 'latin1'), '\nendstream'],
  [`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.length} >>\nstream\n`, image, '\nendstream'],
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
writeFileSync(join(here, 'grid-scan-transcript.pdf'), Buffer.concat(parts));
console.log('wrote tests/fixtures/grid-scan-transcript.pdf');
