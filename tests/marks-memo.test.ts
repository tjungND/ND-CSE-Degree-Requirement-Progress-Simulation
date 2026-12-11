// The consolidated memo of marks (DGS 2026-12-09, "Yes, the memo next"):
// two courses a printed line, a band of two semesters for each year of
// study, no course numbers, read from a scan. Every line below is invented
// fresh — titles, marks, years and the scan's noise — in the SHAPES such a
// scan reads as; none comes from a real record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoRowTerm, readMarksMemo } from '../src/transcript/marks-memo.ts';
import { parseExternalTranscript } from '../src/transcript/external.ts';

const MEMO: string[] = [
  'SAMPLE INSTITUTE OF NAUTICAL STUDIES',
  'SAMPLE MEMO OF MARKS',
  'Year of Admission : 2015-2016',
  '|   S.No   SUBJECT TITLE   GP   GR   CR   S.No   SUBJECT TITLE   GP',
  '|   | SEMESTER   l YEAR   Il SEMESTER   ;',
  // Two rows a line: the left column is the year's first semester.
  '"{ 1 | HARBOUR SURVEY METHODS   7{B+ |2.0|  1 | TIDE TABLES   8|A|45   ¦',
  // The right row's title unread: only the left is a row, and the right's
  // cells after it place it on the left.
  '}| 2 | ROPE AND RIGGING WORK   9[A+]   0.5   |2 | ;: ,,   6|B|20   :',
  // A roman numeral after the dash read as 1; a grade point of 10 with the
  // O glued to it; a course without credit (dashes, 0.0).
  'I | 3 | COASTAL MAPPING - 1   100   {2.5 | 3 | SIGNAL FLAGS ^   -]   -   10.0 ]',
  // One row: its serial continues the left column's count only.
  '% | 4 | KNOT PRACTICE LAB   6 {B}   3.5   e',
  '#  | SEMESTER   Il YEAR   Il SEMESTER   ~',
  '| 1   | NAVIGATION BY STARS   6/8   [35   [1 | CARGO STOWAGE   9|A+ | 2.0   Qe)',
  // A grade point and a letter that disagree; a rule read as a 1 before
  // the credits, a colon for the point.
  '% | 2 | DECK SEAMANSHIP & SAFETY   9 C | 2.0 | 2 | WEATHER ROUTING   71{3B+|   12:5   :',
  // The 9 read as "o"; the right row's serial lost, a course without credit.
  '¦ | o | HULL INSPECTION WORK   10 { O { 3.0   ]FPORT REGULATIONS *   ]-|-[00]',
  // One row after two-row lines: either column's — the term is left blank.
  '(* | 4 | SHIP STABILITY   8|A   [1.0   |',
  '|   Number of Credits registered and secured are 31   ~ +   ;',
  'Issued: March 3, 2020',
];

test('marks memo: two rows a line, each band a year, the grade point checked against the letter', () => {
  const memo = readMarksMemo(MEMO);
  assert.ok(memo);
  assert.equal(memo.admissionYear, 2015);
  assert.equal(memo.credits, 31);
  const rows = memo.rows.map((r) => [r.title, r.letter, r.credits, r.yearOfStudy, r.semester, r.ocrRead]);
  assert.deepEqual(rows, [
    ['HARBOUR SURVEY METHODS', 'B+', 2, 1, 1, undefined],
    ['TIDE TABLES', 'A', 4.5, 1, 2, { credits: '45' }],
    ['ROPE AND RIGGING WORK', 'A+', 0.5, 1, 1, undefined],
    ['COASTAL MAPPING - 1', 'O', 2.5, 1, 1, { grade: '0' }],
    ['KNOT PRACTICE LAB', 'B', 3.5, 1, 1, undefined],
    ['NAVIGATION BY STARS', 'B', 3.5, 2, 1, { grade: '8', credits: '35' }],
    ['CARGO STOWAGE', 'A+', 2, 2, 2, undefined],
    ['DECK SEAMANSHIP & SAFETY', undefined, 2, 2, 1, { grade: '9 C' }],
    ['WEATHER ROUTING', 'B+', 2.5, 2, 2, { credits: '12:5' }],
    ['HULL INSPECTION WORK', 'O', 3, 2, 1, undefined],
    ['SHIP STABILITY', 'A', 1, 2, undefined, undefined],
  ]);
  // The terms: the first semester of year N is the fall of the admission
  // year + N − 1, the second the spring after it; an unplaced row has none.
  assert.deepEqual(memoRowTerm(memo.rows[0]!, memo.admissionYear), { year: 2015, season: 'fall' });
  assert.deepEqual(memoRowTerm(memo.rows[1]!, memo.admissionYear), { year: 2016, season: 'spring' });
  assert.deepEqual(memoRowTerm(memo.rows[6]!, memo.admissionYear), { year: 2017, season: 'spring' });
  assert.equal(memoRowTerm(memo.rows[10]!, memo.admissionYear), undefined);
  assert.equal(memoRowTerm(memo.rows[0]!, undefined), undefined);
});

