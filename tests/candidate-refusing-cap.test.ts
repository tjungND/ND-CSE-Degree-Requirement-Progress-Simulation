// Red-team RT-054: a §5.2 candidate that counts nothing named the transfer
// allowance whatever refused it. A 40000-level course from an earlier Notre
// Dame program also draws on §4.2's six credits below the 60000 level: with the
// six full of the Ph.D.'s own courses it read "counts only if the DGS picks it —
// together the candidates exceed the 24-credit transfer allowance" with 0 of the
// 24 used. The line now names the cap that refused it, and says when no pick can
// add a credit.
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { buildRules } from './helpers.ts';

const rules = buildRules({ courses: [{ course_id: 'CSE 40243', set: { counts_toward_phd: 'yes' } }] });
const t = (season: 'fall' | 'spring', year: number) => ({ season, year });
const nd = (id: string, term: { season: 'fall' | 'spring'; year: number }) => ({ courseId: id, credits: 3, term, grade: 'A', origin: 'nd' });
const earlier = (id: string, term: { season: 'fall' | 'spring'; year: number }) => ({ courseId: id, credits: 3, term, grade: 'A', origin: 'transfer', institution: 'University of Notre Dame', degreeLevel: 'masters' });
const lineOf = (courses: object[], id: string) => {
  const s = { schemaVersion: 1, program: 'phd', entryTerm: t('fall', 2025), bachelorsAwarded: t('spring', 2022), priorMs: 'completed', background: { bachelors: 'elsewhere', graduate: 'nd-other', finished: true }, gpa: 3.7, milestones: {}, attestations: {}, courses };
  return audit(s as never, rules, '2027-03-20').courseLines.find((l) => l.courseId === id)!.text;
};
const own = [nd('CSE 40113', t('fall', 2025)), nd('CSE 40243', t('fall', 2025)), nd('CSE 60111', t('fall', 2025)), nd('CSE 60321', t('spring', 2026))];

it('the six full of the student’s own courses: no pick adds a credit, and the line names the six', () => {
  const line = lineOf([earlier('CSE 40567', t('fall', 2023)), ...own], 'CSE 40567');
  assert.doesNotMatch(line, /transfer allowance|counts only if the DGS picks it/, line);
  assert.match(line, /^waiting for the DGS — would add no credit even if approved — your other courses fill the 6-credit cap on courses below the 60000 level, so it could only take the place of one of them — a course from your earlier Notre Dame program \(§4\.2; §5\.2\)$/, line);
});
it('two candidates share the room left in the six: the pick decides, and the line names the six', () => {
  const line = lineOf([earlier('CSE 40567', t('fall', 2023)), earlier('CSE 40437', t('spring', 2024)), ...own.filter((c) => c.courseId !== 'CSE 40243')], 'CSE 40437');
  assert.match(line, /^waiting for the DGS — counts only if the DGS picks it — together the candidates exceed the 6-credit cap on courses below the 60000 level — /, line);
});
it('candidates refused by the transfer allowance itself read as before', () => {
  const ext = buildRules({ parameters: { phd_transfer_completed_ms_credits_max: '3' } });
  const s = { schemaVersion: 1, program: 'phd', entryTerm: t('fall', 2025), bachelorsAwarded: t('spring', 2022), priorMs: 'completed', background: { bachelors: 'elsewhere', graduate: 'nd-other', finished: true }, gpa: 3.7, milestones: {}, attestations: {}, courses: [earlier('CSE 60111', t('fall', 2023)), earlier('CSE 60321', t('spring', 2024))] };
  const lines = audit(s as never, ext, '2027-03-20').courseLines.map((l) => l.text);
  assert.ok(lines.some((l) => /counts only if the DGS picks it — together the candidates exceed the 3-credit transfer allowance/.test(l)), lines.join(' | '));
});
