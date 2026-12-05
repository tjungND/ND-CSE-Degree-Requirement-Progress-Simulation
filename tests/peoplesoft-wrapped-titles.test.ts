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
        '2014 Fall Term',
        'Course   Description   Earned   Grade',
        'ABC   501K   FUND SAMPLE SYSTEM &   3.000   A',
        'MODELING',
        'ABC   502K   SAMPLE STUDIO/PROJ   0.000   CR',
        'REVIEWS',
        'ABC   503K   INVENTED NETWORKS   3.000   B',
        'Term GPA   3.500   Term Earned   6.000   6.000',
        '2015 Spring Term',
        'Course   Description   Earned   Grade',
        'ABC   570   IMAGINARY FUNDAMENTALS FOR   3.000   B-',
        'DESIGNERS',
        'Term GPA   2.700   Term Earned   3.000   3.000',
      ]),
      ['FUND SAMPLE SYSTEM & MODELING', 'SAMPLE STUDIO/PROJ REVIEWS', 'INVENTED NETWORKS', 'IMAGINARY FUNDAMENTALS FOR DESIGNERS'],
    );
  });
  it('a title cut at its colon goes on with the line under it', () => {
    assert.deepEqual(
      titles(['Example State University', 'Fall 2013', 'Course   Description   Earned   Grade', 'XYZ 591AB   S-Sample Topics:   3.0   A', 'Invented&Sub', 'XYZ 682   Imaginary Methods   3.0   A', 'TERM GPA   4.000   TERM TOTALS   6.0', 'CUM GPA   4.000   CUM TOTALS   6.0']),
      ['S-Sample Topics: Invented&Sub', 'Imaginary Methods'],
    );
  });
});

describe('a topics course’s "Topic:" line', () => {
  it('names the topic after the course’s title', () => {
    assert.deepEqual(
      titles(['Example Institute of Technology', '2016 Spring Term', 'Course   Description   Earned   Grade', 'ABC   590   ADVANCED TOPICS IN ABC   3.000   A', 'Topic:   TOWARD INVENTED METHODS', 'ABC   591   SAMPLE SEMINAR   3.000   A', 'Term GPA   4.000   Term Earned   6.000   6.000']),
      ['ADVANCED TOPICS IN ABC: TOWARD INVENTED METHODS', 'SAMPLE SEMINAR'],
    );
  });
});
