// A transcript PDF being read is an import under way, and a read the page
// has moved past writes nothing (red-team RT-114, RT-129, 2026-12-11).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PREVIEW_OPEN_NOTE, TRANSCRIPT_READING_NOTE } from '../src/ui/dom.ts';
import { abandonReads, busyNote, endRead, readIsCurrent, readingTranscript, startRead } from '../src/ui/reads-in-flight.ts';

describe('a transcript read in flight (RT-114, RT-129)', () => {
  it('holds the imports, with its own note, until it ends', () => {
    assert.equal(readingTranscript(), false);
    assert.equal(busyNote(), PREVIEW_OPEN_NOTE);
    const read = startRead();
    assert.equal(readingTranscript(), true);
    assert.equal(busyNote(), TRANSCRIPT_READING_NOTE);
    assert.equal(readIsCurrent(read), true);
    endRead(read);
    endRead(read); // idempotent
    assert.equal(readingTranscript(), false);
    assert.equal(readIsCurrent(read), true, 'an ended read still draws its outcome');
  });

  it('writes nothing once Reset, a loaded file or simulation mode abandoned it', () => {
    const read = startRead();
    abandonReads();
    assert.equal(readIsCurrent(read), false);
    assert.equal(readingTranscript(), true, 'it still holds the imports until the PDF is read');
    endRead(read);
    assert.equal(readingTranscript(), false);
    // The next read is current again.
    const next = startRead();
    assert.equal(readIsCurrent(next), true);
    assert.equal(readIsCurrent(read), false);
    endRead(next);
  });
});
