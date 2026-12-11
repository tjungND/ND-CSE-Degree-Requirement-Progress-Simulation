// The red-team review of 2026-12-10, file 05: words of a course title that the
// other-university reader's position-free row scan took for something else —
// the grade, the credits, the term — cutting the title the preview shows
// locked "as your transcript prints it". Every line here is invented
// (CLAUDE.md: nothing from a transcript on GitHub); the shapes are the
// review's own invented rows.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';
import { rowOf } from './helpers/row-of.ts';

const FILLER = Array(12).fill('Record issued by the Registrar — verify with the issuing office before relying on it.');
const parse = (...lines: string[]) => parseExternalTranscript(['Lakeside Institute of Technology', ...lines, ...FILLER]);
const rows = (...lines: string[]) => parse(...lines).courses.map(rowOf);
const one = (r: ReturnType<typeof parseExternalTranscript>, id: string) => {
  const c = r.courses.find((x) => x.courseId === id);
  return c === undefined ? undefined : rowOf(c);
};
const BANNER = 'SUBJ   NO.   COURSE TITLE   CRED GRD   PTS R';
const BANNER_R = 'SUBJ   NO.   COURSE TITLE   CRED   GRD   PTS   R';
const MAPPED = 'Course   Title   Credits   Grade';

describe('a pass, fail or in-progress word inside a title is a title word (red-team RT-088)', () => {
  it('under the one-line Banner header and with no header at all', () => {
    for (const header of [[BANNER, 'INSTITUTION CREDIT:'], []]) {
      assert.deepEqual(
        rows(
          ...header,
          'Fall 2031 Semester',
          'QZ   5101   Voice over IP   3.00 A   12.000',
          'QZ   5102   Message Passing Programming   3.00 A-   11.001',
          'QZ   5103   Algorithms and NP Completeness   3.00 B+   9.999',
          'QZ   5104   IP Networks   3.00 B   9.000',
          'QZ   5109   Garden Studies   3.00 A-   11.001',
        ),
        [
          'QZ 5101 | Voice over IP | 3 | A | fall 2031',
          'QZ 5102 | Message Passing Programming | 3 | A- | fall 2031',
          'QZ 5103 | Algorithms and NP Completeness | 3 | B+ | fall 2031',
          'QZ 5104 | IP Networks | 3 | B | fall 2031',
          'QZ 5109 | Garden Studies | 3 | A- | fall 2031',
        ],
        `header: ${header.join(' / ') || 'none'}`,
      );
    }
  });

  it('a two-capital word whose first letter is a key prefix is a title word too', () => {
    assert.equal(one(parse(BANNER, 'Fall 2031', 'QZ   5105   Introduction to RF   3.00 B   9.000', 'R*   Repeated course'), 'QZ 5105'), 'QZ 5105 | Introduction to RF | 3 | B | fall 2031');
  });

  it('a unit word after the credits ("3 cr") goes with them, never the CR grade', () => {
    assert.equal(one(parse('Fall 2031', 'QZ 5110   Compilers   3 cr   A'), 'QZ 5110'), 'QZ 5110 | Compilers | 3 | A | fall 2031');
    assert.equal(one(parse(MAPPED, 'Fall 2031', 'QZ 5110   Compilers   3 cr   A'), 'QZ 5110'), 'QZ 5110 | Compilers | 3 | A | fall 2031');
  });

  it('keeps reading the word as the grade where it stands in a grade’s place', () => {
    assert.deepEqual(
      rows('Fall 2031', 'QZ 5106   Questions of Tide   IP   3.00', 'QZ 5107   Field Models   3.00   IP', 'QZ 5108   Thesis   P   3.00', 'QZ 5111   Seminar   3.00   CR'),
      ['QZ 5106 | Questions of Tide | 3 | IP | fall 2031', 'QZ 5107 | Field Models | 3 | IP | fall 2031', 'QZ 5108 | Thesis | 3 | S | fall 2031', 'QZ 5111 | Seminar | 3 | S | fall 2031'],
    );
    // A fail code before a word in capitals (a header-less row of the shape
    // a Mexican record prints: the result, then the exam type) stays the grade.
    const r = parseExternalTranscript(['Universidad Ejemplo del Lago', 'Semestre 2019-2', '0006   Programación Orientada a Objetos   NP   ORD   2019-2   8', ...FILLER]);
    assert.equal(r.courses.find((c) => /Orientada/.test(c.title ?? ''))?.grade, 'U');
  });
});

