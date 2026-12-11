// RT-158 (red-team 2026-12-10): a tab left open must never write its older
// copy over a record another tab of the same browser changed since. The page
// has no node-side DOM, so these read app.ts's source, as simulation.test.ts
// does for the mode; scripts/e2e/drive-app.mjs (checkStaleTab) drives two real
// tabs of one browser.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const src = readFileSync(new URL('../src/ui/app.ts', import.meta.url), 'utf8');
/** The text of one function or arrow, from its head to the first `close` after it. */
const bodyOf = (head: string, close: string): string => {
  const start = src.indexOf(head);
  assert.ok(start >= 0, `app.ts has ${head}`);
  const end = src.indexOf(close, start);
  assert.ok(end > start, `…and it closes with ${JSON.stringify(close)}`);
  return src.slice(start, end);
};

describe('a page whose record another tab changed saves nothing (RT-158)', () => {
  it('persist() writes only while the stored record is what this page last read or wrote, and remembers what it wrote', () => {
    const body = bodyOf('const persist = (): void => {', '\n  };');
    const gate = body.indexOf('if (!mayWrite()) return;');
    assert.ok(gate >= 0, 'persist() asks mayWrite() first');
    assert.ok(gate < body.indexOf('saveSimulation(') && gate < body.indexOf('saveLocal('), 'before either save');
    assert.ok(body.trimEnd().endsWith('rememberStored();'), 'and records what it wrote last');
  });

  it('mayWrite() compares both keys with what this page knows, and a difference puts the page out of date', () => {
    const body = bodyOf('const mayWrite = (): boolean => {', '\n  };');
    assert.match(body, /readStored\(LS_KEY\) !== knownRecord/);
    assert.match(body, /readStored\(SIM_KEY\) !== knownSimulation/);
    assert.match(body, /goStale\(\)/);
    // What it knows starts as what the page read at load, beside the loads.
    const load = src.indexOf('const saved = loadLocal(');
    const known = src.indexOf('let knownRecord = readStored(LS_KEY);');
    assert.ok(load >= 0 && known > load && known - load < 4000, 'knownRecord is read where the record is');
    assert.ok(src.includes('let knownSimulation = readStored(SIM_KEY);'));
  });

  it('every other write in app.ts is refused first and remembered after', () => {
    // A save's result is told to the student (noteStored, red-team RT-164);
    // Reset also removes the simulation copy after the record (RT-212), so
    // its last write is that one.
    for (const [fn, first, last] of [
      ['function enterSimulation(', 'noteStored(saveSimulation(simulation));', 'noteStored(saveSimulation(simulation));'],
      ['async function exitSimulation(', 'clearSimulation();', 'clearSimulation();'],
      ['async function restartSimulation(', 'noteStored(saveSimulation(simulation));', 'noteStored(saveSimulation(simulation));'],
      ['function resetAll(', 'clearLocal();', 'clearSimulation();'],
    ] as const) {
      const body = bodyOf(fn, '\n  }\n');
      const refused = body.indexOf('refusedAsStale()');
      const at = body.indexOf(first);
      assert.ok(refused >= 0 && at > refused, `${fn} refuses before ${first}`);
      const end = body.indexOf(last, at);
      assert.ok(end >= at && body.slice(end).startsWith(`${last}\n    rememberStored();`), `${fn} remembers what it wrote`);
    }
    // No write anywhere else: saveSimulation( twice outside persist(), clearSimulation( in Exit and Reset, clearLocal( once.
    assert.equal((src.match(/\bsaveSimulation\(/g) ?? []).length, 3);
    assert.equal((src.match(/\bclearSimulation\(/g) ?? []).length, 2);
    assert.equal((src.match(/\bclearLocal\(/g) ?? []).length, 1);
    assert.equal((src.match(/localStorage\.(setItem|removeItem|clear)\(/g) ?? []).length, 0, 'app.ts writes storage only through state.ts and simulation.ts');
  });

  it('a file is not loaded over a record another tab changed', () => {
    const at = src.indexOf('const route = routeLoadedFile(');
    const refused = src.lastIndexOf('if (refusedAsStale()) return;', at);
    assert.ok(refused >= 0 && at - refused < 200, 'Load a file refuses before routing the file');
  });

  it('update() refuses a change once the page is out of date, outside a rebuild', () => {
    const body = bodyOf('const update = (mutate', '\n  };');
    const refused = body.indexOf('if (!rendering && refusedAsStale()) {');
    assert.ok(refused >= 0 && refused < body.indexOf('mutate(student)'), 'before the record changes');
  });

  it('the page listens for the record changing elsewhere: the storage event, a return from the back/forward cache, a return into view', () => {
    assert.match(src, /addEventListener\('storage', \(e\) => \{\s*if \(e\.key === null \|\| e\.key === LS_KEY \|\| e\.key === SIM_KEY\) checkStored\(\);/);
    assert.match(src, /addEventListener\('pageshow', \(e\) => \{\s*if \(e\.persisted\) checkStored\(\);/);
    assert.match(src, /addEventListener\('visibilitychange', \(\) => \{\s*if \(document\.visibilityState === 'visible'\) checkStored\(\);/);
  });

  it('going out of date cancels an open Undo, which would put the older record back', () => {
    assert.match(bodyOf('const goStale = (): void => {', '\n  };'), /cancelUndo\(\);/);
  });
});