test('marks memo: a band line the scan lost — the numbering starting again opens the next year', () => {
  const lines = [
    'MEMO OF MARKS',
    'Year of Admission : 2015-2016',
    '|   | SEMESTER   l YEAR   Il SEMESTER',
    '| 1 | HARBOUR SURVEY METHODS   8|A | 2.5 | 1 | TIDE TABLES   7|B+ | 1.0',
    '| 2 | ROPE AND RIGGING WORK   9{A+ | 0.5 | 2 | LANTERN DESIGN   6|B | 3.5',
    '| 3 | COASTAL MAPPING   8|A | 4.5 | 3 | SIGNAL FLAGS LAB   10|O | 0.5',
    '| SEMESTER   Il YEAR   Il SEMESTER',
    '| 1 | NAVIGATION BY STARS   7|B+ | 2.5 | 1 | CARGO STOWAGE   9|A+ | 1.0',
    '| 2 | DECK SEAMANSHIP   8|A | 2.0 | 2 | WEATHER ROUTING   6|B | 4.5',
    '| 3 | SHIP STABILITY   9|A+ | 3.5 | 3 | PORT DUTIES   7|B+ | 2.0',
    // The third band's line is missing.
    '| 1 | HULL INSPECTION   6|B | 2.5 | 1 | ROPE SPLICING LAB   10|O | 0.5',
  ];
  const memo = readMarksMemo(lines)!;
  assert.deepEqual(
    memo.rows.map((r) => [r.title, r.yearOfStudy, r.semester]),
    [
      ['HARBOUR SURVEY METHODS', 1, 1],
      ['TIDE TABLES', 1, 2],
      ['ROPE AND RIGGING WORK', 1, 1],
      ['LANTERN DESIGN', 1, 2],
      ['COASTAL MAPPING', 1, 1],
      ['SIGNAL FLAGS LAB', 1, 2],
      ['NAVIGATION BY STARS', 2, 1],
      ['CARGO STOWAGE', 2, 2],
      ['DECK SEAMANSHIP', 2, 1],
      ['WEATHER ROUTING', 2, 2],
      ['SHIP STABILITY', 2, 1],
      ['PORT DUTIES', 2, 2],
      ['HULL INSPECTION', 3, 1],
      ['ROPE SPLICING LAB', 3, 2],
    ],
  );
});

test('marks memo: a row with no cell read keeps its title for the student to fill in', () => {
  const lines = [
    'MEMO OF MARKS',
    '|   | SEMESTER   l YEAR   Il SEMESTER',
    '| 1 | HARBOUR SURVEY METHODS   8|A | 2.5 | 1 | TIDE TABLES =I   ;% zq',
    '| SEMESTER   Il YEAR   Il SEMESTER',
  ];
  const memo = readMarksMemo(lines)!;
  assert.equal(memo.admissionYear, undefined);
  assert.deepEqual(memo.rows[1], { title: 'TIDE TABLES =I', yearOfStudy: 1, semester: 2, line: 2 });
});

