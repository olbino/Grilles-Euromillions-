// Rang de gain d'une grille pour un tirage (13 rangs, du 5+2 au 2+0).

export const PRIZE_RANKS: ReadonlyArray<{ rank: number; numbers: number; stars: number }> = [
  { rank: 1, numbers: 5, stars: 2 },
  { rank: 2, numbers: 5, stars: 1 },
  { rank: 3, numbers: 5, stars: 0 },
  { rank: 4, numbers: 4, stars: 2 },
  { rank: 5, numbers: 4, stars: 1 },
  { rank: 6, numbers: 3, stars: 2 },
  { rank: 7, numbers: 4, stars: 0 },
  { rank: 8, numbers: 2, stars: 2 },
  { rank: 9, numbers: 3, stars: 1 },
  { rank: 10, numbers: 3, stars: 0 },
  { rank: 11, numbers: 1, stars: 2 },
  { rank: 12, numbers: 2, stars: 1 },
  { rank: 13, numbers: 2, stars: 0 },
];

export interface MatchResult {
  numbers: number[];
  stars: number[];
  /** Rang de gain (1 à 13) ou null si la grille ne gagne pas. */
  rank: number | null;
}

export function prizeRank(goodNumbers: number, goodStars: number): number | null {
  return PRIZE_RANKS.find((r) => r.numbers === goodNumbers && r.stars === goodStars)?.rank ?? null;
}

export function compareToDraw(
  grid: { numbers: number[]; stars: number[] },
  draw: { numbers: number[]; stars: number[] },
): MatchResult {
  const numbers = grid.numbers.filter((n) => draw.numbers.includes(n));
  const stars = grid.stars.filter((s) => draw.stars.includes(s));
  return { numbers, stars, rank: prizeRank(numbers.length, stars.length) };
}
