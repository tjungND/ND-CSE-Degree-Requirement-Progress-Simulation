// A research seminar is a credit requirement (CSE §4.2, "Two credits of
// Research Seminar"; DGS 2026-09-12), so a passed seminar whose credit waits
// for a ruling has not met it yet (red-team RT-007, 2026-12-10): taken in
// non-degree status (DGS 2026-12-09), as non-degree coursework before
// admission (2026-10-03), or shared with another degree before the Graduate
// School approves the plan. The row reads Conditionally met and names the
// wait, as it already did for a seminar from before a readmission after five
// years or more; the course's ruling (its tick) makes it done. Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const TODAY = '2026-09-01';
const fall = (year: number) => ({ season: 'fall' as const, year });
const spring = (year: number) => ({ season: 'spring' as const, year });
const record = (seminar1: Partial<CourseEntry>, seminar2: Partial<CourseEntry>, over: Partial<Student> = {}): Student =>
  phdStudent({
    entryTerm: fall(2025),
    bachelorsAwarded: spring(2024),
    background: { bachelors: 'elsewhere', graduate: 'none' },
    courses: [
      ndCourse('CSE 60321', { term: fall(2025) }),
      ndCourse('CSE 63801', { term: fall(2025), credits: 1, grade: 'S', ...seminar1 }),
      ndCourse('CSE 60641', { term: spring(2026), grade: 'A-' }),
      ndCourse('CSE 63802', { term: spring(2026), credits: 1, grade: 'S', ...seminar2 }),
    ],
    ...over,
  });
const seminarRow = (s: Student, today = TODAY) => audit(s, rules, today).requirements.find((r) => r.id === 'phd.seminar')!;
const facts = (r: ReturnType<typeof seminarRow>) => (r.detailParts ?? [r.detail]).filter((p): p is string => typeof p === 'string');

describe('a passed research seminar whose credit waits for a ruling', () => {
  it('in non-degree status: Conditionally met, the wait named; the DGS’s ruling makes it done', () => {
    const held = seminarRow(record({}, { ndNonDegreeStatus: true }));
    assert.equal(held.status, 'needs_dgs_review');
    assert.equal(held.completedLate, undefined);
    assert.ok(facts(held).includes('CSE 63802: passed (Spring 2026) — its credit waits for the DGS'), facts(held).join(' | '));
    assert.doesNotMatch(held.detail, /CSE 63802: done/);
    assert.match(held.detail, /CSE 63802: taken at Notre Dame in non-degree status \(Spring 2026, as your transcript shows\)/);
    const ruled = seminarRow(record({}, { ndNonDegreeStatus: true, dgsHoldApproved: true }));
    assert.equal(ruled.status, 'met');
    assert.match(ruled.detail, /CSE 63802: done \(Spring 2026\)/);
  });

  it('non-degree coursework from before admission: the same', () => {
    const before: Partial<CourseEntry> = { origin: 'transfer', institution: 'University of Notre Dame', degreeLevel: 'masters', registeredLevel: 'graduate', term: spring(2025) };
    const held = seminarRow(record({}, before, { ndNonDegree: true }));
    assert.equal(held.status, 'needs_dgs_review');
    assert.ok(facts(held).includes('CSE 63802: passed (Spring 2025) — its credit waits for the DGS'), facts(held).join(' | '));
    const ruled = seminarRow(record({}, { ...before, dgsHoldApproved: true }, { ndNonDegree: true }));
    assert.equal(ruled.status, 'met');
  });

  it('shared with another degree: waits for the Graduate School’s approval of the plan', () => {
    const held = seminarRow(record({ sharedWithOtherDegree: true }, {}, { concurrentDegree: true }));
    assert.equal(held.status, 'needs_dgs_review');
    assert.ok(facts(held).includes('CSE 63801: passed (Fall 2025) — its credit waits for the Graduate School’s approval of your dual-degree plan'), facts(held).join(' | '));
    const approved = seminarRow(record({ sharedWithOtherDegree: true }, {}, { concurrentDegree: true, attestations: { dualPlanApproved: true } }));
    assert.equal(approved.status, 'met');
  });

  it('held and taken after the first year: still the DGS’s question, not only a late one', () => {
    const late = record({}, { term: fall(2026), ndNonDegreeStatus: true });
    const held = seminarRow(late, '2027-01-15');
    assert.equal(held.status, 'needs_dgs_review');
    assert.equal(held.completedLate, undefined, 'lateness is not the only question');
    // Without the hold, lateness alone is the question (P4-phd-2): done late.
    const onlyLate = seminarRow(record({}, { term: fall(2026) }), '2027-01-15');
    assert.equal(onlyLate.status, 'needs_dgs_review');
    assert.equal(onlyLate.completedLate, true);
  });

  it('a seminar with nothing held reads Met, as before', () => {
    const plain = seminarRow(record({}, {}));
    assert.equal(plain.status, 'met');
    assert.match(plain.detail, /CSE 63801: done \(Fall 2025\)\. CSE 63802: done \(Spring 2026\)/);
  });
});
