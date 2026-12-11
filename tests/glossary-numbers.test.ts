// The report's "Terms used here" glossary reads the numbers its cards read
// (red-team RT-142, 2026-12-10). P4-data-5 (DECISIONS 2026-10-12) made the card
// titles follow the Parameters tab and RT-141 the sentences around them; the
// glossary still spelled the handbook's ten numbers, so after a Parameters edit
// — the whole change, MAINTENANCE §2 says — the page stated two numbers for
// one rule ("At least 27 credits of regular courses" on the card, "the 24
// regular-course credits" in the glossary). The admission-to-candidacy entry
// states the Graduate School's own numbers and stays as written (README § A5b).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { glossaryEntries } from '../src/ui/report.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const TODAY = '2026-12-10';
const phd = phdStudent();
const mscse: Student = { ...phdStudent(), program: 'mscse', msOption: 'project' };

/** Every number is stricter than the handbook's, so the Graduate School's
 * floors (src/data/params.ts) leave each one as set. */
const TIGHT = {
  gpa_min: '3.3',
  phd_regular_credits_min: '27',
  ms_regular_credits_min: '27',
  ms_project_credits_min: '7',
  fulltime_credits_min: '10',
  phd_residency_semesters: '5',
  qualifier_deadline_semesters: '5',
  category_courses_required: '4',
  category_min_grade: 'B+',
  research_qualifier_deadline_months: '13',
  candidacy_deadline_semester: '7',
  phd_transfer_window_years: '4',
};

function glossaryText(student: Student, parameters?: Record<string, string>): string {
  const report = audit(student, buildRules(parameters ? { parameters } : undefined), TODAY);
  return glossaryEntries(report.program, report.summerFullTimeCredits, report.glossaryNumbers)
    .map(([term, text]) => `${term}: ${text}`)
    .join('\n');
}

const HANDBOOK_PHD = [
  'continuation, candidacy and graduation require at least 3.0.',
  'Only regular courses count toward the 24 regular-course credits',
  'register for at least nine credit hours',
  'Full-time status for four consecutive semesters, not counting summer sessions',
  'all to be completed within four semesters of starting',
  'Three courses from three distinct specialization groups, each passed with a B or higher.',
  'Within 18 months of entering the program',
  'before the end of your eighth semester in the program.',
  'within §5.2’s caps and five-year window',
];
const HANDBOOK_MSCSE = [
  'continuation, candidacy and graduation require at least 3.0.',
  'Only regular courses count toward the 24 regular-course credits',
  'register for at least nine credit hours',
  'Six credits of Master’s project (CSE 68902) or Master’s thesis direction (CSE 68901), in addition to the 24 regular-course credits.',
];
/** The Graduate School's own entry (Academic Code §6.2.9; DGS Handbook §3.22.3). */
const ADMISSION = 'it needs the OCE passed, four consecutive full-time semesters, the coursework complete with a cumulative GPA of 3.0 or better';

describe('the glossary reads the numbers its cards read (RT-142)', () => {
  it('with today’s sheet each entry reads as it always has', () => {
    const p = glossaryText(phd);
    for (const s of HANDBOOK_PHD) assert.ok(p.includes(s), `Ph.D. glossary: ${s}`);
    assert.ok(p.includes(ADMISSION));
    const m = glossaryText(mscse);
    for (const s of HANDBOOK_MSCSE) assert.ok(m.includes(s), `MSCSE glossary: ${s}`);
  });

  it('a tightened sheet reaches every entry, as it reaches the cards', () => {
    const p = glossaryText(phd, TIGHT);
    for (const s of HANDBOOK_PHD) assert.ok(!p.includes(s), `the Ph.D. glossary still reads the handbook’s number: ${s}`);
    for (const s of [
      'require at least 3.3.',
      'count toward the 27 regular-course credits',
      'register for at least ten credit hours',
      'Full-time status for five consecutive semesters',
      'within five semesters of starting',
      'Four courses from three distinct specialization groups, each passed with a B+ or higher.',
      'Within 13 months of entering the program',
      'before the end of your seventh semester in the program.',
      'caps and four-year window',
    ])
      assert.ok(p.includes(s), `Ph.D. glossary: ${s}`);
    // The Graduate School's numbers do not follow the sheet.
    assert.ok(p.includes(ADMISSION));
    const m = glossaryText(mscse, TIGHT);
    for (const s of HANDBOOK_MSCSE) assert.ok(!m.includes(s), `the MSCSE glossary still reads the handbook’s number: ${s}`);
    assert.ok(m.includes('Seven credits of Master’s project (CSE 68902) or Master’s thesis direction (CSE 68901), in addition to the 27 regular-course credits.'));
    assert.ok(m.includes('require at least 3.3.') && m.includes('at least ten credit hours'));
  });

  it('with no numbers (a key missing) each entry reads the handbook’s, as a title does', () => {
    const p = glossaryEntries('phd').map(([t, x]) => `${t}: ${x}`).join('\n');
    for (const s of HANDBOOK_PHD) assert.ok(p.includes(s), `Ph.D. glossary without numbers: ${s}`);
  });

  it('a one-course specialization and an A- floor read in the singular, with “an”', () => {
    const p = glossaryEntries('phd', undefined, { categoryCourses: 1, categoryGroups: 1, categoryMinGrade: 'A-' }).map(([, x]) => x).join('\n');
    assert.ok(p.includes('One course from one specialization group, passed with an A- or higher.'), p);
  });
});
