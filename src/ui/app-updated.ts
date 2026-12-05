// Was this page replaced by a newer version while it was open? (DGS
// 2026-12-05: "When I reset and import an existing ND transcript, it sometimes
// shows a red error box and says it's an image … it seems that happens right
// after an update to the app.")
//
// The transcript readers load lazily, from files whose names carry a hash of
// their content: pdfjs and its worker, the Notre Dame and other-university
// readers, the OCR engine. A deploy replaces the site's files, so a page
// opened before it — still running — asks for files that are no longer there,
// and the import failed with the catch-all that blames the PDF ("a scanned
// image, or not a PDF?"). Reloading runs the new version, and loses nothing:
// the record is saved in this browser on every change, and no preview can be
// open while an import runs.
//
// `appWasReplaced` is asked only after a reader failed. It loads the page's
// own address once, uncached, and compares the module scripts that page
// starts now with the ones this page started: different scripts are a newer
// version. The request is a same-origin load of the app's own page and sends
// nothing (CLAUDE.md: same-origin loads of the app's own files are fine).

/** The module scripts an HTML page starts, as absolute URLs, in page order. */
export function moduleScriptsOf(html: string, base: string): string[] {
  const scripts: string[] = [];
  for (const tag of html.match(/<script\b[^>]*>/gi) ?? []) {
    if (!/\btype\s*=\s*["']?module["'\s>]/i.test(tag)) continue;
    const src = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    const value = src?.[1] ?? src?.[2] ?? src?.[3];
    if (!value) continue;
    try {
      scripts.push(new URL(value, base).href);
    } catch {
      // Not an address: not a script this check can compare.
    }
  }
  return scripts;
}

/** Does the page as served now start other scripts than the ones running?
 * No answer either way (no module script found in one of them) is "no". */
export function replacedBy(running: readonly string[], servedHtml: string, servedAt: string): boolean {
  const served = moduleScriptsOf(servedHtml, servedAt);
  if (running.length === 0 || served.length === 0) return false;
  return served.join(' ') !== running.join(' ');
}

/** True when a newer version of the app replaced this page since it loaded.
 * False whenever that cannot be known — offline, a refused request, an old
 * browser: the caller's own message stands then. */
export async function appWasReplaced(): Promise<boolean> {
  try {
    const running = [...document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]')].map((s) => s.src);
    const here = new URL(location.href);
    here.search = '';
    here.hash = '';
    const response = await fetch(here.href, { cache: 'no-store' });
    if (!response.ok) return false;
    return replacedBy(running, await response.text(), response.url || here.href);
  } catch {
    return false;
  }
}

/** What a transcript row says then (W-CL688), with a "Reload the page" button. */
export const APP_UPDATED_MESSAGE =
  'This page was updated since you opened it, so its transcript reader could not load. Reload the page — your record stays in this browser — and import the transcript again.';
