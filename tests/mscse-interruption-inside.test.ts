// Red-team RT-271 (DGS 2026-12-11, question 10, answer (c)): an interruption of
// five years or more INSIDE a student's own Notre Dame MSCSE, since conferred,
// went unseen — the MSCSE's courses from before it counted with no word. Nothing
// records whether Academic Code §5.5 reaches a conferred degree, so they keep
// counting, a warning names the interruption and the review request asks the
// DGS whether they stand, until the student ticks the ruling under Approvals.
// Only the imported transcript shows such a gap; a hand-entered record infers
// nothing. Invented record of the reported shape.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student, Term } from '../src/engine/types.ts';
import { mscseInterruptionTickOffered } from '../src/ui/page-decisions.ts';
import { validateStudent } from '../src/ui/state.ts';
import { buildRules } from './helpers.ts';

const t = (season: Term['season'], year: number): Term => ({ season, year });
const ms = (courseId: string, term: Term, imported = true): CourseEntry => ({
  courseId, credits: 3, term, grade: 'A', origin: 'transfer', institution: 'University of Notre Dame', degreeLevel: 'masters', registeredLevel: 'graduate', ...(imported ? { fromNdTranscript: true } : {}),
});
const research = (term: Term, grade: CourseEntry['grade']): CourseEntry => ({ courseId: 'CSE 98900', credits: 9, term, grade, origin: 'nd', fromNdTranscript: true });
const student = (over: Partial<Student> = {}, imported = true): Student => ({
  schemaVersion: 1,
  program: 'phd',
  entryTerm: t('fall', 2021),
  bachelorsAwarded: t('spring', 2013),
  priorMs: 'none',
  background: { bachelors: 'elsewhere', graduate: 'nd-mscse' },
  ndMasters: { term: t('spring', 2021) },
  gpa: 3.8,
  milestones: { advisorIdentified: '2021-09-15', advisorName: 'Prof. Invented', advisorTtt: 'yes' },
  attestations: {},
  courses: [
    ms('CSE 60641', t('fall', 2013), imported), ms('CSE 60111', t('fall', 2013), imported),
    ms('CSE 60321', t('spring', 2014), imported), ms('CSE 60535', t('spring', 2014), imported),
    ms('CSE 60770', t('fall', 2020), imported), ms('CSE 60762', t('fall', 2020), imported),
    ms('CSE 60876', t('spring', 2021), imported), ms('CSE 60868', t('spring', 2021), imported),
    research(t('fall', 2021), 'S'), research(t('spring', 2022), 'S'), research(t('fall', 2022), 'IP'),
  ],
  ...over,
} as Student);
const TODAY = '2022-10-01';
const run = (s: Student) => audit(s, buildRules(), TODAY);
const inside = (r: ReturnType<typeof run>) => r.warnings.find((w) => /interruption of five years or more inside your MSCSE/.test(w));
const flag = (r: ReturnType<typeof run>) => (r.reviewFlags ?? []).find((f) => /^My Notre Dame MSCSE had an interruption/.test(f));

describe('an interruption of five years or more inside the student’s own Notre Dame MSCSE', () => {
  it('the courses from before it count; the warning names it and the review request asks the DGS', () => {
    const s = student();
    const r = run(s);
    assert.ok(r.courseLines.filter((l) => ['CSE 60641', 'CSE 60111', 'CSE 60321', 'CSE 60535'].includes(l.courseId)).every((l) => l.mark === 'counts'));
    assert.equal(inside(r), 'Your Notre Dame transcript shows no MSCSE course after Spring 2014 until Fall 2020, an interruption of five years or more inside your MSCSE. The Academic Code forfeits credit for courses from before such an interruption (Academic Code §5.5), but the Graduate School conferred your MSCSE, so its courses from before Fall 2020 still count here; the review request asks the DGS whether they stand — if the DGS rules they do not, remove them from your courses.');
    assert.match(flag(r) ?? '', /no MSCSE course after Spring 2014 until Fall 2020: please rule whether its courses from before Fall 2020 stand for the Ph\.D\. \(Academic Code §5\.5\)\. The audit counts them until you rule\./);
    assert.deepEqual(r.mscseInterruption, { after: t('spring', 2014), until: t('fall', 2020) });
    assert.equal(mscseInterruptionTickOffered(r, s), true);
  });

  it('once the student ticks the DGS’s ruling, the warning says so and the request asks nothing', () => {
    const s = student({ attestations: { mscseBeforeInterruptionStand: true } });
    const r = run(s);
    assert.match(inside(r) ?? '', /the DGS ruled that its courses from before Fall 2020 stand, as you ticked under Approvals\.$/);
    assert.equal(flag(r), undefined);
    assert.equal(mscseInterruptionTickOffered(r, s), true);
  });

  it('a hand-entered record infers nothing, and a course entered by hand inside the gap breaks it', () => {
    const typed = run(student({}, false));
    assert.equal(inside(typed), undefined);
    assert.equal(flag(typed), undefined);
    assert.equal(typed.mscseInterruption, undefined);
    const broken = student();
    broken.courses.push(ms('CSE 60427', t('fall', 2017), false));
    assert.equal(inside(run(broken)), undefined);
  });

  it('a readmission dated before the Ph.D. holds nothing (red-team RT-296), so the question stands', () => {
    const r = run(student({ readmittedTerm: t('fall', 2020) }));
    assert.ok(r.courseLines.filter((l) => l.courseId === 'CSE 60641').every((l) => l.mark === 'counts'));
    assert.ok(inside(r) !== undefined && flag(r) !== undefined);
  });

  it('not asked when a readmission after five years away from the Ph.D. already holds those courses, or the MSCSE ended five years before the Ph.D.', () => {
    const back = student({ readmittedTerm: t('fall', 2027) });
    back.courses = [...back.courses.filter((c) => c.origin !== 'nd'), research(t('fall', 2021), 'S'), research(t('fall', 2027), 'IP')];
    const r = audit(back, buildRules(), '2027-10-01');
    assert.match(r.courseLines.find((l) => l.courseId === 'CSE 60641')!.text, /interruption of five years or more/);
    assert.equal(inside(r), undefined);
    assert.equal(flag(r), undefined);
    const separated = run(student({ entryTerm: t('fall', 2026), courses: student().courses.filter((c) => c.origin !== 'nd') }));
    assert.equal(inside(separated), undefined);
  });

  it('a saved file keeps the tick as a yes or no only', () => {
    const kept = validateStudent({ ...student(), attestations: { mscseBeforeInterruptionStand: true } });
    assert.equal(kept.attestations.mscseBeforeInterruptionStand, true);
    const dropped = validateStudent({ ...student(), attestations: { mscseBeforeInterruptionStand: 'yes' } } as never);
    assert.equal(dropped.attestations.mscseBeforeInterruptionStand, undefined);
  });
});
