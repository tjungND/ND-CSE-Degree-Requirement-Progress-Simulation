// A scanned page whose ruled lines cut it into course tables side by side is
// read part by part (DGS 2026-12-07: a 150-dpi scan with three tables to a
// page read no course at all — read as one page, the engine strung each row
// across the three tables). `ruledPanelRegions` finds the parts from the
// page's pixels; `ocrRegionsLayout` lays each part out on its own and puts the
// lines together in reading order. The pages here are drawn in memory: white,
// with black ruled lines where each case puts them — no scan of anything.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lineGeometry, ocrRegionsLayout, ruledPanelRegions, type OcrBlockLike } from '../src/transcript/ocr-lines.ts';

const W = 1000;
const H = 800;
/** A white page with 2-px black vertical lines at `xs`, from `top` to `bottom`
 * (each line's own extent when given), and any extra marks. */
function page(rules: (number | { x: number; top: number; bottom: number })[], { top = 200, bottom = 700, gapAt }: { top?: number; bottom?: number; gapAt?: number } = {}): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4).fill(255);
  for (const rule of rules) {
    const { x, top: t, bottom: b } = typeof rule === 'number' ? { x: rule, top, bottom } : rule;
    for (let y = t; y <= b; y++) {
      if (gapAt !== undefined && y >= gapAt && y < gapAt + 3) continue; // a scan's dropout
      for (const xx of [x, x + 1]) {
        const i = (y * W + xx) * 4;
        px[i] = px[i + 1] = px[i + 2] = 0;
      }
    }
  }
  return px;
}

describe('ruledPanelRegions: the parts of a page with tables side by side (DGS 2026-12-07)', () => {
  it('three tables in a frame: the strip above, each table a few pixels inside its lines, the strip below', () => {
    assert.deepEqual(ruledPanelRegions(page([50, 350, 650, 948]), W, H), [
      { x0: 0, y0: 0, x1: W, y1: 200 },
      { x0: 55, y0: 200, x1: 347, y1: 701 },
      { x0: 355, y0: 200, x1: 647, y1: 701 },
      { x0: 655, y0: 200, x1: 945, y1: 701 },
      { x0: 0, y0: 701, x1: W, y1: H },
    ]);
  });
  it('two tables, and a frame whose outer lines run longer than the line between them', () => {
    const regions = ruledPanelRegions(page([{ x: 50, top: 150, bottom: 760 }, 500, { x: 948, top: 150, bottom: 760 }]), W, H);
    assert.equal(regions?.length, 4);
    assert.deepEqual(regions?.slice(1, 3).map((r) => [r.x0, r.x1, r.y0, r.y1]), [[55, 497, 200, 701], [505, 945, 200, 701]]);
  });
  it('a ruled line with a scan’s dropout in it is still one line', () => {
    assert.equal(ruledPanelRegions(page([50, 350, 650, 948], { gapAt: 400 }), W, H)?.length, 5);
  });
  it('a page read whole: no lines, a frame alone, one line down the middle', () => {
    assert.equal(ruledPanelRegions(page([]), W, H), undefined);
    assert.equal(ruledPanelRegions(page([50, 948]), W, H), undefined);
    assert.equal(ruledPanelRegions(page([500]), W, H), undefined);
  });
  it('a page read whole: a grid’s ruled columns — a wide title column and narrow value columns', () => {
    assert.equal(ruledPanelRegions(page([50, 600, 700, 800, 948]), W, H), undefined);
  });
  it('a page read whole: tables of unequal widths, or tables that do not line up', () => {
    assert.equal(ruledPanelRegions(page([50, 300, 948]), W, H), undefined);
    assert.equal(ruledPanelRegions(page([50, { x: 350, top: 200, bottom: 700 }, { x: 650, top: 420, bottom: 700 }, 948]), W, H), undefined);
  });
  it('a page read whole: lines shorter than a quarter of the page (a box, a barcode)', () => {
    assert.equal(ruledPanelRegions(page([50, 350, 650, 948], { top: 300, bottom: 450 }), W, H), undefined);
  });
  it('a page read whole: a dark band wider than a ruled line (a photocopy’s edge)', () => {
    const px = page([350, 650]);
    for (let y = 0; y < H; y++) for (let x = 0; x < 40; x++) px.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 3);
    assert.equal(ruledPanelRegions(px, W, H), undefined);
  });
});

describe('ocrRegionsLayout: the parts laid out one by one, in the order given', () => {
  /** The engine's reading of one word on one line, in its part's pixels. */
  const word = (text: string, x0: number, y0: number): OcrBlockLike[] => [
    { paragraphs: [{ lines: [{ text, confidence: 91, bbox: { x0, y0, x1: x0 + 120, y1: y0 + 20 }, baseline: { x0, y0: y0 + 18, x1: x0 + 120, y1: y0 + 18 }, words: [{ text, confidence: 91, bbox: { x0, y0, x1: x0 + 120, y1: y0 + 20 } }] }] }] },
  ];
  it('each line’s box moves from its part’s pixels to the page’s', () => {
    const read = ocrRegionsLayout(
      [
        { region: { x0: 0, y0: 0, x1: 1000, y1: 200 }, blocks: word('Heading', 400, 50) },
        { region: { x0: 55, y0: 200, x1: 347, y1: 701 }, blocks: word('Leftmost', 10, 30) },
        { region: { x0: 355, y0: 200, x1: 647, y1: 701 }, blocks: word('Middle', 10, 30) },
      ],
      3,
    );
    assert.deepEqual(
      read.lines.map((l) => [l.text, l.box?.x0, l.box?.y0]),
      [['Heading', 400, 50], ['Leftmost', 65, 230], ['Middle', 365, 230]],
    );
    // …and so does each run's place across the page (DGS 2026-12-09), with
    // the line's page geometry for the parser.
    assert.deepEqual(read.lines.map((l) => l.runs), [[{ text: 'Heading', x0: 400, x1: 520 }], [{ text: 'Leftmost', x0: 65, x1: 185 }], [{ text: 'Middle', x0: 365, x1: 485 }]]);
    assert.deepEqual(lineGeometry([{ ...read.lines[1]!, page: 2 }, { text: '', confidence: 100 }]), [{ page: 2, runs: [{ text: 'Leftmost', x0: 65, x1: 185 }], top: 230, bottom: 250 }, undefined]);
  });
});
