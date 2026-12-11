// Why the OCR engine did not start (red-team RT-120, 2026-12-11): a file that
// did not arrive is told from a browser that cannot run the engine.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { forgetCachedOcrModel, isOcrDownloadError, OCR_DOWNLOAD_ERROR, ocrDownloadError, wasmSimdSupported } from '../src/transcript/ocr-start.ts';

describe('OCR start failures (RT-120)', () => {
  it('a start failure is marked by name, whatever the browser said', () => {
    for (const cause of ["NetworkError: Failed to execute 'importScripts' on 'WorkerGlobalScope'", new TypeError('Failed to fetch dynamically imported module'), undefined]) {
      const err = ocrDownloadError(cause);
      assert.equal(err.name, OCR_DOWNLOAD_ERROR);
      assert.equal(isOcrDownloadError(err), true);
    }
  });
  it('any other error is not a download failure', () => {
    assert.equal(isOcrDownloadError(new Error('WebAssembly cannot run on this page')), false);
    assert.equal(isOcrDownloadError('OcrDownloadError'), false);
    assert.equal(isOcrDownloadError(null), false);
  });
  it('the SIMD probe validates where WebAssembly SIMD runs (node has it), and a refusing validate means no SIMD', () => {
    assert.equal(wasmSimdSupported(), true);
    const validate = WebAssembly.validate;
    try {
      WebAssembly.validate = () => false;
      assert.equal(wasmSimdSupported(), false);
      WebAssembly.validate = () => {
        throw new Error('refused');
      };
      assert.equal(wasmSimdSupported(), false);
    } finally {
      WebAssembly.validate = validate;
    }
  });
});

describe('the model an earlier build kept (RT-294)', () => {
  it('with no IndexedDB there is nothing to forget, and nothing throws', () => {
    assert.equal(typeof indexedDB, 'undefined');
    assert.doesNotThrow(() => forgetCachedOcrModel());
  });
});
