// §4.4.3: "Within 18 months of the student entering the program, the research
// advisor must determine whether the student has passed or failed the research
// component." A fail inside the 18 months meets that timing and starts the
// DGS's committee's six months, against which a later pass is measured
// (DECISIONS 2026-10-04). A fail AFTER the 18 months (or the DGS's extension)
// misses the timing exactly as a late pass does, so it moves nothing: a pass
// after it is measured against the 18 months, and a fail with no pass yet says
// the determination came late (red-team RT-010, 2026-12-10). Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Milestones, Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const fall = (year: number) => ({ season: 'fall' as const, year });
const spring = (year: number) => ({ season: 'spring' as const, year });
/** A Fall 2023 entrant: the 18 months end about 2025-02-15. */
const record = (milestones: Milestones): Student =>
  phdStudent({
    entryTerm: fall(2023),
    bachelorsAwarded: spring(2023),
    background: { bachelors: 'elsewhere', graduate: 'none' },
    gpa: 3.7,
    attestations: { advisorApprovedPlan: true },
    milestones: { advisorIdentified: '2023-09-20', advisorName: 'Prof. Example', advisorTtt: 'yes', ...milestones },
    courses: [
      ndCourse('CSE 63801', { term: fall(2023), credits: 1, grade: 'S' }),
      ndCourse('CSE 63802', { term: spring(2024), credits: 1, grade: 'S' }),
      ndCourse('CSE 60641', { term: fall(2023), grade: 'B+' }),
      ndCourse('CSE 60111', { term: fall(2023) }),
      ndCourse('CSE 60321', { term: spring(2024), grade: 'A-' }),
      ndCourse('CSE 60427', { term: spring(2024), grade: 'B' }),
    ],
  });
const research = (milestones: Milestones, today: string) => {
  const report = audit(record(milestones), rules, today);
  return { row: report.requirements.find((r) => r.id === 'phd.qualifier.research')!, boxes: report.milestoneDeadlines ?? {} };
};

describe('a research fail after the 18 months', () => {
  it('a pass after a late fail is measured against the 18 months, as the pass alone is', () => {
    const passOnly = research({ researchQualifierPassed: '2026-01-20' }, '2026-02-20').row;
    const { row } = research({ researchQualifierFailed: '2025-09-05', researchQualifierPassed: '2026-01-20' }, '2026-02-20');
    assert.equal(row.status, 'needs_dgs_review');
    assert.equal(row.completedLate, true);
    assert.equal(row.status, passOnly.status);
    assert.match(row.detail, /confirm the DGS extended the deadline/);
    assert.match(row.detail, /The fail on 2025-09-05 also came after the 18 months, so it does not move the deadline \(§4\.4\.3\)/);
  });

  it('one day late is late; one inside the 18 months starts the committee’s six months', () => {
    assert.equal(research({ researchQualifierFailed: '2025-02-16', researchQualifierPassed: '2025-07-20' }, '2025-09-01').row.status, 'needs_dgs_review');
    const onTime = research({ researchQualifierFailed: '2025-02-01', researchQualifierPassed: '2025-07-20' }, '2025-09-01').row;
    assert.equal(onTime.status, 'met');
    assert.match(onTime.detail, /after a fail on 2025-02-01, within the DGS’s committee’s six months/);
  });

  it('with no pass yet: remediation under way, and the late determination is said', () => {
    const open = research({ researchQualifierFailed: '2025-09-05' }, '2026-02-20').row;
    assert.equal(open.status, 'in_progress');
    assert.match(open.detail, /Research component failed 2025-09-05 — remediation under way/);
    assert.match(open.detail, /The fail on 2025-09-05 came after the 18 months — confirm with the DGS that the deadline was extended \(§4\.4\.3\)/);
    const over = research({ researchQualifierFailed: '2025-09-05' }, '2026-06-01').row;
    assert.equal(over.status, 'needs_dgs_review');
    assert.match(over.detail, /The fail on 2025-09-05 came after the 18 months/);
    // An on-time fail says nothing of the kind.
    assert.doesNotMatch(research({ researchQualifierFailed: '2025-02-01' }, '2025-04-01').row.detail, /came after the 18 months/);
  });

  it('the Milestones boxes agree with the card', () => {
    // A late fail then a pass: the 18-month date, and the pass is late.
    const { boxes } = research({ researchQualifierFailed: '2025-09-05', researchQualifierPassed: '2026-01-20' }, '2026-02-20');
    assert.equal(boxes.researchQualifierPassed!.date, '2025-02-15');
    assert.equal(boxes.researchQualifierPassed!.state, 'late');
    // A late fail with no pass: the committee's date, as the card's chip.
    const open = research({ researchQualifierFailed: '2025-09-05' }, '2026-02-20').boxes;
    assert.equal(open.researchQualifierPassed!.date, '2026-03-05');
    // An on-time fail then a pass inside the six months: the committee's date, done.
    const onTime = research({ researchQualifierFailed: '2025-02-01', researchQualifierPassed: '2025-07-20' }, '2025-09-01').boxes;
    assert.equal(onTime.researchQualifierPassed!.date, '2025-08-01');
    assert.equal(onTime.researchQualifierPassed!.state, 'done');
  });
});

