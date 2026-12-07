// A code-less record printed in two columns per page (DGS 2026-12-05, from a
// Chinese bachelor's record: "The import function says this is image, but
// it's not. It's happening probably because courses don't have course
// numbers. Fix it."). Each table's header is "Course   Credits Score
// Attribute" twice side by side — three header words a single space apart —
// a term line across the page heads both columns, and a long title wraps
// AROUND its values, which share a line with the other column's row. Nothing
// was read, and the import offered OCR. Every line below is invented in that
// layout — no line of a real transcript is here (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const HEAD = [
  'OFFICIAL UNDERGRADUATE TRANSCRIPT OF EXAMPLE PROVINCE UNIVERSITY',
  'Name:   Sample Student   Grade:   2030   Sex:   -',
  'College:   School of Invented Studies   Date Enrolled: 20300901',
  'Code   Code',
  'Course   Credits Score Attribute   Course   Credits Score Attribute',
  'Description   Description',
];
const RECORD = [
  ...HEAD,
  'Fall Term 2030-2031',
  'Lantern Making-1   2.5   84   CC   Kite Flying Practice-1   1.5   72   CC',
  'Harbour Talks Seminar   0.0   66   CC   Star Charting (Ⅲ)-2   3.5   69   CC',
  'wandering the shore：Old ropes and nets and',
  'Weaving with Reeds and Rushes   3.5   74   OC   2.5   76   OC',
  'other harbour gear:',
  'Rowing Basics-1   1.5   81   CC',
  'Earned Credits 13.5   (Compulsory) 7.5;   GPA 3.15   (Compulsory) 3.05',
  'Spring Term 2030-2031',
  'Sailing？past？the？Painted？Cliffs？and？Reaching？the',
  '2.5   78   OC   Rowing Basics-2   1.5   62   CC',
  '？Quiet：Coves and Harbours of the Northern',
  'Islands',
  'Knot Tying Drill   2.5   67   CC   Pond Life Laboratory   3.5   71   OC',
  'Page   1   /   2   Issued on: Sample Day',
  ...HEAD,
  'Village Crafts (Pottery)   3.5   64   CC',
  'Earned Credits 12.5   (Compulsory) 5.5;   GPA 3.05   (Compulsory) 2.95',
  'Fall Term 2031-2032',
  'Sketches of the old trading routes along',
  '3.5   73   CC   Tide Pattern Structures   2.5   68   CC',
  'the eastern rivers',
  'River Locks and Weirs   4.5   79   CC   Mill Wheel Organization   3.5   75   CC',
  'Earned Credits 9.5   (Compulsory) 9.5;   GPA 3.25   (Compulsory) 3.25',
  'Page   2   /   2   Issued on: Sample Day',
];

describe('a code-less record in two columns per page (DGS 2026-12-05)', () => {
  const parsed = parseExternalTranscript(RECORD);
  it('reads every row, each half under the term line across the page, a wrapped title whole', () => {
    assert.deepEqual(parsed.courses.map(rowOf), [
      ' | Lantern Making-1 | 2.5 | 84 | fall 2030',
      ' | Kite Flying Practice-1 | 1.5 | 72 | fall 2030',
      ' | Harbour Talks Seminar | 0 | 66 | fall 2030',
      ' | Star Charting (Ⅲ)-2 | 3.5 | 69 | fall 2030',
      ' | Weaving with Reeds and Rushes | 3.5 | 74 | fall 2030',
      ' | wandering the shore：Old ropes and nets and other harbour gear: | 2.5 | 76 | fall 2030',
      ' | Rowing Basics-1 | 1.5 | 81 | fall 2030',
      ' | Sailing？past？the？Painted？Cliffs？and？Reaching？the ？Quiet：Coves and Harbours of the Northern Islands | 2.5 | 78 | spring 2031',
      ' | Rowing Basics-2 | 1.5 | 62 | spring 2031',
      ' | Knot Tying Drill | 2.5 | 67 | spring 2031',
      ' | Pond Life Laboratory | 3.5 | 71 | spring 2031',
      // After the page's repeated header, the term goes on.
      ' | Village Crafts (Pottery) | 3.5 | 64 | spring 2031',
      ' | Sketches of the old trading routes along the eastern rivers | 3.5 | 73 | fall 2031',
      ' | Tide Pattern Structures | 2.5 | 68 | fall 2031',
      ' | River Locks and Weirs | 4.5 | 79 | fall 2031',
      ' | Mill Wheel Organization | 3.5 | 75 | fall 2031',
    ]);
    assert.ok(parsed.courses.every((c) => c.codeMissing === true), 'no course number is made up');
  });
  it('names the university without the record words before it', () => {
    assert.equal(parsed.university, 'EXAMPLE PROVINCE UNIVERSITY');
  });
});
