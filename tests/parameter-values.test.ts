// A Parameters number that cannot be the rule (red-team RT-057, 2026-12-11):
// the reader refused only a blank cell or text that is no number, so -1 or 0
// in a minimum row turned the requirement Met, a fraction reached a deadline
// as "2027-2.5-15", and 1e9 semesters walked a loop a billion times — with no
// line naming the key. A value below 0, written other than as plain digits
// (1e9, 0x10), a fraction where the rule counts whole semesters, months,
// years or courses, or a value beyond any the rule could have is now held
// exactly like a missing one (DECISIONS 2026-10-11, P4-data-2): an error
// naming the key, and "cannot evaluate". A 0 is followed — legitimate in a
// cap — and, where it waives a minimum, moves a deadline to entry or closes a
// window, warned about.
//
// And every value error is raised as the sheet is read, not when a requirement
// first asks (red-team RT-251): `npm run sync-sheet` prints rules.issues
// straight after assembly, and printed "0 error(s)" for a sheet the self-check
// called broken.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { rulesFromCsvTexts } from '../src/data/assemble.ts';
import { NUMBER_KINDS, PARAMETER_READERS } from '../src/data/params.ts';
import { KNOWN_PARAMETER_KEYS, type Rules } from '../src/data/types.ts';
import { buildRules } from './helpers.ts';

const naming = (rules: Rules, key: string, severity: 'error' | 'warning') => rules.issues.filter((i) => i.severity === severity && i.message.includes(`'${key}'`));

