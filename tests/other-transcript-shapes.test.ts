// Other universities' transcript shapes a sweep of the DGS's transcript
// folder found misread (2026-12-09), and the two page layouts that split
// rows. Every line is invented in the shape seen; only the layouts' own
// vocabulary (column headers, totals labels, Banner's break lines) is real.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { groupLineRuns, repeatedHeaderColumns, yearBands, type Run } from '../src/transcript/layout.ts';

const FILLER = Array.from({ length: 10 }, (_, i) => `Filler line number ${i} of the explanation of the grading system here`);
const rows = (lines: string[]) => parseExternalTranscript(lines).courses.map((c) => `${c.courseId} | ${c.title} | ${c.credits} | ${c.grade ?? `raw ${c.rawGrade}`} | ${c.season ?? '?'} ${c.year ?? '?'}`);

describe('the title-first layout with a lettered code, and a name at the end of a sentence (2026-12-09)', () => {
  const lines = [
    'This sample record lists the classes a learner',
    'UNOFFICIAL TRANSCRIPT   finished in any sample program here, all of',
    'them invented for this test and all of them',
    'completed at the University of Example.',
    'NAME:   Sample, Pat',
    'COURSE TITLE   CRSE NR   UNITS GRADE PNTS',
    '---------   Fall 2031 Main Campus   ------',
    'Sample Methods Seminar   ABCD 6000   1.0   B   3.00',
    'Topics in Sample Study   ABCD 7000   3.0   A   12.00',
    'Sample Robots and Things',
    'Sample Speaking Skills   EFGH 1130   2.0   A   8.00',
    'ATT 6.0 EARNED 6.0 GPAHRS 6.0 GPAPTS 23.00   GPA 3.833',
    '---------   Spring 2032 Main Campus   ------',
    'Sample Dissertation   ABCD 8990   3.0   IP   0.00',
    '***** END OF ACADEMIC RECORD ****',
    ...FILLER,
  ];
  it('reads every row: the title, then the code, the units, the grade — and a topic line under its row', () => {
    assert.deepEqual(rows(lines), [
      'ABCD 6000 | Sample Methods Seminar | 1 | B | fall 2031',
      'ABCD 7000 | Topics in Sample Study Sample Robots and Things | 3 | A | fall 2031',
      'EFGH 1130 | Sample Speaking Skills | 2 | A | fall 2031',
      'ABCD 8990 | Sample Dissertation | 3 | IP | spring 2032',
    ]);
  });
  it('names the school from the sentence’s end, without its lead-in', () => {
    assert.equal(parseExternalTranscript(lines).university, 'University of Example');
  });
  it('a code-first row is not read title-first', () => {
    assert.deepEqual(rows(['EXAMPLE STATE UNIVERSITY', 'Fall 2031', 'ABCD 6000   Sample Methods Seminar   1.0   B   3.00', ...FILLER]), ['ABCD 6000 | Sample Methods Seminar | 1 | B | fall 2031']);
  });
});

