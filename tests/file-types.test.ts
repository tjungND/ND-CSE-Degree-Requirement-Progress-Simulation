// A saved file's wrong-typed values are refused or dropped in plain sentences
// (red-team RT-181, 2026-12-10). The loader checked a course's number,
// credits, term, grade and origin, not its title or university; the prior
// graduate study, the residency override and the M.S. option came through
// unchecked; the GPA source's figures were kept whatever they were; advisor
// names passed through. The file was then refused by the first render's
// crash, and the toast was the exception's own words — "r.trim is not a
// function" — or it loaded and a button threw later. Invented record.
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { SIMULATION_FILE_PREVIEW_NOTE, routeLoadedFile, simulationFilePayload } from '../src/ui/simulation.ts';
import { FileRefusal, LS_KEY, SET_ASIDE_KEY, type Refusal, loadLocal, parseSavedFile, validateStudent } from '../src/ui/state.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const base = () => ({
  schemaVersion: 1,
  program: 'phd',
  entryTerm: { season: 'fall', year: 2025 },
  bachelorsAwarded: { season: 'spring', year: 2025 },
  priorMs: 'none',
  background: { bachelors: 'elsewhere', graduate: 'none' },
  gpa: 3.7,
  milestones: { advisorIdentified: '2025-10-02', advisorName: 'Prof. Quill', advisorTtt: 'yes' },
  attestations: {},
  courses: [
    { courseId: 'CSE 60111', title: 'Complexity and Algorithms', credits: 3, term: { season: 'fall', year: 2025 }, grade: 'A-', origin: 'nd' },
    { courseId: 'CSE 63801', credits: 1, term: { season: 'fall', year: 2025 }, grade: 'S', origin: 'nd' },
  ],
});
const refusedWith = (file: unknown, message: string) =>
  assert.throws(() => validateStudent(file), (err: unknown) => err instanceof FileRefusal && err.message === message, message);
const rules = buildRules();
const TODAY = '2027-02-15';

describe('a course’s title and university are text or nothing (RT-181)', () => {
  it('a number for a title refuses the file in the loader’s sentence', () => {
    const f = base();
    (f.courses[0] as Record<string, unknown>)['title'] = 60111;
    refusedWith(f, 'Course 1 in the file (CSE 60111) has no valid title.');
  });
  it('a number for a university refuses the file the same way', () => {
    const f = base();
    (f.courses[1] as Record<string, unknown>)['institution'] = 42;
    refusedWith(f, 'Course 2 in the file (CSE 63801) has no valid university name.');
  });
  it('a null title or university is nothing there, and the file loads', () => {
    const f = base();
    (f.courses[0] as Record<string, unknown>)['title'] = null;
    (f.courses[1] as Record<string, unknown>)['institution'] = null;
    const s = validateStudent(f);
    assert.equal('title' in s.courses[0]!, false);
    assert.equal('institution' in s.courses[1]!, false);
  });
});

