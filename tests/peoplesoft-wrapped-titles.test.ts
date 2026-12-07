// Titles wrapped under their row on records that close each term with
// PeopleSoft's "Term GPA" line, and a topics course's "Topic:" line (DGS
// 2026-12-05, from a Duke and a UMass Amherst record: "course titles might
// have been truncated" — a title cut at "&", at "FOR", at a colon, or before
// its last word, read its first line only). Every line below is invented in
// those layouts — no line of a real transcript is here (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';

// A short record reads as a transcript only with a few more lines.
const FOOT = Array<string>(6).fill('Issued by the Registrar.');
const titles = (lines: string[]) => parseExternalTranscript([...lines, ...FOOT]).courses.map((c) => c.title);

describe('a title wrapped under its row, on a record with "Term GPA" lines (DGS 2026-12-05)', () => {
  it('an all-capitals record: the line under the row goes on with its title', () => {
    assert.deepEqual(
      titles([
        'Example Institute of Technology',
        '2034 Fall Term',
        'Course   Description   Earned   Grade',
        'ABC   511K   ROPE KNOTS &   2.000   A-',
        'SPLICING',
        'ABC   512K   KILN LAB/PRAC   0.000   CR',
        'NOTES',
        'ABC   513K   HARBOUR SIGNALS   2.000   B+',
        'Term GPA   3.500   Term Earned   4.000   4.000',
        '2035 Spring Term',
        'Course   Description   Earned   Grade',
        'ABC   574   TIDE TABLES FOR   2.000   C+',
        'SAILORS',
        'Term GPA   2.300   Term Earned   2.000   2.000',
      ]),
      ['ROPE KNOTS & SPLICING', 'KILN LAB/PRAC NOTES', 'HARBOUR SIGNALS', 'TIDE TABLES FOR SAILORS'],
    );
  });
  it('a title cut at its colon goes on with the line under it', () => {
    assert.deepEqual(
      titles(['Example State University', 'Fall 2033', 'Course   Description   Earned   Grade', 'XYZ 593CD   S-Lantern Topics:   2.5   B+', 'Paper&Wax', 'XYZ 684   Kite Methods   2.5   B+', 'TERM GPA   3.330   TERM TOTALS   5.0', 'CUM GPA   3.330   CUM TOTALS   5.0']),
      ['S-Lantern Topics: Paper&Wax', 'Kite Methods'],
    );
  });
});

describe('a topics course’s "Topic:" line', () => {
  it('names the topic after the course’s title', () => {
    assert.deepEqual(
      titles(['Example Institute of Technology', '2036 Spring Term', 'Course   Description   Earned   Grade', 'ABC   596   SPECIAL READINGS IN ABC   2.000   B+', 'Topic:   NIGHT SKIES AND OLD MAPS', 'ABC   597   POND LIFE SEMINAR   2.000   B+', 'Term GPA   3.330   Term Earned   4.000   4.000']),
      ['SPECIAL READINGS IN ABC: NIGHT SKIES AND OLD MAPS', 'POND LIFE SEMINAR'],
    );
  });
});