describe('a section glued to the course number (red-team RT-093)', () => {
  it('is dropped; the title words after it read as the title', () => {
    const r = parse(
      'Fall 2022',
      'CS 240-01   Programming in C   3.00   B+',
      'CS 105-01   Intro to CS   3.00   A',
      'CS 331-01   DATA MINING   3.00   C+',
      'BIOL 110-02   Vitamin C and Health   3.00   A-',
      'CS-107-01   DATA STRUCTURES   3.00   B+',
    );
    assert.equal(one(r, 'CS 240'), 'CS 240 | Programming in C | 3 | B+ | fall 2022');
    assert.equal(one(r, 'CS 105'), 'CS 105 | Intro to CS | 3 | A | fall 2022');
    assert.equal(one(r, 'CS 331'), 'CS 331 | DATA MINING | 3 | C+ | fall 2022');
    assert.equal(one(r, 'BIOL 110'), 'BIOL 110 | Vitamin C and Health | 3 | A- | fall 2022');
    assert.equal(one(r, 'CS 107'), 'CS 107 | DATA STRUCTURES | 3 | B+ | fall 2022');
  });

  it('under a header too, with no "-01" in front of the title', () => {
    assert.equal(one(parse('COURSE   TITLE   CRED   GRD   PTS   R', 'Fall 2022', 'CS 240-01   Programming in C   3.00   B+   9.99'), 'CS 240'), 'CS 240 | Programming in C | 3 | B+ | fall 2022');
    assert.equal(one(parse('Course   Title   Credits   Grade   Points', 'Fall 2022', 'CS 240-01   Programming in C   3.00   B+   9.99'), 'CS 240'), 'CS 240 | Programming in C | 3 | B+ | fall 2022');
  });
});

describe('a title ending in a letter or code word, then the credits and an unmapped grade or none (red-team RT-094)', () => {
  it('keeps its last word; the W is left for the student', () => {
    for (const header of [[], [BANNER_R]]) {
      const r = parse(...header, 'Fall 2021', 'CS   240   Programming in C   3.000   W   0.00', 'CS   412   Graphics for CS   3.000   W   0.00');
      assert.equal(one(r, 'CS 240'), 'CS 240 | Programming in C | 3 | W | fall 2021', `header: ${header.join('') || 'none'}`);
      assert.equal(one(r, 'CS 412'), 'CS 412 | Graphics for CS | 3 | W | fall 2021', `header: ${header.join('') || 'none'}`);
    }
    assert.equal(one(parse('Fall 2021', 'CSE 018   Programming Part B   2.0   W'), 'CSE 018'), 'CSE 018 | Programming Part B | 2 | W | fall 2021');
  });

  it('inside an in-progress block, a row that ends at its credits is in progress', () => {
    const r = parse('Fall 2025', 'CS 401   Databases   3.00   A', 'COURSES IN PROGRESS', 'Spring 2026', 'CS 520   Parallel Programming in C   3.000', 'MATH 221   Linear Algebra B   3.000', 'CS 530   Networks   3.000');
    assert.equal(one(r, 'CS 520'), 'CS 520 | Parallel Programming in C | 3 | IP | spring 2026');
    assert.equal(one(r, 'MATH 221'), 'MATH 221 | Linear Algebra B | 3 | IP | spring 2026');
    assert.equal(one(r, 'CS 530'), 'CS 530 | Networks | 3 | IP | spring 2026');
  });

  it('a grade before the credits, then its points, is read as before', () => {
    assert.equal(one(parse('Fall 2021', 'ENG 210   Advanced Writing   B   3.00   9.00'), 'ENG 210'), 'ENG 210 | Advanced Writing | 3 | B | fall 2021');
  });
});

