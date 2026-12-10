// A scanned ruled record's cells read by their place (DGS 2026-12-10). The
// engine dropped the decimal point from some credits cells ("400" for 4.00),
// read a grade's plus as "t" or "*", a section sign for an S, and the table's
// rules as marks glued to the titles; a skewed scan split one term header's
// dates off onto a line of their own; a table's last row had its values on the
// line above; and a seal's strokes under a table read as that row's grade.
// Every line here is invented, written fresh in those shapes (an apiculture
// school that does not exist); only the column headers and the "Level-N
// Term-M" / "Session" vocabulary the reader must recognise are generic.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ocrCellCorrection, parseExternalTranscript, titleRuleMarkOff } from '../src/transcript/external.ts';
import type { LineGeometry } from '../src/transcript/ocr-lines.ts';

const SCHOOL = 'LAKESHORE INSTITUTE OF APICULTURE';
const HEADER = 'Course No   Course Title   Credits   Grade   Grade Point';
/** Three rows that print their credits whole, right before a letter grade —
 * the record's own evidence of what its credits cells hold. */
const WHOLE_ROWS = [
  'BEE 211   Hive Hygiene   4.00   B+   3.30',
  'BEE 212   Hive Hygiene Laboratory   1.50   A   3.80',
  'BEE 213   Pollination Ecology   4.00 | B   3.00',
];
const ocr = (lines: string[], geometry?: (LineGeometry | undefined)[]) => parseExternalTranscript(lines, lines.map(() => 88), geometry ? { geometry } : {});
const row = (lines: string[], code: string, geometry?: (LineGeometry | undefined)[]) => {
  const c = ocr(lines, geometry).courses.find((x) => x.courseId === code);
  return c && { title: c.title, credits: c.credits, grade: c.grade, rawGrade: c.rawGrade, flagged: c.lowConfidence === true, read: c.ocrRead, year: c.year, season: c.season };
};

describe('titleRuleMarkOff — a table rule read at a scanned title\'s edges', () => {
  it('takes a mark alone, or glued to the first word, off the start', () => {
    assert.deepEqual(titleRuleMarkOff(['|', 'Hive', 'Hygiene']), ['Hive', 'Hygiene']);
    assert.deepEqual(titleRuleMarkOff(['|', ']', 'Hive', 'Hygiene']), ['Hive', 'Hygiene']);
    assert.deepEqual(titleRuleMarkOff(['|Pollination', 'Ecology']), ['Pollination', 'Ecology']);
    assert.deepEqual(titleRuleMarkOff(['[Swarming']), ['Swarming']);
    assert.deepEqual(titleRuleMarkOff(['¦Queen', 'Rearing']), ['Queen', 'Rearing']);
  });
  it('takes a mark, colon or dash alone off the end', () => {
    assert.deepEqual(titleRuleMarkOff(['Field', 'Apiary', 'Survey', ':']), ['Field', 'Apiary', 'Survey']);
    assert.deepEqual(titleRuleMarkOff(['Nectar', 'Flows', '|']), ['Nectar', 'Flows']);
    assert.deepEqual(titleRuleMarkOff(['Nectar', 'Flows', '—']), ['Nectar', 'Flows']);
  });
  it('keeps a bracket the title closes, a mark inside the title, and a title that is only a mark', () => {
    assert.deepEqual(titleRuleMarkOff(['[Lab]', 'Wax', 'Processing']), ['[Lab]', 'Wax', 'Processing']);
    assert.deepEqual(titleRuleMarkOff(['[Wax', 'Processing]']), ['[Wax', 'Processing]']);
    assert.deepEqual(titleRuleMarkOff(['Hive', '|', 'Hygiene']), ['Hive', '|', 'Hygiene']);
    assert.deepEqual(titleRuleMarkOff(['|']), ['|']);
    assert.deepEqual(titleRuleMarkOff(['Bees:', 'Biology']), ['Bees:', 'Biology']);
  });
});

describe('ocrCellCorrection — a section sign', () => {
  it('is the S it was printed as, only as a whole token', () => {
    assert.equal(ocrCellCorrection('§'), 'S');
    assert.notEqual(ocrCellCorrection('§.0'), 'S');
    assert.notEqual(ocrCellCorrection('§§'), 'S');
  });
});

