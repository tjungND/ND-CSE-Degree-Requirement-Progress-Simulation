// Red-team RT-055: a course whose ExternalCourses row is `yes` for the Ph.D. but
// that a record-level §5.2 hold sends to the DGS — graded S, no earlier graduate
// program, taken after admission, the admission-letter semester unknown — had
// no box to record the DGS's ruling: the review request asked, and the course
// waited for good. As on a case-by-case row (DGS 2026-10-11, P4-ac-2; DGS
// 2026-10-30, question 2), the box records the ruling and releases the hold.
// An Incomplete elsewhere and an is_cse question are not released by it.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';

const rules = buildRules({ external: [{ university: 'PURDUE UNIVERSITY', course_id: 'CS 50300', course_title: 'Operating Systems', satisfies_core_area: 'os', transferable_PhD: 'yes', transferable_MSCSE: 'yes' }] });
const fall = (year: number) => ({ season: 'fall' as const, year });
const cs503 = (extra: Partial<CourseEntry> = {}): CourseEntry => ({ courseId: 'CS 50300', credits: 3, term: fall(2024), grade: 'S', origin: 'transfer', institution: 'Purdue University', degreeLevel: 'masters', ...extra });
const phd = (courses: CourseEntry[], extra: Partial<Student> = {}): Student => ({ schemaVersion: 1, program: 'phd', entryTerm: fall(2026), priorMs: 'completed', gpa: 3.6, milestones: {}, attestations: {}, bachelorsAwarded: { season: 'spring', year: 2020 }, courses: [...courses, { courseId: 'CSE 60641', credits: 3, term: fall(2026), grade: 'A', origin: 'nd' }], ...extra });
const run = (s: Student) => {
  const r = audit(s, rules, '2027-06-01');
  return { line: r.courseLines.find((l) => l.courseId === 'CS 50300')!, row: (id: string) => r.requirements.find((x) => x.id === id)! };
};

describe('a `yes` row held by a record-level §5.2 hold has a box for the DGS’s ruling', () => {
  const cases: [string, Student, RegExp][] = [
    ['graded S', phd([cs503()]), /graded S \(pass\/fail\)/],
    ['no earlier graduate program', phd([cs503({ grade: 'A' })], { priorMs: 'none', background: { bachelors: 'elsewhere', graduate: 'none' } } as Partial<Student>), /taken outside any degree program/],
    ['taken after admission', phd([cs503({ grade: 'A', term: fall(2026), degreeLevel: undefined })]), /a course taken elsewhere after admission needs/],
  ];
  for (const [what, student, hold] of cases) {
    it(`${what}: the box is offered, and ticked it releases the hold`, () => {
      const before = run(student);
      assert.match(before.line.text, hold, before.line.text);
      assert.equal(before.line.approvable, true, `no box: ${before.line.text}`);
      assert.equal(before.line.holdRuling, true);
      const ticked = { ...student, courses: student.courses.map((c) => (c.courseId === 'CS 50300' ? { ...c, dgsHoldApproved: true as const } : c)) };
      const after = run(ticked);
      assert.equal(after.line.mark, 'counts', after.line.text);
      assert.match(after.line.text, /the DGS ruled it transfers, as you ticked on the course/, after.line.text);
      // The box stays, ticked, so it can be unticked.
      assert.equal(after.line.approvable, true);
      assert.equal(after.line.approved, true);
      assert.doesNotMatch(after.row('phd.transfer').detail, /Waiting for the DGS: CS 50300/);
    });
  }
  it('an Incomplete elsewhere still waits for its grade, ticked or not', () => {
    const r = run(phd([cs503({ grade: 'I', dgsHoldApproved: true })]));
    assert.notEqual(r.line.mark, 'counts', r.line.text);
  });
  it('the semester of the admission letter not set: the line asks for it, as on a case-by-case row; a ruling already ticked settles it', () => {
    // A Notre Dame MSCSE awarded Spring 2026; the course taken elsewhere that summer, before the Ph.D.
    const s = phd([cs503({ grade: 'A', term: { season: 'summer', year: 2026 } })], { ndMasters: { term: { season: 'spring', year: 2026 } } });
    const before = run(s);
    assert.match(before.line.text, /set the semester of your Ph\.D\. admission letter/, before.line.text);
    const after = run({ ...s, courses: s.courses.map((c) => (c.courseId === 'CS 50300' ? { ...c, dgsHoldApproved: true as const } : c)) });
    assert.equal(after.line.mark, 'counts', after.line.text);
  });
});
