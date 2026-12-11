// A preview row's Credits box (red-team RT-123, 2026-12-11): a typed 0 is kept
// — a 0-credit course is allowed and asked about at Add (DGS 2026-09-11) — and
// a blank box is "not filled in yet", which holds Add up (U1).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { previewCreditsKept } from '../src/ui/external-upload.ts';

describe('what a preview row’s Credits box keeps (RT-123)', () => {
  it('keeps 0 and every value within the bound one course may carry', () => {
    for (const [typed, kept] of [['0', 0], ['0.0', 0], ['0.5', 0.5], ['3', 3], ['15', 15]] as const) assert.equal(previewCreditsKept(typed), kept, typed);
    assert.ok(Object.is(previewCreditsKept('-0'), 0), 'a typed -0 is kept as 0');
  });
  it('keeps nothing for a blank box, a value outside the bound, or no number', () => {
    for (const typed of ['', '  ', '-1', '15.5', '30', 'abc']) assert.equal(previewCreditsKept(typed), undefined, typed);
  });
  it('a previous university’s row keeps its printed figure up to 120; a Notre Dame row keeps 15 (RT-310, Q2)', () => {
    for (const [typed, kept] of [['20', 20], ['30', 30], ['120', 120]] as const) assert.equal(previewCreditsKept(typed, 'Lakeshore Institute of Science'), kept, typed);
    for (const typed of ['121', '-1', 'abc']) assert.equal(previewCreditsKept(typed, 'Lakeshore Institute of Science'), undefined, typed);
    assert.equal(previewCreditsKept('20', 'University of Notre Dame'), undefined);
    assert.equal(previewCreditsKept('15', 'University of Notre Dame'), 15);
  });
});
