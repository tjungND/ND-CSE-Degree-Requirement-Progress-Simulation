// A co-advisor who is not tenured or tenure-track CSE faculty, or whose status
// the student is not sure of, beside one who is (red-team RT-043; DGS
// 2026-12-11, question 13: option (c), either way round). CSE §2.3: "A
// co-advisor can be selected from non-TTT faculty members of the department or
// from faculty members outside the department. Such an arrangement must be
// initiated by the student's research advisor through submitting to the DGS a
// written request. The request must be approved by the DGS." The advisor row
// stays Met (a yes for any advisor, 2026-10-04); the card says so, and the
// review request asks (the ADGS on the M.S.). Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Milestones, Student } from '../src/engine/types.ts';
import { ADVISOR_FLAG } from '../src/ui/next-steps.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const fall = (year: number) => ({ season: 'fall' as const, year });
const record = (program: 'phd' | 'mscse', m: Milestones): Student => ({
  ...phdStudent({ entryTerm: fall(2025), bachelorsAwarded: { season: 'spring', year: 2025 }, gpa: 3.5, courses: [ndCourse('CSE 60641', { term: fall(2025) })] }),
  program,
  ...(program === 'mscse' ? { msOption: 'thesis' as const } : {}),
  milestones: { advisorIdentified: '2025-09-15', advisorName: 'Prof. Example', ...m },
});
const run = (s: Student) => {
  const r = audit(s, rules, '2026-12-10');
  return { row: r.requirements.find((x) => x.id === 'shared.advisor')!, flags: (r.reviewFlags ?? []).filter((f) => f.startsWith('Co-advisor’s approval:')) };
};

describe('a co-advisor who is not tenured or tenure-track CSE faculty (RT-043, Q13 (c))', () => {
  for (const program of ['phd', 'mscse'] as const) {
    const decider = program === 'mscse' ? 'ADGS' : 'DGS';
    it(`${program}: advisor yes, co-advisor no — Met, the note, and the request line to the ${decider}`, () => {
      const { row, flags } = run(record(program, { advisorTtt: 'yes', advisorName2: 'Dr. Outside', advisorTtt2: 'no' }));
      assert.equal(row.status, 'met');
      assert.match(row.detail, new RegExp(`A co-advisor who is not tenured or tenure-track CSE faculty, or is from outside the department, needs your research advisor’s written request to the ${decider} and the ${decider}’s approval \\(§2\\.3\\)`));
      assert.equal(flags.length, 1);
      assert.match(flags[0]!, /^Co-advisor’s approval: Dr\. Outside — not tenured or tenure-track CSE faculty\./);
      assert.match(flags[0]!, new RegExp(`my research advisor’s written request to the ${decider} and the ${decider}’s approval \\(§2\\.3\\)`));
      assert.equal(ADVISOR_FLAG.test(flags[0]!), false, 'not the advisor step’s item');
    });
    it(`${program}: either way round — advisor not sure, co-advisor yes`, () => {
      const { row, flags } = run(record(program, { advisorTtt: 'unsure', advisorName2: 'Prof. Second', advisorTtt2: 'yes' }));
      assert.equal(row.status, 'met');
      assert.match(row.detail, /written request/);
      assert.match(flags[0]!, /^Co-advisor’s approval: Prof\. Example — I am not sure whether they are tenured or tenure-track CSE faculty\./);
    });
    it(`${program}: both yes, or one advisor only — nothing new`, () => {
      for (const m of [{ advisorTtt: 'yes' as const, advisorName2: 'Prof. Second', advisorTtt2: 'yes' as const }, { advisorTtt: 'yes' as const }]) {
        const { row, flags } = run(record(program, m));
        assert.doesNotMatch(row.detail, /written request/);
        assert.deepEqual(flags, []);
      }
    });
    it(`${program}: both no — the existing faculty-status item only`, () => {
      const { row, flags } = run(record(program, { advisorTtt: 'no', advisorName2: 'Dr. Outside', advisorTtt2: 'no' }));
      assert.equal(row.status, 'needs_dgs_review');
      assert.deepEqual(flags, []);
    });
  }
  it('the M.S. project option is not asked, so nothing is said', () => {
    const s = { ...record('mscse', { advisorTtt: 'yes', advisorName2: 'Dr. Outside', advisorTtt2: 'no' }), msOption: 'project' as const };
    assert.deepEqual(run(s).flags, []);
    assert.doesNotMatch(run(s).row.detail, /written request/);
  });
});
