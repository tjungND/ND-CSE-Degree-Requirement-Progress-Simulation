// `npm run diagnose` prints shapes only (FERPA): a watermark phrase or the
// guessed university is masked whole, never a part of it as printed — a name
// run into a school's with no comma went out with it (red-team RT-322). All
// names below are invented.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mask, showPhrase } from '../scripts/dev/shape.mts';

describe('npm run diagnose: the phrase mask', () => {
  it('prints no word of a name, whatever separates it from the school', () => {
    for (const phrase of [
      'JANE Q SAMPLE INVENTED STATE UNIVERSITY ? JANE Q SAMPLE INVENTED STATE UNIVERSITY ?',
      'Issued to Jane Q Sample for Graduate School admission',
      'Jane Q Sample (Invented State University)',
      'Jane Q Sample Invented State University',
      'Jane Q Sample / Invented State University',
      'Jane Q Sample • Invented State University',
      'Jane Q Sample, Invented State University',
    ]) {
      const out = showPhrase(phrase);
      assert.doesNotMatch(out, /jane|sample|invented|state/i, `${phrase} → ${out}`);
      assert.match(out, /\[names an institution: (university|school)\]$/, out);
    }
  });

  it('names each institution word once, and masks a phrase that names none', () => {
    assert.equal(showPhrase('Invented College of Engineering, Invented Institute'), 'Aaaaaaaa Aaaaaaa aa Aaaaaaaaaaa, Aaaaaaaa Aaaaaaaaa [names an institution: college, institute]');
    assert.equal(showPhrase('OFFICIAL COPY'), 'AAAAAAAA AAAA');
    assert.equal(mask('CS 3510 – Ⓙ'), 'AA 9999 ? ?');
  });
});
