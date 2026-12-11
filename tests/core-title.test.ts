// §4.4.1 core-area title keywords, abbreviations included (DGS 2026-10-15:
// "DSGN&ANAL COMP ALGOR" — "I can confirm this is an algorithm course").
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CORE_TITLE_RE, coreTitleMatchesArea, coreTitleSuggestion } from '../src/engine/core-title.ts';
import { audit } from '../src/engine/audit.ts';
import { buildRules } from './helpers.ts';
import { phdStudent } from './helpers/student.ts';

describe('core-area title keywords', () => {
  it('reads the full words, as before', () => {
    assert.equal(coreTitleSuggestion('Design and Analysis of Algorithms'), 'Algorithms');
    assert.equal(coreTitleSuggestion('Operating Systems'), 'Operating Systems');
    assert.equal(coreTitleSuggestion('Computer Architecture'), 'Computer Architecture');
  });
  it('reads a registrar’s abbreviations', () => {
    for (const [title, area] of [
      ['DSGN&ANAL COMP ALGOR', 'Algorithms'],
      ['DATA STRUC & ALGOS', 'Algorithms'],
      ['INTRO TO ALGO', 'Algorithms'],
      ['Intro to Algs & Models of Comp', 'Algorithms'], // DGS 2026-11-07
      ['ADVANCED ALGS', 'Algorithms'],
      ['OPER SYS DESIGN', 'Operating Systems'],
      ['PRIN OP SYS', 'Operating Systems'],
      ['COMPUTER ARCHITEC', 'Computer Architecture'],
      ['COMP ARCH', 'Computer Architecture'],
      ['COMPUTER SYS ARCH', 'Computer Architecture'],
    ] as const) {
      assert.equal(coreTitleSuggestion(title), area, title);
      assert.ok(CORE_TITLE_RE.test(title), title);
    }
    assert.ok(coreTitleMatchesArea('DSGN&ANAL COMP ALGOR', 'algorithms'));
    assert.ok(!coreTitleMatchesArea('DSGN&ANAL COMP ALGOR', 'os'));
  });
  it('a Computer Organization title suggests Computer Architecture (DGS 2026-12-05)', () => {
    for (const title of [
      'Computer Organization',
      'Computer Organisation',
      'Intro to Computer Organization and Design',
      'COMP ORG & ASSEMBLY',
      'Comp. Org.',
      'CMPTR ORGANIZATION',
      'COMPUTER ORGNZTN',
      'COMP ORGANIZATIO',
      'Computer Systems Organization',
      'COMP SYS ORG',
      'Computer Systems and Organization',
      'Microcomputer Organization',
      'Organization of Digital Computers',
      'Machine Organization and Programming',
    ]) {
      assert.equal(coreTitleSuggestion(title), 'Computer Architecture', title);
      assert.ok(CORE_TITLE_RE.test(title), title);
      assert.ok(coreTitleMatchesArea(title, 'architecture'), title);
    }
  });
  it('an organization word alone, or one that runs on into another word, is no Computer Organization', () => {
    for (const title of [
      'Organization of Data Systems',
      'ORGANIZATIONAL BEHAVIOR',
      'COMPUTER ORGANIZATIONAL THEORY',
      'Advanced Database Organization',
      'File Organization',
      'Computers in Organizations',
      'Computing in Organizations',
      'Comparative Organizations',
      'COMP ORGANISMAL BIOL',
      'Comprehensive Organic Chemistry',
      'Machine Learning',
    ]) {
      assert.equal(coreTitleSuggestion(title), undefined, title);
      assert.ok(!CORE_TITLE_RE.test(title), title);
    }
  });
  it('never a bare ALG, OS or ARCH, nor words that merely contain them', () => {
    for (const title of ['LINEAR ALG', 'ALGEBRA I', 'ALGEBRAS AND GROUPS', 'ALGSOC SEMINAR', 'OS AND NETWORKS LAB', 'ARCH HISTORY', 'OPERATIONS RESEARCH', 'MONARCHY AND EMPIRE', 'COMPUTER SYSTEMS', 'COMPOSITION', 'SEARCH ENGINES', 'OPTICS SYSTEMS']) {
      assert.equal(coreTitleSuggestion(title), undefined, title);
      assert.ok(!CORE_TITLE_RE.test(title), title);
    }
  });
  // "operating" is the DGS's word, not letters inside another word (red-team
  // RT-023, 2026-12-10: "Cooperating Autonomous Vehicles" read as a pending
  // Operating Systems course).
  it('“operating” only as a word of its own', () => {
    for (const title of ['COOPERATING ROBOTS', 'Cooperating Autonomous Vehicles', 'INTEROPERATING NETWORKED DEVICES', 'NONOPERATING INCOME', 'Teleoperating Surgical Manipulators']) {
      assert.equal(coreTitleSuggestion(title), undefined, title);
      assert.ok(!CORE_TITLE_RE.test(title), title);
    }
    for (const title of ['Operating Systems', 'Graduate Operating Systems', 'OPERATING SYS', 'OPER SYS', 'OPER SYS DESIGN', 'PRIN OP SYS', 'Intro.Operating Systems', 'CS330-Operating Systems']) {
      assert.equal(coreTitleSuggestion(title), 'Operating Systems', title);
      assert.ok(CORE_TITLE_RE.test(title), title);
    }
  });
});

// Red-team RT-219: a core-area code that names a member of Object's prototype ("constructor",
// "__proto__") found an inherited value in the lookup and threw "re.test is not a function",
// taking the whole Ph.D. audit with it. An unknown code answers false.
describe('a core-area code the keywords do not know (red-team RT-219)', () => {
  it('answers false — prototype names included — and never throws', () => {
    for (const code of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'formal', 'theory_x']) {
      assert.equal(coreTitleMatchesArea('Operating Systems', code), false, code);
    }
  });
  it('a Ph.D. audit under such a fourth core area does not throw (an unlisted Notre Dame course, passed)', () => {
    const base = buildRules();
    for (const code of ['constructor', '__proto__']) {
      const rules = { ...base, coreAreas: [...base.coreAreas, { code, name: 'Invented Formal Methods' }] };
      const student = phdStudent({
        entryTerm: { season: 'fall', year: 2025 },
        courses: [{ courseId: 'ZZZ 60001', title: 'Unlisted Operating Systems Topics', credits: 3, term: { season: 'fall', year: 2026 }, grade: 'A', origin: 'nd' }],
      });
      assert.doesNotThrow(() => audit(student, rules, '2027-03-20'), code);
    }
  });
});

