// Red-team RT-060 (DGS 2026-12-11, question 6, answer (a)): the answer to "Was
// it a master's or a Ph.D.?" decides whether an unfinished earlier program was
// a Ph.D. — the transfer allowance's sentence, credit posted on the Notre Dame
// record beyond the six (P4-transfer-2: counted in full where no document
// states a limit), the standing card and the emails. A transfer course filed
// at the Ph.D. level decides only while the question is unanswered (or
// answered "One of each"). Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { unfinishedPhdEarlier } from '../src/engine/allocate.ts';
import { audit } from '../src/engine/audit.ts';
import type { CourseEntry, Student, Term } from '../src/engine/types.ts';
import { priorStudyLabel, unfinishedPhdElsewhere } from '../src/ui/program-history.ts';
import { buildRules } from './helpers.ts';
import { phdStudent, transferCourse } from './helpers/student.ts';

const t = (season: Term['season'], year: number): Term => ({ season, year });
const background = (elsewhereDegree?: 'masters' | 'phd' | 'both') => ({ bachelors: 'elsewhere' as const, graduate: 'elsewhere' as const, samePlace: false, finished: false, ...(elsewhereDegree ? { elsewhereDegree } : {}) });
const posted = (courseId: string, title: string): CourseEntry => ({
  courseId, title, credits: 3, term: t('spring', 2026), grade: 'IP', origin: 'transfer', institution: 'Purdue University', registeredLevel: 'graduate', fromNdTranscript: true,
  ndPosted: { term: t('spring', 2026), credits: 3, level: 'graduate', institution: 'Purdue University' },
} as CourseEntry);
const nd = (courseId: string, term: Term): CourseEntry => ({ courseId, credits: 3, term, grade: 'A', origin: 'nd' });
const record = (elsewhereDegree?: 'masters' | 'phd' | 'both', extra: CourseEntry[] = []): Student =>
  phdStudent({
    entryTerm: t('fall', 2025), bachelorsAwarded: t('spring', 2023), priorMs: 'unfinished', background: background(elsewhereDegree), gpa: 3.5,
    courses: [posted('CS 50300', 'Operating Systems'), posted('CS 52600', 'Information Security'), posted('CS 58000', 'Algorithm Design and Analysis'),
      nd('CSE 60641', t('fall', 2025)), nd('CSE 60111', t('fall', 2025)), nd('CSE 60321', t('spring', 2026)), nd('CSE 60535', t('spring', 2026)), nd('CSE 60770', t('fall', 2026)), ...extra],
  } as never);

describe('the answer “a Ph.D., not finished” decides (RT-060, Q6 (a))', () => {
  it('with no row filed at the Ph.D. level: no stated limit, posted credit counted in full, “Prior Ph.D., not completed”', () => {
    const s = record('phd');
    assert.equal(unfinishedPhdEarlier(s), true);
    assert.equal(unfinishedPhdElsewhere(s), true);
    assert.equal(priorStudyLabel(s), 'Prior Ph.D., not completed');
    const r = audit(s, buildRules(), '2027-01-20');
    const transfer = r.requirements.find((x) => x.id === 'phd.transfer')!;
    assert.match(transfer.detail, /besides 9 on your Notre Dame record, counted in full/);
    assert.doesNotMatch(transfer.detail, /over the transfer-credit cap/);
  });
  it('the answer “a master’s” keeps the six, even beside a row filed at the Ph.D. level', () => {
    const s = record('masters', [transferCourse('CS 59000', undefined, { degreeLevel: 'phd' })]);
    assert.equal(unfinishedPhdEarlier(s), false);
    assert.equal(priorStudyLabel(s), 'Prior M.S., not completed');
    assert.match(audit(s, buildRules(), '2027-01-20').requirements.find((x) => x.id === 'phd.transfer')!.detail, /6 of the 6 credits you may transfer are counted/);
  });
  it('unanswered, or “One of each”: the row filed at the Ph.D. level decides, as before', () => {
    assert.equal(unfinishedPhdEarlier(record(undefined)), false);
    assert.equal(unfinishedPhdEarlier(record(undefined, [transferCourse('CS 59000', undefined, { degreeLevel: 'phd' })])), true);
    assert.equal(unfinishedPhdEarlier(record('both')), false);
    assert.equal(unfinishedPhdEarlier(record('both', [transferCourse('CS 59000', undefined, { degreeLevel: 'phd' })])), true);
  });
  it('a finished earlier program is never an unfinished Ph.D.', () => {
    assert.equal(unfinishedPhdEarlier({ ...record('phd'), priorMs: 'completed' }), false);
  });
});
