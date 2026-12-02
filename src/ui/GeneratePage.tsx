import { useRef, useState } from 'react';
import {
  FILTER_LABELS,
  GenerationError,
  MAX_FAVORITES,
  MAX_GRIDS,
  generateGrid,
  generateGrids,
  sumRangeOf,
  type BalancedFilters,
} from '../domain/generator';
import { type Draw, type Grid, type Strategy, STRATEGY_DESCRIPTIONS, STRATEGY_LABELS, formatGridText, gridKey } from '../domain/rules';
import { PERIOD_LABELS, type Stats } from '../domain/stats';
import { db } from '../db/db';
import { Card, GridBalls, NumberPicker } from './components';
import { EntryMode } from './EntryMode';
import { type Settings, type UpdateSettings, euro } from './settings';

const STRATEGIES = Object.keys(STRATEGY_LABELS) as Strategy[];

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function GeneratePage({
  settings,
  update,
  stats,
  draws,
  savedKeys,
}: {
  settings: Settings;
  update: UpdateSettings;
  stats: Stats;
  draws: Draw[];
  savedKeys: Set<string>;
}) {
  const [grids, setGrids] = useState<Grid[]>([]);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [entry, setEntry] = useState(false);
  const usedKeys = useRef(new Set<string>());
  const needsData = (settings.strategy === 'hot' || settings.strategy === 'cold' || settings.strategy === 'mixed') && stats.drawCount === 0;

  const flash = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 1800);
  };

  const baseOptions = () => ({
    strategy: settings.strategy,
    favorites: settings.favorites,
    excluded: settings.excluded,
    filters: settings.filters,
    stats,
    history: draws,
    usedKeys: usedKeys.current,
  });

  const run = (fn: () => void) => {
    setError('');
    try {
      fn();
    } catch (e) {
      setError(e instanceof GenerationError ? e.message : `Erreur inattendue : ${(e as Error).message}`);
    }
  };

  const generateAll = () => run(() => setGrids(generateGrids({ ...baseOptions(), count: settings.count })));
  const regenerateOne = (i: number) =>
    run(() => {
      const g = generateGrid({ ...baseOptions(), count: 1 });
      setGrids((list) => list.map((x, j) => (j === i ? g : x)));
    });

  const save = async (g: Grid) => {
    await db.grids.put({ ...g, saved: true });
    flash('Grille enregistrée');
  };

  const cost = grids.length * settings.gridPrice;
  const overBudget = settings.budget !== null && settings.budget > 0 && cost > settings.budget;
  const sr = sumRangeOf(stats);

  return (
    <div className="page">
      <Card title="Stratégie">
        <div className="strategies">
          {STRATEGIES.map((s) => (
            <button key={s} className={`strategy ${settings.strategy === s ? 'on' : ''}`} onClick={() => update({ strategy: s })}>
              <strong>{STRATEGY_LABELS[s]}</strong>
              <span>{STRATEGY_DESCRIPTIONS[s]}</span>
            </button>
          ))}
        </div>
        {needsData && (
          <p className="notice">Aucun tirage importé : cette stratégie tirera au hasard. Importe l'historique dans l'onglet Données.</p>
        )}
        <div className="row count-row">
          <label htmlFor="count">Nombre de grilles</label>
          <div className="stepper">
            <button onClick={() => update({ count: Math.max(1, settings.count - 1) })} aria-label="moins">−</button>
            <output id="count">{settings.count}</output>
            <button onClick={() => update({ count: Math.min(MAX_GRIDS, settings.count + 1) })} aria-label="plus">+</button>
          </div>
        </div>
        <details className="sub">
          <summary>
            Favoris et exclus
            {(settings.favorites.length > 0 || settings.excluded.length > 0) && (
              <span className="badge">
                {settings.favorites.length} fav. · {settings.excluded.length} excl.
              </span>
            )}
          </summary>
          <NumberPicker
            favorites={settings.favorites}
            excluded={settings.excluded}
            maxFavorites={MAX_FAVORITES}
            onChange={(favorites, excluded) => update({ favorites, excluded })}
          />
          {(settings.favorites.length > 0 || settings.excluded.length > 0) && (
            <button className="link" onClick={() => update({ favorites: [], excluded: [] })}>
              Tout effacer
            </button>
          )}
        </details>
        <button className="primary big" onClick={generateAll}>
          Générer {settings.count} grille{settings.count > 1 ? 's' : ''}
        </button>
        <p className="hint center">
          Période des statistiques : {PERIOD_LABELS[settings.period]} ({stats.drawCount} tirages)
        </p>
      </Card>

      {error && <p className="error" role="alert">{error}</p>}

      {grids.length > 0 && (
        <Card
          title={`${grids.length} grille${grids.length > 1 ? 's' : ''}`}
          aside={
            <button
              className="ghost"
              onClick={async () => flash((await copy(grids.map((g) => formatGridText(g.numbers, g.stars)).join('\n'))) ? 'Grilles copiées' : 'Copie impossible')}
            >
              Tout copier
            </button>
          }
        >
          <ul className="grid-list">
            {grids.map((g, i) => {
              const saved = savedKeys.has(gridKey(g.numbers, g.stars));
              return (
                <li key={g.id} className="grid-item">
                  <GridBalls numbers={g.numbers} stars={g.stars} />
                  <ul className="explain">
                    {g.explanation.map((e, k) => (
                      <li key={k}>{e}</li>
                    ))}
                  </ul>
                  <div className="actions">
                    <button className="ghost" onClick={() => regenerateOne(i)}>↻ Regénérer</button>
                    <button className="ghost" disabled={saved} onClick={() => save(g)}>
                      {saved ? '✓ Enregistrée' : 'Enregistrer'}
                    </button>
                    <button className="ghost" onClick={async () => flash((await copy(formatGridText(g.numbers, g.stars))) ? 'Grille copiée' : 'Copie impossible')}>
                      Copier
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <button className="primary entry-mode-btn" onClick={() => setEntry(true)}>
            Mode saisie : recopier sur la FDJ
          </button>
          <p className={`cost ${overBudget ? 'over' : ''}`}>
            Coût : {grids.length} × {euro(settings.gridPrice)} = <strong>{euro(cost)}</strong>
            {overBudget && <> — dépasse ton budget de {euro(settings.budget!)} par tirage.</>}
          </p>
        </Card>
      )}

      <details className="card settings">
        <summary>Réglages</summary>
        <h3>Filtres « équilibrée » (aussi utilisés par « mixte »)</h3>
        {(Object.keys(FILTER_LABELS) as (keyof BalancedFilters)[]).map((k) => (
          <label key={k} className="check">
            <input
              type="checkbox"
              checked={settings.filters[k]}
              onChange={(e) => update({ filters: { ...settings.filters, [k]: e.target.checked } })}
            />
            {FILTER_LABELS[k]}
            {k === 'sumRange' && <span className="muted"> ({sr.low}–{sr.high})</span>}
          </label>
        ))}
        <h3>Budget</h3>
        <div className="row">
          <label htmlFor="price">Prix d'une grille (€)</label>
          <input
            id="price"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.1"
            value={settings.gridPrice}
            onChange={(e) => update({ gridPrice: Math.max(0, Number(e.target.value) || 0) })}
          />
        </div>
        <div className="row">
          <label htmlFor="budget">Budget par tirage (€, optionnel)</label>
          <input
            id="budget"
            type="number"
            inputMode="decimal"
            min="0"
            step="1"
            placeholder="aucun"
            value={settings.budget ?? ''}
            onChange={(e) => update({ budget: e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0) })}
          />
        </div>
      </details>

      <p className="banner">Chaque grille a exactement la même chance de gagner. Joue pour le plaisir.</p>
      {toast && <div className="toast" role="status">{toast}</div>}
      {entry && grids.length > 0 && <EntryMode grids={grids} onClose={() => setEntry(false)} />}
    </div>
  );
}
