// A university's own conversions in the Universities tab (DGS 2026-12-05, for
// a university whose transcripts print a one-term course as 0.5 and a mark
// instead of a letter: "multiply 6 to the credit hours … use this table to
// convert from the mark to the letter grade"): `credit_factor` multiplies every
// printed credit, `grade_scale` turns a printed mark into a letter. The
// university, the courses and every table below are invented (FERPA;
// tests/README.md) — none is a real transcript's or a real university's key.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gradeFromScale, gradeScaleText, markNumber, parseGradeScale, type GradeBand } from '../src/data/grade-scale.ts';
import { parseUniversitiesTab } from '../src/data/parse.ts';
import type { SheetIssue } from '../src/data/types.ts';
import { universityCreditFactor, universityGradeScale } from '../src/data/external.ts';
import { audit } from '../src/engine/audit.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { applyGradeScale, courseEntryOf, creditFactorNote, gradeScaleNote } from '../src/ui/external-upload.ts';
import { reviewRequestCourses } from '../src/ui/review-request.ts';
import { withoutGrades } from '../src/ui/results-page.ts';
import { buildRules } from './helpers.ts';

const TABLE = 'A 93-100; B 85-92; C 77-84; D 70-76; F below 70';
const scaleOf = (text: string): GradeBand[] => {
  const read = parseGradeScale(text);
  assert.ok('scale' in read, JSON.stringify(read));
  return read.scale;
};

describe('parseGradeScale — the grade_scale cell', () => {
  it('reads one range per letter, separated by semicolons, commas or line breaks', () => {
    assert.deepEqual(
      scaleOf(TABLE).map((b) => [b.written, b.letter, b.low, b.high, b.belowHigh ?? false]),
      [['A', 'A', 93, 100, false], ['B', 'B', 85, 92, false], ['C', 'C', 77, 84, false], ['D', 'D', 70, 76, false], ['F', 'F', -Infinity, 70, true]],
    );
    assert.equal(scaleOf('A+ 95–100%, A 90-94, B 80 - 89\nF 0-79').length, 4);
    assert.equal(scaleOf('a: 91-100; f under 91').length, 2);
  });
  it('a range written highest first or with a tilde, as a key prints it, and one mark alone (DGS 2026-12-05)', () => {
    const scale = scaleOf('A 100~93; B 92-85; C 84～77; D 71; F below 71');
    assert.deepEqual(scale.map((b) => [b.written, b.low, b.high]), [['A', 93, 100], ['B', 85, 92], ['C', 77, 84], ['D', 71, 71], ['F', -Infinity, 71]]);
    assert.deepEqual(['93', '85', '71', '72', '70.5'].map((m) => gradeFromScale(scale, m)), ['A', 'B', 'D', undefined, 'F']);
    assert.equal(gradeScaleText(scale), 'A 93–100, B 85–92, C 77–84, D 71, F below 71');
    assert.ok('problem' in parseGradeScale('D 71; F 71-80'), 'one mark shared by two letters is still refused');
  });
  it('a letter the app has no grade for is read as the import reads it printed: A+ as A, D+ and D- as D', () => {
    assert.deepEqual(scaleOf('A+ 95-100; D+ 60-64; D- 55-59').map((b) => b.letter), ['A', 'D', 'D']);
    assert.deepEqual(scaleOf('A+ 95-100; D+ 60-64; D- 55-59').map((b) => b.written), ['A+', 'D+', 'D-']);
  });
  it('refuses what it cannot read, and two ranges that share a mark — never a guessed letter', () => {
    for (const [text, problem] of [
      ['', /no ranges/],
      ['A ninety to a hundred', /is not a letter and a range of marks/],
      ['E 50-59', /“E” in “E 50-59” is not a letter grade/],
      ['A 91-100; B 81-91', /the ranges for A and B overlap/],
      ['F below 70; D below 75', /the ranges for F and D overlap/],
    ] as const) {
      const read = parseGradeScale(text);
      assert.ok('problem' in read && problem.test(read.problem), `${text}: ${JSON.stringify(read)}`);
    }
    assert.ok('scale' in parseGradeScale('F below 70; D 70-76'), '“below 70” ends where 70 begins');
  });
});

