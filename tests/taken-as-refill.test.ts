// The preview's "Taken as" column after the bachelor's award box changes, and
// the note that says how the column was filled in (red-team RT-107, RT-126,
// RT-289, 2026-12-11). Invented rows only.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { prefillLevelsByTerm } from '../src/transcript/level-prefill.ts';
import { levelNote, previewRowOf, relevelByAward, relevelGuessedByAward } from '../src/ui/external-upload.ts';
import { buildRules } from './helpers.ts';

const rules = buildRules();
type Preview = Parameters<typeof relevelByAward>[0];
type Row = Preview['rows'][number];

/** A row as the preview opens with it: read, with the reading kept. */
function opened(courseId: string, title: string, season: 'fall' | 'spring', year: number): Row {
  const r = previewRowOf({ courseId, title, credits: 3, grade: 'A', season, year } as Parameters<typeof previewRowOf>[0], 'masters');
  const { read: _read, ...rest } = r;
  return { ...rest, read: { course: r.courseId, title: r.title, credits: r.credits, season: r.season, year: r.year, grade: r.grade, level: r.level, levelSource: r.levelSource } };
}

function mastersPreview(): Preview {
  return {
    slot: 'masters',
    university: 'Sample State University',
    rows: [opened('ABCD 501', 'Sample Seminar One', 'fall', 2031), opened('ABCD 502', 'Sample Seminar Two', 'fall', 2031), opened('ABCD 503', 'Sample Seminar Three', 'spring', 2032)],
  } as Preview;
}

describe('emptying the bachelor’s award box undoes its re-fill (RT-107)', () => {
  for (const program of ['phd', 'mscse'] as const) {
    it(`gives every row back the level it opened with, ticked (${program})`, () => {
      const p = mastersPreview();
      p.bachelorsAwarded = { season: 'fall', year: 2033 }; // a slip: after every row
      relevelByAward(p, rules, program);
      assert.deepEqual(p.rows.map((r) => [r.level, r.levelSource, r.include]), [
        ['undergraduate', 'award', false],
        ['undergraduate', 'award', false],
        ['undergraduate', 'award', false],
      ]);
      p.bachelorsAwarded = undefined; // the box emptied
      relevelByAward(p, rules, program);
      assert.deepEqual(p.rows.map((r) => [r.level, r.levelSource, r.include, r.irrelevant]), [
        ['graduate', 'slot', true, undefined],
        ['graduate', 'slot', true, undefined],
        ['graduate', 'slot', true, undefined],
      ]);
      assert.equal(p.mixedLevels, undefined);
      assert.equal(levelNote(p), 'Every row as “Grad student” because this is the Previous Master’s Transcript row.');
    });
  }

  it('gives a row added by hand the slot’s level, and leaves a level the student chose after the award', () => {
    const p = mastersPreview();
    p.rows.push({ include: true, courseId: 'ABCD 504', title: '', credits: 3, grade: 'A', season: 'fall', year: 2031, level: 'graduate', levelSource: 'slot', manual: true } as Row);
    p.bachelorsAwarded = { season: 'spring', year: 2032 };
    relevelByAward(p, rules, 'phd');
    p.rows[1]!.level = 'graduate';
    p.rows[1]!.levelSource = 'student';
    p.bachelorsAwarded = undefined;
    relevelByAward(p, rules, 'phd');
    assert.deepEqual(p.rows.map((r) => [r.level, r.levelSource]), [
      ['graduate', 'slot'],
      ['graduate', 'student'],
      ['graduate', 'slot'],
      ['graduate', 'slot'],
    ]);
  });

  it('a term set again still re-fills every dated row', () => {
    const p = mastersPreview();
    p.bachelorsAwarded = { season: 'fall', year: 2031 };
    relevelByAward(p, rules, 'phd');
    assert.deepEqual(p.rows.map((r) => [r.level, r.levelSource]), [
      ['undergraduate', 'award'],
      ['undergraduate', 'award'],
      ['graduate', 'award'],
    ]);
    assert.equal(p.mixedLevels, true);
  });
});

describe('the note counts a level the student chose as theirs (RT-126)', () => {
  it('names the hand-set row apart from the slot’s', () => {
    const p = mastersPreview();
    p.rows[2]!.level = 'undergraduate';
    p.rows[2]!.levelSource = 'student';
    const note = levelNote(p);
    assert.match(note, /2 rows as “Grad student” because this is the Previous Master’s Transcript row/);
    assert.match(note, /1 row set by you/);
    assert.doesNotMatch(note, /Every row/);
  });

  it('every row set by hand: no slot sentence, and never a bare “.”', () => {
    const p = mastersPreview();
    for (const r of p.rows) {
      r.level = 'undergraduate';
      r.levelSource = 'student';
    }
    assert.equal(levelNote(p), 'Every row set by you.');
    assert.equal(levelNote({ ...p, rows: [] }), '');
  });
});

