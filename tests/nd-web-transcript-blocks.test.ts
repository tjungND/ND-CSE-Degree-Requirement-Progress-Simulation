// The Notre Dame web transcript's blocks that a sweep of the DGS's
// transcript folder found misread (2026-12-09). Every line here is invented
// in the shape of insideND's unofficial transcript; only the layout's own
// vocabulary (headings, totals labels, the level names, Banner's page
// footer, the "AD" mark) is Banner's.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseTranscript, totalsMismatchesOf } from '../src/transcript/parse.ts';

const HEAD = ['University of Notre Dame', 'Unofficial Academic Transcript', 'This is not an official transcript. Courses which are in progress may also be included on this transcript.', 'STUDENT INFORMATION', 'Name', 'Pat Sample'];
const TABLE = ['Subject   Course   Campus   Level   Title   Grade   Credit   Quality   R', 'Hours   Points'];

describe('the web transcript: exam credit, the page footer and wrapped titles (2026-12-09)', () => {
  const p = parseTranscript([
    ...HEAD,
    'TRANSFER CREDIT ACCEPTED BY INSTITUTION',
    'APXX06012030: College Board',
    'Subject   Course   Title   Grade   Credit Hours   Quality Points R',
    'ABCD   10091   Sample Exam Course   AD   3.000   0.000',
    'EFGH   10092   Another Exam Course   AD   4.000   0.000',
    'Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    'Current Term   7.000   7.000   7.000   0.000   0.000   0.000',
    'INSTITUTION CREDIT',
    'Term: Fall Semester 2031',
    'College   Major   Academic Standing',
    'College of Engineering   Computer Science   Good Standing',
    ...TABLE,
    'ABCD   10100   Main   UG   Sample Seminar: Ideas in Motion: A   3.000   12.000',
    '(A look at the sample in',
    'everyday life)',
    'ABCD   20200   Main   UG   Sample Methods © 2013-2031 Ellucian Company L.P. and its affiliates. A   3.000   12.000   All rights reserved.',
    'Term Totals   Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    '(Undergraduate)',
    'Current Term   6.000   6.000   6.000   6.000   24.000   4.000',
    'Cumulative   6.000   6.000   6.000   6.000   24.000   4.000',
    'TRANSCRIPT TOTALS',
    'Transcript Totals   Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    '(Undergraduate)',
    'Total Institution   6.000   6.000   6.000   6.000   24.000   4.000',
    'Overall   13.000   13.000   13.000   6.000   24.000   4.000',
    'COURSE(S) IN PROGRESS',
    'Term: Fall Semester 2032',
    'College   Major',
    'College of Engineering   Computer Science & Engineering',
    'Subject   Course   Campus   Level   Title   Credit Hours',
    'ABCD   60500   Main   GR   Sample Workshop for   1.000',
    'Graduate Assistants',
    'ABCD   63801   Main   GR   Sample Seminar I   1.000',
  ]);
  const row = (id: string) => p.courses.find((c) => c.courseId === id);

  it('reads an exam-credit block coded with a date: its rows, dated, at the undergraduate level, without the AD mark', () => {
    for (const [id, title, credits] of [['ABCD 10091', 'Sample Exam Course', 3], ['EFGH 10092', 'Another Exam Course', 4]] as const) {
      const c = row(id);
      assert.ok(c, `${id} is read, not warned about`);
      assert.equal(c.origin, 'transfer');
      assert.equal(c.institution, 'College Board');
      assert.equal(c.level, 'undergraduate', 'credit by examination is a bachelor’s credit');
      assert.deepEqual(c.term, { season: 'summer', year: 2030 }, 'dated by the code’s date, June 1');
      assert.equal(c.title, title);
      assert.equal(c.credits, credits);
    }
    assert.deepEqual(p.warnings, [], 'no "appeared before any term header" warning');
  });

  it('reads a row the self-service page footer shares a line with', () => {
    const c = row('ABCD 20200');
    assert.equal(c?.title, 'Sample Methods');
    assert.equal(c?.grade, 'A');
    assert.equal(c?.credits, 3);
  });

  it('a title that cannot end where its line does goes on: a level word may start the next line, and a parenthesis two lines', () => {
    assert.equal(row('ABCD 60500')?.title, 'Sample Workshop for Graduate Assistants');
    assert.equal(row('ABCD 10100')?.title, 'Sample Seminar: Ideas in Motion: (A look at the sample in everyday life)');
    assert.equal(row('ABCD 63801')?.title, 'Sample Seminar I');
  });

  it('every printed total adds up — the Overall line counts the exam credit', () => {
    assert.deepEqual(totalsMismatchesOf(p), []);
  });
});

