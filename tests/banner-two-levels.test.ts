// A Banner record of two levels — a 4+1's graduate record, then its
// undergraduate record (DGS 2026-12-05, from an Illinois record: every row
// read as graduate, a spring term's rows put in the fall, the bachelor's
// conferral unread, honors grades left raw, and each level's printed totals
// matched against every row). Every line below is invented in that layout —
// no line of a real transcript is here (FERPA; tests/README.md). The
// institution's name is the one vocabulary the honors rule keys on.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { checkTotals } from '../src/transcript/totals-check.ts';
import { previewRowOf } from '../src/ui/external-upload.ts';

const HEADER = 'SUBJ   NO.   COURSE TITLE   CRED GRD   PTS R';
const RECORD = [
  'UNIVERSITY OF ILLINOIS URBANA - CHAMPAIGN',
  'Student Name: Sample, Student',
  'Level: Graduate - Main Campus',
  'College : Example School of Study',
  HEADER,
  'INSTITUTION CREDIT:',
  'Fall 2015 - Main Campus',
  'CS   501   Invented Systems Topics   4.00 A+   16.00',
  'Ehrs:   4.00 GPA-Hrs: 4.00   QPts:   16.00 GPA:   4.00',
  'Fall 2016 - Main Campus',
  'CS   502   Imaginary Learning Methods   4.00 A   16.00',
  'Ehrs:   4.00 GPA-Hrs: 4.00   QPts:   16.00 GPA:   4.00',
  '********************** TRANSCRIPT TOTALS ***********************',
  'Earned Hrs   GPA Hrs   Points   GPA',
  'TOTAL INSTITUTION   8.00   8.00   32.00   4.00',
  '********************** CONTINUED ON PAGE 2 **********************',
  'UNIVERSITY OF ILLINOIS URBANA - CHAMPAIGN',
  'Level: Undergrad - Main Campus',
  'Degree Awarded BS Example Studies 15-MAY-2016',
  HEADER,
  'INSTITUTION CREDIT:',
  'Fall 2013 - Main Campus',
  'MATH   101   Sample Analysis   4.00 A   16.00',
  'Ehrs:   4.00 GPA-Hrs: 4.00   QPts:   16.00 GPA:   4.00',
  'Spring 2014 - Main Campus',
  'Sample Honors Scholar for Academic Year 2013-2014',
  'GEOG   102   Invented Mechanics   3.00 B-H   8.01',
  'ART   103   Placeholder Seminar   2.00 A+H   8.00',
  'Ehrs:   5.00 GPA-Hrs: 5.00   QPts:   16.01 GPA:   3.20',
  '********************** TRANSCRIPT TOTALS ***********************',
  'Earned Hrs   GPA Hrs   Points   GPA',
  'TOTAL INSTITUTION   9.00   9.00   32.01   3.56',
  '********************** END OF TRANSCRIPT ***********************',
];

describe('a Banner record of two levels (DGS 2026-12-05)', () => {
  const r = parseExternalTranscript(RECORD);
  const row = (id: string) => r.courses.find((c) => c.courseId === id)!;
  it('“Level: Undergrad” files the rows after it as undergraduate; the graduate record’s stay graduate', () => {
    assert.deepEqual(r.courses.map((c) => [c.courseId, c.level]), [
      ['CS 501', 'graduate'],
      ['CS 502', 'graduate'],
      ['MATH 101', 'undergraduate'],
      ['GEOG 102', 'undergraduate'],
      ['ART 103', 'undergraduate'],
    ]);
  });
  it('an honour “for Academic Year …” under a spring header leaves the rows in the spring', () => {
    assert.deepEqual([row('GEOG 102').season, row('GEOG 102').year], ['spring', 2014]);
  });
  it('“Degree Awarded BS … <date>” is the bachelor’s conferral, dated', () => {
    assert.equal(r.bachelorsConferredOn, '2016-05-15');
    assert.equal(r.bachelorsConferred, true);
  });
  it('on this university’s record an H after the letter grade is honors credit: the grade is the letter’s', () => {
    assert.deepEqual([row('GEOG 102').grade, row('ART 103').grade], ['B-', 'A']);
  });
  it('each level’s printed totals add up with that level’s rows', () => {
    const overall = (r.printedTotals ?? []).filter((t) => t.scope === 'overall');
    assert.deepEqual(overall.map((t) => [t.level, t.earned]), [['graduate', 8], ['undergraduate', 9]]);
    const rows = r.courses.map((c) => ({ term: { season: c.season!, year: c.year! }, credits: c.credits!, grade: c.grade ?? '', level: c.level }));
    assert.deepEqual(checkTotals(rows, r.printedTotals ?? []), []);
  });
  it('the preview keeps the level the transcript registers each row at, whatever the award date makes of “Taken as”', () => {
    assert.equal(previewRowOf(row('CS 501'), 'masters').registeredLevel, 'graduate');
    assert.equal(previewRowOf(row('MATH 101'), 'masters').registeredLevel, 'undergraduate');
  });
});

describe('what these rules leave alone', () => {
  it('another university’s “B-H” stays as printed', () => {
    const r = parseExternalTranscript(RECORD.map((l) => (l.startsWith('UNIVERSITY OF ILLINOIS') ? 'EXAMPLE STATE UNIVERSITY' : l)));
    assert.equal(r.courses.find((c) => c.courseId === 'GEOG 102')?.rawGrade, 'B-H');
  });
  it('a year’s own header still reads: “Academic Year 2012-2013” alone is a term line', () => {
    const r = parseExternalTranscript(['Example University', HEADER, 'Academic Year 2012-2013', 'CS   201   Sample Studies   3.00 A   12.00', 'Ehrs:   3.00 GPA-Hrs: 3.00   QPts:   12.00 GPA:   4.00', ...Array<string>(6).fill('Issued by the Registrar.')]);
    assert.equal(r.courses[0]?.year, 2012);
  });
});