test('marks memo: the shapes of a second reading — two-space cells, lost serials, glued cells', () => {
  const lines = [
    'MEMO OF MARKS',
    'Year of Admission : 2015-2016',
    // A roman numeral glued to the band's words.
    '%   ISEMESTER   _IYEAR   II SEMESTER',
    // A credit read "45" is no serial number; the right row's serial lost.
    '(%  1  HARBOUR SURVEY METHODS   7/B+   45 e   TIDE TABLES   8|£A  2.0   ¦',
    // A lower-case title whose serial was misread; a rule read as a 1
    // before the credits ("115").
    '¦ 1e  hARBOURS   6b   35   2  ROPE AND RIGGING   9A+ 115   qx',
    // A serial behind a quote or a full stop; a B read as an 8 glued to the
    // credits ("6/815"); an O glued to them ("10/045").
    '¦ ‘3   LANTERN DESIGN   6/815   .3   SIGNAL FLAGS LAB   10/045   %)',
    // A stray number before the grade point; a lost serial on a long title.
    '#  ¤  KNOT AND SPLICE PRACTICE SKILLS 172   9/A+   20   ;   zq',
    '¦   SEMESTER   ,   YEAR   II SEMESTER   ~',
    // Dashes after a marked title stay out of it; tildes for dashes.
    '#%   1  CARGO STOWAGE   8   A   125   1   PORT REGULATIONS *   -   -   00',
    '(¤  2  CREW WELFARE LAB *   ~~,   00   zx',
    '%   Number of Credits registered and secured are   10()   ¦)',
  ];
  const memo = readMarksMemo(lines)!;
  assert.deepEqual(
    memo.rows.map((r) => [r.title, r.letter, r.credits, r.yearOfStudy, r.semester]),
    [
      ['HARBOUR SURVEY METHODS', 'B+', 4.5, 1, 1],
      ['TIDE TABLES', 'A', 2, 1, 2],
      ['hARBOURS', 'B', 3.5, 1, 1],
      ['ROPE AND RIGGING', 'A+', 1.5, 1, 2],
      ['LANTERN DESIGN', 'B', 1.5, 1, 1],
      ['SIGNAL FLAGS LAB', 'O', 4.5, 1, 2],
      ['KNOT AND SPLICE PRACTICE SKILLS', 'A+', 2, 1, undefined],
      ['CARGO STOWAGE', 'A', 2.5, 2, 1],
    ],
  );
  assert.deepEqual(memo.rows[3]!.ocrRead, { credits: '115' });
  // "10()" is less than half of what the rows add to: misread, not kept.
  assert.equal(memo.credits, undefined);
});

test('marks memo: a printed total above what the rows add to is kept — rows are missing', () => {
  const lines = [
    'MEMO OF MARKS',
    '| SEMESTER   l YEAR   Il SEMESTER',
    '| 1 | HARBOUR SURVEY METHODS   8|A | 2.5 | 1 | TIDE TABLES   7|B+ | 1.0',
    '| SEMESTER   Il YEAR   Il SEMESTER',
    '| 1 | NAVIGATION BY STARS   7|B+ | 2.5 | 1 | CARGO STOWAGE   9|A+ | 1.0',
    'Number of Credits registered and secured are 48',
  ];
  assert.equal(readMarksMemo(lines)!.credits, 48);
});

test('marks memo: not a memo without its bands and its header or title', () => {
  // A two-column table of other kinds: semesters side by side with no year band.
  assert.equal(
    readMarksMemo([
      'Course   Credits   Score   Course   Credits   Score',
      'FIRST SEMESTER   SECOND SEMESTER',
      'Harbour Survey   3   85   Tide Tables   2   90',
    ]),
    undefined,
  );
  // One band line only.
  assert.equal(readMarksMemo(['MEMO OF MARKS', '| SEMESTER   l YEAR   Il SEMESTER', '| 1 | HARBOUR SURVEY METHODS   8|A | 2.0']), undefined);
  // Bands, but neither the header nor the memo's title.
  assert.equal(
    readMarksMemo(['| SEMESTER   l YEAR   Il SEMESTER', '| 1 | HARBOUR SURVEY METHODS   8|A | 2.0', '| SEMESTER   Il YEAR   Il SEMESTER', '| 1 | TIDE TABLES   7|B+ | 1.0']),
    undefined,
  );
});

