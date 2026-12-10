// The one spelling of a course id: upper case, one space between the subject
// and the number ("cse63801", "CSE  63801" → "CSE 63801"; DGS 2026-09-11, "let
// app ignore the case and space"). Its own module, with no imports, so the
// Parameters reader (params.ts) and the assembly (assemble.ts, which imports
// params.ts) can both use it (red-team RT-006, 2026-12-10).

// Remembered per id (efficiency, 2026-10-07): one render asks for the same
// few dozen ids several times per course (rule lookup, department, same-term
// check, the incomplete-id test) across two or three classify runs. A modest
// gain — classify of the Ph.D. example 15 → 7 µs; about 0.1–0.25 ms per render
// for a 40–86-course record. The answer depends on the id alone — if it ever
// takes a second input, the key must include it, or drop this cache. Capped so
// text typed into a box cannot grow it without limit.
const canonicalIds = new Map<string, string>();
export function canonicalCourseId(courseId: string): string {
  let id = canonicalIds.get(courseId);
  if (id === undefined) {
    if (canonicalIds.size >= 2000) canonicalIds.clear();
    const flat = courseId.toUpperCase().replace(/\s+/g, ' ').trim();
    const m = /^([A-Z]{2,6})\s*(\d[\dX]{3,5})$/i.exec(flat.replace(/\s+/g, ''));
    id = m ? `${m[1]} ${m[2]}` : flat;
    canonicalIds.set(courseId, id);
  }
  return id;
}
