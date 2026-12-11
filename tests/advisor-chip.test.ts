// The MSCSE advisor card's done chip says what is done (red-team RT-174,
// 2026-12-10). On the thesis route the card reads Cannot evaluate or
// Conditionally met while the tenure question is open, and the card shows the
// deadline chip for every status but Met: a bare "Complete" contradicted the
// pill. The deadline's done state is unchanged (tests/verdicts.json).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules, loadScenario } from './helpers.ts';

const advisor = (name: string) => {
  const sc = loadScenario(name);
  return audit(sc.student as Student, buildRules(sc.rules.patch), sc.today!).requirements.find((r) => r.id === 'shared.advisor')!;
};

describe('the MSCSE advisor chip names what is done (RT-174)', () => {
  for (const [name, status] of [
    ['mscse-thesis-advisor-not-ttt', 'needs_dgs_review'],
    ['mscse-thesis-defense-below-gpa-floor', 'cannot_evaluate'],
  ] as const) {
    it(`${name}: ${status} beside “Advisor identified”, still done`, () => {
      const r = advisor(name);
      assert.equal(r.status, status);
      assert.equal(r.deadline?.state, 'done');
      assert.equal(r.deadline?.label, 'Advisor identified');
    });
  }
});
