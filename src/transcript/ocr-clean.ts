// A scanned page's image cleaned for the text reader, before OCR (2026-12-09,
// the DGS's transcript folder, second look: a scan whose courses sit in a
// ruled grid read no course at all — the engine took the cell borders for
// letters, "[Advanced … | re_[ 55 | 86 |" — and a security-printed memo and a
// colour-stamped page read little better). Pure functions over RGBA pixels,
// shared by the app (src/transcript/ocr.ts, a canvas's ImageData) and the OCR
// bench (scripts/dev/ocr-bench, @napi-rs/canvas): no DOM, no engine.
//
// Three steps, each changing only what cannot be text:
//  0. LIGHT GREY becomes paper — a watermark's seal and lettering laid under
//     the text (a scan whose seal hid eight of its eleven rows read nine) — on
//     a page with truly dark ink (INK_SHARE_MIN of it under INK_DARKER_THAN),
//     so a faint photocopy, all its text light grey, keeps every stroke.
//  1. COLOUR that is not ink — a security pattern's coloured lines, a red or
//     blue stamp, a tinted band — becomes paper. Ink is dark or nearly grey; a
//     pixel strongly coloured AND not dark (chroma above COLOUR_CHROMA_MIN,
//     luminance above COLOUR_KEEP_DARKER_THAN) is paper. Dark coloured print
//     (navy text) stays.
//  2. RULING LINES become paper: a run of dark pixels along a row at least
//     RULE_MIN_FRACTION of the page wide, or down a column that long of its
//     height — far longer than any stroke of a letter or digit at the scale
//     OCR reads at. A row or column of the run's thin neighbours (anti-
//     aliasing) goes with it.

/** The dark-ink reading's cut (`cleanScanImage(…, { darkInkOnly: true })`):
 * every pixel this light or lighter is paper — a security print's pattern,
 * however dark its colours, is lighter than its black text (2026-12-09: a
 * memo printed over a guilloche read at a mean word confidence of 6 as it
 * came, 60 cut here). */
export const DARK_INK_BELOW = 130;
/** A grey lighter than this (0–255 luminance) is paper… */
export const LIGHT_PAPER_ABOVE = 200;
/** …on a page with ink this dark (luminance)… */
export const INK_DARKER_THAN = 80;
/** …on at least this share of its pixels. */
export const INK_SHARE_MIN = 0.002;
/** A pixel this strongly coloured (max − min of its channels)… */
export const COLOUR_CHROMA_MIN = 80;
/** …and lighter than this (0–255 luminance) is not ink. */
export const COLOUR_KEEP_DARKER_THAN = 70;
/** A pixel darker than this (luminance) is dark enough to be part of a line. */
export const RULE_DARKER_THAN = 160;
/** A ruling line spans at least this share of the page's width (a row's run)
 * or height (a column's run). */
export const RULE_MIN_FRACTION = 0.08;
/** …and is at most this many pixels thick: a thicker run of dark pixels is a
 * filled box or a photo, which step 2 leaves alone. */
export const RULE_MAX_THICKNESS = 6;

export interface ScanCleanReport {
  /** Pixels turned to paper for being light grey (0 on a faint page). */
  light: number;
  /** Pixels turned to paper for their colour. */
  coloured: number;
  /** Ruling lines removed, along rows and down columns. */
  horizontalRules: number;
  verticalRules: number;
}

const luminance = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/** Clean `data` (RGBA, `width` × `height`) in place and say what changed.
 * `darkInkOnly`: the third reading's copy — everything not darker than
 * DARK_INK_BELOW becomes paper first, then the same steps. */
