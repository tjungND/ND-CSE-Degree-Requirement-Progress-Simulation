// The level floors bind an unlisted Notre Dame course dated before the entry
// term too (red-team RT-048, 2026-12-10). On the non-degree branch and the
// earlier-program-elsewhere branch the floors lived only in priorNdShape,
// which runs for a LISTED course: an unlisted CSE 30777, ECON 40999 or
// CSE 50888 waited for the DGS as possible credit, took places in Academic
// Code §2.3's twelve non-degree credits, and could turn the 24-credit row from
// In progress to Conditionally met. Taken in the program, or listed, the same
// numbers are refused: nothing below 40000 earns graduate credit (Academic
// Code §4.1; F8, 2026-09-12), non-CSE credit starts at 60000 (2026-08-31),
// a CSE 50000-level course counts only when listed (§4.2; Q19) and never for
// the MSCSE (§3.6.1).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { classify } from '../src/engine/allocate.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { CourseEntry, Program, Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const TODAY = '2027-06-01';
/** A Notre Dame graduate row dated before the Fall 2026 entry. */
const prior = (courseId: string): CourseEntry => ({
  courseId,
  title: 'Invented',
  credits: 3,
  term: { season: 'spring', year: 2026 },
  grade: 'A',
  origin: 'transfer',
  institution: 'University of Notre Dame',
  degreeLevel: 'masters',
  registeredLevel: 'graduate',
});
const nonDegree = (program: Program, courses: CourseEntry[]): Student =>
  phdStudent({
    program,
    ...(program === 'mscse' ? { msOption: 'project' as Student['msOption'] } : {}),
    entryTerm: { season: 'fall', year: 2026 },
    bachelorsAwarded: { season: 'spring', year: 2024 },
    background: { bachelors: 'elsewhere', graduate: 'none' },
    ndNonDegree: true,
    gpa: 3.6,
    courses,
  });
const elsewhere = (courses: CourseEntry[]): Student =>
  phdStudent({
    entryTerm: { season: 'fall', year: 2026 },
    bachelorsAwarded: { season: 'spring', year: 2022 },
    priorMs: 'completed',
    background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, finished: true },
    gpa: 3.6,
    courses,
  });
const one = (s: Student, id: string) => classify(s, rules, TODAY).classified.find((c) => c.entry.courseId === id)!;

for (const [label, make] of [
  ['non-degree, Ph.D.', (cs: CourseEntry[]) => nonDegree('phd', cs)],
  ['earlier program elsewhere, Ph.D.', elsewhere],
] as const) {
  describe(`${label}: an unlisted course below a floor is refused with the floor’s reason`, () => {
    for (const [id, reason] of [
      ['CSE 30777', /below the 40000 level; no course under 40000 earns graduate credit \(Academic Code §4\.1\)/],
      ['ECON 40999', /non-CSE 40000-level courses do not count \(§4\.2\)/],
      ['CSE 50888', /a 50000-level course counts only if the DGS has listed it in the course rules \(§4\.2\)/],
    ] as const) {
      it(id, () => {
        const s = make([prior(id)]);
        const k = one(s, id);
        assert.match(k.ineligibleReason ?? '', reason, String(k.ineligibleReason ?? k.approvalPending));
        assert.equal(k.pool, 'none');
        assert.equal(k.unknown, true, '§4.4.1 still sees an unlisted course');
        assert.ok(!k.caps.includes('nondegree'));
        assert.ok(!coursesNeedingDgsReview(s, rules, TODAY).some((p) => p.course.entry.courseId === id), 'nothing to ask');
      });
    }
    it('EE 60999 and CSE 60999 still wait for the DGS', () => {
      for (const id of ['EE 60999', 'CSE 60999']) assert.equal(one(make([prior(id)]), id).tier, 'provisional', id);
    });
    it('an unlisted CSE 40000-level course draws the six-credit allowance below 60000', () => {
      assert.ok(one(make([prior('CSE 40777')]), 'CSE 40777').caps.includes('fourk'));
    });
  });
}

describe('MSCSE, non-degree: an unlisted CSE 50000-level course is refused by §3.6.1', () => {
  it('CSE 50888', () => {
    assert.match(one(nonDegree('mscse', [prior('CSE 50888')]), 'CSE 50888').ineligibleReason ?? '', /§3\.6\.1/);
  });
});

describe('the 24-credit row does not wait on a course that cannot count', () => {
  it('seven regular courses and an unlisted CSE 30777 from before admission: as without it, not Conditionally met', () => {
    const fall26 = { season: 'fall' as const, year: 2026 };
    const spring27 = { season: 'spring' as const, year: 2027 };
    const s = nonDegree('phd', [
      ...['CSE 60111', 'CSE 60641', 'CSE 60321', 'CSE 60427'].map((id) => ndCourse(id, { term: fall26 })),
      ...['CSE 60535', 'CSE 60762', 'CSE 60770'].map((id) => ndCourse(id, { term: spring27 })),
      prior('CSE 30777'),
    ]);
    const row = audit(s, rules, TODAY).requirements.find((r) => r.id === 'phd.credits.regular')!;
    assert.equal(row.status, 'unmet', row.detail); // 21 of 24, as with the seven alone
    assert.doesNotMatch(row.detail, /CSE 30777/);
  });
});
