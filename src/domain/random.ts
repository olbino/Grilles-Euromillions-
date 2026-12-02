/** Générateur aléatoire : renvoie un réel dans [0, 1). */
export type Rng = () => number;

const buf = new Uint32Array(2);

/** Hasard cryptographique (crypto.getRandomValues), jamais Math.random. */
export const cryptoRng: Rng = () => {
  crypto.getRandomValues(buf);
  // 53 bits d'aléa : 27 + 26
  return ((buf[0] >>> 5) * 67108864 + (buf[1] >>> 6)) / 9007199254740992;
};

/** Tirage pondéré sans remise de `k` éléments. Les poids nuls ne sont jamais tirés. */
export function weightedSampleWithoutReplacement(
  items: number[],
  weights: number[],
  k: number,
  rng: Rng,
): number[] {
  const pool = items.map((v, i) => ({ v, w: Math.max(0, weights[i] ?? 0) })).filter((x) => x.w > 0);
  if (pool.length < k) throw new Error('pas assez de valeurs disponibles');
  const out: number[] = [];
  for (let n = 0; n < k; n++) {
    let total = 0;
    for (const p of pool) total += p.w;
    let r = rng() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r < 0) {
        idx = i;
        break;
      }
    }
    out.push(pool[idx].v);
    pool.splice(idx, 1);
  }
  return out;
}

export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
