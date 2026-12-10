// Which §3.4 route the record shows (inferMsOption, 2026-09-12) reads only
// rows that can count toward this MSCSE (red-team RT-262, 2026-12-10): a
// CSE 68901 graded W or F, or another university's CSE 68901, pre-filled
// "M.S. thesis" with its toast and turned the advisor row into a question.
// A row that earns nothing here says nothing about this program's route.
// Notre Dame rows entered as transfer rows (an earlier enrollment) still count
// as evidence — pinned scenarios mscse-thesis-does-not-transfer and
// mscse-4plus1-thesis-course-counts depend on them.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inferMsOption } from '../src/engine/requirements/mscse.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { ndCourse, transferCourse } from './helpers/student.ts';

const ms = (courses: CourseEntry[]): Student => ({
  schemaVersion: 1,
  program: 'mscse',
  entryTerm: { season: 'fall', year: 2025 },
  priorMs: 'none',
  courses: [ndCourse('CSE 60641', { term: { season: 'fall', year: 2025 } }), ...courses],
  milestones: {},
  attestations: {},
});
const fall26 = { season: 'fall' as const, year: 2026 };

describe('inferMsOption reads only rows that can count toward this MSCSE', () => {
  it('a withdrawn or failed CSE 68901 is no route', () => {
    assert.equal(inferMsOption(ms([ndCourse('CSE 68901', { grade: 'W', term: fall26 })])), undefined);
    assert.equal(inferMsOption(ms([ndCourse('CSE 68901', { grade: 'F', term: fall26 })])), undefined);
    assert.equal(inferMsOption(ms([ndCourse('CSE 68901', { grade: 'U', term: fall26 })])), undefined);
    assert.equal(inferMsOption(ms([ndCourse('CSE 68902', { grade: 'W', term: fall26 })])), undefined);
  });
  it('another university’s CSE 68901 is no route', () => {
    assert.equal(inferMsOption(ms([transferCourse('CSE 68901', 'Special Topics in Networks', { institution: 'Example State University', degreeLevel: 'masters' })])), undefined);
  });
  it('a Notre Dame CSE 68901 in progress or passed is the thesis route', () => {
    assert.equal(inferMsOption(ms([ndCourse('CSE 68901', { grade: 'IP', term: fall26 })])), 'thesis');
    assert.equal(inferMsOption(ms([ndCourse('CSE 68901', { grade: 'S', term: fall26 })])), 'thesis');
  });
  it('a withdrawn CSE 68901 beside a CSE 68902 in progress: the project route', () => {
    assert.equal(inferMsOption(ms([ndCourse('CSE 68901', { grade: 'W', term: fall26 }), ndCourse('CSE 68902', { grade: 'IP', term: fall26 })])), 'project');
  });
  it('a Notre Dame CSE 68901 entered as a transfer row still counts', () => {
    assert.equal(inferMsOption(ms([transferCourse('CSE 68901', 'Thesis Direction', { grade: 'S', institution: 'University of Notre Dame' })])), 'thesis');
  });
});