export function cleanScanImage(data: Uint8ClampedArray, width: number, height: number, options: { darkInkOnly?: true } = {}): ScanCleanReport {
  if (options.darkInkOnly) {
    for (let i = 0; i < data.length; i += 4) {
      if (luminance(data[i]!, data[i + 1]!, data[i + 2]!) >= DARK_INK_BELOW) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      }
    }
  }
  const report: ScanCleanReport = { light: 0, coloured: 0, horizontalRules: 0, verticalRules: 0 };
  const paper = (i: number): void => {
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
  };
  // 0. Light grey, on a page with dark ink: at least INK_SHARE_MIN of its
  // pixels darker than INK_DARKER_THAN (small print on a large page is well
  // under 1 % of it).
  let inked = 0;
  for (let i = 0; i < data.length; i += 4) if (luminance(data[i]!, data[i + 1]!, data[i + 2]!) < INK_DARKER_THAN) inked += 1;
  const whitenLight = inked >= INK_SHARE_MIN * width * height;
  // 1. Colour that is not ink.
  const dark = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < width * height; p++, i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const lum = luminance(r, g, b);
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (whitenLight && lum > LIGHT_PAPER_ABOVE && chroma < COLOUR_CHROMA_MIN) {
      if (lum < 250) {
        paper(i);
        report.light += 1;
      }
      continue;
    }
    if (chroma >= COLOUR_CHROMA_MIN && lum > COLOUR_KEEP_DARKER_THAN) {
      paper(i);
      report.coloured += 1;
      continue;
    }
    if (lum < RULE_DARKER_THAN) dark[p] = 1;
  }
  // 2. Ruling lines: long thin runs of dark pixels.
  const minRun = (extent: number): number => Math.max(40, Math.round(extent * RULE_MIN_FRACTION));
  const erase = new Uint8Array(width * height);
  // Along rows.
  const minH = minRun(width);
  for (let y = 0; y < height; y++) {
    let x = 0;
    while (x < width) {
      if (!dark[y * width + x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < width && dark[y * width + x]) x += 1;
      if (x - start < minH) continue;
      // Thin: the run's own row and its dark neighbours above and below make
      // at most RULE_MAX_THICKNESS rows at its middle.
      const mid = Math.floor((start + x) / 2);
      let top = y;
      while (top > 0 && dark[(top - 1) * width + mid]) top -= 1;
      let bottom = y;
      while (bottom < height - 1 && dark[(bottom + 1) * width + mid]) bottom += 1;
      if (bottom - top + 1 > RULE_MAX_THICKNESS) continue;
      for (let k = start; k < x; k++) erase[y * width + k] = 1;
      if (y === top) report.horizontalRules += 1;
    }
  }
  // Down columns.
  const minV = minRun(height);
  for (let x = 0; x < width; x++) {
    let y = 0;
    while (y < height) {
      if (!dark[y * width + x]) {
        y += 1;
        continue;
      }
      const start = y;
      while (y < height && dark[y * width + x]) y += 1;
      if (y - start < minV) continue;
      const mid = Math.floor((start + y) / 2);
      let left = x;
      while (left > 0 && dark[mid * width + left - 1]) left -= 1;
      let right = x;
      while (right < width - 1 && dark[mid * width + right + 1]) right += 1;
      if (right - left + 1 > RULE_MAX_THICKNESS) continue;
      for (let k = start; k < y; k++) erase[k * width + x] = 1;
      if (x === left) report.verticalRules += 1;
    }
  }
  for (let p = 0; p < width * height; p++) if (erase[p]) paper(p * 4);
  return report;
}

/** A cleaned page's lines lose the marks the removed rules left in them
 * (2026-12-09): on a page whose ruling lines `cleanScanImage` took out (at
 * least RULED_PAGE_MIN_RULES of them), a "|", "[", "]", "¦" or "=" standing
 * alone is a piece of a rule, a "|" between two words is the rule between
 * their cells ("Credit|Score"), and a mark at the edge of a cell ("[89]",
 * "|Course") is too. Applied to such a page only: elsewhere a lone stroke
 * where a value sits is that cell, unread (the reader's own rule). */
export const RULED_PAGE_MIN_RULES = 4;
export function withoutRuleMarks(line: string): string {
  const cells = line.split(/(\s+)/).map((token) => {
    if (/^\s*$/.test(token)) return token;
    if (/^[|[\]¦!=]+$/.test(token)) return '';
    let split = '';
    for (let i = 0; i < token.length; i++) {
      const ch = token[i]!;
      const between = i > 0 && i < token.length - 1 && /[\p{L}\d]/u.test(token[i - 1]!) && /[\p{L}\d]/u.test(token[i + 1]!);
      split += (ch === '|' || ch === '¦') && between ? '   ' : ch;
    }
    return split
      .split(/(\s+)/)
      .map((part) => part.replace(/^[|¦[\]]+/, '').replace(/[|¦\]!]+$/, ''))
      .join('');
  });
  return cells.join('').replace(/\s{3,}/g, '   ').trim();
}
