import { useEffect, useState } from 'react';
import { NUMBER_MAX, STAR_MAX, formatGridText } from '../domain/rules';
import { Ball, Star } from './components';

interface EntryGrid {
  id: string;
  numbers: number[];
  stars: number[];
}

type WakeLockSentinelLike = { release: () => Promise<void> };

/** Garde l'écran allumé pendant la saisie (si le navigateur le permet). */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock;
        if (wl && document.visibilityState === 'visible') {
          const l = await wl.request('screen');
          if (cancelled) l.release();
          else lock = l;
        }
      } catch {
        /* non supporté ou refusé : sans importance */
      }
    };
    request();
    const onVis = () => document.visibilityState === 'visible' && request();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);
}

/** Mode saisie : une grille à la fois, en grand, pour la recopier sur le site ou l'appli FDJ. */
export function EntryMode({ grids, onClose }: { grids: EntryGrid[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  useWakeLock();

  const g = grids[index];
  const isDone = done.has(g.id);
  const allDone = done.size === grids.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(grids.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [grids.length, onClose]);

  useEffect(() => setCopied(false), [index]);

  const markAndNext = () => {
    setDone((s) => new Set(s).add(g.id));
    if (index < grids.length - 1) setIndex(index + 1);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(formatGridText(g.numbers, g.stars));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="entry" role="dialog" aria-modal="true" aria-label="Mode saisie">
      <header className="entry-head">
        <button className="ghost" onClick={onClose}>✕ Fermer</button>
        <strong className="entry-count">
          Grille {index + 1} / {grids.length}
        </strong>
        <span className="entry-done">{done.size} saisie{done.size > 1 ? 's' : ''}</span>
      </header>

      <div className="entry-dots" aria-hidden="true">
        {grids.map((x, i) => (
          <button key={x.id} className={`dot ${i === index ? 'cur' : ''} ${done.has(x.id) ? 'ok' : ''}`} onClick={() => setIndex(i)} tabIndex={-1} />
        ))}
      </div>

      <div className="entry-body">
        <div className="entry-balls">
          {g.numbers.map((n) => (
            <Ball key={n} n={n} />
          ))}
        </div>
        <div className="entry-balls">
          {g.stars.map((s) => (
            <Star key={s} n={s} />
          ))}
        </div>

        <div className="slip" aria-label="Repère sur le bulletin">
          <div className="slip-nums">
            {Array.from({ length: NUMBER_MAX }, (_, i) => i + 1).map((n) => (
              <span key={n} className={g.numbers.includes(n) ? 'on' : ''}>{n}</span>
            ))}
          </div>
          <div className="slip-stars">
            {Array.from({ length: STAR_MAX }, (_, i) => i + 1).map((n) => (
              <span key={n} className={g.stars.includes(n) ? 'on' : ''}>{n}</span>
            ))}
          </div>
        </div>

        <button className="link" onClick={copy}>{copied ? '✓ Copiée' : 'Copier cette grille'}</button>
        {allDone && <p className="ok center">Toutes les grilles sont marquées comme saisies.</p>}
      </div>

      <footer className="entry-foot">
        <button className="ghost" disabled={index === 0} onClick={() => setIndex(index - 1)} aria-label="Grille précédente">
          ‹ Préc.
        </button>
        <button className={`primary ${isDone ? 'done' : ''}`} onClick={markAndNext}>
          {isDone ? '✓ Saisie' : index < grids.length - 1 ? 'Saisie ✓ · Suivante ›' : 'Saisie ✓'}
        </button>
        <button className="ghost" disabled={index === grids.length - 1} onClick={() => setIndex(index + 1)} aria-label="Grille suivante">
          Suiv. ›
        </button>
      </footer>
    </div>
  );
}
