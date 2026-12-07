// A university named only in its transcript's logo (DGS 2026-12-07: "Like
// many other transcripts, the university name is shown in the left top corner
// as an image. When a transcript's university name is not found, can you
// attempt the OCR additionally to infer the university name?"): the text
// reader's lines for the top of page 1 → the name. Every line here is invented
// in the shapes the engine prints (CLAUDE.md: nothing from a transcript on
// GitHub); the browser half — the engine on the page's top band — runs in the
// e2e on tests/fixtures/logo-name-transcript.pdf.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { universityFromLogoLines } from '../src/transcript/external.ts';

describe('universityFromLogoLines — the name in a logo, from the text reader’s lines', () => {
  it('reads a name on one line among the header’s other cells and the crest’s marks', () => {
    assert.equal(universityFromLogoLines(['Wq ?   .   M', 'Ha?   EXAMPLE HARBOUR UNIVERSITY   Record of Graduate Study', 'Name: Sample Student   Student No: 0000000']), 'EXAMPLE HARBOUR UNIVERSITY');
  });
  it('drops the engine’s stray marks at either end of the name', () => {
    assert.equal(universityFromLogoLines(['W4? EXAMPLE HARBOUR UNIVERSITY |']), 'EXAMPLE HARBOUR UNIVERSITY');
  });
  it('joins a name the logo stacks over two lines', () => {
    assert.equal(universityFromLogoLines(['EXAMPLE HARBOUR', 'UNIVERSITY', 'Record of Graduate Study']), 'EXAMPLE HARBOUR UNIVERSITY');
    assert.equal(universityFromLogoLines(['UNIVERSITY OF', 'EXAMPLE LAKES   Record of Study']), 'UNIVERSITY OF EXAMPLE LAKES');
    assert.equal(universityFromLogoLines(['EXAMPLE INSTITUTE', 'OF TECHNOLOGY']), 'EXAMPLE INSTITUTE OF TECHNOLOGY');
    assert.equal(universityFromLogoLines(['Lantern Hall   EXAMPLE HARBOUR', 'Ha?   UNIVERSITY']), 'EXAMPLE HARBOUR UNIVERSITY', 'the crest’s marks are never half of the name');
  });
  it('never joins two lines that each say something else', () => {
    assert.equal(universityFromLogoLines(['EXAMPLE HARBOUR', 'Record of Graduate Study']), undefined);
  });
  it('names nobody with the generic word alone, a stray mark, or “… College” alone', () => {
    assert.equal(universityFromLogoLines(['UNIVERSITY']), undefined);
    assert.equal(universityFromLogoLines(['Ha? UNIVERSITY']), undefined);
    assert.equal(universityFromLogoLines(['Example Harbour College']), undefined);
    assert.equal(universityFromLogoLines([]), undefined);
  });
  it('gives a name the DGS’s rules list in the rules’ own spelling', () => {
    assert.equal(universityFromLogoLines(['D’EXAMPLE HARBOUR UNIVERSITY'], ["D'Example Harbour University", 'Other Example University']), "D'Example Harbour University");
    assert.equal(universityFromLogoLines(['DEXAMPLE HARBOUR UNIVERSITY'], ["D'Example Harbour University"]), "D'Example Harbour University", 'a lost apostrophe is still the same name');
    assert.equal(universityFromLogoLines(['EXAMPLE HARBOUR UNIVERSITY'], ['Other Example University']), 'EXAMPLE HARBOUR UNIVERSITY', 'a name the rules do not list, as read');
  });
});
