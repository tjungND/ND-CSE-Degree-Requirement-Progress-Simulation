// Best-effort parser for transcripts from OTHER universities (feature decision
// 2026-09-01). Layouts vary wildly across institutions, so this extracts
// CANDIDATE course rows for the student to correct and confirm — nothing is
// added without their review, and unmatched grades must be chosen by hand.
// System-generated PDFs are read exactly; a PDF with no text layer is offered
// the opt-in English-only OCR instead (decision 2026-09-02; src/transcript/ocr.ts).
import { joinSpacedSubject } from '../data/assemble.ts';
import { expandInstitutionAbbreviations, normalizeCourseId, normalizeUniversity } from '../data/external.ts';
import { shortenAfterFirst } from '../ui/first-mention.ts';
import { termIndex, termOfDate } from '../engine/term.ts';
import type { Grade, Season } from '../engine/types.ts';
import { looksLikeNotreDameTranscript } from './nd-markers.ts';
import { resolveCampus } from './campus.ts';
import { MONTHS, dateOnLine } from './parse.ts';

export interface ExternalCourseCandidate {
  courseId: string;
  title?: string;
  credits?: number;
  /** Mapped app grade when the transcript's token is unambiguous; otherwise
   * undefined and `rawGrade` holds what was printed (student must choose). */
  grade?: Grade;
  rawGrade?: string;
  year?: number;
  /** The season of the nearest term header (2026-09-05) — the preview's
   * Term column starts from it instead of always "Fall". */
  season?: Season;
  /** OCR only: the source line read below the confidence floor — the preview
   * marks the row so the student checks it against the paper. */
  lowConfidence?: boolean;
  /** The level the student was registered at for this row, when the
   * transcript says (2026-09-05 — combined B.S.+M.S. and 4+1 transcripts):
   * a UG/GR-style level cell on the row, a "Level: Graduate" / "Term Totals
   * (Undergraduate)" block, or the bachelor's conferral date (rows in terms
   * up to that date are undergraduate, later ones graduate). Undefined when
   * nothing says — the slot's level then applies. */
  level?: 'undergraduate' | 'graduate';
}

export interface ExternalParseResult {
  /** false → no text layer: scanned/photographed, or an image-only export. */
  hasTextLayer: boolean;
  /** Looks like an ND transcript → point the student at the ND upload instead. */
  looksLikeNotreDame: boolean;
  /** Best guess at the institution's name, from the header lines. */
  university?: string;
  /** The name came from an ACRONYM, not from a name printed in the text
   * (2026-09-08). Weaker evidence, so the preview leaves the box editable
   * instead of locking it the way a printed name is locked. */
  universityGuessed?: true;
  /** The printed name is a multi-campus SYSTEM (DGS 2026-09-12): the campus
   * read from the record when it could be (`university` then holds the
   * campus's full name), else `campusSystem` alone — the student must choose. */
  campusSystem?: string;
  campus?: string;
  /** POSITIVE evidence only (2026-09-03): a line that both names a graduate
   * degree and says conferred/awarded/granted. Absence stays undefined — the
   * app never guesses whether a degree was completed. */
  degreeConferred?: true;
  /** A bachelor's degree conferral with a date (2026-09-05): the boundary
   * between undergraduate and graduate rows on a combined transcript. */
  bachelorsConferredOn?: string;
  /** The transcript STATES the bachelor's was conferred ("Graduated on … with
   * the degree of Bachelor …", a dated award line) even when its date could
   * not be read — OCR garbles dates (DGS 2026-09-16). The record is complete;
   * the term is then set by hand. */
  bachelorsConferred?: true;
  /** The transcript says its terms are QUARTERS (2026-09-11): a term header
   * such as "Fall Quarter 2023" / "Autumn Qtr 2023", or a "Quarter Units" /
   * "Quarter Hours" heading. Its credits are then quarter hours, worth a fraction (the sheet’s `quarter_credit_factor`, 0.66) of
   * a Notre Dame semester hour (§5.2 pro-rata) unless the DGS's row says
   * otherwise. Absent = no such word; nothing is assumed. */
  quarterSystem?: true;
  /** The transcript says its terms are TRIMESTERS (red-team F6, 2026-09-12):
   * the same two tests, with the word trimester. */
  trimesterSystem?: true;
  /** A bachelor's degree is NAMED anywhere on the transcript, with or without
   * a conferral date (2026-09-08). Without this there is no reason to think a
   * record covers an undergraduate degree at all, so the two-year "Taken as"
   * estimate must not run: a Master's that took three years is not a 4+1
   * (DGS bug report — a USC M.S. had its first year marked undergraduate). */
  bachelorsNamed?: true;
  /** True when rows of BOTH levels were found — the preview then shows the
   * per-row level for the student to check (2026-09-05). */
  mixedLevels?: true;
  /** Rows listed under Banner's "TRANSFER CREDIT ACCEPTED BY THE INSTITUTION"
   * (courses this university accepted from ANOTHER school) are not this
   * university's courses — they are left out and counted here so the preview
   * can say so (2026-09-05). */
  transferRowsSkipped?: number;
  courses: ExternalCourseCandidate[];
}

/** Conferral wording and graduate-degree names must appear on the SAME line
 * ("Master of Science — Conferred May 2021", "Degree Completed: Master of
 * Science"), so a bachelor's conferral on a graduate transcript does not
 * count as graduate-degree evidence. "complet" added 2026-09-04 — with the
 * negative guard below, so "Not completed"/"Incomplete" never reads as
 * positive evidence. */
// "Graduated on 15 June 2020 with the degree of Bachelor of Science …" (DGS
// 2026-09-16) is a conferral too.
const CONFER_RE = /conferr|awarded|granted|complet|graduat/i;
const NOT_COMPLETE_RE = /incomplete|not\s+complet/i;
/** A status that says the degree is NOT done — "Status: IN PROGRESS - NOT
 * CONFERRED" under "Master of Science" in a degrees-awarded block (DGS's RPI,
 * Pitt and DePaul specimens, 2026-09-20). Tested on the degree line and, when
 * the degree line itself carries no award word, on the line below it. */
const NOT_CONFERRED_STATUS_RE = /\bnot\s+(?:yet\s+)?(?:conferred|awarded|granted|completed)\b|\bin\s+progress\b/i;
/** A line that carries a degree's date (DGS request 2026-09-06, late evening:
 * use the conferral OR completion date to pre-fill "Bachelor's degree
 * awarded"): "Degree Date:", "Degree Completion Date:", "Conferral Date:",
 * "Date Conferred:", "Graduation Date:", "Awarded:", "Completed on". */
const DEGREE_DATE_LINE_RE =
  /degree\s+(?:completion\s+|conferral\s+|award(?:ed)?\s+)?date|\bconferr|\bawarded\b|\bgranted\b|completion\s+date|completed\s+on|date\s+(?:of\s+)?(?:completion|conferral|graduation|award)|graduation\s+date|\bgraduated\b/i;
/** A dated line that is a forecast, never an award. */
const NOT_YET_RE = /expected|anticipated|projected|sought|in\s+progress|pending/i;
const GRAD_DEGREE_RE = /master|\bm\.?\s?sc?\.?\b|ph\.?\s?d|doctor of philosophy/i;

const LETTER_GRADE_RE = /^(A|A-|B\+|B|B-|C\+|C|C-|D\+?|D-?|F)$/;
const YEAR_RE = /\b(19[5-9]\d|20[0-4]\d)\b/;

/** Words that name an institution outright (guessUniversity has a wider list
 * of its own, with the non-English forms and the weak "college"). */
const STRONG_NAME_RE = /universit|\binst(?:itute)?\.?\s+of\s+tech|polytechnic|universidad|università|universität|universiteit/i;
// A sentence that merely mentions a university ("This official university
// transcript is certified to be a …") is not a name (2026-09-05).
const SENTENCE_RE = /\b(this|is|are|was|were|has|have|to be|certified|issued|printed|member of|does not|registrar|provost|dean)\b/i;

// Degree lines (named once here; the scan tests them on every line).
// "Degree(s) Awarded" with the parenthesis is UMass Amherst's heading (DGS 2026-09-13).
const DEGREES_AWARDED_HEADING_RE = /^[\s*-]*degree(?:s|\(s\))?\s+(awarded|conferred|earned)\b/i;
const DEGREE_NAME_RE = /\b(bachelor|master|doctor)/i;
const NAMES_DEGREE_RE = /\b(bachelor|master|doctor|ph\.?\s?d)\b/i;
const NOT_AWARDED_RE = /\bsought\b|\bexpected\b|\bcandidate\b|\bcurrent program\b/i;
const GRAD_DEGREE_NAME_RE = /\b(master|doctor|ph\.?\s?d)\b/i;
const DEGREE_CONFERRED_HEADER_RE = /degree\b.*\b(conferred|awarded)\b/i;
const DEGREE_CONFERRED_HEADER_ALONE_RE = /^[^:]*\bdegree\b[^:]*\b(conferred|awarded)\b\s*:?\s*$/i;

