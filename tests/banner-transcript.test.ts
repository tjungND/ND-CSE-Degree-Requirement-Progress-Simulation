// Banner-style official transcripts (2026-09-05): what `pdfToLines` yields for
// tests/fixtures/banner-transcript.pdf after column splitting — an invented
// record in a registrar's two-column Banner layout: every course, grade and
// total is made up (see make-transcript-pdfs.mjs). Locks the parser behaviour that PDF surfaced:
// split SUBJ / NO. cells, the points column, the transfer-credit block, zero
// credits, "&" in titles, the institution named only on the legend page, and
// — the bug that started it — an nd.edu e-mail that is NOT a Notre Dame marker.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { looksLikeNotreDameTranscript } from '../src/transcript/nd-markers.ts';
import { parseTranscript } from '../src/transcript/parse.ts';

export const BANNER_LINES = [
  'SSN: ***-**-0000 CWID 00000000 Date of Birth: 01-JAN Date Issued: 01-SEP-2026',
  'OFFI Official Transcript',
  'Record of: Jane Q. Student',
  'Issued To: Jane Q. Student',
  'STUDENT@ND.EDU',
  'Course Level: Graduate',
  'Matriculated: Fall 2019',
  'Program : Doctor of Philosophy',
  'College : College of Science',
  'Major : Computer Science',
  'Degree Awarded Doctor of Philosophy 15-MAY-2024',
  'SUBJ NO.   COURSE TITLE   CRED GRD   PTS R',
  '_____________________________________________________________',
  'TRANSFER CREDIT ACCEPTED BY THE INSTITUTION:',
  '. Dept Prerequisite Waivers',
  'CS   402   Bridge Course in Computing   0.00   TR',
  'CS   440   Programming Languages   0.00   TR',
  'Ehrs: 0.00 GPA-Hrs: 0.00 QPts: 0.00 GPA: 0.00',
  'INSTITUTION CREDIT:',
  'Fall 2019',
  'College of Science',
  'Computer Science',
  'CS   432   Algorithm Design Studio   3.00   A   12.00',
  'CS   538   Science of Data Models   3.00   A-   11.01',
  'HUM   610   Teaching Practicum   0.00   S   0.00',
  'Ehrs: 6.00 GPA-Hrs: 6.00 QPts: 23.01 GPA: 3.84',
  'Good Standing',
  'Spring 2020',
  'College of Science',
  'Computer Science',
  'CS   534   Adv Algorithms & Complexity   3.00   A-   11.01',
  'CS   551   Distrib Operating Syst   3.00   B+   9.99',
  'Ehrs: 6.00 GPA-Hrs: 6.00 QPts: 21.00 GPA: 3.50',
  'Good Standing',
  '******************** CONTINUED ON NEXT COLUMN *******************',
  'Institution Information continued:',
  'Fall 2020',
  'College of Science',
  'Computer Science',
  'CS   554   Data-Intensive Computing   3.00   A-   11.01',
  'CS   598   Independent Study Topics   3.00   A   12.00',
  'Ehrs: 6.00 GPA-Hrs: 6.00 QPts: 23.01 GPA: 3.84',
  'Good Standing',
  'Spring 2021',
  'College of Science',
  'Computer Science',
  'CS   596   Data & Privacy Engineering   3.00   A-   11.01',
  'CS   692   Doctoral Research Ph.D.   4.00   S   0.00',
  'Ehrs: 7.00 GPA-Hrs: 3.00 QPts: 11.01 GPA: 3.67',
  'Good Standing',
  'Summer 2021',
  'College of Science',
  'Computer Science',
  'INTR   020   Industry Internship   0.00   NG   0.00',
  'Ehrs: 0.00 GPA-Hrs: 0.00 QPts: 0.00 GPA: 0.00',
  'Good Standing',
  '********************** TRANSCRIPT TOTALS ***********************',
  'TOTAL INSTITUTION 25.00 21.00 78.03 3.72',
  '********************** END OF TRANSCRIPT ***********************',
  '',
  'Example Institute of Technology   This record is intended only for the specified',
  'Office of the Registrar   recipient and may not be released to any third party.',
  'Springfield, IL 60000',
  'registrar@example.edu',
  'HISTORY',
  'Example Institute of Technology, also known as Example Tech, is a private, non-profit, Ph.D. granting research university founded in 1890.',
  'UNIT OF CREDIT: All courses are taught in English and academic credit is recorded as semester hours, as defined by the standard Carnegie Unit.',
  '',
];

