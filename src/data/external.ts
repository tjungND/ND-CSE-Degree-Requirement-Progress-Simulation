// The ExternalCourses tab: courses from OTHER universities the DGS has already
// ruled on — whether each satisfies a §4.4.1 core-knowledge area and whether
// its credits can transfer under §5.2 (feature decisions, docs/DECISIONS.md
// 2026-09-01). Matching is deliberately forgiving about spelling: university
// names are compared case-, punctuation- and diacritic-insensitively, matched
// on the name exactly as transcripts print it (the aliases column was retired
// 2026-09-03), and course ids ignore spaces and hyphens — but a course
// with no matching row is NEVER guessed at; it stays "not yet reviewed".
import { exactCredits } from '../engine/credits.ts';
import { namesOtherNotreDame } from '../transcript/nd-markers.ts';
import type { GradeScale } from './grade-scale.ts';
import type { ExternalRule, Transferable, UniversityRow } from './types.ts';

/** Abbreviations transcripts use in an institution's name, spelled out (DGS
 * 2026-09-08: "Georgia Inst. of Technology" is how Georgia Tech's UNOFFICIAL
 * transcript prints it; students, the DGS and the Grad Admin should all read
 * the real name). Applied for display AND inside `normalizeUniversity`, so a
 * sheet row written either way still matches the transcript.
 *
 * Conservative on purpose. "Tech" is expanded only with its full stop —
 * "Georgia Tech" is a name in its own right and must not become "Georgia
 * Technology" — and "St." is left alone, since it is Saint in one name and
 * State in another. */
const ABBREVIATIONS: [RegExp, string][] = [
  [/\binst\.?(?=\s|$)/gi, 'Institute'],
  [/\buniv\.?(?=\s|$)/gi, 'University'],
  [/\bcoll\.?(?=\s|$)/gi, 'College'],
  [/\bpoly\.?(?=\s|$)/gi, 'Polytechnic'],
  [/\bintl\.?(?=\s|$)/gi, 'International'],
  [/\bnatl\.?(?=\s|$)/gi, 'National'],
  [/\bengr\.?(?=\s|$)/gi, 'Engineering'],
  [/\btech\.(?=\s|$)/gi, 'Technology'],
  [/\bsci\.(?=\s|$)/gi, 'Science'],
  [/\bagri\.(?=\s|$)/gi, 'Agricultural'],
];

/** An institution's name with those abbreviations spelled out. Everything else
 * is left exactly as given — this is not a spell-checker. */
export function expandInstitutionAbbreviations(name: string): string {
  return ABBREVIATIONS.reduce((out, [re, word]) => out.replace(re, word), name).replace(/\s{2,}/g, ' ').trim();
}

// Remembered per name (efficiency, 2026-10-07): one audit asks about the same
// few names hundreds of times (classify's duplicate check compares every pair
// of transfer rows), and each fold runs about twenty regular expressions. The
// fold depends on the name alone, so a remembered answer is the same answer —
// if it ever depends on anything else (a sheet parameter, a setting), remove
// this cache. Capped so names read from transcripts cannot grow it without limit.
const universityFolds = new Map<string, string>();

/** "Univ. of Notre-Dame " → "university of notre dame" (abbreviations spelled
 * out since 2026-09-08, then case, punctuation and
 * diacritics ignored; whitespace collapsed). Non-Latin letters are kept, but
 * the sheet convention (2026-09-03) is the university's name in CAPITAL
 * ENGLISH exactly as its transcripts print it.
 *
 * The sheet's university names are what the import read from official
 * transcripts and are never altered (DGS 2026-10-07). This folds the same way
 * on both sides — case, punctuation, spacing, spelled-out abbreviations, a
 * leading "The" — and must never drop a word from a name. The fold itself is
 * foldUniversity, below; this remembers its answers. */
