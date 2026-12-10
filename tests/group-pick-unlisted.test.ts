// A flexible course's specialization-group pick counts only when the course
// lists that group (red-team RT-152). The pick reached the §4.4.2 matcher as
// the course's only option whenever the course listed more than one group,
// unchecked: a saved value that is no group code was printed as the group
// filled ("→ bogus (flexible course — your assignment)"), and once a course
// lists two to four groups a pick outside them counted as a third distinct
// group. DECISIONS 2026-09-08: the picker "offers ONLY that course's groups";
// an unlisted group was never a pick the course allows, so ignoring it does
// not overwrite a student's choice (2026-09-12 third). Scenario
// phd-group-pick-unlisted-ignored has the narrowed sheet row.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { matchDistinctGroups } from '../src/engine/matching.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const ALL = ['alg', 'hcc', 'arch', 'dsai', 'sys'];

describe('a group pick outside the course’s listed groups (red-team RT-152)', () => {
  it('the matcher: such a pin is no option, whether a real group or no group at all', () => {
    for (const pin of ['sys', 'bogus']) {
      const r = matchDistinctGroups(
        [
          { courseId: 'A', title: '', groups: ['alg'], sortKey: '1' },
          { courseId: 'B', title: '', groups: ['hcc'], sortKey: '2' },
          { courseId: 'F', title: '', groups: ['alg', 'hcc'], pinned: pin, sortKey: '3' },
        ],
        ALL,
      );
      assert.equal(r.distinctCount, 2, pin);
      assert.ok(![...r.assignment.values()].includes(pin), `${pin} is never a group filled`);
    }
  });

  it('a saved pick that names no group: the card names a real group, not the pick', () => {
    const fall = { season: 'fall' as const, year: 2025 };
    const spring = { season: 'spring' as const, year: 2026 };
    const s: Student = phdStudent({
      entryTerm: fall,
      courses: [ndCourse('CSE 60641', { term: fall }), ndCourse('CSE 60321', { term: spring }), { ...ndCourse('CSE 60876', { term: spring }), assignedGroup: 'bogus' as Student['courses'][number]['assignedGroup'] }],
    });
    const row = audit(s, buildRules(), '2026-12-10').requirements.find((r) => r.id === 'phd.qualifier.categories')!;
    assert.equal(row.status, 'met');
    assert.doesNotMatch(row.detail, /bogus/);
    assert.match(row.detail, /CSE 60876 Research Methods → (Algorithms|Human Centered Computing|Data Science and Artificial Intelligence);?/);
  });

  it('a listed pick still counts as before (phd-group-pin-is-a-preference keeps its set-aside case)', () => {
    const fall = { season: 'fall' as const, year: 2025 };
    const spring = { season: 'spring' as const, year: 2026 };
    const s: Student = phdStudent({
      entryTerm: fall,
      courses: [ndCourse('CSE 60641', { term: fall }), ndCourse('CSE 60321', { term: spring }), { ...ndCourse('CSE 60876', { term: spring }), assignedGroup: 'hcc' }],
    });
    const row = audit(s, buildRules(), '2026-12-10').requirements.find((r) => r.id === 'phd.qualifier.categories')!;
    assert.match(row.detail, /CSE 60876 Research Methods → Human Centered Computing \(flexible course — your assignment\)/);
  });
});
