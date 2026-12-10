// The Application for Admission to Master's Degree Candidacy step counts the
// credits in hand — passed, or in progress this semester or earlier — as its
// sentence says ("counting this semester's"; 2026-10-04: filed in the
// semester of graduation, before its grades). A later semester's registration
// opened it, and the processing request, a semester or a year early (red-team
// RT-033). Scenario mscse-candidacy-application-waits-for-the-last-semester.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules, loadScenario } from './helpers.ts';

const row = (s: Student, today: string) => audit(s, buildRules(), today).requirements.find((r) => r.id === 'shared.msCandidacy');

describe('the master’s candidacy step and credits registered for later semesters (red-team RT-033)', () => {
  const sc = loadScenario('mscse-candidacy-application-waits-for-the-last-semester');
  it('opens in the semester the last credits are taken', () => {
    assert.equal(row(sc.student as Student, '2027-03-25'), undefined);
    assert.equal(row(sc.student as Student, '2027-06-20')?.status, 'unmet');
  });
  it('a year ahead: courses registered for next year do not open it', () => {
    const c = (courseId: string, season: 'fall' | 'spring', year: number, grade: 'A' | 'IP', credits = 3) => ({ courseId, credits, term: { season, year }, grade, origin: 'nd' as const });
    const s: Student = {
      ...(sc.student as Student),
      gpa: 3.5,
      courses: [
        c('CSE 60641', 'fall', 2026, 'A'), c('CSE 60111', 'fall', 2026, 'A'), c('CSE 60321', 'fall', 2026, 'A'),
        c('CSE 60427', 'spring', 2027, 'IP'), c('CSE 60535', 'spring', 2027, 'IP'), c('CSE 60762', 'spring', 2027, 'IP'),
        c('CSE 60770', 'fall', 2027, 'IP'), c('CSE 60868', 'fall', 2027, 'IP'), c('CSE 68902', 'fall', 2027, 'IP'), c('CSE 68902', 'spring', 2028, 'IP'),
      ],
    };
    assert.equal(row(s, '2027-02-10'), undefined);
  });
});