export function normalizeUniversity(name: string): string {
  let folded = universityFolds.get(name);
  if (folded === undefined) {
    if (universityFolds.size >= 1000) universityFolds.clear();
    folded = foldUniversity(name);
    universityFolds.set(name, folded);
  }
  return folded;
}

/** The fold normalizeUniversity remembers — see its comment for the rules. */
function foldUniversity(name: string): string {
  return expandInstitutionAbbreviations(name)
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '') // strip the accents NFKD split off
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    // "The Johns Hopkins University" and "Johns Hopkins University" are one
    // school; a sheet row written either way must match (2026-09-08).
    .replace(/^the /, '');
}

/** The institution name given to Notre Dame coursework taken BEFORE the entry
 * term (2026-09-05) — an earlier Notre Dame degree on a combined transcript.
 * Such courses are prior coursework (§5.2: the transfer conditions "also apply
 * to the transfer of credits earned in another program at Notre Dame"), so
 * they carry origin 'transfer' with this institution, and the DGS's
 * ExternalCourses rulings for them live under this name (in the sheet's
 * capital-English convention: UNIVERSITY OF NOTRE DAME). */
export const NOTRE_DAME = 'University of Notre Dame';

/** The §5.2 ruling that applies to THIS student (DGS 2026-09-09: the sheet
 * decides transferability separately for a Ph.D. and an MSCSE student). Always
 * go through here — reading `transferablePhd` directly would apply a Ph.D.
 * ruling to an MSCSE student. */
export function transferableFor(rule: ExternalRule | undefined, program: 'phd' | 'mscse'): Transferable | undefined {
  return program === 'phd' ? rule?.transferablePhd : rule?.transferableMscse;
}

/** Does this ruling mean "somebody has to approve it"? `dgs_approval` and
 * `adgs_approval` are one case for now (DGS 2026-09-09), and both are told to
 * the student as "needs DGS approval". */
export function needsApproval(t: Transferable | undefined): boolean {
  return t === 'dgs_approval' || t === 'adgs_approval';
}

/** The subject code of a course id — "CompSci 537" → "COMPSCI": the letters
 * before the course number, upper-cased and stripped of punctuation, so
 * "CS-503" and "CS 503" answer the same (subjectCodes' first reading; the
 * CSE test reads them all).
 *
 * A code of three numbers joined by colons is school:subject:course —
 * Rutgers', "01:198:344" (its bachelor's record) and "16:198:507" (its
 * graduate school) — and its subject is the middle number, "198": the
 * `cse_subject_codes` list names such a subject by its number (DGS
 * 2026-10-16: "The '198' in the middle refers to Computer Science."). A code
 * of digits alone ("60610", "30240233") still has no subject. */
export function subjectCode(courseId: string): string {
  return subjectCodes(courseId)[0] ?? '';
}

/** Every reading of a course id's subject, the whole prefix first (credit-
 * transfer review 2026-10-28). Schools print a college prefix or a level
 * suffix around the department: Wisconsin "COMP SCI 787", UT Austin "C S 314",
 * Boston University "CAS CS 505" (college, then department), NYU
 * "CSCI-GA.1170" and Indiana "CSCI-P 556" (department, then a level or campus
 * letter), Johns Hopkins "EN.601.433" (school.department.course). Reading only
 * the first word made every one of them a course outside CSE, cut by the
 * nine. The candidates are the letters of everything before the course number
 * ("COMPSCI", "CS", "CASCS", "CSCIGA"), its first and its last part ("CAS",
 * "CS"; "CSCI", "GA"), one or two letters glued to the number after a word
 * ("CAS CS505" → "CS"; DGS 2026-11-03), and a department number between a
 * school and a course number ("601"; Rutgers' "198"). A course is a CSE course
 * when any candidate is on the `cse_subject_codes` list. A code of digits
 * alone has none. */
