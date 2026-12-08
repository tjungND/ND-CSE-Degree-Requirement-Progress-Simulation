// A record whose course tables lead with a TYPE column and print no course
// numbers (DGS 2026-12-07: a scanned bachelor's record read no course at all):
// "Type   Course Title   Credits   Grade", three such tables side by side on
// each page (read column by column — the OCR reads each table on its own,
// tests/ocr-panels.test.ts), each row a short type code, a title, its credits
// and a grade of the Korean scale (A0 for a plain A). A title too long for its
// cell wraps AROUND its values, which are centred on it: a two-line title's
// values sit on a line of their own between its halves, a three-line title's
// beside its middle line. A term spent at another school — a term header,
// then "(<school>, <start>~<end>)" — prints its rows with no type; the DGS
// leaves them out as transfer credit ("Leave them out"). A winter session
// printed after the fall of its own year is the next spring ("The next
// spring"). Every line below is invented in that layout — no line of a real
// transcript is here (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ocrCellCorrection, parseExternalTranscript } from '../src/transcript/external.ts';

/** The lines every record below opens with (the parser reads a document of
 * 200 letters or more as a text layer — less is a scan). */
const PREAMBLE = ['Official Academic Transcript', 'Student Name   : SAMPLE STUDENT   Degree : Bachelor   Student No.   : 0000000', 'Admission Date   : March 2, 2027   Department   : School of Invented Studies'];

const RECORD = [
  'Example Institute of Science and Technology',
  'Official Academic Transcript',
  'Student Name   : SAMPLE STUDENT   Degree : Bachelor   Degree Conferral Date : May 20, 2031',
  'Type   Course Title   Credits   Grade',
  'Spring 2028',
  'LM   Lantern Optics Workshop I   1   A0',
  'LM   Lantern Optics I   3   A-',
  'Harbour Rhetoric: Signals and',
  'LM   2   A+',
  'Tidal Letters',
  'LM   Tidal Systems   3   B0',
  'Attempted Credits   : 9',
  'Earned Credits   : 9',
  'Grade Point Average   : 3.65 (91.5/100)',
  'Fall 2028',
  'QM   Beacon Design   3   B+',
  'QM   Harbour Mapping Studio   3   A0',
  // The next table: the term goes on under its own header.
  'Type   Course Title   Credits   Grade',
  'Lantern Survey I - Mapping of',
  'QM   Harbour Signals across   3   S',
  'Tidal Basins',
  'QM   Beacon Theory   3   C-',
  'Attempted Credits   : 12',
  'Earned Credits   : 12',
  'Grade Point Average   : 3.20 (86.0/100)',
  'Winter 2028',
  'QM   Lantern Practicum   2   S',
  'Attempted Credits   : 2',
  'Earned Credits   : 2',
  'Summer 2029 (EXCH)',
  '(EXU, 2029/07/02~2029/08/09)',
  'Beacon Engineering   4   C+',
  'Harbour Logic   4   B+',
  'Attempted Credits   : 8',
  'Earned Credits   : 8',
  'Grade Point Average   : 3.05',
  'Distance Study via Example Platform, Fall 2029',
  'Lantern Signals Practitioner',
  'QM   2   S',
  'Award',
  'Cumulative Attempted Credits : 31',
];

