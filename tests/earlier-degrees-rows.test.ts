// Which transcript rows the earlier-degrees answers show (DGS 2026-12-08):
// the ND row may be skipped ("Allow students to skip the ND Unofficial PhD
// transcript. They may want to just check the BS or MS transcripts."), the
// "one university" note became questions ("ask questions about these, and
// depending on the results, hide/show import functions and buttons so that
// only relevant ones are shown") and "Was it a master's or a Ph.D.?" is asked
// ("Yes, ask it"). Rows by answer are pinned in tests/background.test.ts;
// these pin the rest.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeReading, readBackgroundFromPriorGraduate } from '../src/ui/background-read.ts';
import { combinedTranscriptNote, slotLabelFor } from '../src/ui/external-upload.ts';
import { nextOrder } from '../src/ui/next-step.ts';
import { validateStudent } from '../src/ui/state.ts';
import { phdStudent } from './helpers/student.ts';

describe('the Notre Dame row skipped (DGS 2026-12-08)', () => {
  const pending = new Set(['step:standing.entry', 'step:earlier-degrees', 'import:bachelors', 'step:advisor.name']);
  it('the earlier transcripts’ rows come next — what the student came for — after the answer when one is still missing', () => {
    assert.deepEqual(nextOrder(['import.nd'], pending, ['import.nd']).slice(0, 3), ['step:earlier-degrees', 'import:bachelors', 'step:standing.entry']);
    const answered = new Set(['step:standing.entry', 'import:masters', 'step:advisor.name']);
    assert.equal(nextOrder(['import.nd'], answered, ['import.nd'])[0], 'import:masters');
  });
  it('the Notre Dame transcript imported: the order is as before, Your standing first', () => {
    assert.equal(nextOrder(['import.nd'], pending)[0], 'step:standing.entry');
  });
  it('a skip is saved on the record and kept when it is loaded again', () => {
    assert.deepEqual(validateStudent({ ...phdStudent(), skippedSteps: ['import.nd'] }, []).skippedSteps, ['import.nd']);
  });
});

describe('the Master’s row says where a 4+1 or 5+1’s one transcript goes (DGS 2026-12-08)', () => {
  const at = (program: 'phd' | 'mscse', b: object) => combinedTranscriptNote({ ...phdStudent(), program, background: { bachelors: 'elsewhere', graduate: 'elsewhere', finished: true, ...b } as never });
  it('on the Ph.D., when one transcript covers both degrees — and the row is named for it (“Rename the row”)', () => {
    assert.match(at('phd', { samePlace: true, oneTranscript: true }) ?? '', /^Import the one transcript that covers both degrees\. Whether you took each course/);
    const one = { ...phdStudent(), background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: true, finished: true, oneTranscript: true } } as never;
    assert.equal(slotLabelFor('masters', one), 'Previous Bachelor’s and Master’s Transcript (4+1 or 5+1)');
    assert.equal(slotLabelFor('masters', phdStudent()), 'Previous Master’s Transcript');
    assert.equal(at('phd', { samePlace: true, oneTranscript: false }), undefined, 'a transcript for each: each goes in its own row');
    assert.equal(at('phd', { samePlace: false, elsewhereDegree: 'masters' }), undefined);
  });
  it('on the MSCSE, which has no Undergraduate row, for any master’s from the bachelor’s university', () => {
    assert.match(at('mscse', { samePlace: true }) ?? '', /^From the same university as your bachelor’s: import your master’s transcript here — or the one transcript covering both degrees\./);
    assert.equal(at('mscse', { samePlace: false, elsewhereDegree: 'masters' }), undefined);
  });
});

describe('the two answers are kept, read and dropped like the others (DGS 2026-12-08)', () => {
  it('a saved file keeps them where they are asked, and drops what is not well-formed', () => {
    const kept = validateStudent({ ...phdStudent(), background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, finished: true, elsewhereDegree: 'both' } }, []);
    assert.equal(kept.background?.elsewhereDegree, 'both');
    const one = validateStudent({ ...phdStudent(), background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: true, finished: true, oneTranscript: true } }, []);
    assert.equal(one.background?.oneTranscript, true);
    const bad = validateStudent({ ...phdStudent(), background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, finished: true, elsewhereDegree: 'doctorate' } }, []);
    assert.equal(bad.background?.elsewhereDegree, undefined);
    const draft = validateStudent({ ...phdStudent(), backgroundDraft: { graduate: 'elsewhere', oneTranscript: false, elsewhereDegree: 'phd' } }, []);
    assert.deepEqual(draft.backgroundDraft, { graduate: 'elsewhere', oneTranscript: false, elsewhereDegree: 'phd' });
  });
  it('a transcript in the Ph.D. row says the degree was a Ph.D.; one in the Master’s row that shows both degrees says one transcript covers them', () => {
    const s = phdStudent({ backgroundDraft: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false } });
    mergeReading(s, readBackgroundFromPriorGraduate({ slot: 'phd', university: 'Example Lakeside University' }));
    assert.equal(s.backgroundDraft?.elsewhereDegree, 'phd');
    const t = phdStudent({ backgroundDraft: { bachelors: 'elsewhere' } });
    mergeReading(t, readBackgroundFromPriorGraduate({ slot: 'masters', university: 'Example Lakeside University', conferred: true, bachelorsOnThisTranscript: true }));
    assert.deepEqual(t.backgroundDraft, { bachelors: 'elsewhere', graduate: 'elsewhere', finished: true, samePlace: true, oneTranscript: true });
    assert.equal(t.backgroundRead?.oneTranscript, 'one transcript shows both degrees');
  });
});