export function subjectCodes(courseId: string, institution?: string): string[] {
  const numbered = /^\s*\d{1,2}\s*:\s*(\d{3})\s*:\s*\d{3}\s*$/.exec(courseId);
  if (numbered) return [numbered[1]!];
  const id = courseId.toUpperCase();
  // A leading scheme year or level before the letters is not the subject's
  // end: VTU "18CS53", KCL "7CCSMML" (review of the fix, 2026-10-29 — it read
  // as no subject).
  const body = id.replace(/^\s*\d+(?=\s*[A-Z])/, '');
  let prefix = /^[^0-9]*/.exec(body)![0];
  // One or two letters glued to the course number after a separate subject
  // word belong to the number: City College "CSC I0400" is subject CSC, not
  // CSCI (review of the fix, 2026-10-29). Written without a lookbehind, which
  // Safari before 16.4 cannot compile.
  // …and are a reading of their own, last: after a college word they are the
  // department — "CAS CS505" is Boston University's CS, as "CAS CS 505" is
  // (DGS 2026-11-03: the final check's question of 2026-10-29, option (b); it
  // read as the college, CAS, outside CSE). A letter of a course number
  // ("COMS W4111", "SS ZG519") names a CSE course only if the list holds it.
  const glued = /\s([A-Z]{1,2})$/.exec(prefix);
  let gluedLetters: string | undefined;
  if (glued && /[A-Z]/.test(prefix.slice(0, glued.index))) {
    gluedLetters = glued[1]!;
    prefix = prefix.slice(0, glued.index + 1);
  }
  const parts = prefix.split(/[^A-Z]+/).filter((p) => p !== '');
  const out = parts.length > 0 ? [parts.join(''), parts[0]!, parts[parts.length - 1]!] : [];
  if (gluedLetters !== undefined) out.push(gluedLetters);
  const dotted = /^\s*[A-Z]{1,4}\.(\d{3})\.\d{3}/.exec(id);
  if (dotted) out.push(dotted[1]!);
  // The same code in Johns Hopkins' two-cell layout, "EN 601.433" (red-team
  // RT-285): its department too, for Johns Hopkins only — at another school
  // "EE 601.001" is course 601, section 001, not department 601.
  const spaced = isJohnsHopkins(institution) ? /^\s*[A-Z]{2}\s+(\d{3})\.\d{3}\s*$/.exec(id) : null;
  if (spaced) out.push(spaced[1]!);
  return [...new Set(out)];
}

/** Is this institution Johns Hopkins? Its course codes are
 * school.department.course ("EN.601.433"), and its two-cell layout prints the
 * same code with a space ("EN 601.433"; DECISIONS 2026-09-08, 2026-10-30;
 * red-team RT-285). Through normalizeUniversity, so "The Johns Hopkins
 * University" and a name that goes on to a school ("Johns Hopkins University
 * Whiting School of Engineering") are the same institution. */
export function isJohnsHopkins(institution: string | undefined): boolean {
  return institution !== undefined && /^johns hopkins\b/.test(normalizeUniversity(institution));
}

/** Is a course from ANOTHER university a CSE course, for §4.2's nine-credit
 * allowance for courses "taken from a department other than CSE"? (DGS
 * 2026-09-09.)
 *
 *   1. the ExternalCourses row's `is_cse override` box, when the DGS has
 *      ticked it: this one course is a CSE course (DGS 2026-12-07; an
 *      unticked box leaves it to the list). An `is_cse` cell of the column's
 *      pre-checkbox form still reads yes / no (ECE is on the list on purpose
 *      since 2026-10-04: the department reads "a department other than CSE"
 *      as "outside computing"; P4-data-6);
 *   2. otherwise the Parameters tab's `cse_subject_codes` list;
 *   3. `undefined` when the sheet has no list at all (or a blank cell) — the
 *      course is then held for the DGS, who decides whether it is a CSE course
 *      (allocate.ts `cseUnknown`, since 2026-10-03; it used to leave the
 *      allowance off — policy review round 3, P3-sheet-6 (a)).
 *
 * A code the list does not name is OUTSIDE CSE, not "unknown": the list is
 * where the DGS says which codes mean CSE, so its silence is an answer. The
 * course's line says which of the two decided it, so a wrong answer is
 * visible and correctable rather than silent. */
