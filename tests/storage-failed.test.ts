// A browser that does not store the record (red-team RT-164, 2026-12-10):
// site data blocked, the origin's storage full, a record too large. The saves
// swallowed the error and the page went on saying "Your record stays in this
// browser"; now each save says whether it stored, and the page shows a note
// (app.ts noteStored — the e2e checks the page).

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { saveLocal, storageWorks } from '../src/ui/state.ts';
import { saveSimulation } from '../src/ui/simulation.ts';
import { phdStudent } from './helpers/student.ts';

const g = globalThis as { localStorage?: unknown };
const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const withStorage = (setItem: (k: string, v: string) => void): Map<string, string> => {
  const held = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem, getItem: (k: string) => held.get(k) ?? null, removeItem: (k: string) => void held.delete(k) },
  });
  return held;
};

describe('a save says whether the browser stored it (RT-164)', () => {
  afterEach(() => {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete g.localStorage;
  });
  it('stored: true, and the probe passes', () => {
    const held = new Map<string, string>();
    withStorage((k, v) => void held.set(k, v));
    assert.equal(saveLocal(phdStudent()), true);
    assert.equal(saveSimulation({ term: { season: 'fall', year: 2027 }, student: phdStudent() }), true);
    assert.equal(storageWorks(), true);
  });
  it('a write refused (storage full): false, and the probe fails', () => {
    withStorage(() => {
      throw new DOMException('Quota exceeded.', 'QuotaExceededError');
    });
    assert.equal(saveLocal(phdStudent()), false);
    assert.equal(saveSimulation({ term: { season: 'fall', year: 2027 }, student: phdStudent() }), false);
    assert.equal(storageWorks(), false);
  });
  it('site data blocked — reading localStorage throws: false, and the probe fails', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    assert.equal(saveLocal(phdStudent()), false);
    assert.equal(storageWorks(), false);
  });
});
