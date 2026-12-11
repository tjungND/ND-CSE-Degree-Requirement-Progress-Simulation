// The add-a-course form's note for a Notre Dame number the Courses tab does
// not list says what will happen (red-team RT-302, 2026-12-10): it promised the
// DGS's review even for a course from outside CSE below the 60000 level, which
// counts nothing (DGS 2026-08-31) and which the review request leaves out —
// unless, on the Ph.D., its title names a core area (RT-267). The note and the
// classifier read the same floor.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classify, unlistedNonCseFloor } from '../src/engine/allocate.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { CourseEntry, Program, Student } from '../src/engine/types.ts';
import { unlistedNumberNote } from '../src/ui/unlisted-note.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const record = (program: Program, courses: CourseEntry[]): Student =>
  phdStudent({
    program,
    ...(program === 'mscse' ? { msOption: 'project' as Student['msOption'] } : {}),
    entryTerm: { season: 'fall', year: 2025 },
    bachelorsAwarded: { season: 'spring', year: 2025 },
    gpa: 3.6,
    courses,
  });
const classOf = (program: Program, c: CourseEntry) => classify(record(program, [c]), rules, '2026-12-10').classified.find((x) => x.entry === c)!;

describe('the floor the note reads is the classifier’s', () => {
  for (const program of ['phd', 'mscse'] as const) {
    for (const id of ['MATH 30530', 'EE 40550', 'EE 50550', 'ACMS 60690', 'PHYS 7012']) { // outside CSE: the floor's scope
      it(`${program}: ${id}`, () => {
        const c = ndCourse(id, { title: 'Invented Course Title', term: { season: 'fall', year: 2025 } });
        const k = classOf(program, c);
        assert.equal(unlistedNonCseFloor(id, program), k.ineligibleReason?.startsWith('not counted — ') ? k.ineligibleReason : undefined);
      });
    }
  }
  it('MATH 30530 and EE 40550 are refused; ACMS 60690, an unreadable number and a CSE number are not', () => {
    assert.match(unlistedNonCseFloor('MATH 30530', 'phd') ?? '', /below the 60000 level \(§4\.2;/);
    assert.match(unlistedNonCseFloor('EE 40550', 'mscse') ?? '', /non-CSE 40000-level courses do not count \(§3\.2\)/);
    assert.equal(unlistedNonCseFloor('ACMS 60690', 'phd'), undefined);
    assert.equal(unlistedNonCseFloor('PHYS 7012', 'phd'), undefined);
    assert.equal(unlistedNonCseFloor('CSE 50999', 'mscse'), undefined);
  });
});

describe('the note under the number box', () => {
  it('Ph.D., MATH 30530: no promise of a review — only for a core-area title — and no Title hint', () => {
    const said = unlistedNumberNote('MATH 30530', 'phd');
    assert.equal(said.note, 'MATH 30530 is not in the course rules — a course from outside CSE below the 60000 level earns no credit toward the degree (CSE §4.2); it goes to the DGS in the review request only if its title names a core area (CSE §4.4.1).');
    assert.equal(said.askTitle, false);
    // …and the request indeed leaves such a course out when its title names no area.
    const c = ndCourse('MATH 30530', { title: 'Invented Course Title', term: { season: 'fall', year: 2025 } });
    assert.ok(!coursesNeedingDgsReview(record('phd', [c]), rules, '2026-12-10').some((p) => p.course.entry === c));
  });
  it('MSCSE, EE 50550: does not count; no review, no Title hint', () => {
    const said = unlistedNumberNote('EE 50550', 'mscse');
    assert.equal(said.note, 'EE 50550 is not in the course rules — a course from outside CSE below the 60000 level does not count toward the degree (CSE §3.2).');
    assert.equal(said.askTitle, false);
    const c = ndCourse('EE 50550', { title: 'Invented Course Title', term: { season: 'fall', year: 2025 } });
    assert.ok(!coursesNeedingDgsReview(record('mscse', [c]), rules, '2026-12-10').some((p) => p.course.entry === c));
  });
  it('ACMS 60690 and CSE 60999 keep the review sentence (W-CL546) and the Title hint', () => {
    assert.deepEqual(unlistedNumberNote('ACMS 60690', 'phd'), { note: 'ACMS 60690 is not in the course rules yet — add it anyway; it goes to the DGS in the review request below.', askTitle: true });
    assert.deepEqual(unlistedNumberNote('CSE 60999', 'mscse'), { note: 'CSE 60999 is not in the course rules yet — add it anyway; it goes to the ADGS in the review request below.', askTitle: true });
  });
});
