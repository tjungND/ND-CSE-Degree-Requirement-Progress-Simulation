// The order search for courses that draw on two caps (bestMultiOrder) must give
// the allocation the full permutation search gives: the most credits the caps
// admit, then the most that count anywhere, and on a tie the first such order
// (DECISIONS 2026-10-29). Red-team RT-160 (2026-12-10) added a bound over the
// semesters' maximums together; this compares the search with every
// permutation on generated cases of two to four semesters over the maximum,
// courses of 1 to 6 credits outside CSE, the nine, and transfers beside them.
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { bestMultiOrder, type CapId, type CapPlan, type ClassifiedCourse } from '../src/engine/allocate.ts';

interface Fake {
  caps: CapId[];
  entry: { credits: number; courseId: string };
  spillable: boolean;
}
/** allocate's plan() for these shapes: what a course takes from the rooms as they stand. */
const plan = (cc: ClassifiedCourse, roomOf: (id: CapId) => number): CapPlan => {
  const c = cc as unknown as Fake;
  const credits = c.entry.credits;
  const others = c.caps.filter((id) => id !== 'noncse');
  const roomAfter = (taken: number) => (others.length === 0 ? Infinity : Math.min(...others.map((id) => Math.max(0, roomOf(id) - taken))));
  const room = Math.min(...c.caps.map((id) => Math.max(0, roomOf(id))));
  const counted = Math.min(credits, room);
  let excluded = credits - counted;
  let boundCaps = excluded > 0 ? c.caps.filter((id) => roomOf(id) - counted <= 0) : [];
  let spill = 0;
  if (c.spillable && excluded > 0 && boundCaps.length > 0 && boundCaps.every((id) => id === 'noncse')) {
    spill = Math.min(excluded, roomAfter(counted));
    excluded -= spill;
    if (excluded > 0) boundCaps = [...boundCaps, ...others.filter((id) => roomOf(id) - counted - spill <= 0)];
  }
  return { counted, spill, excluded, boundCaps };
};
/** What each course takes, taken in this order. */
const apply = (order: Fake[], start: Map<CapId, number>) => {
  const rooms = new Map(start);
  const takes = new Map<Fake, [number, number]>();
  let counted = 0;
  let total = 0;
  for (const c of order) {
    const t = plan(c as never, (id) => rooms.get(id) ?? 0);
    for (const id of c.caps) rooms.set(id, (rooms.get(id) ?? 0) - (id === 'noncse' ? t.counted : t.counted + t.spill));
    takes.set(c, [t.counted, t.spill]);
    counted += t.counted;
    total += t.counted + t.spill;
  }
  return { counted, total, takes };
};
function* permutations(n: number): Generator<number[]> {
  const a = Array.from({ length: n }, (_, i) => i);
  for (;;) {
    yield [...a];
    let i = n - 2;
    while (i >= 0 && a[i]! >= a[i + 1]!) i--;
    if (i < 0) return;
    let j = n - 1;
    while (a[j]! <= a[i]!) j--;
    [a[i], a[j]] = [a[j]!, a[i]!];
    a.splice(i + 1, n - i - 1, ...a.slice(i + 1).reverse());
  }
}
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

it('the search gives the permutation search’s allocation on 2,000 generated cases', () => {
  for (let seed = 1; seed <= 2000; seed++) {
    const next = rng(seed);
    const pick = (n: number) => Math.floor(next() * n);
    const terms = 2 + pick(3);
    const n = 3 + pick(5);
    const courses: Fake[] = Array.from({ length: n }, (_, i) => {
      const kind = pick(4);
      // A Notre Dame course outside CSE in an over-maximum semester; one in no
      // such semester (the nine only); a transfer outside CSE (no spill).
      const caps: CapId[] = kind <= 1 ? ['noncse', `term:${pick(terms)}`] : kind === 2 ? ['noncse'] : ['noncse', 'transfer'];
      return { caps, entry: { credits: 1 + pick(6), courseId: `X ${i}` }, spillable: kind !== 3 };
    });
    const start = new Map<CapId, number>([['noncse', pick(10)], ['transfer', pick(7)], ...Array.from({ length: terms }, (_, k): [CapId, number] => [`term:${k}`, pick(8)])]);
    let best: ReturnType<typeof apply> | undefined;
    for (const p of permutations(n)) {
      const r = apply(p.map((i) => courses[i]!), start);
      if (!best || r.counted > best.counted || (r.counted === best.counted && r.total > best.total)) best = r;
    }
    const got = apply(bestMultiOrder(courses as never, new Map(start), plan) as never, start);
    const where = `seed ${seed}: ${JSON.stringify(courses.map((c) => [c.caps, c.entry.credits, c.spillable]))} rooms ${JSON.stringify([...start])}`;
    assert.deepEqual([got.counted, got.total], [best!.counted, best!.total], where);
    assert.deepEqual(courses.map((c) => got.takes.get(c)), courses.map((c) => best!.takes.get(c)), where);
  }
});
