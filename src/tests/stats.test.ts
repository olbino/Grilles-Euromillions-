import { describe, expect, it } from 'vitest';
import { computeStats, filterPeriod, longestRun, distinctDecades } from '../domain/stats';
import { loadSample } from './helpers';

// Valeurs attendues vérifiées à la main sur public/sample-draws.csv (20 tirages fictifs).
describe('stats sur sample-draws.csv', () => {
  const { draws } = loadSample();
  const s = computeStats(draws, 'all');

  it('compte les tirages', () => {
    expect(s.drawCount).toBe(20);
    expect(s.starDrawCount).toBe(20);
    expect(s.firstDate).toBe('2020-01-06');
    expect(s.lastDate).toBe('2020-05-18');
  });

  it('fréquences des numéros', () => {
    expect(s.numbers[32 - 1].count).toBe(5);
    expect(s.numbers[26 - 1].count).toBe(5);
    expect(s.numbers[30 - 1].count).toBe(5);
    expect(s.numbers[33 - 1].count).toBe(4);
    expect(s.numbers[11 - 1].count).toBe(0);
    // théorie : 20 × 5 / 50 = 2 sorties ; 5 sorties = 250 %
    expect(s.numbers[32 - 1].expected).toBe(2);
    expect(s.numbers[32 - 1].pctOfExpected).toBe(250);
    expect(s.numbers[26 - 1].rank).toBe(1);
    expect(s.numbers[30 - 1].rank).toBe(2);
    expect(s.numbers[32 - 1].rank).toBe(3);
    expect(s.numbers.reduce((a, n) => a + n.count, 0)).toBe(100);
  });

  it('fréquences des étoiles', () => {
    expect(s.stars[9 - 1].count).toBe(7);
    expect(s.stars[8 - 1].count).toBe(6);
    expect(s.stars[3 - 1].count).toBe(0);
    expect(s.stars[9 - 1].rank).toBe(1);
  });

  it('écarts', () => {
    expect(s.numbers[7 - 1].gap).toBe(0);
    expect(s.numbers[32 - 1].gap).toBe(1);
    expect(s.numbers[46 - 1].gap).toBe(7);
    expect(s.numbers[11 - 1].gap).toBe(20);
    expect(s.numbers[11 - 1].lastDate).toBeNull();
    expect(s.stars[4 - 1].gap).toBe(4);
  });

  it('paires', () => {
    expect(s.pairs).toHaveLength(20);
    expect(s.pairs[0]).toEqual({ a: 1, b: 29, count: 2 });
    expect(s.pairs[1]).toEqual({ a: 7, b: 21, count: 2 });
  });

  it('répartitions', () => {
    expect(s.evenDistribution).toEqual([0, 1, 7, 6, 4, 2]);
    expect(s.lowDistribution).toEqual([4, 4, 4, 5, 3, 0]);
  });

  it('sommes', () => {
    expect(s.sum!.mean).toBeCloseTo(133.65, 5);
    expect(s.sum!.min).toBe(74);
    expect(s.sum!.max).toBe(187);
    expect(s.sum!.low).toBe(80);
    expect(s.sum!.high).toBe(180);
  });

  it('périodes', () => {
    expect(filterPeriod(draws, 'last100')).toHaveLength(20);
    expect(filterPeriod(draws, '2y')).toHaveLength(20);
    expect(computeStats([], 'all').sum).toBeNull();
  });

  it('étoiles : seuls les tirages depuis le 27/09/2016 comptent', () => {
    const old = { date: '2015-01-02', numbers: [1, 2, 3, 4, 5], stars: [9, 11] };
    const st = computeStats([old, ...draws]);
    expect(st.drawCount).toBe(21);
    expect(st.starDrawCount).toBe(20);
    expect(st.stars[9 - 1].count).toBe(7);
    expect(st.numbers[1 - 1].count).toBe(4);
  });

  it('mesures', () => {
    expect(longestRun([1, 2, 3, 10, 20])).toBe(3);
    expect(longestRun([1, 3, 5, 7, 9])).toBe(1);
    expect(distinctDecades([1, 9, 10, 49, 50])).toBe(4);
  });
});
