// Status algebra. Small on purpose so it can be exhaustively unit-tested.
//
// Certainty ladder per credit (best → worst):
//   definite    — passed final grade, rules sheet (or an attestation) says it counts
//   in_progress — registered, no final grade yet (decision Q1)
//   provisional — needs someone's sign-off: dgs_approval rows, unknown courses,
//                 free-text non-CSE courses, any transfer (§5.2)
// A threshold row's status is the certainty of the worst credit actually needed
// — except that "Conditionally met" (needs_dgs_review) belongs only on a row
// the approvals alone would meet (red-team RT-059, 2026-12-10): when the
// in-progress credits are needed as well, the row is In progress.
import { deadlineHorizon } from './term.ts';
import type { DeadlineInfo, Status } from './types.ts';

/** An OPEN deadline (today is not past it): 'due_soon' with its horizon when
 * it falls in this semester or the next (DGS 2026-09-28 — one semester's
 * notice, replacing the 120-day rule), else 'upcoming'. Every row with a
 * deadline builds its open state here, so the alert means the same thing on
 * every row. */
export function openDeadline(date: string, today: string, label: string): DeadlineInfo {
  const horizon = deadlineHorizon(date, today);
  return { date, approx: true, label, ...(horizon ? { state: 'due_soon', horizon } : { state: 'upcoming' }) };
}

export type Tier = 'definite' | 'in_progress' | 'provisional';

export interface TierSums {
  definite: number;
  in_progress: number;
  provisional: number;
}

export const ZERO_SUMS: TierSums = { definite: 0, in_progress: 0, provisional: 0 };

/** Σ ≥ N with the certainty ladder. `required === undefined` means the rules
 * sheet is missing the parameter → cannot evaluate (never silently pass). */
export function thresholdStatus(sums: TierSums, required: number | undefined): Status {
  if (required === undefined) return 'cannot_evaluate';
  // Within a millionth of a credit is the minimum reached: credits are
  // decimals added in binary floating point, and a sum of exactly 24 must
  // never read short of 24 (credit-transfer review 2026-10-28; the allocator
  // keeps its sums on exactCredits' grid, this is the second guard).
  const reached = (n: number) => n >= required - 1e-6;
  if (reached(sums.definite)) return 'met';
  // "Conditionally met — satisfied once the approval the row names is
  // recorded" (the page's key, clarity review 2026-09-26): exactly when the
  // passed credits and those waiting for an approval reach the minimum. With
  // in-progress credits needed too, recording the approval would leave the row
  // short, so it is In progress (red-team RT-059, 2026-12-10). The approvals
  // test comes before the in-progress one so that neither a course passing
  // nor one more passed course ever moves a row further behind on the page
  // (DGS pill order 2026-10-27): 18 passed + 3 in progress + 6 waiting would
  // otherwise read Conditionally met, and 21 + 3 + 6 In progress.
  if (reached(sums.definite + sums.provisional)) return 'needs_dgs_review';
  if (reached(sums.definite + sums.in_progress + sums.provisional)) return 'in_progress';
  return 'unmet';
}

/** Worst-first combination for umbrella rows (e.g. §4.4's three qualifier
 * parts). In progress outranks waiting for the DGS (red-team RT-030; DGS
 * 2026-12-11, question 5: option 1): "Conditionally met — satisfied once the
 * approval the row names is recorded" belongs only on an umbrella whose open
 * parts are all approvals, as on a credit row (thresholdStatus, RT-059). The
 * core card (src/ui/report.ts behindRank) and the candidacy card's core line
 * (requirements/phd.ts) rank the two the same way. */
const COMBINE_ORDER: Status[] = [
  'unmet',
  'cannot_evaluate',
  'in_progress',
  'needs_dgs_review',
  'met',
];

export function combineAll(children: Status[]): Status {
  const real: Status[] = children.filter((s) => s !== 'not_applicable');
  if (real.length === 0) return 'not_applicable';
  for (const s of COMBINE_ORDER) {
    if (real.includes(s)) return s;
  }
  return 'met';
}

