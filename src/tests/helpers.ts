import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseDrawsCsv } from '../domain/csvImport';

export function loadSample() {
  const path = fileURLToPath(new URL('../../public/sample-draws.csv', import.meta.url));
  return parseDrawsCsv(readFileSync(path, 'utf8'), 'sample-draws.csv');
}