describe('gradeFromScale — a printed mark to a letter', () => {
  const scale = scaleOf(TABLE);
  it('the range the mark falls in, both ends included; "below" leaves its own number out', () => {
    assert.deepEqual(['100', '93', '92', '85', '84.5', '76', '70', '69', '0'].map((m) => gradeFromScale(scale, m)), ['A', 'A', 'B', 'B', undefined, 'D', 'D', 'F', 'F']);
  });
  it('reads the number of a mark however it is printed; a result that is not a mark gets nothing', () => {
    assert.deepEqual(['95%', '087', '91 HD', '94,5'].map(markNumber), [95, 87, 91, 94.5]);
    assert.equal(gradeFromScale(scaleOf('A 16-20; B 12-15; F below 12'), '16/20'), 'A');
    for (const m of ['PAS', 'WDN', 'Very Good', 'IP', '']) assert.equal(gradeFromScale(scale, m), undefined, m);
    assert.equal(gradeFromScale(undefined, '95'), undefined, 'no table, no letter');
  });
  it('prints the table for the preview’s note', () => {
    assert.equal(gradeScaleText(scale), 'A 93–100, B 85–92, C 77–84, D 70–76, F below 70');
  });
});

describe('the Universities tab’s credit_factor and grade_scale columns', () => {
  const tab = (rows: string) => `university,credit_system,credit_factor,grade_scale,notes\n${rows}`;
  it('reads both, and a sheet without the columns as before', () => {
    const issues: SheetIssue[] = [];
    const [row] = parseUniversitiesTab(tab(`Example Lakeside University,,6,"${TABLE}",\n`), issues);
    assert.deepEqual(issues, []);
    assert.equal(row?.creditFactor, 6);
    assert.equal(row?.gradeScale?.length, 5);
    assert.equal(parseUniversitiesTab(tab('X UNIVERSITY,semester,×2.5,,\n'), [])[0]?.creditFactor, 2.5, '“×2.5” is 2.5, beside semester');
    const old = parseUniversitiesTab('university,credit_system,notes\nX UNIVERSITY,quarter,\n', []);
    assert.equal(old[0]?.creditFactor, undefined);
    assert.equal(old[0]?.gradeScale, undefined);
  });
  it('a bad factor, a factor beside quarter or trimester, or a table it cannot read: an error, and the cell is ignored', () => {
    const issues: SheetIssue[] = [];
    const rows = parseUniversitiesTab(tab(`X UNIVERSITY,,six,,\nY UNIVERSITY,,60,,\nZ UNIVERSITY,quarter,6,,\nW UNIVERSITY,,,"A 91-100; B 85-95",\n`), issues);
    assert.deepEqual(rows.map((r) => [r.creditFactor, r.creditSystem, r.gradeScale]), [[undefined, undefined, undefined], [undefined, undefined, undefined], [undefined, 'quarter', undefined], [undefined, undefined, undefined]]);
    assert.deepEqual(issues.map((i) => [i.severity, i.row, i.column]), [['error', 2, 'credit_factor'], ['error', 3, 'credit_factor'], ['error', 4, 'credit_factor'], ['error', 5, 'grade_scale']]);
    assert.match(issues[0]!.message, /credit_factor must be a number above 0 and at most 12 .* Got 'six'\. That cell is ignored/);
    assert.match(issues[2]!.message, /credit_system says quarter and credit_factor says 6 — fill in only one of them\. credit_factor is ignored; quarter hours convert at the Graduate School’s factor\./);
    assert.match(issues[3]!.message, /grade_scale cannot be read — the ranges for A and B overlap/);
  });
  it('is found by the university name as the import reads it — never for a Notre Dame row', () => {
    const rules = buildRules({ universities: [{ university: 'Example Lakeside University', credit_factor: '6', grade_scale: TABLE }, { university: 'UNIVERSITY OF NOTRE DAME', credit_factor: '2', grade_scale: TABLE }] });
    assert.equal(universityCreditFactor(rules.universities, 'EXAMPLE LAKESIDE UNIVERSITY'), 6);
    assert.equal(universityGradeScale(rules.universities, 'Example Lakeside University')?.length, 5);
    assert.equal(universityCreditFactor(rules.universities, 'University of Notre Dame'), undefined);
    assert.equal(universityGradeScale(rules.universities, 'University of Notre Dame'), undefined);
    assert.equal(universityCreditFactor(rules.universities, 'Another University'), undefined);
  });
});