describe('a credits cell whose decimal point the scan lost', () => {
  const page = (...rows: string[]) => [SCHOOL, 'Session 2032-33   Level-2 Term-1', HEADER, ...WHOLE_ROWS, ...rows];
  it('is the value the record prints in that place, flagged with the scan\'s reading', () => {
    // Before: the grade point after the grade was taken for the credits.
    assert.deepEqual(row(page('BEE 215   Wax Processing   400   A-   3.70'), 'BEE 215'), {
      title: 'Wax Processing', credits: 4, grade: 'A-', rawGrade: undefined, flagged: true, read: { credits: '400' }, year: 2032, season: 'fall',
    });
    assert.deepEqual(row(page('BEE 216   Wax Processing Laboratory   150 | A   3.80'), 'BEE 216')?.credits, 1.5);
    // …and a "000" is no grade: 0.00 when the record prints 0.00 so.
    const zero = page('BEE 210   Apiary Safety   0.00   S   0.00', 'BEE 209   Bee Anatomy   000   S   0.00');
    assert.deepEqual([row(zero, 'BEE 209')?.credits, row(zero, 'BEE 209')?.grade], [0, 'S']);
  });
  it('is left as the scan read it when the record never prints that value so, or prints fewer than three such cells', () => {
    // 2.50 is printed nowhere right before a grade.
    assert.notEqual(row(page('BEE 218   Swarm Control   250 | B   3.00'), 'BEE 218')?.credits, 2.5);
    // Two cells of evidence are not enough.
    const thin = [SCHOOL, 'Session 2032-33   Level-2 Term-1', HEADER, ...WHOLE_ROWS.slice(0, 2), 'BEE 215   Wax Processing   400   A-   3.70'];
    assert.notEqual(row(thin, 'BEE 215')?.credits, 4);
    // A text layer is never corrected.
    const text = parseExternalTranscript(page('BEE 215   Wax Processing   400   A-   3.70')).courses.find((c) => c.courseId === 'BEE 215');
    assert.notEqual(text?.credits, 4);
  });
});

describe('a grade whose plus the scan misread', () => {
  const page = (...rows: string[]) => [SCHOOL, 'Session 2032-33   Level-2 Term-1', HEADER, ...WHOLE_ROWS, ...rows];
  // (The app counts an A+ as an A — DECISIONS 2026-09-05.)
  it('reads "At" as A+, flagged with the scan\'s reading', () => {
    // Before: the grade point after it was taken for the credits, and "4.00 |
    // At" for words of the title.
    assert.deepEqual(row(page('BEE 217   Queen Rearing   4.00 | At   4.00'), 'BEE 217'), {
      title: 'Queen Rearing', credits: 4, grade: 'A', rawGrade: undefined, flagged: true, read: { grade: 'At' }, year: 2032, season: 'fall',
    });
    // Both cells at once.
    assert.deepEqual(row(page('BEE 219   Nectar Flows   150 | At   4.00'), 'BEE 219')?.read, { credits: '150', grade: 'At' });
  });
  it('reads "A*" as A+ only on a record that prints A+', () => {
    const withPlus = page('BEE 220   Brood Diseases   4.00 | A+   4.00', 'BEE 221   Royal Jelly   4.00 | A*   4.00');
    assert.deepEqual([row(withPlus, 'BEE 221')?.grade, row(withPlus, 'BEE 221')?.read], ['A', { grade: 'A*' }]);
    // "A*" is a grade of its own on another scale: never A+ unasked.
    assert.equal(row(page('BEE 221   Royal Jelly   4.00 | A*   4.00'), 'BEE 221')?.read, undefined);
  });
  it('reads a section sign alone as the S printed there', () => {
    assert.equal(row(page('BEE 222   Apiary Practice   1.50 | §   -'), 'BEE 222')?.grade, 'S');
  });
});

describe('X for a course continued into the next term', () => {
  const page = (...key: string[]) => [SCHOOL, ...key, 'Session 2032-33   Level-4 Term-1', HEADER, ...WHOLE_ROWS, 'BEE 401   Apiary Project   3.00   X'];
  it('is in progress when the record\'s key says so', () => {
    assert.equal(row(page('Key:   A+   4.00   X = continuing into the next term'), 'BEE 401')?.grade, 'IP');
  });
  it('is no grade the app knows without that key', () => {
    assert.notEqual(row(page(), 'BEE 401')?.grade, 'IP');
  });
});