describe('a code-less table with a type column first (DGS 2026-12-07)', () => {
  const r = parseExternalTranscript(RECORD);
  const rows = r.courses.map((c) => [c.title, c.credits, c.grade, `${c.season} ${c.year}`]);
  it('every row of the record’s own terms reads, its title whole wherever it wrapped', () => {
    assert.deepEqual(rows, [
      ['Lantern Optics Workshop I', 1, 'A', 'spring 2028'],
      ['Lantern Optics I', 3, 'A-', 'spring 2028'],
      ['Harbour Rhetoric: Signals and Tidal Letters', 2, 'A', 'spring 2028'],
      ['Tidal Systems', 3, 'B', 'spring 2028'],
      ['Beacon Design', 3, 'B+', 'fall 2028'],
      ['Harbour Mapping Studio', 3, 'A', 'fall 2028'],
      ['Lantern Survey I - Mapping of Harbour Signals across Tidal Basins', 3, 'S', 'fall 2028'],
      ['Beacon Theory', 3, 'C-', 'fall 2028'],
      ['Lantern Practicum', 2, 'S', 'spring 2029'],
      ['Lantern Signals Practitioner Award', 2, 'S', 'fall 2029'],
    ]);
    assert.ok(r.courses.every((c) => c.codeMissing === true && c.courseId === ''));
  });
  it('the term at another school is left out, and counted for the preview’s note (“Leave them out”)', () => {
    assert.equal(r.transferRowsSkipped, 2);
    assert.ok(!r.courses.some((c) => /Beacon Engineering|Harbour Logic/.test(c.title ?? '')));
  });
  it('a winter session printed after its own year’s fall is the next spring (“The next spring”)', () => {
    assert.equal(rows.find((row) => row[0] === 'Lantern Practicum')?.[3], 'spring 2029');
  });
  it('the totals lines and the headers are no rows; the institution is the one the header names', () => {
    assert.equal(r.courses.length, 10);
    assert.equal(r.university, 'Example Institute of Science and Technology');
  });
});

describe('only a line naming another school opens a term at another school', () => {
  const record = (line: string) => parseExternalTranscript([...PREAMBLE, 'Example Lakeside University', 'Type   Course Title   Credits   Grade', 'Summer 2029', line, 'LM   Lantern Optics I   3   A-', 'LM   Harbour Systems   3   B+']);
  it('an acronym in capitals, or a name with an institution’s word', () => {
    assert.equal(record('(EXU, 2029/07/02~2029/08/09)').courses.length, 0);
    assert.equal(record('(Example Harbour College, 02.07.2029-09.08.2029)').courses.length, 0);
  });
  it('a word that is neither — the term’s own campus or session — leaves the rows the record’s own', () => {
    assert.equal(record('(Main, 2029/07/02~2029/08/09)').courses.length, 2);
    assert.equal(record('(Main Campus, 2029/07/02~2029/08/09)').courses.length, 2);
  });
});

describe('a winter term after the PREVIOUS year’s fall keeps its own year (a quarter record)', () => {
  it('Fall 2027, then Winter 2028: spring 2028', () => {
    const r = parseExternalTranscript([
      ...PREAMBLE,
      'Example Quarter University',
      'Course   Title   Units   Grade',
      'Fall Quarter 2027',
      'LAN 101   Lantern Basics   4.0   A',
      'Winter Quarter 2028',
      'LAN 102   Lantern Methods   4.0   B',
      'Spring Quarter 2028',
      'LAN 103   Lantern Practice   4.0   A-',
    ]);
    assert.deepEqual(r.courses.map((c) => `${c.courseId} ${c.season} ${c.year}`), ['LAN 101 fall 2027', 'LAN 102 spring 2028', 'LAN 103 spring 2028']);
  });
});

describe('only a header cell that names a type makes the column before the title', () => {
  it('any other cell before the title still keeps a line from being a code-less row', () => {
    const r = parseExternalTranscript([...PREAMBLE, 'Example Lakeside University', 'Section   Course Title   Credits   Grade', 'Fall 2028', 'LM   Lantern Optics   3   A', 'LM   Harbour Systems   3   B']);
    assert.equal(r.courses.length, 0);
    const typed = parseExternalTranscript([...PREAMBLE, 'Example Lakeside University', 'Type   Course Title   Credits   Grade', 'Fall 2028', 'LM   Lantern Optics   3   A', 'LM   Harbour Systems   3   B']);
    assert.equal(typed.courses.length, 2);
  });
  it('a type cell is a short code in capitals or one word; a longer phrase is no type', () => {
    const r = parseExternalTranscript([...PREAMBLE, 'Example Lakeside University', 'Type   Course Title   Credits   Grade', 'Fall 2028', 'Major   Lantern Optics   3   A', 'Free Elective Course   Harbour Systems   3   B']);
    assert.deepEqual(r.courses.map((c) => c.title), ['Lantern Optics']);
  });
});

