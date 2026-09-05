// Best-effort parser for transcripts from OTHER universities (feature decision
// 2026-09-01). Layouts vary wildly across institutions, so this extracts
// CANDIDATE course rows for the student to correct and confirm — nothing is
// added without their review, and unmatched grades must be chosen by hand.
// System-generated PDFs are read exactly; a PDF with no text layer is offered
// the opt-in English-only OCR instead (decision 2026-09-02; src/transcript/ocr.ts).
import { termIndex, termOfDate } from '../engine/term.ts';
import type { Grade, Season } from '../engine/types.ts';
import { looksLikeNotreDameTranscript } from './nd-markers.ts';
import { dateOnLine } from './parse.ts';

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
  /** POSITIVE evidence only (2026-09-03): a line that both names a graduate
   * degree and says conferred/awarded/granted. Absence stays undefined — the
   * app never guesses whether a degree was completed. */
  degreeConferred?: true;
  /** A bachelor's degree conferral with a date (2026-09-05): the boundary
   * between undergraduate and graduate rows on a combined transcript. */
  bachelorsConferredOn?: string;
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
const CONFER_RE = /conferr|awarded|granted|complet/i;
const NOT_COMPLETE_RE = /incomplete|not\s+complet/i;
const GRAD_DEGREE_RE = /master|\bm\.?\s?sc?\.?\b|ph\.?\s?d|doctor of philosophy/i;

const LETTER_GRADE_RE = /^(A|A-|B\+|B|B-|C\+|C|C-|D\+?|D-?|F)$/;
// Codes: "CS 5321", "CS-5321", "COMP1521", or an all-digit id ("30240233").
const CODE_RE = /^(?:[A-Z]{2,6}[- ]?\d{2,5}[A-Z]{0,2}|\d{5,10})$/;
const YEAR_RE = /\b(19[5-9]\d|20[0-4]\d)\b/;

function mapGrade(token: string): Grade | undefined {
  const t = token.toUpperCase().replace(/\s+/g, '');
  if (LETTER_GRADE_RE.test(t)) {
    if (t === 'D+' || t === 'D-') return 'D';
    return t as Grade;
  }
  if (t === 'P' || t === 'PASS' || t === 'CR' || t === 'S') return 'S';
  if (t === 'NP' || t === 'FAIL' || t === 'NC' || t === 'U') return 'U';
  if (t === 'IP' || t === 'INPROGRESS' || t === 'ENROLLED') return 'IP';
  return undefined;
}

/** A cell that reads as a plausible credit value (0 < n ≤ 30, ≤ 2 decimals). */
function asCredits(token: string): number | undefined {
  if (!/^\d{1,2}(?:[.,]\d{1,2})?$/.test(token)) return undefined;
  const n = Number(token.replace(',', '.'));
  // 0 is a real value (zero-credit seminars, internships — "0.00 S"), kept
  // since 2026-09-05 so such rows do not come back with blank credits.
  return n >= 0 && n <= 30 ? n : undefined;
}

/** Guess the institution from the first page's header lines: the earliest
 * digit-free line that names a university-like body. */
