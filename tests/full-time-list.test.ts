// The Full-time terms list walks at most a century back (red-team RT-168,
// 2026-12-10). It listed every fall and spring from the entry term to today
// with no bound, so a year typed into a saved file froze the page: -100000
// held the tab for minutes and was then saved, -1000000000 ended in "Map
// maximum size exceeded", and -1e999 (JSON's -Infinity) never finished. Every
// real record still lists every semester since its entry term (DECISIONS
// 2026-10-03).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fallSpringSemesters, LISTED_SEMESTERS_MAX, termOfDate } from '../src/engine/term.ts';
import type { Term } from '../src/engine/types.ts';

const now = termOfDate('2027-03-20');
const fall = (year: number): Term => ({ season: 'fall', year });

describe('the Full-time terms list is bounded (RT-168)', () => {
  it('a real entry term lists every fall and spring since', () => {
    const terms = fallSpringSemesters(fall(1990), now);
    assert.equal(terms.length, 74);
    assert.deepEqual(terms[0], fall(1990));
    assert.deepEqual(terms[1], { season: 'spring', year: 1991 });
    assert.deepEqual(terms.at(-1), { season: 'spring', year: 2027 });
    assert.equal(fallSpringSemesters(fall(2025), now).length, 4);
  });
  it('a far-early or infinite year lists at most a century, at once', () => {
    for (const year of [-1_000_000_000, -100_000, -Infinity]) {
      const t = performance.now();
      const terms = fallSpringSemesters(fall(year), now);
      assert.equal(terms.length, LISTED_SEMESTERS_MAX + 1, String(year));
      assert.deepEqual(terms.at(-1), { season: 'spring', year: 2027 });
      assert.ok(performance.now() - t < 100, String(year));
    }
  });
  it('a year later than today, or not a number, lists nothing', () => {
    assert.deepEqual(fallSpringSemesters(fall(Infinity), now), []);
    assert.deepEqual(fallSpringSemesters(fall(Number.NaN), now), []);
    assert.deepEqual(fallSpringSemesters(fall(2030), now), []);
  });
});
