// The two masks `npm run diagnose` prints a transcript's text through
// (scripts/diagnose-transcript.mjs), apart so a test can hold them to their
// promise: nothing printed carries a name, id, course, title, grade or date.

/** Every letter of every script (a name in Chinese characters too — review of
 * the fix, 2026-10-15) and every digit masked; an invisible control or format
 * character shown as ¤, so a glyph one read keeps and the other drops is seen;
 * and anything else outside plain ASCII — an accent printed apart, a
 * private-use or enclosed letter (Ⓙ) — shown as ? (re-review of the fix). */
export const mask = (s: string): string =>
  s
    .replace(/\p{L}/gu, (ch) => (/\p{Lu}/u.test(ch) ? 'A' : 'a'))
    .replace(/\p{N}/gu, '9')
    .replace(/[\p{Cc}\p{Cf}]/gu, '¤')
    .replace(/[^\x20-\x7E¤]/gu, '?');

/** The words that mark a phrase as naming an institution. */
export const INSTITUTION_RE = /universit|college|institute|school|polytechnic/gi;

/** A dropped watermark phrase, or the university the reader guessed: masked
 * whole, with the institution words it holds named after it — never a part of
 * it as printed. Until 2026-12-11 the part naming an institution was printed
 * verbatim, and a watermark that ran a student's name into the school's with
 * no comma between them (“JANE Q SAMPLE INVENTED STATE UNIVERSITY”) printed
 * the name too (red-team RT-322). */
export const showPhrase = (s: string): string => {
  const words = [...new Set((s.match(INSTITUTION_RE) ?? []).map((w) => (w.toLowerCase() === 'universit' ? 'university' : w.toLowerCase())))];
  return words.length ? `${mask(s)} [names an institution: ${words.join(', ')}]` : mask(s);
};
