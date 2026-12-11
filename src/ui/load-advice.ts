// What the loading card says when the live course rules could not be loaded — decided apart from
// the DOM so it can be tested (red-team RT-077, RT-080, 2026-12-11).
import type { ClockSource } from '../data/clock.ts';
import type { LoadFailureKind } from '../data/load.ts';

export interface FailureFacts {
  kind: LoadFailureKind;
  retryable: boolean;
  /** Where the page's clock came from: 'server' means this site's own server answered. */
  clockSource: ClockSource;
  /** How many tabs Google sent before the load failed. */
  tabsArrived: number;
}

export interface FailureAdvice {
  /** Google refused or vanished while this site's own server answered: a network that blocks
   * Google, not a broken connection (review R-29) — the saved copy is offered first. Only when
   * NOTHING came from Google: with a tab arrived, Google has done neither, and a reload usually
   * cures it (RT-077). */
  blocked: boolean;
  /** "Reload the page" first, the saved copy second (DGS 2026-09-01) — unless reloading cannot help. */
  reloadFirst: boolean;
  /** The "Connecting to the spreadsheet" step ends with "!" — no byte ever came from Google. A
   * timeout with nothing received is no connection, as a refusal is ("only a tab that arrives
   * proves the connection"; RT-080). */
  connectFailed: boolean;
}

export function failureAdvice(f: FailureFacts): FailureAdvice {
  const nothingFromGoogle = f.tabsArrived === 0 && (f.kind === 'unreachable' || f.kind === 'timeout');
  const blocked = nothingFromGoogle && f.clockSource === 'server';
  return { blocked, reloadFirst: f.retryable && !blocked, connectFailed: nothingFromGoogle };
}
