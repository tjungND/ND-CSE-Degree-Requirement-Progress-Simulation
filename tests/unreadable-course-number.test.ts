// A course number the app cannot read is an unknown course, not a refused one
// (red-team RT-047 and RT-062, 2026-12-10; DGS 2026-09-12, F8: "A course
// number the pattern cannot read stays 'not in the rules sheet — needs DGS
// review'"). An unlisted non-CSE Notre Dame course with no five-digit number
// ("PHYS 7012", "N/A") was refused as "below the 60000 level", citing a DGS
// decision, and never reached the review request; a six-digit number was read
// from its last five digits ("CSE 630712" refused as below 40000); and the
// earlier-Notre-Dame-undergraduate line printed "at the NaN0000-level".
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { classify, levelOf } from '../src/engine/allocate.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { CourseEntry, Program, Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules();
const record = (program: Program, courses: CourseEntry[]): Student =>
  phdStudent({
    program,
    ...(program === 'mscse' ? { msOption: 'coursework' as Student['msOption'] } : {}),
    entryTerm: { season: 'fall', year: 2026 },
    bachelorsAwarded: { season: 'spring', year: 2026 },
    gpa: 3.7,
    courses,
  });
const classOf = (program: Program, c: CourseEntry) => classify(record(program, [c]), rules, '2027-02-15').classified.find((x) => x.entry === c || x.entry.courseId === c.courseId)!;

describe('levelOf reads a level only from a five-digit number', () => {
  it('a six-digit number has no level; five digits, a section suffix or no space still do', () => {
    assert.ok(Number.isNaN(levelOf({ ...ndCourse('CSE 630712') })));
    assert.ok(Number.isNaN(levelOf({ ...ndCourse('CSE 360641') })));
    assert.equal(levelOf(ndCourse('CSE 60641')), 6);
    assert.equal(levelOf(ndCourse('CSE 60641-01')), 6);
    assert.equal(levelOf(ndCourse('CSE30124')), 3);
    assert.equal(levelOf(ndCourse('CSE40999')), 4);
  });
});

for (const program of ['phd', 'mscse'] as const) {
  describe(`${program}: an unlisted Notre Dame course whose number cannot be read waits for the DGS`, () => {
    for (const id of ['PHYS 7012', 'ECON APPLIED ECONOMETRICS', 'N/A']) {
      it(`${id}: provisional against the non-CSE allowance, in the review request`, () => {
        const c = ndCourse(id, { title: 'Invented Course Title' });
        const k = classOf(program, c);
        assert.equal(k.ineligibleReason, undefined, String(k.ineligibleReason));
        assert.equal(k.pool, 'regular');
        assert.deepEqual(k.caps, ['noncse']);
        assert.equal(k.tier, 'provisional');
        assert.equal(k.unknown, true);
        assert.match(k.approvalPending ?? '', /^the course number could not be read — check it/);
        assert.ok(coursesNeedingDgsReview(record(program, [c]), rules, '2027-02-15').some((p) => p.course.entry.courseId === id));
      });
    }
    it('CSE 630712 (six digits): an unknown CSE course, provisional', () => {
      const k = classOf(program, ndCourse('CSE 630712'));
      assert.equal(k.ineligibleReason, undefined, String(k.ineligibleReason));
      assert.equal(k.tier, 'provisional');
      assert.equal(k.unknown, true);
    });
    it('numbers that are read keep their refusals', () => {
      assert.match(classOf(program, ndCourse('PHYS 50120')).ineligibleReason ?? '', /below the 60000 level/);
      assert.match(classOf(program, ndCourse('MATH 40999')).ineligibleReason ?? '', /non-CSE 40000-level courses do not count/);
      assert.equal(classOf(program, ndCourse('CSE 6077')).tier, 'provisional');
    });
  });
}

describe('an earlier Notre Dame undergraduate course: no “NaN” level in its line', () => {
  for (const id of ['CHEM 5011', 'CSE 6077']) {
    it(id, () => {
      const c: CourseEntry = { ...ndCourse(id, { term: { season: 'spring', year: 2026 } }), origin: 'transfer', institution: 'University of Notre Dame', degreeLevel: 'bachelors' };
      const s = { ...record('phd', [c]), background: { bachelors: 'nd-other' as const, graduate: 'none' as const } };
      const line = audit(s, rules, '2027-02-15').courseLines.find((l) => l.courseId === id);
      assert.ok(line, 'the course has a line');
      assert.doesNotMatch(line.text, /NaN/);
      assert.match(line.text, /course number could not be read/);
    });
  }
});
