// Where a closed transcript preview puts the focus back (red-team RT-231,
// 2026-12-11): the row's Import while the row is empty, else the Import in its
// "Another … transcript?" fold — slotRow draws only one of the two. The focus
// moves themselves are pinned by the e2e (drive-transcript checkPreviewFocus).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CourseEntry } from '../src/engine/types.ts';
import { PREVIEW_HEADING_KEY, slotImportKey } from '../src/ui/external-upload.ts';
import { phdStudent, transferCourse } from './helpers/student.ts';

const imported = (transcript: 'bachelors' | 'masters'): Partial<CourseEntry> => ({ imported: { transcript, on: '2026-12-11', app: 'test' } });

describe('the Import a closed preview gives the focus back to (RT-231)', () => {
  it('an empty row: its own Import', () => {
    assert.equal(slotImportKey(phdStudent({ courses: [] }), 'masters'), 'ext.import.masters');
  });
  it('a row holding a transcript: the Import in its “Another …” fold; another row stays its own', () => {
    const s = phdStudent({ courses: [transferCourse('CS 501', undefined, { institution: 'Example State University', degreeLevel: 'masters', ...imported('masters') })] });
    assert.equal(slotImportKey(s, 'masters'), 'ext.another.import.masters');
    assert.equal(slotImportKey(s, 'bachelors'), 'ext.import.bachelors');
  });
  it('the preview’s heading has a key of its own', () => {
    assert.equal(PREVIEW_HEADING_KEY, 'ext.preview.heading');
  });
});
