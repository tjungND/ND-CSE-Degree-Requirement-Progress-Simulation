// A Notre Dame course taken before entry is decided for §4.4.1 by its Courses
// row whenever it was taken (DECISIONS 2026-09-05); only an UNLISTED one whose
// title matches a core keyword is pending review (2026-09-04, 2026-09-13). A
// listed row with a blank core_area is a ruling — no core area — not a reason
// to show "Pending review" that the review request never asks about
// (red-team RT-257, 2026-12-10). Invented record; the fixture's CSE 40113 row
// with its core_area blanked stands for such a row.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { Student } from '../src/engine/types.ts';
import { allScenarios, buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const blanked = buildRules({ courses: [{ course_id: 'CSE 40113', set: { core_area: '' } }] });
const earlierNd: Student = phdStudent({
  entryTerm: { season: 'fall', year: 2026 },
  bachelorsAwarded: { season: 'spring', year: 2026 },
  background: { bachelors: 'nd-cse', graduate: 'none' },
  gpa: 3.6,
  courses: [{ courseId: 'CSE 40113', title: 'Design/Analysis of Algorithms', credits: 3, term: { season: 'spring', year: 2025 }, grade: 'B+', origin: 'transfer', institution: 'University of Notre Dame', degreeLevel: 'bachelors' }],
});
const TODAY = '2026-12-10';

describe('a listed earlier Notre Dame course with a blank core area', () => {
  it('the area reads “No Algorithms course yet”, as for the course taken in the program', () => {
    const row = audit(earlierNd, blanked, TODAY).requirements.find((r) => r.id === 'phd.qualifier.core.algorithms')!;
    assert.equal(row.status, 'unmet');
    assert.match(row.detail, /^No Algorithms course yet/);
  });

  it('its course line does not suggest the area', () => {
    const lines = audit(earlierNd, blanked, TODAY).courseLines ?? [];
    for (const l of lines) assert.doesNotMatch(`${l.text} ${l.qualifier?.text ?? ''}`, /may still satisfy the Algorithms core-knowledge requirement/, l.text);
  });

  it('the review request asks no core-area question about it', () => {
    const asks = coursesNeedingDgsReview(earlierNd, blanked, TODAY).filter((p) => p.course.entry.courseId === 'CSE 40113').flatMap((p) => p.ask.decide);
    assert.ok(!asks.some((a) => a.startsWith('core area')), JSON.stringify(asks));
  });

  it('an UNLISTED earlier Notre Dame course whose title names the area stays pending, and is asked', () => {
    const unlisted: Student = { ...earlierNd, courses: [{ ...earlierNd.courses[0]!, courseId: 'CSE 49871', title: 'Topics in Algorithms' }] };
    const row = audit(unlisted, blanked, TODAY).requirements.find((r) => r.id === 'phd.qualifier.core.algorithms')!;
    assert.equal(row.status, 'needs_dgs_review');
    const asks = coursesNeedingDgsReview(unlisted, blanked, TODAY).flatMap((p) => p.ask.decide);
    assert.ok(asks.some((a) => a.startsWith('core area')), JSON.stringify(asks));
  });
});

// The invariant the finding asked for: every course a core row names "Pending
// review" is in the review request with the core-area question — over every
// scenario.
describe('every “Pending review” core area is asked in the review request', () => {
  it('in every scenario', () => {
    let checked = 0;
    for (const sc of allScenarios()) {
      if (sc.student.program !== 'phd') continue;
      const rules = buildRules(sc.rules.patch);
      const report = audit(sc.student, rules, sc.today);
      const asked = coursesNeedingDgsReview(sc.student, rules, sc.today).filter((p) => p.ask.decide.some((a) => a.startsWith('core area')));
      for (const r of report.requirements.filter((x) => x.id.startsWith('phd.qualifier.core.') && /^Pending review: /.test(x.detail))) {
        const id = r.pendingBy?.[0];
        assert.ok(asked.some((p) => p.course.entry.courseId === id), `${sc.name} · ${r.id}: ${id} is pending but not asked`);
        checked++;
      }
    }
    assert.ok(checked > 0, 'some scenario has a pending core area');
  });
});
