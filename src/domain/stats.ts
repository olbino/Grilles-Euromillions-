// Statistiques sur l'historique (section 4). Module pur, sans dépendance à l'interface.
import { type Draw, NUMBER_COUNT, NUMBER_MAX, STAR_COUNT, STAR_MAX, STARS_SINCE } from './rules';

export type Period = 'all' | '5y' | '2y' | 'last100';

export const PERIOD_LABELS: Record<Period, string> = {
  all: "Tout l'historique",
  '5y': '5 ans',
  '2y': '2 ans',
  last100: '100 derniers tirages',
};

export interface ValueStat {
  value: number;
  count: number;
  /** Fréquence observée / fréquence théorique, en % (100 = conforme à la théorie). */
  pctOfExpected: number;
  expected: number;
  /** Nombre de tirages depuis la dernière sortie (sur la période). */
  gap: number;
  lastDate: string | null;
  /** Rang par fréquence (1 = le plus fréquent). */
  rank: number;
}

export interface PairStat {
  a: number;
  b: number;
  count: number;
}

export interface SumStats {
  mean: number;
  std: number;
  min: number;
  max: number;
  /** Intervalle contenant au moins 80 % des tirages (10e – 90e centile). */
  low: number;
  high: number;
}

export interface Stats {
  period: Period;
  drawCount: number;
  starDrawCount: number;
  firstDate: string | null;
  lastDate: string | null;
  numbers: ValueStat[];
  stars: ValueStat[];
  pairs: PairStat[];
  /** Index = nombre de numéros pairs (0 à 5). */
  evenDistribution: number[];
  /** Index = nombre de numéros ≤ 25 (0 à 5). */
  lowDistribution: number[];
  /** Index = nombre de dizaines différentes (0 à 6). */
  decadesDistribution: number[];
  /** Index = longueur de la plus longue suite de numéros consécutifs (0 à 5). */
  runDistribution: number[];
  sums: number[];
  sum: SumStats | null;
}

// ——— Mesures sur une combinaison ———
export const countEven = (n: number[]) => n.filter((x) => x % 2 === 0).length;
export const countLow = (n: number[]) => n.filter((x) => x <= 25).length;
export const sumOf = (n: number[]) => n.reduce((a, b) => a + b, 0);
/** Dizaines : 1-9, 10-19, 20-29, 30-39, 40-49, 50. */
export const distinctDecades = (n: number[]) => new Set(n.map((x) => Math.floor(x / 10))).size;
export function longestRun(n: number[]): number {
  if (n.length === 0) return 0;
  const s = [...n].sort((a, b) => a - b);
  let best = 1;
  let cur = 1;
  for (let i = 1; i < s.length; i++) {
    cur = s[i] === s[i - 1] + 1 ? cur + 1 : 1;
    if (cur > best) best = cur;
  }
  return best;
}

const addDays = (iso: string, years: number) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
};

/** Tirages de la période, triés par date croissante. La période se compte depuis le dernier tirage connu. */
export function filterPeriod(draws: Draw[], period: Period): Draw[] {
  const sorted = [...draws].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0 || period === 'all') return sorted;
  if (period === 'last100') return sorted.slice(-100);
  const last = sorted[sorted.length - 1].date;
  const from = addDays(last, period === '5y' ? 5 : 2);
  return sorted.filter((d) => d.date > from);
}

function valueStats(draws: Draw[], key: 'numbers' | 'stars', max: number, perDraw: number): ValueStat[] {
  const counts = new Array(max + 1).fill(0);
  const lastIdx = new Array(max + 1).fill(-1);
  draws.forEach((d, i) => {
    for (const v of d[key]) {
      counts[v]++;
      lastIdx[v] = i;
    }
  });
  const expected = (draws.length * perDraw) / max;
  const list: ValueStat[] = [];
  for (let v = 1; v <= max; v++) {
    list.push({
      value: v,
      count: counts[v],
      expected,
      pctOfExpected: expected > 0 ? (counts[v] / expected) * 100 : 0,
      gap: lastIdx[v] < 0 ? draws.length : draws.length - 1 - lastIdx[v],
      lastDate: lastIdx[v] < 0 ? null : draws[lastIdx[v]].date,
      rank: 0,
    });
  }
  const byCount = [...list].sort((a, b) => b.count - a.count || a.value - b.value);
  byCount.forEach((s, i) => (s.rank = i + 1));
  return list;
}

function topPairs(draws: Draw[], limit = 20): PairStat[] {
  const m = new Map<number, number>();
  for (const d of draws) {
    const n = d.numbers;
    for (let i = 0; i < n.length; i++)
      for (let j = i + 1; j < n.length; j++) {
        const a = Math.min(n[i], n[j]);
        const b = Math.max(n[i], n[j]);
        const k = a * 100 + b;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
  }
  return [...m.entries()]
    .map(([k, count]) => ({ a: Math.floor(k / 100), b: k % 100, count }))
    .sort((x, y) => y.count - x.count || x.a - y.a || x.b - y.b)
    .slice(0, limit);
}

export function computeSumStats(sums: number[]): SumStats | null {
  if (sums.length === 0) return null;
  const n = sums.length;
  const mean = sumOf(sums) / n;
  const std = Math.sqrt(sums.reduce((a, s) => a + (s - mean) ** 2, 0) / n);
  const sorted = [...sums].sort((a, b) => a - b);
  return {
    mean,
    std,
    min: sorted[0],
    max: sorted[n - 1],
    low: sorted[Math.floor(0.1 * (n - 1))],
    high: sorted[Math.ceil(0.9 * (n - 1))],
  };
}

/** Intervalle « 80 % » théorique utilisé quand l'historique est vide. */
export const DEFAULT_SUM_RANGE = { low: 88, high: 167 };

export function computeStats(allDraws: Draw[], period: Period = 'all'): Stats {
  const draws = filterPeriod(allDraws, period);
  const starDraws = draws.filter((d) => d.date >= STARS_SINCE);
  const dist = (f: (n: number[]) => number, size: number) => {
    const a = new Array(size).fill(0);
    for (const d of draws) a[f(d.numbers)]++;
    return a;
  };
  const sums = draws.map((d) => sumOf(d.numbers));
  return {
    period,
    drawCount: draws.length,
    starDrawCount: starDraws.length,
    firstDate: draws[0]?.date ?? null,
    lastDate: draws[draws.length - 1]?.date ?? null,
    numbers: valueStats(draws, 'numbers', NUMBER_MAX, NUMBER_COUNT),
    stars: valueStats(starDraws, 'stars', STAR_MAX, STAR_COUNT),
    pairs: topPairs(draws),
    evenDistribution: dist(countEven, 6),
    lowDistribution: dist(countLow, 6),
    decadesDistribution: dist(distinctDecades, 7),
    runDistribution: dist(longestRun, 6),
    sums,
    sum: computeSumStats(sums),
  };
}
