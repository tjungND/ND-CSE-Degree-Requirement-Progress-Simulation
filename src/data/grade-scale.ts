// A university's table from a printed MARK to a letter grade (DGS 2026-12-05:
// "use this table to convert from the mark to the letter grade", for a
// university whose transcripts print a mark — a percentage — where a letter
// would be). The DGS writes it in the Universities tab's `grade_scale` cell,
// one range per letter, separated by semicolons:
//
//   A 93-100; B 85-92; C 77-84; D 70-76; F below 70
//
// (an invented table: every real one is the DGS's to enter). A range may be
// written highest first or with a tilde ("100~93"), as a key prints it, and a
// letter for one mark alone as that mark ("D 60"). The transcript
// import fills in the letter of each row whose mark falls in a range; a mark in
// no range, or a result that is not a number (a pass, a withdrawal), is left
// for the student to read, as before. A letter the app's grade scale does not
// have is read the way the import reads it printed: A+ as A, D+ and D− as D.
import type { Grade } from '../engine/types.ts';

/** One range of a table: marks from `low` to `high` (both included), or —
 * written "below 70" — every mark under `high`. */
export interface GradeBand {
  /** The app's letter for the range. */
  letter: Grade;
  /** The letter as the DGS wrote it ("A+"), for the preview's note. */
  written: string;
  low: number;
  high: number;
  /** "below N": `high` itself is not in the range. */
  belowHigh?: true;
}

export type GradeScale = readonly GradeBand[];

/** The letters a table may give, and the app's letter for each. */
const TABLE_LETTERS: Readonly<Record<string, Grade>> = {
  'A+': 'A',
  A: 'A',
  'A-': 'A-',
  'B+': 'B+',
  B: 'B',
  'B-': 'B-',
  'C+': 'C+',
  C: 'C',
  'C-': 'C-',
  'D+': 'D',
  D: 'D',
  'D-': 'D',
  F: 'F',
};

const NUMBER = String.raw`\d{1,3}(?:[.,]\d{1,3})?`;
const toNumber = (text: string): number => Number(text.replace(',', '.'));

/** The `grade_scale` cell as a table, or what is wrong with it (in words for a
 * DGS editing a spreadsheet). A blank cell is no table. */
export function parseGradeScale(text: string): { scale: GradeBand[] } | { problem: string } {
  // Ranges are separated by semicolons or line breaks; a comma works too
  // where a letter follows it ("A 93-100, B 85-92").
  const entries = text
    .split(new RegExp(String.raw`[;\n]|,(?=\s*[A-Fa-f][+\-−–]?\s)`))
    .map((s) => s.trim())
    .filter((s) => s !== '');
  if (entries.length === 0) return { problem: 'it has no ranges' };
  const scale: GradeBand[] = [];
  for (const entry of entries) {
    // A range "85-92" (or "85~92", either way round, as a key may print it
    // highest first), one mark alone ("D 60"), or "below 70".
    const m = new RegExp(String.raw`^([A-Fa-f])\s*([+\-−–]?)\s*:?\s+(?:(${NUMBER})\s*%?(?:\s*[-–—~～]\s*(${NUMBER}))?|(?:below|under|<)\s*(${NUMBER}))\s*%?$`, 'i').exec(entry);
    if (!m) return { problem: `“${entry}” is not a letter and a range of marks (write it like “B 85-92”, “D 60”, or “F below 70”)` };
    const written = `${m[1]!.toUpperCase()}${m[2] === '+' ? '+' : m[2] ? '-' : ''}`;
    const letter = TABLE_LETTERS[written];
    if (letter === undefined) return { problem: `“${written}” in “${entry}” is not a letter grade (A+ to D-, or F)` };
    if (m[5] !== undefined) {
      scale.push({ letter, written, low: -Infinity, high: toNumber(m[5]), belowHigh: true });
      continue;
    }
    const first = toNumber(m[3]!);
    const second = m[4] !== undefined ? toNumber(m[4]) : first;
    scale.push({ letter, written, low: Math.min(first, second), high: Math.max(first, second) });
  }
  // Two ranges sharing a mark would give it two letters: refused, never guessed.
  for (let i = 0; i < scale.length; i++) {
    for (let j = i + 1; j < scale.length; j++) {
      const a = scale[i]!;
      const b = scale[j]!;
      const apart = endsBefore(a, b) || endsBefore(b, a);
      if (!apart) return { problem: `the ranges for ${a.written} and ${b.written} overlap, so a mark in both would have two letters` };
    }
  }
  return { scale };
}

/** Does every mark of `a` lie below every mark of `b`? */
function endsBefore(a: GradeBand, b: GradeBand): boolean {
  if (b.belowHigh) return false; // "below N" reaches down to every mark
  return a.belowHigh ? a.high <= b.low : a.high < b.low;
}

/** The number a printed mark carries — "87", "87.5", "87%", "14,5", the 16 of
 * "16/20", the 61 of "61 CR" (a band printed beside it) — or undefined when the
 * result is not a mark ("PAS", "WDN", "Very Good"). */
export function markNumber(mark: string): number | undefined {
  const m = new RegExp(String.raw`^\s*(${NUMBER})\s*(?:%|\/\s*\d{1,3})?(?:\s+[A-Za-z]{1,3})?\s*$`).exec(mark);
  return m ? toNumber(m[1]!) : undefined;
}

/** The letter a table gives a printed mark, or undefined: not a mark, or a
 * mark in none of its ranges. */
export function gradeFromScale(scale: GradeScale | undefined, mark: string | undefined): Grade | undefined {
  if (scale === undefined || mark === undefined) return undefined;
  const n = markNumber(mark);
  if (n === undefined) return undefined;
  return scale.find((b) => (b.belowHigh ? n < b.high : n >= b.low && n <= b.high))?.letter;
}

/** The table as the preview's note prints it: "A 93–100, B 85–92, D 60, …, F below 70". */
export function gradeScaleText(scale: GradeScale): string {
  const num = (n: number) => String(n);
  return scale.map((b) => (b.belowHigh ? `${b.written} below ${num(b.high)}` : b.low === b.high ? `${b.written} ${num(b.low)}` : `${b.written} ${num(b.low)}–${num(b.high)}`)).join(', ');
}
