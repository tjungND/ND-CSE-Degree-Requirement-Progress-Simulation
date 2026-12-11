// ExternalCourses' `is_cse override` checkbox (DGS 2026-12-07: "Convert
// 'is_cse' column ... to a check box where a check means this course is a CSE
// course", then "rename 'is_cse' to 'is_cse override'"; asked what an
// unchecked box means: "The code list decides"). Invented universities and
// courses throughout.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { isCseCourse } from '../src/data/external.ts';
import { parseExternalTab } from '../src/data/parse.ts';
import type { SheetIssue } from '../src/data/types.ts';

const CODES = ['CS', 'CSE'];
const UNI = 'Example Lakeside University';
const read = (header: string[], rows: string[][]) => {
  const issues: SheetIssue[] = [];
  // The tab's other columns, appended blank so it is whole: a missing column is an error since
  // red-team RT-075, and these tests are about the checkbox. A short row reads them as blank.
  const whole = [...header, ...['satisfies_core_area', 'transferable_MSCSE', 'nd_credits'].filter((n) => !header.some((h) => h.toLowerCase() === n.toLowerCase()))];
  const csv = [whole.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
  const rules = parseExternalTab(csv, [{ code: 'os', name: 'Operating Systems' }], issues);
  return { rules, issues };
};
const HEAD = ['university', 'course_id', 'course_title', 'transferable_PhD', 'is_cse override', 'notes'];
const row = (id: string, box: string, title = 'Lantern Studies') => [UNI, id, title, 'yes', box, ''];

describe('the is_cse override checkbox (DGS 2026-12-07)', () => {
  it('a tick makes the course a CSE course, whatever its code', () => {
    const { rules, issues } = read(HEAD, [row('LAN 50100', 'TRUE'), row('N/A', 'TRUE', 'Harbour Signals')]);
    assert.deepEqual(issues, []);
    assert.equal(rules[0]!.isCse, true);
    assert.equal(isCseCourse('LAN 50100', rules[0], CODES), true, 'an unlisted code, ticked');
    assert.equal(isCseCourse('N/A', rules[1], CODES), true, 'no course number, ticked');
  });

  it('unticked (FALSE) or blank is no override: the code list decides, and a course with no number waits for the DGS', () => {
    const { rules, issues } = read(HEAD, [row('CS 50100', 'FALSE'), row('LAN 50100', 'FALSE'), row('N/A', 'FALSE', 'Harbour Signals'), row('LAN 50200', '')]);
    assert.deepEqual(issues, []);
    assert.equal(rules.every((r) => r.isCse === undefined), true);
    assert.equal(isCseCourse('CS 50100', rules[0], CODES), true, 'a listed code: CSE');
    assert.equal(isCseCourse('LAN 50100', rules[1], CODES), false, 'an unlisted code: not CSE');
    assert.equal(isCseCourse('N/A', rules[2], CODES), undefined, 'no number: the DGS decides');
    assert.equal(isCseCourse('LAN 50200', rules[3], CODES), false);
  });

  it('anything else in the box is refused in plain English and ignored', () => {
    const { rules, issues } = read(HEAD, [row('LAN 50100', '1')]);
    assert.equal(rules[0]!.isCse, undefined);
    assert.equal(issues.length, 1);
    assert.equal(issues[0]!.column, 'is_cse override');
    assert.equal(issues[0]!.message, `ExternalCourses row 2 (${UNI} LAN 50100): is_cse override is a checkbox — ticked means a CSE course, unticked leaves it to the cse_subject_codes list — but the cell holds '1'. That cell is ignored; tick the box if this is a CSE course.`);
  });

  // Red-team RT-273: the words yes / no belong to the column's old header, is_cse; in the
  // checkbox a `no` ruled a listed code (CS) outside CSE with no word (DGS 2026-12-07: "no box
  // can rule a listed code outside CSE").
  it('a yes or no typed into the box is refused like any other word and read as unticked', () => {
    const { rules, issues } = read(HEAD, [row('CS 50100', 'no'), row('LAN 50100', 'yes')]);
    assert.deepEqual(rules.map((r) => r.isCse), [undefined, undefined]);
    assert.deepEqual(issues.map((i) => i.column), ['is_cse override', 'is_cse override']);
    assert.match(issues[0]!.message, /is_cse override is a checkbox .* but the cell holds 'no'\. That cell is ignored/);
    assert.equal(isCseCourse('CS 50100', rules[0], CODES), true, 'the list decides: CS is a CSE code');
    assert.equal(isCseCourse('LAN 50100', rules[1], CODES), false, 'an unlisted code stays outside CSE');
  });
  it('a refused word in the box does not fall back to the older is_cse cell', () => {
    const both = ['university', 'course_id', 'course_title', 'transferable_PhD', 'is_cse override', 'is_cse', 'notes'];
    const { rules, issues } = read(both, [[UNI, 'CS 50100', 'Lantern Studies', 'yes', 'no', 'no', '']]);
    assert.equal(rules[0]!.isCse, undefined);
    assert.equal(issues.length, 1);
  });

  it('an empty row with only an unticked box is an empty row — the published sheet writes one for every row the boxes reach', () => {
    const { rules, issues } = read(HEAD, [row('LAN 50100', 'TRUE'), ['', '', '', '', 'FALSE', ''], ['', '', '', '', 'FALSE', '']]);
    assert.equal(rules.length, 1);
    assert.deepEqual(issues, []);
  });

  it('a ticked box on an otherwise empty row is still a row missing its university', () => {
    const { issues } = read(HEAD, [['', '', '', '', 'TRUE', '']]);
    assert.equal(issues.length, 1);
    assert.match(issues[0]!.message, /missing its university/);
  });

  it('the header is read whatever its case', () => {
    const { rules } = read(['university', 'course_id', 'course_title', 'transferable_PhD', 'IS_CSE Override', 'notes'], [row('LAN 50100', 'TRUE')]);
    assert.equal(rules[0]!.isCse, true);
  });

  it('the column’s earlier form, is_cse with yes / no, is still read', () => {
    const legacy = ['university', 'course_id', 'course_title', 'transferable_PhD', 'is_cse', 'notes'];
    const { rules, issues } = read(legacy, [row('LAN 50100', 'yes'), row('CS 50100', 'no'), row('LAN 50200', ''), row('LAN 50300', 'maybe')]);
    assert.deepEqual(rules.map((r) => r.isCse), [true, false, undefined, undefined]);
    assert.equal(issues.length, 1);
    assert.equal(issues[0]!.message, `ExternalCourses row 5 (${UNI} LAN 50300): is_cse must be 'yes', 'no' or blank (the subject code decides) — got 'maybe'. That cell is ignored.`);
  });

  it('with both columns, a filled override box is read; an empty one leaves the older cell', () => {
    const both = ['university', 'course_id', 'course_title', 'transferable_PhD', 'is_cse override', 'is_cse', 'notes'];
    const { rules } = read(both, [[UNI, 'LAN 50100', 'Lantern Studies', 'yes', 'TRUE', 'no', ''], [UNI, 'LAN 50200', 'Lantern Studies', 'yes', '', 'yes', '']]);
    assert.deepEqual(rules.map((r) => r.isCse), [true, true]);
  });
});

describe('the line of a course the sheet cannot place inside or outside CSE names the box (DGS 2026-12-07)', async () => {
  const { coursesNeedingDgsReview } = await import('../src/engine/review.ts');
  const { buildRules } = await import('./helpers.ts');
  const { phdStudent, transferCourse } = await import('./helpers/student.ts');
  const fall = (year: number) => ({ season: 'fall' as const, year });
  const course = (title: string) => transferCourse('N/A', title, { credits: 3, term: fall(2024), degreeLevel: 'masters', institution: UNI });
  const student = phdStudent({
    entryTerm: fall(2026),
    priorMs: 'completed',
    bachelorsAwarded: { season: 'spring', year: 2024 },
    background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, finished: true },
    courses: [course('Harbour Signals'), course('Lantern Networks'), course('Tidal Systems')],
  });
  const rules = buildRules({
    external: [
      { university: UNI, course_id: 'N/A', course_title: 'Harbour Signals', transferable_PhD: 'yes', transferable_MSCSE: 'yes', 'is_cse override': 'FALSE', credit_system: 'semester' },
      { university: UNI, course_id: 'N/A', course_title: 'Lantern Networks', transferable_PhD: 'yes', transferable_MSCSE: 'yes', 'is_cse override': 'TRUE', credit_system: 'semester' },
    ],
  });
  const reasons = new Map(coursesNeedingDgsReview(student, rules, '2027-01-15').map((p) => [p.course.entry.title, p.reason]));

  it('a listed course with no number and no tick: its box is not ticked, and the list cannot tell', () => {
    assert.match(reasons.get('Harbour Signals') ?? '', /the course rules do not say whether this is a CSE course \(its is_cse override box is not ticked, and with no course number, the cse_subject_codes list cannot tell\) — §4\.2’s nine-credit non-CSE allowance depends on it; the DGS decides/);
  });
  it('a ticked one is a CSE course and is not asked about', () => {
    assert.doesNotMatch(reasons.get('Lantern Networks') ?? '', /whether this is a CSE course/);
  });
  it('a course with no row yet says so', () => {
    assert.match(reasons.get('Tidal Systems') ?? '', /\(it has no ExternalCourses row yet, and with no course number, the cse_subject_codes list cannot tell\)/);
  });
});

// Red-team RT-246: the documents the DGS rebuilds the parameter from give one list, 601 (Johns
// Hopkins' Computer Science, added to the live sheet 2026-10-30) included. Not compared with the
// snapshot: the sync runs these tests on the copy it has just written (RT-224).
describe('the cse_subject_codes value in the documents', () => {
  it('is the same in data/README.md, MAINTENANCE.md and the sample CSV, and lists 601', () => {
    const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    const fromReadme = /^\| `cse_subject_codes` \| `([^`]+)`/m.exec(read('data/README.md'))?.[1];
    const fromMaintenance = /subject codes that mean CSE \(`([^`]+)`/.exec(read('MAINTENANCE.md'))?.[1];
    const fromSample = /^cse_subject_codes,([^,]+),/m.exec(read('data/parameters.sample.csv'))?.[1];
    assert.ok(fromReadme && fromMaintenance && fromSample, JSON.stringify({ fromReadme, fromMaintenance, fromSample }));
    assert.equal(fromMaintenance, fromReadme);
    assert.equal(fromSample, fromReadme);
    assert.ok(fromReadme.split(';').map((c) => c.trim()).includes('601'));
  });
});

