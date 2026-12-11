// A course number that names an Object member (red-team RT-218, 2026-12-10).
// A course number is free text. Looked up in a plain object — the engine's
// specialization-group assignment and its group choices — "constructor" or
// "__proto__" returned an inherited member, which the page's group auto-fill
// took for a group code: every Ph.D. render threw ("t.replace is not a
// function"). The page now reads own values only (src/ui/own.ts); the browser
// half — an MSCSE record holding such a course, opened as a Ph.D. — is in
// scripts/e2e (drive-app checkPrototypeNamedCourse). Invented record.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { ownValue } from '../src/ui/own.ts';
import { validateStudent } from '../src/ui/state.ts';
import { buildRules } from './helpers.ts';

const NAMES = ['constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty', 'propertyIsEnumerable'];

describe('own values only (RT-218)', () => {
  it('a plain object answers nothing for a name it only inherits', () => {
    for (const n of NAMES) assert.equal(ownValue({ 'CSE 60111': 'AI' }, n), undefined, n);
    assert.equal(ownValue({ 'CSE 60111': 'AI' }, 'CSE 60111'), 'AI');
    assert.equal(ownValue(Object.fromEntries([['constructor', 'SYS']]), 'constructor'), 'SYS', 'an own value of that name is still read');
  });

  it('a Ph.D. record with such course numbers loads and audits, and no group is assigned from an inherited member', () => {
    const rules = buildRules();
    const s = validateStudent({
      schemaVersion: 1,
      program: 'phd',
      entryTerm: { season: 'fall', year: 2025 },
      priorMs: 'none',
      gpa: 3.7,
      milestones: {},
      attestations: {},
      courses: [
        { courseId: 'CSE 60111', title: 'Complexity and Algorithms', credits: 3, term: { season: 'fall', year: 2025 }, grade: 'A-', origin: 'nd' },
        ...NAMES.map((courseId) => ({ courseId, title: 'Invented Course', credits: 3, term: { season: 'fall', year: 2026 }, grade: 'A', origin: 'nd' })),
      ],
    });
    const report = audit(s, rules, '2027-03-20');
    const categories = report.requirements.find((r) => r.id === 'phd.qualifier.categories');
    for (const n of NAMES) {
      const own = categories?.groupAssignments ? ownValue(categories.groupAssignments, n) : undefined;
      assert.ok(own === undefined || typeof own === 'string', `${n}: ${typeof own}`);
    }
  });
});
