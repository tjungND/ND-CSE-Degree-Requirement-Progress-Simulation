// The review request's "Why" is written by the student to the DGS (red-team
// RT-187, 2026-12-10): it carried the page's reason as the page says it to the
// student — "your Notre Dame transcript", "the admission you gave", "check
// that term under Your standing", "say so in the earlier-degrees questions in
// the Transcripts card" — where the advisor summary of the same record already
// says it in the first person with the step cut (DECISIONS 2026-12-04, "Drop
// the page steps"; 2026-09-28, the Why "is voiced from the student").
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { coursesNeedingDgsReview } from '../src/engine/review.ts';
import { buildCombinedReviewRequest, reviewRequestCourses } from '../src/ui/review-request.ts';
import { allScenarios, buildRules } from './helpers.ts';

/** The Why lines of a text request, with quoted text (a handbook sentence)
 * taken out — a quotation keeps its own words. */
const whyLines = (text: string): string[] =>
  text
    .split('\n')
    .filter((l) => /^ {3}Why: /.test(l))
    .map((l) => l.replace(/“[^”]*”/g, '“…”'));

const PAGE_STEP = /\bunder (?:Milestones|Your standing|My standing|Coursework|Full-time terms|Special situations)\b|\bTranscripts card\b|\bsend the review request\b|\bthis page\b/i;
const SECOND_PERSON = /\b(?:you|your|yours|yourself)\b/i;

describe('the review request’s Why is the student’s, with no page step (RT-187)', () => {
  it('no scenario’s review request says “you” or a page step in a Why line', () => {
    let checked = 0;
    for (const sc of allScenarios()) {
      const rules = buildRules(sc.rules.patch);
      const pending = coursesNeedingDgsReview(sc.student, rules, sc.today);
      if (pending.length === 0) continue;
      const { nd, external } = reviewRequestCourses(pending, () => 'Master’s');
      const { text } = buildCombinedReviewRequest({ priorStudy: 'None', nd, external, decider: sc.student.program === 'mscse' ? 'ADGS' : 'DGS' });
      for (const why of whyLines(text)) {
        checked++;
        assert.doesNotMatch(why, PAGE_STEP, `${sc.name}: ${why}`);
        assert.doesNotMatch(why, SECOND_PERSON, `${sc.name}: ${why}`);
      }
    }
    assert.ok(checked > 50, `Why lines checked: ${checked}`);
  });
  it('the 4+1 admission after the bachelor’s reads in the first person, the step cut', () => {
    const sc = allScenarios().find((x) => x.name === 'mscse-4plus1-gr-row-admitted-after-bachelors');
    assert.ok(sc, 'the scenario');
    const pending = coursesNeedingDgsReview(sc.student, buildRules(sc.rules.patch), sc.today);
    const { nd, external } = reviewRequestCourses(pending, () => 'Master’s');
    const why = whyLines(buildCombinedReviewRequest({ priorStudy: 'None', nd, external, decider: 'ADGS' }).text).join('\n');
    assert.match(why, /my Notre Dame transcript registers it at the graduate level/);
    assert.match(why, /the Integrated-program admission I gave/);
    assert.doesNotMatch(why, /check that term/);
  });
});

describe('a page card or the review request is cut from an email’s statement (RT-187/188)', async () => {
  const { firstPerson, withoutPageForm } = await import('../src/ui/email-why.ts');
  it('a sentence naming the Transcripts card', () => {
    assert.equal(
      withoutPageForm('taken as an undergraduate outside the Integrated 4+1 program; the DGS decides. If you were in the 4+1, say so in the earlier-degrees questions in the Transcripts card'),
      'taken as an undergraduate outside the Integrated 4+1 program; the DGS decides',
    );
  });
  it('a clause, keeping the citation it ends with — even one with a “;” inside', () => {
    assert.equal(
      withoutPageForm('The four semesters are counted from Fall 2024 because the semester you transferred is not entered — enter it with “Change” beside your earlier degrees in the Transcripts card (§4.4 “of starting”; DGS 2026-10-03)'),
      'The four semesters are counted from Fall 2024 because the semester you transferred is not entered (§4.4 “of starting”; DGS 2026-10-03)',
    );
    assert.equal(withoutPageForm('waiting for the DGS — no transfer decision recorded yet; send the review request so the DGS can enter it (§5.2)'), 'waiting for the DGS — no transfer decision recorded yet (§5.2)');
    assert.equal(withoutPageForm('not in the course rules yet — send the review request so the DGS can enter it; a course from outside CSE also needs your advisor’s approval (§4.2)'), 'not in the course rules yet; a course from outside CSE also needs your advisor’s approval (§4.2)');
  });
  it('a statement that is only the step', () => {
    assert.equal(withoutPageForm('Send the review request from the Transcripts card'), '');
  });
  it('a quotation keeps its own words in the first person', () => {
    assert.equal(firstPerson('passed under the earlier rules, as you attested under “Approvals you already have”'), 'passed under the earlier rules, as I attested under “Approvals you already have”');
  });
});
