import { useMemo, useState } from 'react';
import { gridKey } from '../domain/rules';
import { computeStats } from '../domain/stats';
import { useDraws, useSavedGrids } from '../db/db';
import { DataPage } from './DataPage';
import { GeneratePage } from './GeneratePage';
import { MyGridsPage } from './MyGridsPage';
import { StatsPage } from './StatsPage';
import { useSettings } from './settings';

type Tab = 'generate' | 'stats' | 'grids' | 'data';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'generate', label: 'Générer', icon: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6' },
  { id: 'stats', label: 'Statistiques', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { id: 'grids', label: 'Mes grilles', icon: 'M4 4h16v16H4zM4 10h16M10 4v16' },
  { id: 'data', label: 'Données', icon: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' },
];

const TITLES: Record<Tab, string> = { generate: 'Générer des grilles', stats: 'Statistiques', grids: 'Mes grilles', data: 'Données' };

function About({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="À savoir" onClick={(e) => e.stopPropagation()}>
        <h2>À savoir avant de jouer</h2>
        <p>
          <strong>Chaque tirage est indépendant :</strong> les boules n'ont pas de mémoire. Aucune statistique ne change la probabilité de gagner,
          qui reste de <strong>1 sur 139 838 160</strong> pour le jackpot, quelle que soit la grille. Les statistiques servent à jouer de façon
          raisonnée et ludique, pas à gagner plus souvent.
        </p>
        <p>
          <strong>Le seul levier réel :</strong> éviter les combinaisons que beaucoup de joueurs choisissent (dates de naissance, suites, motifs sur
          le bulletin). Cela ne fait pas gagner plus souvent, mais en cas de gain, le risque de partager le lot est plus faible. C'est la stratégie
          « Anti-partage ».
        </p>
        <p className="hint">
          Besoin d'aide ? <a href="https://www.joueurs-info-service.fr" target="_blank" rel="noreferrer">joueurs-info-service.fr</a>
        </p>
        <button className="primary" onClick={onClose}>
          J'ai compris
        </button>
      </div>
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>('generate');
  const [settings, update] = useSettings();
  const [about, setAbout] = useState(() => {
    try {
      return localStorage.getItem('grilles-euromillions:about-seen') !== '1';
    } catch {
      return true;
    }
  });
  const draws = useDraws();
  const grids = useSavedGrids();
  const stats = useMemo(() => computeStats(draws, settings.period), [draws, settings.period]);
  const savedKeys = useMemo(() => new Set(grids.map((g) => gridKey(g.numbers, g.stars))), [grids]);

  const closeAbout = () => {
    setAbout(false);
    try {
      localStorage.setItem('grilles-euromillions:about-seen', '1');
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1>{TITLES[tab]}</h1>
        <button className="icon-btn" onClick={() => setAbout(true)} aria-label="À savoir">
          i
        </button>
      </header>
      <main>
        {tab === 'generate' && <GeneratePage settings={settings} update={update} stats={stats} draws={draws} savedKeys={savedKeys} />}
        {tab === 'stats' && <StatsPage stats={stats} period={settings.period} update={update} />}
        {tab === 'grids' && <MyGridsPage grids={grids} draws={draws} />}
        {tab === 'data' && <DataPage draws={draws} settings={settings} update={update} />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); window.scrollTo(0, 0); }} aria-current={tab === t.id ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            <span>
              {t.label}
              {t.id === 'grids' && grids.length > 0 && <em className="count">{grids.length}</em>}
            </span>
          </button>
        ))}
      </nav>
      {about && <About onClose={closeAbout} />}
    </div>
  );
}
