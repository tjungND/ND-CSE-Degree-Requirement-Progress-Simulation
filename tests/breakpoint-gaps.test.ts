// One question per breakpoint (red-team RT-232, 2026-12-11). A wide rule written
// as (min-width: N+1 px) beside a narrow one at (max-width: N px) leaves a sliver
// between N and N+1 CSS px — zoomed windows reach it — where neither applies:
// courses.html drew both schedule folds closed with their summaries hidden. The
// wide side is written `not all and (max-width: N px)` instead, in the stylesheets
// and in the scripts' matchMedia.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';

const files = [
  ...readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.css')).map((f) => `src/${f}`),
  ...readdirSync(new URL('../src/ui/', import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => `src/ui/${f}`),
];

describe('no breakpoint leaves a 1 px gap (red-team RT-232)', () => {
  it('no (min-width: N+1px) where (max-width: Npx) is also used', () => {
    const text = files.map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
    const maxes = new Set([...text.matchAll(/max-width:\s*(\d+)px/g)].map((m) => Number(m[1])));
    const gaps = [...text.matchAll(/min-width:\s*(\d+)px/g)].map((m) => Number(m[1])).filter((n) => maxes.has(n - 1));
    assert.deepEqual([...new Set(gaps)], []);
  });
});
