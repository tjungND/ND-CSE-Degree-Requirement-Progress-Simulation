// The loading card's failure advice (red-team RT-077, RT-080, 2026-12-11): the blocked-network
// text only when nothing came from Google, and no ✓ on a connection that never sent a byte.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { failureAdvice } from '../src/ui/load-advice.ts';

describe('failureAdvice', () => {
  it('one tab failing while the others arrived: not a blocked network — reload first (RT-077)', () => {
    for (const kind of ['timeout', 'unreachable'] as const) {
      assert.deepEqual(failureAdvice({ kind, retryable: true, clockSource: 'server', tabsArrived: 4 }), { blocked: false, reloadFirst: true, connectFailed: false }, kind);
    }
  });
  it('nothing from Google while this site answered: blocked — the saved copy first (review R-29)', () => {
    for (const kind of ['timeout', 'unreachable'] as const) {
      assert.deepEqual(failureAdvice({ kind, retryable: true, clockSource: 'server', tabsArrived: 0 }), { blocked: true, reloadFirst: false, connectFailed: true }, kind);
    }
  });
  it('nothing from Google and this site did not answer either: a broken connection — reload first', () => {
    assert.deepEqual(failureAdvice({ kind: 'timeout', retryable: true, clockSource: 'device', tabsArrived: 0 }), { blocked: false, reloadFirst: true, connectFailed: true });
  });
  it('Google answered with an error or an empty tab: connected, not blocked (RT-080)', () => {
    assert.deepEqual(failureAdvice({ kind: 'http', retryable: true, clockSource: 'server', tabsArrived: 0 }), { blocked: false, reloadFirst: true, connectFailed: false });
    assert.deepEqual(failureAdvice({ kind: 'http', retryable: false, clockSource: 'server', tabsArrived: 0 }), { blocked: false, reloadFirst: false, connectFailed: false });
    assert.deepEqual(failureAdvice({ kind: 'empty', retryable: false, clockSource: 'server', tabsArrived: 3 }), { blocked: false, reloadFirst: false, connectFailed: false });
  });
});