/** Milestone-with-deadline semantics (decisions Q17b, Q22):
 *  done before the deadline → met; done after → needs DGS review;
 *  not done, deadline ahead → in progress; not done, deadline past → unmet.
 *
 * An extension the DGS granted under §4.4 ("the DGS may extend the deadline on
 * a case-by-case basis") is ONE ADDITIONAL SEMESTER (DGS 2026-09-13), passed
 * in as the extended deadline itself rather than as a bare "forgive it" flag.
 * The old boolean had no time bound at all: a research qualifier five years
 * past its deadline still read "due soon" against the original date, forever,
 * and a pass years late was indistinguishable from one two weeks late. Every
 * comparison below is against the extended date when there is one, so the
 * extension runs out on schedule and the wording keeps the trace. */
export function deadlineStatus(args: {
  doneOn?: string; // ISO date the milestone happened, if it did
  deadline: { date: string; approx: boolean };
  today: string;
  deadlineLabel: string; // human phrase, e.g. "the end of Spring 2030" — a semester, never a date (2026-09-05)
  /** The DGS's extension: its end date, that date as a semester phrase, and
   * how many semesters it is (DGS 2026-10-03: any number; the wording names it). */
  extension?: { date: string; label: string; semesters?: number };
  /** What a LATE completion means, when it is not "confirm the DGS extended
   * the deadline" — §4.5's candidacy exam has no DGS extension; a late pass
   * means probation and discontinued funding at the Graduate School (Academic
   * Code §6.2.8; policy review 2026-10-03). */
  lateWording?: string;
}): { status: Status; deadline: DeadlineInfo; lateNote?: string } {
  const { doneOn, deadline, today, deadlineLabel, extension, lateWording } = args;
  const approxSuffix = deadline.approx ? ' (approximate)' : '';
  const effectiveDate = extension?.date ?? deadline.date;
  const extensionWord = extension?.semesters !== undefined && extension.semesters !== 1 ? `${extension.semesters}-semester` : 'one-semester';
  if (doneOn) {
    if (doneOn <= deadline.date) {
      return {
        status: 'met',
        deadline: { ...deadline, state: 'done', label: `Done ${doneOn}` },
      };
    }
    if (extension && doneOn <= extension.date) {
      return {
        status: 'met',
        deadline: { ...deadline, state: 'done', label: `Done ${doneOn} — within the DGS’s ${extensionWord} extension` },
        lateNote: `completed after ${deadlineLabel}${approxSuffix}, within the ${extensionWord} extension the DGS granted (${extension.label})`,
      };
    }
    return {
      status: 'needs_dgs_review',
      deadline: { ...deadline, state: 'done', label: `Done ${doneOn} — after ${extension ? extension.label : deadlineLabel}` },
      lateNote: extension
        ? `completed after ${extension.label}${approxSuffix} — later than the ${extensionWord} extension allows; confirm with the DGS`
        : `completed after ${deadlineLabel}${approxSuffix} — ${lateWording ?? 'confirm the DGS extended the deadline'}`,
    };
  }
  if (today > effectiveDate) {
    return {
      status: 'unmet',
      deadline: {
        ...deadline,
        date: effectiveDate,
        state: 'overdue',
        label: extension
          ? `Overdue — the DGS’s ${extensionWord} extension ran out at ${extension.label}${approxSuffix}`
          : `Overdue — the deadline was ${deadlineLabel}${approxSuffix}`,
      },
    };
  }
  // "Due soon" is one semester's notice (DGS 2026-09-28), not a count of days.
  return {
    status: 'in_progress',
    deadline: {
      ...openDeadline(effectiveDate, today, extension ? `Due by ${extension.label}${approxSuffix} — the DGS’s ${extensionWord} extension of ${deadlineLabel}` : `Due by ${deadlineLabel}${approxSuffix}`),
      approx: deadline.approx,
    },
  };
}
