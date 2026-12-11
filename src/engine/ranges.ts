// The numeric ranges the entry form advertises — enforced, not decorative
// (interface review R1, 2026-09-18: the `min`/`max` attributes on every number
// field were read by nothing, so a GPA of 35 stored as 35 and rendered
// "Cumulative GPA 35.00 meets the 3.0 minimum" under a green Met pill).
//
// One table, read by the form, by the save-file loader, by the transcript
// import and by the engine, so all four refuse the same values and say the
// same sentence.
//
// These are NOT handbook policy and NOT sheet parameters: they are the shape
// of the number itself — Notre Dame's grade points run 0.00–4.00, a course is
// worth some credits, a term has a year. The §2.2 MINIMUM a student must keep
// is policy and still comes from the sheet (`gpa_min`), as does every other
// threshold (CLAUDE.md: "policy lives in the sheet, structure lives in code").

export type NumberRange = {
  min: number;
  /** Absent = open-ended above. Every range here has one: the years' is the
   * technical `LAST_YEAR`, not a bound a student is told (see `tooHigh`). */
  max?: number;
  /** Said in place of the bounds for a value above `max` where `max` is a
   * technical ceiling rather than a bound a student would recognise — the
   * years' 9999 (red-team RT-145): "must have four digits". Every other
   * sentence says such a range as open-ended, "2000 or later", as the DGS's
   * 2026-09-18 ruling (no maximum year) has it worded since. */
  tooHigh?: string;
  /** How many decimals the bounds are written with in a message. */
  decimals: number;
  /** A whole number only — the years (red-team RT-145, 2026-12-10): a year of
   * 2025.5 names no semester, and the page printed "Fall NaN". Not keyed on
   * `decimals`: a course's credits are written without decimals but may be
   * fractional (0.5, 2.67). */
  integer?: true;
  /** Subject of the refusal sentence, e.g. "A cumulative GPA". */
  what: string;
  /** Where the student can find the right value. */
  help: string;
};

/** §2.2's GPA is the registrar's cumulative figure, on Notre Dame's 4.00 scale. */
export const GPA_RANGE: NumberRange = {
  min: 0,
  max: 4,
  decimals: 2,
  what: 'A cumulative GPA',
  help: 'Check the figure on your transcript and enter it again.',
};

/** One course's Notre Dame credit hours. Fifteen is the most any single course
 * may be worth (DGS 2026-09-18), so this bound holds everywhere Notre Dame
 * credits are entered — the add-course form, a Notre Dame transcript's preview
 * rows, and a saved file's Notre Dame rows. A previous university's printed
 * figure is not Notre Dame credit: it takes `PRINTED_CREDITS_RANGE` (red-team
 * RT-310, Q2; DGS 2026-12-11, the suggested answer (2)). */
export const COURSE_CREDITS_RANGE: NumberRange = {
  min: 0,
  max: 15,
  decimals: 0,
  what: 'The credits for one course',
  help: 'Your transcript prints the credit hours beside each course.',
};

/** The credits a previous university prints for one course, kept as printed —
 * UK and Australian credit points, ECTS, quarter units — up to the transcript
 * reader's own ceiling (src/transcript/external.ts `asCreditsWide`, 120), and
 * converted to Notre Dame credits when the audit runs (the Universities tab's
 * credit_factor, an ExternalCourses row's nd_credits; a printed figure with
 * neither waits for the DGS as it is). The fifteen of COURSE_CREDITS_RANGE
 * bounds Notre Dame credits, not this (red-team RT-310, question Q2; DGS
 * 2026-12-11: "For all other waiting items, I'll follow your picks" — (2)):
 * a 30-ECTS thesis at a factor of 0.5 counts 15 Notre Dame credits on every
 * visit, where the loader used to set it to 0 at the next page load. */
export const PRINTED_CREDITS_RANGE: NumberRange = {
  min: 0,
  max: 120,
  decimals: 0,
  what: 'The credits printed for one course',
  help: 'Enter the credits as your transcript prints them.',
};

