// A time limit that falls on a term's first day (red-team RT-004). The eight
// and five years count from the entry term's nominal first day, so with no
// half-year shift they end on another term's first day — worded as already
// past on that day: "Due before Fall 2029", "passed at the start of Fall 2029"
// (DECISIONS 2026-09-05). Every comparison against such a date is exclusive
// (pastDeadline, src/engine/term.ts); a limit a leave moved to mid-term, and
// every end-of-term deadline, keep their own day. A simulated later semester's
// "today" is its first day (DECISIONS 2026-10-09), so a simulated Fall 2029
// must read what the real page reads in Fall 2029.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { pastDeadline } from '../src/engine/term.ts';
import type { Student } from '../src/engine/types.ts';
import { simulationToday } from '../src/ui/simulation.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const rules = buildRules();
const scenarioStudent = (name: string): Student => JSON.parse(readFileSync(new URL(`./scenarios/${name}.json`, import.meta.url), 'utf8')).student;
const row = (s: Student, today: string, id: string) => {
  const r = audit(s, rules, today).requirements.find((x) => x.id === id);
  assert.ok(r, `${id} is in the report`);
  return r;
};

describe('pastDeadline', () => {
  it('a term’s first day is already past on that day', () => {
    assert.equal(pastDeadline('2029-08-14', '2029-08-15'), false);
    assert.equal(pastDeadline('2029-08-15', '2029-08-15'), true);
    assert.equal(pastDeadline('2030-01-10', '2030-01-10'), true);
    assert.equal(pastDeadline('2030-06-01', '2030-06-01'), true);
  });
  it('an end-of-term or mid-term deadline includes its own day', () => {
    assert.equal(pastDeadline('2030-05-31', '2030-05-31'), false);
    assert.equal(pastDeadline('2030-06-01', '2030-05-31'), true);
    assert.equal(pastDeadline('2030-02-15', '2030-02-15'), false);
    assert.equal(pastDeadline('2030-02-16', '2030-02-15'), true);
  });
});

describe('the eight-year limit on its own day', () => {
  const s = scenarioStudent('clock-phd-8-year-limit-after');

  it('a simulated Fall 2029 reads Overdue, with the completion-status note', () => {
    const today = simulationToday({ season: 'fall', year: 2029 }, '2026-12-10');
    assert.equal(today, '2029-08-15');
    const r = row(s, today, 'phd.timeLimit');
    assert.equal(r.status, 'unmet');
    assert.equal(r.deadline?.state, 'overdue');
    assert.match(r.detail, /dissertation completion status \(Academic Code §6\.2\.6\.1\)/);
  });

  it('the Milestones card agrees: the defense box is overdue on that day, and a date on it is late', () => {
    const d = audit(s, rules, '2029-08-15').milestoneDeadlines!;
    assert.equal(d.defensePassed!.state, 'overdue');
    assert.equal(d.dissertationSubmitted!.state, 'overdue');
    const late = audit({ ...s, milestones: { ...s.milestones, defensePassed: '2029-08-15' } }, rules, '2029-09-01').milestoneDeadlines!;
    assert.equal(late.defensePassed!.state, 'late');
    const onTime = audit({ ...s, milestones: { ...s.milestones, defensePassed: '2029-08-14' } }, rules, '2029-09-01').milestoneDeadlines!;
    assert.equal(onTime.defensePassed!.state, 'done');
  });

  it('a defense on that day goes to the DGS; the day before is inside the limit', () => {
    const on = row({ ...s, milestones: { ...s.milestones, defensePassed: '2029-08-15' } }, '2029-09-01', 'phd.dissertation.defense');
    assert.equal(on.status, 'needs_dgs_review');
    assert.equal(on.statusLabel, 'Eligibility at risk');
    const before = row({ ...s, milestones: { ...s.milestones, defensePassed: '2029-08-14' } }, '2029-09-01', 'phd.dissertation.defense');
    assert.equal(before.status, 'met');
  });

  it('a limit one semester of leave moved to mid-term still includes its own day', () => {
    const leave = { ...s, leaveSemesters: 1 };
    const on = row(leave, '2030-02-15', 'phd.timeLimit');
    assert.equal(on.status, 'in_progress');
    assert.notEqual(on.deadline?.state, 'overdue');
    assert.equal(row(leave, '2030-02-16', 'phd.timeLimit').status, 'unmet');
  });

  it('an end-of-term deadline keeps its own day: a candidacy exam on the last day of semester 8 is on time', () => {
    const d = audit(phdStudent({ milestones: { candidacyPassed: '2030-05-31' } }), rules, '2030-06-15').milestoneDeadlines!;
    assert.equal(d.candidacyPassed!.state, 'done');
  });
});

describe('the five-year limit on its own day', () => {
  const s = scenarioStudent('clock-ms-5-year-limit-after');

  it('a simulated Fall 2029 reads Overdue', () => {
    const r = row(s, simulationToday({ season: 'fall', year: 2029 }, '2026-12-10'), 'ms.timeLimit');
    assert.equal(r.status, 'unmet');
    assert.equal(r.deadline?.state, 'overdue');
  });

  it('a project report accepted on that day is after the limit', () => {
    const on = row({ ...s, milestones: { ...s.milestones, projectReportAccepted: '2029-08-15' } }, '2029-09-01', 'ms.project.report');
    assert.equal(on.status, 'needs_dgs_review');
    assert.match(on.detail, /after the 5-year limit, which passed at the start of Fall 2029/);
    const before = row({ ...s, milestones: { ...s.milestones, projectReportAccepted: '2029-08-14' } }, '2029-09-01', 'ms.project.report');
    assert.equal(before.status, 'met');
  });
});
