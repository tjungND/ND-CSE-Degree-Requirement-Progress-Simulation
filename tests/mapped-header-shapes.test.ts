// Header-mapped tables from two master's records of other universities (DGS
// 2026-12-06: "all imported courses have no grades", "some courses' grades
// are included in the course title"), and a quarter's totals line read as a
// course on a third. Every line here is invented in those shapes (CLAUDE.md:
// nothing from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const FILLER = Array(10).fill('Record issued by the Registrar — verify with the issuing office before relying on it.');
const rows = (...lines: string[]) => parseExternalTranscript([...lines, ...FILLER]).courses.map(rowOf);

describe('a campus and a level cell before the title, "Quality" over the points (DGS 2026-12-06)', () => {
  it('reads each row’s title, grade, credits and level', () => {
    assert.deepEqual(
      rows(
        'Example Institute of Technology',
        'INSTITUTION CREDIT',
        'Term: Fall 2031',
        'Subject   Course   Campus   Level   Title   Grade   Credit   Quality   Start and End R',
        'Hours   Points   Dates',
        'QZ   6150   Example   GS   Harbour Signals   A   2.000   8.00',
        'Campus-North',
        '*',
        'QZ   4150   Example   US   Lantern Basics   B   2.000   6.00',
        'Campus-North',
        '*',
        'QZ   8995   Example   GS   Kite Practicum   V   2.000   0.00',
        'Campus-North',
        '*',
      ),
      [
        'QZ 6150 | Harbour Signals | 2 | A | fall 2031 | graduate',
        'QZ 4150 | Lantern Basics | 2 | B | fall 2031 | undergraduate',
        'QZ 8995 | Kite Practicum | 2 | V | fall 2031 | graduate',
      ],
    );
  });
});

describe('"Attempted Earned Grade" in one header cell, an attribute cell, sessions and topics (DGS 2026-12-06)', () => {
  const RECORD = [
    'Example State University',
    'Spring 2031-2032',
    'Transfer Credit from Example College',
    'Course   Description   Attempted Earned   Grade   Points',
    'XFR ELCT   Placeholder Transfer Unit   2.000   2.000   T   0.000',
    'Transfer Course Totals:   2.000   2.000   0.000',
    'Session: Standard ( 02/02/2032 - 05/20/2032)',
    'Course   Description   Attempted Earned Grade   Points',
    'QZX SCI 641   QW   UG Lantern Readings on   2.000   2.000   A   8.000',
    'Kites',
    'Course Topic: Night Skies',
    'QZX SCI 752   z   Kite Learning   2.000   2.000   A   8.000',
    'QZX SCI 754   Tide Mapping   2.000   0.000   DR   0.000',
    'Course Dropped: 03/11/2032',
    'Example Campus Term Summary:   3.500   4.000   4.000   4.000   14.000',
  ];
  it('reads the grade and the credits out of the title, and the attribute cell not at all', () => {
    assert.deepEqual(rows(...RECORD), [
      'QZX SCI 641 | UG Lantern Readings on Kites: Night Skies | 2 | A | spring 2032',
      'QZX SCI 752 | Kite Learning | 2 | A | spring 2032',
      'QZX SCI 754 | Tide Mapping | 2 | DR | spring 2032',
    ]);
  });
});

describe('a quarter’s totals line is no course (DGS 2026-12-06)', () => {
  it('"QTR" never opens a course row', () => {
    assert.deepEqual(rows('Example Coastal University', 'AUTUMN 2031   QZ   8', 'QZ   598   Lantern Studies   3.0   3.6', 'QTR   11.0   11.0 GPA:   3.60   CUMULATIVE CREDIT SUMMARY:', 'QTR   11.0   11.0 GPA:   3.60'), [
      'QZ 598 | Lantern Studies | 3 | 3.6 | fall 2031',
    ]);
  });
});
