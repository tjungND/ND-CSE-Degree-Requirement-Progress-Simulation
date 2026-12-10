// A specialization-group pick that would cost a group is set aside for the
// count and never overwritten (DGS 2026-09-12). In exactly that case the card
// said the opposite — "the page set it for you" — and labelled the page's
// group "your assignment" while the picker still showed the student's pick
// (red-team RT-022, 2026-12-10). The words now match what happened.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CategoryGroup, Grade, Student, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const spring26: Term = { season: 'spring', year: 2026 };
const fall26: Term = { season: 'fall', year: 2026 };
const record = (pick: CategoryGroup | undefined, rm: { grade: Grade; term: Term } = { grade: 'A', term: spring26 }, withArch = true): Student =>
  phdStudent({
    entryTerm: { season: 'fall', year: 2025 },
    gpa: 3.8,
    courses: [
      ndCourse('CSE 60111', { term: spring26, grade: 'A-' }),
      ...(withArch ? [ndCourse('CSE 60321', { term: spring26, grade: 'B+' })] : []),
      ndCourse('CSE 60876', { term: rm.term, grade: rm.grade, ...(pick ? { assignedGroup: pick } : {}) }),
    ],
  });
const row = (s: Student) => audit(s, rules, '2026-12-10').requirements.find((r) => r.id === 'phd.qualifier.categories')!;

describe('a group pick set aside is said as such', () => {
  it('Met, the pick (Architecture) already covered: the line and the note say the card counts another group', () => {
    const r = row(record('arch'));
    assert.equal(r.status, 'met');
    assert.doesNotMatch(r.detail, /set it for you/);
    assert.doesNotMatch(r.detail, /CSE 60876[^.]*your assignment/);
    assert.match(r.detail, /CSE 60876 Research Methods → [A-Z][^(]+ \(flexible course — counted here to cover the most groups\)/);
    assert.match(r.detail, /CSE 60876 is counted as [A-Z][^,]+, chosen to cover the most groups — with your pick, Architecture, your courses would cover fewer; change the pick next to the course to match/);
  });
  it('no pick, or the pick the card counts: “your assignment”, no note', () => {
    const counted = /CSE 60876 Research Methods → ([^(]+) \(/.exec(row(record(undefined)).detail)![1]!.trim();
    for (const pick of [undefined, 'hcc'] as const) {
      const r = row(record(pick));
      assert.match(r.detail, /CSE 60876 Research Methods → [^(]+ \(flexible course — your assignment\)/, `pick ${pick}`);
      assert.doesNotMatch(r.detail, /with your pick/, `pick ${pick}`);
    }
    assert.equal(counted, 'Human Centered Computing', 'the fixture’s best group for the flexible course');
  });
  it('in progress, the pick (Algorithms) already covered: the same words', () => {
    const r = row(record('alg', { grade: 'IP', term: fall26 }, false));
    assert.doesNotMatch(r.detail, /CSE 60876[^.]*your assignment/);
    assert.match(r.detail, /CSE 60876 Research Methods → [A-Z][^(]+ \(flexible course — counted here to cover the most groups\) — in progress/);
    assert.match(r.detail, /with your pick, Algorithms, your courses would cover fewer/);
  });
});
