// The lasting "Today's date came from this device" notice (review R-6 on the
// course-rules page; red-team RT-024, 2026-12-10, on the self-check page too).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clockNotice } from '../src/ui/clock-notice.ts';

const WRONG_TOO = 'the current semester and every deadline on this page are wrong too';

describe('the notice that today’s date came from this device', () => {
  it('nothing when the site’s server gave the date and the browser knows Notre Dame’s zone', () => {
    assert.equal(clockNotice({ source: 'server', zoneOk: true }, '2026-12-10', WRONG_TOO), undefined);
  });
  it('the server did not answer: the device’s clock, the date read, and what a wrong one makes wrong', () => {
    const n = clockNotice({ source: 'device', zoneOk: true }, '2026-02-02', WRONG_TOO);
    assert.equal(n?.lead, 'Today’s date came from this device. ');
    assert.equal(
      n?.text,
      'This site’s own server did not answer when the page asked what time it is, so this device’s clock was used. The page is reading today as February 2, 2026. If that is wrong, the current semester and every deadline on this page are wrong too — check the device’s date and reload.',
    );
  });
  it('the zone unknown: said so, whatever gave the instant', () => {
    for (const source of ['server', 'device'] as const) {
      const n = clockNotice({ source, zoneOk: false }, '2026-12-10T08:00', 'the semester named on the schedule cards is wrong too');
      assert.match(n?.text ?? '', /^This browser does not know Notre Dame’s time zone, so this device’s own calendar was used\. The page is reading today as December 10, 2026\. If that is wrong, the semester named on the schedule cards is wrong too — check the device’s date and reload\.$/, source);
    }
  });
});
