// Two layout rules from a master's record of another university (DGS
// 2026-12-06), pinned on invented pages:
// 1. A field label repeated in every term's totals block ("QTR   ATTEMPTED:
//    9.0 EARNED: 9.0 GPA:   3.50", the same labels at the same places each
//    term) is no tiled watermark. Dropped, it left "QTR   9.0   9.0 GPA:" to
//    read as a course.
// 2. A right column of course codes and abbreviations under an indented term
//    header is a column: read merged with the left one, its rows took the
//    left column's terms and its own term's courses were lost.
// Every run here is invented (CLAUDE.md: nothing from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dropWatermarks, runsToLines, type Run } from '../src/transcript/layout.ts';

const W = 612;
const run = (x: number, y: number, text: string, width = text.length * 4.6): Run => ({ x, y, text, width });

/** One term's totals block, word by word, from x0 on the line at y. */
const totals = (x0: number, y: number, n: string): Run[] => [
  run(x0, y, 'QTR'), run(x0 + 57, y, 'ATTEMPTED:'), run(x0 + 105, y, n), run(x0 + 120, y, 'EARNED:'), run(x0 + 157, y, n), run(x0 + 175, y, 'GPA:'), run(x0 + 205, y, '3.50'),
  run(x0, y - 10, 'CUM'), run(x0 + 30, y - 10, 'ATTEMPTED:'), run(x0 + 78, y - 10, n), run(x0 + 93, y - 10, 'EX'), run(x0 + 107, y - 10, 'EARNED:'), run(x0 + 144, y - 10, n), run(x0 + 161, y - 10, 'TTL'), run(x0 + 179, y - 10, 'EARNED:'), run(x0 + 216, y - 10, n),
  run(x0, y - 20, 'CUM'), run(x0 + 30, y - 20, 'GRADED'), run(x0 + 62, y - 20, 'AT:'), run(x0 + 80, y - 20, n), run(x0 + 98, y - 20, 'GRADE'), run(x0 + 126, y - 20, 'PTS:'), run(x0 + 150, y - 20, '31.5'),
];

/** A course row: code, number, title, credits, grade. */
const row = (x0: number, y: number, subject: string, num: string, title: string, credits: string, grade: string): Run[] => [
  run(x0, y, subject), run(x0 + 32, y, num), run(x0 + 55, y, title), run(x0 + 190, y, credits), run(x0 + 215, y, grade),
];

/** A two-column page: three terms on the left, the latest term on the right
 * under an indented header, then a summary box; the right column's left edge
 * holds codes and abbreviations, and only three longer words. */
function page(): Run[] {
  const runs: Run[] = [run(45, 780, 'UNIVERSITY OF EXAMPLE   RECORD OF STUDY', 500)];
  let y = 760;
  for (const [term, i] of [['AUTUMN 2030', 1], ['WINTER 2031', 2], ['SPRING 2031', 3]] as const) {
    runs.push(run(102, (y -= 12), term));
    runs.push(...row(45, (y -= 10), 'QZ', `5${i}1`, 'LANTERN STUDIES', '3.0', '3.6'));
    runs.push(...row(45, (y -= 10), 'QZ P', `5${i}2`, 'KITE METHODS', '3.0', '3.9'));
    runs.push(...row(45, (y -= 10), 'QZ P', `5${i}3`, 'HARBOUR SIGNALS', '3.0', '4.0'));
    runs.push(...totals(45, (y -= 10), '9.0'));
    y -= 20;
  }
  y = 760;
  runs.push(run(383, (y -= 12), 'SUMMER 2031'));
  runs.push(...row(326, (y -= 10), 'QZ', '601', 'FIELD PRACTICE', '4.0', 'CR'));
  runs.push(...row(326, (y -= 10), 'QZ P', '602', 'TIDE TABLES', '3.0', '3.7'));
  runs.push(...row(326, (y -= 10), 'QZ P', '603', 'STAR CHARTS', '2.0', '3.8'));
  runs.push(...totals(321, (y -= 10), '9.0'));
  y -= 20;
  runs.push(run(321, (y -= 12), 'CUMULATIVE CREDIT SUMMARY:'));
  runs.push(run(326, (y -= 10), 'EX'), run(345, y, 'CREDITS'), run(385, y, 'ATTEMPTED'), run(450, y, '36.0'));
  runs.push(run(326, (y -= 10), 'EX'), run(345, y, 'CREDITS'), run(385, y, 'EARNED'), run(450, y, '36.0'));
  runs.push(run(326, (y -= 10), 'EX'), run(345, y, 'GRADE'), run(385, y, 'POINTS'), run(450, y, '126.0'));
  runs.push(run(331, (y -= 12), 'INVENTED DEGREE'));
  runs.push(run(326, (y -= 10), 'EXAMPLE STUDIES'));
  return runs;
}

describe('a totals block’s labels are no watermark (DGS 2026-12-06)', () => {
  it('keeps every label of a block repeated term after term', () => {
    const runs = [...totals(45, 700, '9.0'), ...totals(45, 640, '8.0'), ...totals(45, 580, '9.0'), ...totals(45, 520, '7.0'), ...totals(45, 460, '9.0'), ...totals(321, 700, '9.0')];
    assert.equal(dropWatermarks(runs).length, runs.length);
  });
  it('still drops a tiled phrase with no colon', () => {
    const tiles = [100, 250, 400].flatMap((x) => [700, 600, 500].map((y) => run(x, y, 'SAMPLECOPY')));
    const kept = dropWatermarks([...tiles, ...totals(45, 650, '9.0')]);
    assert.equal(kept.filter((r) => r.text === 'SAMPLECOPY').length, 0);
    assert.equal(kept.length, totals(45, 650, '9.0').length);
  });
});

describe('a right column of codes under an indented term header (DGS 2026-12-06)', () => {
  it('is read after the left column, its rows on lines of their own', () => {
    const lines = runsToLines(page(), W);
    const lastLeft = lines.findIndex((l) => /^QZ P {3}533 {3}HARBOUR SIGNALS/.test(l));
    const rightTerm = lines.indexOf('SUMMER 2031');
    assert.ok(lastLeft >= 0 && rightTerm > lastLeft, lines.join('\n'));
    assert.ok(lines.some((l) => /^QZ {3}601 {3}FIELD PRACTICE {3}4\.0 {3}CR$/.test(l)), lines.join('\n'));
    assert.ok(!lines.some((l) => /HARBOUR SIGNALS.*(?:SUMMER|FIELD PRACTICE|TIDE TABLES)/.test(l)), lines.join('\n'));
  });
});
