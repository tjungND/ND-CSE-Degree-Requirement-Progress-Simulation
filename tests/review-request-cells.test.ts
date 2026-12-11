// The review request's paste-ready rows for the rules sheet (red-team RT-194,
// 2026-12-10): a cell holding a tab or a line break gave its row extra cells
// or a row the record does not hold; the citation and OCE passes rewrote a
// title inside a row ("(§5.2)" → "(CSE §5.2)"), and course_title is part of
// the match; a cell starting with "=", "+", "-" or "@" reached the sheet as a
// formula. Invented courses.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { labelCitations } from '../src/ui/citations.ts';
import { buildCombinedReviewRequest } from '../src/ui/review-request.ts';
import { withVerbatim } from '../src/ui/first-mention.ts';

const ext = (courseId: string, title: string, institution = 'Fictive State College') => ({
  institution,
  courseId,
  title,
  credits: 3,
  grade: 'A',
  termText: 'Fall 2023',
  slotLabel: 'Previous Master’s Transcript',
  reason: 'not yet reviewed by the DGS',
  unlisted: true,
});
const rowsOf = (text: string, intro: string): string[] => {
  const block = text.split(`${intro}\n\n`)[1] ?? '';
  return block.split('\n\n')[0]!.split('\n').filter((l) => l !== '');
};
const EXT = 'Rows for the rules sheet — ExternalCourses tab:';

describe('a paste-ready row has its tab’s columns and the record’s own text (RT-194)', () => {
  it('a tab or line break inside a cell becomes a space', () => {
    const built = buildCombinedReviewRequest({ priorStudy: 'None', nd: [], external: [ext('QX 4410', 'Data\tWrangling\tyes\tyes\nQX 9999\tPhantom row')] });
    const rows = rowsOf(built.text, EXT);
    assert.equal(rows.length, 1, JSON.stringify(rows));
    assert.deepEqual(rows[0]!.split('\t'), ['Fictive State College', 'QX 4410', 'Data Wrangling yes yes QX 9999 Phantom row']);
    assert.match(built.html, /<td>Data Wrangling yes yes QX 9999 Phantom row<\/td>/);
  });
  it('the citation and OCE passes leave a row as it is', () => {
    const title = 'Readings on (§5.2) Policy and the Oral Candidacy Exam (OCE)';
    const built = buildCombinedReviewRequest({ priorStudy: 'None', nd: [], external: [ext('QX 5150', title), ext('QX 5151', 'Another Oral Candidacy Exam (OCE) Seminar')] });
    // The copy dialog labels citations outside the rows it is given verbatim.
    const text = withVerbatim(built.text, built.verbatim, labelCitations);
    const html = withVerbatim(built.html, built.verbatim, labelCitations);
    const rows = rowsOf(text, EXT);
    assert.ok(rows.includes(`Fictive State College\tQX 5150\t${title}`), JSON.stringify(rows));
    assert.ok(rows.includes('Fictive State College\tQX 5151\tAnother Oral Candidacy Exam (OCE) Seminar'), JSON.stringify(rows));
    assert.ok(html.includes(`<td>${title}</td>`), 'the HTML cell is unchanged');
  });
  it('a cell starting with “=”, “+”, “-” or “@” is not pasted: the row is listed to type in', () => {
    const built = buildCombinedReviewRequest({ priorStudy: 'None', nd: [], external: [ext('QX 77', '=2*21'), ext('+QX 12', '@SUM(4,5) Graph Theory'), ext('QX 78', 'Plain Title', '-Minus Institute of Nothing'), ext('QX 79', 'Safe Title')] });
    const rows = rowsOf(built.text, EXT);
    assert.deepEqual(rows, ['Fictive State College\tQX 79\tSafe Title']);
    assert.match(built.text, /Type these rows in by hand — a cell starts with “=”, “\+”, “-” or “@”, which the sheet would read as a formula:\n- Fictive State College \| QX 77 \| =2\*21\n- Fictive State College \| \+QX 12 \| @SUM\(4,5\) Graph Theory\n- -Minus Institute of Nothing \| QX 78 \| Plain Title\n/);
    // The paste table holds only the safe row; the course details below (for reading) still show every course.
    const pasteTable = built.html.split(`<p>${EXT}</p>`)[1]!.split('</table>')[0]!;
    assert.equal(pasteTable, '<table border="1" cellspacing="0" cellpadding="4"><tr><td>Fictive State College</td><td>QX 79</td><td>Safe Title</td></tr>');
    assert.match(built.html, /<ul><li>Fictive State College \| QX 77 \| =2\*21<\/li>/);
  });
  it('a course with no number is still pasted as N/A', () => {
    const built = buildCombinedReviewRequest({ priorStudy: 'None', nd: [], external: [ext('', 'Numberless Seminar')] });
    assert.deepEqual(rowsOf(built.text, EXT), ['Fictive State College\tN/A\tNumberless Seminar']);
  });
});