function guessUniversity(lines: string[]): string | undefined {
  // Strong words name an institution; "college" alone is weak (it also names a
  // division — "College of Science" — or a Banner field, "College : …").
  const STRONG_RE = /universit|institute of technology|polytechnic|école|hochschule|universidad|università|universität|universiteit|대학교|大学/i;
  const WEAK_RE = /college/i;
  const DIVISION_RE = /^(college|school|department|faculty|institute)\s+of\b|^(program|college|major|degree)\s*:/i;
  /** Candidate name cells: each line split at column gaps (a merged two-column
   * line yields the institution's own cell), cleaned, and filtered. */
  const cells = (line: string): string[] =>
    line
      .split(/\s{3,}/)
      .map((c) => c.replace(/\s{2,}/g, ' ').trim())
      .filter((c) => c.length >= 4 && c.length <= 80 && !/\d{3,}/.test(c) && !DIVISION_RE.test(c));
  const stripRecordWords = (clean: string): string => {
    // Header lines often append record words ("TSINGHUA UNIVERSITY STUDENT
    // RECORD"); strip them so the guess is the institution's name alone.
    const stripped = clean
      .replace(/^(unofficial|official)?\s*transcript\s*(of|from)?\s*/i, '')
      .replace(/[\s—–-]*(unofficial|official)?\s*(student|academic)?\s*(records?|transcripts?|copy)\s*$/i, '')
      .trim();
    return stripped || clean;
  };
  // Header first (the first 30 lines), then the rest of the document: Banner
  // official transcripts name the institution only on the legend page
  // (2026-09-05), so the header may hold nothing but divisions and programs.
  const passes: [string[], RegExp][] = [
    [lines.slice(0, 30), STRONG_RE],
    [lines, STRONG_RE],
    [lines.slice(0, 30), WEAK_RE],
  ];
  for (const [scope, re] of passes) {
    for (const line of scope) {
      for (const cell of cells(line)) {
        if (re.test(cell)) return stripRecordWords(cell);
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
  const seasonOf = (text: string): Season | undefined =>
    /\b(fall|autumn)\b/i.test(text) ? 'fall' : /\bspring\b/i.test(text) ? 'spring' : /\bsummer\b/i.test(text) ? 'summer' : undefined;
  const LEAD_CODE_RE = /^([A-Z]{2,6}[- ]?\d{2,5}[A-Z]{0,2}|\d{5,10})\b[.:]?\s*(.*)$/;
  // Codes are matched case-insensitively (2026-09-04 — some registrars print
  // "cs 5321"), so common words that would then look like codes are refused:
  // term headers and summary lines such as "Fall 2023  GPA 3.85".
  const CODE_STOPWORDS_RE =
    /^(FALL|SPRING|SUMMER|WINTER|AUTUMN|TERM|SEM|SEMESTER|SESSION|QUARTER|YEAR|PAGE|TOTAL|TOTALS|GPA|CGPA|SGPA|CUM|ROOM|ID|NO)$/;

  /** Scan the tokens after the course code: leading wordy tokens form the
   * title, then credits, a letter/coded grade — or (2026-09-04) a NUMERIC
   * grade (85, 9.5 — common outside the US), kept as rawGrade for the student
   * to map. A later unambiguous letter grade replaces a numeric guess. */
  const scanTokens = (
    tokens: string[],
    into: { credits?: number; grade?: Grade; rawGrade?: string; titleParts: string[] },
  ): void => {
    let titleDone = into.titleParts.length > 0 && (into.credits !== undefined || into.grade !== undefined || into.rawGrade !== undefined);
    for (const token of tokens) {
      const asCr = asCredits(token);
      const asGr = mapGrade(token);
      const gradeShaped =
        asGr === undefined && /^[A-Z][A-Z+\-/0-9.]{0,3}$/.test(token.toUpperCase()) && !/^\d/.test(token) && token.length <= 4;
      const numericGrade =
        asGr === undefined && /^\d{1,3}(?:[.,]\d{1,2})?$/.test(token) && Number(token.replace(',', '.')) <= 100;
      // A title token is wordy — or a bare connector ("&", "/", "-", ":")
      // between wordy tokens ("Data & Privacy Engineering", 2026-09-05).
      const connector = into.titleParts.length > 0 && /^[&/+:\-–—]$/.test(token);
      if (!titleDone && asCr === undefined && asGr === undefined && (connector || (/[\p{L}]/u.test(token) && !/^\(?\d/.test(token)))) {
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
        if (gradeShaped) into.rawGrade = token;
        else if (numericGrade) into.rawGrade = token;
      }
    }
  };

  /** The course code at the start of a line's first (or second) cell —
   * case-insensitive, stopword-guarded. Returns the UPPERCASED code and the
   * rest of the line's tokens (original case, for the title). */
  const leadCode = (flat: string): { code: string; tokens: string[] } | undefined => {
    const cells = flat.split(/\s{2,}/);
    // Banner-style layouts print the subject and the number in SEPARATE
    // columns ("CS   455   Data Communication   3.00 A   12.00"), so the code
    // spans the first two cells (2026-09-05; stopword-guarded like the rest).
    if (cells.length >= 3 && /^[A-Za-z]{2,6}$/.test(cells[0]!) && /^\d{2,5}[A-Za-z]{0,2}$/.test(cells[1]!)) {
      const subject = cells[0]!.toUpperCase();
      if (!CODE_STOPWORDS_RE.test(subject)) {
        const tokens = cells
          .slice(2)
          .join('  ')
          .split(/\s+/)
          .filter((t) => t !== '');
        return { code: `${subject} ${cells[1]!.toUpperCase()}`, tokens };
      }
    }
    for (const idx of [0, 1] as const) {
      const cell = cells[idx];
      if (cell === undefined) break;
      if (idx === 1 && /[a-z]{3}/i.test(cells[0]!)) break; // wordy first cell → not a leading term/date
      const m = LEAD_CODE_RE.exec(cell.toUpperCase());
      if (!m) continue;
      const code = m[1]!;
      if (/^(19|20)\d{2}$/.test(code)) return undefined; // a bare year, not a course code
      if (CODE_STOPWORDS_RE.test(code.replace(/[^A-Z]/g, ''))) return undefined;
      const rest = cell.slice(cell.length - m[2]!.length); // same indices — toUpperCase is length-stable for these codes
      const tokens = [rest, ...cells.slice(idx + 1)]
        .join('  ')
        .split(/\s+/)
        .filter((t) => t !== '');
      return { code, tokens };
    }
    return undefined;
  };

  // Banner's "TRANSFER CREDIT ACCEPTED BY THE INSTITUTION:" block lists courses
  // this university accepted from ANOTHER school (often the student's
  // bachelor's) until "INSTITUTION CREDIT:" opens the university's own record.
  // Those rows are not this university's courses — importing them here would
  // let undergraduate work masquerade as graduate transfer credit — so they are
  // skipped and counted (2026-09-05).
  let inTransferBlock = false;
  let transferRowsSkipped = 0;
  // Level signals (2026-09-05, combined B.S.+M.S. / 4+1 transcripts): a
  // "Level:" / "Term Totals (Graduate)" / "College: Graduate School" line sets
  // the level of the rows that follow; a UG/GR cell right after the course
  // code sets one row's; a dated bachelor's conferral splits the rest by term.
  type Level = NonNullable<ExternalCourseCandidate['level']>;
  const LEVEL_BLOCK_RE =
    /^(?:course\s+)?level\s*:?\s*(undergraduate|graduate)\b|^term\s+totals\s*\(?\s*(undergraduate|graduate)\b|^\(?(undergraduate|graduate)\)?$|^college\s*:?\s*(?:the\s+)?(graduate)\s+school\b/i;
  const ROW_LEVEL_RE = /^(UG|UGRD|GR|GRAD)$/;
  let blockLevel: Level | undefined;
  let bachelorsConferredOn: string | undefined;
  const rowLevels: (Level | undefined)[] = [];
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex]!;
    if (/TRANSFER\s+CREDIT\s+ACCEPTED\s+BY/i.test(line)) inTransferBlock = true;
    else if (/INSTITUTION(?:AL)?\s+CREDIT/i.test(line)) inTransferBlock = false;
    // Track the nearest term-ish header so course rows inherit its year.
    if (/(fall|spring|summer|autumn|winter|semester|term|trimester|quarter|session)/i.test(line)) {
      const y = YEAR_RE.exec(line);
      if (y && line.replace(/\s{2,}/g, ' ').length < 60) {
        currentYear = Number(y[1]);
        currentSeason = seasonOf(line) ?? currentSeason;
      }
    }
    const flat = line.replace(/\s{2,}/g, '  ').trim();
    const levelBlock = LEVEL_BLOCK_RE.exec(flat);
    if (levelBlock && !/\d{2,}/.test(flat.slice(0, 12))) {
      const word = (levelBlock[1] ?? levelBlock[2] ?? levelBlock[3] ?? levelBlock[4] ?? '').toLowerCase();
      blockLevel = word === 'undergraduate' ? 'undergraduate' : 'graduate';
      continue;
    }
    if (/\bbachelor/i.test(flat) && CONFER_RE.test(flat) && !NOT_COMPLETE_RE.test(flat) && bachelorsConferredOn === undefined) {
      // The date may sit on the same line or on a "Degree Date:" line right after.
      bachelorsConferredOn = dateOnLine(flat) ?? (lines[lineIndex + 1] && /degree\s+date|conferr|awarded/i.test(lines[lineIndex + 1]!) ? dateOnLine(lines[lineIndex + 1]!) : undefined);
    }
    if (flat.length < 6) continue;
    // The course code is expected at the start of the row (or right after a
    // leading term/date cell). Column gaps are unreliable across layouts, so
    // the rest of the line is TOKENIZED: credits and grade are searched among
    // the tokens after the title; the title is the leading run of wordy tokens.
    const lead = leadCode(flat);
    if (!lead) continue;
    if (inTransferBlock) {
      transferRowsSkipped += 1;
      continue;
    }
    let rowLevel: Level | undefined;
    if (lead.tokens.length > 0 && ROW_LEVEL_RE.test(lead.tokens[0]!)) {
      rowLevel = /^U/.test(lead.tokens[0]!) ? 'undergraduate' : 'graduate';
      lead.tokens.shift();
    }
    const into: { credits?: number; grade?: Grade; rawGrade?: string; titleParts: string[] } = { titleParts: [] };
    scanTokens(lead.tokens, into);
    let usedContinuation = false;
    if (into.credits === undefined && into.grade === undefined && into.rawGrade === undefined && into.titleParts.length > 0) {
      // Two-line rows (2026-09-04): some registrars print the code + title on
      // one line and the numbers on the next. If the NEXT line has no code of
      // its own, few tokens, and yields a credit or grade, treat it as this
      // row's continuation.
      const next = lines[lineIndex + 1]?.replace(/\s{2,}/g, '  ').trim();
      if (next && next.length >= 1 && !leadCode(next)) {
        const nextTokens = next.split(/\s+/).filter((t) => t !== '');
        if (nextTokens.length <= 8) {
          const probe = { titleParts: [...into.titleParts], credits: undefined, grade: undefined, rawGrade: undefined } as typeof into;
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
    if (into.credits === undefined && into.grade === undefined && into.rawGrade === undefined) continue;
    const confidence = confidences?.[lineIndex];
    // OCR-only sanity check: real credit values come in half-credit steps, so
    // "3.6" is a misread ("3.0" with a 0→6 confusion) — flag, never silently fix.
    const oddCredits = confidences !== undefined && into.credits !== undefined && (into.credits * 2) % 1 !== 0;
    const yearLine = usedContinuation ? `${line} ${lines[lineIndex + 1] ?? ''}` : line;
    courses.push({
      courseId: lead.code.replace(/^([A-Z]+)[- ]?(\d)/, '$1 $2'),
      title: into.titleParts.join(' ').slice(0, 90) || undefined,
      credits: into.credits,
      grade: into.grade,
      rawGrade: into.rawGrade,
      year: YEAR_RE.exec(yearLine) ? Number(YEAR_RE.exec(yearLine)![1]) : currentYear,
      season: YEAR_RE.exec(yearLine) ? (seasonOf(yearLine) ?? currentSeason) : currentSeason,
      lowConfidence: (confidence !== undefined && confidence < OCR_CONFIDENCE_FLOOR) || oddCredits ? true : undefined,
    });
    rowLevels.push(rowLevel ?? blockLevel);
    if (usedContinuation) lineIndex += 1; // the continuation line is consumed
  }
  // Per-row level (2026-09-05): the row's or block's own marker first; else,
  // with a dated bachelor's conferral, the row's term against that date.
  const conferralTerm = bachelorsConferredOn ? termOfDate(bachelorsConferredOn) : undefined;
  courses.forEach((c, i) => {
    let level = rowLevels[i];
    if (level === undefined && conferralTerm && c.year !== undefined) {
      if (c.season !== undefined) level = termIndex({ season: c.season, year: c.year }) <= termIndex(conferralTerm) ? 'undergraduate' : 'graduate';
      else if (c.year !== conferralTerm.year) level = c.year < conferralTerm.year ? 'undergraduate' : 'graduate';
    }
    if (level !== undefined) c.level = level;
  });
  const levels = new Set(courses.map((c) => c.level).filter((l) => l !== undefined));
  const degreeConferred =
    lines.some((l) => CONFER_RE.test(l) && GRAD_DEGREE_RE.test(l) && !NOT_COMPLETE_RE.test(l)) || undefined;
  return {
    hasTextLayer: true,
    looksLikeNotreDame,
    university: guessUniversity(lines),
    degreeConferred,
    bachelorsConferredOn,
    mixedLevels: levels.size > 1 ? true : undefined,
    transferRowsSkipped: transferRowsSkipped > 0 ? transferRowsSkipped : undefined,
    courses,
  };
}

/** One unreviewed course, pre-rendered for the review request (the caller
 * supplies the term label and slot label so this stays UI- and engine-free). */
export interface ReviewRequestCourse {
  institution?: string;
  courseId: string;
  title?: string;
  credits: number;
  grade: string;
  termText: string;
  slotLabel?: string;
}

/** Shared assembly for the copy-ready review requests (decisions 2026-09-03).
 * Every request is addressed to BOTH decision-makers — DGS policy: students
 * MUST email it to the DGS and the Graduate Program Administrator. Two
 * clipboard flavors are returned and written together: `text` (tab-separated
 * rows) for plain-text contexts, and `html`, where the rows are a REAL
 * `<table>` — HTML email composers (Gmail etc.) flatten tab characters to
 * spaces, but a table survives the whole journey: app → email → the DGS
 * copies it → Google Sheets pastes it as cells. */
function buildReviewRequest(opts: {
  subject: string;
  intro: string;
  /** Extra context lines shown right under the intro (e.g. prior graduate study). */
  context: readonly string[];
  /** Sheet-paste sections (one per tab); a section with no rows is skipped. */
  sections: readonly { rowsIntro: string; rows: readonly (readonly string[])[] }[];
  detailsTitle: string;
  /** Detail lines grouped per transcript, each group under its heading. */
  detailGroups: readonly { heading: string; lines: readonly string[] }[];
}): { text: string; html: string } {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const greeting = 'Dear DGS and Graduate Program Administrator,';
  const sections = opts.sections.filter((s) => s.rows.length > 0);
  const groups = opts.detailGroups.filter((g) => g.lines.length > 0);
  // The human half (greeting, context, sign-off) sits ABOVE one line; the
  // machine-readable half (tables + details) below it, marked once
  // (DGS wording, 2026-09-03).
  const marker = '(DO NOT MODIFY ANYTHING BELOW THIS LINE)';
  const divider = '-'.repeat(64);
  const text =
    `Subject: ${opts.subject}\n\n${greeting}\n\n${opts.intro}\n\n` +
    opts.context.map((c) => `${c}\n`).join('') +
    `\nThank you!\n\n${divider}\n${marker}\n\n` +
    sections.map((s) => `${s.rowsIntro}\n\n${s.rows.map((r) => r.join('\t')).join('\n')}\n\n`).join('') +
    `${opts.detailsTitle}\n\n` +
    groups.map((g) => `${g.heading}\n${g.lines.map((d) => `- ${d}`).join('\n')}`).join('\n\n') +
    `\n`;
  const html =
    `<p>${esc(`Subject: ${opts.subject}`)}</p><p>${esc(greeting)}</p><p>${esc(opts.intro)}</p>` +
    (opts.context.length > 0 ? `<p>${opts.context.map((c) => esc(c)).join('<br>')}</p>` : '') +
    `<p>Thank you!</p><hr><p><strong>${esc(marker)}</strong></p>` +
    sections
      .map(
        (s) =>
          `<p>${esc(s.rowsIntro)}</p><table border="1" cellspacing="0" cellpadding="4">` +
          s.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('') +
          `</table>`,
      )
      .join('') +
    `<p>${esc(opts.detailsTitle)}</p>` +
    groups.map((g) => `<p><strong>${esc(g.heading)}</strong></p><ul>${g.lines.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`).join('');
  return { text, html };
}

/** One pending course in the combined review request (2026-09-03: ONE request
 * covers everything). `unlisted` marks courses that need a NEW sheet row —
 * ND courses missing from the Courses tab, external courses with no
 * ExternalCourses ruling; the rest need a decision, not a row. */
export interface PendingReviewCourse extends ReviewRequestCourse {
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
 * (DGS wording, 2026-09-03) so students leave the machine-readable parts
 * intact. */
export function buildCombinedReviewRequest(opts: {
  /** The "Prior graduate study" choice, as its dropdown label. */
  priorStudy: string;
  nd: readonly PendingReviewCourse[];
  external: readonly PendingReviewCourse[];
}): { text: string; html: string } {
  const detail = (c: PendingReviewCourse) =>
    `${c.courseId}${c.title ? ` “${c.title}”` : ''}: ` +
    `${c.credits} credit${c.credits === 1 ? '' : 's'}, grade ${c.grade}, ${c.termText} — ${c.reason}`;
  // Group the external courses per transcript (slot + university), so the
  // details read the way the student uploaded them.
  const groups: { heading: string; lines: string[] }[] = [];
  if (opts.nd.length > 0) groups.push({ heading: 'Notre Dame:', lines: opts.nd.map(detail) });
  for (const c of opts.external) {
    const heading = `${c.slotLabel ?? 'Entered by hand'} — ${(c.institution ?? 'university not given').toUpperCase()}:`;
    let g = groups.find((x) => x.heading === heading);
    if (!g) {
      g = { heading, lines: [] };
      groups.push(g);
    }
    g.lines.push(detail(c));
  }
  return buildReviewRequest({
    subject: 'Course review request (degree self-check)',
    intro:
      'Could you review these courses for the degree self-check? ' +
      'It cannot count them until they are decided in the course rules.',
    context: [
      `Prior graduate study: ${opts.priorStudy}.`,
      'My transcripts (Bachelor’s / Master’s / Ph.D., whichever apply) are attached to this email.',
    ],
    sections: [
      {
        rowsIntro: 'This is the table that can be imported to the DGS’s rules sheet — Courses tab:',
        rows: opts.nd.filter((c) => c.unlisted).map((c) => [c.courseId, c.title ?? '']),
      },
      {
        rowsIntro: 'This is the table that can be imported to the DGS’s rules sheet — ExternalCourses tab:',
        rows: opts.external.filter((c) => c.unlisted).map((c) => [(c.institution ?? '').toUpperCase(), c.courseId, c.title ?? '']),
      },
    ],
    detailsTitle: 'Course details:',
    detailGroups: groups,
  });
}
