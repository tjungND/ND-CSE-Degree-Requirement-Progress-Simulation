// The research seminars are named by the Parameters key phd_seminar_courses
// (red-team RT-006, 2026-12-10). A list the reader can parse — separated by
// commas, semicolons, slashes or line breaks, with or without the space
// before the number — names the same two courses; a cell it cannot read as
// course ids is a sheet error and the row reads Cannot evaluate, never a
// silently different rule (params.ts: "A missing or malformed value returns
// undefined AND records a SheetIssue"; DECISIONS 2026-10-11, P4-data-2). A
// course id on the record is compared case- and space-insensitively, as
// every other lookup is (DGS 2026-09-11, "let app ignore the case and space").
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';

const TODAY = '2026-09-01';
const student = (ids: [string, string] = ['CSE 63801', 'CSE 63802']): Student => ({
  schemaVersion: 1,
  program: 'phd',
  entryTerm: { season: 'fall', year: 2025 },
  bachelorsAwarded: { season: 'spring', year: 2024 },
  priorMs: 'none',
  background: { bachelors: 'elsewhere', graduate: 'none' },
  milestones: {},
  attestations: {},
  courses: [
    { courseId: 'CSE 60321', credits: 3, grade: 'A', term: { season: 'fall', year: 2025 }, origin: 'nd' },
    { courseId: ids[0], credits: 1, grade: 'S', term: { season: 'fall', year: 2025 }, origin: 'nd' },
    { courseId: 'CSE 60641', credits: 3, grade: 'A-', term: { season: 'spring', year: 2026 }, origin: 'nd' },
    { courseId: ids[1], credits: 1, grade: 'S', term: { season: 'spring', year: 2026 }, origin: 'nd' },
  ],
});
const seminar = (s: Student, list?: string) => {
  const rules = buildRules(list === undefined ? undefined : { parameters: { phd_seminar_courses: list } });
  const report = audit(s, rules, TODAY);
  const row = report.requirements.find((r) => r.id === 'phd.seminar')!;
  const lines = report.courseLines.filter((l) => /6380[12]$/.test(l.courseId.replace(/\s+/g, ''))).map((l) => l.text);
  return { rules, row, lines };
};

describe('phd_seminar_courses', () => {
  const canonical = seminar(student());

  it('the fixture’s own list: Met, each seminar done', () => {
    assert.equal(canonical.row.status, 'met');
    assert.match(canonical.row.detail, /CSE 63801: done \(Fall 2025\)\. CSE 63802: done \(Spring 2026\)/);
  });

  for (const list of ['CSE63801,CSE63802', 'CSE 63801; CSE 63802', 'CSE 63801 / CSE 63802', 'cse 63801\nCSE 63802', ' CSE 63801 ,  CSE  63802 ']) {
    it(`“${list.replace('\n', '⏎')}” names the same two courses`, () => {
      const r = seminar(student(), list);
      assert.equal(r.row.status, 'met', r.row.detail);
      assert.equal(r.row.detail, canonical.row.detail);
      assert.deepEqual(r.lines, canonical.lines);
      assert.equal(r.rules.issues.filter((i) => i.message.includes('phd_seminar_courses')).length, 0);
    });
  }

  for (const list of ['CSE 63801 and CSE 63802', 'CSE 63801, research seminar', 'CSE 6380X, CSE 63802']) {
    it(`“${list}” is a sheet error and the row cannot be evaluated`, () => {
      const r = seminar(student(), list);
      assert.equal(r.row.status, 'cannot_evaluate');
      assert.match(r.row.detail, /phd_seminar_courses/);
      const issue = r.rules.issues.find((i) => i.message.includes('phd_seminar_courses'));
      assert.ok(issue, 'a Parameters issue names the key');
      assert.equal(issue.severity, 'error');
    });
  }

  it('an unreadable list reads exactly as a missing one, the course lines included', () => {
    // One path for a mistyped cell and a deleted row (DECISIONS 2026-10-11,
    // P4-data-2): the allocator gets no seminar list, so each seminar line
    // reads as any total-only course does.
    const bad = seminar(student(), 'CSE 63801 and CSE 63802');
    const missing = audit(student(), buildRules({ parameters: { phd_seminar_courses: null } }), TODAY);
    const missingLines = missing.courseLines.filter((l) => /6380[12]$/.test(l.courseId)).map((l) => l.text);
    assert.deepEqual(bad.lines, missingLines);
    assert.equal(bad.row.status, missing.requirements.find((r) => r.id === 'phd.seminar')!.status);
  });

  it('a record’s ids typed “Cse63801” and “cse 63802” read as the canonical record does', () => {
    const r = seminar(student(['Cse63801', 'cse 63802']));
    assert.equal(r.row.status, 'met', r.row.detail);
    assert.equal(r.row.detail, canonical.row.detail);
    assert.deepEqual(r.lines, canonical.lines);
  });
});
