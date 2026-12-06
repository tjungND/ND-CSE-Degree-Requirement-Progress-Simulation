// A Chinese bachelor's record of three-line bilingual rows under year bands
// (DGS 2026-12-05: "The attached transcript is read as an unfinished BS"):
// each course is the code and its Chinese title, then the credits and score,
// then the English title; two columns of such rows share each year band's
// baselines under an "Academic Year" header printed in the left column only.
// Every line and run below is invented in that layout — no line of a real
// transcript is here (FERPA; tests/README.md).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { groupLineRuns, yearBands, type Run } from '../src/transcript/layout.ts';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

describe('three-line bilingual rows (DGS 2026-12-05)', () => {
  const RECORD = [
    'Academic Transcript',
    'Course Title   Credit Score',
    'Academic Year 2030-2031',
    'SAMP000111 示例课程',
    '2.0   91.5',
    'Sample Theory',
    'SAMP0300   示例 1',
    '4.5   88',
    'Invented Studies 1',
    'SAMP022615 示例竞赛——设计',
    'Example Competition: From Plan to Product   2.0   90',
    '示例思想概论',
    'SAMP001011',
    'Introduction to an Invented and Imaginary System of Pretend Studies with Sample   3.0   76',
    'Characteristics',
    'SAMP2421   数值',
    '3.0   95',
    'Pretend Computation: Part One',
  ];
  it('takes each row’s English title from under its values, a number in the Chinese title as the title’s', () => {
    assert.deepEqual(parseExternalTranscript(RECORD).courses.map(rowOf), [
      'SAMP 000111 | Sample Theory | 2 | 91.5 | fall 2030',
      'SAMP 0300 | Invented Studies 1 | 4.5 | 88 | fall 2030',
      'SAMP 022615 | Example Competition: From Plan to Product | 2 | 90 | fall 2030',
      'SAMP 001011 | Introduction to an Invented and Imaginary System of Pretend Studies with Sample Characteristics | 3 | 76 | fall 2030',
      'SAMP 2421 | Pretend Computation: Part One | 3 | 95 | fall 2030',
    ]);
  });
});

describe('yearBands — two columns that are one table under year headers', () => {
  const run = (text: string, x: number, y: number): Run => ({ text, x, y, width: text.length * 4 });
  const lines = (runs: Run[]) => groupLineRuns(runs);
  const left = [run('Academic Year 2030-2031', 40, 700), run('SAMP0001 Left One', 40, 680), run('SAMP0002 Left Two', 40, 660), run('Academic Year 2031-2032', 40, 600), run('SAMP0003 Left Three', 40, 580)];
  const right = [run('SAMP0101 Right One', 300, 680), run('SAMP0102 Right Two', 300, 660), run('SAMP0103 Right Three', 300, 640), run('SAMP0104 Right Four', 300, 580), run('SAMP0105 Right Five', 300, 560)];
  it('reads band by band: each year’s left rows, then its right rows', () => {
    assert.deepEqual(yearBands(lines(left), lines(right))?.map((l) => l.text), [
      'Academic Year 2030-2031', 'SAMP0001 Left One', 'SAMP0002 Left Two', 'SAMP0101 Right One', 'SAMP0102 Right Two', 'SAMP0103 Right Three',
      'Academic Year 2031-2032', 'SAMP0003 Left Three', 'SAMP0104 Right Four', 'SAMP0105 Right Five',
    ]);
  });
  it('leaves two independent columns alone: a year in the right column, or text beside a left header', () => {
    assert.equal(yearBands(lines(left), lines([...right, run('Fall 2031', 300, 620)])), undefined);
    assert.equal(yearBands(lines(left), lines([...right, run('SAMP0100 Beside', 300, 700), run('SAMP0106 Beside', 300, 600)])), undefined);
  });
});
