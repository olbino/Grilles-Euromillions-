import { describe, expect, it } from 'vitest';
import { compareToDraw, PRIZE_RANKS, prizeRank } from '../domain/prizeRank';

describe('prizeRank', () => {
  const draw = { numbers: [1, 2, 3, 4, 5], stars: [1, 2] };
  const others = [10, 11, 12, 13, 14];
  const expected: [number, number, number][] = [
    [5, 2, 1], [5, 1, 2], [5, 0, 3], [4, 2, 4], [4, 1, 5], [3, 2, 6], [4, 0, 7],
    [2, 2, 8], [3, 1, 9], [3, 0, 10], [1, 2, 11], [2, 1, 12], [2, 0, 13],
  ];
  it.each(expected)('%i bons numéros + %i étoiles → rang %i', (n, s, rank) => {
    const grid = {
      numbers: [...draw.numbers.slice(0, n), ...others.slice(0, 5 - n)],
      stars: [...draw.stars.slice(0, s), ...[11, 12].slice(0, 2 - s)],
    };
    expect(compareToDraw(grid, draw).rank).toBe(rank);
  });
  it('13 rangs', () => expect(PRIZE_RANKS).toHaveLength(13));
  it('grilles perdantes', () => {
    expect(compareToDraw({ numbers: others, stars: [11, 12] }, draw).rank).toBeNull();
    expect(prizeRank(1, 1)).toBeNull();
    expect(prizeRank(0, 2)).toBeNull();
    expect(prizeRank(1, 0)).toBeNull();
  });
});
