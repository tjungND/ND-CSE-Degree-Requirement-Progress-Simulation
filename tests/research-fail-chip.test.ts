// After a recorded research-component fail with no pass, the committee's six
// months were named two ways on one page when they ended inside a term: the
// chip "due by Spring 2027" / "ran out at Fall 2026", the note and the
// Milestones box "mid-Spring 2027" / "mid-Fall 2026" (red-team RT-021,
// 2026-12-10). One phrase per date now — the Milestones box's (DECISIONS
// 2026-09-05: a day inside a term reads "mid-Spring 2028").
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { deadlinePoint } from '../src/engine/term.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const student = (researchQualifierFailed: string): Student =>
  phdStudent({
    entryTerm: { season: 'fall', year: 2025 },
    gpa: 3.7,
    courses: [ndCourse('CSE 60111', { term: { season: 'spring', year: 2026 } })],
    milestones: { advisorIdentified: '2025-09-02', advisorName: 'Prof. Example', advisorTtt: 'yes', researchQualifierFailed },
  });
const research = (failedOn: string) => audit(student(failedOn), rules, '2026-12-10').requirements.find((r) => r.id === 'phd.qualifier.research')!;

describe('the committee’s six months after a fail: one phrase per date', () => {
  it('ending inside a term, still ahead: “due by mid-Spring 2027”', () => {
    const r = research('2026-10-20');
    assert.equal(r.deadline?.label, 'Committee’s judgement due by mid-Spring 2027 — six months after the fail (approximate)');
    assert.match(r.detail, /by mid-Spring 2027 \(§4\.4\.3\)/);
  });
  it('ending inside a term, over: “ran out at mid-Fall 2026”, chip and fact', () => {
    const r = research('2026-04-05');
    assert.equal(r.deadline?.label, 'The committee’s six months ran out at mid-Fall 2026');
    assert.match(r.detail, /the committee’s six months ran out at mid-Fall 2026 \(approximate\) with no pass recorded/);
  });
  it('a term’s first or last day keeps its phrase', () => {
    assert.match(research('2026-07-10').deadline!.label, /due by the start of Spring 2027/);
    assert.match(research('2026-02-14').deadline!.label, /ran out at the end of Summer 2026/);
  });
  it('the shared phrase', () => {
    assert.equal(deadlinePoint('2027-04-20'), 'mid-Spring 2027');
  });
});
