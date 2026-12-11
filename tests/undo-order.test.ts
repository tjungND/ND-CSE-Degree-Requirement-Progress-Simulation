// Where an undone course removal goes back (red-team RT-300, 2026-12-10):
// after every Undo the list is the one before the removals, row for row,
// whatever order the Undos are pressed in.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mergeOrder, undoPosition } from '../src/ui/undo-order.ts';

/** The page's own steps: a removal folds the list into the order and holds
 * the row; an Undo folds again, puts the row back and lets it go. */
function session(rows: string[]) {
  const list = [...rows];
  let order: string[] = [];
  const held = new Set<string>();
  return {
    list,
    remove(row: string): void {
      order = mergeOrder(order, list, held);
      held.add(row);
      list.splice(list.indexOf(row), 1);
    },
    undo(row: string): void {
      order = mergeOrder(order, list, held);
      held.delete(row);
      list.splice(undoPosition(order, list, row), 0, row);
    },
    add(row: string): void {
      list.push(row);
    },
  };
}

describe('undoing course removals in any order', () => {
  const six = ['60641', '60111', '60321', '60535', '60770', '98900'];
  it('two removals undone oldest first come back in place (the finding’s case A)', () => {
    const s = session(six);
    s.remove('60641');
    s.remove('60770');
    s.undo('60641');
    s.undo('60770');
    assert.deepEqual(s.list, six);
  });
  it('…and when the later removal stood earlier (case B)', () => {
    const s = session(six);
    s.remove('60770');
    s.remove('60111');
    s.undo('60770');
    s.undo('60111');
    assert.deepEqual(s.list, six);
  });
  it('two neighbours, removed and undone in every order', () => {
    for (const [first, second] of [['60535', '60321'], ['60321', '60535']]) {
      for (const undoFirst of [first, second]) {
        const s = session(six);
        s.remove(first!);
        s.remove(second!);
        s.undo(undoFirst!);
        s.undo(undoFirst === first ? second! : first!);
        assert.deepEqual(s.list, six, `remove ${first} then ${second}, undo ${undoFirst} first`);
      }
    }
  });
  it('A B C D: remove C then B, undo C then B — not A C B D', () => {
    const s = session(['A', 'B', 'C', 'D']);
    s.remove('C');
    s.remove('B');
    s.undo('C');
    s.undo('B');
    assert.deepEqual(s.list, ['A', 'B', 'C', 'D']);
  });
  it('three removals undone in any order', () => {
    const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    for (const removeOrder of orders) {
      for (const undoOrder of orders) {
        const s = session(six);
        const gone = ['60111', '60535', '98900'];
        for (const i of removeOrder) s.remove(gone[i]!);
        for (const i of undoOrder) s.undo(gone[i]!);
        assert.deepEqual(s.list, six, `remove ${removeOrder}, undo ${undoOrder}`);
      }
    }
  });
  it('a course added meanwhile stays after the row that comes back where it was', () => {
    const s = session(['A', 'B', 'C']);
    s.remove('C');
    s.add('N');
    s.undo('C');
    assert.deepEqual(s.list, ['A', 'B', 'C', 'N']);
  });
  it('a row the order does not hold goes back at the end', () => {
    assert.equal(undoPosition(['A', 'B'], ['A', 'B'], 'X'), 2);
  });
});
