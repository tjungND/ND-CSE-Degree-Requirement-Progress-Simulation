// The saved copy's day is Notre Dame's everywhere it is printed (red-team RT-171,
// 2026-12-11): a copy synced at 03:46 UTC on 9 December was saved on 8 December at
// Notre Dame, which is what the loading card's button and the masthead say. The
// self-check's banner (src/ui/page-frame.ts snapshotBanner — DOM, so its source is
// read here; the e2e reads the banner itself) and the DGS diagnostics warning
// printed the UTC day.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { noteNewerSheet } from '../src/data/load.ts';
import type { Rules } from '../src/data/types.ts';

describe('the saved copy is dated by Notre Dame’s day (red-team RT-171)', () => {
  it('the “live sheet differs” warning names 8 December for a copy synced at 03:46 UTC on 9 December', () => {
    const rules = { issues: [], rulesDate: { kind: 'after', at: '2026-12-09T03:46:52.879Z' } } as unknown as Rules;
    noteNewerSheet(rules);
    assert.equal(rules.issues.length, 1);
    assert.match(rules.issues[0]!.message, /the copy saved in the app on 2026-12-08, so/);
  });

  it('the saved-copy banner takes Notre Dame’s day, not the UTC slice', () => {
    const src = readFileSync(new URL('../src/ui/page-frame.ts', import.meta.url), 'utf8');
    const banner = src.slice(src.indexOf('export function snapshotBanner'), src.indexOf('export function snapshotBanner') + 900);
    assert.match(banner, /const date = ndDateOnly\(syncedAt\);/);
    assert.doesNotMatch(banner, /syncedAt\.slice\(0, 10\)/);
  });
});
