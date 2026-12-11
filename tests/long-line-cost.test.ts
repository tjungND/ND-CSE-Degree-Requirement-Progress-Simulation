// One long single-spaced line costs the transcript reader time in proportion
// to its length (red-team RT-112, 2026-12-11): the header-cell cuts and the
// marks-memo band test were cubic, so a crafted or damaged line of a few
// thousand characters held the page for seconds. Invented lines only.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { readMarksMemo } from '../src/transcript/marks-memo.ts';

const BASE = [
  'Sample Lakeside College',
  'Record of Courses          Name: Test Person          ID: 22222222',
  'Program: Master of Science, Computing',
  'Fall 2021',
  'COMP 501   Made-up Topic Alpha   3   A',
  'COMP 502   Made-up Topic Beta   3   B',
  'Spring 2022',
  'COMP 511   Made-up Topic Gamma   3   A-',
  'COMP 512   Made-up Topic Delta   3   B+',
];
const repeated = (unit: string, length: number): string => unit.repeat(Math.ceil(length / unit.length)).slice(0, length);
/** Milliseconds `run` takes. The bound below is generous for a slow machine:
 * the cubic reader took about 7 s on the 8,000-character line on a laptop,
 * the linear one a few milliseconds. */
function timed(run: () => void): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}
const BOUND_MS = 1500;

describe('one long line costs the reader linear time (RT-112)', () => {
  it('a line of "(k) word " ending in an unclosed "(k": the four courses, quickly', () => {
    const line = repeated('(k) word ', 8000) + '(k';
    let courses = 0;
    const ms = timed(() => {
      courses = parseExternalTranscript([...BASE, line]).courses.length;
    });
    assert.equal(courses, 4);
    assert.ok(ms < BOUND_MS, `the reader took ${ms.toFixed(0)} ms on one 8,000-character line`);
  });

  it('a line of "SEMESTER" then "YEAR": the band test, quickly', () => {
    const line = repeated('SEMESTER ', 8000) + repeated('YEAR ', 8000);
    const ms = timed(() => {
      assert.equal(readMarksMemo([...BASE, line, line]), undefined);
      assert.equal(parseExternalTranscript([...BASE, line]).courses.length, 4);
    });
    assert.ok(ms < BOUND_MS, `the band test took ${ms.toFixed(0)} ms on a 16,000-character line`);
  });

  it('the band test reads the same lines as before', () => {
    // A band: the three words in order, whatever the numerals and spacing.
    const memo = (band: string) => [
      'SAMPLE STATE ENGINEERING UNIVERSITY NORTHTOWN',
      'CONSOLIDATED MEMO OF MARKS',
      'Year of Admission : 2018-2019   Branch : Computer Science and Engineering',
      'S.No   SUBJECT TITLE   GRADE POINT   GRADE   CREDITS   S.No   SUBJECT TITLE   GRADE POINT   GRADE   CREDITS',
      band.replace('N', 'I'),
      '1   Applied Calculus   8   A   4.0   1   Linear Algebra Basics   9   A+   3.0',
      band.replace('N', 'II'),
      '1   Data Structures Theory   8   A   4.0   1   Computer Networks Intro   9   A+   4.0',
    ];
    for (const band of ['I SEMESTER   N YEAR   II SEMESTER', 'l Semester   N Year   Il Semester', '1SEMESTER N YEAR IISEMESTER']) {
      const read = readMarksMemo(memo(band));
      assert.ok(read, `a band line: ${band}`);
      assert.deepEqual(read.rows.map((r) => [r.title, r.yearOfStudy, r.semester]), [
        ['Applied Calculus', 1, 1],
        ['Linear Algebra Basics', 1, 2],
        ['Data Structures Theory', 2, 1],
        ['Computer Networks Intro', 2, 2],
      ]);
    }
    // Not a band: the words out of order, or a figure with a decimal point.
    for (const line of ['II SEMESTER   I SEMESTER   N YEAR', 'YEAR   SEMESTER', 'I SEMESTER   N YEAR   II SEMESTER   8.5']) {
      assert.equal(readMarksMemo(memo(line)), undefined, `not a band: ${line}`);
    }
  });
});