describe('the web transcript: transfer credit left out, and a term at another level (2026-12-09)', () => {
  const p = parseTranscript([
    ...HEAD,
    'TRANSFER CREDIT ACCEPTED BY INSTITUTION',
    '203100: Example State Univ',
    'Subject   Course   Title   Grade   Credit Hours   Quality Points R',
    'ABCD   19999   Sample Transferred Credit   TR   12.000   0.000',
    'Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    'Current Term   12.000   12.000   12.000   0.000   0.000   0.000',
    'INSTITUTION CREDIT',
    'Term: Spring Semester 2031',
    'College   Major   Academic Standing',
    'College of Engineering   Computer Science & Engineering   -',
    ...TABLE,
    'ABCD   60100   Main   GR   Sample Graduate Course   A   3.000   12.000',
    'Term Totals (Graduate) Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    'Current Term   3.000   3.000   3.000   3.000   12.000   4.000',
    'Cumulative   3.000   3.000   3.000   3.000   12.000   4.000',
    'Term: Spring Semester 2033',
    'College   Major   Academic Standing',
    'Sample College   Sample Major   -',
    ...TABLE,
    'ABCD   60200   Main   EM   Sample Course Taken Later   B   3.000   9.000',
    'Term Totals (Employee Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    'Non-Degree)',
    'Current Term   3.000   3.000   3.000   3.000   9.000   3.000',
    'Cumulative   3.000   3.000   3.000   3.000   9.000   3.000',
    'TRANSCRIPT TOTALS',
    'Transcript Totals   Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    '(Employee Non-',
    'Degree)',
    'Total Institution   3.000   3.000   3.000   3.000   9.000   3.000',
    'Overall   3.000   3.000   3.000   3.000   9.000   3.000',
    'Transcript Totals   Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    '(Graduate)',
    'Total Institution   3.000   3.000   3.000   3.000   12.000   4.000',
    'Overall   15.000   15.000   15.000   3.000   12.000   4.000',
  ]);

  it('the TR row is still left out with its note, and the Overall line that counts it adds up', () => {
    assert.ok(p.warnings.some((w) => w.includes('ABCD 19999 (TR')));
    assert.equal(p.courses.some((c) => c.courseId === 'ABCD 19999'), false);
    assert.deepEqual(p.skippedTransferCredits, [12]);
  });

  it('a term whose totals name another level ("Employee Non-Degree") keeps its row, outside the graduate sums', () => {
    assert.equal(p.courses.find((c) => c.courseId === 'ABCD 60200')?.grade, 'B');
    assert.equal(p.courses.find((c) => c.courseId === 'ABCD 60200')?.nonDegree, true, 'non-degree coursework (DGS 2026-12-09)');
    assert.equal(p.courses.find((c) => c.courseId === 'ABCD 60100')?.nonDegree, undefined);
    assert.deepEqual(p.uncheckedTerms, [{ season: 'spring', year: 2033 }]);
    assert.deepEqual(totalsMismatchesOf(p), []);
    assert.equal(p.printedTotals?.some((t) => t.earned === 3 && t.scope === 'overall' && t.level === undefined), false, 'the other level’s totals are not recorded');
  });
});

