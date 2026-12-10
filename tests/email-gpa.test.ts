// The GPA in the two generated emails (policy review round 3, P3-cse-1-2-1;
// DGS 2026-10-06: "Apply the suggested handling"). The §2.2 card prints the
// entered GPA to at least two decimals without rounding past the minimum
// (DECISIONS 2026-10-03: 2.996 stays 2.996), but the advisor summary and the
// Grad Admin request printed it with two decimals — "cumulative GPA 3.00" for
// a 2.996 that does not meet CSE §2.2's 3.0. Both now use the card's gpaText.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { gpaText } from '../src/engine/requirements/shared.ts';
import type { Student } from '../src/engine/types.ts';
import { advisorSummary } from '../src/ui/advisor-summary.ts';
import { gradAdminRequest } from '../src/ui/grad-admin-request.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const TODAY = '2026-10-06';
const student = (gpa: number): Student =>
  phdStudent({ entryTerm: { season: 'fall', year: 2025 }, bachelorsAwarded: { season: 'spring', year: 2025 }, gpa, courses: [ndCourse('CSE 60641', { term: { season: 'fall', year: 2025 } })] });

describe('the emails print the GPA as the §2.2 card does', () => {
  for (const [gpa, shown] of [
    [2.996, '2.996'],
    [2.9, '2.90'],
    [3.5, '3.50'],
    [3.456, '3.456'],
  ] as const) {
    it(`${gpa} prints as ${shown} in both emails, text and HTML`, () => {
      const s = student(gpa);
      const report = audit(s, rules, TODAY);
      const opts = { todayIso: TODAY, entryTerm: 'Fall 2025', priorStudy: 'None', gpa };
      const advisor = advisorSummary(report, opts);
      const grad = gradAdminRequest(report, s, rules, opts);
      for (const [name, body] of [
        ['advisor text', advisor.text],
        ['advisor html', advisor.html],
        ['grad admin text', grad.text],
        ['grad admin html', grad.html],
      ] as const) {
        assert.ok(body.includes(`cumulative GPA ${shown}`), `${name} should say “cumulative GPA ${shown}”`);
        if (gpa === 2.996) assert.ok(!/GPA:?\s*3\.00\b|cumulative GPA 3\.00\b|>3\.00</.test(body), `${name} must never round 2.996 up to 3.00`);
      }
    });
  }
  it('the §2.2 card agrees: 2.996 is below the minimum', () => {
    const card = audit(student(2.996), rules, TODAY).requirements.find((r) => r.id === 'shared.gpa')!;
    assert.equal(card.status, 'unmet');
    assert.match(card.detail, /Cumulative GPA 2\.996 is below the 3\.0 minimum/);
  });
});

// toFixed(3) rounded at the fourth decimal, so a GPA typed just under 3.0 with
// four or more decimals printed "3.00" in the sentence that says it is below
// 3.0 (red-team RT-017, 2026-12-10). The figure is cut, never rounded.
describe('a GPA with four or more decimals is cut at the third, never rounded up', () => {
  for (const [gpa, shown] of [
    [2.9996, '2.999'],
    [2.99951, '2.999'],
    [2.9999999, '2.999'],
    [2.999999999999, '2.999'],
    [2.9995, '2.999'],
    [3.9996, '3.999'],
    [4, '4.00'],
    [0, '0.00'],
    [3, '3.00'],
    [3.1, '3.10'],
  ] as const)
    it(`${gpa} prints as ${shown}`, () => assert.equal(gpaText(gpa), shown));
  it('a record with GPA 2.9997: the card and the advisor summary never say 3.00', () => {
    const s = student(2.9997);
    const report = audit(s, rules, TODAY);
    const card = report.requirements.find((r) => r.id === 'shared.gpa')!;
    assert.doesNotMatch(card.detail, /3\.00 is below/);
    assert.match(card.detail, /Cumulative GPA 2\.999 is below the 3\.0 minimum/);
    const advisor = advisorSummary(report, { todayIso: TODAY, entryTerm: 'Fall 2025', priorStudy: 'None', gpa: 2.9997 });
    assert.ok(!advisor.text.includes('cumulative GPA 3.00'), 'the advisor summary must not say “cumulative GPA 3.00”');
    assert.ok(advisor.text.includes('cumulative GPA 2.999'));
  });
});
