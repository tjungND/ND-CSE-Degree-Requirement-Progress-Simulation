// Can this browser run the PDF reader at all? (cross-browser review,
// 2026-10-10) pdf.js's legacy build — the one the app ships — needs Safari
// 16.4, Chrome 94 or Firefox 93: its worker holds a class static block, and the
// build copies the worker as it is, so nothing lowers it. Below that, every
// import failed with a message blaming the file, and a student would go and
// fetch another PDF for nothing. Asked only after a read has failed, so a
// browser that can read PDFs never sees the answer.

/** True when this browser cannot compile a class static block. The probe is
 * compiled, never run. Only a SyntaxError counts: a page served under a
 * Content-Security-Policy without 'unsafe-eval' refuses `new Function` with
 * an EvalError in every browser, which says nothing about its age. */
export function browserTooOldForPdfs(): boolean {
  try {
    new Function('class A { static {} }');
    return false;
  } catch (e) {
    return e instanceof SyntaxError;
  }
}

/** What a transcript row says when the PDF was read but the page that shows
 * it failed (red-team RT-133, 2026-12-10; W-CL749): no fault of the PDF, so
 * not "could not be read" — offered with "Reload the page". */
export const READ_BUT_NOT_SHOWN =
  'The transcript was read, but something went wrong showing it. Reload the page and import it again — if it happens again, add your courses manually and tell the DGS.';

/** A PDF that needs a password to open (red-team RT-118, 2026-12-11): pdf.js
 * refuses it with a PasswordException, whose name survives minification. */
export function isPasswordProtected(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'PasswordException';
}

/** What both transcript rows say then (W-CL892): the cause and the way on —
 * it said "a scanned image, or not a PDF?", two wrong causes. */
export const PASSWORD_PROTECTED_PDF =
  'This PDF needs a password to open, so it cannot be read here. Open it with its password, save a copy without one (Print → Save as PDF), and import that copy.';

/** What the transcript rows say then (W-CL425). */
export const BROWSER_TOO_OLD_FOR_PDFS =
  'This browser is too old to read a PDF here. Update it (Safari 16.4, Chrome 94 or Firefox 93, or newer) and import again, or add your courses manually.';
