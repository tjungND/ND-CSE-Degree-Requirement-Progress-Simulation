// §4.2: "Two credits of Research Seminar (CSE 63801 and CSE 63802) are
// required and expected to be taken during the first year of the program."
// DGS 2026-10-04 (P1-sheet-9): "Make this a requirement." — both seminars are
// due by the end of the program's second semester (counted from the Ph.D.'s
// own start: the transfer term for a student who came from the MSCSE).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Grade, Student, Term } from '../src/engine/types.ts';
import { allScenarios, buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const fall = (year: number): Term => ({ season: 'fall', year });
const spring = (year: number): Term => ({ season: 'spring', year });
const seminar = (id: 'CSE 63801' | 'CSE 63802', term: Term, grade: Grade = 'A'): CourseEntry => ndCourse(id, { term, credits: 1, grade });
const row = (s: Student, today: string) => audit(s, rules, today).requirements.find((r) => r.id === 'phd.seminar')!;

describe('the research seminars are due in the first year (DGS 2026-10-04, P1-sheet-9)', () => {
  it('both passed in the first year: Met, done', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026)), seminar('CSE 63802', spring(2027))] }), '2027-09-01');
    assert.equal(r.status, 'met');
    assert.equal(r.deadline?.state, 'done');
    assert.equal(r.deadline?.label, 'Done Spring 2027');
  });

  it('one passed after the first year: the DGS confirms', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026)), seminar('CSE 63802', spring(2028))] }), '2028-06-01');
    assert.equal(r.status, 'needs_dgs_review');
    assert.equal(r.deadline?.label, 'Done Spring 2028 — after the end of Spring 2027 — the first year');
    assert.match(r.detail, /Taken after the end of Spring 2027 — the first year \(approximate\) — §4\.2 requires both seminars in the first year of the program; confirm with the DGS/);
  });

  it('one missing after the first year: Overdue', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026))] }), '2027-09-01');
    assert.equal(r.status, 'unmet');
    assert.equal(r.deadline?.state, 'overdue');
    assert.equal(r.deadline?.label, 'Overdue — was due by the end of Spring 2027 — the first year (approximate)');
    assert.match(r.detail, /CSE 63802: not yet/);
  });

  it('in the first year: the deadline chip is open, with the one-semester alert', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026)), seminar('CSE 63802', spring(2027), 'IP')] }), '2027-02-01');
    assert.equal(r.status, 'in_progress');
    assert.equal(r.deadline?.state, 'due_soon');
    assert.equal(r.deadline?.horizon, 'this');
    assert.equal(r.deadline?.label, 'Due by the end of Spring 2027 — the first year (approximate)');
  });

  // Red-team RT-032 (DGS 2026-12-11, Q12 (a)): a medical leave in the first
  // year is not a semester of enrollment, so the first year runs past it.
  it('a medical leave in the first year moves it past the leave', () => {
    const s = phdStudent({ leaveSemesters: 1, leaveTerms: [spring(2027)], courses: [seminar('CSE 63801', fall(2026)), seminar('CSE 63802', fall(2027))] });
    const r = row(s, '2028-01-15');
    assert.equal(r.status, 'met', 'Seminar II in Fall 2027 is inside the first year once the Spring 2027 leave is skipped');
    assert.equal(r.deadline?.label, 'Done Fall 2027');
    const open = row(phdStudent({ leaveSemesters: 1, leaveTerms: [spring(2027)], courses: [seminar('CSE 63801', fall(2026))] }), '2027-09-01');
    assert.equal(open.deadline?.state, 'due_soon', 'not yet Overdue');
    assert.equal(open.deadline?.label, 'Due by the end of Fall 2027 — the first year, extended by 1 semester on approved medical leave (approximate)');
    // A leave after the first year, or one with no semester given, moves nothing.
    const after = row(phdStudent({ leaveSemesters: 1, leaveTerms: [fall(2027)], courses: [seminar('CSE 63801', fall(2026))] }), '2027-09-01');
    assert.equal(after.deadline?.label, 'Overdue — was due by the end of Spring 2027 — the first year (approximate)');
    const unplaced = row(phdStudent({ leaveSemesters: 1, courses: [seminar('CSE 63801', fall(2026))] }), '2027-09-01');
    assert.equal(unplaced.deadline?.state, 'overdue');
  });

  it('a transfer from the MSCSE counts the first year from the transfer', () => {
    const s = phdStudent({
      background: { bachelors: 'elsewhere', graduate: 'nd-mscse-transfer', transferredTerm: spring(2027) },
      courses: [seminar('CSE 63801', fall(2027)), seminar('CSE 63802', spring(2028))],
    });
    const r = row(s, '2028-06-01');
    assert.equal(r.status, 'needs_dgs_review', 'due by the end of Fall 2027, the second semester from Spring 2027');
    assert.match(r.detail, /The first year is counted from your transfer into the Ph\.D\. in Spring 2027/);
  });
});

// Past the first year, a seminar still in progress is neither "missing" nor
// "refused", so the note's clause list was empty and the card read "…first
// year of the program; ." (red-team RT-016, 2026-12-10).
describe('an Overdue seminar card whose open seminar is in progress reads a whole sentence', () => {
  it('the second seminar still In progress after the first year’s spring', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026)), seminar('CSE 63802', spring(2027), 'IP')] }), '2027-06-01');
    assert.equal(r.status, 'unmet');
    assert.equal(r.deadline?.state, 'overdue');
    assert.doesNotMatch(r.detail, /; ?\./);
    assert.match(r.detail, /§4\.2 requires both seminars in the first year of the program\./);
  });
  it('the second seminar taken in progress in a later semester', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026)), seminar('CSE 63802', fall(2027), 'IP')] }), '2027-10-01');
    assert.equal(r.status, 'unmet');
    assert.equal(r.deadline?.state, 'overdue');
    assert.doesNotMatch(r.detail, /; ?\./);
  });
  it('one missing still asks to talk to the DGS', () => {
    const r = row(phdStudent({ courses: [seminar('CSE 63801', fall(2026), 'IP')] }), '2027-06-01');
    assert.match(r.detail, /§4\.2 requires both seminars in the first year of the program; talk to the DGS about taking the missing one\./);
  });
  it('no requirement in any scenario reads “; .”', () => {
    for (const sc of allScenarios()) {
      const report = audit(sc.student, buildRules(sc.rules.patch), sc.today);
      for (const r of report.requirements) assert.doesNotMatch(r.detail, /; ?\./, `${sc.name} · ${r.id}`);
    }
  });
});
