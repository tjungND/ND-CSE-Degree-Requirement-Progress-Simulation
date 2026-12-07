// A graduate record that flows one code-less table down two columns (DGS
// 2026-12-06: "it shows the following warning, suggesting OCR. But the PDF
// has texts. It's just that courses don't have course numbers."): a header
// printed twice side by side, its GPA column named on a line of its own
// between the Chinese and the English header lines, each course a title line
// with its values ("<year> 秋" for the term, the exam date last), then its
// English title, the grade's English word after it where the grade is a word.
// Every run and line here is invented (CLAUDE.md: nothing from a transcript
// on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageLayout, type Run } from '../src/transcript/layout.ts';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const run = (x: number, y: number, text: string, width = text.length * 5): Run => ({ x, y, text, width });

/** One half of the header, from x0: Chinese line, GPA line, English line (its
 * last two words a unit lower, as a PDF may set them). */
const header = (x0: number): Run[] => [
  run(x0, 455, '课程名称', 40), run(x0 + 120, 455, '学分', 20), run(x0 + 152, 455, '成绩', 20), run(x0 + 208, 455, '课程学期', 40), run(x0 + 259, 455, '考核日期', 40),
  run(x0 + 180, 452, 'GPA', 20),
  run(x0 + 5, 447, 'Course', 29), run(x0 + 116, 447, 'Credit', 26), run(x0 + 153, 447, 'Score', 23), run(x0 + 216, 446, 'Term', 22), run(x0 + 250, 446, 'Date of Exam', 55),
];
/** A course: its title with the values on one line, its English line below. */
const course = (x0: number, y: number, title: string, credit: string, score: string, gpa: string, term: string, date: string, english: string[]): Run[] => [
  run(x0, y, title, title.length * 8), run(x0 + 121, y, credit), run(x0 + 157, y, score), run(x0 + 186, y, gpa), run(x0 + 217, y, term), run(x0 + 257, y, date),
  ...english.map((t, i) => run(i === 0 ? x0 : x0 + 230, y - 10, t)),
];

function page(): Run[] {
  return [
    run(300, 560, '示例研究生成绩单', 120),
    run(300, 545, 'Example Graduate Record of Study', 165),
    run(60, 520, 'Student No: 0000000000', 110), run(300, 520, 'Programme Length: 2 years', 140),
    ...header(123),
    ...header(507),
    run(181, 424, '示例类别 Sample Courses', 110),
    ...course(55, 406, '示例灯笼', '2.0', '84', '3.3', '2031 秋', '2032-01-10', ['Lantern Theory']),
    ...course(55, 380, '示例星图', '1.0', '良', '3.0', '2032 春', '2032-06-20', ['Star Charts', 'Fine']),
    ...course(55, 354, '示例航海', '2.0', '91', '4.0', '2032 秋', '2033-01-08', ['Readings in Harbour Signals']),
    ...course(439, 432, 'Kite Studies', '2.0', '中', '2.0', '2032 春', '2032-07-02', ['Medium']),
    run(547, 400, '示例环节 Required Components', 150),
    ...course(439, 380, '示例绳结', '0.0', '通过', '---', '/', '2033-04-07', ['Harbour Practice', 'Pass']),
    run(60, 300, '注：示例', 40), run(60, 290, 'Note: an invented key line', 130), run(60, 280, 'Operator: Sample   Print Date: Sample Day', 200),
  ];
}

describe('a code-less table down two columns under a doubled header (DGS 2026-12-06)', () => {
  const { lines } = pageLayout(page(), 842);
  it('reads the columns one after the other, the GPA column in each header', () => {
    assert.ok(lines.includes('Course   Credit   Score GPA   Term   Date of Exam'), lines.join('\n'));
    const leftLast = lines.indexOf('Readings in Harbour Signals');
    const rightFirst = lines.findIndex((l) => l.startsWith('Kite Studies'));
    assert.ok(leftLast >= 0 && rightFirst > leftLast, lines.join('\n'));
  });
  it('reads each course with its English title, its term from its own cell', () => {
    assert.deepEqual(parseExternalTranscript(lines).courses.map(rowOf), [
      ' | Lantern Theory | 2 | 84 | fall 2031',
      ' | Star Charts | 1 | 良 | spring 2032',
      ' | Readings in Harbour Signals | 2 | 91 | fall 2032',
      ' | Kite Studies | 2 | 中 | spring 2032',
      ' | Harbour Practice | 0 | 通过 | spring 2033',
    ]);
  });
});