describe('a letter in parentheses or with a sign inside a title (red-team RT-095)', () => {
  it('is a title word; the grade after the credits is the grade', () => {
    for (const [header, line, id, want] of [
      [[], 'PHYS 102   College Physics (B)   4.00   A-', 'PHYS 102', 'PHYS 102 | College Physics (B) | 4 | A- | fall 2021'],
      [[BANNER_R], 'PHYS   102   College Physics (B)   4.000   A-   14.68', 'PHYS 102', 'PHYS 102 | College Physics (B) | 4 | A- | fall 2021'],
      [[], 'IT 110   CompTIA A+ Hardware   3.00   B', 'IT 110', 'IT 110 | CompTIA A+ Hardware | 3 | B | fall 2021'],
      [[], 'IT 121   A+ Essentials   3.00   C+', 'IT 121', 'IT 121 | A+ Essentials | 3 | C+ | fall 2021'],
      [[BANNER_R], 'IT   121   A+ Essentials   3.000   C+   6.99', 'IT 121', 'IT 121 | A+ Essentials | 3 | C+ | fall 2021'],
      [[], 'CS 133   B- Trees and Indexes   3.00   A', 'CS 133', 'CS 133 | B- Trees and Indexes | 3 | A | fall 2021'],
      [[], 'ENGL 103   College English (C) Reading   3.00   A', 'ENGL 103', 'ENGL 103 | College English (C) Reading | 3 | A | fall 2021'],
    ] as const) {
      assert.equal(one(parse(...header, 'Fall 2021', line), id), want, line);
    }
  });

  it('a pass mark in parentheses in a grade’s place is still the grade', () => {
    assert.deepEqual(rows('Fall 2021', 'PHIL 102   Logic   (P)   3.00   0.00', 'PHIL 103   Ethics   3.00   (P)', 'CS 134   C++ Programming   3.00   B', 'BIO 110   Genetics A   3.00   B'), [
      'PHIL 102 | Logic | 3 | S | fall 2021',
      'PHIL 103 | Ethics | 3 | S | fall 2021',
      'CS 134 | C++ Programming | 3 | B | fall 2021',
      'BIO 110 | Genetics A | 3 | B | fall 2021',
    ]);
  });
});

describe('a year inside a title is the title’s, never the row’s term (red-team RT-096)', () => {
  it('keeps the header’s term and the whole title', () => {
    for (const header of [[], [BANNER_R]]) {
      const r = parse(...header, 'Fall 2022', 'HIST 510   America Since 1968   3.00   A   12.00', 'FILM 520   Film History 1960-Present   3.00   A   12.00', 'IT 540   Linux Server 2016 Administration   3.00   B   9.00', 'HIST 512   Europe Since 1945   3.00   B   9.00', 'CS 550   Lab for CS 2000   1.0   A   4.00');
      const tag = `header: ${header.join('') || 'none'}`;
      assert.equal(one(r, 'HIST 510'), 'HIST 510 | America Since 1968 | 3 | A | fall 2022', tag);
      assert.equal(one(r, 'FILM 520'), 'FILM 520 | Film History 1960-Present | 3 | A | fall 2022', tag);
      assert.equal(one(r, 'IT 540'), 'IT 540 | Linux Server 2016 Administration | 3 | B | fall 2022', tag);
      assert.equal(one(r, 'HIST 512'), 'HIST 512 | Europe Since 1945 | 3 | B | fall 2022', tag);
      assert.equal(one(r, 'CS 550'), 'CS 550 | Lab for CS 2000 | 1 | A | fall 2022', tag);
    }
  });

  it('a year the row prints in a cell of its own after the grade is still the row’s', () => {
    assert.equal(one(parse('Fall 2022', 'CS 101   Intro   3   A   2021'), 'CS 101')?.endsWith('fall 2021'), true);
  });
});

describe('a decimal between title words is the title’s, never the credits (red-team RT-097)', () => {
  it('header-less and under the one-line Banner header', () => {
    for (const header of [[], [BANNER_R]]) {
      const r = parse(...header, 'Fall 2022', 'CSIS 1400   Web 2.0 Design   4.000   A   16.00', 'MKT 530   Social Media 2.0 Strategy   3.00   A-   11.01', 'MGT 420   Factory 4.0 Operations   3.00   A   12.00', 'MATH 101   Calculus 1 for Science and Engineering   4.0   A-   14.68');
      const tag = `header: ${header.join('') || 'none'}`;
      assert.equal(one(r, 'CSIS 1400'), 'CSIS 1400 | Web 2.0 Design | 4 | A | fall 2022', tag);
      assert.equal(one(r, 'MKT 530'), 'MKT 530 | Social Media 2.0 Strategy | 3 | A- | fall 2022', tag);
      assert.equal(one(r, 'MGT 420'), 'MGT 420 | Factory 4.0 Operations | 3 | A | fall 2022', tag);
      assert.equal(one(r, 'MATH 101'), 'MATH 101 | Calculus 1 for Science and Engineering | 4 | A- | fall 2022', tag);
    }
  });
});