describe('Banner two-column official transcript (external parser)', () => {
  const r = parseExternalTranscript(BANNER_LINES);

  it('is not mistaken for a Notre Dame transcript because of an nd.edu e-mail', () => {
    assert.equal(r.looksLikeNotreDame, false);
    assert.equal(r.hasTextLayer, true);
  });

  it('reads every institution-credit row, with split SUBJ / NO. cells joined into the code', () => {
    assert.deepEqual(
      r.courses.map((c) => c.courseId),
      ['CS 432', 'CS 538', 'HUM 610', 'CS 534', 'CS 551', 'CS 554', 'CS 598', 'CS 596', 'CS 692', 'INTR 020'],
    );
  });

  it('takes credits from the CRED column and the grade from GRD — never the points column', () => {
    const byId = new Map(r.courses.map((c) => [c.courseId, c]));
    assert.equal(byId.get('CS 432')?.credits, 3);
    assert.equal(byId.get('CS 432')?.grade, 'A');
    assert.equal(byId.get('CS 432')?.rawGrade, undefined);
    assert.equal(byId.get('CS 551')?.grade, 'B+');
    assert.equal(byId.get('CS 692')?.credits, 4);
    assert.equal(byId.get('CS 692')?.grade, 'S');
  });

  it('keeps zero-credit rows (seminars, internships) with credits 0, unmapped grades raw', () => {
    const byId = new Map(r.courses.map((c) => [c.courseId, c]));
    assert.equal(byId.get('HUM 610')?.credits, 0);
    assert.equal(byId.get('HUM 610')?.grade, 'S');
    assert.equal(byId.get('INTR 020')?.credits, 0);
    assert.equal(byId.get('INTR 020')?.grade, undefined);
    assert.equal(byId.get('INTR 020')?.rawGrade, 'NG');
  });

  it('skips and counts the "TRANSFER CREDIT ACCEPTED BY THE INSTITUTION" block', () => {
    assert.equal(r.transferRowsSkipped, 2);
    assert.ok(!r.courses.some((c) => c.courseId === 'CS 402' || c.courseId === 'CS 440'));
  });

  it('assigns each row the year AND season of its own column\'s term header', () => {
    assert.deepEqual(
      r.courses.map((c) => c.year),
      [2019, 2019, 2019, 2020, 2020, 2020, 2020, 2021, 2021, 2021],
    );
    assert.deepEqual(
      r.courses.map((c) => c.season),
      ['fall', 'fall', 'fall', 'spring', 'spring', 'fall', 'fall', 'spring', 'spring', 'summer'],
    );
  });

  it('keeps "&" inside a title', () => {
    assert.equal(r.courses.find((c) => c.courseId === 'CS 596')?.title, 'Data & Privacy Engineering');
  });

  it('names the institution from the legend page, not the "College :" field', () => {
    assert.equal(r.university, 'Example Institute of Technology');
    assert.equal(r.degreeConferred, true);
  });
});