export function isCseCourse(
  courseId: string,
  rule: ExternalRule | undefined,
  cseSubjectCodes: string[] | undefined,
  /** The course's university: a Johns Hopkins code read in its two-cell
   * layout names its department only there (subjectCodes; RT-285). */
  institution?: string,
): boolean | undefined {
  if (rule?.isCse !== undefined) return rule.isCse;
  if (cseSubjectCodes === undefined) return undefined;
  // No course number, no subject to read (DGS 2026-11-22): a tick in the
  // DGS's is_cse override box decides, and until then nothing is assumed.
  if (hasNoCourseId(courseId)) return undefined;
  return subjectCodes(courseId, institution).some((code) => cseSubjectCodes.includes(code));
}

/** True for any spelling of Notre Dame as an institution name.
 *
 * Goes through normalizeUniversity() — the same folding every OTHER
 * institution comparison in this file uses — so hyphens, full stops and the
 * abbreviations a transcript (or a student typing the name by hand) may carry
 * are gone before the comparison: "Notre-Dame" and "Univ. of Notre Dame" are
 * the same school as "University of Notre Dame". The old regex read `\s*`
 * between the two words, so every hyphenated spelling silently failed — which
 * zeroed a 4+1's credit, dropped their coursework out of the DGS review
 * request, and refused it as a §5.2 transfer it never was (red-team 2026-09-13).
 *
 * A bare "ND" is accepted only when it is the WHOLE name: a student typing
 * just those two letters into this app can only mean Notre Dame, while
 * "ND State University" is a different school and must not match. */
/** The ExternalCourses spelling of Notre Dame — the sheet's capital-English
 * convention (DECISIONS 2026-09-05) — for a course from an earlier Notre Dame
 * program in another department, whose §5.2 transfer decision is its row
 * there (policy review round 3, P3-dh-10-2). */
export const NOTRE_DAME_ROW_UNIVERSITY = 'UNIVERSITY OF NOTRE DAME';

/** The University of Notre Dame's own names, folded as normalizeUniversity
 * folds them (red-team RT-044): "Notre Dame" or "University of Notre Dame",
 * either with "du Lac" (its legal name); after "University of Notre Dame", one
 * of its colleges, schools or offices ("… College of Engineering", "… Office
 * of the Registrar", "… Graduate School"); then the town a transcript or a
 * student may write after the name ("…, Notre Dame, IN 46556"). Any OTHER
 * name containing "Notre Dame" is another school, never this one: an
 * institution named before it ("Saint Mary's College, Notre Dame, Indiana",
 * "Holy Cross College at Notre Dame") or a further part of its name after it
 * ("Notre Dame of Marbel University", "Université Notre-Dame d'Haïti",
 * "Notre Dame College of Ohio") — DECISIONS 2026-10-08, item 11: other
 * universities named Notre Dame are not Notre Dame. A college or school is
 * accepted only after "University of", so "Notre Dame College of …" stays out. */
const NOTRE_DAME_OWN_NAME = new RegExp(
  '^(?:university of notre dame(?: du lac)?' +
    '(?: (?:the )?graduate school| (?:college|school) of [\\p{L}\\p{N} ]+?| office of the (?:university )?registrar| registrar)?' +
    '|notre dame(?: du lac)?)' +
    '(?: notre dame| south bend)?(?: in| indiana)?(?: \\d{5}(?: \\d{4})?)?(?: usa| united states(?: of america)?)?$',
  'u',
);

export function isNotreDameInstitution(name: string | undefined): boolean {
  if (name === undefined) return false;
  const normalized = normalizeUniversity(name);
  if (normalized === 'nd') return true;
  // The other Notre Dames read on the folded name too, so a hyphen, an accent
  // or a capital cannot slip past the list (red-team RT-044).
  if (namesOtherNotreDame(name) || namesOtherNotreDame(normalized)) return false;
  return NOTRE_DAME_OWN_NAME.test(normalized);
}

