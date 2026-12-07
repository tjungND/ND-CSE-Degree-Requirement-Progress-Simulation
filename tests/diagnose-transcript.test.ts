// `npm run diagnose` — the shapes-only report the DGS can run on a transcript
// from anywhere (FERPA: it prints shapes, never text) — must keep running. It
// imports the app's own modules, so removing an export it reads breaks it with
// no other test failing (2026-12-06: the unfinished-bachelor's check, removed
// on 2026-12-05, left it throwing). Run on an invented fixture.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('npm run diagnose', () => {
  it('runs to the end on a transcript PDF and prints shapes', () => {
    const out = execFileSync(process.execPath, [join(root, 'scripts', 'diagnose-transcript.mjs'), join(root, 'tests', 'fixtures', 'external-transcript.pdf')], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.match(out, /course rows accepted: \d+/);
    assert.match(out, /Previous Undergraduate import: the preview opens with the \d+ rows read/);
  });
});
