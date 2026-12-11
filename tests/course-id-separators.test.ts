// Red-team RT-063: canonicalCourseId forgave only case and spaces, so a
// listed course typed "CSE-60111" (or "CSE.60111", "CSE_60111", "CSE/60111",
// "CSE 60111-01") matched no Courses row and, its department read as
// "CSE-60111", was filed as an unlisted course from outside CSE — counted
// under the non-CSE allowance, its core area and group lost. One separator
// between subject and number, and a section suffix after a five-digit number,
// are the same slip as a missing space (DECISIONS 2026-09-11, item 4).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canonicalCourseId } from '../src/data/course-id.ts';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

describe('a separator between subject and number is a spelling, not another course', () => {
  it('reads the separators and a section suffix as CSE 60641', () => {
    for (const id of ['CSE-60641', 'cse_60641', 'CSE.60641', 'CSE/60641', 'CSE – 60641', 'CSE 60641-01', 'CSE60641.2', 'C S E 60641']) assert.equal(canonicalCourseId(id), 'CSE 60641', id);
  });
  it('leaves a cross-listing and other shapes as typed', () => {
    assert.equal(canonicalCourseId('CSE/EE 60641'), 'CSE/EE 60641');
    assert.equal(canonicalCourseId('CSE 60641-001'), 'CSE 60641-001');
    assert.equal(canonicalCourseId('COMPSCI X479.2'), 'COMPSCI X479.2');
  });
  it('the engine counts “CSE-60111” as the listed CSE 60111, core area and all', () => {
    const line = (courseId: string) => {
      const c: CourseEntry = { courseId, title: 'Complexity and Algorithms', credits: 3, term: { season: 'fall', year: 2026 }, grade: 'A-', origin: 'nd' };
      const r = audit(phdStudent({ courses: [c] }), buildRules(), '2027-06-01');
      return { text: r.courseLines[0]!.text, algorithms: r.requirements.find((x) => x.id === 'phd.qualifier.core.algorithms')!.status };
    };
    assert.deepEqual(line('CSE-60111'), line('CSE 60111'));
    assert.match(line('CSE-60111').text, /^counts toward regular courses \(3 cr\)/);
  });
});