// Block and term markers the scan tests on every line.
const TRANSFER_BANNER_RE = /TRANSFER\s+CREDIT\s+ACCEPTED\s+BY/i;
const TRANSFER_TABLE_RE = /^\s*(?:term\s+)?course\s+transfer\s+course\b/i;
const INSTITUTION_CREDIT_RE = /INSTITUTION(?:AL)?\s+CREDIT|UNIVERSITY OF NOTRE DAME CREDIT/i;
// Lines that END a transfer-credit block when no "INSTITUTION CREDIT" line
// does (DGS's synthetic set, 2026-09-20): "Beginning of Graduate Record",
// "***** GRADUATE RECORD *****", "-- GRADUATE --", "Graduate Program of
// Study", and the block's own "Total transfer credits accepted: 6" line.
const TRANSFER_END_RE =
  /^\s*(?:\*+\s*)?(?:beginning\s+of\s+)?(?:graduate|undergraduate)\s+(?:academic\s+)?record\b|^\s*(?:graduate|undergraduate)\s+program\s+of\s+study\b|^\s*-+\s*(?:graduate|undergraduate)\s*-+|^\s*total\s+transfer\b/i;
// "Transferred from: University of Florida" names the OTHER school (2026-09-20):
// never the transcript's own name, whether in the header or a degree block.
const TRANSFER_FROM_RE = /^\s*transfer(?:red)?\s+(?:from|credit)\b/i;
// An institution named on a term line ("Fall 2018: Purdue University" inside
// Banner's transfer block) keeps that block open; a bare term header ends it.
const NAMES_INSTITUTION_RE = /universit|college|institute|school|academy/i;
// An academic-year term header, "2023-24 Spring Term" (2026-09-20): Fall is
// the first year, Winter / Spring / Summer the second.
const ACADEMIC_YEAR_RE = /\b((?:19|20)\d{2})[-–/](\d{2})\b/;
// WPI's seven-week terms, "A Term 2020" … "D Term 2021" (DGS 2026-09-20: a
// quarter calendar). A and B fall in the autumn semester, C and D in spring.
const WPI_TERM_RE = /^\s*([A-D])\s+term\s+((?:19|20)\d{2})\b/i;
// A totals line — "Ehrs: 8.000 GPA-Hrs: 8.000", "Term Totals: 12 credits",
// "Term Units 9" — is never the second line of a two-line course row
// (2026-09-20: a term total was read as the credits of the row above it).
const TOTALS_LINE_RE = /^\s*(?:ehrs|gpa-?hrs|qpts|term\s+(?:totals?|units|credits|gpa)|cumulative|totals?)\b|\bgpa\b/i;
const TERM_WORD_RE = /(fall|spring|summer|autumn|winter|semester|term|trimester|quarter|session|academic\s+year)/i;
const LEVEL_SUFFIX_RE = /\b(undergraduate|graduate)\s*$/i;
const LEVEL_ALONE_RE = /^(undergraduate|graduate)$/i;
const FALL_RE = /\b(fall|autumn)\b/i;
const SPRING_RE = /\b(spring|winter|intersession)\b/i;
const SUMMER_RE = /\bsummer\b/i;

/** The season a term header names, when it names one. */
function seasonOf(text: string): Season | undefined {
  return FALL_RE.test(text) ? 'fall' : SPRING_RE.test(text) ? 'spring' : SUMMER_RE.test(text) ? 'summer' : undefined;
}

/** Whitespace-split tokens of a row's cells (joined at column gaps). */
const tokensOf = (parts: string[]): string[] =>
  parts
    .join('  ')
    .split(/\s+/)
    .filter((t) => t !== '');

/** What one row's tokens yield (scanTokens): the title's words, then the
 * credits and the grade — or the printed grade token when it maps to none. */
interface RowScan {
  credits?: number;
  grade?: Grade;
  rawGrade?: string;
  titleParts: string[];
}

function mapGrade(token: string): Grade | undefined {
  const t = token.toUpperCase().replace(/\s+/g, '');
  if (t === 'A+') return 'A'; // no A+ in the app's grade scale (2026-09-05)
  if (LETTER_GRADE_RE.test(t)) {
    if (t === 'D+' || t === 'D-') return 'D';
    return t as Grade;
  }
  if (t === 'P' || t === 'PASS' || t === 'CR' || t === 'S') return 'S';
  if (t === 'NP' || t === 'FAIL' || t === 'NC' || t === 'U') return 'U';
  if (t === 'IP' || t === 'INPROGRESS' || t === 'ENROLLED') return 'IP';
  return undefined;
}

/** A cell that reads as a plausible credit value (0 ≤ n ≤ 30, up to 3
 * decimals — Banner and PeopleSoft print "3.000", 2026-09-05). */
/** WPI prints its seven-week-term credits as a fraction, "1/3" (DGS
 * 2026-09-20): read as the number, to three decimals. */
const FRACTION_CREDITS_RE = /^(\d)\/(\d)$/;

function asCredits(token: string): number | undefined {
  const fraction = FRACTION_CREDITS_RE.exec(token);
  if (fraction && Number(fraction[2]) > 0) return Math.round((Number(fraction[1]) / Number(fraction[2])) * 1000) / 1000;
  if (!/^\d{1,2}(?:[.,]\d{1,3})?$/.test(token)) return undefined;
  if (/^0\d$/.test(token)) return undefined; // "01" is a section number, not 1 credit
  const n = Number(token.replace(',', '.'));
  // 0 is a real value (zero-credit seminars, internships — "0.00 S"), kept
  // since 2026-09-05 so such rows do not come back with blank credits.
  return n >= 0 && n <= 30 ? n : undefined;
}

/** Institutions whose transcript prints its NAME only as an image, but whose
 * text carries an unmistakable acronym (DGS 2026-09-08: Johns Hopkins prints
 * the name in a logo, and the text says "JHU Degree and Date Conferred").
 *
 * This is the last thing tried, so a transcript that spells its name out
 * always wins — the acronym never overrides a name the parser can read. The
 * pattern is CASE-SENSITIVE: transcripts print these acronyms in capitals, and
 * requiring capitals keeps a lower-case look-alike (a surname, a web address
 * inside a course title) from renaming the whole transcript.
 *
 * The value is the institution's real name, because that is what the student,
 * the DGS and the Grad Admin read, and what the ExternalCourses tab is keyed
 * on. Add a row here when another school turns up with the same problem. */
const NAME_ONLY_IN_IMAGE: readonly (readonly [RegExp, string])[] = [
  [/\bJHU\b/, 'Johns Hopkins University'],
  // UC San Diego prints the logo as an image and abbreviates itself in the
  // text ("---UCSD DEGREES AWARDED---", DGS 2026-09-09).
  [/\bUCSD\b/, 'University of California, San Diego'],
];

/** The name a WATERMARK spells out (DGS 2026-09-12). UC San Diego tiles
 * "UNIVERSITY OF CALIFORNIA SAN DIEGO • UNIVERSITY OF CALIFORNIA SAN DIEGO •
 * …" across every page; the text layer breaks the tiles at the margins and at
 * column gaps, and a fragment such as "UNIVERSITY OF CALIFORNIA" is itself a
 * perfectly good-looking name — which is what the parser returned. But a
 * phrase repeated on one line with a separator, on several lines, IS the
 * institution's name in full: read it from the tiles rather than from any
 * fragment. Undefined when no line repeats a university-like phrase. */
function watermarkName(lines: string[]): string | undefined {
  const seen = new Map<string, { count: number; text: string }>();
  for (const line of lines) {
    const parts = line.split(/\s*[•·|]\s*/).map((c) => c.replace(/\s+/g, ' ').trim());
    const counts = new Map<string, string>();
    const perLine = new Map<string, number>();
    for (const c of parts) {
      if (c.length < 8 || c.length > 80 || /\d/.test(c) || !STRONG_NAME_RE.test(c)) continue;
      const key = normalizeUniversity(c);
      if (key === '') continue;
      counts.set(key, c);
      perLine.set(key, (perLine.get(key) ?? 0) + 1);
    }
    for (const [key, n] of perLine) {
      if (n < 2) continue; // repeated on the SAME line — the tiling, not a header
      const e = seen.get(key) ?? { count: 0, text: counts.get(key)! };
      e.count += 1;
      seen.set(key, e);
    }
  }
  const best = [...seen.values()].filter((e) => e.count >= 2).sort((a, b) => b.count - a.count)[0];
  if (best === undefined) return undefined;
  // A school this file already knows by its acronym keeps its canonical
  // spelling (the ExternalCourses tab is keyed on it); otherwise Title Case.
  const known = NAME_ONLY_IN_IMAGE.find(([, name]) => normalizeUniversity(name) === normalizeUniversity(best.text));
  if (known) return known[1];
  return best.text
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-ÿ])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\b(Of|The|And|At|De|Da|Di|Du|Von|Van|Der|Del|La|Le)\b/g, (w) => w.toLowerCase())
    .replace(/^([a-z])/, (ch) => ch.toUpperCase());
}

/** Resolve a multi-campus system's campus (DGS 2026-09-12): the full campus
 * name when the record says which campus, else the system name plus
 * `campusSystem` so the preview asks. */
function withCampus(
  guess: { university?: string; universityGuessed?: true },
  lines: string[],
): { university?: string; universityGuessed?: true; campusSystem?: string; campus?: string } {
  const r = resolveCampus(guess.university, lines);
  if (r.system === undefined) return guess;
  // An acronym-recovered name stays a guess even once the campus is known.
  if (r.campus !== undefined) return { ...guess, university: r.campus.full, campusSystem: r.system.system, campus: r.campus.name };
  return { ...guess, university: r.system.system, campusSystem: r.system.system };
}

