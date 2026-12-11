// The preview's "Taken as" column after the bachelor's award box changes, and
// the note that says how the column was filled in (red-team RT-107, RT-126,
// 2026-12-11). Invented rows only.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { levelNote, previewRowOf, relevelByAward } from '../src/ui/external-upload.ts';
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
