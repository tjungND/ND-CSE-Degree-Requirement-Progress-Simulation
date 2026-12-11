// §4.4: "Students must complete all three components of the qualifier
// requirement within four (4) semesters of starting; the DGS may extend the
// deadline on a case-by-case basis." A core area or the specialization whose
// in-progress courses all end after the four semesters reads In progress as
// before — the status is unchanged — but says, while there is time to ask,
// that the plan ends after the deadline; the qualifier card's "still open"
// sentence and the advisor summary carry it (red-team RT-256, 2026-12-10).
// After the deadline the card reads Overdue, as before. Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student, Term } from '../src/engine/types.ts';
import { actionItems } from '../src/ui/advisor-summary.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const fall = (year: number): Term => ({ season: 'fall', year });
const spring = (year: number): Term => ({ season: 'spring', year });

/** A Fall 2025 entrant: the four semesters end with Spring 2027. */
const fall2025 = (courses: CourseEntry[]): Student =>
  phdStudent({
    entryTerm: fall(2025),
    bachelorsAwarded: spring(2025),
    background: { bachelors: 'elsewhere', graduate: 'none' },
    gpa: 3.6,
    attestations: { advisorApprovedPlan: true },
    milestones: { advisorIdentified: '2025-09-10', advisorName: 'Prof. Example', advisorTtt: 'yes', researchQualifierPassed: '2026-11-01' },
    courses: [
      ndCourse('CSE 63801', { term: fall(2025), credits: 1, grade: 'S' }),
      ndCourse('CSE 63802', { term: spring(2026), credits: 1, grade: 'S' }),
      ...courses,
    ],
  });
const rowsOf = (s: Student, today: string) => {
  const report = audit(s, rules, today);
  return { report, row: (id: string) => report.requirements.find((r) => r.id === id)! };
};
const LATE_OS = 'CSE 60641 ends in Fall 2027, after the qualifier deadline (the end of Spring 2027)';

