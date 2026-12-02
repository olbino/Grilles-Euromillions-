import { useState } from 'react';
import { STARS_SINCE } from '../domain/rules';
import { PERIOD_LABELS, type Period, type Stats, type ValueStat } from '../domain/stats';
import { BarChart, Card, Segmented } from './components';
import { type UpdateSettings, frDate } from './settings';

/** Couleur froid (bleu) → neutre → chaud (rouge) selon l'écart à la fréquence théorique. */
function heat(pct: number, minPct: number, maxPct: number): string {
  const lerp = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
  const cold = [47, 102, 214];
  const mid = [222, 222, 228];
  const hot = [214, 62, 52];
  let c: number[];
  if (pct >= 100) c = lerp(mid, hot, maxPct > 100 ? Math.min(1, (pct - 100) / (maxPct - 100)) : 0);
  else c = lerp(mid, cold, minPct < 100 ? Math.min(1, (100 - pct) / (100 - minPct)) : 0);
  return `rgb(${c.join(',')})`;
}

function textOn(rgb: string) {
  const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1a1a1a' : '#fff';
}

function HeatGrid({ list, kind, selected, onSelect }: { list: ValueStat[]; kind: 'n' | 's'; selected: number | null; onSelect: (v: number) => void }) {
  const pcts = list.map((s) => s.pctOfExpected);
  const min = Math.min(...pcts);
  const max = Math.max(...pcts);
  return (
    <div className={`heat ${kind === 's' ? 'stars' : ''}`}>
      {list.map((s) => {
        const bg = s.expected > 0 ? heat(s.pctOfExpected, min, max) : 'var(--surface-2)';
        return (
          <button
            key={s.value}
            className={`heat-cell ${selected === s.value ? 'sel' : ''}`}
            style={{ background: bg, color: s.expected > 0 ? textOn(bg) : undefined }}
            onClick={() => onSelect(s.value)}
            aria-label={`${kind === 's' ? 'étoile ' : ''}${s.value} : ${s.count} sorties`}
          >
            {s.value}
          </button>
        );
      })}
    </div>
  );
}

function Detail({ s, kind, drawCount }: { s: ValueStat; kind: 'n' | 's'; drawCount: number }) {
  return (
    <div className="detail">
      <div className="detail-head">
        {kind === 'n' ? <span className="ball">{s.value}</span> : <span className="star"><svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" /></svg><b>{s.value}</b></span>}
        <div>
          <strong>
            {kind === 'n' ? 'Numéro' : 'Étoile'} {s.value}
          </strong>
          <div className="muted">{s.rank}e sur {kind === 'n' ? 50 : 12} en fréquence</div>
        </div>
      </div>
      <dl className="kv">
        <dt>Sorties</dt>
        <dd>
          {s.count} sur {drawCount} tirages
        </dd>
        <dt>Par rapport à la théorie</dt>
        <dd>
          {Math.round(s.pctOfExpected)} % ({s.expected.toFixed(1)} attendues)
        </dd>
        <dt>Écart actuel</dt>
        <dd>
          {s.gap} tirage{s.gap > 1 ? 's' : ''}
        </dd>
        <dt>Dernière sortie</dt>
        <dd>{s.lastDate ? frDate(s.lastDate) : 'pas sur la période'}</dd>
      </dl>
    </div>
  );
}

const PERIODS = (Object.keys(PERIOD_LABELS) as Period[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }));

