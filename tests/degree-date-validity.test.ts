// The bachelor's conferral date another university's transcript prints
// (red-team review 2026-12-10, RT-090 and RT-110). Every line is invented
// (CLAUDE.md: nothing from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';

const record = (birth: string, degreeLine: string, extra: string[] = []) =>
  parseExternalTranscript([
    'Invented Harbor University',
    `Statement of Results          Name: Sample Student          Date of Birth: ${birth}`,
    'This statement is issued by the Examinations Office and is not valid without the embossed seal of the University.',
    degreeLine,
    ...extra,
    'Semester 1 2019',
    'CS 2010   Invented Topic One   6   B',
    'Semester 2 2019',
    'CS 2020   Invented Topic Two   6   A',
    'Semester 1 2020',
    'CS 3010   Invented Topic Three   6   A',
    'Semester 2 2020',
    'CS 3020   Invented Topic Four   6   B',
  ]);
const levels = (r: ReturnType<typeof parseExternalTranscript>) => r.courses.map((c) => c.level ?? 'undergraduate');

describe('a day-first record’s conferral date is read day-first (red-team RT-090)', () => {
  it('reads “01/12/2020” as 1 December beside a birth date only day-first can read', () => {
    const r = record('25/06/1998', 'Bachelor of Science   Date Conferred: 01/12/2020');
    assert.equal(r.bachelorsConferredOn, '2020-12-01');
    assert.deepEqual(levels(r), ['undergraduate', 'undergraduate', 'undergraduate', 'undergraduate']);
  });
  it('keeps the US reading on a record with no day-first date', () => {
    assert.equal(record('06/25/1998', 'Bachelor of Science   Date Conferred: 01/12/2020').bachelorsConferredOn, '2020-01-12');
  });
  it('reads a graduation-date line under the degree line day-first too', () => {
    assert.equal(record('25/06/1998', 'Bachelor of Science', ['Graduation Date: 03/11/2020']).bachelorsConferredOn, '2020-11-03');
  });
  it('a date whose day is above 12 reads as before', () => {
    assert.equal(record('25/06/1998', 'Bachelor of Science   Date Conferred: 15/12/2020').bachelorsConferredOn, '2020-12-15');
  });
});

describe('a placeholder degree date is no date (red-team RT-110)', () => {
  const lines = (degree: string, after: string[] = []) => [
    'Coastal Plains Institute of Technology',
    'Official Record of Studies          Student: Example Person          ID: 55550000',
    'This statement lists every unit attempted; it is official only when it carries the registrar seal and signature on the final page.',
    degree,
    ...after,
    'Semester 1 2018',
    'IT 1100   Foundations of Computing   6   A',
    'Semester 2 2018',
    'IT 1200   Discrete Structures   6   B',
    'Semester 1 2019',
    'IT 2100   Systems Programming   6   A',
    'Semester 2 2019',
    'IT 2200   Computer Organisation   6   B',
  ];
  for (const d of ['Degree Awarded: 00/00/0000', 'Degree Awarded: 0000-00-00', 'Conferred: 2020-00-00', 'Degree Awarded: 00/00/2020']) {
    it(`“${d}” gives no conferral date and no graduate row`, () => {
      const r = parseExternalTranscript(lines(`Bachelor of Information Technology   ${d}`));
      assert.equal(r.bachelorsConferredOn, undefined);
      assert.equal(r.courses.some((c) => c.level === 'graduate'), false);
    });
  }
  it('a bare “Date:” line under a completed degree is checked too', () => {
    const r = parseExternalTranscript(lines('Degree Completed: Bachelor of Science', ['Date: 00/00/0000']));
    assert.equal(r.bachelorsConferredOn, undefined);
  });
  it('a real date still reads', () => {
    assert.equal(parseExternalTranscript(lines('Bachelor of Information Technology   Degree Awarded: 15/12/2019')).bachelorsConferredOn, '2019-12-15');
  });
});
