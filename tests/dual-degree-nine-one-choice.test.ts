// Red-team RT-272 (DGS 2026-12-11, question 23, option 2): on a dual degree the
// nine credits shared with the other program (Academic Code §2.2) go to the
// courses the Notre Dame-only pass chose. A transfer outside CSE took room in
// the non-CSE allowance in the main pass alone, so the two passes gave the
// nine's last credits to different courses: the shared course outside CSE was
// "over the 9-credit allowance" on its own line and the allowance card, yet
// listed on the row of regular credits taken at Notre Dame, its line saying it
// "still counts" there — twelve shared credits serving a limit of nine.
// Invented record of the reported shape.
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';

const t = (season: Term['season'], year: number): Term => ({ season, year });
const nd = (courseId: string, credits: number, term: Term, grade: CourseEntry['grade'], extra: Partial<CourseEntry> = {}): CourseEntry => ({ courseId, credits, term, grade, origin: 'nd', ...extra });
const shared = { sharedWithOtherDegree: true as const };
const student = (withTransfer: boolean): Student => ({
  schemaVersion: 1,
  program: 'phd',
  entryTerm: t('fall', 2025),
  bachelorsAwarded: t('spring', 2023),
  priorMs: 'unfinished',
  background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: false, finished: false },
  gpa: 3.6,
  milestones: { advisorIdentified: '2025-09-15', advisorName: 'Prof. Sample', advisorTtt: 'yes' },
  attestations: { advisorApprovedPlan: true, transferApproved: true },
  concurrentDegree: true,
  courses: [
    nd('CSE 60111', 3, t('fall', 2025), 'A'),
    nd('EG 60500', 1, t('fall', 2025), 'A'),
    nd('CSE 98900', 3, t('fall', 2025), 'S'),
    nd('CSE 60641', 3, t('spring', 2026), 'A', shared),
    nd('CSE 60535', 3, t('spring', 2026), 'A-', shared),
    nd('MATH 60210', 3, t('spring', 2026), 'A', shared),
    nd('CSE 98900', 3, t('spring', 2026), 'S'),
    nd('CSE 40567', 3, t('fall', 2026), 'B+', shared),
    nd('CHEM 60431', 3, t('fall', 2026), 'A'),
    nd('CSE 98900', 3, t('fall', 2026), 'S'),
    ...(withTransfer
      ? [{ courseId: 'MATH 623', credits: 4, term: t('fall', 2023), grade: 'A-' as const, origin: 'transfer' as const, institution: 'University of Massachusetts Amherst', degreeLevel: 'masters' as const, title: 'Real Analysis' }]
      : []),
  ],
});

const credited = (report: ReturnType<typeof audit>, id: string): Map<string, number> =>
  new Map((report.requirements.find((r) => r.id === id)?.contributions ?? []).map((c) => [c.courseId, c.credits]));

for (const withTransfer of [true, false]) {
  it(`the nine shared credits go to the same courses on every row${withTransfer ? ', a transfer outside CSE on the record' : ''}`, () => {
    const report = audit(student(withTransfer), buildRules(), '2027-02-10');
    const atNd = credited(report, 'phd.credits.nd');
    const nine = credited(report, 'phd.cap.otherdegree');
    for (const id of ['CSE 60641', 'CSE 60535', 'MATH 60210', 'CSE 40567']) {
      assert.ok((atNd.get(id) ?? 0) <= (nine.get(id) ?? 0), `${id}: ${atNd.get(id) ?? 0} credits at Notre Dame, ${nine.get(id) ?? 0} within the nine`);
    }
    assert.ok([...nine.values()].reduce((a, b) => a + b, 0) <= 9);
    // A shared course beyond the nine counts toward nothing for this degree
    // (DGS 2026-10-04), so its line never says it "still counts" at Notre Dame.
    for (const id of ['CSE 60641', 'CSE 60535', 'MATH 60210', 'CSE 40567']) {
      const line = report.courseLines.find((l) => l.courseId === id)!.text;
      if (/^not counted — over the 9-credit allowance for coursework shared/.test(line)) assert.doesNotMatch(line, /still counts? toward the regular-course credits taken at Notre Dame/, id);
    }
  });
}

// The same invariant over generated records (a seeded sweep, invented
// courses of the fixture sheet and unlisted ones): shared courses, courses and
// transfers outside CSE, 40000-level courses, research, retakes and
// semesters near their maximum, with and without the dual plan approved.
it('generated dual-degree records: the nine at Notre Dame never counts a shared credit the nine refused', () => {
  let seed = 20261211;
  const rand = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
  const ids = ['CSE 60111', 'CSE 60641', 'CSE 60535', 'CSE 60321', 'CSE 60770', 'CSE 60762', 'CSE 60876', 'CSE 60868', 'CSE 40567', 'CSE 40113', 'MATH 60210', 'CHEM 60431', 'PHYS 60455', 'EG 60500'] as const;
  const terms = [t('fall', 2025), t('spring', 2026), t('fall', 2026), t('spring', 2027)];
  for (let n = 0; n < 400; n++) {
    const courses: CourseEntry[] = [];
    const count = 6 + Math.floor(rand() * 8);
    for (let k = 0; k < count; k++) {
      courses.push(nd(pick(ids), pick([3, 3, 3, 1, 4]), pick(terms), pick(['A', 'A-', 'B+', 'B', 'IP'] as const), rand() < 0.45 ? shared : {}));
    }
    if (rand() < 0.6) courses.push(nd('CSE 98900', pick([3, 6, 9]), pick(terms), 'S'));
    const transfers = Math.floor(rand() * 4);
    for (let k = 0; k < transfers; k++) {
      courses.push({ courseId: `MATH ${700 + k}`, credits: pick([3, 4]), term: t('fall', 2023), grade: 'A', origin: 'transfer', institution: 'Example State University', degreeLevel: 'masters', title: 'Analysis' });
    }
    const s: Student = { ...student(false), courses, attestations: { advisorApprovedPlan: true, transferApproved: true, ...(rand() < 0.5 ? { dualPlanApproved: true } : {}) } };
    const report = audit(s, buildRules(), '2027-06-01');
    const atNd = credited(report, 'phd.credits.nd');
    const nine = credited(report, 'phd.cap.otherdegree');
    for (const [i, c] of courses.entries()) {
      if (c.sharedWithOtherDegree !== true) continue;
      const line = report.courseLines.find((l) => l.entryIndex === i);
      // A course the nine refused whole; one it refused in part may say its
      // credits within the nine, refused by the non-CSE allowance, still count.
      if (line !== undefined && /^not counted — over the 9-credit allowance for coursework shared/.test(line.text)) {
        assert.doesNotMatch(line.text, /still counts? toward the regular-course credits taken at Notre Dame/, `record ${n}, ${c.courseId}`);
      }
    }
    for (const [id, credits] of atNd) {
      const sharedOnly = courses.filter((c) => c.courseId === id).every((c) => c.sharedWithOtherDegree === true);
      if (sharedOnly) assert.ok(credits <= (nine.get(id) ?? 0), `record ${n}: ${id} ${credits} credits at Notre Dame, ${nine.get(id) ?? 0} within the nine`);
    }
  }
});
