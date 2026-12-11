// ---------- where an undone removal goes back (red-team RT-300, 2026-12-10) ----------
//
// The coursework table offers an Undo for each removed row, and up to three
// are live at once (toasts.ts). Each Undo put its row back at the index it had
// when it was removed — into whatever the list had become — so undoing two
// removals oldest-first put the second row one place off, and the table's
// semesters read out of order.
//
// The page keeps one order instead: the record's rows as they were, with each
// removed row still in it, in its place, while its Undo may be pressed. An
// Undo puts the row back among the rows that are still on the record, in that
// order. Rows are the same objects across rebuilds (a change edits them in
// place), so identity is enough. A single neighbour would not be: putting the
// row before the one that followed it fails for A B C D, remove C then B, Undo
// C then B (A C B D).

/** The order `order` with `current` in place of its rows: `current`'s rows
 * keep their own order exactly, and each row in `held` that `current` lacks
 * (a removed row whose Undo is live) stays where it was — before the first
 * row of `current` that came after it in `order`. A row new to `current`
 * counts as standing just before the next row `order` knows (at the end, for
 * a course just added), so a held row from before it goes back before it, as
 * it did before (where it stood when it was removed). */
export function mergeOrder<T>(order: readonly T[], current: readonly T[], held: ReadonlySet<T>): T[] {
  const at = new Map<T, number>();
  order.forEach((row, i) => at.set(row, i));
  const onRecord = new Set(current);
  const waiting = order.filter((row) => held.has(row) && !onRecord.has(row));
  // For each row of `current`, the place in `order` of the next row it knows.
  const nextKnown: number[] = new Array<number>(current.length);
  let next = Infinity;
  for (let j = current.length - 1; j >= 0; j--) {
    next = at.get(current[j] as T) ?? next;
    nextKnown[j] = next;
  }
  const out: T[] = [];
  let k = 0;
  current.forEach((row, j) => {
    while (k < waiting.length && (at.get(waiting[k] as T) ?? Infinity) < (nextKnown[j] as number)) out.push(waiting[k++] as T);
    out.push(row);
  });
  while (k < waiting.length) out.push(waiting[k++] as T);
  return out;
}

/** Where `row` goes back in `current`: after the rows of `current` that come
 * before it in `order` (a `mergeOrder` result that holds it); at the end when
 * `order` does not hold it. */
export function undoPosition<T>(order: readonly T[], current: readonly T[], row: T): number {
  const onRecord = new Set(current);
  let n = 0;
  for (const x of order) {
    if (x === row) return n;
    if (onRecord.has(x)) n++;
  }
  return current.length;
}