describe('Banner records (2026-12-09)', () => {
  it('"4.00 IN PROGRESS" is the in-progress mark, not a grade "IN"', () => {
    assert.deepEqual(
      rows(['EXAMPLE STATE UNIVERSITY', 'SUBJ   NO.   COURSE TITLE   CRED GRD   PTS R', 'INSTITUTION CREDIT:', 'Spring 2032 Semester', 'IN PROGRESS WORK', 'ABCD 7375   Sample Topic Course   4.00 IN PROGRESS', 'In Progress Credits   4.00', ...FILLER]),
      ['ABCD 7375 | Sample Topic Course | 4 | IP | spring 2032'],
    );
  });
  const official = [
    'EXAMPLE STATE UNIVERSITY',
    'Record of:   Pat Sample',
    'Subj   Crs   Title   Crd   Grd   Pts   R',
    '--------------------- Fall 2031 --------------------',
    'ABCD   101   Introduction to   3.00 A   12.00',
    'Sample Methods',
    'ABCD   102   Sample Course Two   3.00 B   9.00',
    'First Honors',
    'Page 1',
    '',
    'EXAMPLE STATE UNIVERSITY',
    'ID:   123456789   OFFICE OF THE UNIVERSITY REGISTRAR',
    'Subj   Crs   Title   Crd   Grd   Pts   R',
    '-------------------- Spring 2032 -------------------',
    'ABCD   201   Sample Course Three   3.00 A   12.00',
    'First',
    ...FILLER,
  ];
  it('a title wrapped under its row is read whole on a record that prints Banner’s table header and no term totals — an honors line is not', () => {
    assert.deepEqual(rows(official), ['ABCD 101 | Introduction to Sample Methods | 3 | A | fall 2031', 'ABCD 102 | Sample Course Two | 3 | B | fall 2031', 'ABCD 201 | Sample Course Three | 3 | A | spring 2032']);
  });
  it('a field’s label before a number ("ID:") is no course row', () => {
    assert.equal(parseExternalTranscript(official).courses.some((c) => c.courseId === '123456789'), false);
  });
  it('a "Course Topic(s):" line under its row is the course’s topic', () => {
    assert.deepEqual(
      rows(['EXAMPLE STATE UNIVERSITY', 'Summer 2031   Main', 'Program   : Sample Graduate', 'Course   Title   Hrs Grd', 'ABCD   59500   SELECTED TOPICS   3.00 A', 'Course Topic(s): SAMPLE THEORY & PRACTICE', 'ABCD   69600   SAMPLE PROJECTS   1.00 A-', ...FILLER]),
      ['ABCD 59500 | SELECTED TOPICS: SAMPLE THEORY & PRACTICE | 3 | A | summer 2031', 'ABCD 69600 | SAMPLE PROJECTS | 1 | A- | summer 2031'],
    );
  });
  it('a topic line under its row is read on a record whose terms close with a "Term Units … Term GPA" box', () => {
    assert.deepEqual(
      rows([
        'EXAMPLE STATE UNIVERSITY',
        'OFFICIAL ACADEMIC TRANSCRIPT',
        'Fall Semester 2031   (08-20-2031 to 12-14-2031)',
        'ABCD-699   A   4.0   Sample Topics',
        '(Sample Study of Things)',
        'Term Units   Term Units   Term GPA   Term Grade   Term',
        'Attempted   Earned   Units   Points   GPA',
        '4.0   4.0   4.0   16.00   4.00',
        ...FILLER,
      ]),
      ['ABCD 699 | Sample Topics (Sample Study of Things) | 4 | A | fall 2031'],
    );
  });
});

describe('page layouts that split rows (2026-12-09)', () => {
  const run = (text: string, x: number, y: number): Run => ({ text, x, y, width: text.length * 4 });
  it('yearBands leaves a two-column Banner page alone whose right column ends above the left column’s later terms', () => {
    // On a line grid both columns share baselines, and the right column —
    // the end of the left column's last term — names no year.
    const left = [run('Fall 2030 - Main', 40, 700), run('ABCD 101 Sample One', 40, 690), run('ABCD 102 Sample Two', 40, 680), run('ABCD 103 Sample Three', 40, 670), run('Fall 2031 - Main', 40, 600), run('ABCD 104 Sample Four', 40, 590), run('Spring 2032 - Main', 40, 500), run('ABCD 105 Sample Five', 40, 490)];
    const right = [run('ABCD 201 Right One', 300, 690), run('ABCD 202 Right Two', 300, 680), run('ABCD 203 Right Three', 300, 670), run('Totals line', 300, 660), run('Closing line', 300, 650)];
    assert.equal(yearBands(groupLineRuns(left), groupLineRuns(right)), undefined);
  });
  it('yearBands leaves a page alone that prints Banner’s column break', () => {
    const left = [run('Academic Year 2030-2031', 40, 700), run('SAMP0001 Left One', 40, 680), run('SAMP0002 Left Two', 40, 660), run('Academic Year 2031-2032', 40, 600), run('SAMP0003 Left Three', 40, 580), run('**** CONTINUED ON NEXT COLUMN ****', 40, 560)];
    const right = [run('SAMP0101 Right One', 300, 680), run('SAMP0102 Right Two', 300, 660), run('SAMP0103 Right Three', 300, 640), run('SAMP0104 Right Four', 300, 580), run('SAMP0105 Right Five', 300, 560)];
    assert.equal(yearBands(groupLineRuns(left), groupLineRuns(right)), undefined);
  });
  it('repeatedHeaderColumns needs a group of headings repeated, not one word', () => {
    const runs = [
      run('Fall Semester 2031', 13, 650),
      run('ABCD-101', 13, 600), run('A', 99, 600), run('4.0', 128, 600), run('Sample Course', 152, 600),
      run('Term Units', 13, 566), run('Term Units', 85, 566), run('Term', 157, 566), run('GPA', 181, 566), run('Term', 219, 566), run('Grade', 243, 566), run('Term', 286, 566),
      run('Attempted', 13, 556), run('Earned', 94, 556), run('Units', 161, 556), run('Points', 224, 556), run('GPA', 286, 556),
      run('ABCD-102', 13, 476), run('B', 99, 476), run('4.0', 128, 476), run('Sample Networks', 152, 476),
    ];
    assert.equal(repeatedHeaderColumns(runs), undefined);
  });
});
