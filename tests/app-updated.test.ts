// A page replaced by a newer version while it was open (DGS 2026-12-05: an ND
// import "sometimes shows a red error box and says it's an image … right after
// an update to the app"): the readers' hashed files were gone, and the import
// blamed the PDF. app-updated.ts compares the module scripts the page starts
// now with the ones running.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APP_UPDATED_MESSAGE, moduleScriptsOf, replacedBy } from '../src/ui/app-updated.ts';

const BASE = 'https://example.github.io/app/';
const page = (main: string) =>
  `<!doctype html><html><head><script>try { (function () {})(); } catch (e) {}</script>` +
  `<script type="module" crossorigin src="./assets/${main}"></script>` +
  `<link rel="stylesheet" crossorigin href="./assets/index-Css1.css"></head><body><div id="app"></div></body></html>`;

describe('moduleScriptsOf — the module scripts a page starts', () => {
  it('reads the built page’s entry script as an absolute address, never its inline or classic scripts', () => {
    assert.deepEqual(moduleScriptsOf(page('index-Aaaa1111.js'), BASE), ['https://example.github.io/app/assets/index-Aaaa1111.js']);
    assert.deepEqual(moduleScriptsOf('<script src="classic.js"></script><script type="text/javascript" src="x.js"></script>', BASE), []);
  });
  it('reads single-quoted and unquoted attributes, in either order', () => {
    assert.deepEqual(moduleScriptsOf(`<script src='./a.js' type='module'></script><script type=module src=/b.js></script>`, BASE), [
      'https://example.github.io/app/a.js',
      'https://example.github.io/b.js',
    ]);
  });
});

describe('replacedBy — did a newer version replace the running page?', () => {
  const running = ['https://example.github.io/app/assets/index-Aaaa1111.js'];
  it('another entry script: replaced; the same one: not', () => {
    assert.equal(replacedBy(running, page('index-Bbbb2222.js'), BASE), true);
    assert.equal(replacedBy(running, page('index-Aaaa1111.js'), BASE), false);
  });
  it('no answer is "no": a served page without a module script (a host’s error page), or nothing running to compare', () => {
    assert.equal(replacedBy(running, '<html><body>Not Found</body></html>', BASE), false);
    assert.equal(replacedBy([], page('index-Bbbb2222.js'), BASE), false);
  });
  it('the row says so, and what to do (W-CL688)', () => {
    assert.match(APP_UPDATED_MESSAGE, /^This page was updated since you opened it/);
    assert.match(APP_UPDATED_MESSAGE, /Reload the page — your record stays in this browser — and import the transcript again\.$/);
  });
});
