// Term labels (src/engine/term.ts): the full name for prose and the short form
// for table cells (DGS 2026-09-07).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseTermCode, parseTermLabel, termBefore, termLabel, termShort, addDaysIso, compareIso, shiftFallSpringSemesters } from '../src/engine/term.ts';

describe('termBefore (the "Before <first master\'s semester>" reading, DGS 2026-09-20)', () => {
  it('steps back one term in the spring → summer → fall order', () => {
    assert.deepEqual(termBefore({ season: 'fall', year: 2023 }), { season: 'summer', year: 2023 });
    assert.deepEqual(termBefore({ season: 'summer', year: 2023 }), { season: 'spring', year: 2023 });
    assert.deepEqual(termBefore({ season: 'spring', year: 2023 }), { season: 'fall', year: 2022 });
  });
});

describe('term labels', () => {
  it('termShort: season code + two-digit year (FA26 / SP25 / SU25); termLabel keeps the full name', () => {
    assert.equal(termShort({ season: 'fall', year: 2026 }), 'FA26');
    assert.equal(termShort({ season: 'spring', year: 2025 }), 'SP25');
    assert.equal(termShort({ season: 'summer', year: 2030 }), 'SU30');
    assert.equal(termShort({ season: 'spring', year: 2005 }), 'SP05', 'two digits, zero-padded');
    assert.equal(termLabel({ season: 'fall', year: 2026 }), 'Fall 2026');
    assert.deepEqual(parseTermLabel(termLabel({ season: 'summer', year: 2027 })), { season: 'summer', year: 2027 });
  });
});

// The rules sheet takes the same code the pages print (DGS 2026-09-09: "I'm
// afraid people will make mistakes in filling the values" — four characters
// leave less room for one than "Fall 2026" does).
describe('parseTermCode — the sheet writes what the page shows', () => {
  it('reads the code the pages print, and is the inverse of termShort', () => {
    assert.deepEqual(parseTermCode('FA26'), { season: 'fall', year: 2026 });
    assert.deepEqual(parseTermCode('SP27'), { season: 'spring', year: 2027 });
    assert.deepEqual(parseTermCode('SU26'), { season: 'summer', year: 2026 });
    for (const t of [{ season: 'fall', year: 2026 }, { season: 'spring', year: 2027 }, { season: 'summer', year: 2030 }] as const) {
      assert.deepEqual(parseTermCode(termShort(t)), t, termShort(t));
    }
  });

  it('forgives the ways a person types it', () => {
    for (const typed of ['fa26', 'Fa26', 'FA 26', 'fa-26', '  FA26  ', 'FA2026']) {
      assert.deepEqual(parseTermCode(typed), { season: 'fall', year: 2026 }, typed);
    }
  });

  it('the long form still works, so a cell written the old way keeps its meaning', () => {
    assert.deepEqual(parseTermCode('Fall 2026'), { season: 'fall', year: 2026 });
    assert.deepEqual(parseTermCode('spring 2027'), { season: 'spring', year: 2027 });
  });

  it('anything else is undefined — the page never guesses a semester', () => {
    for (const bad of ['', 'FA', '26', 'FL26', 'FA261', 'Fal 26', 'Fall26', 'F26', 'next semester']) {
      assert.equal(parseTermCode(bad), undefined, JSON.stringify(bad));
    }
  });
});

// Calendar days for a year of any length (red-team RT-159, 2026-12-10): a term
// year has no maximum (DGS 2026-09-18), and the ISO date-time string exists
// only for 0000–9999 — an Incomplete in Fall 20276 threw "Invalid time value"
// and stopped the whole audit; Fall 9999's deadline came back "+010000-02-13".
describe('addDaysIso and compareIso for a year of any length', () => {
  it('counts the 44 days of an Incomplete past the year 9999 without throwing', () => {
    assert.equal(addDaysIso('20276-12-31', 44), '20277-02-13');
    assert.equal(addDaysIso('9999-12-31', 44), '10000-02-13');
    assert.equal(addDaysIso('10000-12-31', 44), '10001-02-13');
    assert.equal(addDaysIso('999-05-31', 44), '0999-07-14');
    assert.equal(addDaysIso('2026-12-31', 44), '2027-02-13');
  });
  it('has no date for a year that is not a whole number, or past what a Date holds', () => {
    assert.equal(addDaysIso('2025.5-12-31', 44), undefined);
    assert.equal(addDaysIso('Infinity-12-31', 44), undefined);
    assert.equal(addDaysIso('300000-12-31', 44), undefined);
  });
  it('orders dates as numbers, not text', () => {
    assert.ok(compareIso('2027-03-20', '10001-02-13') < 0);
    assert.ok(compareIso('2027-03-20', '20277-02-13') < 0);
    assert.ok(compareIso('2027-03-20', '2027-02-13') > 0);
    assert.equal(compareIso('2027-03-20', '2027-03-20'), 0);
  });
});

// Red-team RT-032 (DGS 2026-12-11, Q12 (a)): §4.4.3's months past a medical
// leave move by whole fall/spring semesters, keeping their place in the term.
describe('shiftFallSpringSemesters', () => {
  it('keeps the days from the term\'s start', () => {
    assert.equal(shiftFallSpringSemesters('2027-02-15', 1), '2027-09-20', 'mid-Spring 2027 → mid-Fall 2027');
    assert.equal(shiftFallSpringSemesters('2027-02-15', 2), '2028-02-15', 'two semesters: the next spring');
    assert.equal(shiftFallSpringSemesters('2026-09-20', 1), '2027-02-15', 'mid-Fall → mid-Spring');
    assert.equal(shiftFallSpringSemesters('2027-02-15', 0), '2027-02-15');
  });
  it('a summer date becomes the end of the next fall or spring', () => {
    assert.equal(shiftFallSpringSemesters('2027-07-10', 1), '2027-12-31');
    assert.equal(shiftFallSpringSemesters('2027-07-10', 2), '2028-05-31');
  });
  it('never runs past the later term\'s end, nor before its start', () => {
    assert.equal(shiftFallSpringSemesters('2027-05-30', 1), '2027-12-31', 'a late-May date in a shorter fall');
    assert.equal(shiftFallSpringSemesters('2027-01-03', 1), '2027-08-15', 'a January date before the spring begins');
  });
});