describe('the same table read from a scan (DGS 2026-12-07)', () => {
  const LINES = [
    'Example Institute of Science and Technology',
    'Type   Course Title   Credits   Grade',
    'Spring 2028',
    'LM   Lantern Optics Workshop I   1   AO',
    'LM   Lantern Optics I   3   At',
    'Harbour Rhetoric: Signals and',
    // The engine's speck where no title is printed.
    'LM   i.   2   AQ',
    'Tidal Letters',
    'LM   Tidal Systems   3   BO',
    'LM   Beacon Theory   3   AD',
    'LM   Beacon Design   3   B+',
  ];
  const r = parseExternalTranscript(LINES, LINES.map(() => 90));
  it('a grade whose zero or plus the engine misread is put right, the scan’s reading kept beside it and the row flagged', () => {
    assert.deepEqual(
      r.courses.map((c) => [c.title, c.credits, c.grade, c.ocrRead?.grade, c.lowConfidence === true]),
      [
        ['Lantern Optics Workshop I', 1, 'A', 'AO', true],
        ['Lantern Optics I', 3, 'A', 'At', true],
        ['Harbour Rhetoric: Signals and Tidal Letters', 2, 'A', 'AQ', true],
        ['Tidal Systems', 3, 'B', 'BO', true],
        ['Beacon Theory', 3, 'A', 'AD', true],
        ['Beacon Design', 3, 'B+', undefined, false],
      ],
    );
  });
  it('a text layer is read as printed: nothing is put right, and a speck is no title', () => {
    const exact = parseExternalTranscript(LINES);
    assert.equal(exact.courses[0]!.rawGrade, 'AO');
    assert.equal(exact.courses[0]!.ocrRead, undefined);
    assert.ok(!exact.courses.some((c) => /Harbour Rhetoric/.test(c.title ?? '')));
  });
});

describe('tables read one after another: the last totals line of one right over the next one’s header', () => {
  it('a totals line with a figure for a cell is no top half of the header under it', () => {
    const LINES = [...PREAMBLE, 'Example Lakeside University', 'Type   Course Title   Credits   Grade', 'Spring 2028', 'LM   Lantern Optics I   3   A-', 'LM   Harbour Systems   3   B+', 'Earned Credits   12', 'Type   Course Title   Credits   Grade', 'LM   Tidal Systems   3   B0'];
    const r = parseExternalTranscript(LINES, LINES.map(() => 90));
    assert.deepEqual(r.courses.map((c) => c.title), ['Lantern Optics I', 'Harbour Systems', 'Tidal Systems']);
  });
});

describe('ocrCellCorrection: the Korean scale’s plain grades (DGS 2026-12-07)', () => {
  it('a zero read as O, Q or D is put back', () => {
    for (const [read, grade] of [['AO', 'A0'], ['Ao', 'A0'], ['AQ', 'A0'], ['AD', 'A0'], ['BO', 'B0'], ['BD', 'B0'], ['CD', 'C0'], ['DO', 'D0']] as const) assert.equal(ocrCellCorrection(read), grade, read);
  });
  it('“DD” is a grade of its own (the Turkish scale), and a plus read as “t” is as before', () => {
    assert.equal(ocrCellCorrection('DD'), undefined);
    assert.equal(ocrCellCorrection('EO'), undefined);
    assert.equal(ocrCellCorrection('Bt'), 'B+');
  });
});

describe('the university of a record that names itself by its acronym (DGS 2026-12-07)', () => {
  const ROWS = [...PREAMBLE, 'Type   Course Title   Credits   Grade', 'Fall 2028', 'LM   Lantern Optics   3   A', 'LM   Harbour Systems   3   B+', 'LM   Tidal Methods   3   A-'];
  it('a key’s sentence about “universities” names no university', () => {
    const r = parseExternalTranscript([...ROWS, 'Field seminars at neighbouring universities for second-year cohorts']);
    assert.equal(r.university, undefined);
  });
  it('a line that lists several institutes by their acronyms names none of them; a line naming one alone does', () => {
    const r = parseExternalTranscript([...ROWS, '7. Exchange rows of the partner list (DGIST, KAIST, POSTECH) are marked EX.', 'Academic Affairs Office, DGIST']);
    assert.equal(r.university, 'Daegu Gyeongbuk Institute of Science and Technology');
    assert.equal(r.universityGuessed, true);
    const listOnly = parseExternalTranscript([...ROWS, '7. Exchange rows of the partner list (DGIST, KAIST, POSTECH) are marked EX.']);
    assert.equal(listOnly.university, undefined);
  });
});