/** "cs-5321" / "CS 5321" / "cs5321" → "CS5321". */
export function normalizeCourseId(id: string): string {
  return id.toUpperCase().replace(/[\s\-–—_./]+/g, '');
}

/** What a student or the DGS types for a course whose transcript prints no
 * course number — "N/A", "n/a", "NA", "none", "-", "TBD" … — normalized. */
const NO_COURSE_ID = new Set(['', 'NA', 'NONE', 'NIL', 'NULL', 'TBA', 'TBD', 'NOCODE', 'NOID', 'NONUMBER', 'NOTAPPLICABLE', 'NOTAVAILABLE', 'UNKNOWN', '?']);

/** A course with no course number (DGS 2026-11-22, on Xi'an Jiaotong
 * University's transcripts, which print none: "When this happens, can you use
 * the title to match the courses, instead of the course id?"). Such a course
 * is its university and its TITLE — in the ExternalCourses match
 * (`findExternalRule`), the review request's rows, the duplicate check and
 * the CSE test — never "the course N/A". */
export function hasNoCourseId(id: string | undefined): boolean {
  return NO_COURSE_ID.has(normalizeCourseId(id ?? ''));
}

/** How a course is named wherever the app lists it in words (DGS 2026-12-07:
 * "Can you let the courses be listed with the titles instead of course numbers
 * if the course numbers are 'N/A'? If that's not the case, just list courses
 * using the course numbers."): a course with no course number
 * (`hasNoCourseId`) by its title, in quotes so a list of them reads apart
 * (“Machine Learning”, “Distributed Computing”); any other by its number. A
 * course with neither keeps what it has. Never a key: matching, sorting and
 * the paste-ready sheet rows keep the id itself. */
export function courseName(c: { courseId: string; title?: string | undefined }): string {
  const title = c.title?.trim();
  return hasNoCourseId(c.courseId) && title ? `“${title}”` : c.courseId;
}

/** A course named with its title beside its number, where a line lists both
 * ("CSE 60111 Algorithms"); a course with no number by its title alone, as
 * `courseName` names it (DGS 2026-12-07). */
export function courseNameWithTitle(c: { courseId: string; title?: string | undefined }): string {
  const title = c.title?.trim();
  return hasNoCourseId(c.courseId) ? courseName(c) : `${c.courseId}${title ? ` ${title}` : ''}`;
}

/** A course id as courses are told apart by it: the normalized id, or `''`
 * for every way of writing "no number" — so "N/A" and "none" are one key and
 * the title decides. */
export function courseIdKey(id: string | undefined): string {
  return hasNoCourseId(id) ? '' : normalizeCourseId(id ?? '');
}

/** The ExternalCourses rows indexed by university key, then by normalized
 * course id — built once per rows array (a WeakMap keyed on the array itself,
 * so a fresh Rules object gets a fresh index) instead of scanning every row for
 * every course the engine classifies. `findExternalRule` picks among a course
 * id's rows by title; the first matching row wins. */
interface ExternalIndex {
  /** Every row of a course id, in sheet order: one course id may name several
   * courses — a topics number — told apart by the title (DGS 2026-11-07).
   * Rows written with no number ("N/A") are under `''` (`courseIdKey`), and
   * every row is also under its normalized title (DGS 2026-11-22). */
  byUniversity: Map<string, { byCourse: Map<string, ExternalRule[]>; byTitle: Map<string, ExternalRule[]> }>;
}
const EXTERNAL_INDEX = new WeakMap<readonly ExternalRule[], ExternalIndex>();
function externalIndex(rules: readonly ExternalRule[]): ExternalIndex {
  let index = EXTERNAL_INDEX.get(rules);
  if (index) return index;
  index = { byUniversity: new Map() };
  for (const r of rules) {
    let uni = index.byUniversity.get(r.universityKey);
    if (!uni) {
      uni = { byCourse: new Map(), byTitle: new Map() };
      index.byUniversity.set(r.universityKey, uni);
    }
    const id = courseIdKey(r.courseId);
    uni.byCourse.set(id, [...(uni.byCourse.get(id) ?? []), r]);
    const title = normalizeCourseTitle(r.title);
    if (title !== '') uni.byTitle.set(title, [...(uni.byTitle.get(title) ?? []), r]);
  }
  EXTERNAL_INDEX.set(rules, index);
  return index;
}

