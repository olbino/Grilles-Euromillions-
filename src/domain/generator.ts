// Moteur de génération et stratégies (section 5).
import {
  type Draw,
  type Grid,
  type Strategy,
  NUMBER_COUNT,
  NUMBER_MAX,
  STAR_COUNT,
  STAR_MAX,
  gridKey,
  sortAsc,
} from './rules';
import { type Rng, cryptoRng, uuid, weightedSampleWithoutReplacement } from './random';
import {
  DEFAULT_SUM_RANGE,
  type Stats,
  countEven,
  countLow,
  distinctDecades,
  longestRun,
  sumOf,
} from './stats';

export const MAX_TRIES = 10_000;
export const MAX_GRIDS = 10;
export const MAX_FAVORITES = 4;

export interface BalancedFilters {
  evenOdd: boolean;
  lowHigh: boolean;
  sumRange: boolean;
  decades: boolean;
  consecutive: boolean;
}

export const DEFAULT_FILTERS: BalancedFilters = {
  evenOdd: true,
  lowHigh: true,
  sumRange: true,
  decades: true,
  consecutive: true,
};

export const FILTER_LABELS: Record<keyof BalancedFilters, string> = {
  evenOdd: '2 ou 3 numéros pairs',
  lowHigh: '2 ou 3 numéros ≤ 25',
  sumRange: 'Somme dans la zone des 80 % des tirages',
  decades: 'Au moins 3 dizaines différentes',
  consecutive: 'Au plus 2 numéros consécutifs',
};

export interface GenerateOptions {
  strategy: Strategy;
  count: number;
  favorites?: number[];
  excluded?: number[];
  filters?: BalancedFilters;
  /** Statistiques de la période choisie (poids « chauds » / « en retard », intervalle des sommes). */
  stats?: Stats | null;
  /** Historique complet (filtre anti-partage « jamais sorti »). */
  history?: Draw[];
  rng?: Rng;
  /** Clés des grilles déjà produites dans la session : jamais de doublon. */
  usedKeys?: Set<string>;
  now?: () => Date;
}

export class GenerationError extends Error {}

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

// ——— Filtres ———
export function sumRangeOf(stats?: Stats | null) {
  return stats?.sum ? { low: stats.sum.low, high: stats.sum.high } : DEFAULT_SUM_RANGE;
}

export function balancedViolations(numbers: number[], filters: BalancedFilters, stats?: Stats | null): string[] {
  const v: string[] = [];
  const even = countEven(numbers);
  const low = countLow(numbers);
  const s = sumOf(numbers);
  const r = sumRangeOf(stats);
  if (filters.evenOdd && (even < 2 || even > 3)) v.push('pairs/impairs');
  if (filters.lowHigh && (low < 2 || low > 3)) v.push('bas/hauts');
  if (filters.sumRange && (s < r.low || s > r.high)) v.push('somme');
  if (filters.decades && distinctDecades(numbers) < 3) v.push('dizaines');
  if (filters.consecutive && longestRun(numbers) > 2) v.push('suite');
  return v;
}

export function isArithmeticProgression(numbers: number[]): boolean {
  const s = sortAsc(numbers);
  const step = s[1] - s[0];
  for (let i = 2; i < s.length; i++) if (s[i] - s[i - 1] !== step) return false;
  return true;
}

export function maxSameLastDigit(numbers: number[]): number {
  const c = new Array(10).fill(0);
  for (const n of numbers) c[n % 10]++;
  return Math.max(...c);
}

export const numbersKey = (numbers: number[]) => sortAsc(numbers).join('-');

export function unpopularViolations(numbers: number[], pastNumbers: Set<string>): string[] {
  const v: string[] = [];
  if (numbers.filter((n) => n > 31).length < 2) v.push('dates de naissance');
  if (longestRun(numbers) >= 3) v.push('suite');
  if (isArithmeticProgression(numbers)) v.push('progression');
  if (maxSameLastDigit(numbers) > 2) v.push('même finale');
  if (pastNumbers.has(numbersKey(numbers))) v.push('déjà sortie');
  return v;
}

