// An allowance card's meter sentence is dropped beside its meter whatever its
// limit (red-team RT-175, 2026-12-10), and a first sentence runs on past the
// stop of "Ph.D." (RT-178). The pattern took only a whole-number limit, so a
// Parameters cap of 7.5 showed "3 of 7.5 used" and then "3 of the 7.5 …
// used." on the card, in Next steps and in the advisor email; and its [^.]*
// stopped at the dots of "Ph.D.", as firstSentence did, which cut the Next
// steps row at "… degree and the Ph.D." with no ellipsis. Invented records.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import type { Student } from '../src/engine/types.ts';
import { advisorSummary } from '../src/ui/advisor-summary.ts';
import { ALLOWANCE_METER_LEAD, ALLOWANCE_METER_ONLY, attentionText, firstSentence } from '../src/ui/report.ts';
import { buildRules, loadScenario } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

const ms: Student = {
  ...phdStudent(),
  program: 'mscse',
  msOption: 'project',
  entryTerm: { season: 'fall', year: 2025 },
  gpa: 3.6,
  courses: [
    { courseId: 'CSE 60641', credits: 3, term: { season: 'fall', year: 2025 }, grade: 'A', origin: 'nd' },
    { courseId: 'MATH 60210', title: 'Invented Algebra', credits: 3, term: { season: 'spring', year: 2026 }, grade: 'A-', origin: 'nd' },
  ],
};
const opts = { todayIso: '2026-12-10', entryTerm: 'Fall 2025', priorStudy: 'No prior graduate degree', gpa: 3.6 };

describe('an allowance’s meter sentence is not repeated (RT-175, RT-178)', () => {
  it('the pattern takes a fractional amount or limit, and a label naming the Ph.D.', () => {
    for (const s of [
      '3 of the 7.5 non-CSE allowance credits used.',
      '0 of the 7.5 non-CSE allowance credits used',
      '3 of the 4.5 credits below the 60000 level used.',
      '6 of the 6 credits that may still count toward both your bachelor’s degree and the Ph.D. used.',
      '4.5 of the 4.5 credits that may still count toward both your bachelor’s degree and the Ph.D. used.',
    ])
      assert.ok(ALLOWANCE_METER_ONLY.test(s), s);
    assert.ok(!ALLOWANCE_METER_ONLY.test('3 of the 9 non-CSE allowance credits used. Needs approval: MATH 60210.'));
    assert.equal('3 of the 7.5 non-CSE allowance credits used. Needs approval: MATH 60210.'.replace(ALLOWANCE_METER_LEAD, ''), 'Needs approval: MATH 60210.');
  });

  it('a 7.5 cap: Next steps and the advisor email drop the meter sentence, as with 9', () => {
    for (const cap of ['7.5', '9']) {
      const report = audit(ms, buildRules({ parameters: { ms_noncse_credits_max: cap } }), '2026-12-10');
      const row = report.requirements.find((r) => r.id === 'ms.cap.noncse')!;
      assert.ok(row.detail.startsWith(`3 of the ${cap} non-CSE allowance credits used.`), row.detail);
      assert.equal(attentionText(row), '', `cap ${cap}`);
      assert.ok(!advisorSummary(report, opts).text.includes(`3 of the ${cap} non-CSE`), `cap ${cap}`);
    }
  });

  it('the bachelor’s-shared allowance: its meter sentence goes like the others', () => {
    const sc = loadScenario('phd-bs-nd-double-count-cap');
    const row = audit(sc.student as Student, buildRules(sc.rules.patch), sc.today!).requirements.find((r) => r.id === 'phd.cap.sharedbs')!;
    assert.equal(attentionText(row), '');
  });
});

describe('a first sentence runs on past “Ph.D.” (RT-178)', () => {
  it('a stop after an abbreviation the sentence runs on from does not end it', () => {
    assert.equal(firstSentence('6 of the 6 credits that may still count toward both your bachelor’s degree and the Ph.D. used. Needs approval: CSE 60641.'), '6 of the 6 credits that may still count toward both your bachelor’s degree and the Ph.D. used.');
    const long = 'Semesters are counted from Fall 2023, your Ph.D. entry — the MSCSE you finished before it does not count toward the eight (§4.5).';
    const cut = firstSentence(long);
    assert.ok(cut.endsWith('…') && !cut.endsWith('Ph.D.'), cut);
    const moved = firstSentence('Semesters are counted from Fall 2023, when you started the MSCSE — a transfer into the Ph.D. program keeps its clocks (§4.5).');
    assert.ok(!moved.endsWith('Ph.D.'), moved);
  });
  it('a sentence that ends at “Ph.D.” still ends there; a stop inside “§4.4.1” never ends one', () => {
    assert.equal(firstSentence('It counts toward the Ph.D. The Graduate School decides the rest.'), 'It counts toward the Ph.D.');
    assert.equal(firstSentence('All three components of §4.4.1 are done. More text follows.'), 'All three components of §4.4.1 are done.');
    assert.equal(firstSentence('Short and whole'), 'Short and whole');
  });
});
