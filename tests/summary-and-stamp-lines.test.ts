// Two lines that are not courses (DGS 2026-12-06, a master's record from
// another university): a row of the credits summary by grading option — a
// grading-option word, then nothing but figures — read as a course named for
// the word and its first figure; and a form's revision stamp on the key page
// ("<form number>   REVISED <month>/<year>", the year split by the PDF's
// kerning) read as a course "REVISED". Every line here is invented (CLAUDE.md:
// nothing from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const FILLER = Array(10).fill('Record issued by the Registrar — verify with the issuing office before relying on it.');

describe('a credits-summary row and a revision stamp are no courses (DGS 2026-12-06)', () => {
  const r = parseExternalTranscript([
    'Example Coastal University',
    'GRADING   ATTEMPTED   COMPLETED   POINTS   GPA',
    'Letter   24.00   24.00   92.00   3.833',
    'S/U   8.00   8.00   0.00   0.000',
    'TOTAL   32.00   32.00   92.00   3.833',
    'Fall Qtr 2031 Graduate',
    'QZ   210A   Harbour Signals   4.00 A   16.00',
    'QZ   601.226   Kite Methods   4.00 A-   14.68',
    'QZ   230   Revision Workshop   2.00 B   6.00',
    'Winter Qtr 2032 Graduate',
    'QZ   215   Lantern Craft   4.00 S',
    ...FILLER,
    '100200   REVISED 4 /20 30',
  ]);
  it('reads only the courses', () => {
    assert.deepEqual(r.courses.map(rowOf), [
      'QZ 210A | Harbour Signals | 4 | A | fall 2031 | graduate',
      'QZ 601.226 | Kite Methods | 4 | A- | fall 2031 | graduate',
      'QZ 230 | Revision Workshop | 2 | B | fall 2031 | graduate',
      'QZ 215 | Lantern Craft | 4 | S | spring 2032 | graduate',
    ]);
  });
});
