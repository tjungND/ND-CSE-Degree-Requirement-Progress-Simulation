// "The Graduate School approved my transfer credit and the Grad Admin
// recorded it" (§5.2 criterion 5; policy review 2026-10-03) — which transfers
// the tick covers.
//
// It was one record-level tick, so a transfer decided AFTER it was ticked — a
// case-by-case course the DGS approved later, a course added later — read
// "recorded by the Grad Admin", the §5.2 card turned Met and the Grad Admin
// request never submitted it (credit-transfer review 2026-10-28, #31). Since
// then the tick keeps the transfers it covered: the ones the request asked to
// submit when it was ticked. A file ticked before that carries no list, and
// the tick covers every transfer, as it did.
//
// A key names ONE course (red-team RT-046): its number, university, term and
// title. A course with no number is its university and its title (DGS
// 2026-11-22) and the same number with another title is another course (DGS
// 2026-11-07), so without the title a tick given for one same-term "N/A" or
// topics course ("CS 598") covered every sibling decided or added later — the
// §5.2 card read Met and the Grad Admin was never asked to submit them. A
// later edit of a course's title un-records it: the safe direction, the
// request asks for it again.
import { normalizeCourseId, normalizeCourseTitle, normalizeUniversity } from '../data/external.ts';
import { termIndex } from './term.ts';
import type { CourseEntry, Student } from './types.ts';

type KeyedCourse = Pick<CourseEntry, 'courseId' | 'institution' | 'term' | 'title'>;

/** The key's first three parts — all a key saved before 2026-12-10 had. */
function untitledKey(c: KeyedCourse): string {
  return `${normalizeCourseId(c.courseId)}|${normalizeUniversity(c.institution ?? '')}|${termIndex(c.term)}`;
}

/** One transfer course, as the tick's list names it. */
export function transferKey(c: KeyedCourse): string {
  return `${untitledKey(c)}|${normalizeCourseTitle(c.title)}`;
}

/** Has the student ticked this transfer as recorded by the Grad Admin? A key
 * saved before titles were part of it covers the course only when exactly one
 * transfer row of the record has its number, university and term; otherwise
 * the course reads as still to submit, and ticking again records it. */
export function transferRecordedFor(student: Pick<Student, 'attestations' | 'courses'>, c: KeyedCourse): boolean {
  if (student.attestations.transferRecorded !== true) return false;
  const covered = student.attestations.transferRecordedCourses;
  if (covered === undefined || covered.includes(transferKey(c))) return true;
  const old = untitledKey(c);
  return covered.includes(old) && student.courses.filter((o) => o.origin === 'transfer' && untitledKey(o) === old).length === 1;
}
