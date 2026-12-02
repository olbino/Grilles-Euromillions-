import { type ReactNode, useState } from 'react';
import { NUMBER_MAX, STAR_MAX } from '../domain/rules';

export function Ball({ n, hit, small }: { n: number; hit?: boolean; small?: boolean }) {
  return <span className={`ball${hit ? ' hit' : ''}${small ? ' small' : ''}`}>{n}</span>;
}

export function Star({ n, hit, small }: { n: number; hit?: boolean; small?: boolean }) {
  return (
    <span className={`star${hit ? ' hit' : ''}${small ? ' small' : ''}`} aria-label={`étoile ${n}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" />
      </svg>
      <b>{n}</b>
    </span>
  );
}

export function GridBalls({
  numbers,
  stars,
  hitNumbers = [],
  hitStars = [],
  small,
}: {
  numbers: number[];
  stars: number[];
  hitNumbers?: number[];
  hitStars?: number[];
  small?: boolean;
}) {
  return (
    <div className="grid-balls">
      {numbers.map((n) => (
        <Ball key={n} n={n} hit={hitNumbers.includes(n)} small={small} />
      ))}
      <span className="sep" />
      {stars.map((s) => (
        <Star key={s} n={s} hit={hitStars.includes(s)} small={small} />
      ))}
    </div>
  );
}

export function Card({ title, children, aside }: { title?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card">
      {(title || aside) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Sélecteur 1-50 : un appui = favori, deux = exclu, trois = neutre. */
export function NumberPicker({
  favorites,
  excluded,
  maxFavorites,
  onChange,
}: {
  favorites: number[];
  excluded: number[];
  maxFavorites: number;
  onChange: (favorites: number[], excluded: number[]) => void;
}) {
  const [msg, setMsg] = useState('');
  const tap = (n: number) => {
    setMsg('');
    if (favorites.includes(n)) onChange(favorites.filter((x) => x !== n), [...excluded, n]);
    else if (excluded.includes(n)) onChange(favorites, excluded.filter((x) => x !== n));
    else if (favorites.length >= maxFavorites) {
      setMsg(`${maxFavorites} favoris au maximum : ${n} est exclu.`);
      onChange(favorites, [...excluded, n]);
    } else onChange([...favorites, n].sort((a, b) => a - b), excluded);
  };
  return (
    <div>
      <div className="picker">
        {Array.from({ length: NUMBER_MAX }, (_, i) => i + 1).map((n) => {
          const state = favorites.includes(n) ? 'fav' : excluded.includes(n) ? 'excl' : '';
          return (
            <button key={n} className={`pick ${state}`} onClick={() => tap(n)} aria-label={`${n}${state === 'fav' ? ' favori' : state === 'excl' ? ' exclu' : ''}`}>
              {n}
            </button>
          );
        })}
      </div>
      <p className="hint">
        Touche un numéro : 1 fois = <span className="tag fav">favori</span>, 2 fois = <span className="tag excl">exclu</span>, 3 fois = neutre.
        {msg && <strong> {msg}</strong>}
      </p>
    </div>
  );
}

export interface Bar {
  label: string;
  value: number;
  color?: string;
  title?: string;
}

/** Diagramme en barres SVG, responsive. */
export function BarChart({
  bars,
  height = 140,
  refLine,
  labelEvery = 1,
  onSelect,
  selected,
  unit = '',
}: {
  bars: Bar[];
  height?: number;
  refLine?: { value: number; label: string };
  labelEvery?: number;
  onSelect?: (index: number) => void;
  selected?: number;
  unit?: string;
}) {
  const W = 340;
  const top = 14;
  const bottom = 18;
  const max = Math.max(1, refLine?.value ?? 0, ...bars.map((b) => b.value));
  const bw = W / bars.length;
  const y = (v: number) => top + (height - top - bottom) * (1 - v / max);
  return (
    <svg className="barchart" viewBox={`0 0 ${W} ${height}`} role="img">
      {bars.map((b, i) => (
        <g key={i} onClick={onSelect ? () => onSelect(i) : undefined} style={onSelect ? { cursor: 'pointer' } : undefined}>
          <rect x={i * bw} y={top} width={bw} height={height - top - bottom} fill="transparent" />
          <rect
            x={i * bw + bw * 0.14}
            y={y(b.value)}
            width={bw * 0.72}
            height={Math.max(0, height - bottom - y(b.value))}
            rx={Math.min(3, bw * 0.2)}
            fill={b.color ?? 'var(--accent)'}
            opacity={selected !== undefined && selected !== i ? 0.45 : 1}
          >
            <title>{b.title ?? `${b.label} : ${b.value}${unit}`}</title>
          </rect>
          {bars.length <= 12 && b.value > 0 && (
            <text x={i * bw + bw / 2} y={y(b.value) - 3} className="bar-val">
              {Math.round(b.value)}
            </text>
          )}
          {(i % labelEvery === 0 || i === bars.length - 1) && (
            <text x={i === bars.length - 1 && bars.length > 12 ? W - 1 : i * bw + bw / 2} y={height - 5} className="bar-lbl" textAnchor={i === bars.length - 1 && bars.length > 12 ? 'end' : 'middle'}>
              {b.label}
            </text>
          )}
        </g>
      ))}
      {refLine && (
        <g>
          <line x1={0} x2={W} y1={y(refLine.value)} y2={y(refLine.value)} className="ref" />
          <text x={W - 2} y={y(refLine.value) - 3} className="ref-lbl">
            {refLine.label}
          </text>
        </g>
      )}
    </svg>
  );
}

export const STARS_RANGE = Array.from({ length: STAR_MAX }, (_, i) => i + 1);