test('marks memo through the parser: code-less rows, the letters mapped, the terms placed, the total kept', () => {
  // Padded past the parser's 200-character floor, as a scanned page is.
  const lines = [...MEMO, 'This memo is issued under the seal of the institute for the record of the student named above.'];
  const parsed = parseExternalTranscript(lines, lines.map(() => 50));
  assert.equal(parsed.courses.length, 11);
  assert.ok(parsed.courses.every((c) => c.codeMissing === true && c.courseId === '' && c.lowConfidence === true));
  const byTitle = new Map(parsed.courses.map((c) => [c.title, c]));
  // O is no grade of the app's: the student chooses (rawGrade); A+ is A.
  assert.deepEqual([byTitle.get('COASTAL MAPPING - 1')!.grade, byTitle.get('COASTAL MAPPING - 1')!.rawGrade], [undefined, 'O']);
  assert.equal(byTitle.get('CARGO STOWAGE')!.grade, 'A');
  assert.deepEqual([byTitle.get('HARBOUR SURVEY METHODS')!.season, byTitle.get('HARBOUR SURVEY METHODS')!.year], ['fall', 2015]);
  assert.deepEqual([byTitle.get('CARGO STOWAGE')!.season, byTitle.get('CARGO STOWAGE')!.year], ['spring', 2017]);
  assert.deepEqual([byTitle.get('SHIP STABILITY')!.season, byTitle.get('SHIP STABILITY')!.year], [undefined, undefined]);
  // A disagreeing grade point and letter: no grade, the scan's reading shown.
  assert.deepEqual([byTitle.get('DECK SEAMANSHIP & SAFETY')!.grade, byTitle.get('DECK SEAMANSHIP & SAFETY')!.ocrRead], [undefined, { grade: '9 C' }]);
  assert.deepEqual(byTitle.get('TIDE TABLES')!.sourceLines, { from: 5, to: 5 });
  assert.deepEqual(parsed.printedTotals, [{ scope: 'overall', earned: 31 }]);
});

test('marks memo from a text layer: the same rows, flagged only where a cell was put right', () => {
  const lines = [
    'SAMPLE INSTITUTE OF NAUTICAL STUDIES',
    'SAMPLE MEMO OF MARKS',
    'Year of Admission : 2015-2016',
    'S.No   SUBJECT TITLE   GRADE POINT   GRADE   CREDITS   S.No   SUBJECT TITLE   GRADE POINT   GRADE   CREDITS',
    'I SEMESTER   I YEAR   II SEMESTER',
    '1   HARBOUR SURVEY METHODS   8   A   2.0   1   TIDE TABLES   7   B+   1.0',
    '2   ROPE AND RIGGING   10   O   0.5   2   LANTERN DESIGN   9   A+   3.5',
    'I SEMESTER   II YEAR   II SEMESTER',
    '1   NAVIGATION BY STARS   6   B   2.5   1   CARGO STOWAGE   8   A   4.5',
    'Number of Credits registered and secured are 17',
  ];
  const parsed = parseExternalTranscript(lines);
  assert.deepEqual(
    parsed.courses.map((c) => [c.title, c.credits, c.grade ?? c.rawGrade, c.season, c.year, c.lowConfidence]),
    [
      ['HARBOUR SURVEY METHODS', 2, 'A', 'fall', 2015, undefined],
      ['TIDE TABLES', 1, 'B+', 'spring', 2016, undefined],
      ['ROPE AND RIGGING', 0.5, 'O', 'fall', 2015, undefined],
      ['LANTERN DESIGN', 3.5, 'A', 'spring', 2016, undefined],
      ['NAVIGATION BY STARS', 2.5, 'B', 'fall', 2016, undefined],
      ['CARGO STOWAGE', 4.5, 'A', 'spring', 2017, undefined],
    ],
  );
  assert.deepEqual(parsed.printedTotals, [{ scope: 'overall', earned: 17 }]);
});

