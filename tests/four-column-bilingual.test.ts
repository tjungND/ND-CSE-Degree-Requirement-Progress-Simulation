// A landscape Chinese bachelor's record of four independent columns (DGS
// 2026-12-05: "This transcript is recognized as an image too, because the
// courses don't have course numbers. Fix it."): one header row prints
// "Course   Credit   Score   GPA" (letter-spaced, "Co u rse   Cred it") once
// per column; each column runs top to bottom with its own semester headers —
// a Chinese line, then "2nd Academic Year ( Semester 3 )( <years> )" — and
// each course is a Chinese title line, then its English title with its
// values, or its values with the English title under them. The PDF's kerning
// sets a capital apart (as in "T ables"), and a lab grade prints a full-width minus.
// Every line and run below is invented in that shape — no line of a real
// transcript is here (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { repeatedHeaderColumns, type Run } from '../src/transcript/layout.ts';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

describe('repeatedHeaderColumns — one heading per column, three or more across', () => {
  const run = (text: string, x: number, y: number): Run => ({ text, x, y, width: text.length * 4 });
  const runs = [
    run('Name: Sample Student', 30, 520),
    ...[0, 1, 2, 3].flatMap((k) => [run('Course', 80 + 195 * k, 480), run('Credit', 150 + 195 * k, 480), run('GPA', 204 + 195 * k, 480)]),
    run('First column row', 30, 440), run('3.3', 205, 440),
    run('Second column row', 225, 440), run('4.0', 400, 440),
    run('Third column row', 420, 440),
    run('Fourth column row', 615, 440),
  ];
  it('reads the block above the header whole, then each column, its last values with it', () => {
    const columns = repeatedHeaderColumns(runs)!;
    assert.equal(columns.length, 5);
    assert.deepEqual(columns.map((c) => c.map((r) => r.text).filter((t) => !/^(?:Course|Credit|GPA)$/.test(t))), [
      ['Name: Sample Student'],
      ['First column row', '3.3'],
      ['Second column row', '4.0'],
      ['Third column row'],
      ['Fourth column row'],
    ]);
  });
  it('is no layout of its own for two groups (a side-by-side table)', () => {
    assert.equal(repeatedHeaderColumns(runs.filter((r) => r.x < 400)), undefined);
  });
});

describe('a column of bilingual blocks (DGS 2026-12-05)', () => {
  const COLUMN = [
    '示例大学成绩单',
    'Name: Sample Student   Page 1 of 1',
    '课程   学分   成绩   绩点',
    'Co u rse   Cred it   Sco re   GP A',
    '第一学年（2030-2031）第一学期',
    '1st Academic Year （ Semester 1 ）（ 2030-2031 ）',
    '示例蜂箱',
    'T he Keeping of Bees and Hives   3   82   3.0',
    '示例织造',
    '3   79   2.7',
    'Weaving Patterns and Looms',
    '示例灯笼',
    'Lantern making workshop II-2   1   B－   2.7',
    '示例航海',
    'A Survey of Harbour Signals and the Old Lighthouse Codes of   2   76   2.3',
    'Coastal Fishing Villages in Winter',
    '示例天文',
    '3   93   4.0',
    'Readings in Old Star Charts and Z odiac Lore from the',
    'T ables of Village Almanacs',
    '第二学年（2031-2032）第三学期',
    '2nd Academic Year （ Semester 3 ）（ 2031-2032 ）',
    '示例绳结',
    'Harbour rope work   1   A   4.0',
    ...Array<string>(6).fill('Issued by the registrar of the university.'),
  ];
  const parsed = parseExternalTranscript(COLUMN);
  it('reads each block’s English title and values under its semester — a third semester is the summer', () => {
    assert.deepEqual(parsed.courses.map(rowOf), [
      ' | The Keeping of Bees and Hives | 3 | 82 | fall 2030',
      ' | Weaving Patterns and Looms | 3 | 79 | fall 2030',
      ' | Lantern making workshop II-2 | 1 | B- | fall 2030',
      ' | A Survey of Harbour Signals and the Old Lighthouse Codes of Coastal Fishing Villages in Winter | 2 | 76 | fall 2030',
      ' | Readings in Old Star Charts and Zodiac Lore from the Tables of Village Almanacs | 3 | 93 | fall 2030',
      ' | Harbour rope work | 1 | A | summer 2032',
    ]);
  });
  it('names no university from a Chinese course title or an English one beside its values', () => {
    assert.equal(parsed.university, undefined);
  });
});

