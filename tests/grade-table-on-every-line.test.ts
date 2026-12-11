// Red-team RT-264: the engine reads every transfer course's printed mark through
// the university's grade table, but only a fully counted line said what the
// table reads. A course refused as "grade below B" whose mark the DGS's table
// reads as B or better never said so, and a waiting line for a letter the
// student chose left out "your own reading" (DGS 2026-12-05: a letter that
// differs from the table "is not overwritten; its course line says what the
// table reads"; P1-transfer-eligibility-7: a chosen letter is the student's own
// reading). The verdict still follows the stored letter. The university, its
// table and the courses are invented.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { withoutGrades } from '../src/ui/results-page.ts';
import { buildRules } from './helpers.ts';

const HILLCREST = 'Example Hillcrest University';
const TABLE = 'A 90-100; B 75-89.9; B- 70-74.9; F below 70';
const yes = (course_id: string, course_title: string) => ({ university: HILLCREST, course_id, course_title, transferable_PhD: 'yes', transferable_MSCSE: 'yes', is_cse: 'yes' });
const rulesWith = (table: boolean) =>
  buildRules({
    universities: [{ university: HILLCREST, credit_system: 'semester', ...(table ? { grade_scale: TABLE } : {}) }],
    external: [yes('COMP 6101', 'Example Parallel Theory'), yes('COMP 6102', 'Example Stream Methods')],
  });
const course = (courseId: string, title: string, grade: CourseEntry['grade'], transcriptMark: string, extra: Partial<CourseEntry> = {}): CourseEntry =>
  ({ courseId, title, credits: 3, term: { season: 'fall', year: 2023 }, grade, transcriptMark, origin: 'transfer', institution: HILLCREST, degreeLevel: 'masters', ...extra }) as CourseEntry;
const student = (courses: CourseEntry[]): Student =>
  ({ schemaVersion: 1, program: 'phd', entryTerm: { season: 'fall', year: 2026 }, bachelorsAwarded: { season: 'spring', year: 2022 }, priorMs: 'completed', gpa: 3.6, milestones: {}, attestations: {}, courses }) as Student;
const run = (courses: CourseEntry[], table = true) => {
  const r = audit(student(courses), rulesWith(table), '2027-03-20');
  return { line: (id: string) => r.courseLines.find((l) => l.courseId === id)!.text, transfer: r.requirements.find((x) => x.id === 'phd.transfer')!.detail };
};

describe('every transfer line says what the DGS’s grade table reads', () => {
  it('refused below B while the table reads the mark as B: the line and the §5.2 card say so', () => {
    const r = run([course('COMP 6101', 'Example Parallel Theory', 'B-', '76')]);
    const line = r.line('COMP 6101');
    assert.match(line, /not counted — grade below B \(§5\.2\)/, line);
    assert.match(line, /B- is your own reading of the transcript’s mark “76” — the DGS’s table for this university reads it as B/, line);
    assert.match(r.transfer, /the DGS’s table for this university reads it as B/, r.transfer);
  });
  it('refused below B and the table agrees: nothing more is said', () => {
    const line = run([course('COMP 6101', 'Example Parallel Theory', 'B-', '72')]).line('COMP 6101');
    assert.match(line, /not counted — grade below B/, line);
    assert.doesNotMatch(line, /DGS’s table|own reading/, line);
  });
  it('waiting for the DGS on a letter the student chose: the line says it is their own reading, and what the table reads', () => {
    const line = run([course('COMP 7303', 'Example Ledger Systems', 'B', '72')]).line('COMP 7303');
    assert.match(line, /^waiting for the DGS/, line);
    assert.match(line, /B is your own reading of the transcript’s mark “72” — the DGS’s table for this university reads it as B-; the DGS checks it against the B that §5\.2 requires/, line);
  });
  it('waiting for the DGS with no table: the line says the letter is the student’s own reading', () => {
    const line = run([course('COMP 7303', 'Example Ledger Systems', 'B', '72')], false).line('COMP 7303');
    assert.match(line, /B is your own reading of the transcript’s mark “72” — the DGS checks it against the B that §5\.2 requires/, line);
  });
  it('waiting for the DGS on the table’s own letter: the line stays as it was', () => {
    const line = run([course('COMP 7303', 'Example Ledger Systems', 'A', '95')]).line('COMP 7303');
    assert.equal(line, 'waiting for the DGS — would count toward regular courses (3 cr) if approved (§5.2)');
  });
  it('the printed results file names no mark and no letter', () => {
    const r = run([course('COMP 6101', 'Example Parallel Theory', 'B-', '76'), course('COMP 7303', 'Example Ledger Systems', 'B', '72')]);
    const printed = withoutGrades(`${r.line('COMP 6101')} ${r.line('COMP 7303')} ${r.transfer}`);
    assert.doesNotMatch(printed, /“\d|reads as [A-F]|reads it as [A-F]|\b[A-F][+-]? is\b/, printed);
  });
});