test('marks memo: on a scan, a line holding one row is placed by where its title begins (DGS 2026-12-09)', () => {
  // Invented lines and run positions: two-row lines start their left titles
  // near x 62 and their right ones near x 361; a lone row's serial number
  // continues both columns' counts, so only its place can tell its column.
  const run = (text: string, x0: number) => ({ text, x0, x1: x0 + text.length * 7 });
  const left = (serial: string, title: string, values: string) => [run(`| ${serial} |`, 30), run(title, 62), run(values, 250)];
  const right = (serial: string, title: string, values: string) => [run(`| ${serial} |`, 330), run(title, 361), run(values, 550)];
  const rowsOf: [string, string, string][][] = [
    [['1', 'SAIL TRIMMING', '8|A | 2.5'], ['1', 'BUOY MAINTENANCE', '7|B+ | 1.0']],
    [['2', 'GALLEY HYGIENE', '9|A+ | 0.5'], ['2', 'PILOTAGE', '6|B | 3.5']],
    [['3', 'ANCHOR HANDLING', '10|O | 1.5'], ['3', 'HARBOUR LAW', '7|B+ | 2.0']],
  ];
  const secondYear: [string, string, string][][] = [
    [['1', 'DECK PAINTING', '8|A | 2.0'], ['1', 'CHART READING', '9|A+ | 3.0']],
    [['2', 'ROWING DRILL', '7|B+ | 1.0'], ['2', 'SIGNAL LAMPS', '8|A | 1.5']],
    [['3', 'LIFE RAFTS', '6|B | 2.5'], ['3', 'SALVAGE WORK', '10|O | 1.0']],
  ];
  const text = (l: [string, string, string], r?: [string, string, string]) => `| ${l[0]} | ${l[1]}   ${l[2]}${r ? ` | ${r[0]} | ${r[1]}   ${r[2]}` : ''}`;
  const lines = [
    'MEMO OF MARKS',
    'Year of Admission : 2016-2017',
    '|   | SEMESTER   l YEAR   Il SEMESTER',
    ...rowsOf.map(([l, r]) => text(l!, r)),
    text(['4', 'MOORING LINES', '6|B | 1.5']),
    '| SEMESTER   Il YEAR   Il SEMESTER',
    ...secondYear.map(([l, r]) => text(l!, r)),
    text(['4', 'FOG SIGNALLING', '8|A | 2.0']),
    '|   Number of Credits registered and secured are 25.5',
  ];
  const geometry = (lone: { mooring: number; fog: number }, pairs = 3) => [
    undefined,
    undefined,
    undefined,
    ...rowsOf.map(([l, r], k) => (k < pairs ? { page: 1, runs: [...left(...l!), ...right(...r!)] } : undefined)),
    { page: 1, runs: [run('| 4 |', lone.mooring - 32), run('MOORING LINES', lone.mooring), run('6|B | 1.5', lone.mooring + 188)] },
    undefined,
    ...secondYear.map(([l, r], k) => (k < pairs ? { page: 1, runs: [...left(...l!), ...right(...r!)] } : undefined)),
    { page: 1, runs: [run('| 4 |', lone.fog - 32), run('FOG SIGNALLING', lone.fog), run('8|A | 2.0', lone.fog + 188)] },
    undefined,
  ];
  const sides = (g?: ReturnType<typeof geometry>) => {
    const memo = readMarksMemo(lines, g)!;
    return memo.rows.filter((r) => r.title === 'MOORING LINES' || r.title === 'FOG SIGNALLING').map((r) => [r.title, r.yearOfStudy, r.semester]);
  };
  // As text alone, neither lone row can be placed.
  assert.deepEqual(sides(), [['MOORING LINES', 1, undefined], ['FOG SIGNALLING', 2, undefined]]);
  // Under the right column's titles, then under the left's.
  assert.deepEqual(sides(geometry({ mooring: 364, fog: 60 })), [['MOORING LINES', 1, 2], ['FOG SIGNALLING', 2, 1]]);
  // A title beginning between the columns, or a page with fewer than three
  // two-row lines to say where the columns are, places nothing.
  assert.deepEqual(sides(geometry({ mooring: 212, fog: 60 })), [['MOORING LINES', 1, undefined], ['FOG SIGNALLING', 2, 1]]);
  assert.deepEqual(sides(geometry({ mooring: 364, fog: 60 }, 1)), [['MOORING LINES', 1, undefined], ['FOG SIGNALLING', 2, undefined]]);
  // Through the parser, as the app hands a scan's lines over: the terms.
  const parsed = parseExternalTranscript(lines, lines.map(() => 92), { geometry: geometry({ mooring: 364, fog: 60 }) });
  const term = (title: string) => parsed.courses.find((c) => c.title === title);
  assert.deepEqual([term('MOORING LINES')?.season, term('MOORING LINES')?.year], ['spring', 2017]);
  assert.deepEqual([term('FOG SIGNALLING')?.season, term('FOG SIGNALLING')?.year], ['fall', 2017]);
});

