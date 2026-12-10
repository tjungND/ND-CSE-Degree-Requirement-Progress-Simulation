// A Notre Dame course the transcript shows registered in a non-degree status
// counts as non-degree coursework (DGS 2026-12-09: "Yes, non-degree" — a
// course taken in "Employee Non-Degree" status, after admission): inside
// Academic Code §2.3's 12 credits, the DGS decides. Invented courses.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { classify, ownMscseStart } from '../src/engine/allocate.ts';
import type { CourseEntry, Student } from '../src/engine/types.ts';
import { coursesNeedingDgsReviewFor } from '../src/engine/review.ts';
import { reclassifyNotreDameCourses } from '../src/ui/prior-nd.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent } from './helpers/student.ts';

const TODAY = '2031-06-01';
const fall = (year: number) => ({ season: 'fall' as const, year });
const spring = (year: number) => ({ season: 'spring' as const, year });

describe('Notre Dame coursework in non-degree status, as the transcript shows it (DGS 2026-12-09)', () => {
  const rules = buildRules();
  const base = { entryTerm: fall(2027), gpa: 3.6, bachelorsAwarded: spring(2027) };
  it('is held for the DGS inside the 12-credit allowance, and the review request asks', () => {
    const s = phdStudent({ ...base, courses: [ndCourse('CSE 60641', { term: spring(2030), ndNonDegreeStatus: true }), ndCourse('CSE 60111', { term: fall(2027) })] });
    const { classified } = classify(s, rules, TODAY);
    const c = classified.find((x) => x.entry.courseId === 'CSE 60641')!;
    assert.equal(c.nonDegree, true);
    assert.ok(c.caps.includes('nondegree'));
    assert.equal(c.tier, 'provisional');
    assert.match(c.approvalPending ?? '', /^taken at Notre Dame in non-degree status \(Spring 2030, as your transcript shows\) — at most 12 such credits may count toward the degree \(Academic Code §2\.3\); the DGS decides/);
    const other = classified.find((x) => x.entry.courseId === 'CSE 60111')!;
    assert.equal(other.nonDegree, undefined, 'a course of the program itself is untouched');
    const asked = coursesNeedingDgsReviewFor(classified, s).find((r) => r.course.entry.courseId === 'CSE 60641');
    assert.ok(asked?.ask.decide.includes('rule on my non-degree coursework — at most 12 credits may count (Academic Code §2.3)'));
  });
  it('counts once the DGS ruled, as the course’s tick records — at most 12 such credits', () => {
    const ids = ['CSE 60641', 'CSE 60111', 'CSE 60321', 'CSE 60535', 'CSE 60427'];
    const s = phdStudent({ ...base, courses: ids.map((id) => ndCourse(id, { term: spring(2030), ndNonDegreeStatus: true, dgsHoldApproved: true, dgsApproved: true })) });
    const { classified } = classify(s, rules, TODAY);
    for (const c of classified) {
      assert.equal(c.nonDegree, true);
      assert.equal(c.dgsHoldTicked, true);
      assert.match(c.approvedNote ?? '', /taken at Notre Dame in non-degree status — the DGS ruled it counts, as you ticked on the course; at most 12 such credits count \(Academic Code §2\.3\)/);
    }
    // Five courses of 3 credits: 12 of their 15 count.
    assert.match(audit(s, rules, TODAY).requirements.find((r) => r.id === 'phd.credits.total')!.detail ?? '', /^12 of 60 credits complete/);
  });
  it('a row without the mark is read as before', () => {
    const s = phdStudent({ ...base, courses: [ndCourse('CSE 60641', { term: spring(2030) })] });
    assert.equal(classify(s, rules, TODAY).classified[0]!.nonDegree, undefined);
  });
});

