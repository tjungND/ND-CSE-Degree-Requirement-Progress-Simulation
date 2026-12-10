// §4.4.3's eighteen months end before §4.4's four semesters, so for a few
// months the research component is Overdue while the qualifier as a whole is
// still open (red-team RT-009, 2026-12-10). The qualifier card's first
// sentence — which Next steps prints — names that part as overdue, from its
// own deadline. Its pill, its deadline and every count stay as they were (Q27,
// default answer (a); the parts are unscored by DGS 2026-09-27 (f)).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { buildRules, loadScenario } from './helpers.ts';

const rules = buildRules();
const qualifier = (name: string, today?: string) => {
  const sc = loadScenario(name);
  const report = audit(sc.student, rules, today ?? sc.today);
  return report.requirements.find((r) => r.id === 'phd.qualifier')!;
};
const firstSentence = (r: ReturnType<typeof qualifier>) => (r.detailParts ?? [r.detail]).find((p): p is string => typeof p === 'string') ?? '';

describe('the qualifier card names an overdue part while §4.4 is still open', () => {
  it('past the eighteen months: the research component is said to be overdue; pill and deadline unchanged', () => {
    const q = qualifier('clock-phd-research-qualifier-18-months-after');
    assert.match(firstSentence(q), /still open: the research component[^,]* — overdue, it was due by mid-Spring 2023$/);
    assert.equal(q.status, 'unmet');
    assert.equal(q.deadline?.state, 'due_soon', 'the qualifier’s own deadline, §4.4’s four semesters, is not past');
  });

  it('before the eighteen months: no word of overdue', () => {
    const q = qualifier('clock-phd-research-qualifier-18-months-before');
    assert.doesNotMatch(q.detail, /overdue/i);
  });

  it('once §4.4’s own deadline has passed, the card reads Overdue as a whole, with no second overdue clause', () => {
    const q = qualifier('clock-phd-research-qualifier-18-months-after', '2023-06-15');
    assert.equal(q.deadline?.state, 'overdue');
    assert.doesNotMatch(firstSentence(q), /— overdue, it was due by/);
  });
});
