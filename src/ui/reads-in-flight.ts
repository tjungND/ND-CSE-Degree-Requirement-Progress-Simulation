// A transcript PDF being read is an import under way (red-team RT-114 and
// RT-129, 2026-12-11). One transcript at a time (DGS 2026-09-06) covers it as
// it covers an open preview: while it is read, every Import, both "Simulate a
// future semester" buttons and the simulation-file route wait, each saying
// why. And a read whose page has moved on — Reset, a file loaded, simulation
// mode entered or left — writes nothing when it ends: no preview, no error.
// Before, a read ending late opened its preview over the newer state: behind
// the opening notice of a reset record, inside simulation mode (its Add filed
// the real transcript into the plan), or over another row's open preview.
import { PREVIEW_OPEN_NOTE, TRANSCRIPT_READING_NOTE } from './dom.ts';

/** The read in flight, by its number; at most one, since a read holds the imports. */
let reading: number | undefined;
/** The number of the newest read, moved on by `abandonReads`. */
let generation = 0;

/** A file was chosen: its read starts, and holds the imports until `endRead`. */
export function startRead(): number {
  generation += 1;
  reading = generation;
  return generation;
}

/** The read is over — the PDF is read, or could not be. Idempotent. */
export function endRead(id: number): void {
  if (reading === id) reading = undefined;
}

/** Whether the page is still the one the read started on: nothing has reset
 * the record, loaded a file or entered or left simulation mode since. */
export function readIsCurrent(id: number): boolean {
  return id === generation;
}

/** Reset, a file loaded, simulation mode entered or left: a read still in
 * flight writes nothing when it ends. It still holds the imports until then. */
export function abandonReads(): void {
  generation += 1;
}

/** True while a transcript PDF is being read. */
export function readingTranscript(): boolean {
  return reading !== undefined;
}

/** Why a transcript-row button is inactive while the imports are held: a
 * transcript being read, or a preview open. */
export function busyNote(): string {
  return readingTranscript() ? TRANSCRIPT_READING_NOTE : PREVIEW_OPEN_NOTE;
}