describe('a pre-entry Notre Dame course in non-degree status on a Notre Dame MSCSE holder’s Ph.D. record (red-team RT-045)', () => {
  // DECISIONS 2026-12-09: a course the transcript shows in non-degree status
  // "counts as non-degree coursework, whenever it was taken" — inside Academic
  // Code §2.3's 12 credits, provisionally, the DGS decides. It is not the
  // MSCSE's coursework (counted in full, 2026-09-22), and a term in
  // non-degree status is not the MSCSE's admission, so it never opens §5.2's
  // five-year window (P3-prior-programs-4 (b)). Invented records.
  const rules = buildRules();
  const nd = (courseId: string, term: { season: 'fall' | 'spring'; year: number }, marked = false): CourseEntry => ({
    courseId,
    credits: 3,
    grade: 'A',
    term,
    origin: 'transfer',
    institution: 'University of Notre Dame',
    degreeLevel: 'masters',
    registeredLevel: 'graduate',
    fromNdTranscript: true,
    ...(marked ? { ndNonDegreeStatus: true as const } : {}),
  });
  const MSCSE = [nd('CSE 60111', fall(2024)), nd('CSE 60641', fall(2024)), nd('CSE 60535', spring(2025)), nd('CSE 60321', spring(2026))];
  const MARKED = [nd('CSE 60770', fall(2021), true), nd('CSE 60762', fall(2021), true), nd('CSE 60427', spring(2022), true), nd('CSE 60876', spring(2022), true), nd('CSE 60625', fall(2022), true)];
  const holder = (courses: CourseEntry[], over: Partial<Student> = {}): Student =>
    phdStudent({
      entryTerm: fall(2026),
      gpa: 3.6,
      bachelorsAwarded: spring(2018),
      background: { bachelors: 'elsewhere', graduate: 'nd-mscse' },
      ndMasters: { term: spring(2026) },
      courses,
      ...over,
    });
  const DAY = '2027-03-01';

  it('each marked course is non-degree coursework held inside the twelve — not the MSCSE’s, counted in full', () => {
    const s = holder([...MSCSE, ...MARKED]);
    const { classified } = classify(s, rules, DAY);
    for (const id of ['CSE 60770', 'CSE 60762', 'CSE 60427', 'CSE 60876', 'CSE 60625']) {
      const c = classified.find((x) => x.entry.courseId === id)!;
      assert.equal(c.nonDegree, true, id);
      assert.equal(c.ndMastersCredit, undefined, id);
      assert.equal(c.tier, 'provisional', id);
      assert.ok(c.caps.includes('nondegree'), id);
    }
    assert.match(classified.find((x) => x.entry.courseId === 'CSE 60770')!.approvalPending ?? '', /^taken at Notre Dame in non-degree status \(Fall 2021, as your transcript shows\) — at most 12 such credits may count toward the degree \(Academic Code §2\.3\); the DGS decides/);
    const asked = coursesNeedingDgsReviewFor(classified, s).find((r) => r.course.entry.courseId === 'CSE 60770');
    assert.ok(asked?.ask.decide.includes('rule on my non-degree coursework — at most 12 credits may count (Academic Code §2.3)'));
    const regular = audit(s, rules, DAY).requirements.find((r) => r.id === 'phd.credits.regular')!;
    assert.notEqual(regular.status, 'met');
    assert.match(regular.detail, /^12 of 24 credits complete/);
  });

  it('a marked course does not date the MSCSE’s admission, so §5.2’s window counts back from the MSCSE’s own first course', () => {
    const usc = (courseId: string, term: { season: 'fall' | 'spring'; year: number }): CourseEntry => ({ courseId, credits: 4, grade: 'A', term, origin: 'transfer', institution: 'University of Southern California', degreeLevel: 'masters' });
    const s = holder([...MSCSE, nd('CSE 60770', fall(2021), true), usc('CSCI 513', fall(2015)), usc('CSCI 567', fall(2017)), usc('CSCI 551', spring(2018))], {
      priorMs: 'completed',
      bachelorsAwarded: spring(2015),
      phdAdmittedTerm: spring(2026),
      background: { bachelors: 'elsewhere', graduate: 'nd-mscse', alsoElsewhere: true, finished: true, elsewhereDegree: 'masters' },
    });
    assert.deepEqual(ownMscseStart(s), fall(2024));
    const line = audit(s, rules, DAY).courseLines.find((l) => l.courseId === 'CSCI 567')!.text;
    assert.match(line, /before Fall 2019/);
  });

  it('without the mark, the same rows are the MSCSE’s, as before', () => {
    const s = holder([...MSCSE, ...MARKED.map(({ ndNonDegreeStatus: _n, ...c }) => c)]);
    const c = classify(s, rules, DAY).classified.find((x) => x.entry.courseId === 'CSE 60770')!;
    assert.equal(c.ndMastersCredit, true);
    assert.equal(c.nonDegree, undefined);
  });
});

describe('the import’s re-filing keeps the mark, so the allocator holds the row (red-team RT-045)', () => {
  it('a non-degree term before the MSCSE terms, re-filed as earlier Notre Dame coursework, is held — never counted as the MSCSE’s', () => {
    // As the Notre Dame import stores rows (nd-upload.ts) before the re-filing
    // runs: origin nd, the transcript's level, the mark on the non-degree term.
    const row = (courseId: string, term: { season: 'fall' | 'spring'; year: number }, marked = false): CourseEntry => ({ courseId, credits: 3, grade: 'A', term, origin: 'nd', registeredLevel: 'graduate', fromNdTranscript: true, ...(marked ? { ndNonDegreeStatus: true as const } : {}) });
    const s = phdStudent({
      entryTerm: fall(2026),
      gpa: 3.6,
      bachelorsAwarded: spring(2018),
      background: { bachelors: 'elsewhere', graduate: 'nd-mscse' },
      ndMasters: { term: spring(2026) },
      courses: [row('CSE 60770', fall(2021), true), row('CSE 60111', fall(2024)), row('CSE 60641', spring(2026))],
    });
    reclassifyNotreDameCourses(s);
    const marked = s.courses.find((c) => c.courseId === 'CSE 60770')!;
    assert.equal(marked.origin, 'transfer');
    assert.equal(marked.ndNonDegreeStatus, true);
    const { classified } = classify(s, buildRules(), '2027-03-01');
    const c = classified.find((x) => x.entry.courseId === 'CSE 60770')!;
    assert.equal(c.nonDegree, true);
    assert.equal(c.ndMastersCredit, undefined);
    assert.equal(c.tier, 'provisional');
    assert.equal(classified.find((x) => x.entry.courseId === 'CSE 60111')!.ndMastersCredit, true, 'the MSCSE’s own course is untouched');
  });
});