/** A course title as the match compares it (DGS 2026-11-07): case, spacing
 * and punctuation aside, "&" as "and" — "Text Mining: A New Paradigm" and
 * "TEXT MINING - A NEW PARADIGM" are one title. */
export function normalizeCourseTitle(title: string | undefined): string {
  return (title ?? '')
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The DGS's ruling for one course of one university, or undefined = the DGS
 * has not reviewed that course yet.
 *
 * The same course id with a different title is a different course (DGS
 * 2026-11-07: "There are some courses who share the same course code but
 * different course titles, meaning that they are different courses … They
 * need to be treated as different courses") — Illinois's CS 598 and IIT's
 * CS 595 are topics numbers, one per subject. So a row decides a course only
 * when its `course_title` is the course's title (`normalizeCourseTitle`); a
 * row with a BLANK title decides every course with that id. A course with no
 * title (typed by hand without one) is decided by its id alone only when the
 * tab has one row for it — or a blank-title row. First matching row wins. */
export function findExternalRule(
  rules: readonly ExternalRule[],
  university: string,
  courseId: string,
  title: string | undefined,
): ExternalRule | undefined {
  const uni = normalizeUniversity(university);
  if (uni === '') return undefined;
  const index = externalIndex(rules).byUniversity.get(uni);
  if (index === undefined) return undefined;
  const want = normalizeCourseTitle(title);
  // No course number on the transcript (DGS 2026-11-22: "use the title to
  // match the courses, instead of the course id"): the title is the course —
  // a row written with no number first, else a numbered row of that title
  // when only one number carries it (two numbers under one title are two
  // courses, and the page does not guess which).
  if (hasNoCourseId(courseId)) {
    if (want === '') return undefined;
    const same = index.byTitle.get(want) ?? [];
    const unnumbered = same.find((r) => hasNoCourseId(r.courseId));
    if (unnumbered) return unnumbered;
    return new Set(same.map((r) => courseIdKey(r.courseId))).size === 1 ? same[0] : undefined;
  }
  const rows = index.byCourse.get(courseIdKey(courseId));
  const codeWide = (): ExternalRule | undefined => rows?.find((r) => normalizeCourseTitle(r.title) === '');
  const byId = rows === undefined ? undefined : want === '' ? (rows.length === 1 ? rows[0] : codeWide()) : (rows.find((r) => normalizeCourseTitle(r.title) === want) ?? codeWide());
  if (byId) return byId;
  // A row the DGS wrote with no number ("N/A") decides a course of its title
  // that does print one (DGS 2026-11-22).
  return want === '' ? undefined : (index.byTitle.get(want) ?? []).find((r) => hasNoCourseId(r.courseId));
}

/** §5.2: "Credits not earned on the semester system, such as trimester and
 * quarter-hour credits, will be transferred on a pro-rata basis." The factors
 * are the Graduate School's — the DGS Handbook's §3.14 pro-rata table
 * (quarter credit hours × .66, trimester credit hours × .88) — so they live
 * here, in code, like its other numbers (DGS 2026-10-04: "move them into
 * code"; README § A5b). From 2026-09-12 until then they were the Parameters
 * rows `quarter_credit_factor` / `trimester_credit_factor`, which the sheet
 * check now reports as no longer read. */
export const QUARTER_CREDIT_FACTOR = 0.66;
export const TRIMESTER_CREDIT_FACTOR = 0.88;
export type CreditSystem = 'quarter' | 'semester' | 'trimester';
/** A non-semester system's factor; undefined for semester (credits as printed). */
export function creditSystemFactor(system: CreditSystem | undefined): number | undefined {
  return system === 'quarter' ? QUARTER_CREDIT_FACTOR : system === 'trimester' ? TRIMESTER_CREDIT_FACTOR : undefined;
}
/** How a factor is printed on a course line: two decimals ("0.67", "0.88"). */
export function creditSystemFactorLabel(factor: number): string {
  return factor.toFixed(2);
}

/** The credit system a university awards in, from the sheet's Universities
 * tab (DGS 2026-10-10; the old per-course ExternalCourses cells only when a
 * sheet has no such tab — `universityCreditSystems` in assemble.ts). It applies
 * to every course from that university, ruled on or not. Undefined when the
 * sheet does not say — credits then count as printed, and the course line says
 * the DGS converts them. */
export function universityCreditSystem(
  systems: ReadonlyMap<string, CreditSystem>,
  university: string | undefined,
): CreditSystem | undefined {
  if (university === undefined) return undefined;
  const key = normalizeUniversity(university);
  if (key === '') return undefined;
  return systems.get(key);
}

/** A university's row in the Universities tab, matched by name the way the
 * ExternalCourses rows are (case, punctuation, diacritics and spacing
 * ignored); undefined for a blank name or a university the tab does not list.
 * The parser already kept only the last of two rows for one university. */
export function universityRowFor(universities: readonly UniversityRow[], university: string | undefined): UniversityRow | undefined {
  if (university === undefined) return undefined;
  const key = normalizeUniversity(university);
  if (key === '') return undefined;
  return universities.find((r) => r.universityKey === key);
}

/** The DGS's `credit_factor` for a university (DGS 2026-12-05): every credit
 * its transcript prints counts as this many Notre Dame credits. Never for a
 * Notre Dame row, whose credits are already Notre Dame's. */
export function universityCreditFactor(universities: readonly UniversityRow[], university: string | undefined): number | undefined {
  if (isNotreDameInstitution(university)) return undefined;
  return universityRowFor(universities, university)?.creditFactor;
}

/** The DGS's mark-to-letter table for a course from a university
 * (src/data/grade-scale.ts): its `grade_scale` (DGS 2026-12-05), or — for a
 * course taken as a graduate student, when its row has one — its
 * `graduate_grade_scale` (DGS 2026-12-07: "Treat XJTU's BS and MS
 * differently. They should take different letter grades."). Never for a
 * Notre Dame row. */
export function universityGradeScale(universities: readonly UniversityRow[], university: string | undefined, level: 'undergraduate' | 'graduate'): GradeScale | undefined {
  if (isNotreDameInstitution(university)) return undefined;
  const row = universityRowFor(universities, university);
  return level === 'graduate' ? (row?.graduateGradeScale ?? row?.gradeScale) : row?.gradeScale;
}

/** Does the university read its graduate courses by a table of their own
 * (`graduate_grade_scale`, DGS 2026-12-07)? The preview's note then names
 * the level each table is for. */
export function universityGradeScaleByLevel(universities: readonly UniversityRow[], university: string | undefined): boolean {
  if (isNotreDameInstitution(university)) return false;
  return universityRowFor(universities, university)?.graduateGradeScale !== undefined;
}

/** What one course counts for at Notre Dame: the DGS's fixed value for this
 * course when there is one, else the transcript's own credits times
 * `factor` — the Graduate School's for a quarter or trimester system, or the
 * DGS's `credit_factor` for the university — else undefined (count them as
 * printed: no conversion applies, or none is known). */
export function ndEquivalentCredits(
  printed: number,
  rule: { ndCredits?: number } | undefined,
  factor: number | undefined,
): number | undefined {
  if (rule?.ndCredits !== undefined) return rule.ndCredits;
  if (factor !== undefined) return exactCredits(printed * factor);
  return undefined;
}
