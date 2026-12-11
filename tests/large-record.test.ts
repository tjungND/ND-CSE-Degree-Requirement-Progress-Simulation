// A large record costs work in proportion to its rows, not their square
// (red-team RT-167, 2026-12-10). classify()'s duplicate-transfer check compared
// every row with every row, and audit()'s course lines scanned every line for
// each line; at 2,000 rows one change ran millions of comparisons. Each is now
// a lookup — the rows compared only within a bucket of one number (or, with no
// number, one title), the lines counted per number once. The warnings are the
// same: pinned here on invented rows.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classify } from '../src/engine/allocate.ts';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const rules = buildRules();
const T = (season: Term['season'], year: number): Term => ({ season, year });
const transfer = (courseId: string, title: string, term: Term, institution: string): CourseEntry => ({ courseId, title, credits: 3, term, grade: 'A', origin: 'transfer', institution });
const twice = (w: string[]) => w.filter((x) => / is entered \d+ times \(/.test(x));

describe('the duplicate-transfer warning is unchanged by its lookup (RT-167)', () => {
  it('one number from one university in two terms is said, whichever way the university is written', () => {
    const s = phdStudent({ courses: [transfer('CS 50100', 'Invented Systems', T('fall', 2020), 'Purdue'), transfer('CS 50100', 'Invented Systems', T('spring', 2021), 'Purdue University')] });
    assert.deepEqual(twice(classify(s, rules, '2026-12-10').warnings), [
      'CS 50100 from Purdue is entered 2 times (Fall 2020, Spring 2021). Each row is counted separately, so its credit may be counted twice — if it is one course, remove the duplicate.',
    ]);
  });
  it('one number with different titles is two courses, and not said (DGS 2026-11-07)', () => {
    const s = phdStudent({ courses: [transfer('CS 59000', 'Invented Topic One', T('fall', 2020), 'Purdue University'), transfer('CS 59000', 'Invented Topic Two', T('spring', 2021), 'Purdue University')] });
    assert.deepEqual(twice(classify(s, rules, '2026-12-10').warnings), []);
  });
  it('two rows with no number and one title are one course (DGS 2026-11-22)', () => {
    const s = phdStudent({ courses: [transfer('N/A', 'Invented Methods', T('fall', 2020), 'Invented State University'), transfer('N/A', 'Invented Methods', T('spring', 2021), 'Invented State University')] });
    assert.equal(twice(classify(s, rules, '2026-12-10').warnings).length, 1);
  });
  it('rows from two universities, or one with a number and one without, are not one course', () => {
    const s = phdStudent({
      courses: [
        transfer('CS 50100', 'Invented Systems', T('fall', 2020), 'Purdue University'),
        transfer('CS 50100', 'Invented Systems', T('spring', 2021), 'Invented State University'),
        transfer('N/A', 'Invented Systems', T('fall', 2021), 'Purdue University'),
      ],
    });
    assert.deepEqual(twice(classify(s, rules, '2026-12-10').warnings), []);
  });
});

describe('a large record costs work in proportion to its rows (RT-167)', () => {
  /** `n` distinct rows, half transfer and half Notre Dame, ten per year. */
  function record(n: number): Student {
    const courses: CourseEntry[] = [];
    for (let i = 0; i < n; i++) {
      const year = 2000 + Math.floor(i / 10);
      courses.push(
        i % 2 === 0
          ? transfer(`CS ${10000 + i}`, `Invented Topic ${i}`, T('fall', year), 'Invented State University')
          : { courseId: `CSE ${68100 + i}`, title: `Invented Seminar ${i}`, credits: 3, term: T('spring', year), grade: 'A', origin: 'nd' },
      );
    }
    return phdStudent({ entryTerm: T('fall', 2000), gpa: 3.6, courses });
  }
  /** This process's CPU time in ms (user + system), not the wall clock: a
   * full `npm test` runs the other test files beside this one, and a stretch
   * of their load stalls the clock, not this process's work (a wall-clock
   * best-of read ×10.5 in a full run and ×5–6 alone, 2026-12-11). */
  const cpuMs = (): number => {
    const { user, system } = process.cpuUsage();
    return (user + system) / 1000;
  };
  const best = (s: Student): number => {
    audit(s, rules, '2027-03-20');
    let ms = Infinity;
    for (let r = 0; r < 3; r++) {
      const t = cpuMs();
      audit(s, rules, '2027-03-20');
      ms = Math.min(ms, cpuMs() - t);
    }
    return ms;
  };
  it('four times the rows take well under sixteen times the work', () => {
    // Measured in turns, each size's best of several, so a stretch of load from
    // the suite's other test files slows both sizes alike: one best-of-three of
    // each, run back to back, once read ×9.8 in a full `npm test` and ×4–5 alone
    // (2026-12-11). Linear growth is about ×4 (measured ×4.9); the old scans gave
    // ×14.5, and a quadratic cost reads ×16.
    const smallRecord = record(500);
    const largeRecord = record(2000);
    let small = Infinity;
    let large = Infinity;
    for (let turn = 0; turn < 3; turn++) {
      small = Math.min(small, best(smallRecord));
      large = Math.min(large, best(largeRecord));
    }
    assert.ok(large / small < 10, `2,000 rows took ${large.toFixed(0)} ms, 500 rows ${small.toFixed(0)} ms (×${(large / small).toFixed(1)})`);
  });
});