const LAKESIDE = 'Example Lakeside University';
const rules = buildRules({ universities: [{ university: LAKESIDE, credit_factor: '6', grade_scale: TABLE }] });
const course = (courseId: string, extra: Partial<CourseEntry> = {}): CourseEntry => ({
  courseId,
  title: 'Sample Data Models',
  credits: 0.5,
  term: { season: 'fall', year: 2024 },
  grade: 'A',
  origin: 'transfer',
  institution: LAKESIDE,
  degreeLevel: 'masters',
  ...extra,
});
const student = (courses: CourseEntry[]): Student => ({ schemaVersion: 1, program: 'phd', entryTerm: { season: 'fall', year: 2026 }, bachelorsAwarded: { season: 'spring', year: 2022 }, priorMs: 'completed', gpa: 3.6, milestones: {}, attestations: {}, courses });
const lineOf = (s: Student, courseId: string) => audit(s, rules, '2027-06-01').courseLines.find((l) => l.courseId === courseId)!.text;

describe('the engine: credits × the factor, and what the line says of a table letter', () => {
  it('a graduate course’s 0.5 counts 3 Notre Dame credits, said on its line; no “as printed” note', () => {
    const t = lineOf(student([course('INFOSCI 9105A', { transcriptMark: '95' })]), 'INFOSCI 9105A');
    assert.equal(t, 'waiting for the DGS — would count toward regular courses (3 cr) if approved (§5.2)');
  });
  it('a letter the table gives is the DGS’s reading; another letter is the student’s, and the line says what the table reads', () => {
    const s = student([course('INFOSCI 9105A', { transcriptMark: '95' }), course('INFOSCI 9240B', { title: 'Imaginary Networks', grade: 'A-', transcriptMark: '87', term: { season: 'spring', year: 2025 } })]);
    const report = audit(s, buildRules({ universities: [{ university: LAKESIDE, credit_factor: '6', grade_scale: TABLE }], external: [{ university: LAKESIDE, course_id: 'INFOSCI 9105A', course_title: 'Sample Data Models', transferable_PhD: 'yes', transferable_MSCSE: 'yes', is_cse: 'yes' }, { university: LAKESIDE, course_id: 'INFOSCI 9240B', course_title: 'Imaginary Networks', transferable_PhD: 'yes', transferable_MSCSE: 'yes', is_cse: 'yes' }] }), '2027-06-01');
    const counted = report.courseLines.find((l) => l.courseId === 'INFOSCI 9105A')!.text;
    assert.match(counted, /counts toward regular courses \(3 cr\)/);
    assert.match(counted, /counted as 3 ND credits at × 6, the DGS’s conversion for this university \(transcript shows 0\.5; §5\.2\)/);
    assert.match(counted, /the transcript’s mark “95” reads as A by the DGS’s table for this university/);
    assert.doesNotMatch(counted, /your own reading/);
    const differs = report.courseLines.find((l) => l.courseId === 'INFOSCI 9240B')!.text;
    assert.match(differs, /A- is your own reading of the transcript’s mark “87” — the DGS’s table for this university reads it as B; the DGS checks it against the B that §5\.2 requires/);
    // The printed results file names no grade (DGS 2026-11-22).
    const printed = withoutGrades(`${counted} ${differs}`);
    assert.doesNotMatch(printed, /“\d|reads as [A-F]|reads it as [A-F]|\bA-? is\b/);
  });
  it('without a table the line is the student’s reading, as before', () => {
    const t = audit(student([course('INFOSCI 9105A', { transcriptMark: '95' })]), buildRules({ universities: [{ university: LAKESIDE, credit_factor: '6' }], external: [{ university: LAKESIDE, course_id: 'INFOSCI 9105A', course_title: 'Sample Data Models', transferable_PhD: 'yes', transferable_MSCSE: 'yes', is_cse: 'yes' }] }), '2027-06-01').courseLines.find((l) => l.courseId === 'INFOSCI 9105A')!.text;
    assert.match(t, /A is your own reading of the transcript’s mark “95” — the DGS checks it against the B that §5\.2 requires/);
  });
  it('every course line carries its Notre Dame credits beside the printed ones, an undergraduate course’s too (DGS 2026-12-05)', () => {
    const s = student([course('INFOSCI 2105A', { title: 'Operating Systems', degreeLevel: 'bachelors', transcriptMark: '95' }), course('INFOSCI 9105A', { transcriptMark: '95' })]);
    const lines = audit(s, rules, '2027-06-01').courseLines;
    assert.deepEqual(
      lines.map((l) => [l.courseId, l.ndCredits, l.ndCreditsHow]),
      [['INFOSCI 2105A', 3, '× 6, the DGS’s conversion for this university'], ['INFOSCI 9105A', 3, '× 6, the DGS’s conversion for this university']],
    );
    // A quarter school's, by the Graduate School's factor; none where nothing converts.
    const quarter = buildRules({ universities: [{ university: LAKESIDE, credit_system: 'quarter' }] });
    assert.deepEqual(audit(student([course('INFOSCI 9105A', { credits: 4 })]), quarter, '2027-06-01').courseLines.map((l) => [l.ndCredits, l.ndCreditsHow]), [[2.64, 'quarter hours × 0.66']]);
    const semester = buildRules({ universities: [{ university: LAKESIDE, credit_system: 'semester' }] });
    assert.deepEqual(audit(student([course('INFOSCI 9105A', { credits: 3 })]), semester, '2027-06-01').courseLines.map((l) => l.ndCredits), [undefined]);
    // The DGS's fixed value for one course.
    const fixed = buildRules({ universities: [{ university: LAKESIDE, credit_factor: '6' }], external: [{ university: LAKESIDE, course_id: 'INFOSCI 9105A', course_title: 'Sample Data Models', transferable_PhD: 'yes', transferable_MSCSE: 'yes', is_cse: 'yes', nd_credits: '2' }] });
    assert.deepEqual(audit(student([course('INFOSCI 9105A')]), fixed, '2027-06-01').courseLines.map((l) => [l.ndCredits, l.ndCreditsHow]), [[2, 'the DGS’s value for this course']]);
  });
  it('the review request shows an undergraduate course’s credits converted too, though they count nothing', () => {
    const s = student([course('INFOSCI 2105A', { title: 'Operating Systems', degreeLevel: 'bachelors', transcriptMark: '95' })]);
    const pending = coursesNeedingDgsReview(s, rules);
    const { external } = reviewRequestCourses(pending, () => undefined);
    assert.deepEqual(external.map((c) => [c.courseId, c.credits, c.ndCredits]), [['INFOSCI 2105A', 0.5, 3]]);
  });
});

