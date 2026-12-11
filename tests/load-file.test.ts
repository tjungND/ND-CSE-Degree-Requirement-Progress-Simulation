// "Save to a file" and "Load a file" (blue-team review 2026-10-17, batch F):
// the saved file's name carries the day of the check (U24); the load toast
// says when the file was saved, at Notre Dame, and how many courses it holds
// (U24) and what it replaced (U23); only a record that held entries — a
// course or a milestone answer — gets the Undo (U23).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CourseEntry } from '../src/engine/types.ts';
import { emptyStudent, isIsoDate, loadedRecordToast, recordHoldsEntries, selfCheckFileName, validateStudent } from '../src/ui/state.ts';

/** A record with `n` Notre Dame courses. */
function withCourses(n: number) {
  const s = emptyStudent(2026);
  for (let i = 0; i < n; i++) {
    const c: CourseEntry = { courseId: `CSE 6064${i}`, credits: 3, term: { season: 'fall', year: 2026 }, grade: 'A', origin: 'nd' };
    s.courses.push(c);
  }
  return s;
}

describe('the saved file’s name carries the day the check was made (U24)', () => {
  it('program and date, so copies saved on different days are told apart', () => {
    assert.equal(selfCheckFileName('phd', '2026-10-21'), 'cse-degree-audit-phd-2026-10-21.json');
    assert.equal(selfCheckFileName('mscse', '2027-01-05'), 'cse-degree-audit-mscse-2027-01-05.json');
  });
});

describe('what "Load a file" replaces — and so what gets an Undo (U23)', () => {
  it('an empty record holds nothing; a course or a milestone answer counts', () => {
    const s = emptyStudent(2026);
    assert.equal(recordHoldsEntries(s), false, 'a fresh record');
    s.milestones.advisorName = '';
    assert.equal(recordHoldsEntries(s), false, 'a milestone box cleared again');
    s.milestones.advisorName = 'Prof. Example';
    assert.equal(recordHoldsEntries(s), true, 'a milestone answer');
    assert.equal(recordHoldsEntries(withCourses(1)), true, 'a course');
    const dated = emptyStudent(2026);
    dated.milestones.candidacyPassed = '2026-04-01';
    assert.equal(recordHoldsEntries(dated), true, 'a milestone date');
  });
});

describe('the load toast (U24, U23)', () => {
  it('an advisor name of only spaces is no name; a name is kept trimmed (red-team RT-151)', () => {
    const load = (milestones: Record<string, unknown>) => validateStudent({ schemaVersion: 1, program: 'mscse', entryTerm: { season: 'fall', year: 2025 }, courses: [], attestations: {}, milestones }, []);
    const blank = load({ advisorName: '   ', advisorName2: ' ' });
    assert.equal(blank.milestones.advisorName, undefined);
    assert.equal(blank.milestones.advisorName2, undefined);
    assert.equal(recordHoldsEntries(blank), false, 'a blank name is not an entry');
    const named = load({ advisorName: '  Prof. Invented Person ', advisorName2: 'Prof. Second Invented\t' });
    assert.equal(named.milestones.advisorName, 'Prof. Invented Person');
    assert.equal(named.milestones.advisorName2, 'Prof. Second Invented');
  });
  it('says when the file was saved — the day at Notre Dame — and how many courses it holds', () => {
    assert.equal(loadedRecordToast({ savedAt: '2026-10-03T15:00:00.000Z', student: {} }, withCourses(3), undefined), 'File loaded — saved October 3, 2026 (3 courses).');
    // 03:30 UTC on 4 October is still the evening of 3 October at Notre Dame (EDT, UTC−4).
    assert.equal(loadedRecordToast({ savedAt: '2026-10-04T03:30:00.000Z' }, withCourses(1), undefined), 'File loaded — saved October 3, 2026 (1 course).');
    assert.equal(loadedRecordToast({ savedAt: '2026-10-03T15:00:00.000Z' }, withCourses(0), undefined), 'File loaded — saved October 3, 2026 (0 courses).');
  });
  it('is the bare "File loaded." when the file carries no readable savedAt and nothing was replaced', () => {
    assert.equal(loadedRecordToast({ student: {} }, withCourses(2), undefined), 'File loaded.');
    assert.equal(loadedRecordToast({ savedAt: 'yesterday' }, withCourses(2), undefined), 'File loaded.');
    assert.equal(loadedRecordToast({ savedAt: 20261003 }, withCourses(2), undefined), 'File loaded.');
    assert.equal(loadedRecordToast(null, withCourses(2), undefined), 'File loaded.');
  });
  it('names what the file replaced — the courses that were on this device, or the record when it held answers only', () => {
    assert.equal(
      loadedRecordToast({ savedAt: '2026-10-03T15:00:00.000Z' }, withCourses(3), withCourses(8)),
      'File loaded — saved October 3, 2026 (3 courses). It replaced the 8 courses that were on this device.',
    );
    assert.equal(loadedRecordToast({}, withCourses(3), withCourses(8)), 'File loaded — it replaced the 8 courses that were on this device.');
    assert.equal(loadedRecordToast({}, withCourses(3), withCourses(1)), 'File loaded — it replaced the 1 course that was on this device.');
    const answered = emptyStudent(2026);
    answered.milestones.advisorName = 'Prof. Example';
    assert.equal(loadedRecordToast({}, withCourses(3), answered), 'File loaded — it replaced the record that was on this device.');
  });
});

// A date box stores only what a saved file can be loaded with (red-team
// RT-301, 2026-12-10): a year of five or six digits, which a browser's date
// box takes when it has no latest date, is refused at entry as on load.
describe('the date a date box may store', () => {
  it('takes a four-digit year and refuses a longer one', () => {
    assert.equal(isIsoDate('2027-04-10'), true);
    assert.equal(isIsoDate('20270-04-10'), false);
    assert.equal(isIsoDate('202704-10-05'), false);
    assert.equal(isIsoDate('2027-02-30'), false);
  });
});
