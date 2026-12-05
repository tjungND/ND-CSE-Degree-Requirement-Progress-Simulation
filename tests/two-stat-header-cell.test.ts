// A course table whose header prints the class size and the class average in
// ONE cell, "Siz Avg", over two columns of numbers; its marks are three
// digits with a leading zero, and its degrees-awarded block dates the award
// year first with the month by name (DGS 2026-12-05, from a Canadian
// bachelor's record: "This is not read properly" — every row's class size
// and class average were read as its credits and grade, and the award date
// was not read). Every line below is invented in that layout — no line of a
// real transcript is here (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript, yearMonthDate } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const RECORD = [
  'Example Lakeside University',
  'Record of Study',
  '- - - - -   Degrees Awarded   - - - - -',
  'Degree: Bachelor of Arts (Honours)',
  'Major in Invented Studies',
  'Awarded: 2032-Mar',
  '- - - - -   Academic Record   - - - - -',
  '- -   2030 Fall/Winter   - -',
  'Course   Description   Unts   Grd   Siz Avg',
  'INFOSCI   2105A SAMPLE DATA MODELS   0.5   087   152   74',
  'INFOSCI   2240B IMAGINARY NETWORKS II   0.5   100   58   77',
  'NUMERIC   1310B INVENTED SERIES   0.5   WDN',
  'INFOSCI   3390A PRETEND SYSTEMS   0.5   PAS',
  '- -   2031 Summer   - -',
  'Course   Description   Unts   Grd   Siz Avg',
  'LANGUA   2150A SAMPLE PHONETICS   0.5   064   38   70',
  ...Array<string>(6).fill('Issued by the Registrar.'),
];

describe('"Siz Avg" in one header cell (DGS 2026-12-05)', () => {
  const parsed = parseExternalTranscript(RECORD);
  it('reads each row’s units and its own mark, never the class size and average', () => {
    assert.deepEqual(parsed.courses.map(rowOf), [
      'INFOSCI 2105A | SAMPLE DATA MODELS | 0.5 | 87 | fall 2030 | undergraduate',
      'INFOSCI 2240B | IMAGINARY NETWORKS II | 0.5 | 100 | spring 2031 | undergraduate',
      'NUMERIC 1310B | INVENTED SERIES | 0.5 | WDN | spring 2031 | undergraduate',
      'INFOSCI 3390A | PRETEND SYSTEMS | 0.5 | PAS | fall 2030 | undergraduate',
      'LANGUA 2150A | SAMPLE PHONETICS | 0.5 | 64 | summer 2031 | undergraduate',
    ]);
  });
  it('reads the bachelor’s award dated year first, the month by name', () => {
    assert.equal(parsed.bachelorsConferred, true);
    assert.equal(parsed.bachelorsConferredOn, '2032-03-15');
  });
});

describe('yearMonthDate — a year, then the month by name', () => {
  it('the 15th when no day is printed, the 1st in August; the day when it is', () => {
    assert.equal(yearMonthDate('Awarded: 2032-Mar'), '2032-03-15');
    assert.equal(yearMonthDate('Awarded: 2033-August'), '2033-08-01');
    assert.equal(yearMonthDate('Printed 2031-Sep-09'), '2031-09-09');
  });
  it('nothing but a month word after the year', () => {
    for (const text of ['2031-Spring', '2031-Mars', '2031-12', 'Mar-2031', '1890-Mar']) assert.equal(yearMonthDate(text), undefined, text);
  });
});
