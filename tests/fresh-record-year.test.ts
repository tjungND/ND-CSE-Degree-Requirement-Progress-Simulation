// A fresh record's assumed entry term is the fall of Notre Dame's current
// year — the page's today, read from the site's own server in Notre Dame's
// zone (DECISIONS 2026-09-07) — never the device's calendar (red-team RT-309,
// 2026-12-10): a device east of Indiana at New Year, or one with a clock a year
// off, assumed the wrong fall, and every deadline counted from the entry moved
// a year later. The page passes the year (app.ts ndYear); the e2e checks it
// with the device clock a year ahead (drive-app checkFreshRecordYear).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { emptyStudent } from '../src/ui/state.ts';

describe('a fresh record’s assumed entry year (RT-309)', () => {
  it('is the fall of the year it is given, flagged assumed', () => {
    const s = emptyStudent(2026);
    assert.deepEqual(s.entryTerm, { season: 'fall', year: 2026 });
    assert.deepEqual(s.entryTermInferred, { how: 'assumed' });
  });
  it('no page code takes a year from the device’s calendar', () => {
    const dir = join(import.meta.dirname, '../src/ui');
    const offenders = readdirSync(dir).filter((f) => f.endsWith('.ts') && /new Date\(\)\.getFullYear\(\)/.test(readFileSync(join(dir, f), 'utf8')));
    assert.deepEqual(offenders, []);
  });
});
