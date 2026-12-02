import { describe, expect, it } from 'vitest';
import { drawsToCsv, mergeDraws, parseDrawsCsv, parseFdjDate } from '../domain/csvImport';
import { loadSample } from './helpers';

describe('csvImport', () => {
  it('formats de date', () => {
    expect(parseFdjDate('06/01/2020')).toBe('2020-01-06');
    expect(parseFdjDate('6/1/20')).toBe('2020-01-06');
    expect(parseFdjDate('20040213')).toBe('2004-02-13');
    expect(parseFdjDate('2020-01-06')).toBe('2020-01-06');
    expect(parseFdjDate('hier')).toBeNull();
  });

  it('lit le fichier exemple (colonnes FDJ, séparateur ;)', () => {
    const { draws, report } = loadSample();
    expect(report.linesRead).toBe(20);
    expect(report.imported).toBe(20);
    expect(report.skipped).toHaveLength(0);
    expect(draws[0]).toEqual({ date: '2020-01-06', numbers: [7, 8, 21, 33, 42], stars: [4, 10] });
  });

  it('détecte les colonnes par leur nom, dans le désordre, et ignore les lignes invalides', () => {
    const csv = [
      'Etoile_2;Boule_5;Boule_4;Boule_3;Boule_2;Boule_1;Etoile_1;Date_de_tirage;date_de_forclusion',
      '9;5;4;3;2;1;8;20040213;20040413',
      '9;5;4;3;2;1;8;20/02/2004;20/04/2004',
      '9;5;4;3;2;1;8;pas une date;x',
      '9;5;4;3;2;2;8;27/02/2004;x',
      '12;5;4;3;2;1;8;05/03/2004;x',
      '9;55;4;3;2;1;8;12/03/2004;x',
      '9;5;4;3;2;1;8;20/02/2004;x',
      '',
    ].join('\r\n');
    const { draws, report } = parseDrawsCsv(csv, 'old.csv');
    expect(report.linesRead).toBe(7);
    expect(report.imported).toBe(2);
    expect(report.skipped.map((s) => s.line)).toEqual([4, 5, 6, 7, 8]);
    expect(report.skipped[2].reason).toMatch(/étoiles/);
    expect(draws.map((d) => d.date)).toEqual(['2004-02-13', '2004-02-20']);
  });

  it('signale les colonnes manquantes', () => {
    const { report } = parseDrawsCsv('date;boule_1\n01/01/2020;1');
    expect(report.imported).toBe(0);
    expect(report.skipped[0].reason).toMatch(/boule_2/);
  });

  it('réimporter le même fichier ne change pas le nombre de tirages', () => {
    const { draws } = loadSample();
    const once = mergeDraws([], draws);
    const twice = mergeDraws(once, loadSample().draws);
    expect(twice).toHaveLength(20);
  });

  it("l'export se réimporte à l'identique", () => {
    const { draws } = loadSample();
    const again = parseDrawsCsv(drawsToCsv(draws)).draws;
    expect(again).toEqual(draws);
  });
});
