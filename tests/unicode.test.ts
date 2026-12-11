// Text cut to a length and made safe for a link without breaking a character
// (red-team RT-288): String.prototype.slice counts UTF-16 code units, so a cut
// inside a character outside the Basic Multilingual Plane left half of it,
// and encodeURIComponent threw on the review request's email link.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { replaceLoneSurrogates, sliceWhole, wellFormed, wellFormedStrings } from '../src/data/unicode.ts';
import { validateStudent } from '../src/ui/state.ts';

/** String.prototype.isWellFormed (ES2024; the project's lib is ES2022). */
const isWellFormed = (s: string): boolean => (s as unknown as { isWellFormed(): boolean }).isWellFormed();

describe('text cut and made whole without breaking a character (RT-288)', () => {
  const E = '\u{1D53C}'; // a math letter: two UTF-16 code units
  it('a cut never splits a pair, and stays within the cap', () => {
    assert.equal(sliceWhole(`ab${E}cd`, 3), 'ab');
    assert.equal(sliceWhole(`ab${E}cd`, 4), `ab${E}`);
    assert.equal(sliceWhole('abcdef', 4), 'abcd');
    assert.equal(sliceWhole('ab', 10), 'ab');
  });
  it('a lone surrogate becomes U+FFFD; a whole pair (an emoji) is kept — natively and in the fallback', () => {
    for (const fix of [wellFormed, replaceLoneSurrogates]) {
      assert.equal(fix(`x \ud835`), 'x \uFFFD');
      assert.equal(fix(`\udd3c y`), '\uFFFD y');
      assert.equal(fix(`ok ${E} 😀`), `ok ${E} 😀`);
      assert.equal(fix(`\ud835\ud835${E}`), `\uFFFD\uFFFD${E}`);
      assert.equal(fix('plain'), 'plain');
    }
  });
  it('every string of a parsed file is made whole, in place', () => {
    const data = { a: 'x\ud835', list: ['ok', { title: '\udd3c' }], n: 3 };
    wellFormedStrings(data);
    assert.deepEqual(data, { a: 'x\uFFFD', list: ['ok', { title: '\uFFFD' }], n: 3 });
  });
  it('a saved file holding half a character loads with the title made whole', () => {
    const file = JSON.parse('{"savedAt":"2026-12-10T12:00:00Z","student":{"schemaVersion":1,"program":"phd","entryTerm":{"season":"fall","year":2025},"priorMs":"completed","background":{"bachelors":"elsewhere","graduate":"elsewhere-finished"},"courses":[{"courseId":"CS 59100","title":"Special Topics in Computer Systems \\ud835","credits":3,"term":{"season":"fall","year":2023},"grade":"A","origin":"transfer","institution":"Invented State University","degreeLevel":"masters"}]}}');
    const s = validateStudent(file);
    assert.equal(s.courses[0]!.title, 'Special Topics in Computer Systems \uFFFD');
    assert.equal(isWellFormed(s.courses[0]!.title!), true);
  });
});
