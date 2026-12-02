// Règles Euromillions (section 2 du cahier des charges).

export const NUMBER_MIN = 1;
export const NUMBER_MAX = 50;
export const NUMBER_COUNT = 5;
export const STAR_MIN = 1;
export const STAR_MAX = 12;
export const STAR_COUNT = 2;
/** Date d'entrée en vigueur de la règle « 12 étoiles » (avant : 11 étoiles). */
export const STARS_SINCE = '2016-09-27';
/** C(50,5) × C(12,2) */
export const TOTAL_COMBINATIONS = 139_838_160;

export type Strategy = 'random' | 'hot' | 'cold' | 'balanced' | 'unpopular' | 'mixed';

export interface Draw {
  /** Date ISO AAAA-MM-JJ, clé unique. */
  date: string;
  numbers: number[];
  stars: number[];
}

export interface Grid {
  id: string;
  numbers: number[];
  stars: number[];
  strategy: Strategy;
  createdAt: string;
  explanation: string[];
  saved: boolean;
}

export const STRATEGY_LABELS: Record<Strategy, string> = {
  random: 'Hasard pur',
  hot: 'Numéros chauds',
  cold: 'Numéros en retard',
  balanced: 'Équilibrée',
  unpopular: 'Anti-partage',
  mixed: 'Mixte',
};

export const STRATEGY_DESCRIPTIONS: Record<Strategy, string> = {
  random: 'Tous les numéros ont le même poids, aucun filtre.',
  hot: 'Les numéros souvent sortis sur la période pèsent plus lourd.',
  cold: 'Les numéros absents depuis longtemps pèsent plus lourd.',
  balanced: 'Grille au profil proche des tirages réels (pairs/impairs, bas/hauts, somme…).',
  unpopular: 'Évite les combinaisons très jouées : en cas de gain, moins de risque de partager.',
  mixed: '2 numéros chauds, 2 en retard, 1 au hasard ; 1 étoile chaude, 1 en retard.',
};

function checkSet(values: unknown, count: number, min: number, max: number, label: string): string | null {
  if (!Array.isArray(values)) return `${label} manquants`;
  if (values.length !== count) return `${count} ${label} attendus, ${values.length} trouvés`;
  for (const v of values) {
    if (typeof v !== 'number' || !Number.isInteger(v)) return `${label} : valeur non entière (${String(v)})`;
    if (v < min || v > max) return `${label} : ${v} hors de la plage ${min}-${max}`;
  }
  if (new Set(values).size !== values.length) return `${label} : doublon`;
  return null;
}

/** Renvoie la liste des erreurs (vide si la combinaison est valide). */
export function validateCombination(numbers: unknown, stars: unknown, starMax = STAR_MAX): string[] {
  const errors: string[] = [];
  const a = checkSet(numbers, NUMBER_COUNT, NUMBER_MIN, NUMBER_MAX, 'numéros');
  if (a) errors.push(a);
  const b = checkSet(stars, STAR_COUNT, STAR_MIN, starMax, 'étoiles');
  if (b) errors.push(b);
  return errors;
}

export function isValidGrid(g: Pick<Grid, 'numbers' | 'stars'>): boolean {
  return (
    validateCombination(g.numbers, g.stars).length === 0 &&
    isSorted(g.numbers) &&
    isSorted(g.stars)
  );
}

function isSorted(a: number[]): boolean {
  for (let i = 1; i < a.length; i++) if (a[i - 1] >= a[i]) return false;
  return true;
}

export function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Valide un tirage historique. Avant le 27/09/2016, les étoiles allaient de 1 à 11. */
export function validateDraw(d: Draw): string[] {
  const errors: string[] = [];
  if (!isValidIsoDate(d.date)) errors.push(`date invalide (${d.date})`);
  const starMax = d.date < STARS_SINCE ? 11 : STAR_MAX;
  errors.push(...validateCombination(d.numbers, d.stars, starMax));
  return errors;
}

export const sortAsc = (a: number[]) => [...a].sort((x, y) => x - y);

export function gridKey(numbers: number[], stars: number[]): string {
  return sortAsc(numbers).join('-') + '|' + sortAsc(stars).join('-');
}

export function formatGridText(numbers: number[], stars: number[]): string {
  return `${sortAsc(numbers).join(' - ')}  ★ ${sortAsc(stars).join(' - ')}`;
}
