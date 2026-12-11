// Red-team RT-072 (DGS 2026-12-11, Q14 (b)): a retake whose own dated Courses
// row refuses the course does not supersede an earlier attempt its own row
// counts. CSE 50502 counts toward the Ph.D. in Fall 2026 and not from Spring
// 2027 (DGS 2026-10-03): a Fall 2026 B- retaken in Spring 2027 kept nothing —
// "0 of 60 credits complete" and "No Algorithms course yet" — although the
// retake itself counts toward nothing. The earlier attempt keeps what it
// earned under its own row; the retake keeps its own "not counted — the course
// rules say it does not count toward the Ph.D." line. A retake refused only by
// its grade (a C-) still replaces, as recorded (DECISIONS 2026-08-31).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Grade, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const fall = (year: number): Term => ({ season: 'fall', year });
const spring = (year: number): Term => ({ season: 'spring', year });
const at = (id: string, term: Term, grade: Grade): CourseEntry => ndCourse(id, { term, grade });
const run = (courses: CourseEntry[], today: string) => {
  const s = phdStudent({ entryTerm: fall(2026), bachelorsAwarded: spring(2026), gpa: 3.4, courses });
  const r = audit(s, rules, today);
  const find = (id: string) => r.requirements.find((q) => q.id === id)!;
  return { r, find, lines: r.courseLines.filter((l) => l.courseId === 'CSE 50502') };
};

describe('a retake refused by its own dated row (RT-072)', () => {
  it('the Fall 2026 B- keeps its credit and core area; the Spring 2027 retake reads its own refusal', () => {
    const alone = run([at('CSE 50502', fall(2026), 'B-')], '2027-06-15');
    const both = run([at('CSE 50502', fall(2026), 'B-'), at('CSE 50502', spring(2027), 'A')], '2027-06-15');
    assert.equal(both.find('phd.credits.total').detail, alone.find('phd.credits.total').detail);
    assert.equal(both.find('phd.qualifier.core.algorithms').status, alone.find('phd.qualifier.core.algorithms').status);
    const [first, retake] = both.lines;
    assert.doesNotMatch(first!.text, /superseded/);
    assert.match(retake!.text, /the course rules say it does not count toward the Ph\.D\./);
  });
  it('a D with a retake in progress under the refusing row keeps the core area', () => {
    const alone = run([at('CSE 50502', fall(2026), 'D')], '2026-12-10');
    const both = run([at('CSE 50502', fall(2026), 'D'), at('CSE 50502', spring(2027), 'IP')], '2026-12-10');
    assert.equal(both.find('phd.qualifier.core.algorithms').status, alone.find('phd.qualifier.core.algorithms').status);
  });
  it('a retake refused only by its grade still replaces (B then C-: no credit, as recorded)', () => {
    const r = run([at('CSE 60111', fall(2026), 'B'), at('CSE 60111', spring(2027), 'C-')], '2027-06-15');
    assert.match(r.find('phd.credits.total').detail, /^0 of 60/);
  });
});
