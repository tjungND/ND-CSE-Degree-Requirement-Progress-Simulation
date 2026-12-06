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
  'Sample Writing Studies-1   2.0   84   CC   Imaginary Oral Practice-1   1.0   91   CC',
  'Invented Policy Seminar   0.0   90   CC   Pretend Calculus (Ⅱ)-1   3.0   77   CC',
  'pondering the unknown：Invented materials and',
  'Example Programming for Pretend Biology   3.0   95   OC   2.0   86   OC',
  'imaginary science:',
  'Pretend Fitness-1   1.0   93   CC',
  'Earned Credits 12.0   (Compulsory) 6.0;   GPA 3.70   (Compulsory) 3.60',
  'Spring Term 2030-2031',
  'Wandering？through？the？Invented？Lands？and？Finding？the',
  '2.0   93   OC   Pretend Fitness-2   1.0   88   CC',
  '？Old：Practice and Future of Pretend Remedies',
  'Medicines',
  'Sample Training   2.0   82   CC   Example Chemistry Laboratory   3.0   79   OC',
  'Page   1   /   2   Issued on: Sample Day',
  ...HEAD,
  'Imaginary Culture (History)   3.0   87   CC',
  'Earned Credits 11.0   (Compulsory) 4.0;   GPA 3.40   (Compulsory) 3.30',
  'Fall Term 2031-2032',
  'The outline of an invented and imaginary thought',
  '3.0   76   CC   Sample Linear Structures   3.0   81   CC',
  'with pretend characteristics',
  'Example Networks and Security   4.0   88   CC   Invented Systems Organization   3.0   90   CC',
  'Earned Credits 10.0   (Compulsory) 10.0;   GPA 3.50   (Compulsory) 3.50',
  'Page   2   /   2   Issued on: Sample Day',
];

describe('a code-less record in two columns per page (DGS 2026-12-05)', () => {
  const parsed = parseExternalTranscript(RECORD);
  it('reads every row, each half under the term line across the page, a wrapped title whole', () => {
    assert.deepEqual(parsed.courses.map(rowOf), [
      ' | Sample Writing Studies-1 | 2 | 84 | fall 2030',
      ' | Imaginary Oral Practice-1 | 1 | 91 | fall 2030',
      ' | Invented Policy Seminar | 0 | 90 | fall 2030',
      ' | Pretend Calculus (Ⅱ)-1 | 3 | 77 | fall 2030',
      ' | Example Programming for Pretend Biology | 3 | 95 | fall 2030',
      ' | pondering the unknown：Invented materials and imaginary science: | 2 | 86 | fall 2030',
      ' | Pretend Fitness-1 | 1 | 93 | fall 2030',
      ' | Wandering？through？the？Invented？Lands？and？Finding？the ？Old：Practice and Future of Pretend Remedies Medicines | 2 | 93 | spring 2031',
      ' | Pretend Fitness-2 | 1 | 88 | spring 2031',
      ' | Sample Training | 2 | 82 | spring 2031',
      ' | Example Chemistry Laboratory | 3 | 79 | spring 2031',
      // After the page's repeated header, the term goes on.
      ' | Imaginary Culture (History) | 3 | 87 | spring 2031',
      ' | The outline of an invented and imaginary thought with pretend characteristics | 3 | 76 | fall 2031',
      ' | Sample Linear Structures | 3 | 81 | fall 2031',
      ' | Example Networks and Security | 4 | 88 | fall 2031',
      ' | Invented Systems Organization | 3 | 90 | fall 2031',
    ]);
    assert.ok(parsed.courses.every((c) => c.codeMissing === true), 'no course number is made up');
  });
  it('names the university without the record words before it', () => {
    assert.equal(parsed.university, 'EXAMPLE PROVINCE UNIVERSITY');
  });
});