describe('a qualifier course that ends after §4.4’s deadline, said before it', () => {
  const osLate = fall2025([
    ndCourse('CSE 60111', { term: spring(2026), grade: 'A' }),
    ndCourse('CSE 60321', { term: spring(2026), grade: 'A' }),
    ndCourse('CSE 60535', { term: fall(2025), grade: 'A' }),
    ndCourse('CSE 60427', { term: fall(2026), grade: 'A' }),
    ndCourse('CSE 60641', { term: fall(2027), grade: 'IP' }),
  ]);

  it('the area says its course ends after the deadline; the pill is unchanged', () => {
    const { row } = rowsOf(osLate, '2027-04-20');
    const os = row('phd.qualifier.core.os');
    assert.equal(os.status, 'in_progress');
    assert.equal(os.deadline?.state, 'due_soon');
    assert.ok(os.detail.includes(LATE_OS), os.detail);
    assert.match(os.detail, /Ask the DGS about extending the deadline now \(§4\.4\)/);
    assert.deepEqual(os.endsAfterDeadline, fall(2027));
  });

  it('the qualifier card’s “still open” sentence names it, and the advisor summary asks', () => {
    const { report, row } = rowsOf(osLate, '2027-04-20');
    const q = row('phd.qualifier');
    assert.match(q.detail, /still open: core knowledge \(Operating Systems; §4\.4\.1\) — ends Fall 2027, after the deadline/);
    assert.equal(q.status, 'in_progress');
    const items = actionItems(report);
    assert.ok(items.student.some((x) => x === 'Ask the DGS about extending my qualifier deadline: CSE 60641 ends in Fall 2027, after the end of Spring 2027 (§4.4).'), items.student.join('\n'));
    assert.ok(items.dgs.some((x) => x === 'Decide whether to extend my qualifier deadline (§4.4).'), items.dgs.join('\n'));
  });

  it('a course ending inside the four semesters says nothing of the kind', () => {
    const onTime = fall2025([
      ndCourse('CSE 60111', { term: spring(2026), grade: 'A' }),
      ndCourse('CSE 60321', { term: spring(2026), grade: 'A' }),
      ndCourse('CSE 60535', { term: fall(2025), grade: 'A' }),
      ndCourse('CSE 60427', { term: fall(2026), grade: 'A' }),
      ndCourse('CSE 60641', { term: spring(2027), grade: 'IP' }),
    ]);
    const { row } = rowsOf(onTime, '2027-04-20');
    assert.ok(!row('phd.qualifier.core.os').detail.includes('after the qualifier deadline'));
    assert.equal(row('phd.qualifier.core.os').endsAfterDeadline, undefined);
    assert.doesNotMatch(row('phd.qualifier').detail, /after the deadline/);
  });

  it('an area with one course in progress in time and one after: the earliest completes it, no note', () => {
    const two = fall2025([
      ndCourse('CSE 60641', { term: fall(2025), grade: 'A' }),
      ndCourse('CSE 60321', { term: spring(2026), grade: 'A' }),
      ndCourse('CSE 60535', { term: fall(2025), grade: 'A' }),
      ndCourse('CSE 60427', { term: fall(2026), grade: 'A' }),
      ndCourse('CSE 60111', { term: fall(2027), grade: 'IP' }),
      // CSE 50502 stood here until its live Spring 2027 row — counting toward nothing, no core
      // area — reached the fixture (red-team RT-247); CSE 40113 is the other algorithms row.
      ndCourse('CSE 40113', { term: spring(2027), grade: 'IP' }),
    ]);
    const alg = rowsOf(two, '2027-04-20').row('phd.qualifier.core.algorithms');
    assert.equal(alg.status, 'in_progress');
    assert.ok(!alg.detail.includes('after the qualifier deadline'), alg.detail);
  });

  it('after the deadline: Overdue, as before, with no second clause', () => {
    const { row } = rowsOf(osLate, '2027-06-15');
    assert.equal(row('phd.qualifier.core.os').status, 'unmet');
    assert.ok(!row('phd.qualifier.core.os').detail.includes(LATE_OS));
    assert.doesNotMatch(row('phd.qualifier').detail, /ends Fall 2027, after the deadline/);
  });

  it('a spring entrant: the four semesters end with Fall 2027', () => {
    const s = phdStudent({
      entryTerm: spring(2026),
      bachelorsAwarded: spring(2025),
      background: { bachelors: 'elsewhere', graduate: 'none' },
      gpa: 3.6,
      attestations: { advisorApprovedPlan: true },
      milestones: { advisorIdentified: '2026-02-01', advisorName: 'Prof. Example', advisorTtt: 'yes', researchQualifierPassed: '2027-05-01' },
      courses: [
        ndCourse('CSE 63801', { term: spring(2026), credits: 1, grade: 'S' }),
        ndCourse('CSE 63802', { term: fall(2026), credits: 1, grade: 'S' }),
        ndCourse('CSE 60641', { term: spring(2026), grade: 'A' }),
        ndCourse('CSE 60321', { term: spring(2026), grade: 'A' }),
        ndCourse('CSE 60535', { term: fall(2026), grade: 'A' }),
        ndCourse('CSE 60427', { term: fall(2026), grade: 'A' }),
        ndCourse('CSE 60111', { term: spring(2028), grade: 'IP' }),
      ],
    });
    const alg = rowsOf(s, '2027-11-15').row('phd.qualifier.core.algorithms');
    assert.ok(alg.detail.includes('CSE 60111 ends in Spring 2028, after the qualifier deadline (the end of Fall 2027)'), alg.detail);
  });

  it('the specialization: the courses that would complete it end after the deadline', () => {
    const s = fall2025([
      ndCourse('CSE 60641', { term: fall(2025), grade: 'A' }),
      ndCourse('CSE 60321', { term: spring(2026), grade: 'B-' }),
      ndCourse('CSE 60111', { term: spring(2026), grade: 'A' }),
      ndCourse('CSE 60535', { term: fall(2027), grade: 'IP' }),
    ]);
    const cat = rowsOf(s, '2027-04-20').row('phd.qualifier.categories');
    assert.equal(cat.status, 'in_progress');
    assert.ok(cat.detail.includes('CSE 60535 ends in Fall 2027, after the qualifier deadline (the end of Spring 2027)'), cat.detail);
    assert.deepEqual(cat.endsAfterDeadline, fall(2027));
  });
});
