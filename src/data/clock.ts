// What day it is AT NOTRE DAME (DGS request 2026-09-07).
//
// The page used to take the date straight from the device: `new Date()` in
// whatever zone the machine is set to. That is wrong twice over.
//   1. TIME ZONE. A student in Seoul at 09:00 on 2 January is still in the
//      previous semester at Notre Dame. `Intl` fixes this with no network at
//      all: the browser ships the IANA database, so we can ask for the wall
//      clock in South Bend directly.
//   2. A WRONG DEVICE CLOCK. Nothing on the device can detect one. A clock off
//      by months would shift every deadline in the report.
//
// For (2) the page asks a server — but its OWN server, not a third party. The
// HTTP `Date` header of any same-origin response is a server clock, and
// CLAUDE.md allows same-origin loads of the app's own assets while forbidding
// runtime calls to anyone else. So the page keeps its printed promise that the
// services it contacts never see what the student enters (W-P1, 2026-09-18):
// this request goes to the host the page was served from, carries no student
// data, and the only thing read from the answer is what time it is. Like
// data/snapshot-meta.json it goes to the page's own host; the sheet's five
// tabs are a load's only requests to anyone else (Google). The page's privacy
// wording names the services, not a number of requests (red-team RT-215,
// 2026-12-11). When it fails — offline, a
// file:// copy, a host that strips the header — the device clock is used and
// the loading card says so, because a stated guess beats a silent one.
//
// Everything here is pure except `serverInstant`, whose fetch is injectable so
// the tests never touch the network.

/** St. Joseph County, Indiana — Eastern time, with US daylight saving. */
export const ND_TIME_ZONE = 'America/Indiana/Indianapolis';

export type ClockSource = 'server' | 'device';

export interface NotreDameNow {
  /** YYYY-MM-DD as the calendar reads at Notre Dame. */
  iso: string;
  /** Where the instant came from — the loading card tells the student. */
  source: ClockSource;
  /** "Monday, September 7, 2026 at 7:48 PM", for the loading card. */
  label: string;
  /** False when the runtime does not know the zone and the device's own
   * calendar had to be used (very old browsers). */
  zoneOk: boolean;
  /** The instant the date was read from (ms since the epoch), and the
   * device's clock at that moment — so the page can tell, later, whether
   * Notre Dame's calendar has moved on (dayHasChanged; red-team RT-013). */
  instantMs: number;
  atDeviceMs: number;
}

/** The calendar date at Notre Dame for a given instant, as YYYY-MM-DD.
 * `en-CA` formats as YYYY-MM-DD, which is exactly the shape the engine wants. */
export function notreDameDate(instant: Date, timeZone: string = ND_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
}

/** The same instant spelled out for a human, in Notre Dame's zone. */
export function notreDameLabel(instant: Date, timeZone: string = ND_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'full', timeStyle: 'short' }).format(instant);
}

/** True when this runtime actually knows the zone. An engine that does not
 * support it silently falls back to UTC, which would be a wrong answer given
 * confidently, so it is worth detecting. */
export function zoneSupported(timeZone: string = ND_TIME_ZONE): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

/** The server's clock, from the `Date` header of a same-origin response.
 * Only the Date header: GitHub Pages' CDN stamps Date when it hands the answer
 * out, cached or not, and serves the HEAD from cache whatever `no-store` says,
 * with `Age` = seconds since the edge fetched the file — adding Age, as an
 * RFC cache that keeps the origin's Date would need, ran the clock up to ten
 * minutes fast (measured 2026-12-10: 7 min 42 s; red-team RT-223). Behind a
 * cache that does keep the origin's Date, the clock would lag by at most that
 * cache's lifetime instead.
 * Resolves undefined on any failure — the caller falls back to the device. */
export async function serverInstant(
  url: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 2000,
): Promise<Date | undefined> {
  const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const res = await fetchImpl(url, { method: 'HEAD', cache: 'no-store', signal: controller?.signal });
    const header = res.headers.get('date');
    if (header === null) return undefined;
    const sent = Date.parse(header);
    if (!Number.isFinite(sent)) return undefined;
    return new Date(sent);
  } catch {
    return undefined;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** The date to run the whole self-check against: the server's instant when it
 * can be had, the device's otherwise, both read in Notre Dame's zone. */
export async function notreDameNow(opts: {
  url: string;
  fetchImpl?: typeof fetch;
  deviceNow?: Date;
  timeoutMs?: number;
  /** The device clock, read when the server answers (tests inject one). */
  nowMs?: () => number;
}): Promise<NotreDameNow> {
  const device = opts.deviceNow ?? new Date();
  const fromServer = await serverInstant(opts.url, opts.fetchImpl ?? fetch, opts.timeoutMs);
  return fromServer ? describe(fromServer, 'server', (opts.nowMs ?? Date.now)()) : describe(device, 'device', device.getTime());
}

/** Has Notre Dame's calendar moved past the date the page settled on? A tab
 * left open over midnight kept yesterday's date, semester and deadlines
 * (red-team RT-013, 2026-12-10). The present is the settled instant plus the
 * time elapsed on the device since — never the device clock alone, which may
 * be wrong (that is why the date came from the server). A device clock moved
 * backward is not a new day. */
export function dayHasChanged(held: Pick<NotreDameNow, 'iso' | 'instantMs' | 'atDeviceMs' | 'zoneOk'>, deviceNowMs: number): boolean {
  const now = new Date(held.instantMs + (deviceNowMs - held.atDeviceMs));
  const iso = held.zoneOk ? notreDameDate(now) : localDate(now);
  return iso > held.iso; // ISO dates compare as text
}

/** The device-clock answer, available before any request — the loading card
 * shows something immediately and the failure paths always have a value. */
export function deviceNow(instant: Date = new Date()): NotreDameNow {
  return describe(instant, 'device', instant.getTime());
}

function describe(instant: Date, source: ClockSource, atDeviceMs: number): NotreDameNow {
  const zoneOk = zoneSupported();
  const zone = zoneOk ? ND_TIME_ZONE : undefined;
  return {
    iso: zone ? notreDameDate(instant, zone) : localDate(instant),
    source,
    label: zone ? notreDameLabel(instant, zone) : instant.toString(),
    zoneOk,
    instantMs: instant.getTime(),
    atDeviceMs,
  };
}

/** Last resort: the device's own calendar, local time (never UTC — an evening
 * at Notre Dame must not audit as tomorrow). */
function localDate(instant: Date): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${instant.getFullYear()}-${p2(instant.getMonth() + 1)}-${p2(instant.getDate())}`;
}