// ——— Poids ———
function hasData(stats: Stats | null | undefined, kind: 'numbers' | 'stars') {
  return !!stats && (kind === 'numbers' ? stats.drawCount : stats.starDrawCount) > 0;
}

function weightsFor(mode: 'uniform' | 'hot' | 'cold', kind: 'numbers' | 'stars', stats?: Stats | null): number[] {
  const max = kind === 'numbers' ? NUMBER_MAX : STAR_MAX;
  if (mode === 'uniform' || !hasData(stats, kind)) return new Array(max).fill(1);
  const list = stats![kind];
  return list.map((s) => (mode === 'hot' ? Math.max(s.count, 0.5) : s.gap + 1));
}

/** Les `n` meilleures valeurs selon le mode (top fréquences ou top écarts), hors valeurs interdites. */
function topValues(mode: 'hot' | 'cold', kind: 'numbers' | 'stars', n: number, forbidden: Set<number>, stats?: Stats | null) {
  const max = kind === 'numbers' ? NUMBER_MAX : STAR_MAX;
  if (!hasData(stats, kind)) return range(max).filter((v) => !forbidden.has(v));
  return [...stats![kind]]
    .filter((s) => !forbidden.has(s.value))
    .sort((a, b) => (mode === 'hot' ? b.count - a.count : b.gap - a.gap) || a.value - b.value)
    .slice(0, n)
    .map((s) => s.value);
}

function pick(values: number[], weights: number[], k: number, forbidden: Set<number>, rng: Rng): number[] {
  const w = values.map((v, i) => (forbidden.has(v) ? 0 : weights[i]));
  return weightedSampleWithoutReplacement(values, w, k, rng);
}

interface Candidate {
  numbers: number[];
  stars: number[];
  hotPicks?: number[];
  coldPicks?: number[];
  hotStar?: number;
  coldStar?: number;
}

function drawCandidate(o: Required<Pick<GenerateOptions, 'strategy' | 'rng'>> & GenerateOptions, favorites: number[], excluded: Set<number>): Candidate {
  const { strategy, stats, rng } = o;
  const nums = range(NUMBER_MAX);
  const stars = range(STAR_MAX);
  const forbidden = new Set<number>([...excluded, ...favorites]);
  const remaining = NUMBER_COUNT - favorites.length;

  if (strategy === 'mixed') {
    const plan = (['hot', 'hot', 'cold', 'cold', 'random'] as const).slice(0, remaining);
    const chosen: number[] = [];
    const hotPicks: number[] = [];
    const coldPicks: number[] = [];
    for (const slot of plan) {
      const taken = new Set([...forbidden, ...chosen]);
      let v: number;
      if (slot === 'random') {
        v = pick(nums, new Array(NUMBER_MAX).fill(1), 1, taken, rng)[0];
      } else {
        let pool = topValues(slot, 'numbers', 10, taken, stats);
        if (pool.length === 0) pool = nums.filter((x) => !taken.has(x));
        const all = weightsFor(slot, 'numbers', stats);
        v = pick(pool, pool.map((x) => all[x - 1]), 1, taken, rng)[0];
        (slot === 'hot' ? hotPicks : coldPicks).push(v);
      }
      chosen.push(v);
    }
    const hotStarPool = topValues('hot', 'stars', 4, new Set(), stats);
    const hotStar = pick(hotStarPool, hotStarPool.map(() => 1), 1, new Set(), rng)[0];
    let coldStarPool = topValues('cold', 'stars', 4, new Set([hotStar]), stats);
    if (coldStarPool.length === 0) coldStarPool = stars.filter((s) => s !== hotStar);
    const coldStar = pick(coldStarPool, coldStarPool.map(() => 1), 1, new Set(), rng)[0];
    return {
      numbers: sortAsc([...favorites, ...chosen]),
      stars: sortAsc([hotStar, coldStar]),
      hotPicks,
      coldPicks,
      hotStar,
      coldStar,
    };
  }

  const mode = strategy === 'hot' ? 'hot' : strategy === 'cold' ? 'cold' : 'uniform';
  const chosen = pick(nums, weightsFor(mode, 'numbers', stats), remaining, forbidden, rng);
  const st = pick(stars, weightsFor(mode, 'stars', stats), STAR_COUNT, new Set(), rng);
  return { numbers: sortAsc([...favorites, ...chosen]), stars: sortAsc(st) };
}

