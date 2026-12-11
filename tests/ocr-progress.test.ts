// The OCR progress line while the engine starts and while it reads a page
// (red-team RT-119, 2026-12-11): the start-up label only during the start.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { startupProgress } from '../src/transcript/ocr-lines.ts';

type OcrProgress = { label: string; percent: number };

describe('the OCR start-up label (RT-119)', () => {
  it('speaks while the engine starts, and not once it has started', () => {
    const shown: OcrProgress[] = [];
    let started = false;
    const log = startupProgress((p) => shown.push(p), () => started);
    log({ status: 'loading tesseract core', progress: 0.5 });
    log({ status: 'loading language traineddata', progress: 0.25 });
    log({ status: 'loaded language traineddata', progress: 1 });
    started = true;
    log({ status: 'recognizing text', progress: 0.4 });
    log({ status: 'loading language traineddata', progress: 0.3 });
    assert.deepEqual(shown, [
      { label: 'Starting the text reader (first time downloads ~7 MB)', percent: 50 },
      { label: 'Starting the text reader (first time downloads ~7 MB)', percent: 25 },
    ]);
  });

  it('never labels a page’s reading as the start', () => {
    const shown: OcrProgress[] = [];
    const log = startupProgress((p) => shown.push(p), () => false);
    log({ status: 'recognizing text', progress: 0.5 });
    assert.deepEqual(shown, []);
  });
});
