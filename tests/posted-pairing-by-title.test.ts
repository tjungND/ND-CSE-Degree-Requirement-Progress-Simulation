// Red-team RT-056: a record holding the Notre Dame transcript's transfer-block
// row (the posting) and two rows of another university under one topics
// number paired the posting with the later row, whatever its title — the
// course the Graduate School accepted went to the DGS as a new row, and the
// other topic read "accepted by the Graduate School; nothing to send". The
// engine's pairing now follows the imports' (pairBlockRows: each posting takes
// the row with its own title; DECISIONS 2026-10-29, confirmed 2026-10-31),
// whatever the order of the terms or of the rows.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import type { CourseEntry, Student, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';

const rules = buildRules({});
const SCHOOL = 'Example State University';
const fall = (year: number): Term => ({ season: 'fall', year });
const spring = (year: number): Term => ({ season: 'spring', year });
const block: CourseEntry = {
  courseId: 'ECE 59500', title: 'Lattice Signal Methods', credits: 3, term: spring(2027), grade: 'IP', origin: 'transfer', institution: SCHOOL,
  registeredLevel: 'graduate', fromNdTranscript: true, ndPosted: { term: spring(2027), credits: 3, level: 'graduate', institution: SCHOOL },
} as CourseEntry;
const topic = (title: string, term: Term): CourseEntry => ({ courseId: 'ECE 59500', title, credits: 3, term, grade: 'A', origin: 'transfer', institution: SCHOOL });
const record = (rows: CourseEntry[]): Student => ({
  schemaVersion: 1, program: 'phd', entryTerm: fall(2026), priorMs: 'completed', gpa: 3.6, bachelorsAwarded: spring(2015),
  background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: true, finished: true },
  milestones: {}, attestations: {},
  courses: [{ courseId: 'CSE 60641', title: 'Graduate Operating Systems', credits: 3, term: fall(2026), grade: 'A', origin: 'nd', registeredLevel: 'graduate', fromNdTranscript: true } as CourseEntry, ...rows],
} as Student);

describe('a posting under a shared topics number goes to the row with its own title', () => {
  const cases: [string, CourseEntry[]][] = [
    ['the posted topic first', [block, topic('Lattice Signal Methods', fall(2024)), topic('Harbor Queue Theory', spring(2025))]],
    ['the posted topic later', [block, topic('Lattice Signal Methods', spring(2025)), topic('Harbor Queue Theory', fall(2024))]],
    ['the rows in reverse order', [topic('Harbor Queue Theory', spring(2025)), topic('Lattice Signal Methods', fall(2024)), block]],
  ];
  for (const [what, rows] of cases) {
    it(what, () => {
      const s = record(rows);
      const r = audit(s, rules, '2027-06-15');
      const lineOf = (title: string) => {
        const i = s.courses.findIndex((c) => c.title === title && c.fromNdTranscript !== true);
        return r.courseLines.find((l) => l.entryIndex === i)!;
      };
      assert.match(lineOf('Lattice Signal Methods').text, /transfer credit on your Notre Dame record/, lineOf('Lattice Signal Methods').text);
      assert.match(lineOf('Harbor Queue Theory').text, /waiting for the DGS/, lineOf('Harbor Queue Theory').text);
      const asked = coursesNeedingDgsReview(s, rules, '2027-06-15').filter((p) => p.course.entry.courseId === 'ECE 59500').map((p) => p.course.entry.title);
      assert.deepEqual(asked, ['Harbor Queue Theory']);
    });
  }
});
