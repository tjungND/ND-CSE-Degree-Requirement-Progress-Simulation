// Term headers on another university's transcript (red-team review
// 2026-12-10, RT-092 and RT-111). Every line is invented (CLAUDE.md: nothing
// from a transcript on GitHub).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseExternalTranscript } from '../src/transcript/external.ts';

const HEAD = [
  'Invented Institute of Technology',
  'Grade Card          Name: Sample Student          Roll No: 000000',
  'Programme: Master of Technology in Computer Science',
  'This grade card is issued by the Controller of Examinations and is valid only with the seal of the Institute.',
];
const ROWS = ['CS 501   Invented Topic One   4   A', 'CS 502   Invented Topic Two   4   B', 'CS 503   Invented Topic Three   4   A', 'CS 504   Invented Topic Four   4   B'];
const terms = (lines: string[]) => parseExternalTranscript(lines).courses.map((c) => `${c.season ?? '-'} ${c.year ?? '-'}`);

describe('the English “-wise” is no German WiSe (red-team RT-092)', () => {
  it('“Spring Semester 2022 (semester-wise)” is the spring', () => {
    assert.deepEqual(terms([...HEAD, 'Spring Semester 2022 (semester-wise)', ...ROWS]), ['spring 2022', 'spring 2022', 'spring 2022', 'spring 2022']);
  });
  it('“Semester-wise performance 2022” names no season', () => {
    assert.equal(parseExternalTranscript([...HEAD, 'Semester-wise performance 2022', ...ROWS]).courses.some((c) => c.season === 'fall'), false);
  });
  it('“Credit wise summary 2022” is no term header', () => {
    assert.deepEqual(terms([...HEAD, 'Spring 2022', ROWS[0]!, ROWS[1]!, 'Credit wise summary 2022', ROWS[2]!, ROWS[3]!]), ['spring 2022', 'spring 2022', 'spring 2022', 'spring 2022']);
  });
  it('“Semester-wise result, May 2023” is the spring, by its month', () => {
    assert.deepEqual(terms([...HEAD, 'Semester-wise result, May 2023', ...ROWS]), ['spring 2023', 'spring 2023', 'spring 2023', 'spring 2023']);
  });
  it('the German abbreviations as printed still read', () => {
    assert.deepEqual(terms([...HEAD, 'WiSe 2021/22', ROWS[0]!, ROWS[1]!, 'SoSe 2022', ROWS[2]!, ROWS[3]!]), ['fall 2021', 'fall 2021', 'summer 2022', 'summer 2022']);
  });
});

describe('the highest term ordinal is read from term headers only (red-team RT-111)', () => {
  const base = [
    'Southern Ridge University',
    'Academic Transcript          Candidate: Example Person          Number: 77001234',
    'Program: Master of Information Technology',
    "This transcript is a complete record of the candidate's results and is not valid if altered in any way after issue.",
    'Semester 1 2022',
    'INFO 7010   Advanced Databases   6   82',
    'INFO 7020   Cloud Systems   6   74',
    'Semester 2 2022',
    'INFO 7030   Network Security   6   69',
    'INFO 7040   Machine Learning   6   88',
  ];
  const termOf = (lines: string[], id: string) => {
    const c = parseExternalTranscript(lines).courses.find((x) => x.courseId === id);
    return `${c?.season} ${c?.year}`;
  };
  for (const stray of ['INFO 7050   Industry Project Part 3   6   80', 'INFO 7050   Thesis Part III   6   80', 'Issued 3/2023', 'Results for Term 3 are published in December.', "This is the candidate's third semester of enrolment."]) {
    it(`“${stray}” leaves “Semester 2 2022” in the fall`, () => {
      assert.equal(termOf([...base, stray], 'INFO 7030'), 'fall 2022');
    });
  }
  it('a real third semester header still makes three terms: spring, summer, fall', () => {
    const lines = [...base, 'Semester 3 2022', 'INFO 7060   Capstone   6   77'];
    assert.deepEqual([termOf(lines, 'INFO 7010'), termOf(lines, 'INFO 7030'), termOf(lines, 'INFO 7060')], ['spring 2022', 'summer 2022', 'fall 2022']);
  });
});