// ——— Explications ———
const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`);

function explain(c: Candidate, o: GenerateOptions, favorites: number[]): string[] {
  const { strategy, stats } = o;
  const lines: string[] = [];
  const numStat = (v: number) => stats?.numbers[v - 1];
  const starStat = (v: number) => stats?.stars[v - 1];
  const dataN = hasData(stats, 'numbers');
  const dataS = hasData(stats, 'stars');
  const even = countEven(c.numbers);
  const s = sumOf(c.numbers);
  const r = sumRangeOf(stats);
  const sumLine = `somme ${s}${s >= r.low && s <= r.high ? ', dans la zone courante' : ', hors de la zone courante'} (${r.low}-${r.high})`;

  if (favorites.length) lines.push(`Favoris imposés : ${favorites.join(', ')}`);

  switch (strategy) {
    case 'random':
      lines.push('Tirage uniforme : chaque numéro avait la même chance');
      lines.push(`${5 - even} impairs / ${even} pairs, ${sumLine}`);
      break;
    case 'hot': {
      if (!dataN) {
        lines.push("Pas d'historique : tirage uniforme");
        break;
      }
      const best = c.numbers.filter((n) => !favorites.includes(n)).map((n) => numStat(n)!).sort((a, b) => a.rank - b.rank);
      for (const b of best.slice(0, 2)) lines.push(`${b.value} : sorti ${b.count} fois, ${ordinal(b.rank)} plus fréquent`);
      if (dataS) {
        const bs = c.stars.map((v) => starStat(v)!).sort((a, b) => a.rank - b.rank)[0];
        lines.push(`★ ${bs.value} : sortie ${bs.count} fois, ${ordinal(bs.rank)} étoile la plus fréquente`);
      }
      break;
    }
    case 'cold': {
      if (!dataN) {
        lines.push("Pas d'historique : tirage uniforme");
        break;
      }
      const best = c.numbers.filter((n) => !favorites.includes(n)).map((n) => numStat(n)!).sort((a, b) => b.gap - a.gap);
      for (const b of best.slice(0, 2)) lines.push(`${b.value} : absent depuis ${b.gap} tirage${b.gap > 1 ? 's' : ''}`);
      if (dataS) {
        const bs = c.stars.map((v) => starStat(v)!).sort((a, b) => b.gap - a.gap)[0];
        lines.push(`★ ${bs.value} : absente depuis ${bs.gap} tirage${bs.gap > 1 ? 's' : ''}`);
      }
      break;
    }
    case 'balanced':
      lines.push(`${5 - even} impairs / ${even} pairs, ${countLow(c.numbers)} bas (≤ 25) / ${5 - countLow(c.numbers)} hauts`);
      lines.push(sumLine);
      lines.push(`${distinctDecades(c.numbers)} dizaines différentes, ${longestRun(c.numbers) > 1 ? 'au plus 2 numéros qui se suivent' : 'aucun numéro consécutif'}`);
      break;
    case 'unpopular': {
      const high = c.numbers.filter((n) => n > 31).length;
      lines.push(`${high} numéros > 31 : s'éloigne des grilles « dates de naissance »`);
      lines.push('Ni suite, ni progression régulière, au plus 2 numéros de même finale');
      lines.push(o.history?.length ? 'Combinaison jamais sortie dans l’historique' : 'Moins de risque de partage, pas plus de chances de gagner');
      break;
    }
    case 'mixed': {
      const parts: string[] = [];
      if (c.hotPicks?.length) parts.push(`chauds : ${sortAsc(c.hotPicks).join(', ')}`);
      if (c.coldPicks?.length) parts.push(`en retard : ${sortAsc(c.coldPicks).join(', ')}`);
      if (parts.length) lines.push(parts.join(' · ').replace(/^./, (x) => x.toUpperCase()));
      if (c.hotStar !== undefined) lines.push(`★ chaude ${c.hotStar}, ★ en retard ${c.coldStar}`);
      if (!dataN) lines.push("Pas d'historique : chauds et retards tirés au hasard");
      else lines.push(`${5 - even} impairs / ${even} pairs, ${sumLine}`);
      break;
    }
  }
  return lines.slice(0, 4);
}

