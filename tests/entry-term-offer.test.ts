// The Notre Dame preview's entry-term line (DGS 2026-09-22, row 550; red-team
// RT-293, 2026-12-11): no "Replace … with this transcript’s reading" when the
// reading is the term the student set or confirmed.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { entryTermOffer } from '../src/ui/nd-upload.ts';

const fall2025 = { season: 'fall', year: 2025 } as const;
const fall2026 = { season: 'fall', year: 2026 } as const;

describe('which entry-term line a Notre Dame import offers (RT-293)', () => {
  it('the student’s own term, read the same: no line', () => {
    assert.equal(entryTermOffer({ entryTerm: fall2025 }, fall2025), undefined);
  });
  it('the student’s own term, read differently: the unticked “Replace …” line (row 550)', () => {
    assert.equal(entryTermOffer({ entryTerm: fall2025 }, fall2026), 'replace');
  });
  it('a term the app assumed or read: the ticked “looks like” line, even when the reading is the same', () => {
    assert.equal(entryTermOffer({ entryTerm: fall2025, entryTermInferred: { how: 'the first graduate-level term on your transcript' } }, fall2025), 'looks-like');
    assert.equal(entryTermOffer({ entryTerm: fall2025, entryTermInferred: { how: 'assumed' } }, fall2026), 'looks-like');
  });
});
