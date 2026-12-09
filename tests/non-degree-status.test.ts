// A Notre Dame course the transcript shows registered in a non-degree status
// counts as non-degree coursework (DGS 2026-12-09: "Yes, non-degree" — a
// course taken in "Employee Non-Degree" status, after admission): inside
// Academic Code §2.3's 12 credits, the DGS decides. Invented courses.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { classify } from '../src/engine/allocate.ts';
import { coursesNeedingDgsReviewFor } from '../src/engine/review.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const TODAY = '2031-06-01';
const fall = (year: number) => ({ season: 'fall' as const, year });
const spring = (year: number) => ({ season: 'spring' as const, year });

describe('Notre Dame coursework in non-degree status, as the transcript shows it (DGS 2026-12-09)', () => {
  const rules = buildRules();
  const base = { entryTerm: fall(2027), gpa: 3.6, bachelorsAwarded: spring(2027) };
  it('is held for the DGS inside the 12-credit allowance, and the review request asks', () => {
    const s = phdStudent({ ...base, courses: [ndCourse('CSE 60641', { term: spring(2030), ndNonDegreeStatus: true }), ndCourse('CSE 60111', { term: fall(2027) })] });
    const { classified } = classify(s, rules, TODAY);
    const c = classified.find((x) => x.entry.courseId === 'CSE 60641')!;
    assert.equal(c.nonDegree, true);
    assert.ok(c.caps.includes('nondegree'));
    assert.equal(c.tier, 'provisional');
    assert.match(c.approvalPending ?? '', /^taken at Notre Dame in non-degree status \(Spring 2030, as your transcript shows\) — at most 12 such credits may count toward the degree \(Academic Code §2\.3\); the DGS decides/);
    const other = classified.find((x) => x.entry.courseId === 'CSE 60111')!;
    assert.equal(other.nonDegree, undefined, 'a course of the program itself is untouched');
    const asked = coursesNeedingDgsReviewFor(classified, s).find((r) => r.course.entry.courseId === 'CSE 60641');
    assert.ok(asked?.ask.decide.includes('rule on my non-degree coursework — at most 12 credits may count (Academic Code §2.3)'));
  });
  it('counts once the DGS ruled, as the course’s tick records — at most 12 such credits', () => {
    const ids = ['CSE 60641', 'CSE 60111', 'CSE 60321', 'CSE 60535', 'CSE 60427'];
    const s = phdStudent({ ...base, courses: ids.map((id) => ndCourse(id, { term: spring(2030), ndNonDegreeStatus: true, dgsHoldApproved: true, dgsApproved: true })) });
    const { classified } = classify(s, rules, TODAY);
    for (const c of classified) {
      assert.equal(c.nonDegree, true);
      assert.equal(c.dgsHoldTicked, true);
      assert.match(c.approvedNote ?? '', /taken at Notre Dame in non-degree status — the DGS ruled it counts, as you ticked on the course; at most 12 such credits count \(Academic Code §2\.3\)/);
    }
    // Five courses of 3 credits: 12 of their 15 count.
    assert.match(audit(s, rules, TODAY).requirements.find((r) => r.id === 'phd.credits.total')!.detail ?? '', /^12 of 60 credits complete/);
  });
  it('a row without the mark is read as before', () => {
    const s = phdStudent({ ...base, courses: [ndCourse('CSE 60641', { term: spring(2030) })] });
    assert.equal(classify(s, rules, TODAY).classified[0]!.nonDegree, undefined);
  });
});