describe('a credit unit printed after the credits (red-team RT-290)', () => {
  it('goes with the credits; the mark or grade after it is kept', () => {
    for (const header of [[], [MAPPED]]) {
      const r = parse(
        ...header,
        'Fall 2022',
        'KX 4102   Invented Stream Analysis   5 ECTS   2,0',
        'KX 4105   Invented Graph Mining   6 LP   88',
        'KX 4107   Invented Signal Theory   9 CFU   27',
        'KX 4117   Invented Robot Planning   6 ECTS   B',
        'KX 4113   Invented Tensor Methods   6   2,3',
        'KX 4120   Invented Lab Course   7.5 hp   4',
      );
      const tag = `header: ${header.join('') || 'none'}`;
      assert.equal(one(r, 'KX 4102'), 'KX 4102 | Invented Stream Analysis | 5 | 2,0 | fall 2022', tag);
      assert.equal(one(r, 'KX 4105'), 'KX 4105 | Invented Graph Mining | 6 | 88 | fall 2022', tag);
      assert.equal(one(r, 'KX 4107'), 'KX 4107 | Invented Signal Theory | 9 | 27 | fall 2022', tag);
      assert.equal(one(r, 'KX 4117'), 'KX 4117 | Invented Robot Planning | 6 | B | fall 2022', tag);
      assert.equal(one(r, 'KX 4113'), 'KX 4113 | Invented Tensor Methods | 6 | 2,3 | fall 2022', tag);
      assert.equal(one(r, 'KX 4120'), 'KX 4120 | Invented Lab Course | 7.5 | 4 | fall 2022', tag);
    }
  });

  it('a grade code of the same letters, the last cell of its row, stays the grade', () => {
    assert.deepEqual(rows('Fall 2022', 'KX 4130   Invented Studio   3.00   LP', 'KX 4131   Invented Project   6   EC'), ['KX 4130 | Invented Studio | 3 | LP | fall 2022', 'KX 4131 | Invented Project | 6 | EC | fall 2022']);
  });
});

describe('a one-letter first word of a title (red-team RT-291)', () => {
  it('is kept when nothing says it is a flag column', () => {
    assert.deepEqual(rows('Fall 2022', 'QZ 510   C Programming   3.00   A', 'QZ 512   A Survey of Algorithms   3.00   A-', 'QZ 514   R Programming for Data Science   3.00   B+', 'QZ 518   Data Programming   3.00   A'), [
      'QZ 510 | C Programming | 3 | A | fall 2022',
      'QZ 512 | A Survey of Algorithms | 3 | A- | fall 2022',
      'QZ 514 | R Programming for Data Science | 3 | B+ | fall 2022',
      'QZ 518 | Data Programming | 3 | A | fall 2022',
    ]);
  });

  it('a flag letter heading several rows of the table is dropped, as before (the 2026-09-05 flag column)', () => {
    assert.deepEqual(rows('Fall 2022', 'CS 8946   B Special Topics   3.0   A', 'CS 8947   B Machine Learning Lab   3.0   A-', 'CS 8948   B Robot Studio   3.0   B+', 'CS 8949   Garden Systems   3.0   A'), [
      'CS 8946 | Special Topics | 3 | A | fall 2022',
      'CS 8947 | Machine Learning Lab | 3 | A- | fall 2022',
      'CS 8948 | Robot Studio | 3 | B+ | fall 2022',
      'CS 8949 | Garden Systems | 3 | A | fall 2022',
    ]);
  });

  it('a grade before the credits right after the code is the grade, as before', () => {
    assert.equal(one(parse('Fall 2022', 'CSCI-549   B   4.0   Invented Title Words'), 'CSCI 549'), 'CSCI 549 | Invented Title Words | 4 | B | fall 2022');
  });
});

describe('a glued percent mark is a printed mark (red-team RT-292)', () => {
  it('is kept as the raw grade, header-less', () => {
    assert.deepEqual(rows('Fall 2023', 'LV 6100   Sample Compilers   3.0   87%', 'LV 6103   Sample Robotics   3.0   91.5%', 'LV 6101   Sample Databases   3.0   87'), [
      'LV 6100 | Sample Compilers | 3 | 87% | fall 2023',
      'LV 6103 | Sample Robotics | 3 | 91.5% | fall 2023',
      'LV 6101 | Sample Databases | 3 | 87 | fall 2023',
    ]);
  });
});
