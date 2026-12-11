// Red-team RT-116 (DGS 2026-12-11, picks: "count both when titles differ"): two
// Notre Dame courses under one number in one term with different titles — two
// topics of a special-topics or directed-readings number — are two courses.
// The transcript reader keeps both rows since 369a38a; the retake rule still
// counted them once ("not counted — entered twice for Fall 2026"). A number is
// read as such a topics number only when every row of it on the record carries
// a title and one term holds two different ones: a row with no title could be
// any of them, so one registration typed by hand beside its imported row still
// counts once. Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const rules = buildRules({ courses: [{ course_id: 'CSE 60999', set: { counts_toward_mscse: 'yes', counts_toward_phd: 'yes' } }] });
const fall = (year: number): Term => ({ season: 'fall', year });
const spring = (year: number): Term => ({ season: 'spring', year });
const topic = (title: string | undefined, term: Term, grade: CourseEntry['grade'] = 'A-'): CourseEntry => ndCourse('CSE 60999', { term, grade, ...(title !== undefined ? { title } : {}) });
const run = (courses: CourseEntry[]) => {
  const s = phdStudent({ entryTerm: fall(2025), courses: [ndCourse('CSE 60111', { term: fall(2025) }), ...courses] } as never);
  return audit(s, rules, '2027-06-01');
};
const lines = (r: ReturnType<typeof run>) => r.courseLines.filter((l) => l.courseId === 'CSE 60999');

describe('two topics under one Notre Dame number in one term', () => {
  it('both count, and nothing says the course was entered twice', () => {
    const r = run([topic('Directed Readings: Graph Theory', fall(2026)), topic('Directed Readings: Compilers', fall(2026))]);
    assert.deepEqual(lines(r).map((l) => l.mark), ['counts', 'counts']);
    assert.ok(!r.warnings.some((w) => /CSE 60999 is entered|entered 2 times/.test(w)), r.warnings.join(' | '));
    assert.match(r.requirements.find((x) => x.id === 'phd.credits.regular')!.detail, /^9 of /);
  });

  it('one title twice in a term is still one course entered twice', () => {
    const r = run([topic('Directed Readings: Graph Theory', fall(2026)), topic('Directed Readings: Graph Theory', fall(2026), 'B+')]);
    assert.equal(lines(r).filter((l) => l.mark === 'counts').length, 1);
    assert.ok(lines(r).some((l) => /entered twice for Fall 2026/.test(l.text)));
  });

  it('a row with no title beside them could be any of them: the number counts once, as before', () => {
    const r = run([topic('Directed Readings: Graph Theory', fall(2026)), topic('Directed Readings: Compilers', fall(2026)), topic(undefined, fall(2026))]);
    assert.equal(lines(r).filter((l) => l.mark === 'counts').length, 1);
  });

  it('a later retake of one topic replaces that topic only', () => {
    const r = run([topic('Directed Readings: Graph Theory', fall(2026), 'C-'), topic('Directed Readings: Compilers', fall(2026)), topic('Directed Readings: Graph Theory', spring(2027), 'A')]);
    const counted = lines(r).filter((l) => l.mark === 'counts');
    assert.equal(counted.length, 2, lines(r).map((l) => `${l.mark}: ${l.text}`).join(' | '));
    assert.ok(lines(r).some((l) => /superseded by the Spring 2027 retake/.test(l.text)));
  });
});