describe('the record’s own answers are checked (RT-181)', () => {
  it('a prior graduate study the app does not know is refused, never guessed', () => {
    refusedWith({ ...base(), priorMs: 'partly' }, "This file has no valid prior graduate study ('none', 'unfinished' or 'completed').");
  });
  it('a file without it never answered: "none" stands', () => {
    const f = base() as Record<string, unknown>;
    delete f['priorMs'];
    assert.equal(validateStudent(f).priorMs, 'none');
  });
  it('the residency override keeps well-formed semesters only', () => {
    assert.equal(validateStudent({ ...base(), fullTimeTermOverrides: 'Fall 2026' }).fullTimeTermOverrides, undefined);
    assert.equal(validateStudent({ ...base(), fullTimeTermOverrides: [2026, 2027] }).fullTimeTermOverrides, undefined);
    assert.deepEqual(validateStudent({ ...base(), fullTimeTermOverrides: [{ season: 'fall', year: 2026 }, 'x'] }).fullTimeTermOverrides, [{ season: 'fall', year: 2026 }]);
  });
  it('a project or thesis option the app does not know is dropped and said', () => {
    const refusals: Refusal[] = [];
    const s = validateStudent({ ...base(), program: 'mscse', msOption: 'both' }, refusals);
    assert.equal(s.msOption, undefined);
    assert.deepEqual(refusals.map((r) => r.message), ['Project or thesis option: “both” in the file is not one this page knows, so it was not loaded — choose it again under Milestones.']);
    assert.equal(validateStudent({ ...base(), program: 'mscse', msOption: 'thesis' }).msOption, 'thesis');
  });
  it('the inferred flag is true or nothing', () => {
    // No earlier-degrees answer: an answered one settles the flag itself.
    const unanswered = { ...base(), background: undefined, priorMs: 'unfinished' };
    assert.equal(validateStudent({ ...unanswered, priorMsInferred: 'yes' }).priorMsInferred, undefined);
    assert.equal(validateStudent({ ...unanswered, priorMsInferred: true }).priorMsInferred, true);
  });
  it('a GPA source whose figures are not numbers on the scale is dropped; the GPA stays', () => {
    for (const gpaSource of [{ basis: 'program-only', transcriptGpa: 'three' }, { basis: 'transcript-graduate', programGpa: 41 }]) {
      const s = validateStudent({ ...base(), gpaSource });
      assert.equal(s.gpaSource, undefined, JSON.stringify(gpaSource));
      assert.equal(s.gpa, 3.7);
      assert.doesNotThrow(() => audit(s, rules, TODAY));
    }
    assert.deepEqual(validateStudent({ ...base(), gpaSource: { basis: 'transcript-graduate', transcriptGpa: 3.7, programGpa: 3.8 } }).gpaSource, { basis: 'transcript-graduate', transcriptGpa: 3.7, programGpa: 3.8 });
  });
  it('an advisor name that is not text is dropped and said', () => {
    const refusals: Refusal[] = [];
    const s = validateStudent({ ...base(), milestones: { advisorIdentified: '2025-10-02', advisorName: 4242, advisorName2: { first: 'A' }, advisorTtt: 'yes' } }, refusals);
    assert.equal(s.milestones.advisorName, undefined);
    assert.equal(s.milestones.advisorName2, undefined);
    assert.deepEqual(refusals.map((r) => r.message), [
      'Advisor name: “4242” in the file is not a name, so it was not loaded — enter it again under Milestones.',
      'Second advisor (co-advisor): “[object Object]” in the file is not a name, so it was not loaded — enter it again under Milestones.',
    ]);
    assert.doesNotThrow(() => audit(s, rules, TODAY));
  });
});

describe('only the loader’s own sentences reach the student (RT-181)', () => {
  it('a file that is not JSON gets a plain sentence', () => {
    assert.throws(() => parseSavedFile('CSE 60111 Complexity and Algorithms A-'), (err: unknown) => err instanceof FileRefusal && err.message === 'This file is not a saved audit (not JSON).');
    assert.deepEqual(parseSavedFile('{"a":1}'), { a: 1 });
  });
  it('every refusal of the loader is its own error class', () => {
    assert.throws(() => validateStudent({ ...base(), program: 'bsc' }), FileRefusal);
    assert.throws(() => validateStudent(7), FileRefusal);
    assert.throws(() => validateStudent({ ...base(), schemaVersion: 2 }), FileRefusal);
  });
  it('the simulation file’s refusal while a transcript preview is open keeps its text', () => {
    const onPage = phdStudent({});
    const file = simulationFilePayload(phdStudent({}), { season: 'spring', year: 2028 }, 'x');
    assert.throws(() => routeLoadedFile(file, { student: onPage, simulation: undefined, realStudent: undefined, previewOpen: true }, '2026-12-10'), (err: unknown) => err instanceof FileRefusal && err.message === SIMULATION_FILE_PREVIEW_NOTE);
  });
});

describe('a stored record the new checks refuse is set aside, not lost (RT-181 with RT-179)', () => {
  const g = globalThis as { localStorage?: unknown };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  afterEach(() => {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete g.localStorage;
  });
  it('a stored record with a numeric title opens the page without it, kept aside', () => {
    const held = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { setItem: (k: string, v: string) => void held.set(k, v), getItem: (k: string) => held.get(k) ?? null, removeItem: (k: string) => void held.delete(k) },
    });
    const f = base();
    (f.courses[0] as Record<string, unknown>)['title'] = 60111;
    held.set(LS_KEY, JSON.stringify(f));
    assert.equal(loadLocal(), undefined);
    assert.equal(held.get(SET_ASIDE_KEY), JSON.stringify(f));
  });
});
