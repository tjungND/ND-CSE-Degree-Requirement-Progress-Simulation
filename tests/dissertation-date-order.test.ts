// A dated defense or submission with no OCE date, and dates out of order
// (policy review round 3, P3-cse-4b-3; DGS 2026-10-06: "Apply the suggested
// handling"). §4.6: "After satisfying the above requirements, and upon
// approval of the dissertation director, the Ph.D. student can start writing
// the dissertation." The OCE comes first, so a dated defense with a blank OCE
// date is a missing date — it used to read Overdue with the probation note
// beside "Defense passed — Met", and the advisor email asked the student to
// take the OCE. The 2026-10-04 missing-date rule covered only a dated
// admission; it now covers the dissertation milestones too. And the order of
// the dates is checked, as admission against the OCE already was.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Milestones, Student } from '../src/engine/types.ts';
import { actionItems } from '../src/ui/advisor-summary.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const IDS = ['CSE 60641', 'CSE 60111', 'CSE 60321', 'CSE 60427', 'CSE 60535', 'CSE 60762', 'CSE 60770', 'CSE 60868'];
/** Entered Fall 2019 — the eighth semester ended with Spring 2023. */
const student = (milestones: Milestones): Student =>
  phdStudent({
    entryTerm: { season: 'fall', year: 2019 },
    bachelorsAwarded: { season: 'spring', year: 2019 },
    gpa: 3.6,
    courses: IDS.map((id, i) => ndCourse(id, { term: { season: i % 2 === 0 ? 'fall' : 'spring', year: 2019 + Math.ceil(i / 2) } })),
    milestones: { advisorIdentified: '2019-10-01', advisorName: 'Prof. Example', advisorTtt: 'yes', researchQualifierPassed: '2020-12-01', rcrTrainingCompleted: '2020-09-15', ...milestones },
  });
const run = (s: Student, today = '2025-06-01') => {
  const report = audit(s, rules, today);
  const find = (id: string) => report.requirements.find((r) => r.id === id)!;
  return { report, find };
};

describe('a dated defense or submission with no OCE date: the date is missing, not late', () => {
  it('the finding’s case: defense passed 2025-04-01, OCE date blank', () => {
    const { report, find } = run(student({ defensePassed: '2025-04-01' }));
    const oce = find('phd.candidacy');
    assert.equal(oce.status, 'cannot_evaluate');
    assert.equal(oce.deadline, undefined);
    assert.match(oce.detail, /Enter the date you passed the Oral Candidacy Exam \(OCE\) under Milestones — the dissertation comes after it \(§4\.6\)/);
    assert.doesNotMatch(oce.detail, /probation|Overdue/);
    const admission = find('phd.candidacyAdmission');
    assert.equal(admission.status, 'cannot_evaluate');
    assert.match(admission.detail, /^Oral Candidacy Exam \(OCE\) date not entered\. Admission date not entered\./);
    assert.match(admission.detail, /enter the dates you passed the Oral Candidacy Exam \(OCE\) and were admitted to doctoral candidacy under Milestones/);
    assert.equal(report.milestoneDeadlines?.candidacyPassed?.state, undefined, 'no state on the OCE box');
    const items = actionItems(report);
    assert.ok(!items.student.some((s) => s.startsWith('Take the Oral Candidacy Exam')), JSON.stringify(items.student));
    assert.ok(!items.dgs.some((s) => /missed Oral Candidacy Exam/.test(s)), JSON.stringify(items.dgs));
  });
  it('a submission alone does the same, and the defense asks for its own date', () => {
    const { find } = run(student({ dissertationSubmitted: '2025-04-20' }));
    assert.equal(find('phd.candidacy').status, 'cannot_evaluate');
    const defense = find('phd.dissertation.defense');
    assert.equal(defense.status, 'cannot_evaluate');
    assert.match(defense.detail, /^Defense date not entered\. Your final dissertation is submitted \(2025-04-20\), so enter the date you passed the defense under Milestones/);
  });
  it('an OCE on file with the admission missing still asks for the admission only', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', defensePassed: '2025-04-01' }));
    const admission = find('phd.candidacyAdmission');
    assert.match(admission.detail, /^Admission date not entered\. Your dissertation milestones are dated, so enter the date you were admitted/);
  });
});

