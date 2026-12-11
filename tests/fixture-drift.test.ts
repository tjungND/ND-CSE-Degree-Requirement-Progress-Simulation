// The on-demand check that the test fixture's rules tabs mirror the live sheet
// (red-team RT-247, 2026-12-11; scripts/dev/fixture-drift.mts). The comparison
// of the committed fixture with data/snapshot.json is NOT run here — the sync
// rewrites the snapshot and then runs `npm test`, so it would stop the sync after
// any sheet edit (RT-224). These tests pin the comparison itself, on invented tabs.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fixtureDrift } from '../scripts/dev/fixture-drift.mts';

const HEADER = 'course_id,title,level,credit_min,credit_max,course_type,counts_toward_mscse,counts_toward_phd,core_area,category_group,offered_now,rules_effective_term';
const courses = (...rows: string[]) => [HEADER, ...rows].join('\n');
const params = (...rows: string[]) => ['key,value,handbook_section,notes', ...rows].join('\n');
const cats = (...rows: string[]) => ['core_area,core_area_name,,category_group,category_group_name', ...rows].join('\n');

const LIVE = {
  courses: courses(
    'CSE 69901,Invented Course One,6,3,3,regular,yes,yes,,sys,yes,Fall 2026',
    'CSE 69902,Invented Course Two,6,3,3,regular,no,dgs_approval,,,,Fall 2026',
    'CSE 69902,Invented Course Two,6,3,3,regular,no,no,,,,Spring 2027',
    'CSE 69903,A Course The Fixture Leaves Out,6,3,3,regular,yes,yes,,,,Fall 2026',
  ),
  parameters: params('invented_min,6,,', 'invented_codes,AB; CD,,', 'contact_name,Someone,,'),
  categories: cats('alpha,Alpha Area,,sys,Systems', 'beta,Beta Area,A note the fixture need not copy,,'),
};

describe('fixtureDrift (red-team RT-247)', () => {
  it('reports nothing when the verdict cells agree, whatever the schedule columns and notes say', () => {
    const fixture = {
      courses: courses(
        'CSE 69901,Another Title,6,3,3,regular,yes,yes,,sys,,Fall 2026',
        'CSE 69902,Invented Course Two,6,3,3,regular,no,dgs_approval,,,yes,Fall 2026',
        'CSE 69902,Invented Course Two,6,3,3,regular,no,no,,,,Spring 2027',
      ),
      parameters: params('invented_min,6,,', 'invented_codes,AB; CD,,'),
      categories: cats('alpha,Alpha Area,,sys,Systems', 'beta,Beta Area,,,'),
    };
    assert.deepEqual(fixtureDrift(fixture, LIVE, []), []);
  });

  it('names a changed verdict cell, a live row the fixture lacks, a changed parameter and a fixture-only row', () => {
    const fixture = {
      courses: courses(
        'CSE 69901,Invented Course One,6,3,3,regular,yes,dgs_approval,,sys,yes,Fall 2026',
        'CSE 69902,Invented Course Two,6,3,3,regular,no,dgs_approval,,,,Fall 2026',
        'CSE 69999,An Invented Row,6,3,3,regular,yes,yes,,,,Fall 2026',
      ),
      parameters: params('invented_min,6,,', 'invented_codes,AB,,'),
      categories: cats('alpha,Alpha Area,,sys,Systems', 'beta,Beta Area,,,'),
    };
    assert.deepEqual(fixtureDrift(fixture, LIVE, []), [
      'Courses: CSE 69901 | Fall 2026 counts_toward_phd is "dgs_approval" in the fixture, "yes" live',
      'Courses: CSE 69999 | Fall 2026 is in the fixture but not in the live sheet (remove it, or list it in INVENTED_ROWS with the test that needs it)',
      'Courses: CSE 69902 | Spring 2027 is live but missing from the fixture',
      'Parameters: invented_codes is "AB" in the fixture, "AB; CD" live',
    ]);
    // A row listed as invented is left alone.
    const listed = fixtureDrift(fixture, LIVE, [{ courseId: 'CSE 69999', term: 'Fall 2026', why: 'test' }]);
    assert.equal(listed.some((l) => l.includes('CSE 69999')), false);
  });

  it('compares each Categories code’s name, both ways', () => {
    const fixture = { courses: courses(), parameters: params(), categories: cats('alpha,Renamed Area,,sys,Systems', 'gamma,Gamma Area,,,') };
    assert.deepEqual(fixtureDrift(fixture, LIVE, []), [
      'Categories: core area alpha is named "Renamed Area" in the fixture, "Alpha Area" live',
      'Categories: core area gamma is in the fixture but not in the live sheet',
      'Categories: core area beta is live but missing from the fixture',
    ]);
  });
});