describe('a Parameters number that cannot be the rule is held like a missing one (RT-057)', () => {
  const refused: [string, string, RegExp][] = [
    ['phd_regular_credits_min', '-1', /value '-1' is not a number of 0 or more/],
    ['phd_residency_semesters', '2.5', /value '2\.5' is not a whole number of semesters/],
    ['qualifier_deadline_semesters', '1e9', /value '1e9' is not a plain number such as 24/],
    ['ms_regular_credits_min', '0x10', /value '0x10' is not a plain number such as 24/],
    ['candidacy_deadline_semester', '1000000000', /value '1000000000' is not a plausible number of semesters \(20 at most\)/],
    ['research_qualifier_deadline_months', '18.5', /value '18\.5' is not a whole number of months/],
    ['phd_transfer_window_years', '-1', /value '-1' is not a number of 0 or more/],
    ['phd_time_limit_years', '7.5', /value '7\.5' is not a whole number of years/],
    ['category_courses_required', '1.5', /value '1\.5' is not a whole number of courses/],
    ['gpa_min', '4.5', /value '4\.5' is not a plausible GPA \(4 at most\)/],
    ['phd_nd_credits_min', '1000', /value '1000' is not a plausible number of credits \(200 at most\)/],
  ];
  for (const [key, value, said] of refused) {
    it(`${key} = '${value}': read as missing, one error naming the key — raised as the sheet is read`, () => {
      const rules = buildRules({ parameters: { [key]: value } });
      const before = naming(rules, key, 'error');
      assert.equal(before.length, 1, JSON.stringify(rules.issues.filter((i) => i.message.includes(key))));
      assert.match(before[0]!.message, said);
      assert.match(before[0]!.message, /show "cannot evaluate"/);
      assert.equal(rules.parameters.number(key), undefined);
      assert.equal(naming(rules, key, 'error').length, 1, 'a later read does not repeat it');
    });
  }

  it('every key read as a number has a kind, and refuses -1, 1e9, a value past its bound and — counting whole things — 2.5', () => {
    for (const key of KNOWN_PARAMETER_KEYS) {
      if (PARAMETER_READERS[key] !== undefined) continue;
      assert.ok(NUMBER_KINDS[key] !== undefined, `${key} has no kind in params.ts NUMBER_KINDS`);
      const values = ['-1', '1e9', '100000', ...(NUMBER_KINDS[key] === 'credits' || NUMBER_KINDS[key] === 'gpa' ? [] : ['2.5'])];
      for (const value of values) {
        const rules = buildRules({ parameters: { [key]: value } });
        assert.equal(rules.parameters.number(key), undefined, `${key} = '${value}'`);
        assert.equal(naming(rules, key, 'error').length, 1, `${key} = '${value}'`);
      }
    }
  });

  it('plain values still read: spaces around, a decimal point, a fraction of a credit or of a GPA', () => {
    const rules = buildRules({ parameters: { phd_regular_credits_min: ' 24 ', ms_regular_credits_min: '24.0', phd_nd_credits_min: '9.5', gpa_min: '3.25' } });
    assert.equal(rules.parameters.number('phd_regular_credits_min'), 24);
    assert.equal(rules.parameters.number('ms_regular_credits_min'), 24);
    assert.equal(rules.parameters.number('phd_nd_credits_min'), 9.5);
    assert.equal(rules.parameters.number('gpa_min'), 3.25);
    assert.deepEqual(rules.issues.filter((i) => i.tab === 'Parameters'), []);
  });

  it('0 in a cap is followed, with nothing said', () => {
    const rules = buildRules({ parameters: { transfer_unfinished_ms_credits_max: '0', ms_noncse_credits_max: '0' } });
    assert.equal(rules.parameters.number('transfer_unfinished_ms_credits_max'), 0);
    assert.equal(rules.parameters.number('ms_noncse_credits_max'), 0);
    assert.deepEqual(rules.issues.filter((i) => i.tab === 'Parameters'), []);
  });

  it('0 that waives a minimum, closes a window or moves a deadline to entry is followed, and warned about by name', () => {
    for (const [key, said] of [
      ['phd_regular_credits_min', /every student meets the requirement it sets/],
      ['phd_residency_semesters', /every student meets the requirement it sets/],
      ['category_courses_required', /every student meets the requirement it sets/],
      ['phd_transfer_window_years', /no course is recent enough to transfer/],
      ['phd_time_limit_years', /every student is past the time limit/],
      ['qualifier_deadline_semesters', /the deadline it sets falls at entry/],
    ] as const) {
      const rules = buildRules({ parameters: { [key]: '0' } });
      assert.equal(rules.parameters.number(key), 0, key);
      assert.deepEqual(naming(rules, key, 'error'), [], key);
      const warned = naming(rules, key, 'warning');
      assert.equal(warned.length, 1, `${key}: ${JSON.stringify(warned)}`);
      assert.match(warned[0]!.message, said, key);
    }
  });

  it('a looser Graduate School row still reads as the floor; a refused one is not taken for looser', () => {
    const looser = buildRules({ parameters: { gpa_min: '2.5' } });
    assert.equal(looser.parameters.number('gpa_min'), 3);
    assert.equal(naming(looser, 'gpa_min', 'warning').length, 1);
    assert.deepEqual(naming(looser, 'gpa_min', 'error'), []);
    const refused = buildRules({ parameters: { gpa_min: '-1', fulltime_credits_min: '0' } });
    assert.equal(refused.parameters.number('gpa_min'), undefined);
    assert.equal(naming(refused, 'gpa_min', 'error').length, 1);
    assert.deepEqual(naming(refused, 'gpa_min', 'warning'), [], 'no "the app uses the Graduate School’s 3" for a value it does not use');
    // A 0 in a Graduate School row is looser: the floor's own warning, not a second one.
    assert.equal(refused.parameters.number('fulltime_credits_min'), 9);
    assert.equal(naming(refused, 'fulltime_credits_min', 'warning').length, 1);
  });
});

describe('every Parameters value error is raised as the sheet is read (RT-251)', () => {
  for (const [key, value, said] of [
    ['gpa_min', '3,0', /value '3,0' is not a number/],
    ['gpa_min', '', /the cell is blank/],
    ['phd_regular_credits_min', '24 credits', /value '24 credits' is not a number/],
    ['transfer_min_grade', 'B or better', /is not a letter grade like 'B'/],
    ['category_min_grade', 'B-minus', /is not a letter grade like 'B'/],
    ['phd_seminar_courses', ' , ', /is not a list of course ids/],
  ] as const) {
    it(`${key} = '${value}': one error before anything reads it`, () => {
      const rules = buildRules({ parameters: { [key]: value } });
      const errors = naming(rules, key, 'error');
      assert.equal(errors.length, 1, JSON.stringify(errors));
      assert.match(errors[0]!.message, said);
    });
  }

  it('the snapshot’s own tabs: no error', () => {
    const snapshot = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8')) as { csv: Parameters<typeof rulesFromCsvTexts>[0] };
    const rules = rulesFromCsvTexts(snapshot.csv, { source: 'snapshot', syncedAt: '2026-12-11T00:00:00Z' });
    assert.deepEqual(rules.issues.filter((i) => i.severity === 'error'), []);
  });
});
