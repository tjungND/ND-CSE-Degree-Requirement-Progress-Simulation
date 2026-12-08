// A record of two careers, the bachelor's and then the master's, printed by
// one university on one transcript (DGS 2026-12-08, a 4+1 record that read
// its totals as courses and its spring terms as falls). Its term headers write
// the season short ("Spr 2031", "Sumr 2031"); each term closes with "Term GPA
// … Term Totals …" and "Cum GPA … Cum Totals …", and a PDF may leave out the
// "Term GPA" label, so the line begins with the GPA. Every line below is
// invented in that layout — no line of a real transcript is here (FERPA;
// tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';

const RECORD = [
  'UNOFFICIAL Example Lakeside University Transcript',
  'Name:   Sample Student',
  'DEGREE INFORMATION',
  'Degree:   Bachelor of Science',
  'Status:   Awarded',
  'Confer Date:   05/20/2032',
  'Beginning of UNDERGRADUATE Record',
  'Fall 2030',
  'Course   Description   Attempted   Earned   Grade   Points',
  'LAN   101LEC   Lantern Basics   3.000   3.000   A   12.000',
  'HBR   110LR   Harbour Systems   4.000   4.000   B+   13.320',
  'Attempted   Earned GPA Units   Points',
  'Term GPA   3.617   Term Totals   7.000   7.000   7.000   25.320',
  'Cum GPA   3.617   Cum Totals   7.000   7.000   7.000   25.320',
  'Spr 2031',
  'Course   Description   Attempted   Earned   Grade   Points',
  'LAN   201LEC   Lantern Methods   3.000   3.000   A-   11.010',
  'Sumr 2031',
  'Course   Description   Attempted   Earned   Grade   Points',
  'TDL   150LAB   Tidal Field Work   1.000   1.000   A   4.000',
  'End of Undergraduate Record',
  'Beginning of GRADUATE Record',
  'Fal 2032',
  'Course   Description   Attempted   Earned   Grade   Points',
  'LAN   601LEC   Lantern Analytics   3.000   3.000   A   12.000',
  'Attempted   Earned GPA Units   Points',
  // The PDF left the "Term GPA" and "Cum GPA" labels out.
  '3.750   Term Totals   3.000   3.000   3.000   11.250',
  '3.750   Cum Totals   3.000   3.000   3.000   11.250',
  'Spr 2033',
  'Course   Description   Attempted   Earned   Grade   Points',
  'HBR   650LEC   Harbour Data Studio   3.000   3.000   A   12.000',
  '0.000   Term Totals   3.000   0.000   0.000   0.000',
  'End of Graduate Record',
];

describe('a record of two careers (DGS 2026-12-08)', () => {
  const r = parseExternalTranscript(RECORD);
  const rows = r.courses.map((c) => [c.courseId, `${c.season} ${c.year}`, c.level]);
  it('a season written short is that season', () => {
    assert.deepEqual(rows, [
      ['LAN 101LEC', 'fall 2030', 'undergraduate'],
      ['HBR 110LR', 'fall 2030', 'undergraduate'],
      ['LAN 201LEC', 'spring 2031', 'undergraduate'],
      ['TDL 150LAB', 'summer 2031', 'undergraduate'],
      ['LAN 601LEC', 'fall 2032', 'graduate'],
      ['HBR 650LEC', 'spring 2033', 'graduate'],
    ]);
  });
  it('a totals line that begins with its GPA is no course', () => {
    assert.ok(!r.courses.some((c) => /totals/i.test(c.title ?? '') || /^\d+\.\d+$/.test(c.courseId)), JSON.stringify(r.courses.map((c) => c.courseId)));
  });
  it('a course whose subject is a season’s short form stays a course', () => {
    const s = parseExternalTranscript([...RECORD.slice(0, 9), 'SUM   2031   Topics in Summation   3.000   3.000   A   12.000', ...RECORD.slice(9)]);
    assert.ok(s.courses.some((c) => c.courseId === 'SUM 2031'), JSON.stringify(s.courses.map((c) => c.courseId)));
    assert.equal(s.courses.find((c) => c.courseId === 'SUM 2031')?.season, 'fall');
  });
});
