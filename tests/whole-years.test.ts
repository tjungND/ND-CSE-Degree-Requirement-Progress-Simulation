// A term year must be a whole number (red-team RT-179, RT-304, 2026-12-10).
// The loaders tested a year only with typeof === "number": 2025.5 printed
// "Fall NaN" deadlines, and 1e999 (JSON's Infinity) was stored as null, so
// the next visit could not read the record and the page dropped it without a
// word. A simulation file with year 2029.5 named three different semesters.
// Now a file with such a year is refused with the loader's own sentence, a
// simulation file with no usable semester is refused (read as an ordinary
// record it would replace the real one, DECISIONS 2026-10-09), and a stored
// record the page cannot read is set aside, not lost. Invented records.
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import type { Student } from '../src/engine/types.ts';
import { loadSimulation, routeLoadedFile, SIMULATION_FILE_NO_TERM } from '../src/ui/simulation.ts';
import { LS_KEY, SET_ASIDE_KEY, clearSetAside, loadLocal, setAsideRecord, validateStudent } from '../src/ui/state.ts';
import { phdStudent } from './helpers/student.ts';

const record = (entryYear: unknown, courseYear: unknown = 2025) =>
  JSON.parse(JSON.stringify({ ...phdStudent({ entryTerm: { season: 'fall', year: 2025 } }), courses: [{ courseId: 'CSE 60111', credits: 3, term: { season: 'fall', year: 2025 }, grade: 'A', origin: 'nd' }] })
    .replace('"entryTerm":{"season":"fall","year":2025}', `"entryTerm":{"season":"fall","year":${String(entryYear)}}`)
    .replace('"term":{"season":"fall","year":2025}', `"term":{"season":"fall","year":${String(courseYear)}}`));

describe('a term year is a whole number (RT-179)', () => {
  it('an entry year of 1e999 or 2025.5 is refused with the loader’s sentence', () => {
    for (const y of ['1e999', '2025.5', '-1e999']) assert.throws(() => validateStudent(record(y)), /This file has no valid entry term\./, y);
  });
  it('a course year of 1e999 or 2025.5 is refused', () => {
    for (const y of ['1e999', '2025.5']) assert.throws(() => validateStudent(record(2025, y)), /has no valid term\./, y);
  });
  it('any whole year still loads, early or late (DECISIONS 2026-09-18), up to 9999', () => {
    for (const y of [1900, 2025, 2400, 9999]) assert.equal(validateStudent(record(y)).entryTerm.year, y);
  });
});

// Red-team RT-145, step 2 (DGS 2026-12-11, the suggested ceiling): a
// five-digit year misorders every date comparison ("Spring 20256").
describe('a term year has four digits at most (RT-145)', () => {
  it('an entry or course year past 9999 is refused with the loader’s sentence', () => {
    for (const y of [10000, 20255]) {
      assert.throws(() => validateStudent(record(y)), /This file has no valid entry term\./, String(y));
      assert.throws(() => validateStudent(record(2025, y)), /has no valid term\./, String(y));
    }
  });
  it('an optional term past 9999 is left out, as a malformed one is', () => {
    const raw = { ...record(2025), readmittedTerm: { season: 'spring', year: 20256 }, graduationTerm: { season: 'spring', year: 2030 } };
    const loaded = validateStudent(raw);
    assert.equal(loaded.readmittedTerm, undefined);
    assert.deepEqual(loaded.graduationTerm, { season: 'spring', year: 2030 });
  });
});

describe('a simulation file with no usable semester is refused (RT-179, RT-304)', () => {
  const onPage = phdStudent({ entryTerm: { season: 'fall', year: 2025 } });
  const file = (term: unknown) => ({ note: 'x', simulation: { term }, savedAt: '2026-12-01T00:00:00Z', student: record(2025) });
  for (const term of [{ season: 'spring', year: 2029.5 }, { season: 'spring', year: '2029' }, { season: 'winter', year: 2029 }, { season: 'spring', year: 20256 }]) {
    it(`${JSON.stringify(term)}: refused outside the mode and inside it, the record untouched`, () => {
      assert.throws(() => routeLoadedFile(file(term), { student: onPage, simulation: undefined, realStudent: undefined }, '2026-12-10'), { message: SIMULATION_FILE_NO_TERM });
      assert.throws(() => routeLoadedFile(file(term), { student: onPage, simulation: { term: { season: 'spring', year: 2027 }, student: onPage }, realStudent: onPage }, '2026-12-10'), { message: SIMULATION_FILE_NO_TERM });
      assert.equal(onPage.courses.length, 0);
    });
  }
  it('a whole-year simulation file still enters the mode', () => {
    const r = routeLoadedFile(file({ season: 'spring', year: 2029 }), { student: onPage, simulation: undefined, realStudent: undefined }, '2026-12-10');
    assert.equal(r.outcome, 'entered');
  });
});

describe('a stored record the page cannot read is set aside, not lost (RT-179)', () => {
  const g = globalThis as { localStorage?: unknown };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = (): Map<string, string> => {
    const held = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { setItem: (k: string, v: string) => void held.set(k, v), getItem: (k: string) => held.get(k) ?? null, removeItem: (k: string) => void held.delete(k) },
    });
    return held;
  };
  afterEach(() => {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete g.localStorage;
  });
  it('cut-off JSON, a fractional year, an unknown schema: each kept aside as it was', () => {
    for (const raw of [JSON.stringify(record(2025)).slice(0, 60), JSON.stringify(record(2025.5)), JSON.stringify({ ...record(2025), schemaVersion: 3 })]) {
      const held = storage();
      held.set(LS_KEY, raw);
      assert.equal(loadLocal(), undefined);
      assert.equal(held.get(SET_ASIDE_KEY), raw);
      assert.equal(setAsideRecord(), raw);
      clearSetAside();
      assert.equal(setAsideRecord(), null);
    }
  });
  it('a readable record is loaded and nothing is set aside', () => {
    const held = storage();
    held.set(LS_KEY, JSON.stringify(record(2025)));
    assert.equal(loadLocal()?.entryTerm.year, 2025);
    assert.equal(held.has(SET_ASIDE_KEY), false);
  });
  it('a stored plan whose semester is not a whole year is dropped, as a corrupted one is', () => {
    const held = storage();
    held.set('cse-degree-audit/v1/simulation', JSON.stringify({ term: { season: 'spring', year: 2029 }, student: record(2025) as Student }));
    assert.equal(loadSimulation()?.term.year, 2029);
    held.set('cse-degree-audit/v1/simulation', JSON.stringify({ term: { season: 'spring', year: 2029.5 }, student: record(2025) as Student }));
    assert.equal(loadSimulation(), undefined);
  });
});
