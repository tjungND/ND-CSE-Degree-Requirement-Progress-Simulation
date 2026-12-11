// §4.4.1 core-area TITLE keywords (DGS decision 2026-09-03, moved here from
// the UI 2026-09-04 so the classifier can use them too): an undergraduate
// course earns no transfer credit, but a title matching these keywords
// suggests it may demonstrate a core-knowledge area, so it is listed, shown
// to the student, and offered to the DGS for review. Extend the per-area
// patterns below if the DGS adds keywords.
// Registrars' abbreviations count too (DGS 2026-10-15, on a Rutgers row
// "DSGN&ANAL COMP ALGOR": "I can confirm this is an algorithm course"):
// "ALGOR", "ALGO(S)"; "OPER SYS", "OP SYS"; "ARCHIT…", "COMP ARCH",
// "COMPUTER SYS ARCH". "ALGS" too (DGS 2026-11-07, on an Illinois row "Intro
// to Algs & Models of Comp": "Include 'Algs' in the keyword list"). Never a
// bare "ALG" (also linear ALGebra), "OS" or "ARCH" alone.
//
// Computer Organization suggests Computer Architecture (DGS 2026-12-05:
// "'Computer Organization' may be relevant to 'Computer Architecture' in
// terms of the core knowledge requirements … try to capture all course titles
// that look like Comp Org"). An organization word right after a computer word
// — "Computer Organization", "Computer Organisation", "Comp Org", "CMPTR
// ORGNZTN", "Computer Systems Organization", "Computer Systems and
// Organization", "Microcomputer Organization" —, "Organization of (Digital)
// Computers" and "Machine Organization". The organization word may be cut
// short anywhere after "organiz" ("ORGANIZ", "ORGANIZATIO"), but never
// runs on into another word: "Organizational", "Organism(al)" and
// "Organization of Programming Languages", "Database Organization",
// "Computers in Organizations" name no such course.
const ORG_WORD = String.raw`org(?:ani[sz](?:a(?:t(?:i(?:on?)?|n)?)?)?|nztn|nzn|n)?\.?(?![a-z])`;
const COMPUTER_ORGANIZATION = [
  String.raw`\b(?:micro)?(?:comp(?:uters?|tr|utr|t)?|cmpt?r?)\.?\s*(?:sys(?:tems?)?\.?\s*(?:(?:&|and)\s*)?)?${ORG_WORD}`,
  String.raw`\borg(?:ani[sz]ation|n)?\.?\s+of\s+(?:the\s+)?(?:digital\s+)?(?:micro)?comp(?:uters?|uting)?\b`,
  String.raw`\bmach(?:ine)?\.?\s+${ORG_WORD}`,
].join('|');
const AREA_TITLE_RE: Record<string, RegExp> = {
  // "operating" as a word of its own: "Cooperating …", "Interoperating …"
  // name no Operating Systems course (red-team RT-023, 2026-12-10).
  os: /\boperating|\bop(?:er)?\.?\s*sys/i,
  algorithms: /algor|\balgos?\b|\balgs\b/i,
  architecture: new RegExp(String.raw`architect|\barchit|\bcomp(?:uter)?\.?\s+(?:sys(?:tems?)?\.?\s+)?arch\b|${COMPUTER_ORGANIZATION}`, 'i'),
};
export const CORE_TITLE_RE = new RegExp(Object.values(AREA_TITLE_RE).map((re) => re.source).join('|'), 'i');

/** The human name of the §4.4.1 core area a course title suggests, or
 * undefined when no keyword matches. Order matters only for titles matching
 * several keywords — the first named area wins. */
export function coreTitleSuggestion(title: string | undefined): string | undefined {
  const t = title ?? '';
  if (AREA_TITLE_RE.os!.test(t)) return 'Operating Systems';
  if (AREA_TITLE_RE.algorithms!.test(t)) return 'Algorithms';
  if (AREA_TITLE_RE.architecture!.test(t)) return 'Computer Architecture';
  return undefined;
}

/** Does this title's keyword point at the given core-area CODE (the engine's
 * os / algorithms / architecture)? Used by the §4.4.1 rows to mark an area
 * "pending review" when an unreviewed course could satisfy it (2026-09-04). */
export function coreTitleMatchesArea(title: string | undefined, areaCode: string): boolean {
  // Own keys only: a Categories code such as "constructor" or "__proto__" (a fourth core area
  // the sheet may add) would otherwise find an inherited member and throw (red-team RT-219).
  // hasOwnProperty, not Object.hasOwn: Safari 14 has no Object.hasOwn.
  if (!Object.prototype.hasOwnProperty.call(AREA_TITLE_RE, areaCode)) return false;
  return AREA_TITLE_RE[areaCode]!.test(title ?? '');
}
