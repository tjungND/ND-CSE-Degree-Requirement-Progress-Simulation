// The numbers Your standing's sentences repeat from the Parameters tab
// (red-team RT-141), read as the card titles read them (policy review round 4,
// P4-data-5; DECISIONS 2026-10-12): a Parameters edit is the whole change
// (MAINTENANCE §2, "That's it"), so it reaches these sentences as it reaches
// the cards. The handbook's own number with the key missing, as the titles
// do. The Graduate School's own numbers (README § A5b) stay in code: the
// eighth semester of admission to candidacy among them.
import type { Rules } from '../data/types.ts';
import type { Program } from '../engine/types.ts';
import { countWord, ordinalWord } from '../engine/requirements/context.ts';
import { ADMISSION_DEADLINE_SEMESTER } from '../engine/requirements/phd.ts';

/** "eight" (Ph.D.) or "five" (MSCSE): the degree's time limit in years. */
export function timeLimitYearsWord(rules: Rules, program: Program): string {
  return program === 'mscse' ? countWord(rules.parameters.number('ms_time_limit_years'), 5) : countWord(rules.parameters.number('phd_time_limit_years'), 8);
}

/** "five": §5.2's transfer window in years. */
export function transferWindowWord(rules: Rules, program: Program): string {
  return countWord(rules.parameters.number(program === 'mscse' ? 'ms_transfer_window_years' : 'phd_transfer_window_years'), 5);
}

/** "nine": the non-CSE allowance (§3.2, §4.2). */
export function nonCseWord(rules: Rules, program: Program): string {
  return countWord(rules.parameters.number(program === 'mscse' ? 'ms_noncse_credits_max' : 'phd_noncse_6xxxx_credits_max'), 9);
}

/** The Oral Candidacy Exam's semester (§4.5, the sheet's) and admission to
 * candidacy's (the Graduate School's eighth), as one phrase or two. */
export function candidacySemesters(rules: Rules): { oce: number; same: boolean; oceWord: string; admissionWord: string } {
  const oce = rules.parameters.number('candidacy_deadline_semester') ?? ADMISSION_DEADLINE_SEMESTER;
  return { oce, same: oce === ADMISSION_DEADLINE_SEMESTER, oceWord: ordinalWord(oce), admissionWord: ordinalWord(ADMISSION_DEADLINE_SEMESTER) };
}

/** "the eighth semester for the OCE and for admission to candidacy", or each
 * deadline's own semester when the sheet sets the OCE's apart. */
export function candidacySemestersPhrase(rules: Rules): string {
  const c = candidacySemesters(rules);
  return c.same ? `the ${c.oceWord} semester for the OCE and for admission to candidacy` : `the ${c.oceWord} semester for the OCE and the ${c.admissionWord} for admission to candidacy`;
}

/** What a medical leave or an accommodation in time moves besides the time
 * limit (DGS 2026-10-05): "one before the end of your eighth semester of
 * enrollment also moves the eighth-semester deadlines for …", with `verb`
 * "moves" or "extends" and `before` the event's own words ("before the end
 * of", "for a birth or adoption in or before"). */
export function candidacyShiftClause(rules: Rules, before: string, verb: string, deadlines: { oce: string; admission: string }): string {
  const c = candidacySemesters(rules);
  return c.same
    ? `one ${before} your ${c.oceWord} semester of enrollment also ${verb} the ${c.oceWord}-semester deadlines for ${deadlines.oce} and for ${deadlines.admission}`
    : `one ${before} your ${c.oceWord} semester of enrollment also ${verb} the deadline for ${deadlines.oce}, and one ${before} your ${c.admissionWord} the deadline for ${deadlines.admission}`;
}
