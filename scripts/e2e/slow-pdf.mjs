// A transcript PDF that takes a while to read (red-team RT-114 and RT-129,
// 2026-12-11): its first page holds the transcript's lines, and hundreds of
// pages of an invented notes legend follow, so the read runs long enough for
// the e2e to act while it does — Reset, Simulate, another row's Import.
// Written into the e2e output folder at each run, never committed.
import { writeFileSync } from 'node:fs';

/** A text PDF: `first` on page 1, then `filler` pages of 50 legend lines. */
export function writeSlowPdf(path, first, filler) {
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const stream = (lines) => {
    let text = 'BT /F1 9 Tf 40 760 Td 12 TL\n';
    for (const line of lines) text += `(${esc(line)}) Tj T*\n`;
    return text + 'ET';
  };
  const pages = [first, ...Array.from({ length: filler }, (_, p) => Array.from({ length: 50 }, (_, k) => `Notes legend page ${p + 2} line ${k + 1}: grades and symbols are explained on the back of this record`))];
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (const lines of pages) {
    const text = stream(lines);
    const pageNo = objects.length + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageNo + 1} 0 R >>`);
    objects.push(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    kids.push(`${pageNo} 0 R`);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  writeFileSync(path, Buffer.from(pdf, 'latin1'));
  return path;
}

/** Invented lines of a Notre Dame unofficial transcript (three courses). */
export const SLOW_ND_FIRST_PAGE = [
  'University of Notre Dame',
  'Unofficial Academic Transcript',
  'This is not an official transcript.',
  'Name : Sample Q. Student',
  'INSTITUTION CREDIT',
  'Fall Semester 2025',
  'CSE 60641 GR Graduate Operating Systems A 3.000 12.000',
  'CSE 63801 GR Research Seminar I S 1.000 0.000',
  'Spring Semester 2026',
  'CSE 60111 GR Complexity and Algorithms A- 3.000 11.001',
];

/** Invented lines of another university's transcript (four courses). */
export const SLOW_EXTERNAL_FIRST_PAGE = [
  'Example Polytechnic University',
  'Official Transcript',
  'Program: Master of Science, Computer Science',
  'Fall 2015',
  'CS 60001   Invented Topic One     3.0   A',
  'CS 60002   Invented Topic Two     3.0   A-',
  'Spring 2016',
  'CS 60003   Invented Topic Three   3.0   B+',
  'CS 60004   Invented Topic Four    3.0   A',
];