/** The last year the page can reason about (red-team RT-145; DGS 2026-12-11,
 * "For all other waiting items, I'll follow your picks" — the suggested
 * ceiling). Every date is compared as YYYY-MM-DD text, which misorders a
 * five-digit year ("20255-01-10" sorts before "2026-…"), and the report
 * printed "Spring 20256". This is where the arithmetic stops, not a policy
 * bound: the DGS's 2026-09-18 ruling ("do not have a maximum bound for the
 * year") still governs what a student may plan, and no sentence names 9999. */
export const LAST_YEAR = 9999;

/** A whole year up to `LAST_YEAR` — the loader's test for a term in a saved
 * file or the browser's storage (whole years: red-team RT-179; the ceiling:
 * RT-145). No floor here: a stored year before 2000 is not corrected on load
 * (2026-09-18); the boxes and the imports refuse one. */
export function isUsableYear(year: unknown): year is number {
  return Number.isInteger(year) && (year as number) <= LAST_YEAR;
}

/** The year of a term a student took a course in, or entered the program in.
 * Open-ended above as far as a student is told (DGS 2026-09-18: “do not have
 * a maximum bound for the year”) — a term may be as far ahead as the student
 * plans, up to the technical `LAST_YEAR`. The floor is
 * 2000, here and in every transcript preview: coursework older than that
 * settles nothing either degree asks about (§5.2's transfer window is five
 * years). */
export const TERM_YEAR_RANGE: NumberRange = {
  min: 2000,
  max: LAST_YEAR,
  tooHigh: 'have four digits',
  decimals: 0,
  integer: true,
  what: 'A term year',
  help: 'Enter the four-digit year of the semester.',
};

/** The year a bachelor's degree was awarded — earlier than any term of this
 * program, and the switch §5.2 turns on (a graduate course dated in or before
 * it earns no transfer credit). ONE rule for every year (DGS 2026-09-18, asked
 * directly): floor 2000, no ceiling but the technical `LAST_YEAR`. The floor
 * was 1970; the DGS was shown that 2000 refuses a returning student whose
 * bachelor's degree is older than that, and chose the single rule anyway. */
export const BACHELORS_YEAR_RANGE: NumberRange = {
  min: 2000,
  max: LAST_YEAR,
  tooHigh: 'have four digits',
  decimals: 0,
  integer: true,
  what: 'The year a bachelor’s degree was awarded',
  help: 'Enter the four-digit year your degree was conferred.',
};

/** A count of semesters — on medical leave, with a childbirth or adoption
 * accommodation, or on leave for another reason (red-team RT-147,
 * 2026-12-10). Twenty is the bound the three boxes have advertised since
 * 2026-10-03 and the one a saved file is read with; a count is a whole
 * number. Out of range, the boxes used to erase the count and the semesters
 * entered for it (1.5, -2) or store 20 (99), without a word. */
export const SEMESTER_COUNT_RANGE: NumberRange = {
  min: 0,
  max: 20,
  decimals: 0,
  integer: true,
  what: 'A number of semesters',
  help: 'Enter how many semesters, as a whole number.',
};
/** Is this value one the app may keep? A value that is not a finite number at
 * all fails too: a hand-edited save file can carry `"four point oh"`, and
 * before this check it reached the §2.2 row and threw on `.toFixed()`. */
export function inRange(value: unknown, range: NumberRange): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= range.min &&
    (range.max === undefined || value <= range.max) &&
    (range.integer !== true || Number.isInteger(value))
  );
}

/** The cumulative GPA only where it is a figure the app may reason FROM.
 * Every gate that compares the GPA to §2.2's minimum reads it through here
 * (interface review R1, 2026-09-18): the §2.2 row says an off-scale figure
 * cannot be checked, so no other row in the same report may go on to say
 * "yours is -2.00" — and the §4.5 candidacy gate used to throw outright on a
 * `null` one. */
