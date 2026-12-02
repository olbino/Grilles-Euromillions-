import { useCallback, useState } from 'react';
import { DEFAULT_FILTERS, type BalancedFilters } from '../domain/generator';
import type { ImportReport } from '../domain/csvImport';
import type { Strategy } from '../domain/rules';
import type { Period } from '../domain/stats';

export interface Settings {
  period: Period;
  strategy: Strategy;
  count: number;
  favorites: number[];
  excluded: number[];
  filters: BalancedFilters;
  /** Prix d'une grille en euros, saisi par l'utilisateur. */
  gridPrice: number;
  /** Budget par tirage en euros (null = pas de budget). */
  budget: number | null;
  lastImport: ImportReport[] | null;
}

const DEFAULTS: Settings = {
  period: 'all',
  strategy: 'balanced',
  count: 5,
  favorites: [],
  excluded: [],
  filters: DEFAULT_FILTERS,
  gridPrice: 2.5,
  budget: null,
  lastImport: null,
};

const KEY = 'grilles-euromillions:settings';

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULTS, ...parsed, filters: { ...DEFAULT_FILTERS, ...(parsed.filters ?? {}) } };
  } catch {
    return DEFAULTS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* stockage indisponible : on garde en mémoire */
      }
      return next;
    });
  }, []);
  return [settings, update] as const;
}

export type UpdateSettings = (patch: Partial<Settings>) => void;

export const euro = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const frDate = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const frWeekday = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