describe('dates out of order go to the DGS: check both', () => {
  it('a defense dated before the OCE', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2022-05-01', defensePassed: '2021-04-01' }));
    const defense = find('phd.dissertation.defense');
    assert.equal(defense.status, 'needs_dgs_review');
    assert.match(defense.detail, /The defense date is before the Oral Candidacy Exam \(OCE\) date \(2022-04-01\) — the OCE comes first \(§4\.5, §4\.6\); check both dates, and confirm with the DGS if both are right/);
  });
  it('a submission dated before the defense', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2022-05-01', defensePassed: '2025-04-01', dissertationSubmitted: '2025-03-01' }));
    const submitted = find('phd.dissertation.submitted');
    assert.equal(submitted.status, 'needs_dgs_review');
    assert.match(submitted.detail, /The submission date is before the defense date \(2025-04-01\) — the defense comes first \(§4\.7; Academic Code §6\.2\.12\); check both dates/);
  });
  // Red-team RT-031 (DGS 2026-12-11, Q11 (a)): the admission to candidacy is
  // checked against the dissertation dates too — a mistyped year in the
  // admission box passed silently where the same slip elsewhere was caught.
  it('a defense dated before the admission to candidacy', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2024-05-01', defensePassed: '2023-09-10', dissertationSubmitted: '2023-09-25' }));
    const defense = find('phd.dissertation.defense');
    assert.equal(defense.status, 'needs_dgs_review');
    assert.match(defense.detail, /The defense date is before the admission to candidacy date \(2024-05-01\) — the admission comes first \(§4\.7; Academic Code §6\.2\.9\); check both dates, and confirm with the DGS if both are right/);
    // The submission follows its defense: one note, on the defense.
    assert.equal(find('phd.dissertation.submitted').status, 'met');
    assert.doesNotMatch(find('phd.dissertation.submitted').detail, /admission to candidacy date/);
  });
  it('a submission with no defense date, dated before the admission', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2024-05-01', dissertationSubmitted: '2023-09-25' }));
    const submitted = find('phd.dissertation.submitted');
    assert.equal(submitted.status, 'needs_dgs_review');
    assert.match(submitted.detail, /The submission date is before the admission to candidacy date \(2024-05-01\) — the admission comes first \(§4\.7; Academic Code §6\.2\.9\); check both dates/);
  });
  it('a defense before both the OCE and the admission names the OCE only', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2022-05-01', defensePassed: '2021-04-01' }));
    const defense = find('phd.dissertation.defense');
    assert.match(defense.detail, /before the Oral Candidacy Exam \(OCE\) date/);
    assert.doesNotMatch(defense.detail, /admission to candidacy date/);
  });
  it('dates in order are unchanged', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2022-05-01', defensePassed: '2025-04-01', dissertationSubmitted: '2025-04-20' }));
    assert.equal(find('phd.dissertation.defense').status, 'met');
    assert.equal(find('phd.dissertation.submitted').status, 'met');
  });
});

// A date after the eight-year limit kept its "Eligibility at risk" note but
// lost the order note — the case where a mistyped year is most likely why the
// date reads late (red-team RT-015, 2026-12-10). Entered Fall 2019 and enrolled
// in Spring 2020: the limit, a year longer (Academic Code Appendix A), passed at
// the start of Fall 2028.
describe('dates out of order after the eight-year limit still say so', () => {
  it('a late submission dated before a later defense', () => {
    const { find } = run(student({ candidacyPassed: '2022-04-01', candidacyAdmitted: '2022-05-01', defensePassed: '2028-10-10', dissertationSubmitted: '2028-09-20' }), '2029-01-15');
    const submitted = find('phd.dissertation.submitted');
    assert.equal(submitted.status, 'needs_dgs_review');
    assert.equal(submitted.statusLabel, 'Eligibility at risk');
    assert.match(submitted.detail, /after the 8-year limit/);
    assert.match(submitted.detail, /The submission date is before the defense date \(2028-10-10\) — the defense comes first \(§4\.7; Academic Code §6\.2\.12\); check both dates/);
  });
  it('a late defense dated before a later OCE', () => {
    const { find } = run(student({ candidacyPassed: '2028-10-20', candidacyAdmitted: '2028-10-25', defensePassed: '2028-10-01', dissertationSubmitted: '2028-11-15' }), '2029-01-15');
    const defense = find('phd.dissertation.defense');
    assert.equal(defense.status, 'needs_dgs_review');
    assert.equal(defense.statusLabel, 'Eligibility at risk');
    assert.match(defense.detail, /after the 8-year limit/);
    assert.match(defense.detail, /The defense date is before the Oral Candidacy Exam \(OCE\) date \(2028-10-20\) — the OCE comes first \(§4\.5, §4\.6\); check both dates/);
  });
});

