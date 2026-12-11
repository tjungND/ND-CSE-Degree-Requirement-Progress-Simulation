// An Undo of a Remove puts "Prior graduate study" back only while the
// earlier-degrees question is unanswered (red-team RT-128, 2026-12-11): once
// answered, the answer decides it, and a value from before a newer answer
// stood beside it — the §5.2 cap at 24 credits where the answer gives 6.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Student } from '../src/engine/types.ts';
import { restorePriorMs } from '../src/ui/background-read.ts';
import { phdStudent } from './helpers/student.ts';

describe('an Undo of a Remove and “Prior graduate study” (RT-128)', () => {
  it('an answer given since the Remove keeps what it decided', () => {
    const s: Student = { ...phdStudent(), background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, elsewhereDegree: 'masters', finished: false } as never, priorMs: 'unfinished' };
    restorePriorMs(s, { priorMs: 'completed', inferred: undefined });
    assert.equal(s.priorMs, 'unfinished');
    assert.equal(s.priorMsInferred, undefined);
  });
  it('unanswered, the value the import inferred comes back with its mark', () => {
    const s: Student = { ...phdStudent(), background: undefined, priorMs: 'none' };
    delete s.priorMsInferred;
    restorePriorMs(s, { priorMs: 'completed', inferred: true });
    assert.equal(s.priorMs, 'completed');
    assert.equal(s.priorMsInferred, true);
  });
});
