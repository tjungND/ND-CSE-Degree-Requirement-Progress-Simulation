// src/transcript/ocr-clean.ts on invented pixel pages (2026-12-09): what a
// scan's page loses before its second OCR reading, and what it keeps.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cleanScanImage, withoutRuleMarks } from '../src/transcript/ocr-clean.ts';

function page(width: number, height: number): Uint8ClampedArray {
  return new Uint8ClampedArray(width * height * 4).fill(255);
}
function paint(d: Uint8ClampedArray, width: number, x0: number, y0: number, w: number, h: number, rgb: [number, number, number]): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) d.set([...rgb, 255], (y * width + x) * 4);
}
const at = (d: Uint8ClampedArray, width: number, x: number, y: number): number[] => [...d.slice((y * width + x) * 4, (y * width + x) * 4 + 3)];
/** Glyph-sized marks in rows, as a table's text would sit. */
function glyphs(d: Uint8ClampedArray, width: number, rgb: [number, number, number]): void {
  for (let row = 0; row < 6; row++) for (let k = 0; k < 20; k++) paint(d, width, 20 + k * 18, 30 + row * 45, 6, 14, rgb);
}

describe('cleanScanImage', () => {
  const W = 420;
  const H = 320;
  it('takes out a grid’s ruling lines and keeps the glyphs beside them', () => {
    const d = page(W, H);
    glyphs(d, W, [20, 20, 20]);
    for (const y of [20, 65, 110]) paint(d, W, 0, y, W, 1, [30, 30, 30]);
    for (const x of [10, 200, 400]) paint(d, W, x, 0, 2, H, [30, 30, 30]);
    const report = cleanScanImage(d, W, H);
    assert.deepEqual(at(d, W, 300, 65), [255, 255, 255], 'a row rule');
    assert.deepEqual(at(d, W, 200, 150), [255, 255, 255], 'a column rule');
    assert.deepEqual(at(d, W, 22, 35), [20, 20, 20], 'a glyph');
    assert.ok(report.horizontalRules >= 3 && report.verticalRules >= 3);
  });
  it('leaves a thick filled bar, which no rule is', () => {
    const d = page(W, H);
    glyphs(d, W, [20, 20, 20]);
    paint(d, W, 0, 290, W, 12, [10, 10, 10]);
    cleanScanImage(d, W, H);
    assert.deepEqual(at(d, W, 200, 295), [10, 10, 10]);
  });
  it('turns a coloured stamp to paper and keeps dark coloured print', () => {
    const d = page(W, H);
    glyphs(d, W, [20, 30, 90]);
    paint(d, W, 300, 250, 60, 40, [200, 40, 40]);
    const report = cleanScanImage(d, W, H);
    assert.deepEqual(at(d, W, 320, 260), [255, 255, 255]);
    assert.deepEqual(at(d, W, 22, 35), [20, 30, 90]);
    assert.ok(report.coloured >= 60 * 40);
  });
  it('darkInkOnly: a security pattern lighter than the black text goes, whatever its colour', () => {
    const d = page(W, H);
    glyphs(d, W, [15, 15, 15]);
    for (let y = 0; y < H; y += 3) paint(d, W, 0, y, W, 1, [140, 150, 140]);
    cleanScanImage(d, W, H, { darkInkOnly: true });
    assert.deepEqual(at(d, W, 5, 3), [255, 255, 255]);
    assert.deepEqual(at(d, W, 22, 35), [15, 15, 15]);
  });
  it('turns a light grey watermark to paper on a page with dark ink — never on a faint page', () => {
    const d = page(W, H);
    glyphs(d, W, [15, 15, 15]);
    paint(d, W, 150, 100, 120, 120, [210, 210, 210]);
    assert.ok(cleanScanImage(d, W, H).light > 0);
    assert.deepEqual(at(d, W, 160, 105), [255, 255, 255]);
    const faint = page(W, H);
    glyphs(faint, W, [205, 205, 205]);
    assert.equal(cleanScanImage(faint, W, H).light, 0);
    assert.deepEqual(at(faint, W, 22, 35), [205, 205, 205], 'the faint print stays');
  });
});

describe('withoutRuleMarks — a ruled page’s lines after its rules were taken out', () => {
  it('drops the marks the rules left, alone, between two cells or at a cell’s edge', () => {
    assert.equal(withoutRuleMarks('| Sample Course   |   RC   4   | | 97 |'), 'Sample Course   RC   4   97');
    assert.equal(withoutRuleMarks('|Course   Category Credit|Score|'), 'Course   Category Credit   Score');
    assert.equal(withoutRuleMarks('Sample Theory Course   Rc 1   [89]!'), 'Sample Theory Course   Rc 1   89');
  });
  it('keeps the brackets and dots of a title', () => {
    assert.equal(withoutRuleMarks('A.I. Sample Fundamentals (I)   3.00   A-'), 'A.I. Sample Fundamentals (I)   3.00   A-');
  });
});