// ——— Moteur ———
function checkOptions(o: GenerateOptions): { favorites: number[]; excluded: Set<number> } {
  const favorites = sortAsc([...new Set(o.favorites ?? [])]);
  const excluded = new Set(o.excluded ?? []);
  for (const v of [...favorites, ...excluded])
    if (!Number.isInteger(v) || v < 1 || v > NUMBER_MAX) throw new GenerationError(`Numéro ${v} invalide : choisis entre 1 et ${NUMBER_MAX}.`);
  if (favorites.length > MAX_FAVORITES) throw new GenerationError(`Au plus ${MAX_FAVORITES} numéros favoris.`);
  const clash = favorites.filter((f) => excluded.has(f));
  if (clash.length) throw new GenerationError(`Le numéro ${clash.join(', ')} est à la fois favori et exclu.`);
  const free = NUMBER_MAX - excluded.size - favorites.length;
  if (free < NUMBER_COUNT - favorites.length)
    throw new GenerationError('Trop de numéros exclus : il ne reste pas assez de numéros pour compléter la grille.');
  return { favorites, excluded };
}

/** Génère une grille valide et inédite, ou lève une GenerationError. */
export function generateGrid(options: GenerateOptions): Grid {
  const o = { ...options, rng: options.rng ?? cryptoRng };
  const { favorites, excluded } = checkOptions(o);
  const used = o.usedKeys ?? new Set<string>();
  const filters = o.filters ?? DEFAULT_FILTERS;
  const past = new Set((o.history ?? []).map((d) => numbersKey(d.numbers)));

  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const c = drawCandidate(o, favorites, excluded);
    const key = gridKey(c.numbers, c.stars);
    if (used.has(key)) continue;
    if ((o.strategy === 'balanced' || o.strategy === 'mixed') && balancedViolations(c.numbers, filters, o.stats).length) continue;
    if (o.strategy === 'unpopular' && unpopularViolations(c.numbers, past).length) continue;
    used.add(key);
    return {
      id: uuid(),
      numbers: c.numbers,
      stars: c.stars,
      strategy: o.strategy,
      createdAt: (o.now ?? (() => new Date()))().toISOString(),
      explanation: explain(c, o, favorites),
      saved: false,
    };
  }
  throw new GenerationError(
    `Aucune grille ne respecte toutes les contraintes après ${String(MAX_TRIES).replace(/\B(?=(\d{3})+$)/g, ' ')} essais. ` +
      'Retire des favoris ou des exclus, ou désactive des filtres dans les réglages.',
  );
}

export function generateGrids(options: GenerateOptions): Grid[] {
  const count = Math.max(1, Math.min(MAX_GRIDS, Math.floor(options.count)));
  const usedKeys = options.usedKeys ?? new Set<string>();
  const out: Grid[] = [];
  for (let i = 0; i < count; i++) out.push(generateGrid({ ...options, usedKeys }));
  return out;
}
