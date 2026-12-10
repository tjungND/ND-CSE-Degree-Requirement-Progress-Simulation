// Red-team RT-044: a school whose name merely CONTAINS "Notre Dame" — another
// institution named before it ("Saint Mary's College, Notre Dame, Indiana",
// "Holy Cross College at Notre Dame") or a further name part after it
// ("Notre Dame of Marbel University", "Université Notre-Dame d'Haïti") — was
// taken for the University of Notre Dame: its graduate courses read as Notre
// Dame coursework from before admission, the §5.2 transfer card vanished, and
// a yes row in ExternalCourses under that very name never counted. Only the
// University's own spellings are Notre Dame (DECISIONS 2026-10-08, item 11:
// "other universities named Notre Dame … are not Notre Dame"). The names
// below are invented records' institution fields, typed or read as printed.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { audit } from '../src/engine/audit.ts';
import { isNotreDameInstitution } from '../src/data/external.ts';
import type { Student, Term } from '../src/engine/types.ts';
import { buildRules } from './helpers.ts';
import { ndCourse, phdStudent, transferCourse } from './helpers/student.ts';

describe('only the University of Notre Dame is Notre Dame (red-team RT-044)', () => {
  it('a school named before "Notre Dame", or a name part after it, is another school', () => {
    for (const name of [
      "Saint Mary's College, Notre Dame, Indiana",
      "Saint Mary's College (Notre Dame, IN)",
      'Holy Cross College at Notre Dame, Indiana',
      'Notre Dame of Marbel University',
      'Université Notre-Dame d’Haïti',
      'Notre-Dame de Namur University',
      'NOTRE DAME COLLEGE OF OHIO',
      'The University of Notre Dame Australia',
    ]) {
      assert.equal(isNotreDameInstitution(name), false, `${name} must not read as Notre Dame`);
    }
  });

  it('the University’s own spellings still are', () => {
    for (const name of [
      'University of Notre Dame',
      'UNIVERSITY OF NOTRE DAME',
      'University of Notre Dame du Lac',
      'University of Notre Dame, Notre Dame, IN',
      'University of Notre Dame, Notre Dame, Indiana 46556',
      'University of Notre Dame College of Engineering',
      'Notre-Dame',
      'University of Notre-Dame',
      'Univ. of Notre Dame',
      'notre dame',
      'ND',
    ]) {
      assert.equal(isNotreDameInstitution(name), true, `${name} should read as Notre Dame`);
    }
  });

  const t = (season: Term['season'], year: number): Term => ({ season, year });
  const SMC = "Saint Mary's College, Notre Dame, Indiana";
  const record = (): Student =>
    phdStudent({
      entryTerm: t('fall', 2026),
      priorMs: 'completed',
      gpa: 3.6,
      bachelorsAwarded: t('spring', 2023),
      background: { bachelors: 'elsewhere', graduate: 'elsewhere', samePlace: true, finished: true },
      courses: [
        transferCourse('CPSC 507', 'Machine Learning', { term: t('fall', 2024), institution: SMC, degreeLevel: 'masters' }),
        transferCourse('CPSC 529', 'Database Systems', { term: t('spring', 2025), grade: 'A-', institution: SMC, degreeLevel: 'masters' }),
        ndCourse('CSE 60111'),
      ],
    });

  it('its master’s courses are §5.2 transfer candidates, not Notre Dame coursework before admission', () => {
    const r = audit(record(), buildRules(), '2027-03-01');
    const transfer = r.requirements.find((x) => x.id === 'phd.transfer')!;
    assert.notEqual(transfer.status, 'not_applicable');
    assert.match(transfer.detail, /CPSC 507, CPSC 529 \(6 credits\)/);
    for (const id of ['CPSC 507', 'CPSC 529']) {
      const line = r.courseLines.find((l) => l.courseId === id)!.text;
      assert.doesNotMatch(line, /taken at Notre Dame/);
      assert.doesNotMatch(line, /NaN/);
    }
  });

  it('a yes row in ExternalCourses under the school’s name counts', () => {
    const rules = buildRules({ external: [{ university: "SAINT MARY'S COLLEGE, NOTRE DAME, INDIANA", course_id: 'CPSC 507', course_title: 'Machine Learning', transferable_PhD: 'yes', transferable_MSCSE: 'yes', is_cse: 'yes' }] });
    const r = audit(record(), rules, '2027-03-01');
    assert.match(r.requirements.find((x) => x.id === 'phd.transfer')!.detail, /\b3 of the 24 credits you may transfer are counted/);
  });

  it('a bachelor’s course from it is an undergraduate course (CSE §5.2), never a level refusal', () => {
    const s = record();
    s.courses = [transferCourse('CPSC 328', 'Operating Systems', { term: t('fall', 2022), institution: 'Holy Cross College at Notre Dame, Indiana', degreeLevel: 'bachelors' }), ndCourse('CSE 60111')];
    const line = audit(s, buildRules(), '2027-03-01').courseLines.find((l) => l.courseId === 'CPSC 328')!.text;
    assert.match(line, /taken as an undergraduate \(§5\.2\)/);
    assert.doesNotMatch(line, /NaN/);
  });
});