describe('a term set under Your standing re-fills the rows the two-year rule guessed (RT-289)', () => {
  /** A combined record with no level labels in the Master's row, opened as
   * the import opens it: the two-year rule's guess, then the reading taken. */
  function guessed(): Preview {
    const rows = (
      [
        ['ABCD 301', 'fall', 2030],
        ['ABCD 302', 'spring', 2031],
        ['ABCD 601', 'fall', 2031],
        ['ABCD 602', 'spring', 2032],
        ['ABCD 603', 'fall', 2032],
        ['ABCD 604', 'spring', 2033],
        ['ABCD 605', 'fall', 2033],
        ['ABCD 606', 'spring', 2034],
      ] as const
    ).map(([courseId, season, year], i) => previewRowOf({ courseId, title: `Sample Seminar ${i + 1}`, credits: 3, grade: 'A', season, year } as Parameters<typeof previewRowOf>[0], 'masters'));
    const termPrefill = prefillLevelsByTerm(rows, 'masters', true);
    assert.ok(termPrefill, 'the two-year rule must fire on this record');
    for (const r of rows) {
      r.include = r.level === 'graduate';
      r.irrelevant = r.level === 'graduate' ? undefined : true;
      r.read = { course: r.courseId, title: r.title, credits: r.credits, season: r.season, year: r.year, grade: r.grade, level: r.level, levelSource: r.levelSource };
    }
    return { slot: 'masters', university: 'Sample Harbor University', rows, mixedLevels: true, termPrefill, bachelorsAwarded: { season: 'spring', year: 2031 }, bachelorsSource: 'student' } as Preview;
  }
  const shape = (p: Preview) => p.rows.map((r) => [r.courseId, r.level, r.levelSource, r.include, r.irrelevant]);

  for (const program of ['phd', 'mscse'] as const) {
    it(`levels every guessed row by the student’s term, as typing it into the box does (${program})`, () => {
      const p = guessed();
      relevelGuessedByAward(p, rules, program);
      assert.deepEqual(p.rows.map((r) => [r.courseId, r.level, r.levelSource, r.include]), [
        ['ABCD 301', 'undergraduate', 'award', false],
        ['ABCD 302', 'undergraduate', 'award', false],
        ['ABCD 601', 'graduate', 'award', true],
        ['ABCD 602', 'graduate', 'award', true],
        ['ABCD 603', 'graduate', 'award', true],
        ['ABCD 604', 'graduate', 'award', true],
        ['ABCD 605', 'graduate', 'award', true],
        ['ABCD 606', 'graduate', 'award', true],
      ]);
      const typed = guessed();
      relevelByAward(typed, rules, program);
      assert.deepEqual(shape(p), shape(typed));
      assert.equal(p.mixedLevels, true);
      // The note names the student's term, not the two-year rule.
      assert.equal(levelNote(p), 'Every row by the bachelor’s award term you set (Spring 2031) — dated in or before it → “UG student”, later → “Grad student”.');
    });
  }

  it('emptying the box gives each row the two-year rule’s guess back', () => {
    const p = guessed();
    const opened = shape(guessed());
    relevelGuessedByAward(p, rules, 'phd');
    p.bachelorsAwarded = undefined;
    relevelByAward(p, rules, 'phd');
    assert.deepEqual(shape(p), opened);
    assert.match(levelNote(p), /^Every row by the two-year rule/);
  });

  it('a term read from the transcript, not set by the student, leaves the guess', () => {
    const p = guessed();
    p.bachelorsSource = 'transcript';
    const opened = shape(p);
    relevelGuessedByAward(p, rules, 'phd');
    assert.deepEqual(shape(p), opened);
  });

  it('leaves rows the transcript labelled, and a standalone master’s record, as they opened', () => {
    const labelled = guessed();
    labelled.rows[2]!.levelSource = 'transcript';
    labelled.rows[2]!.level = 'undergraduate';
    relevelGuessedByAward(labelled, rules, 'phd');
    assert.deepEqual([labelled.rows[2]!.level, labelled.rows[2]!.levelSource], ['undergraduate', 'transcript']);
    assert.deepEqual([labelled.rows[3]!.level, labelled.rows[3]!.levelSource], ['graduate', 'award']);
    // No two-year rule (a master's record alone): nothing was guessed.
    const standalone = mastersPreview();
    standalone.bachelorsAwarded = { season: 'fall', year: 2031 };
    standalone.bachelorsSource = 'student';
    const before = shape(standalone);
    relevelGuessedByAward(standalone, rules, 'phd');
    assert.deepEqual(shape(standalone), before);
  });
});
