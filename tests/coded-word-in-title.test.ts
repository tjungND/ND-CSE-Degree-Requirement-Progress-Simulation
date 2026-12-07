// A course title that ends in a registrar code (DGS 2026-12-06): a record whose
// title ended in a subject abbreviation that is also a pass code (another
// university's "completed satisfactorily") lost that word, and the row read as
// a pass instead of its letter grade. The code ends the title when the credits
// follow it and a grade follows the credits; where no grade follows, it is the
// grade printed before the credits, as before. Every line here is invented
// (CLAUDE.md: nothing from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const FILLER = Array(12).fill('Record issued by the Registrar — verify with the issuing office before relying on it.');
const rows = (...lines: string[]) => parseExternalTranscript(['Lakeside Institute of Technology', ...lines, ...FILLER]).courses.map(rowOf);

describe('a title ending in a registrar code (DGS 2026-12-06)', () => {
  it('keeps the code in the title when the credits and a grade follow it', () => {
    assert.deepEqual(
      rows(
        'SUBJ   NO.   COURSE TITLE   CRED GRD   PTS R',
        'INSTITUTION CREDIT:',
        'Fall 2031 Semester',
        'QZ   5101   Patterns of Weaving for CS   3.00 A   12.000',
        'QZ   5102   Survey of Old Maps PR   3.00 B+   9.999',
        'QZ   5103   Notes on Tidal NS   2.00 S',
        'QZ   5104   Garden Studies   3.00 A-   11.001',
      ),
      [
        'QZ 5101 | Patterns of Weaving for CS | 3 | A | fall 2031',
        'QZ 5102 | Survey of Old Maps PR | 3 | B+ | fall 2031',
        'QZ 5103 | Notes on Tidal NS | 2 | S | fall 2031',
        'QZ 5104 | Garden Studies | 3 | A- | fall 2031',
      ],
    );
  });

  it('looks past an earned echo for the grade', () => {
    assert.deepEqual(rows('Fall 2031', 'QZ 5105   Rivers and CS   2.50   2.50   A   10.00'), ['QZ 5105 | Rivers and CS | 2.5 | A | fall 2031']);
  });

  it('still reads the code as the grade where no grade follows the credits', () => {
    assert.deepEqual(rows('Fall 2031', 'QZ 5106   Questions of Tide   CS   2.00', 'QZ 5107   Field Models   PS   2.000   0.000'), [
      'QZ 5106 | Questions of Tide | 2 | S | fall 2031',
      'QZ 5107 | Field Models | 2 | S | fall 2031',
    ]);
  });
});
