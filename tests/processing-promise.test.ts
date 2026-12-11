// No sentence names a processing request the Grad Admin card does not offer
// (red-team RT-040, 2026-12-10; DECISIONS 2026-10-15: only a major event makes
// a request). The all-met line under the dial said "send the processing
// request before you file" beside a card of 0 items and an inactive button.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { allMetSubline } from '../src/ui/report.ts';

describe('the all-met line asks for the request only when it has an item (RT-040)', () => {
  it('an item to process: the instruction', () => {
    assert.equal(allMetSubline(1), 'All automatic checks pass — the DGS still confirms eligibility, and the Grad Admin processes it: send the processing request before you file.');
  });
  it('nothing to process, or nothing known: no request named', () => {
    assert.equal(allMetSubline(0), 'All automatic checks pass — the DGS still confirms eligibility.');
    assert.equal(allMetSubline(undefined), 'All automatic checks pass — the DGS still confirms eligibility.');
  });
});
