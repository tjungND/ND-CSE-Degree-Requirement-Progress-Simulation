// Text cut to a length, and text made safe to put in a link, without breaking
// a character (red-team RT-288, 2026-12-11). String.prototype.slice counts
// UTF-16 code units, so a cut can fall inside a character outside the Basic
// Multilingual Plane — a math letter such as 𝔼, an emoji, a CJK Extension-B
// ideograph — and leave half of it: a lone surrogate, which
// encodeURIComponent refuses with a URIError (the review request's email
// link threw, and its dialog never opened). Pure; shared by the transcript
// readers, the saved-file reader and the email links.

/** `s` cut to at most `n` UTF-16 code units, never inside a surrogate pair:
 * the cap stays in code units (a title is at most `n` of them), one fewer
 * when the cut would split a character. */
export function sliceWhole(s: string, n: number): string {
  const t = s.slice(0, n);
  return /[\uD800-\uDBFF]$/.test(t) ? t.slice(0, -1) : t;
}

/** `s` with every UNPAIRED surrogate replaced by U+FFFD and every valid pair
 * (an emoji) kept — String.prototype.toWellFormed, for browsers without it
 * (Firefox ESR 115, Safari before 16.4; copy-dialog.ts still serves them). */
export function replaceLoneSurrogates(s: string): string {
  if (!/[\uD800-\uDFFF]/.test(s)) return s;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        out += s.slice(i, i + 2);
        i += 1;
        continue;
      }
    }
    out += c >= 0xd800 && c <= 0xdfff ? '�' : s[i]!;
  }
  return out;
}

/** `s` made well-formed: the browser's own toWellFormed where it has one. */
export function wellFormed(s: string): string {
  const own = (s as unknown as { toWellFormed?: () => string }).toWellFormed;
  return typeof own === 'function' ? own.call(s) : replaceLoneSurrogates(s);
}

/** Every string value inside a parsed JSON value made well-formed, in place
 * (the saved-file reader, before it keeps anything: a hand-edited or older
 * file may hold half a character). Object keys are left as they are. */
export function wellFormedStrings(v: unknown, depth = 0): void {
  if (depth > 64 || v === null || typeof v !== 'object') return;
  const o = v as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    const x = o[k];
    if (typeof x === 'string') {
      const w = wellFormed(x);
      if (w !== x) o[k] = w;
    } else wellFormedStrings(x, depth + 1);
  }
}
