// §4.4.3's committee window after a failed research component — "forming a
// final judgement on the case within 6 months" — is a department number, so
// it is the Parameters row research_qualifier_remediation_months (red-team
// RT-250; DGS 2026-12-11, question Q21, option 2). It was the literal 6 in the
// research row and the Milestones deadlines, and a row in the sheet was
// ignored. The scenarios phd-research-remediation-window-from-sheet (12) and
// -missing pin the row; these pin the Milestones boxes, the sentences' words,
// and the sheet's own diagnostics. Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makeParameters } from '../src/data/params.ts';
import type { SheetIssue } from '../src/data/types.ts';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const failed = (passed?: string): Student => ({
  ...phdStudent({ entryTerm: { season: 'fall', year: 2025 } }),
  milestones: { advisorIdentified: '2025-09-01', researchQualifierFailed: '2026-12-01', ...(passed ? { researchQualifierPassed: passed } : {}) },
});
const research = (student: Student, months: string | null, today: string) => {
  const report = audit(student, buildRules({ parameters: { research_qualifier_remediation_months: months } }), today);
  return { row: report.requirements.find((r) => r.id === 'phd.qualifier.research')!, boxes: report.milestoneDeadlines };
};

describe('the committee window after a failed research component is a Parameters row (RT-250)', () => {
  it('the Milestones boxes take the row’s months, in its own number', () => {
    const six = research(failed(), '6', '2027-01-10').boxes;
    assert.match(six?.researchQualifierFailed?.basis ?? '', /the DGS’s committee decides within six months of the fail \(§4\.4\.3\)/);
    const twelve = research(failed(), '12', '2027-01-10').boxes;
    assert.match(twelve?.researchQualifierFailed?.basis ?? '', /decides within 12 months of the fail/);
    assert.match(twelve?.researchQualifierPassed?.basis ?? '', /after the fail, the DGS’s committee decides within 12 months/);
    assert.notEqual(six?.researchQualifierFailed?.date, twelve?.researchQualifierFailed?.date);
  });
  it('with no pass yet, the open window and its chip follow the row', () => {
    const { row } = research(failed(), '12', '2027-07-01');
    assert.equal(row.status, 'in_progress');
    assert.match(row.detail, /The DGS’s committee decides within 12 months/);
    assert.match(row.deadline?.label ?? '', /— 12 months after the fail \(approximate\)/);
  });
  it('missing, a fail makes the row Cannot evaluate and leaves the boxes without a deadline; without a fail nothing changes', () => {
    const { row, boxes } = research(failed(), null, '2027-01-10');
    assert.equal(row.status, 'cannot_evaluate');
    assert.match(row.detail, /the rules sheet is missing 'research_qualifier_remediation_months'/);
    assert.equal(boxes?.researchQualifierFailed?.date, undefined);
    const noFail = { ...phdStudent({ entryTerm: { season: 'fall', year: 2025 } }), milestones: { researchQualifierPassed: '2026-12-01' } };
    const withRow = audit(noFail, buildRules(), '2027-01-10').requirements.find((r) => r.id === 'phd.qualifier.research')!;
    const without = research(noFail, null, '2027-01-10').row;
    assert.deepEqual([without.status, without.detail], [withRow.status, withRow.detail]);
  });
  it('the sheet’s own checks: missing is an error, 0 a warning, 6.5 refused', () => {
    const tab = (value: string | undefined): SheetIssue[] => {
      const raw = new Map([['research_qualifier_deadline_months', { value: '18', section: '§4.4.3', row: 2 }]]);
      if (value !== undefined) raw.set('research_qualifier_remediation_months', { value, section: '§4.4.3', row: 3 });
      const issues: SheetIssue[] = [];
      makeParameters(raw, issues);
      return issues.filter((i) => i.message.includes('research_qualifier_remediation_months'));
    };
    assert.ok(tab(undefined).some((i) => i.severity === 'error' && /missing the key 'research_qualifier_remediation_months'/.test(i.message)));
    assert.ok(tab('0').some((i) => i.severity === 'warning' && /is 0, so the committee’s window after a failed research component closes on the day of the fail/.test(i.message)));
    assert.ok(tab('6.5').some((i) => i.severity === 'error' && /not a whole number of months/.test(i.message)));
    assert.deepEqual(tab('6'), []);
  });
});