describe('a bilingual block whose values are not all between its titles (DGS 2026-12-09)', () => {
  // A pass/fail course prints its result in two lines — the Chinese word
  // level with the Chinese title (or just under it), the English word after
  // the English title — and its credits alone on the line between; a course
  // that carries no credits prints its score alone there. Every line is
  // invented in that shape.
  const HEAD = [
    '示例大学成绩单',
    'Name: Sample Student   Page 1 of 1',
    '课程   学分   成绩   绩点',
    'Co u rse   Cred it   Sco re   GP A',
    '第四学年（2033-2034）第一学期',
    '4th Academic Year （ Semester 1 ）（ 2033-2034 ）',
  ];
  const SAIL = ['示例风帆', 'Sail mending and rigging   2   78   3.0'];
  const SPRING = ['第四学年（2033-2034）第二学期', '4th Academic Year （ Semester 2 ）（ 2033-2034 ）'];
  const TAIL = Array<string>(6).fill('Issued by the registrar of the university.');
  const titles = (lines: string[]): string[] => parseExternalTranscript(lines).courses.map((c) => c.title ?? '');
  it('reads a pass split over the two title lines, and a score alone with its credits left blank', () => {
    const lines = [
      ...HEAD,
      ...SAIL,
      '示例潜水',
      '74',
      'Shallow-water diving',
      '示例瞭望',
      '1   95   4.3',
      'Watchkeeping from the masthead',
      ...SPRING,
      '示例海图   通过',
      '3',
      'harbour charts and soundings   pass',
      '示例码头值班2学分',
      '通过',
      '2',
      '2 credits of dockside duty   pass',
      '示例救生   不通过',
      '1',
      'Lifeboat drill   fail',
      '示例毕业航行',
      'Final Voyage (Logbook)   9   A   4.0',
      ...TAIL,
    ];
    assert.deepEqual(parseExternalTranscript(lines).courses.map(rowOf), [
      ' | Sail mending and rigging | 2 | 78 | fall 2033',
      ' | Shallow-water diving | ? | 74 | fall 2033',
      ' | Watchkeeping from the masthead | 1 | 95 | fall 2033',
      ' | harbour charts and soundings | 3 | S | spring 2034',
      ' | 2 credits of dockside duty | 2 | S | spring 2034',
      ' | Lifeboat drill | 1 | U | spring 2034',
      ' | Final Voyage (Logbook) | 9 | A | spring 2034',
    ]);
  });
  it('reads no row where the two words disagree, or the English word has no Chinese half', () => {
    assert.deepEqual(titles([...HEAD, ...SAIL, '示例海图   通过', '3', 'harbour charts and soundings   fail', ...TAIL]), ['Sail mending and rigging']);
    assert.deepEqual(titles([...HEAD, ...SAIL, '示例海图', '3', 'harbour charts and soundings   pass', ...TAIL]), ['Sail mending and rigging']);
  });
  it('never guesses a lone value of 30 or under: credits or a score, the text cannot say', () => {
    assert.deepEqual(titles([...HEAD, ...SAIL, '示例潜水', '8', 'Shallow-water diving', ...TAIL]), ['Sail mending and rigging']);
  });
  it('reads a score alone only once a row has shown the record’s credits — all 30 or under', () => {
    assert.deepEqual(titles([...HEAD, '示例潜水', '74', 'Shallow-water diving', ...SAIL, ...TAIL]), ['Sail mending and rigging']);
    assert.deepEqual(titles([...HEAD, '示例远航', 'Ocean passage   45   A   4.0', '示例潜水', '74', 'Shallow-water diving', ...TAIL]), ['Ocean passage']);
  });
});
