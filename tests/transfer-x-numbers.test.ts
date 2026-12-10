// Another university's course number with an X beside a digit is a course,
// not an unfinished one (red-team RT-049, 2026-12-10). The incomplete-number
// test (DGS 2026-09-11) is for a Notre Dame number the student has not
// finished typing ("CSE 6xxxx"); it ran on every row, so real transfer numbers
// the transcript reader keeps on purpose — "DA 231X", "COMPSCI X479.2",
// "COMPSCI 4X03" — were refused as unfinished, told to "finish typing it",
// left out of the review request, and an ExternalCourses ruling on them was
// ignored.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classify } from '../src/engine/allocate.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const TODAY = '2026-12-10';
const elsewhere = (courseId: string, institution = 'Invented Institute of Technology'): CourseEntry => ({
  courseId,
  title: 'Invented',
  credits: 3,
  term: { season: 'fall', year: 2023 },
  grade: 'A',
  origin: 'transfer',
  institution,
  degreeLevel: 'masters',
});
const record = (courses: CourseEntry[]): Student =>
  phdStudent({
    entryTerm: { season: 'fall', year: 2025 },
    bachelorsAwarded: { season: 'spring', year: 2021 },
    priorMs: 'completed',
    gpa: 3.6,
    background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, finished: true },
    courses,
  });

describe('another university’s number with an X is a course, waiting for the DGS', () => {
  const rules = buildRules();
  for (const id of ['DA 231X', 'COMPSCI X479.2', 'COMPSCI 4X03', 'EL ENG X404']) {
    it(id, () => {
      const s = record([elsewhere(id)]);
      const { classified, warnings } = classify(s, rules, TODAY);
      const k = classified.find((c) => c.entry.courseId === id)!;
      assert.doesNotMatch(k.ineligibleReason ?? '', /course number is incomplete/);
      assert.equal(k.tier, 'provisional', String(k.ineligibleReason));
      assert.ok(!warnings.some((w) => /finish typing it/.test(w)), warnings.join(' | '));
      assert.ok(coursesNeedingDgsReview(s, rules, TODAY).some((p) => p.course.entry.courseId === id));
    });
  }
  it('an ExternalCourses ruling on such a number applies', () => {
    const ruled = buildRules({
      external: [
        { university: 'Invented Institute of Technology', course_id: 'CS 512X', course_title: 'Invented', satisfies_core_area: 'none', transferable_PhD: 'yes', transferable_MSCSE: 'yes', 'is_cse override': 'TRUE', nd_credits: '', credit_system: '', decided_on: '2026-12-10', notes: 'test' },
      ],
    });
    const k = classify(record([elsewhere('CS 512X')]), ruled, TODAY).classified.find((c) => c.entry.courseId === 'CS 512X')!;
    assert.doesNotMatch(k.ineligibleReason ?? '', /incomplete/);
    assert.ok(k.external !== undefined, 'the ruling is matched');
  });
});

describe('a Notre Dame placeholder is still an unfinished number (DGS 2026-09-11)', () => {
  const rules = buildRules();
  for (const id of ['CSE 6xxxx', 'CSE 60XXX', 'CSE 6xxx', 'CSE xxxxx']) {
    it(id, () => {
      const { classified, warnings } = classify(record([ndCourse(id, { term: { season: 'fall', year: 2025 } })]), rules, TODAY);
      assert.match(classified.find((c) => c.entry.courseId === id)!.ineligibleReason ?? '', /course number is incomplete/);
      assert.ok(warnings.some((w) => w.startsWith(`${id}: the course number is incomplete`)), warnings.join(' | '));
    });
  }
});