describe('the import preview', () => {
  type Row = Parameters<typeof applyGradeScale>[0][number];
  const row = (rawGrade: string | undefined, grade: Row['grade'] = ''): Row =>
    ({ include: true, courseId: 'INFOSCI 2105A', title: 'Sample Data Models', credits: 0.5, grade, ...(rawGrade !== undefined ? { rawGrade } : {}), season: 'fall', year: 2030, level: 'undergraduate', levelSource: 'slot' }) as Row;
  it('fills in each letter the table gives, and leaves the rest for the student', () => {
    const rows = [row('95'), row('71'), row('PAS'), row(undefined, 'B'), row('105')];
    applyGradeScale(rows, scaleOf(TABLE));
    assert.deepEqual(rows.map((r) => [r.grade, r.gradeFromScale ?? false]), [['A', true], ['D', true], ['', false], ['B', false], ['', false]]);
    // The record keeps the mark as printed beside the letter.
    const entry = courseEntryOf(rows[0]!, { slot: 'bachelors' }, LAKESIDE);
    assert.equal(entry.grade, 'A');
    assert.equal(entry.transcriptMark, '95');
  });
  it('follows the university: another name’s table, or none, replaces the letters a table gave', () => {
    const rows = [row('95'), row('87', 'B+')];
    applyGradeScale(rows, scaleOf(TABLE));
    applyGradeScale(rows, scaleOf('A 80-100; F below 80'));
    assert.deepEqual(rows.map((r) => r.grade), ['A', 'B+'], 'the student’s own letter stays');
    applyGradeScale(rows, undefined);
    assert.deepEqual(rows.map((r) => r.grade), ['', 'B+']);
  });
  it('says what the factor and the table do (W-CL690, W-CL691)', () => {
    assert.equal(creditFactorNote(LAKESIDE, 6, 0.5), 'Each credit on this transcript is 6 Notre Dame credits — the DGS’s conversion for Example Lakeside University: a 0.5-credit course is 3 Notre Dame credits.');
    assert.match(creditFactorNote(LAKESIDE, 6, 0), /: a 1-credit course is 6 Notre Dame credits\.$/, 'never a 0-credit example');
    assert.equal(
      gradeScaleNote(LAKESIDE, scaleOf(TABLE)),
      'Each mark is read as a letter by the DGS’s table for Example Lakeside University (A 93–100, B 85–92, C 77–84, D 70–76, F below 70); the mark is shown beside its letter. A mark the table does not cover is left for you to choose.',
    );
  });
});