describe('Notre Dame markers (shared by both parsers)', () => {
  it('an nd.edu e-mail address is not a marker; a "Notre Dame, IN" address is not either', () => {
    assert.equal(looksLikeNotreDameTranscript('Record of: Jane Q. Student\nJSTUDENT@ND.EDU\nIllinois Institute of Technology'), false);
    assert.equal(looksLikeNotreDameTranscript('Jane Q. Student\n123 Main St\nNotre Dame, IN 46556\nPurdue University'), false);
  });

  it('nor is one split across lines or runs (red-team RT-287); an nd.edu URL still is', () => {
    const header = (contact: string, next: string) => `LAKESIDE POLYTECHNIC UNIVERSITY\nGraduate School - Academic Record\nName: Robin Testcase   Contact e-mail: ${contact}\nStudent Number: 12121212   ${next}\nCS 51200   Database Systems   3.00   A   12.00`;
    assert.equal(looksLikeNotreDameTranscript(header('robin.testcase@', 'nd.edu')), false, 'wrapped after the @');
    assert.equal(looksLikeNotreDameTranscript(header('robin.testcase', '@nd.edu')), false, 'wrapped before the @');
    assert.equal(looksLikeNotreDameTranscript(header('robin.testcase @ nd.edu', '')), false, 'the @ apart from its address');
    assert.equal(looksLikeNotreDameTranscript(header('first.last@', 'cse.nd.edu')), false, 'a sub-domain wrapped');
    assert.equal(looksLikeNotreDameTranscript('LAKESIDE POLYTECHNIC UNIVERSITY\nContact e-mail: robin.testcase@\nnd.edu\nCS 51200   Database Systems   3.00   A   12.00'), false, 'the domain alone on a line');
    assert.equal(looksLikeNotreDameTranscript(header('robin.testcase@nd.edu', '')), false, 'the one-token address, as before');
    assert.equal(looksLikeNotreDameTranscript('https://inside.nd.edu/task/all/academic-transcript'), true);
    assert.equal(looksLikeNotreDameTranscript('Printed from https://graduateschool.nd.edu on 12/10/2026'), true);
    assert.equal(looksLikeNotreDameTranscript('www.nd.edu'), true);
  });

  it('the university name, the running-totals label and an insideND URL are markers', () => {
    assert.equal(looksLikeNotreDameTranscript('University of Notre Dame\nUnofficial Academic Transcript'), true);
    assert.equal(looksLikeNotreDameTranscript('NOTRE DAME Ehrs: 72.000 QPts: 106.000'), true);
    assert.equal(looksLikeNotreDameTranscript('https://inside.nd.edu/task/all/academic-transcript'), true);
    assert.equal(looksLikeNotreDameTranscript('University of Notre Dame, Notre Dame, IN 46556'), true);
  });

  it('a Notre Dame named after the first course line, or in a transfer-credit block, is not a marker (review of Option 1, item 14; DGS 2026-10-08: option (b))', () => {
    assert.equal(looksLikeNotreDameTranscript('Purdue University\nOfficial Transcript\nCS 18000 Problem Solving A 4.00\nTransfer Credit from University of Notre Dame\nCSE 30151 Theory of Computing B 3.00'), false, 'after the first course line');
    assert.equal(looksLikeNotreDameTranscript('Purdue University\nTRANSFER CREDIT ACCEPTED BY THE INSTITUTION\nUniversity of Notre Dame\nCSE 30151 Theory of Computing TA 3.00\nCS 18000 Problem Solving A 4.00'), false, 'under a transfer heading in the header');
    assert.equal(looksLikeNotreDameTranscript('University of Notre Dame\nUnofficial Academic Transcript\nCSE 60641 Operating Systems A 3.00'), true, 'the issuer, in the header');
  });

  it('another university’s record naming Notre Dame as an earlier degree or as the recipient is not Notre Dame’s (red-team RT-104)', () => {
    const top = 'Example Lakeshore Polytechnic\nOffice of the Registrar\nUnofficial Academic Record\nStudent: Example Student\nRecord Number: 00000000\n';
    const rows = '\nFall 2032\nEX 610   Example Algorithms   3.00   A   12.00';
    for (const mention of [
      'External Degrees\nUniversity of Notre Dame\nBachelor of Science   05/17/2031',
      'Prior Degree: B.S., University of Notre Dame, 2031',
      'Previous Institution\nUniversity of Notre Dame',
      'Issued To:\nUniversity of Notre Dame',
      'Sent to University of Notre Dame on 11/30/2033',
      'Prepared for University of Notre Dame Graduate Admissions',
    ]) {
      assert.equal(looksLikeNotreDameTranscript(top + mention + rows), false, mention);
    }
    // The issuer's own label still counts.
    assert.equal(looksLikeNotreDameTranscript('Institution: University of Notre Dame\nUnofficial Academic Transcript' + rows), true);
  });

  it('the ND parser rejects another university\'s transcript that carries an nd.edu e-mail', () => {
    assert.equal(parseTranscript(BANNER_LINES).isNotreDame, false);
  });
});
