// "Import again" keeps the student's answers on the courses it brings back
// (red-team RT-284, 2026-12-11): the DGS's approval, which degrees a course
// already counted toward, a group pick, a shared-degree mark. Invented rows.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CourseEntry } from '../src/engine/types.ts';
import { carryStudentAnswers } from '../src/ui/nd-upload.ts';

const row = (courseId: string, season: 'fall' | 'spring', year: number, extra: Partial<CourseEntry> = {}): CourseEntry => ({
  courseId,
  credits: 3,
  term: { season, year },
  grade: 'A',
  origin: 'nd',
  fromNdTranscript: true,
  ...extra,
});

describe('Import again keeps what the student answered on each course (RT-284)', () => {
  it('the same course in the same term keeps its answers; a pre-entry row too, whatever its origin', () => {
    const earlier = [
      row('CSE 60901', 'spring', 2031, { dgsApproved: true }),
      row('CSE 60876', 'spring', 2031, { assignedGroup: 'dsai' }),
      row('CSE 40113', 'fall', 2030, { origin: 'transfer', degreeLevel: 'bachelors', countedToward: 'bs' }),
      row('CSE 60770', 'fall', 2031, { grade: 'IP', sharedWithOtherDegree: true, dgsHoldApproved: true }),
    ];
    const next = [
      row('CSE 60901', 'spring', 2031),
      row('CSE 60876', 'spring', 2031, { grade: 'B' }),
      row('CSE 40113', 'fall', 2030, { origin: 'transfer', degreeLevel: 'bachelors' }),
      row('CSE 60770', 'fall', 2031, { grade: 'A-' }), // graded since
      row('CSE 60535', 'spring', 2032, { grade: 'IP' }), // new this time
    ];
    carryStudentAnswers(earlier, next);
    assert.equal(next[0]!.dgsApproved, true);
    assert.equal(next[1]!.assignedGroup, 'dsai');
    assert.equal(next[1]!.grade, 'B', 'what the transcript supplies is the new reading');
    assert.equal(next[2]!.countedToward, 'bs');
    assert.deepEqual([next[3]!.sharedWithOtherDegree, next[3]!.dgsHoldApproved, next[3]!.grade], [true, true, 'A-']);
    assert.deepEqual(Object.keys(next[4]!).sort(), Object.keys(row('X', 'fall', 2030, { grade: 'IP' })).sort(), 'a new course takes nothing');
  });

  it('matches on the course number and the term only, each earlier row once', () => {
    const earlier = [row('cse60111', 'fall', 2031, { dgsApproved: true })];
    const next = [row('CSE 60111', 'fall', 2031), row('CSE 60111', 'fall', 2031), row('CSE 60111', 'spring', 2032)];
    carryStudentAnswers(earlier, next);
    assert.deepEqual(next.map((c) => c.dgsApproved), [true, undefined, undefined]);
  });
});