describe('a level\'s term header whose dates the scan lost', () => {
  const dated = [
    SCHOOL,
    'Session 2032-33   Level-2 Term-1 (March,2033-October, 2033)',
    HEADER,
    ...WHOLE_ROWS,
    'Session 2032-33   Level-2 Term-2 (December,2033-June, 2034)',
    HEADER,
    'BEE 221   Royal Jelly   4.00   B   3.00',
    'BEE 222   Apiary Practice   1.50   A-   3.70',
    // The dates went to a line of their own; the header keeps its session.
    '-1 (January,2035-September, 2035)',
    'Session 2032-33   Level-3 Term',
    HEADER,
    'BEE 311   Mead Making   4.00   A   3.80',
  ];
  it('leaves its rows\' term unread on a record whose other such headers print their dates', () => {
    assert.deepEqual([row(dated, 'BEE 211')?.season, row(dated, 'BEE 211')?.year], ['spring', 2033]);
    assert.deepEqual([row(dated, 'BEE 221')?.season, row(dated, 'BEE 221')?.year], ['fall', 2033]);
    // Not the session's fall 2032 (the term ran from 2034 to 2035).
    assert.deepEqual([row(dated, 'BEE 311')?.season, row(dated, 'BEE 311')?.year], [undefined, undefined]);
  });
  it('still reads the session on a record whose headers print no dates', () => {
    const undated = [SCHOOL, 'Session 2032-33   Level-2 Term-1', HEADER, ...WHOLE_ROWS, 'Session 2033-34   Level-3 Term', HEADER, 'BEE 311   Mead Making   4.00   A   3.80'];
    assert.equal(row(undated, 'BEE 311')?.year, 2033);
  });
});

describe('a table\'s last row whose values its line does not hold', () => {
  const lines = [SCHOOL, 'Session 2032-33   Level-4 Term-1', HEADER, ...WHOLE_ROWS, 'BEE 428   Apiary Business Planning', 'A-   oe'];
  /** Each line 20 px tall, 30 px apart; the last line `gap` px under the row. */
  const geometry = (gap: number, page = 1): (LineGeometry | undefined)[] =>
    lines.map((_, i) => (i < lines.length - 1 ? { page: 1, runs: [], top: 100 + 30 * i, bottom: 120 + 30 * i } : { page, runs: [], top: 120 + 30 * (i - 1) + gap, bottom: 140 + 30 * (i - 1) + gap }));
  it('takes no line lying far under it, on the page or past it, as its values — and is kept, blank and flagged', () => {
    for (const g of [geometry(400), geometry(10, 2)]) {
      const r = row(lines, 'BEE 428', g);
      assert.deepEqual([r?.title, r?.credits, r?.grade, r?.rawGrade, r?.flagged], ['Apiary Business Planning', undefined, undefined, undefined, true]);
    }
  });
  it('still takes the line right under it, as before', () => {
    assert.equal(row(lines, 'BEE 428', geometry(10))?.grade, 'A-');
    assert.equal(row(lines, 'BEE 428')?.grade, 'A-', 'without places, as before');
  });
  it('is kept only right under a row of its own table, with a title of words', () => {
    const blank = [SCHOOL, 'Session 2032-33   Level-4 Term-1', HEADER, ...WHOLE_ROWS, 'BEE 428   Apiary Business Planning'];
    assert.equal(row(blank, 'BEE 428')?.flagged, true);
    // After a line that is no row, or with a title of one word, it is dropped.
    assert.equal(row([...WHOLE_ROWS.length ? [SCHOOL, 'Session 2032-33   Level-4 Term-1', HEADER, ...WHOLE_ROWS] : [], 'Credit Earned: 9.50', 'BEE 428   Apiary Business Planning'], 'BEE 428'), undefined);
    assert.equal(row([...blank.slice(0, -1), 'BEE 428   Apiculture'], 'BEE 428'), undefined);
    // A text layer is as before: a coded line with no values is no row.
    assert.equal(parseExternalTranscript(blank).courses.find((c) => c.courseId === 'BEE 428'), undefined);
  });
});