/** The institution that AWARDED the degree, when the "Degrees Awarded" block
 * names one (DGS 2026-09-13). Indiana University's registrar prints "Indiana
 * University Bloomington" in the header of every IU transcript — including
 * an IUPUI student's, whose degree block then says "Indiana University Purdue
 * University Indianapolis". The awarding school is the one the rules key on,
 * so a university-like name inside the block (the longest, digit-free one,
 * within ten lines of the heading) beats the header. A block headed "…by
 * other institutions" (UC San Diego) names somebody else and is skipped. */
function awardingInstitution(lines: string[]): string | undefined {
  for (let i = 0; i < lines.length; i++) {
    const flat = lines[i]!.replace(/\s+/g, ' ').trim();
    if (!DEGREES_AWARDED_HEADING_RE.test(flat) || /other\s+institution/i.test(flat)) continue;
    let best: string | undefined;
    for (let k = 1; k <= 10 && i + k < lines.length; k++) {
      const cand = lines[i + k]!
        .replace(/\s+/g, ' ')
        .replace(/\s+degree\s*$/i, '')
        .trim();
      // The block ends where the transfer-credit block begins (2026-09-20):
      // "Transferred from: University of Florida" names the other school.
      if (TRANSFER_BANNER_RE.test(cand)) break;
      if (TRANSFER_FROM_RE.test(cand)) continue;
      if (cand.length < 8 || cand.length > 90 || /\d/.test(cand) || !STRONG_NAME_RE.test(cand) || SENTENCE_RE.test(cand) || /^(college|school|department|faculty|institute)\s+of\b/i.test(cand)) continue;
      if (best === undefined || cand.length > best.length) best = cand;
    }
    if (best !== undefined) return best;
  }
  return undefined;
}

/** A date read through OCR noise (DGS 2026-09-16): "Aprill//09, Z2025/l" is
 * April 9, 2025 — the month by its first three letters, up to four stray
 * characters between the parts, a stray letter glued to the year. Only used
 * where a conferral is already established, so the looseness cannot invent
 * a date elsewhere. */