// The same checks on the MSCSE thesis route (red-team RT-037, 2026-12-10):
// §3.4 — "After the readers approve the thesis, the candidate should submit
// the thesis electronically". The M.S. rows (2026-10-04) predated the Ph.D.'s
// order checks and had none.
describe('MSCSE thesis: the defense and the submission dates, checked against each other', () => {
  const REGULAR = ['CSE 60641', 'CSE 60111', 'CSE 60321', 'CSE 60427', 'CSE 60535', 'CSE 60762', 'CSE 60770', 'CSE 60876'];
  const msThesis = (milestones: Milestones): Student => ({
    schemaVersion: 1,
    program: 'mscse',
    msOption: 'thesis',
    entryTerm: { season: 'fall', year: 2026 },
    priorMs: 'none',
    gpa: 3.4,
    courses: [
      ...REGULAR.map((id, i) => ndCourse(id, { term: { season: i % 2 === 0 ? 'fall' : 'spring', year: 2026 + Math.ceil(i / 2) } })),
      ndCourse('CSE 68901', { credits: 3, grade: 'S', term: { season: 'fall', year: 2027 } }),
      ndCourse('CSE 68901', { credits: 3, grade: 'S', term: { season: 'spring', year: 2028 } }),
    ],
    milestones: { advisorIdentified: '2026-08-20', advisorName: 'Prof. Example', advisorTtt: 'yes', ...milestones },
    attestations: { advisorApprovedPlan: true },
  });
  const msRun = (s: Student, today = '2028-06-01') => {
    const report = audit(s, rules, today);
    return { report, find: (id: string) => report.requirements.find((r) => r.id === id)! };
  };
  it('in order: both Met, no order note', () => {
    const { find } = msRun(msThesis({ thesisDefensePassed: '2028-05-05', thesisSubmitted: '2028-05-15' }));
    assert.equal(find('ms.thesis.defense').status, 'met');
    assert.equal(find('ms.thesis.submitted').status, 'met');
    assert.doesNotMatch(find('ms.thesis.submitted').detail, /check both dates/);
  });
  it('a submission dated before the defense goes to the ADGS, which checks both dates', () => {
    const { report, find } = msRun(msThesis({ thesisDefensePassed: '2028-05-05', thesisSubmitted: '2028-04-20' }));
    const sub = find('ms.thesis.submitted');
    assert.equal(sub.status, 'needs_dgs_review');
    assert.match(sub.detail, /^Submitted 2028-04-20\. The submission date is before the defense date \(2028-05-05\) — the defense comes first \(§3\.4; Academic Code §6\.1\.8\); check both dates, and confirm with the ADGS if both are right/);
    assert.equal(find('ms.timeLimit').status === 'met' && report.requirements.every((r) => r.status === 'met' || r.status === 'not_applicable'), false);
  });
  it('the same after the five years: late and out of order, both said', () => {
    const { find } = msRun(msThesis({ thesisDefensePassed: '2031-11-10', thesisSubmitted: '2031-11-01' }), '2032-01-15');
    const sub = find('ms.thesis.submitted');
    assert.equal(sub.status, 'needs_dgs_review');
    assert.match(sub.detail, /submission date is before the defense date \(2031-11-10\)/);
  });
  it('a submission with no defense date: the defense date is missing, not overdue', () => {
    const { report, find } = msRun(msThesis({ thesisSubmitted: '2028-05-15' }));
    const defense = find('ms.thesis.defense');
    assert.equal(defense.status, 'cannot_evaluate');
    assert.match(defense.detail, /^Defense date not entered\. Your final thesis is submitted \(2028-05-15\), so enter the date you passed the defense under Milestones — the submission comes after it \(§3\.4; Academic Code §6\.1\.8\)/);
    assert.doesNotMatch(defense.detail, /§6\.1\.5 expects|readers are nominated/);
    assert.equal(report.milestoneDeadlines?.thesisDefensePassed?.state, undefined, 'no state on the defense box');
  });
  it('a fail dated after the pass, or on the same day, is not narrated as the attempt the pass retook', () => {
    for (const failed of ['2028-05-20', '2028-05-05']) {
      const { find } = msRun(msThesis({ thesisDefensePassed: '2028-05-05', thesisDefenseFailed: failed, thesisSubmitted: '2028-05-15' }));
      const defense = find('ms.thesis.defense');
      assert.equal(defense.status, 'met', failed);
      assert.doesNotMatch(defense.detail, /the retake/, failed);
    }
  });
  it('a fail before the pass still is', () => {
    const { find } = msRun(msThesis({ thesisDefensePassed: '2028-05-05', thesisDefenseFailed: '2028-02-01', thesisSubmitted: '2028-05-15' }));
    assert.match(find('ms.thesis.defense').detail, /^Thesis defense passed 2028-05-05 — the retake, after a failed attempt on 2028-02-01\./);
  });
});