export function usableGpa(gpa: unknown): number | undefined {
  return inRange(gpa, GPA_RANGE) ? gpa : undefined;
}

/** The ceiling a sentence names, if any: none where the range has none or
 * where it is technical (`tooHigh` — the years). */
function statedMax(range: NumberRange): number | undefined {
  return range.tooHigh === undefined ? range.max : undefined;
}

/** The bounds as a refusal sentence says them: "between 0.00 and 4.00", or
 * "2000 or later" where no ceiling is stated (only the year ranges, hence
 * "later" rather than "more"). */
function rangeBounds(range: NumberRange): string {
  const min = range.min.toFixed(range.decimals);
  const max = statedMax(range);
  return max === undefined ? `${min} or later` : `between ${min} and ${max.toFixed(range.decimals)}`;
}

/** The same bounds where a sentence wants a span: "0.00–4.00", "2000 or later". */
export function rangeSpan(range: NumberRange): string {
  const min = range.min.toFixed(range.decimals);
  const max = statedMax(range);
  return max === undefined ? `${min} or later` : `${min}–${max.toFixed(range.decimals)}`;
}

/** A value as a student reads it back — whatever it was, never rounded.
 * A number takes the range's own precision only where that is exact (35 →
 * "35.00"); otherwise it is printed as it stands (15.5 stays "15.5"). Rounding
 * would name a figure the student never entered, and for 15.5 credits or a GPA
 * of 4.001 it would name one INSIDE the range the same sentence calls for.
 * Anything that is not a finite number (a string from an edited file) is
 * printed as it stands too, never coerced into something that looks official. */
export function formatValue(value: unknown, range: NumberRange): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);
  const padded = value.toFixed(range.decimals);
  return Number(padded) === value ? padded : String(value);
}

/** The one refusal sentence, used by the form, the loader and the import.
 * `action` is what did not happen to the value ("saved", "added", "loaded"). */
export function rangeRefusal(value: unknown, range: NumberRange, action = 'saved'): string {
  // A year that is not whole says so (red-team RT-145): "must be 2000 or
  // later — 2025.5 was not saved" would name a bound the value meets.
  const notWhole = range.integer === true && typeof value === 'number' && Number.isFinite(value) && !Number.isInteger(value);
  // Above a technical ceiling, the sentence says what the student can see is
  // wrong ("must have four digits", RT-145), never the ceiling itself.
  if (range.tooHigh !== undefined && range.max !== undefined && typeof value === 'number' && Number.isFinite(value) && value > range.max) {
    return `${range.what} must ${range.tooHigh} — ${formatValue(value, range)} was not ${action}. ${range.help}`;
  }
  return `${range.what} must be ${notWhole ? 'a whole number, ' : ''}${rangeBounds(range)} — ${formatValue(value, range)} was not ${action}. ${range.help}`;
}

/** What a number box says when it holds text it cannot read as a number at
 * all ("2022-", "3.5e"): the browser hands such text back as an empty string,
 * like a box left blank, and an optional box took it for one and erased its
 * answer (red-team RT-148, 2026-12-10). */
export function notANumberRefusal(range: NumberRange, action = 'saved'): string {
  return `That is not a number, so it was not ${action} — ${range.what.charAt(0).toLowerCase()}${range.what.slice(1)} must be ${rangeBounds(range)}. ${range.help}`;
}
/** The same sentence for what a box in the form hands back: a `type="number"`
 * input returns an empty string both for a box left blank and for text it
 * could not parse at all, so the two arrive here alike. */
export function inputRefusal(text: string, range: NumberRange, action = 'saved'): string {
  if (text.trim() === '') {
    return `This box cannot be left empty — ${range.what.charAt(0).toLowerCase()}${range.what.slice(1)} must be ${rangeBounds(range)}. ${range.help}`;
  }
  const n = Number(text);
  return rangeRefusal(Number.isFinite(n) ? n : text, range, action);
}
