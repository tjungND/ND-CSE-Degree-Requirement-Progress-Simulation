// The seminar card after a readmission after five years or more (red-team
// RT-258): a pass after the return is the one the card names, not the
// year-one pass the Academic Code holds (§5.5). Seminars are not regular
// courses, so the retake pass never supersedes the earlier attempt and both
// stay on the record; the card took the earliest passing attempt — the held
// one — and read as if nothing had been retaken. The core-area rows already
// skip a held pass for a later one. Scenario phd-readmitted-seminar-retaken.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules, loadScenario } from './helpers.ts';

describe('a research seminar passed again after a readmission (red-team RT-258)', () => {
  const sc = loadScenario('phd-readmitted-seminar-retaken');
  for (const [name, student] of [
    ['as entered', sc.student as Student],
    ['with the course rows reversed', { ...(sc.student as Student), courses: [...(sc.student as Student).courses].reverse() }],
  ] as const) {
    it(`the card names the passes after the return, done late (${name})`, () => {
      const row = audit(student, buildRules(), sc.today).requirements.find((r) => r.id === 'phd.seminar')!;
      assert.match(row.detail, /CSE 63801: done \(Fall 2020\)/);
      assert.match(row.detail, /CSE 63802: done \(Spring 2021\)/);
      assert.doesNotMatch(row.detail, /before an interruption/);
      assert.equal(row.completedLate, true);
    });
  }
});