export function StatsPage({ stats, period, update }: { stats: Stats; period: Period; update: UpdateSettings }) {
  const [sel, setSel] = useState<{ kind: 'n' | 's'; v: number } | null>(null);
  const [metric, setMetric] = useState<'count' | 'gap'>('count');
  const caveat = <p className="caveat">Ces chiffres décrivent le passé et ne prédisent pas le prochain tirage.</p>;

  if (stats.drawCount === 0)
    return (
      <div className="page">
        <Segmented label="Période" value={period} options={PERIODS} onChange={(p) => update({ period: p })} />
        <Card title="Pas encore de données">
          <p>Importe l'historique des tirages (fichiers CSV de la FDJ) dans l'onglet Données pour voir les statistiques.</p>
        </Card>
        {caveat}
      </div>
    );

  const selStat = sel ? (sel.kind === 'n' ? stats.numbers : stats.stars)[sel.v - 1] : null;
  const numBars = stats.numbers.map((s) => ({ label: String(s.value), value: metric === 'count' ? s.count : s.gap }));
  const starBars = stats.stars.map((s) => ({ label: String(s.value), value: metric === 'count' ? s.count : s.gap, color: 'var(--gold)' }));
  const dist = (a: number[], color?: string) => a.map((v, i) => ({ label: String(i), value: v, color, title: `${i} : ${v} tirages` }));
  const sumBins = (() => {
    const bins = new Array(12).fill(0);
    for (const s of stats.sums) bins[Math.min(11, Math.floor((s - 15) / 20))]++;
    return bins.map((v, i) => ({ label: String(15 + i * 20), value: v, title: `${15 + i * 20}–${34 + i * 20} : ${v} tirages` }));
  })();

  return (
    <div className="page">
      <Segmented label="Période" value={period} options={PERIODS} onChange={(p) => update({ period: p })} />
      <p className="hint center">
        {stats.drawCount} tirages, du {frDate(stats.firstDate)} au {frDate(stats.lastDate)}
      </p>
      {caveat}

      <Card title="Numéros" aside={<span className="legend"><i className="lg cold" /> froid <i className="lg hot" /> chaud</span>}>
        <HeatGrid list={stats.numbers} kind="n" selected={sel?.kind === 'n' ? sel.v : null} onSelect={(v) => setSel({ kind: 'n', v })} />
        {selStat && sel?.kind === 'n' && <Detail s={selStat} kind="n" drawCount={stats.drawCount} />}
      </Card>

      <Card title="Étoiles">
        <HeatGrid list={stats.stars} kind="s" selected={sel?.kind === 's' ? sel.v : null} onSelect={(v) => setSel({ kind: 's', v })} />
        <p className="hint">
          Calculées sur {stats.starDrawCount} tirages depuis le {frDate(STARS_SINCE)} (passage à 12 étoiles).
        </p>
        {selStat && sel?.kind === 's' && <Detail s={selStat} kind="s" drawCount={stats.starDrawCount} />}
      </Card>

      <Card
        title={metric === 'count' ? 'Fréquences' : 'Écarts actuels'}
        aside={
          <Segmented
            label="Mesure"
            value={metric}
            options={[
              { value: 'count', label: 'Sorties' },
              { value: 'gap', label: 'Écarts' },
            ]}
            onChange={setMetric}
          />
        }
      >
        <BarChart
          bars={numBars}
          labelEvery={5}
          refLine={metric === 'count' ? { value: stats.numbers[0].expected, label: 'théorie' } : undefined}
          onSelect={(i) => setSel({ kind: 'n', v: i + 1 })}
          selected={sel?.kind === 'n' ? sel.v - 1 : undefined}
        />
        <BarChart
          bars={starBars}
          height={110}
          refLine={metric === 'count' && stats.starDrawCount ? { value: stats.stars[0].expected, label: 'théorie' } : undefined}
          onSelect={(i) => setSel({ kind: 's', v: i + 1 })}
          selected={sel?.kind === 's' ? sel.v - 1 : undefined}
        />
        <p className="hint">{metric === 'count' ? 'Nombre de sorties sur la période.' : 'Nombre de tirages depuis la dernière sortie.'} Touche une barre pour le détail.</p>
      </Card>

      <Card title="Répartitions">
        <h3>Nombre de numéros pairs</h3>
        <BarChart bars={dist(stats.evenDistribution)} height={110} />
        <h3>Nombre de numéros bas (≤ 25)</h3>
        <BarChart bars={dist(stats.lowDistribution)} height={110} />
        <h3>Somme des 5 numéros</h3>
        <BarChart bars={sumBins} height={110} labelEvery={2} />
        {stats.sum && (
          <p className="hint">
            Moyenne {stats.sum.mean.toFixed(1)}, écart-type {stats.sum.std.toFixed(1)}. 80 % des tirages entre <strong>{stats.sum.low}</strong> et{' '}
            <strong>{stats.sum.high}</strong>.
          </p>
        )}
        <h3>Dizaines différentes</h3>
        <BarChart bars={dist(stats.decadesDistribution).slice(1)} height={110} />
        <h3>Plus longue suite de numéros consécutifs</h3>
        <BarChart bars={dist(stats.runDistribution).slice(1)} height={110} />
      </Card>

      <Card title="Paires les plus fréquentes">
        <ol className="pairs">
          {stats.pairs.map((p) => (
            <li key={`${p.a}-${p.b}`}>
              <span className="ball small">{p.a}</span>
              <span className="ball small">{p.b}</span>
              <span className="muted">{p.count} fois</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