// A year band holding only one-course lines whose column cannot be told
// (red-team RT-113, 2026-12-11): those rows keep no term, as designed, but the
// band is still a year — the next band line opens the next one. Invented lines.
const UNPLACED_YEAR: string[] = [
  'SAMPLE TECHNICAL UNIVERSITY EASTVALE',
  'CONSOLIDATED MEMO OF MARKS',
  'Year of Admission : 2030-2031   Branch : Computer Science and Engineering',
  'S.No   SUBJECT TITLE   GRADE POINT   GRADE   CREDITS   S.No   SUBJECT TITLE   GRADE POINT   GRADE   CREDITS',
  'I SEMESTER   I YEAR   II SEMESTER',
  '1   Sample Calculus Course   8   A   4.0',
  '2   Sample Circuits Course   7   B+   3.0',
  'I SEMESTER   II YEAR   II SEMESTER',
  '1   Sample Data Structures   8   A   4.0   1   Sample Networks Course   9   A+   4.0',
  '2   Sample Probability Course   7   B+   3.0   2   Sample Compilers Course   8   A   4.0',
  'I SEMESTER   III YEAR   II SEMESTER',
  '1   Sample Learning Course   9   A+   4.0   1   Sample Clouds Course   8   A   3.0',
  'Number of Credits registered and secured are : 45',
];

test('marks memo: a band of unplaced one-course lines is still a year (RT-113)', () => {
  const read = readMarksMemo(UNPLACED_YEAR);
  assert.ok(read);
  assert.deepEqual(read.rows.map((r) => [r.title, r.yearOfStudy, r.semester]), [
    ['Sample Calculus Course', 1, undefined],
    ['Sample Circuits Course', 1, undefined],
    ['Sample Data Structures', 2, 1],
    ['Sample Networks Course', 2, 2],
    ['Sample Probability Course', 2, 1],
    ['Sample Compilers Course', 2, 2],
    ['Sample Learning Course', 3, 1],
    ['Sample Clouds Course', 3, 2],
  ]);
  assert.deepEqual(read.rows.map((r) => memoRowTerm(r, read.admissionYear)), [
    undefined,
    undefined,
    { season: 'fall', year: 2031 },
    { season: 'spring', year: 2032 },
    { season: 'fall', year: 2031 },
    { season: 'spring', year: 2032 },
    { season: 'fall', year: 2032 },
    { season: 'spring', year: 2033 },
  ]);
  // The same through the whole reader: the year-II and year-III rows dated.
  const parsed = parseExternalTranscript(UNPLACED_YEAR);
  assert.deepEqual(parsed.courses.map((c) => [c.title, c.season, c.year]).filter(([, , y]) => y !== undefined), [
    ['Sample Data Structures', 'fall', 2031],
    ['Sample Networks Course', 'spring', 2032],
    ['Sample Probability Course', 'fall', 2031],
    ['Sample Compilers Course', 'spring', 2032],
    ['Sample Learning Course', 'fall', 2032],
    ['Sample Clouds Course', 'spring', 2033],
  ]);
});

test('marks memo: a row read before the first band line does not push the years late (RT-113)', () => {
  const lines = [...UNPLACED_YEAR.slice(0, 4), '1   Sample Orientation Course   8   A   1.0', ...UNPLACED_YEAR.slice(4)];
  const read = readMarksMemo(lines);
  assert.ok(read);
  assert.deepEqual(read.rows.map((r) => [r.title, r.yearOfStudy]).slice(0, 4), [
    ['Sample Orientation Course', 1],
    ['Sample Calculus Course', 1],
    ['Sample Circuits Course', 1],
    ['Sample Data Structures', 2],
  ]);
  assert.equal(read.rows.at(-1)!.yearOfStudy, 3);
});