// The committee's six months over with no pass (red-team RT-011): the row goes
// to the DGS (2026-10-03), but nothing in it is satisfied, so its pill is not
// "Conditionally met" — W-CS2's per-row label, the status and every count
// unchanged (DECISIONS 2026-09-18; the transfer row's word, 2026-09-27 (a)).
describe('a research fail with the committee’s six months over and no pass', () => {
  const failedFall2025 = (today: string) => {
    const s = phdStudent({
      entryTerm: fall(2025),
      bachelorsAwarded: spring(2025),
      background: { bachelors: 'elsewhere', graduate: 'none' },
      gpa: 3.7,
      attestations: { advisorApprovedPlan: true },
      milestones: { advisorIdentified: '2025-09-20', advisorName: 'Prof. Example', advisorTtt: 'yes', researchQualifierFailed: '2026-04-20' },
      courses: [
        ndCourse('CSE 63801', { term: fall(2025), credits: 1, grade: 'S' }),
        ndCourse('CSE 63802', { term: spring(2026), credits: 1, grade: 'S' }),
        ndCourse('CSE 60641', { term: fall(2025) }),
        ndCourse('CSE 60111', { term: fall(2025) }),
        ndCourse('CSE 60321', { term: spring(2026) }),
        ndCourse('CSE 60535', { term: spring(2026) }),
      ],
    });
    const report = audit(s, rules, today);
    const row = (id: string) => report.requirements.find((r) => r.id === id)!;
    return { research: row('phd.qualifier.research'), qualifier: row('phd.qualifier') };
  };

  it('reads “Waiting for the DGS”, and so does the qualifier while §4.4 is open', () => {
    const { research: r, qualifier: q } = failedFall2025('2026-12-10');
    assert.equal(r.status, 'needs_dgs_review');
    assert.equal(r.statusLabel, 'Waiting for the DGS');
    assert.equal(q.status, 'needs_dgs_review');
    assert.equal(q.statusLabel, 'Waiting for the DGS');
  });

  it('inside the six months: In progress, no label', () => {
    const { research: r, qualifier: q } = failedFall2025('2026-09-15');
    assert.equal(r.status, 'in_progress');
    assert.equal(r.statusLabel, undefined);
    assert.equal(q.statusLabel, undefined);
  });

  it('once §4.4’s own deadline has passed, the qualifier reads Overdue, with no label', () => {
    const { research: r, qualifier: q } = failedFall2025('2027-06-01');
    assert.equal(q.status, 'unmet');
    assert.equal(q.deadline?.state, 'overdue');
    assert.equal(q.statusLabel, undefined);
    assert.equal(r.statusLabel, 'Waiting for the DGS');
  });
});
