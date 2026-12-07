// Generates tests/fixtures/logo-name-transcript.pdf (DGS 2026-12-07: "Like
// many other transcripts, the university name is shown in the left top corner
// as an image. When a transcript's university name is not found, can you
// attempt the OCR additionally to infer the university name?"): a TEXT-LAYER
// transcript whose university is named only in the logo, an image at the top
// left — a crest and the name in capitals under it. Nothing in the text names
// an institution, so the import's name box opens empty and the e2e waits for
// the text reader to fill it in from the logo. Every word and figure is
// invented (CLAUDE.md: nothing from a transcript on GitHub).
//
// The logo is drawn with @napi-rs/canvas, which pdfjs-dist installs as an
// optional dependency (dev only — the committed PDF needs nothing):
//   node tests/fixtures/make-logo-fixture.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { createCanvas } from '@napi-rs/canvas';

const here = dirname(fileURLToPath(import.meta.url));

// The logo: 4 px per point at 230 × 64 pt on the page (288 dpi).
const W = 920;
const H = 256;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#ffffff';
ctx.fillRect(0, 0, W, H);
ctx.strokeStyle = '#7a1f1f';
ctx.fillStyle = '#7a1f1f';
// An invented crest: a ring, a wave and a star — no lettering in it.
ctx.lineWidth = 10;
ctx.beginPath();
ctx.arc(110, 110, 85, 0, Math.PI * 2);
ctx.stroke();
ctx.lineWidth = 8;
ctx.beginPath();
ctx.moveTo(50, 130);
ctx.bezierCurveTo(80, 100, 110, 160, 170, 120);
ctx.stroke();
ctx.beginPath();
for (let i = 0; i < 10; i++) {
  const a = (Math.PI / 5) * i - Math.PI / 2;
  const r = i % 2 === 0 ? 34 : 14;
  ctx.lineTo(110 + r * Math.cos(a), 72 + r * Math.sin(a));
}
ctx.closePath();
ctx.fill();
// The name, in capitals beside the crest, as a letterhead prints it.
ctx.font = 'bold 46px Arial';
ctx.fillText('EXAMPLE HARBOUR', 230, 105);
ctx.fillText('UNIVERSITY', 230, 165);

const rgba = ctx.getImageData(0, 0, W, H).data;
const gray = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) gray[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
const image = deflateSync(gray);

// The text layer — a record that names no institution.
const LINES = [
  'Record of Graduate Study',
  'Name: Sample Student   Student No: 0000000',
  'Programme: Master of Science (Computer Science)',
  '',
  'Fall 2031',
  'HBR 6010   Harbour Signal Theory          3.0   A',
  'HBR 6020   Tidal Data Structures          3.0   A-',
  '',
  'Spring 2032',
  'HBR 6110   Lantern Network Design         3.0   B+',
  '',
  'Cumulative GPA: 3.78',
  'This record is invented for the self-check’s tests; it names no real person or school.',
];
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/’/g, "'");
let text = 'q 230 0 0 64 40 712 cm /Im1 Do Q\nBT /F1 9 Tf 40 690 Td 12 TL\n';
for (const line of LINES) text += `(${esc(line)}) Tj T*\n`;
text += 'ET';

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
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> /XObject << /Im1 6 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  [`<< /Length ${text.length} >>\nstream\n`, Buffer.from(text, 'latin1'), '\nendstream'],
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
writeFileSync(join(here, 'logo-name-transcript.pdf'), Buffer.concat(parts));
console.log('wrote tests/fixtures/logo-name-transcript.pdf');
