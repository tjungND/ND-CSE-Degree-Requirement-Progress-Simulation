// §4.4.2 distinct-group matching: "three category specialization courses from
// three distinct groups". A course the sheet lists under several groups (e.g.
// Research Methods, listed under all five) can stand in for whichever the
// student still needs —
// Kuhn's augmenting-path bipartite matching (≤5 groups, tiny) finds the best
// assignment deterministically, honoring the student's own pick when possible.
export interface GroupCandidate {
  courseId: string;
  title: string;
  /** Groups this course may fill — one, several, or all five. */
  groups: string[];
  /** The student's pinned choice where the course leaves one open (decision Q2). */
  pinned?: string;
  sortKey: string; // deterministic iteration order
}

export interface MatchResult {
  /** Number of distinct groups covered (= matched courses, one per group). */
  distinctCount: number;
  /** courseId → group code, for the courses in the matching. */
  assignment: Map<string, string>;
  missingGroups: string[];
  /** True when the student's pins were set aside because a different
   * assignment covers more groups (2026-09-12: a pick is a preference). The
   * card names each pick set aside itself (red-team RT-022: the matcher knows
   * only ids and codes, and its one generic sentence said "the page set it for
   * you" in the one case where the page sets nothing). */
  pinsIgnored: boolean;
  /** The coverage-maximising assignment, pins ignored: courseId → group. What
   * the page pre-fills for a flexible course (2026-09-12). */
  bestAssignment: Map<string, string>;
}

export function matchDistinctGroups(candidates: GroupCandidate[], allGroups: string[]): MatchResult {
  const run = (honorPins: boolean) => {
    const cands = [...candidates].sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    const groupOf = new Map<string, GroupCandidate>(); // group → matched course
    // A pin is honoured only when it is one of the course's own groups, so
    // both runs choose from the same list (red-team RT-152).
    const options = (c: GroupCandidate) => {
      const listed = c.groups.filter((g) => allGroups.includes(g));
      return honorPins && c.pinned && listed.includes(c.pinned) ? [c.pinned] : listed;
    };

    const tryAssign = (c: GroupCandidate, visited: Set<string>): boolean => {
      for (const g of options(c)) {
        if (visited.has(g)) continue;
        visited.add(g);
        const holder = groupOf.get(g);
        if (!holder || tryAssign(holder, visited)) {
          groupOf.set(g, c);
          return true;
        }
      }
      return false;
    };

    for (const c of cands) tryAssign(c, new Set());
    return groupOf;
  };

  const pinned = run(true);
  const free = run(false);
  // A pin is honoured while it costs nothing; when a different assignment
  // covers more groups, the matcher takes that one (DGS 2026-09-12 — the
  // red-team's F2: a legitimate pick turned a met row into "Not yet"). The
  // page pre-fills the pins from `bestAssignment` and says so.
  const pinsIgnored = free.size > pinned.size;
  const chosen = pinsIgnored ? free : pinned;

  const assignment = new Map<string, string>();
  for (const [group, cand] of chosen) assignment.set(cand.courseId, group);
  const bestAssignment = new Map<string, string>();
  for (const [group, cand] of free) bestAssignment.set(cand.courseId, group);
  const covered = new Set(chosen.keys());
  return {
    distinctCount: chosen.size,
    assignment,
    missingGroups: allGroups.filter((g) => !covered.has(g)),
    pinsIgnored,
    bestAssignment,
  };
}