describe('Otoño and Primavera by the record’s own hemisphere (red-team RT-091)', () => {
  const MX_HEAD = [
    'Universidad Inventada del Norte',
    'Historial Academico          Nombre: Estudiante Ejemplo          Matricula: 000000',
    'Programa: Licenciatura en Ingenieria en Sistemas Computacionales',
    'Este documento es emitido por la Direccion de Servicios Escolares y no es valido sin el sello y la firma autorizada.',
  ];
  const termsOf = (lines: string[]) => parseExternalTranscript(lines).courses.map((c) => `${c.courseId} ${c.season ?? '-'} ${c.year ?? '-'}`);
  it('a northern order (Otoño Y, then Primavera Y+1) reads Otoño as the fall', () => {
    const r = parseExternalTranscript([
      ...MX_HEAD,
      'Periodo: Otoño 2020',
      'IS 1010   Programacion I   8   A',
      'Periodo: Primavera 2021',
      'IS 1030   Programacion II   8   A',
      'Periodo: Otoño 2021',
      'IS 2010   Estructuras de Datos   8   A',
      'Periodo: Primavera 2022',
      'IS 2030   Analisis de Algoritmos   8   A',
      'Titulo: Ingeniero en Sistemas Computacionales          Fecha de titulacion: 15/07/2022',
    ]);
    assert.deepEqual(r.courses.map((c) => `${c.courseId} ${c.season} ${c.year}`), ['IS 1010 fall 2020', 'IS 1030 spring 2021', 'IS 2010 fall 2021', 'IS 2030 spring 2022']);
    assert.equal(r.courses.some((c) => c.level === 'graduate'), false, 'every semester is before the July award');
  });
  it('an academic year beside the season is a northern one', () => {
    assert.deepEqual(termsOf([...MX_HEAD, 'Semestre de Otoño 2021/22', 'IS 1010   Programacion I   8   A', 'Semestre de Primavera 2021/22', 'IS 1030   Programacion II   8   A']), ['IS 1010 fall 2021', 'IS 1030 spring 2022']);
  });
  it('“boreal” says so on the line', () => {
    assert.deepEqual(termsOf([...MX_HEAD, 'Semestre Otoño boreal 2021', 'IS 1010   Programacion I   8   A', 'Semestre Primavera boreal 2022', 'IS 1030   Programacion II   8   A']), ['IS 1010 fall 2021', 'IS 1030 spring 2022']);
  });
  it('a country in the institution’s heading decides a lone term', () => {
    assert.deepEqual(
      termsOf(['Instituto Tecnologico Inventado de Sonora', 'Hermosillo, Sonora, Mexico', ...MX_HEAD.slice(1), 'Periodo: Otoño 2021', 'IS 1010   Programacion I   8   A']),
      ['IS 1010 fall 2021'],
    );
  });
  it('with no evidence the season is left to the student; the year is kept', () => {
    assert.deepEqual(termsOf([...MX_HEAD, 'Periodo: Otoño 2021', 'IS 1010   Programacion I   8   A']), ['IS 1010 - 2021']);
  });
  it('a southern order (Otoño Y, then Primavera Y) keeps the southern reading', () => {
    assert.deepEqual(
      termsOf([...MX_HEAD, 'Semestre Otoño 2019', 'IS 1010   Programacion I   8   A', 'Semestre Primavera 2019', 'IS 1030   Programacion II   8   A', 'Semestre Otoño 2020', 'IS 2010   Estructuras de Datos   8   A']),
      ['IS 1010 spring 2019', 'IS 1030 fall 2019', 'IS 2010 spring 2020'],
    );
  });
  it('a month range beside the season is no academic year: the order still decides', () => {
    assert.deepEqual(
      termsOf([...MX_HEAD, 'Semestre Otoño 2019 (03/2019 - 07/2019)', 'IS 1010   Programacion I   8   A', 'Semestre Primavera 2019 (08/2019 - 12/2019)', 'IS 1030   Programacion II   8   A']),
      ['IS 1010 spring 2019', 'IS 1030 fall 2019'],
    );
  });
});

describe('a labelled term or date in a page’s student block is no term header (red-team RT-099)', () => {
  const TOP = ['Example Lakeshore Institute', 'Office of Academic Records', 'Official Transcript of Academic Record', 'Name: Example Student   Student No: 0000-0000'];
  const around = (x: string) => [
    ...TOP,
    'Fall 2031',
    'EX 510   Example Digital Design   3.00   A',
    'EX 520   Example Signal Processing   3.00   B+',
    x,
    'EX 530   Example Embedded Systems   3.00   A-',
    'EX 540   Example Machine Perception   3.00   A',
    'Spring 2032',
    'EX 610   Example Computer Architecture   3.00   A',
  ];
  const kept = ['fall 2031', 'fall 2031', 'fall 2031', 'fall 2031', 'spring 2032'];
  for (const x of [
    'Admit Term: Fall 2029',
    'Entry Term: Autumn 2028',
    'Catalog Term: Fall 2029',
    'Expected Graduation Term: Spring 2033',
    'Issued on 15 January 2034',
    'Date Printed: January 15, 2034   Page 2 of 2',
    'Name: Summer E. Student   Date Issued: 02/14/2034',
    'Name: Example Winter   Date Issued: 02/14/2034',
    'Date of Birth: January 5, 2010',
    'Academic Session 2033-2034 Transcript',
    'Example Spring Valley University   Official Transcript   12/10/2034',
  ]) {
    it(`“${x}” leaves the rows in the term printed above them`, () => {
      assert.deepEqual(terms(around(x)), kept);
    });
  }
  it('a term line is still one: “Term: Fall 2032”, and beside a page number', () => {
    assert.deepEqual(terms(around('Term: Fall 2032')), ['fall 2031', 'fall 2031', 'fall 2032', 'fall 2032', 'spring 2032']);
    assert.deepEqual(terms(around('Fall 2032   Page 2 of 2')), ['fall 2031', 'fall 2031', 'fall 2032', 'fall 2032', 'spring 2032']);
    assert.deepEqual(terms(around('Name: Example Student   Fall 2032')), ['fall 2031', 'fall 2031', 'fall 2032', 'fall 2032', 'spring 2032']);
  });
});
