import { describe, expect, it } from 'vitest';
import { isValidGrid, validateCombination, validateDraw, TOTAL_COMBINATIONS } from '../domain/rules';

describe('rules', () => {
  it('nombre de combinaisons', () => {
    const c = (n: number, k: number): number => (k === 0 ? 1 : (c(n - 1, k - 1) * n) / k);
    expect(c(50, 5) * c(12, 2)).toBe(TOTAL_COMBINATIONS);
  });
  it('accepte une grille valide', () => {
    expect(isValidGrid({ numbers: [4, 17, 23, 38, 45], stars: [3, 11] })).toBe(true);
  });
  it('refuse doublons, hors plage, mauvais compte, non trié', () => {
    expect(validateCombination([1, 1, 2, 3, 4], [1, 2])).not.toHaveLength(0);
    expect(validateCombination([0, 1, 2, 3, 4], [1, 2])).not.toHaveLength(0);
    expect(validateCombination([1, 2, 3, 4, 51], [1, 2])).not.toHaveLength(0);
    expect(validateCombination([1, 2, 3, 4], [1, 2])).not.toHaveLength(0);
    expect(validateCombination([1, 2, 3, 4, 5], [13, 2])).not.toHaveLength(0);
    expect(isValidGrid({ numbers: [5, 4, 3, 2, 1], stars: [1, 2] })).toBe(false);
  });
  it('étoile 12 refusée avant le 27/09/2016', () => {
    expect(validateDraw({ date: '2015-01-02', numbers: [1, 2, 3, 4, 5], stars: [1, 12] })).not.toHaveLength(0);
    expect(validateDraw({ date: '2016-09-27', numbers: [1, 2, 3, 4, 5], stars: [1, 12] })).toHaveLength(0);
    expect(validateDraw({ date: '2016-02-30', numbers: [1, 2, 3, 4, 5], stars: [1, 2] })).not.toHaveLength(0);
  });
});
