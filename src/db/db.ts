import Dexie, { type Table, liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import type { Draw, Grid } from '../domain/rules';
import { mergeDraws } from '../domain/csvImport';

class EuromillionsDb extends Dexie {
  draws!: Table<Draw, string>;
  grids!: Table<Grid, string>;
  constructor() {
    super('grilles-euromillions');
    this.version(1).stores({ draws: 'date', grids: 'id, createdAt' });
  }
}

export const db = new EuromillionsDb();

/** Ajoute ou remplace des tirages (clé = date : aucun doublon). Renvoie le nombre de nouveaux tirages. */
export async function upsertDraws(draws: Draw[]): Promise<number> {
  return db.transaction('rw', db.draws, async () => {
    const before = await db.draws.count();
    await db.draws.bulkPut(mergeDraws([], draws));
    return (await db.draws.count()) - before;
  });
}

export function useLive<T>(query: () => Promise<T>, initial: T, deps: unknown[] = []): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

export const useDraws = () => useLive(() => db.draws.orderBy('date').toArray(), [] as Draw[]);
export const useSavedGrids = () => useLive(() => db.grids.orderBy('createdAt').reverse().toArray(), [] as Grid[]);
