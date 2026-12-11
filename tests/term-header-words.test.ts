// Term headers on another university's transcript (red-team review
// 2026-12-10, RT-092 and RT-111). Every line is invented (CLAUDE.md: nothing
// from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';

const HEAD = [
  'Invented Institute of Technology',
  'Grade Card          Name: Sample Student          Roll No: 000000',
  'Programme: Master of Technology in Computer Science',
  'This grade card is issued by the Controller of Examinations and is valid only with the seal of the Institute.',
];
const ROWS = ['CS 501   Invented Topic One   4   A', 'CS 502   Invented Topic Two   4   B', 'CS 503   Invented Topic Three   4   A', 'CS 504   Invented Topic Four   4   B'];
const terms = (lines: string[]) => parseExternalTranscript(lines).courses.map((c) => `${c.season ?? '-'} ${c.year ?? '-'}`);

describe('the English “-wise” is no German WiSe (red-team RT-092)', () => {
  it('“Spring Semester 2022 (semester-wise)” is the spring', () => {
    assert.deepEqual(terms([...HEAD, 'Spring Semester 2022 (semester-wise)', ...ROWS]), ['spring 2022', 'spring 2022', 'spring 2022', 'spring 2022']);
  });
  it('“Semester-wise performance 2022” names no season', () => {
    assert.equal(parseExternalTranscript([...HEAD, 'Semester-wise performance 2022', ...ROWS]).courses.some((c) => c.season === 'fall'), false);
  });
  it('“Credit wise summary 2022” is no term header', () => {
    assert.deepEqual(terms([...HEAD, 'Spring 2022', ROWS[0]!, ROWS[1]!, 'Credit wise summary 2022', ROWS[2]!, ROWS[3]!]), ['spring 2022', 'spring 2022', 'spring 2022', 'spring 2022']);
  });
  it('“Semester-wise result, May 2023” is the spring, by its month', () => {
    assert.deepEqual(terms([...HEAD, 'Semester-wise result, May 2023', ...ROWS]), ['spring 2023', 'spring 2023', 'spring 2023', 'spring 2023']);
  });
  it('the German abbreviations as printed still read', () => {
    assert.deepEqual(terms([...HEAD, 'WiSe 2021/22', ROWS[0]!, ROWS[1]!, 'SoSe 2022', ROWS[2]!, ROWS[3]!]), ['fall 2021', 'fall 2021', 'summer 2022', 'summer 2022']);
  });
});

describe('the highest term ordinal is read from term headers only (red-team RT-111)', () => {
  const base = [
    'Southern Ridge University',
    'Academic Transcript          Candidate: Example Person          Number: 77001234',
    'Program: Master of Information Technology',
    "This transcript is a complete record of the candidate's results and is not valid if altered in any way after issue.",
    'Semester 1 2022',
    'INFO 7010   Advanced Databases   6   82',
    'INFO 7020   Cloud Systems   6   74',
    'Semester 2 2022',
    'INFO 7030   Network Security   6   69',
    'INFO 7040   Machine Learning   6   88',
  ];
  const termOf = (lines: string[], id: string) => {
    const c = parseExternalTranscript(lines).courses.find((x) => x.courseId === id);
    return `${c?.season} ${c?.year}`;
  };
  for (const stray of ['INFO 7050   Industry Project Part 3   6   80', 'INFO 7050   Thesis Part III   6   80', 'Issued 3/2023', 'Results for Term 3 are published in December.', "This is the candidate's third semester of enrolment."]) {
    it(`“${stray}” leaves “Semester 2 2022” in the fall`, () => {
      assert.equal(termOf([...base, stray], 'INFO 7030'), 'fall 2022');
    });
  }
  it('a real third semester header still makes three terms: spring, summer, fall', () => {
    const lines = [...base, 'Semester 3 2022', 'INFO 7060   Capstone   6   77'];
    assert.deepEqual([termOf(lines, 'INFO 7010'), termOf(lines, 'INFO 7030'), termOf(lines, 'INFO 7060')], ['spring 2022', 'summer 2022', 'fall 2022']);
  });
});
