import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  GenerationError,
  balancedViolations,
  generateGrid,
  generateGrids,
  isArithmeticProgression,
  numbersKey,
  unpopularViolations,
} from '../domain/generator';
import { gridKey, isValidGrid, type Strategy } from '../domain/rules';
import { computeStats } from '../domain/stats';
import { loadSample } from './helpers';

const { draws } = loadSample();
const stats = computeStats(draws);
const past = new Set(draws.map((d) => numbersKey(d.numbers)));
const strategies: Strategy[] = ['random', 'hot', 'cold', 'balanced', 'unpopular', 'mixed'];

describe('generator', () => {
  it.each(strategies)('%s : 10 000 grilles valides, sans doublon dans la session', (strategy) => {
    const usedKeys = new Set<string>();
    const keys = new Set<string>();
    for (let i = 0; i < 10_000; i++) {
      const g = generateGrid({ strategy, count: 1, stats, history: draws, usedKeys });
      expect(isValidGrid(g)).toBe(true);
      keys.add(gridKey(g.numbers, g.stars));
      expect(g.explanation.length).toBeGreaterThanOrEqual(2);
      expect(g.explanation.length).toBeLessThanOrEqual(4);
      if (strategy === 'balanced' || strategy === 'mixed') expect(balancedViolations(g.numbers, DEFAULT_FILTERS, stats)).toEqual([]);
      if (strategy === 'unpopular') expect(unpopularViolations(g.numbers, past)).toEqual([]);
    }
    expect(keys.size).toBe(10_000);
  });

  it('random : sur 100 000 grilles, chaque numéro sort entre 9 % et 11 % des fois', () => {
    const counts = new Array(51).fill(0);
    const usedKeys = new Set<string>();
    for (let i = 0; i < 100_000; i++) {
      for (const n of generateGrid({ strategy: 'random', count: 1, usedKeys }).numbers) counts[n]++;
    }
    for (let n = 1; n <= 50; n++) {
      const pct = counts[n] / 100_000;
      expect(pct).toBeGreaterThan(0.09);
      expect(pct).toBeLessThan(0.11);
    }
  });

  it('fonctionne sans historique', () => {
    for (const strategy of strategies) {
      const g = generateGrids({ strategy, count: 10, stats: computeStats([]) });
      expect(g).toHaveLength(10);
      g.forEach((x) => expect(isValidGrid(x)).toBe(true));
    }
  });

  it('respecte favoris et exclus', () => {
    const favorites = [7, 13, 44];
    const excluded = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
    for (const strategy of strategies) {
      for (let i = 0; i < 300; i++) {
        const g = generateGrid({ strategy, count: 1, favorites, excluded, stats, history: draws });
        favorites.forEach((f) => expect(g.numbers).toContain(f));
        excluded.forEach((e) => expect(g.numbers).not.toContain(e));
        expect(isValidGrid(g)).toBe(true);
      }
    }
  });

  it('message clair si les contraintes sont impossibles', () => {
    expect(() => generateGrid({ strategy: 'random', count: 1, favorites: [1, 2, 3, 4, 5] })).toThrow(GenerationError);
    expect(() => generateGrid({ strategy: 'random', count: 1, favorites: [3], excluded: [3] })).toThrow(/favori et exclu/);
    const excluded = Array.from({ length: 46 }, (_, i) => i + 1);
    expect(() => generateGrid({ strategy: 'random', count: 1, excluded })).toThrow(/Trop de numéros exclus/);
    // 4 favoris pairs consécutifs : filtres équilibrés impossibles
    expect(() => generateGrid({ strategy: 'balanced', count: 1, favorites: [2, 4, 6, 8] })).toThrow(/10 000 essais/);
  });

  it('nombre de grilles borné à 1-10', () => {
    expect(generateGrids({ strategy: 'random', count: 50 })).toHaveLength(10);
    expect(generateGrids({ strategy: 'random', count: 0 })).toHaveLength(1);
  });

  it('filtres anti-partage', () => {
    expect(isArithmeticProgression([5, 10, 15, 20, 25])).toBe(true);
    expect(unpopularViolations([5, 10, 15, 20, 25], new Set())).toContain('dates de naissance');
    expect(unpopularViolations([32, 33, 34, 40, 45], new Set())).toContain('suite');
    expect(unpopularViolations([2, 12, 22, 40, 45], new Set())).toContain('même finale');
    expect(unpopularViolations(draws[0].numbers, past)).toContain('déjà sortie');
  });

  it('filtres désactivables', () => {
    const none = { evenOdd: false, lowHigh: false, sumRange: false, decades: false, consecutive: false };
    expect(balancedViolations([1, 2, 3, 4, 5], none, stats)).toEqual([]);
    expect(balancedViolations([1, 2, 3, 4, 5], DEFAULT_FILTERS, stats).length).toBeGreaterThan(0);
  });
});