export function looseDateOnLine(line: string): string | undefined {
  const m = /\b([A-Za-z]{3,10})[^A-Za-z0-9]{0,4}(\d{1,2})[^0-9]{0,4}[A-Za-z]?(\d{4})\b/.exec(line);
  if (!m) return undefined;
  const month = MONTHS.indexOf(m[1]!.slice(0, 3).toUpperCase()) + 1;
  const day = Number(m[2]);
  const year = Number(m[3]);
  if (month === 0 || day < 1 || day > 31 || year < 1950 || year > 2049) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** The institution and how sure we are of it: a name read from the text is
 * taken as printed; a name recovered from an acronym is only a suggestion, so
 * the preview lets the student correct it (2026-09-08). */
function guessedUniversity(lines: string[]): { university?: string; universityGuessed?: true } {
  // The watermark, when there is one, spells the name in full and beats any
  // fragment of itself (DGS 2026-09-12).
  const tiled = watermarkName(lines);
  if (tiled !== undefined) return { university: expandInstitutionAbbreviations(tiled) };
  // The school that awarded the degree beats the registrar's header (DGS
  // 2026-09-13: an IUPUI transcript is issued by IU Bloomington).
  const awarding = awardingInstitution(lines);
  if (awarding !== undefined) return { university: expandInstitutionAbbreviations(awarding) };
  // A name printed in the text wins — but only a STRONG one. The acronym of a
  // school that hides its name in an image beats a weak "… College" match,
  // because that match is as likely to come from a block naming somebody else
  // (UC San Diego lists "DEGREES AWARDED BY OTHER INSTITUTIONS" — DGS
  // 2026-09-09).
  const strong = expandName(guessUniversity(lines, false));
  if (strong !== undefined) return { university: strong };
  for (const [re, name] of NAME_ONLY_IN_IMAGE) {
    if (lines.some((line) => re.test(line))) return { university: name, universityGuessed: true };
  }
  const weak = expandName(guessUniversity(lines, true));
  return weak === undefined ? {} : { university: weak };
}

const expandName = (name: string | undefined): string | undefined => (name === undefined ? undefined : expandInstitutionAbbreviations(name));

/** Guess the institution from the first page's header lines: the earliest
 * digit-free line that names a university-like body. */
function guessUniversity(lines: string[], weak: boolean): string | undefined {
  // Strong words name an institution; "college" alone is weak (it also names a
  // division — "College of Science" — or a Banner field, "College : …").
  // "Inst." is how Georgia Tech's transcript abbreviates it (DGS 2026-09-08).
  const STRONG_RE = /universit|\binst(?:itute)?\.?\s+of\s+tech|polytechnic|école|hochschule|universidad|università|universität|universiteit|대학교|大学/i;
  const WEAK_RE = /college/i;
  const DIVISION_RE = /^(college|school|department|faculty|institute)\s+of\b|\bcollege of\b|^(program|college|major|degree)\s*:/i;
  /** Candidate name cells: each line split at column gaps (a merged two-column
   * line yields the institution's own cell), cleaned, and filtered. */
  // "UNIVERSITY" on its own names nobody. UC San Diego's transcript tiles
  // "UNIVERSITY OF CALIFORNIA, SAN DIEGO •" across the page as a watermark,
  // and the text layer breaks it into fragments — one of which was read as the
  // institution (DGS 2026-09-09).
  const GENERIC_ONLY_RE = /^(the\s+)?(universit(y|e|à|ä|ies)|college|institute|school|campus)(\s+of)?[.,]?$/i;
  // The same watermark, unbroken: a university phrase REPEATS on the line
  // ("UNIVERSITY OF CALIFORNIA … UNIVERSITY OF CALIFORNIA"). Two different
  // "University" phrases are a real name — "BINGHAMTON UNIVERSITY, STATE
  // UNIVERSITY OF NEW YORK" (DGS 2026-09-20; the word alone used to refuse it).
  const REPEATED_RE = /\b(universit\w*(?:\s+\w+){1,3})\b[\s\S]*\b\1\b/i;
  const clean = (c: string) => c.replace(/\s{2,}/g, ' ').trim();
  const plausible = (c: string) =>
    c.length >= 4 && c.length <= 80 && !/\d{3,}/.test(c) && !DIVISION_RE.test(c) && !SENTENCE_RE.test(c) && !GENERIC_ONLY_RE.test(c) && !REPEATED_RE.test(c) && !TRANSFER_FROM_RE.test(c);
  /** Candidate name cells: the whole line first when it is a short,
   * digit-free name spaced out across the page ("UNIVERSITY   OF   SOUTHERN
   * CALIFORNIA", 2026-09-05), then each cell at a column gap (a merged
   * two-column line yields the institution's own cell). */
  const cells = (line: string): string[] => {
    const whole = clean(line);
    const parts = line.split(/\s{3,}/).map(clean);
    const wholeFirst = parts.length > 1 && parts.every((c) => /^[A-Za-z.,'&-]+$/.test(c)) && whole.split(' ').length <= 8 ? [whole] : [];
    return [...wholeFirst, ...parts].filter(plausible);
  };
  const stripRecordWords = (cell: string): string => {
    // Header lines often append record words ("TSINGHUA UNIVERSITY STUDENT
    // RECORD", "Northeastern University, Office of the Registrar"); strip them
    // so the guess is the institution's name alone.
    const stripped = cell
      .replace(/^(unofficial|official)?\s*transcript\s*(of|from)?\s*/i, '')
      // A bare leading "UNOFFICIAL" ("UNOFFICIAL University at Buffalo
      // Transcript", DGS 2026-09-14).
      .replace(/^(unofficial|official)\s+/i, '')
      .replace(/^(the\s+)?office of the (university\s+)?registrar[,\s-]*/i, '')
      .replace(/[,\s—–-]*(the\s+)?office of the (university\s+)?registrar\s*$/i, '')
      .replace(/[\s—–-]*(unofficial|official)?\s*(student|academic)?\s*(records?|transcripts?|copy)\s*$/i, '')
      .replace(/[\s—–-]*(course\s+numbering|grade\s+scale|grading\s+(system|scale)|transcript\s+(guide|key|legend))\s*$/i, '')
      .replace(/^[\s?•·*|,.-]+|[\s?•·*|,.-]+$/g, '')
      .trim();
    return stripped; // empty when the cell was only record words ("Office of the University Registrar")
  };
  // Header first (the first 30 lines), then the rest of the document: Banner
  // official transcripts name the institution only on the legend page
  // (2026-09-05), so the header may hold nothing but divisions and programs.
  const passes: [string[], RegExp][] = weak
    ? [[lines.slice(0, 30), WEAK_RE]]
    : [
        [lines.slice(0, 30), STRONG_RE],
        [lines, STRONG_RE],
      ];
  for (const [scope, re] of passes) {
    for (const line of scope) {
      for (const cell of cells(line)) {
        if (!re.test(cell)) continue;
        const name = stripRecordWords(cell);
        // Stripping the record words can leave a generic remainder
        // ("University Registrar" → "University"), which names nobody.
        if (name !== '' && !GENERIC_ONLY_RE.test(name) && (re.test(name) || WEAK_RE.test(name))) return name;
      }
    }
  }
  return undefined;
}

/** OCR lines below this confidence get their rows flagged in the preview. */
const OCR_CONFIDENCE_FLOOR = 80;

export function parseExternalTranscript(lines: string[], confidences?: number[]): ExternalParseResult {
  const allText = lines.join('\n');
  if (allText.replace(/\s+/g, '').length < 200) {
    return { hasTextLayer: false, looksLikeNotreDame: false, courses: [] };
  }
  const looksLikeNotreDame = looksLikeNotreDameTranscript(allText);

  const courses: ExternalCourseCandidate[] = [];
  let currentYear: number | undefined;
  let currentSeason: Season | undefined;
  // Course numbers: 2–5 digits, an optional dotted part (Johns Hopkins
  // "601.226"), up to three trailing letters (Buffalo "106LEC", Western
  // "3331A"); or an all-digit id ("30240233").
  // A capital may lead the number — Columbia's "W4111", Drexel's "I699"
  // (DGS 2026-09-20).
  const NUMBER_RE = /^([A-Z]?\d{2,5}(?:\.\d{3})?[A-Za-z]{0,3})\b(.*)$/;
  // Subjects run 2–10 letters: "CS", "COMPSCI", "STATISTC", "ENGLWRIT" (UMass
  // prints 7- and 8-letter subjects, DGS bug report 2026-09-06 — the earlier
  // cap of 6 dropped every such course).
  // The second branch is Johns Hopkins' dotted code, "EN.601.433" — division,
  // department, course (DGS 2026-09-08). Both dots are REQUIRED, so loosening
  // the ordinary separator to a full stop (which would turn "VOL.12" and
  // "MAY.2025" into course codes) is not needed.
  // More shapes from the DGS's 48-transcript set (2026-09-20), each kept as
  // printed: NYU "CSCI-GA.1170" and Indiana "CSCI-P 556" (subject, dash, one
  // or two letters, then dot or space); Wisconsin "COMP SCI 787" and BU "CAS
  // CS 505" (two-word subject); Columbia "COMS W4111" (a capital on the
  // number); CMU "15-513" (digits, dash, digits).
  const LEAD_CODE_RE =
    /^([A-Z]{2,10}[- ]?\d{2,5}(?:\.\d{1,3})?[A-Z]{0,3}|[A-Z]{2,10}-[A-Z]{1,2}[. ]\d{2,5}[A-Z]{0,3}|[A-Z]{2,10} [A-Z]{2,4} \d{2,5}[A-Z]{0,3}|[A-Z]{2,10} [A-Z]\d{3,5}|\d{2}-\d{3}|[A-Z]{2,4}\.\d{2,5}\.\d{1,3}[A-Z]{0,3}|\d{5,10})\b[.:]?\s*(.*)$/;
  // Codes are matched case-insensitively (2026-09-04 — some registrars print
  // "cs 5321"), so common words that would then look like codes are refused:
  // term headers and summary lines such as "Fall 2023  GPA 3.85".
  const CODE_STOPWORDS_RE =
    /^(FALL|SPRING|SUMMER|WINTER|AUTUMN|TERM|SEM|SEMESTER|SESSION|QUARTER|YEAR|PAGE|TOTAL|TOTALS|SUBTOTAL|AVERAGE|GPA|CGPA|SGPA|CUM|ROOM|NO|NUM|NUMBER|CODE|TITLE|OVERALL|REGENTS|CUMULATIVE|INSTITUTION|TRANSFER|EARNED|ATTEMPTED|PASSED|CREDIT|CREDITS|HOUR|HOURS|UNIT|UNITS|POINT|POINTS|GRADE|GRADES|COURSE|SECTION|CHAPTER|LEVEL|CLASS|STUDENT|RECORD|GRADUATE|UNDERGRADUATE|ACADEMIC|DEGREE|PROGRAM|PLAN|COLLEGE|SCHOOL|CAMPUS|CATALOG|MAJOR|MINOR|DATE|PRINTED|ISSUED|STANDING|STATUS|VERSION)$/;
  // "ID" was refused as a code until 2026-09-08 (it reads as "identifier"),
  // which dropped every Georgia Tech industrial-design course. It is a real
  // subject, so only the shape that is genuinely an identifier is refused: a
  // record number with no course title after it. A student id is long enough
  // that the code pattern (2-5 digits) does not match it anyway.
  const BARE_IDENTIFIER_RE = /^ID$/;
  const looksLikeIdentifierLine = (subject: string, tokens: string[]): boolean =>
    BARE_IDENTIFIER_RE.test(subject) && !tokens.some((tk) => /[A-Za-z]{3}/.test(tk));
  // A subject cell: "CS", "COMPSCI", "STATISTC", or a two-part code with a
  // space ("E E", "A A" at the University of Washington, 2026-09-05 — since
  // 2026-09-20 joinSpacedSubject turns those into "EE", "AA" first, so the
  // second alternative is now the multi-letter case such as "MATH SCI").
  const SUBJECT_RE = /^[A-Za-z]{2,10}$|^[A-Za-z]{1,4} [A-Za-z]{1,4}$/;
  // Subject cells with a column artefact (DGS 2026-09-20): RIT prints "CSCI-"
  // (the dash belongs to the code, "CSCI-603", split at the column); Clemson
  // prints a cross-listing, "CPSC (ECE)"; Rutgers' subject is numeric with
  // colons, "16:198:" (its code is "16:198:507", no space).
  const SUBJECT_TRAILING_DASH_RE = /-$/;
  const CROSS_LISTED_SUBJECT_RE = /\s*\([A-Za-z]{2,10}\)$/;
  const COLON_SUBJECT_RE = /^\d{1,2}:\d{3}:$/;
  /** Course subjects are printed in capitals (DGS, 2026-09-06). A short
   * subject may still be lowercase ("cs 5321", 2026-09-04), but a word of
   * seven letters or more counts as a subject only when it IS all capitals —
   * "Chapter 3" and "Building 12" are prose, "COMPSCI 501" is a course. */
  const subjectCase = (original: string): boolean => {
    const letters = original.replace(/[^A-Za-z]/g, '');
    return letters.length <= 6 || letters === letters.toUpperCase();
  };

  /** Scan the tokens after the course code: leading wordy tokens form the
   * title, then credits, a letter/coded grade — or (2026-09-04) a NUMERIC
   * grade (85, 9.5 — common outside the US), kept as rawGrade for the student
   * to map. A later unambiguous letter grade replaces a numeric guess. When
   * the title comes AFTER the numbers ("CSCI-549   B   4.0   Title", USC,
   * 2026-09-05) the wordy tail becomes the title. */
  const scanTokens = (tokens: string[], into: RowScan): void => {
    let titleDone = into.titleParts.length > 0 && (into.credits !== undefined || into.grade !== undefined || into.rawGrade !== undefined);
    const tail: string[] = [];
    let sawEcho = false;
    for (let k = 0; k < tokens.length; k++) {
      const token = tokens[k]!;
      const nextToken = tokens[k + 1];
      // A single letter right after the code (2026-09-05): Georgia Tech's
      // "H" column flag before the title ("CS 8946   B Title …") is dropped
      // when a wordy title follows it; a grade before the credits
      // ("CSCI-549   B   4.0   Title", USC) is read as the grade.
      if (k === 0 && into.titleParts.length === 0 && /^[A-Z]$/.test(token) && nextToken !== undefined) {
        if (/[\p{L}]{2}/u.test(nextToken) && asCredits(nextToken) === undefined) continue;
      }
      // A bare integer followed by a decimal credit value is part of the
      // title ("College Calculus 1   4.000   4.000   D", 2026-09-05).
      const integerInTitle = !titleDone && /^\d{1,2}$/.test(token) && nextToken !== undefined && /^\d{1,2}[.,]\d{1,3}$/.test(nextToken) && asCredits(nextToken) !== undefined;
      if (integerInTitle && into.titleParts.length > 0) {
        into.titleParts.push(token);
        continue;
      }
      const prevWord = into.titleParts[into.titleParts.length - 1];
      // "Calculus 1 for Science and Engineering   4.0   A-" (Northeastern,
      // 2026-09-20): a small integer between title words is a title word —
      // the next token is a wordy one that is no grade token.
      const integerBetweenWords =
        !titleDone &&
        prevWord !== undefined &&
        /^\d{1,2}$/.test(token) &&
        nextToken !== undefined &&
        /^[\p{L}]{3,}/u.test(nextToken) &&
        mapGrade(nextToken) === undefined &&
        !/^[A-Z]{1,4}$/.test(nextToken);
      // "Lab for CS 2000   1.0   A" (Northeastern, 2026-09-20): a number that
      // with the capitalised word before it forms a course code stays in the
      // title, and the row's year is never read from it.
      const codeInTitle = !titleDone && prevWord !== undefined && /^[A-Z]{2,10}$/.test(prevWord) && /^\d{3,5}[A-Z]{0,2}$/.test(token) && asCredits(token) === undefined;
      // "Introduction to Programming, Part A   2.0   B+" (Lehigh, 2026-09-20):
      // a single letter after title words is a title word when the credits
      // AND a grade still follow it.
      const letterInTitle =
        !titleDone &&
        prevWord !== undefined &&
        /^[A-F]$/.test(token) &&
        nextToken !== undefined &&
        asCredits(nextToken) !== undefined &&
        tokens[k + 2] !== undefined &&
        mapGrade(tokens[k + 2]!) !== undefined;
      if (integerBetweenWords || codeInTitle || letterInTitle) {
        into.titleParts.push(token);
        continue;
      }
      const asCr = asCredits(token);
      const asGr = mapGrade(token);
      const gradeFirst =
        into.titleParts.length === 0 && into.grade === undefined && asGr !== undefined && nextToken !== undefined && asCredits(nextToken) !== undefined;
      if (gradeFirst) {
        into.grade = asGr;
        titleDone = true;
        continue;
      }
      const gradeShaped =
        asGr === undefined && /^[A-Z][A-Z+\-/0-9.]{0,3}$/.test(token.toUpperCase()) && !/^\d/.test(token) && token.length <= 4;
      const numericGrade =
        asGr === undefined && /^\d{1,3}(?:[.,]\d{1,2})?$/.test(token) && Number(token.replace(',', '.')) <= 100;
      // A title token is wordy — or a bare connector ("&", "/", "-", ":")
      // between wordy tokens ("Data & Privacy Engineering", 2026-09-05).
      const wordy = /[\p{L}]/u.test(token) && !/^\(?\d/.test(token);
      const connector = into.titleParts.length > 0 && /^[&/+:\-–—]$/.test(token);
      if (!titleDone && asCr === undefined && asGr === undefined && (connector || wordy)) {
        into.titleParts.push(token);
        continue;
      }
      titleDone = true;
      if (into.credits === undefined && asCr !== undefined) {
        into.credits = asCr;
        continue;
      }
      if (asGr !== undefined && into.grade === undefined) {
        into.grade = asGr;
        into.rawGrade = undefined; // a real grade beats a numeric guess
        continue;
      }
      if (into.grade === undefined && into.rawGrade === undefined && into.titleParts.length > 0) {
        // A number equal to the credits just read is the "earned" column
        // ("3.00   3.00   12.00"), not a numeric grade (2026-09-05).
        const echoesCredits = into.credits !== undefined && Number(token.replace(',', '.')) === into.credits;
        if (echoesCredits) sawEcho = true;
        if (gradeShaped) into.rawGrade = token;
        else if (numericGrade && !echoesCredits && !sawEcho) into.rawGrade = token; // after "earned" comes "points"
      }
      if (wordy && !gradeShaped && token.length > 1) tail.push(token);
    }
    if (into.titleParts.length === 0 && tail.length > 0 && (into.credits !== undefined || into.grade !== undefined)) {
      into.titleParts = tail;
    }
  };

  /** The course code at the start of a line's first (or second) cell —
   * case-insensitive, stopword-guarded. Returns the UPPERCASED code and the
   * rest of the line's tokens (original case, for the title). */
  const leadCode = (flat: string): { code: string; tokens: string[] } | undefined => {
    // A stray 1–2-letter security mark merged onto the row's start ("XK ITWS
    // 1882 …", 2026-09-05) is skipped when a real code follows it. Three
    // letters are a college prefix that belongs to the code — BU's "CAS CS
    // 505" (DGS 2026-09-20) — so the mark is now at most two letters.
    // "C S 50300" reads as "CS 50300" (DGS 2026-09-20; see joinSpacedSubject).
    const cells = joinSpacedSubject(flat).replace(/^[A-Z]{1,2}\s+(?=[A-Za-z]{2,10}(?: [A-Za-z]{1,4})?\s+\d)/, '').split(/\s{2,}/);
    // Banner / PeopleSoft layouts print the subject and the number in SEPARATE
    // columns ("CS   455   Data Communication   3.00 A   12.00"; Western's
    // "COMPSCI   3331A Title …" keeps the title in the number's cell; Johns
    // Hopkins leads with a 2-letter division cell) — so the code spans two
    // adjacent cells, starting at the first or second cell (2026-09-05;
    // stopword-guarded like the rest).
    for (const i of [0, 1] as const) {
      const rawSubjectCell = cells[i];
      const numberCell = cells[i + 1];
      if (rawSubjectCell === undefined || numberCell === undefined || cells.length < i + 3) break;
      if (i === 1 && !/^[A-Za-z]{1,3}$/.test(cells[0]!)) break; // only a short division/security cell may precede
      const subjectCell = rawSubjectCell.replace(CROSS_LISTED_SUBJECT_RE, '').replace(SUBJECT_TRAILING_DASH_RE, '');
      const colonSubject = COLON_SUBJECT_RE.test(subjectCell);
      if (!colonSubject && (!SUBJECT_RE.test(subjectCell) || !subjectCase(subjectCell))) continue;
      const num = NUMBER_RE.exec(numberCell);
      if (!num) continue;
      const subject = subjectCell.toUpperCase();
      if (CODE_STOPWORDS_RE.test(subject.replace(/ /g, ''))) continue;
      const tokens = tokensOf([num[2]!.trim(), ...cells.slice(i + 2)]);
      if (looksLikeIdentifierLine(subject, tokens)) continue;
      return { code: colonSubject ? `${subject}${num[1]!}` : `${subject} ${num[1]!.toUpperCase()}`, tokens };
    }
    for (const idx of [0, 1] as const) {
      const cell = cells[idx];
      if (cell === undefined) break;
      if (idx === 1 && /[a-z]{3}/i.test(cells[0]!)) break; // wordy first cell → not a leading term/date
      const m = LEAD_CODE_RE.exec(cell.toUpperCase());
      if (!m) continue;
      const code = m[1]!;
      if (/^(19|20)\d{2}$/.test(code)) return undefined; // a bare year, not a course code
      // Every word of the subject is tested ("TERM GPA 12" is no course).
      if (code.split(/[^A-Z]+/).some((w) => CODE_STOPWORDS_RE.test(w))) return undefined;
      if (!subjectCase(cell.slice(0, code.length).replace(/\d.*$/, ''))) return undefined; // "Chapter 3": prose, not a code
      const rest = cell.slice(cell.length - m[2]!.length); // same indices — toUpperCase is length-stable for these codes
      const tokens = tokensOf([rest, ...cells.slice(idx + 1)]);
      if (looksLikeIdentifierLine(code.replace(/[^A-Z]/g, ''), tokens)) return undefined;
      return { code, tokens };
    }
    return undefined;
  };

  /** A plain wordy line — no code, no numbers, no label — that can only be
   * a course title printed on its own line (ShanghaiTech, bilingual Chinese
   * transcripts, 2026-09-05). */
  const NOT_TITLE_RE = /[:]|\b(standing|total|totals|gpa|term|semester|page|program|plan|major|college|school|department|degree|credits?|hours|grade|course|title|record|continued|end of)\b/i;
  const plainTitleLine = (text: string | undefined): string | undefined => {
    if (text === undefined) return undefined;
    const t = text.replace(/\s+/g, ' ').trim();
    if (t.length < 4 || t.length > 90 || /\d{2,}/.test(t) || NOT_TITLE_RE.test(t) || leadCode(t)) return undefined;
    if ((t.match(/[\p{L}]/gu) ?? []).length < 4) return undefined;
    return t;
  };

  // Banner's "TRANSFER CREDIT ACCEPTED BY THE INSTITUTION:" block lists courses
  // this university accepted from ANOTHER school (often the student's
  // bachelor's) until "INSTITUTION CREDIT:" opens the university's own record.
  // Those rows are not this university's courses — importing them here would
  // let undergraduate work masquerade as graduate transfer credit — so they are
  // skipped and counted (2026-09-05).
  let transferBlock: 'banner' | 'table' | undefined;
  let transferRowsSkipped = 0;
  // Level signals (2026-09-05, combined B.S.+M.S. / 4+1 transcripts): a
  // "Level:" / "Term Totals (Graduate)" / "College: Graduate School" line sets
  // the level of the rows that follow, as does a cell that is exactly the
  // level word ("Graduate   Units Attempted: …", a "Year of Study" table) or a
  // term header ending in it ("Fall Quarter 2029 Graduate"); a UG/GR cell
  // right after the course code sets one row's; a dated bachelor's conferral
  // splits the rest by term; a closing "GRADUATE SEMESTER TOTALS" line labels
  // the rows above it when nothing else did.
  type Level = NonNullable<ExternalCourseCandidate['level']>;
  const LEVEL_BLOCK_RE =
    /^(?:[a-z]+\s+)?level\s*:?\s*(undergraduate|graduate)\b|^term\s+totals\s*\(?\s*(undergraduate|graduate)\b|^\(?(undergraduate|graduate)\)?$|^college\s*:?\s*(?:the\s+)?(graduate)\s+school\b|^(?:beginning\s+of\s+)?(undergraduate|graduate)\s+(?:academic\s+)?record\b/i;
  const LEVEL_TOTALS_RE = /\b(undergraduate|graduate)\s+(?:semester\s+)?totals\b/i;
  const ROW_LEVEL_RE = /^(UG|UGRD|GR|GRAD)$/;
  const levelWord = (w: string): Level => (w.toLowerCase() === 'undergraduate' ? 'undergraduate' : 'graduate');
  let blockLevel: Level | undefined;
  let retroLevel: Level | undefined;
  let bachelorsConferredOn: string | undefined;
  let bachelorsConferred: true | undefined;
  let bachelorsNamed = false; // a bachelor's is named at all — dated or not (2026-09-08)
  let recentDegreeDate: { date: string; at: number } | undefined; // a dated "Degree Completion Date:" line, in case the degree name follows
  const rowLevels: (Level | undefined)[] = [];
  // Degrees (2026-09-05): a "Degrees Awarded" block makes the degree lines
  // under it conferred even without an award word on the line itself (USC,
  // Duke, Western); a "Degree and Date Conferred" table header does the same
  // for the line below it (Johns Hopkins).
  let degreeBlock = 0; // lines of a degrees-awarded block still to read
  let blockConferredGrad = false;
  type Lead = ReturnType<typeof leadCode>;
  /** Block and term tracking for one line: which transfer block the scan is
   * in, and the year, season and level the next course rows inherit. */
  const trackTermAndTransfer = (line: string): void => {
    // Transfer blocks: Banner's "TRANSFER CREDIT ACCEPTED BY …" until
    // "INSTITUTION CREDIT"; PeopleSoft's "Term  Course  Transfer Course …"
    // table (2026-09-05, a scanned community-college block) until the next
    // term header.
    if (TRANSFER_BANNER_RE.test(line)) transferBlock = 'banner';
    else if (TRANSFER_TABLE_RE.test(line)) transferBlock = 'table';
    else if (INSTITUTION_CREDIT_RE.test(line) || TRANSFER_END_RE.test(line)) transferBlock = undefined;
    // Track the nearest term-ish header so course rows inherit its year.
    if (TERM_WORD_RE.test(line)) {
      const y = YEAR_RE.exec(line);
      if (y && line.replace(/\s{2,}/g, ' ').length < 60) {
        if (transferBlock === 'table') transferBlock = undefined; // the table ends at the next term header
        // A bare term header ends Banner's block too (2026-09-20) — one that
        // names an institution is a transfer term inside it.
        if (transferBlock === 'banner' && !NAMES_INSTITUTION_RE.test(line)) transferBlock = undefined;
        currentYear = Number(y[1]);
        const season = seasonOf(line);
        currentSeason = season ?? currentSeason;
        const academicYear = ACADEMIC_YEAR_RE.exec(line);
        if (academicYear && season !== undefined && season !== 'fall') {
          currentYear = Number(academicYear[1]!.slice(0, 2) + academicYear[2]!);
        }
        const wpi = WPI_TERM_RE.exec(line);
        if (wpi) currentSeason = /^[AB]$/i.test(wpi[1]!) ? 'fall' : 'spring';
        const suffix = LEVEL_SUFFIX_RE.exec(line.trim());
        if (suffix) blockLevel = levelWord(suffix[1]!);
      }
    }
  };
  /** Level markers on one line. True when the line was only a marker and is
   * done with. */
  const readLevelMarkers = (flat: string, lead: Lead): boolean => {
    const levelBlock = LEVEL_BLOCK_RE.exec(flat);
    if (levelBlock && !/\d{2,}/.test(flat.slice(0, 12))) {
      const word = levelBlock.slice(1).find((g) => g !== undefined) ?? '';
      blockLevel = levelWord(word);
      return true;
    }
    const levelCell = flat.split(/\s{2,}/).find((c) => LEVEL_ALONE_RE.test(c.trim()));
    if (levelCell && !lead) {
      blockLevel = levelWord(levelCell.trim());
      if (LEVEL_ALONE_RE.test(flat)) return true;
    }
    const totalsLevel = LEVEL_TOTALS_RE.exec(flat);
    if (totalsLevel) retroLevel = levelWord(totalsLevel[1]!);
    return false;
  };
  /** Degree lines: the degrees-awarded block, a graduate conferral, and the
   * bachelor's name and date (which may sit on a nearby line). */
  const readDegreeSignals = (flat: string, lead: Lead, lineIndex: number): void => {
    // Degrees awarded.
    if (DEGREES_AWARDED_HEADING_RE.test(flat) && !DEGREE_NAME_RE.test(flat)) {
      degreeBlock = 6;
    } else if (
      DEGREE_CONFERRED_HEADER_RE.test(flat) &&
      !DEGREE_NAME_RE.test(flat) &&
      // Either laid out in columns, or a heading and nothing else on the line
      // (Johns Hopkins prints "JHU Degree and Date Conferred" as one run,
      // 2026-09-08).
      (flat.split(/\s{2,}/).length >= 2 || DEGREE_CONFERRED_HEADER_ALONE_RE.test(flat))
    ) {
      degreeBlock = 2; // a table header: the values follow on the next line(s)
    }
    const namesDegree = NAMES_DEGREE_RE.test(flat) && !NOT_AWARDED_RE.test(flat);
    // "Master of Science" / "Major: … Status: IN PROGRESS - NOT CONFERRED":
    // the status line under a bare degree name in the block (2026-09-20).
    const notConferred =
      NOT_CONFERRED_STATUS_RE.test(flat) || (degreeBlock > 0 && !CONFER_RE.test(flat) && NOT_CONFERRED_STATUS_RE.test(lines[lineIndex + 1] ?? ''));
    const conferredHere = namesDegree && (CONFER_RE.test(flat) || degreeBlock > 0) && !NOT_COMPLETE_RE.test(flat) && !notConferred;
    if (degreeBlock > 0 && !lead) degreeBlock -= 1;
    if (conferredHere && GRAD_DEGREE_RE.test(flat)) blockConferredGrad = true;
    // Named, not necessarily conferred: "Degree Sought: Bachelor of Science"
    // still says this record covers an undergraduate degree.
    if (namesDegree && /\bbachelor/i.test(flat)) bachelorsNamed = true;
    // A dated degree line without a degree name ("Degree Completion Date:
    // 05/17/2024") is remembered: the degree name may follow it.
    if (!namesDegree && DEGREE_DATE_LINE_RE.test(flat) && !NOT_YET_RE.test(flat)) {
      const d = dateOnLine(flat);
      if (d !== undefined) recentDegreeDate = { date: d, at: lineIndex };
    }
    if (namesDegree && /\bbachelor/i.test(flat) && !NOT_COMPLETE_RE.test(flat) && bachelorsConferredOn === undefined) {
      // The bachelor's date (2026-09-05; widened 2026-09-06, late evening):
      // on the degree line itself when it says conferred/awarded (or sits in a
      // degrees-awarded block); else on a labelled line within the next six
      // ("Degree Date:", "Degree Completion Date:", "Conferral Date:", "Date
      // Conferred:", "Graduation Date:", "Awarded:") — stopping at a course
      // row or at the NEXT degree's name, so a master's date is never taken;
      // else on such a line up to two lines before the name. A forecast
      // ("Expected graduation: May 2027") never counts.
      if (conferredHere) {
        bachelorsConferred = true;
        bachelorsConferredOn = dateOnLine(flat) ?? looseDateOnLine(flat);
      }
      for (let k = 1; k <= 6 && bachelorsConferredOn === undefined; k++) {
        const later = lines[lineIndex + k];
        if (later === undefined || leadCode(later.replace(/\s{2,}/g, '  ').trim()) || GRAD_DEGREE_NAME_RE.test(later)) break;
        if (DEGREE_DATE_LINE_RE.test(later) && !NOT_YET_RE.test(later)) bachelorsConferredOn = dateOnLine(later);
        // A bare "Date:" right under "Degree Completed: Bachelor of Science"
        // is that degree's date (UMass Amherst, DGS 2026-09-13) — but only
        // when the degree line itself said completed/conferred/awarded, so a
        // "Date:" elsewhere in a block is never mistaken for it.
        else if (conferredHere && /^\s*date\s*:/i.test(later) && !NOT_YET_RE.test(later)) bachelorsConferredOn = dateOnLine(later);
      }
      if (bachelorsConferredOn === undefined && recentDegreeDate !== undefined && lineIndex - recentDegreeDate.at <= 2) bachelorsConferredOn = recentDegreeDate.date;
    }
  };
  /** One course row, when the line is one. Returns the index of the last line
   * consumed (a continuation or title line may be taken with the row). */
  const readCourseRow = (line: string, flat: string, lead: Lead, lineIndex: number): number => {
    if (flat.length < 6) return lineIndex;
    // The course code is expected at the start of the row (or right after a
    // leading term/date cell). Column gaps are unreliable across layouts, so
    // the rest of the line is TOKENIZED: credits and grade are searched among
    // the tokens after the title; the title is the leading run of wordy tokens.
    if (!lead) return lineIndex;
    if (transferBlock !== undefined) {
      transferRowsSkipped += 1;
      return lineIndex;
    }
    let rowLevel: Level | undefined;
    if (lead.tokens.length > 0 && ROW_LEVEL_RE.test(lead.tokens[0]!)) {
      rowLevel = /^U/.test(lead.tokens[0]!) ? 'undergraduate' : 'graduate';
      lead.tokens.shift();
    }
    const into: RowScan = { titleParts: [] };
    scanTokens(lead.tokens, into);
    let usedContinuation = false;
    if (into.credits === undefined && into.grade === undefined && into.rawGrade === undefined && into.titleParts.length > 0) {
      // Two-line rows (2026-09-04): some registrars print the code + title on
      // one line and the numbers on the next. If the NEXT line has no code of
      // its own, few tokens, and yields a credit or grade, treat it as this
      // row's continuation.
      const next = lines[lineIndex + 1]?.replace(/\s{2,}/g, '  ').trim();
      if (next && next.length >= 1 && !leadCode(next) && !TOTALS_LINE_RE.test(next)) {
        const nextTokens = tokensOf([next]);
        if (nextTokens.length <= 8) {
          const probe = { titleParts: [...into.titleParts], credits: undefined, grade: undefined, rawGrade: undefined } as RowScan;
          scanTokens(nextTokens, probe);
          if (probe.credits !== undefined || probe.grade !== undefined || probe.rawGrade !== undefined) {
            into.credits = probe.credits;
            into.grade = probe.grade;
            into.rawGrade = probe.rawGrade;
            into.titleParts = probe.titleParts;
            usedContinuation = true;
          }
        }
      }
    }
    // A candidate needs a code plus at least a credit value or a grade —
    // otherwise it is a header/footer line that happened to start with a code.
    if (into.credits === undefined && into.grade === undefined && into.rawGrade === undefined) return lineIndex;
    // A row printed without its title, or with an unreadable one (a bilingual
    // transcript's non-Latin title), takes the plain wordy line just above
    // and/or the one after the row (after a consumed continuation line).
    const unreadable = into.titleParts.length > 0 && (into.titleParts.join(' ').match(/[\p{L}]/gu) ?? []).length < 4;
    if (into.titleParts.length === 0 || unreadable) {
      const before = plainTitleLine(lines[lineIndex - 1]);
      const after = plainTitleLine(lines[lineIndex + (usedContinuation ? 2 : 1)]);
      const found = [before, after].filter((t): t is string => t !== undefined);
      if (found.length > 0) {
        into.titleParts = found.join(' ').split(' ');
        if (after !== undefined) lineIndex += 1; // consumed as a title, never as a row
      }
    }
    const confidence = confidences?.[lineIndex];
    // OCR-only sanity check: real credit values come in half-credit steps, so
    // "3.6" is a misread ("3.0" with a 0→6 confusion) — flag, never silently fix.
    const oddCredits = confidences !== undefined && into.credits !== undefined && (into.credits * 2) % 1 !== 0;
    // The row's own year, if it prints one — with the course code removed
    // first, so "CSCI 2018" is never read as the year 2018 (2026-09-05).
    const codeDigits = lead.code.replace(/^[A-Z ]+[- ]?/, '');
    const withoutCode = (text: string) => text.replace(codeDigits, ' ');
    const yearLine = withoutCode(usedContinuation ? `${line} ${lines[lineIndex + 1] ?? ''}` : line);
    // A year inside the title ("Lab for CS 2000", 2026-09-20) is not the row's.
    const yearMatch = YEAR_RE.exec(yearLine);
    const rowYear = yearMatch && !into.titleParts.includes(yearMatch[1]!) ? yearMatch : null;
    courses.push({
      // "CS5321" / "CS-5321" → "CS 5321". Subject words are two letters or
      // more, so Columbia's "COMS W4111" keeps its capital on the number.
      courseId: lead.code.replace(/^([A-Z]{2,}(?: [A-Z]{2,})?)[- ]?(\d)/, '$1 $2'),
      title: into.titleParts.join(' ').slice(0, 90) || undefined,
      credits: into.credits,
      grade: into.grade,
      rawGrade: into.rawGrade,
      year: rowYear ? Number(rowYear[1]) : currentYear,
      season: rowYear ? (seasonOf(yearLine) ?? currentSeason) : currentSeason,
      lowConfidence: (confidence !== undefined && confidence < OCR_CONFIDENCE_FLOOR) || oddCredits ? true : undefined,
    });
    rowLevels.push(rowLevel ?? blockLevel);
    if (usedContinuation) lineIndex += 1; // the continuation line is consumed
    return lineIndex;
  };
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex]!;
    trackTermAndTransfer(line);
    const flat = line.replace(/\s{2,}/g, '  ').trim();
    // The course code at the row's start, read once: the level and degree
    // tests below ask whether the line is a course row, and the row reader
    // needs the tokens.
    const lead = leadCode(flat);
    if (readLevelMarkers(flat, lead)) continue;
    readDegreeSignals(flat, lead, lineIndex);
    lineIndex = readCourseRow(line, flat, lead, lineIndex);
  }
  // Per-row level (2026-09-05): the row's or block's own marker first; else,
  // with a dated bachelor's conferral, the row's term against that date; else
  // the closing totals line's level.
  const conferralTerm = bachelorsConferredOn ? termOfDate(bachelorsConferredOn) : undefined;
  courses.forEach((c, i) => {
    let level = rowLevels[i];
    if (level === undefined && conferralTerm && c.year !== undefined) {
      if (c.season !== undefined) level = termIndex({ season: c.season, year: c.year }) <= termIndex(conferralTerm) ? 'undergraduate' : 'graduate';
      else if (c.year !== conferralTerm.year) level = c.year < conferralTerm.year ? 'undergraduate' : 'graduate';
    }
    if (level === undefined && retroLevel !== undefined && rowLevels.every((l) => l === undefined)) level = retroLevel;
    if (level !== undefined) c.level = level;
  });
  const levels = new Set(courses.map((c) => c.level).filter((l) => l !== undefined));
  const degreeConferred =
    blockConferredGrad ||
    lines.some((l) => CONFER_RE.test(l) && GRAD_DEGREE_RE.test(l) && !NOT_COMPLETE_RE.test(l) && !NOT_CONFERRED_STATUS_RE.test(l)) ||
    undefined;
  // Quarter system (2026-09-11): the word "quarter" in a term header ("Fall
  // Quarter 2023", "Autumn Qtr 2023 Graduate") or in a credits heading
  // ("Quarter Units", "Qtr Hrs"). Nothing weaker — a lone "Winter" term can be
  // a January session on a semester calendar. Two more shapes (DGS 2026-09-20):
  // term headers that use Autumn AND Winter AND Spring (a three-season year is
  // a quarter calendar; a semester school says Fall), and WPI's lettered
  // seven-week terms (two or more of A–D).
  const termHeaders = lines.filter((l) => TERM_WORD_RE.test(l) && YEAR_RE.test(l) && l.replace(/\s{2,}/g, ' ').length < 60);
  const autumnWinterSpring = [/\bautumn\b/i, /\bwinter\b/i, /\bspring\b/i].every((re) => termHeaders.some((l) => re.test(l)));
  const wpiTerms = new Set(termHeaders.map((l) => WPI_TERM_RE.exec(l)?.[1]?.toUpperCase()).filter((t) => t !== undefined));
  const quarterSystem =
    lines.some((l) => /\b(fall|spring|summer|autumn|winter)\s+(quarter|qtr)\b/i.test(l) && YEAR_RE.test(l)) ||
    lines.some((l) => /\b(quarter|qtr)\s+(units?|hours?|hrs?|credits?)\b/i.test(l)) ||
    autumnWinterSpring ||
    wpiTerms.size >= 2
      ? (true as const)
      : undefined;
  const trimesterSystem =
    !quarterSystem &&
    (lines.some((l) => /\b(fall|spring|summer|autumn|winter)\s+(trimester|tri)\b/i.test(l) && YEAR_RE.test(l)) ||
      lines.some((l) => /\btrimester\s+(units?|hours?|hrs?|credits?)\b/i.test(l)))
      ? (true as const)
      : undefined;
  return {
    ...(quarterSystem ? { quarterSystem } : {}),
    ...(trimesterSystem ? { trimesterSystem } : {}),
    hasTextLayer: true,
    looksLikeNotreDame,
    // Spelled out for everyone who reads it (DGS 2026-09-08): the student,
    // the DGS review request and the Grad Admin processing request.
    ...withCampus(guessedUniversity(lines), lines),
    degreeConferred,
    bachelorsConferredOn,
    ...(bachelorsConferred || bachelorsConferredOn !== undefined ? { bachelorsConferred: true as const } : {}),
    ...(bachelorsNamed ? { bachelorsNamed: true as const } : {}),
    mixedLevels: levels.size > 1 ? true : undefined,
    transferRowsSkipped: transferRowsSkipped > 0 ? transferRowsSkipped : undefined,
    courses,
  };
}

/** One unreviewed course, pre-rendered for the review request (the caller
 * supplies the term label and slot label so this stays UI- and engine-free). */
interface ReviewRequestCourse {
  institution?: string;
  courseId: string;
  title?: string;
  credits: number;
  grade: string;
  termText: string;
  slotLabel?: string;
}

/** Shared assembly for the copy-ready review requests (decisions 2026-09-03).
 * The request goes to the DGS alone (DGS decision 2026-09-06 — the Grad
 * Admin is not part of the review). Two clipboard flavors are returned and
 * written together: `text` (tab-separated sheet rows, pipe-separated detail
 * rows) for plain-text contexts, and `html`, where every row set is a REAL
 * `<table>` — HTML email composers (Gmail etc.) flatten tab characters to
 * spaces, but a table survives the whole journey: app → email → the DGS
 * copies it → Google Sheets pastes it as cells. The course details are
 * tables too (DGS request 2026-09-06: easier to read than bullet lines). */
function buildReviewRequest(opts: {
  subject: string;
  intro: string;
  /** Extra context lines shown right under the intro (e.g. prior graduate study). */
  context: readonly string[];
  /** Sheet-paste sections (one per tab); a section with no rows is skipped. */
  sections: readonly { rowsIntro: string; rows: readonly (readonly string[])[] }[];
  detailsTitle: string;
  /** Column headers of the detail tables. */
  detailHeaders: readonly string[];
  /** Detail rows grouped per transcript, each group a table under its heading. */
  detailGroups: readonly { heading: string; rows: readonly (readonly string[])[] }[];
}): { text: string; html: string; subject: string } {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const greeting = 'Dear DGS,';
  const sections = opts.sections.filter((s) => s.rows.length > 0);
  const groups = opts.detailGroups.filter((g) => g.rows.length > 0);
  const pipeRow = (r: readonly string[]) => r.join(' | ');
  // The human half (greeting, context, sign-off) sits ABOVE one line; the
  // machine-readable half (tables + details) below it. Both halves are
  // marked at the line (DGS wording, 2026-09-03 and 2026-09-06): the student
  // may reword the email, but must leave the tables intact.
  const editable = EDITABLE_MARKER;
  const marker = DO_NOT_MODIFY_MARKER;
  const divider = MARKER_DIVIDER;
  const text =
    `Subject: ${opts.subject}\n\n${greeting}\n\n${opts.intro}\n\n` +
    opts.context.map((c) => `${c}\n`).join('') +
    `\nThank you!\n\n${editable}\n${divider}\n${marker}\n\n` +
    sections.map((s) => `${s.rowsIntro}\n\n${s.rows.map((r) => r.join('\t')).join('\n')}\n\n`).join('') +
    `${opts.detailsTitle}\n\n` +
    groups.map((g) => `${g.heading}\n${pipeRow(opts.detailHeaders)}\n${g.rows.map(pipeRow).join('\n')}`).join('\n\n') +
    `\n`;
  const html =
    `<p>${esc(`Subject: ${opts.subject}`)}</p><p>${esc(greeting)}</p><p>${esc(opts.intro)}</p>` +
    (opts.context.length > 0 ? `<p>${opts.context.map((c) => esc(c)).join('<br>')}</p>` : '') +
    `<p>Thank you!</p><p><strong>${esc(editable)}</strong></p><hr><p><strong>${esc(marker)}</strong></p>` +
    sections
      .map(
        (s) =>
          `<p>${esc(s.rowsIntro)}</p><table border="1" cellspacing="0" cellpadding="4">` +
          s.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('') +
          `</table>`,
      )
      .join('') +
    `<p>${esc(opts.detailsTitle)}</p>` +
    groups
      .map(
        (g) =>
          `<p><strong>${esc(g.heading)}</strong></p><table border="1" cellspacing="0" cellpadding="4"><tr>${opts.detailHeaders.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>` +
          g.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('') +
          `</table>`,
      )
      .join('');
  // The subject travels with the flavours (the copy dialog shows it, 2026-09-06 evening);
  // "Oral Candidacy Exam (OCE)" in full once per flavour, then "OCE".
  return { text: shortenAfterFirst(text), html: shortenAfterFirst(html), subject: opts.subject };
}

/** The markers every copied request carries (DGS wording 2026-09-03 / 2026-09-06):
 * students reword only their own half; the tables below stay machine-readable.
 * Shared with the Grad Admin's processing request (src/ui/grad-admin-request.ts). */
export const EDITABLE_MARKER = '(You may edit anything above this line)';
export const DO_NOT_MODIFY_MARKER = '(DO NOT MODIFY ANYTHING BELOW THIS LINE)';
export const MARKER_DIVIDER = '-'.repeat(64);

/** One pending course in the combined review request (2026-09-03: ONE request
 * covers everything). `unlisted` marks courses that need a NEW sheet row —
 * ND courses missing from the Courses tab, external courses with no
 * ExternalCourses ruling; the rest need a decision, not a row. */
interface PendingReviewCourse extends ReviewRequestCourse {
  reason: string;
  unlisted: boolean;
}

/** THE review request (2026-09-03): one email covering Notre Dame courses
 * that still need a DGS decision (not in the rules sheet — typical for
 * non-CSE; dgs_approval not yet approved; blank verdict) AND external courses
 * the ExternalCourses tab has not ruled on. Carries the student's prior
 * graduate study (the §5.2 caps depend on it), paste-ready rows per tab —
 * Courses (course_id, title) and ExternalCourses (UNIVERSITY in the sheet's
 * capital-English convention, course_id, course_title) — and detail lines
 * grouped per transcript. The tables and details are marked DO NOT MODIFY
 * (DGS wording, 2026-09-03), with "(You may edit anything above this line)"
 * above the divider (2026-09-06), so students reword only their own half and
 * leave the machine-readable parts intact. */
/** One paste-ready row per COURSE, not per attempt (DGS 2026-09-09). A student
 * may take the same course several times — a master's project or thesis credit
 * — and every attempt used to become its own row, which is how the
 * ExternalCourses tab collected duplicates that shadow each other (the last
 * row wins). The course DETAILS below still list every attempt: that is the
 * evidence the DGS is being asked to weigh, and the repetition is visible
 * there. Keyed the way the sheet itself matches, so "CS-591" and "CS 591" at
 * one university count as the same course. */
function oncePerCourse(courses: readonly PendingReviewCourse[], keyOf: (c: PendingReviewCourse) => string): PendingReviewCourse[] {
  const seen = new Set<string>();
  const out: PendingReviewCourse[] = [];
  for (const c of courses) {
    if (!c.unlisted) continue;
    const key = keyOf(c);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

/** Said only when a repeat was actually folded away, so the DGS knows why the
 * table is shorter than the details below it. */
const repeatNote = (kept: readonly PendingReviewCourse[], all: readonly PendingReviewCourse[]): string =>
  all.filter((c) => c.unlisted).length > kept.length
    ? ' (one row per course — a course taken more than once is listed once here, and once per term in the details below)'
    : '';

export function buildCombinedReviewRequest(opts: {
  /** The "Prior graduate study" choice, as its dropdown label. */
  priorStudy: string;
  nd: readonly PendingReviewCourse[];
  external: readonly PendingReviewCourse[];
  /** Notes for the DGS that are not about one course (2026-09-12). */
  notes?: readonly string[];
}): { text: string; html: string; subject: string } {
  const detail = (c: PendingReviewCourse): string[] => [c.courseId, c.title ?? '', String(c.credits), c.grade, c.termText, c.reason];
  // One row per course for the sheet; every attempt still shown in the details.
  const ndRows = oncePerCourse(opts.nd, (c) => normalizeCourseId(c.courseId));
  const extRows = oncePerCourse(opts.external, (c) => `${normalizeUniversity(c.institution ?? '')}|${normalizeCourseId(c.courseId)}`);
  // Group the external courses per transcript (slot + university), so the
  // details read the way the student uploaded them — one table per group.
  const groups: { heading: string; rows: string[][] }[] = [];
  if (opts.nd.length > 0) groups.push({ heading: 'Notre Dame:', rows: opts.nd.map(detail) });
  for (const c of opts.external) {
    // The institution as the student's record has it — no upper-casing (DGS
    // 2026-09-06, late evening: keep what the transcript prints; the rules
    // match names case-insensitively anyway).
    const heading = `${c.slotLabel ?? 'Entered by hand'} — ${c.institution ?? 'university not given'}:`;
    let g = groups.find((x) => x.heading === heading);
    if (!g) {
      g = { heading, rows: [] };
      groups.push(g);
    }
    g.rows.push(detail(c));
  }
  return buildReviewRequest({
    subject: 'Course review request (degree self-check)',
    intro:
      'Could you review these courses for the degree self-check? ' +
      'It cannot count them until they are decided in the course rules.',
    context: [
      // (No second full stop after a label that ends in one — "…or Ph.D.".)
      `Prior graduate study: ${opts.priorStudy}${opts.priorStudy.endsWith('.') ? '' : '.'}`,
      // The "whichever apply" hedge instructs the student and lives in the
      // dialog step; the reader sees the attachments (trim review 2026-09-18, P-14).
      'My transcripts are attached.',
      ...(opts.notes ?? []).map((n) => `Please also check: ${n}`),
    ],
    // The reader owns the sheet (DGS 2026-09-03 wording, shortened in the trim
    // review 2026-09-18, P-15); naming no owner also keeps "the DGS's sheet"
    // from becoming "the ADGS's" on the MSCSE tab. Rows unchanged byte for byte.
    sections: [
      {
        rowsIntro: `Rows for the rules sheet — Courses tab:${repeatNote(ndRows, opts.nd)}`,
        rows: ndRows.map((c) => [c.courseId, c.title ?? '']),
      },
      {
        rowsIntro: `Rows for the rules sheet — ExternalCourses tab:${repeatNote(extRows, opts.external)}`,
        rows: extRows.map((c) => [c.institution ?? '', c.courseId, c.title ?? '']),
      },
    ],
    detailsTitle: 'Course details:',
    detailHeaders: ['Course', 'Title', 'Credits', 'Grade', 'Term', 'Why it needs a decision'],
    detailGroups: groups,
  });
}
