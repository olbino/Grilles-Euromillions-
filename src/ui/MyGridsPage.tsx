import { useState } from 'react';
import { compareToDraw } from '../domain/prizeRank';
import { type Draw, type Grid, STRATEGY_LABELS } from '../domain/rules';
import { db } from '../db/db';
import { Card, GridBalls } from './components';
import { EntryMode } from './EntryMode';
import { frDate, frWeekday } from './settings';

export function MyGridsPage({ grids, draws }: { grids: Grid[]; draws: Draw[] }) {
  const latest = draws[draws.length - 1]?.date ?? '';
  const [drawDate, setDrawDate] = useState<string>('');
  const [entry, setEntry] = useState(false);
  const date = drawDate || latest;
  const draw = draws.find((d) => d.date === date);

  if (grids.length === 0)
    return (
      <div className="page">
        <Card title="Aucune grille enregistrée">
          <p>Génère des grilles puis touche « Enregistrer » pour les retrouver ici.</p>
        </Card>
      </div>
    );

  const winners = draw ? grids.filter((g) => compareToDraw(g, draw).rank !== null).length : 0;

  return (
    <div className="page">
      <Card title="Comparer au tirage">
        {draws.length === 0 ? (
          <p className="hint">Aucun tirage importé : ajoute un tirage dans l'onglet Données pour comparer tes grilles.</p>
        ) : (
          <>
            <select value={date} onChange={(e) => setDrawDate(e.target.value)} aria-label="Tirage">
              {[...draws].reverse().slice(0, 200).map((d) => (
                <option key={d.date} value={d.date}>
                  {frWeekday(d.date)}
                </option>
              ))}
            </select>
            {draw && (
              <>
                <GridBalls numbers={draw.numbers} stars={draw.stars} small />
                <p className="hint">
                  {winners === 0 ? 'Aucune grille gagnante sur ce tirage.' : `${winners} grille${winners > 1 ? 's' : ''} gagnante${winners > 1 ? 's' : ''} sur ce tirage.`}{' '}
                  Les montants varient à chaque tirage et ne sont pas affichés.
                </p>
              </>
            )}
          </>
        )}
      </Card>

      <button className="primary big" onClick={() => setEntry(true)}>
        Mode saisie : recopier sur la FDJ
      </button>

      <ul className="grid-list">
        {grids.map((g) => {
          const m = draw ? compareToDraw(g, draw) : null;
          return (
            <li key={g.id} className={`card grid-item ${m?.rank ? 'won' : ''}`}>
              <GridBalls numbers={g.numbers} stars={g.stars} hitNumbers={m?.numbers} hitStars={m?.stars} />
              <div className="meta">
                <span>{STRATEGY_LABELS[g.strategy]}</span>
                <span>·</span>
                <span>créée le {frDate(g.createdAt)}</span>
              </div>
              {m && (
                <p className={`result ${m.rank ? 'win' : ''}`}>
                  {m.numbers.length} bon{m.numbers.length > 1 ? 's' : ''} numéro{m.numbers.length > 1 ? 's' : ''} + {m.stars.length} étoile
                  {m.stars.length > 1 ? 's' : ''} → {m.rank ? <strong>rang {m.rank} ({m.numbers.length}+{m.stars.length})</strong> : 'pas de gain'}
                </p>
              )}
              <div className="actions">
                <button
                  className="ghost danger"
                  onClick={() => {
                    if (confirm('Supprimer cette grille ?')) db.grids.delete(g.id);
                  }}
                >
                  Supprimer
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {entry && <EntryMode grids={grids} onClose={() => setEntry(false)} />}
    </div>
  );
}
