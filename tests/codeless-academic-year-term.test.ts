// A code-less record whose rows end in an academic year and its semester
// (DGS 2026-12-05: a transcript of this shape read “No course-like lines”).
// The page is two columns of one table: “Course   Credits Score   Term” —
// the header's “Credits” and “Score” a single space apart over two columns,
// and the right column's header all single-spaced — then rows of a title, a
// credit value, a letter grade and a term written short, “YY-YY(N)”; a title
// too long for its cell wraps AROUND its values (its first half above the
// line of values, the rest below); a title may begin “.” and a letter; the
// issuer is named only at the foot, as its undergraduate school. Every line
// below is invented in that layout — no line of a real transcript is here
// (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { academicYearTermCell, parseExternalTranscript } from '../src/transcript/external.ts';

const RECORD = [
  'Example Record of Study',
  'Name:   Sample Student',
  'Faculty: School of Invented Studies',
  'Course   Credits Score   Term',
  'Foundations of Imaginary Systems   2.0   A   18-19(1)',
  'University Example Laboratory (1)   1.0   A   18-19(1)',
  'Applied Sample Methods   3.0   B   18-19(2)',
  'Survey of the Invented Theory and the Practice of Fictional',
  '3.0   B   19-20(1)',
  'Placeholder Inquiry',
  'Summer Field Project   2.0   A   19-20(3)',
  'End of column one',
  'Student No.:   0000000',
  'Course   Credits Score Term',
  '.Qrs Toolkit Workshop   3.0   C   19-20(2)',
  'Advanced Mock Analysis   4.0   A   20-21(1)',
  'Undergraduate School of Example University',
  'Issued on:   2030-01-01',
];

describe('a code-less two-column record with academic-year terms (DGS 2026-12-05)', () => {
  const r = parseExternalTranscript(RECORD);
  const rows = r.courses.map((c) => [c.title, c.credits, c.grade, c.season === undefined ? undefined : `${c.season} ${c.year}`]);
  it('every row reads — both columns, under the left column’s header', () => {
    assert.deepEqual(rows, [
      ['Foundations of Imaginary Systems', 2, 'A', 'fall 2018'],
      ['University Example Laboratory (1)', 1, 'A', 'fall 2018'],
      ['Applied Sample Methods', 3, 'B', 'spring 2019'],
      ['Survey of the Invented Theory and the Practice of Fictional Placeholder Inquiry', 3, 'B', 'fall 2019'],
      ['Summer Field Project', 2, 'A', undefined],
      ['.Qrs Toolkit Workshop', 3, 'C', 'spring 2020'],
      ['Advanced Mock Analysis', 4, 'A', 'fall 2020'],
    ]);
    assert.ok(r.courses.every((c) => c.codeMissing === true && c.courseId === ''));
  });
  it('“(1)” is the fall of the first year, “(2)” the spring of the second; a third semester is left for the student', () => {
    assert.equal(r.courses.find((c) => c.title === 'Summer Field Project')?.year, undefined);
  });
  it('the issuer is the university its undergraduate school belongs to — never a course row naming a “University …” subject', () => {
    assert.equal(r.university, 'Example University');
  });
});

describe('a title wrapped around its values', () => {
  const header = 'Course   Credits Score   Term';
  // A short record reads as a transcript only with a few more lines.
  const FOOT = Array<string>(6).fill('Issued by the Registrar.');
  it('with a line of values right under the line below, that line is the next row’s first half', () => {
    const r = parseExternalTranscript([
      'Example Record of Study',
      header,
      'Elements of the Sample',
      '2.0   A   18-19(1)',
      'Principles of the Invented and the',
      '3.0   B   18-19(2)',
      'Imaginary Craft',
      'Mock Studio Practice   1.0   A   19-20(1)',
      ...FOOT,
    ]);
    assert.deepEqual(r.courses.map((c) => c.title), ['Elements of the Sample', 'Principles of the Invented and the Imaginary Craft', 'Mock Studio Practice']);
  });
  it('no title line above, no row: a line of values alone is not a course', () => {
    const r = parseExternalTranscript(['Example Record of Study', header, 'Name:   Sample Student', '2.0   A   18-19(1)', 'Mock Studio Practice   1.0   A   19-20(1)', ...FOOT]);
    assert.deepEqual(r.courses.map((c) => c.title), ['Mock Studio Practice']);
  });
});

describe('the academic-year term cell', () => {
  it('reads an academic year and its semester, written long or short', () => {
    assert.deepEqual(academicYearTermCell('2018-2019-1'), { first: 2018, semester: 1 });
    assert.deepEqual(academicYearTermCell('2018-2019(2)'), { first: 2018, semester: 2 });
    assert.deepEqual(academicYearTermCell('18-19(1)'), { first: 2018, semester: 1 });
    assert.deepEqual(academicYearTermCell('99-00（2）'), { first: 1999, semester: 2 });
  });
  it('reads nothing else', () => {
    for (const cell of ['18-20(1)', '18-19(4)', '18-19', '2018-2019', '18/19(1)', '3.0', 'A']) assert.equal(academicYearTermCell(cell), undefined, cell);
  });
});