describe('two sources under one transfer heading (red-team RT-102)', () => {
  const COLUMNS = 'Subject   Course   Title   Grade   Credit Hours   Quality Points R';
  const UNIV = ['202410: Example Tech University', COLUMNS, 'ABCD   50450   Example Distributed Systems   A   3.000   12.000', 'Current Term   3.000   3.000   3.000   3.000   12.000   4.000'];
  const EXAM = ['APXX05152019: College Board', COLUMNS, 'EFGH   10310   Example Exam Physics   AD   4.000   0.000', 'Current Term   4.000   4.000   4.000   0.000   0.000   0.000'];
  const ND = ['INSTITUTION CREDIT', 'Term: Fall Semester 2026', ...TABLE, 'ABCD   60111   Main   GR   Example Algorithms   A   3.000   12.000'];
  const read = (blocks: string[]) =>
    parseTranscript([...HEAD, 'TRANSFER CREDIT ACCEPTED BY INSTITUTION', ...blocks, ...ND])
      .courses.filter((c) => c.origin === 'transfer')
      .map((c) => [c.courseId, c.institution, `${c.term.season} ${c.term.year}`, c.level ?? '-'].join(' | '));
  it('each source line opens its own block, in either order', () => {
    const univ = 'ABCD 50450 | Example Tech University | fall 2024 | -';
    const exam = 'EFGH 10310 | College Board | spring 2019 | undergraduate';
    assert.deepEqual(read([...UNIV, ...EXAM]), [univ, exam]);
    assert.deepEqual(read([...EXAM, ...UNIV]), [exam, univ]);
  });
  it('two periods of one university keep their own terms', () => {
    const later = ['202520: Example Tech University', COLUMNS, 'ABCD   50460   Example Networks   B   3.000   9.000', 'Current Term   3.000   3.000   3.000   3.000   9.000   3.000'];
    assert.deepEqual(read([...UNIV, ...later]), ['ABCD 50450 | Example Tech University | fall 2024 | -', 'ABCD 50460 | Example Tech University | spring 2026 | -']);
  });
});

// A printed page break inside a wrapped title (red-team RT-295, 2026-12-11):
// the browser's print footer (the page's address and "1/2") and the next
// page's header (the date and the page title) sit between a row and the rest
// of its title; the rest still joins the title. Invented lines.
describe('a wrapped title across a printed page break (RT-295)', () => {
  const FOOTER = 'https://inside.nd.edu/student/academic-transcript   1/2';
  const HEADER = '1/15/32, 10:02 AM   Academic Transcript';
  const term = (rows: string[]) =>
    parseTranscript([
      ...HEAD,
      'INSTITUTION CREDIT',
      'Term: Spring Semester 2032',
      'College   Major   Academic Standing',
      'Graduate School   Computer Science & Engineering   Good Standing',
      ...TABLE,
      ...rows,
      'Term Totals (Graduate)   Attempt Hours   Passed Hours   Earned Hours   GPA Hours   Quality Points   GPA',
    ]).courses.map((c) => `${c.courseId} ${c.title}`);
  it('the rest of the title after the footer and header joins it; the next row keeps its own', () => {
    assert.deepEqual(term(['ABCD 60802   Main   GR   Sample Topics in Graphs   A   3.000   12.000', 'ABCD 60657   Main   GR   Lantern Signal   A   3.000   12.000', FOOTER, HEADER, 'Processing', 'ABCD 60899   Main   GR   Sample Systems Seminar   B+   3.000   10.002']), [
      'ABCD 60802 Sample Topics in Graphs',
      'ABCD 60657 Lantern Signal Processing',
      'ABCD 60899 Sample Systems Seminar',
    ]);
  });
  it('a title ending on a joining word goes on past the break', () => {
    assert.deepEqual(term(['ABCD 60701   Main   GR   Tide Charts and   A   3.000   12.000', FOOTER, HEADER, 'Harbour Records']), ['ABCD 60701 Tide Charts and Harbour Records']);
  });
  it('a line between them that is not page furniture still closes the title', () => {
    assert.deepEqual(term(['ABCD 60657   Main   GR   Lantern Signal   A   3.000   12.000', 'Repeated course: counted once', 'Processing']), ['ABCD 60657 Lantern Signal']);
  });
});
