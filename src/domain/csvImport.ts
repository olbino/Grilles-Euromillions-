// Import des fichiers CSV de l'historique FDJ (section 3).
import { type Draw, sortAsc, validateDraw } from './rules';

export interface SkippedLine {
  line: number;
  reason: string;
}

export interface ImportReport {
  fileName: string;
  linesRead: number;
  imported: number;
  skipped: SkippedLine[];
}

export interface ParseResult {
  draws: Draw[];
  report: ImportReport;
}

function normalizeHeader(h: string): string {
  return h
    .trim()
    .replace(/^﻿/, '')
    .replace(/^"|"$/g, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function detectSeparator(headerLine: string): string {
  const counts = [';', ',', '\t'].map((s) => [s, headerLine.split(s).length] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 1 ? counts[0][0] : ';';
}

/**
 * Convertit une date FDJ en ISO AAAA-MM-JJ.
 * Formats acceptés : JJ/MM/AAAA, JJ/MM/AA, AAAAMMJJ, AAAA-MM-JJ.
 */
export function parseFdjDate(raw: string): string | null {
  const s = raw.trim().replace(/^"|"$/g, '');
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return s;
  return null;
}

interface Columns {
  date: number;
  numbers: number[];
  stars: number[];
}

function findColumns(headers: string[]): Columns | string {
  const idx = (name: string) => headers.indexOf(name);
  let date = idx('date_de_tirage');
  if (date < 0) date = idx('date');
  if (date < 0) date = headers.findIndex((h) => h.startsWith('date') && !h.includes('forclusion'));
  const numbers = [1, 2, 3, 4, 5].map((i) => idx(`boule_${i}`));
  const stars = [1, 2].map((i) => {
    const a = idx(`etoile_${i}`);
    return a >= 0 ? a : idx(`numero_etoile_${i}`);
  });
  const missing: string[] = [];
  if (date < 0) missing.push('date');
  numbers.forEach((n, i) => n < 0 && missing.push(`boule_${i + 1}`));
  stars.forEach((n, i) => n < 0 && missing.push(`etoile_${i + 1}`));
  if (missing.length) return `colonnes introuvables : ${missing.join(', ')}`;
  return { date, numbers, stars };
}

function parseIntStrict(raw: string | undefined): number {
  const s = (raw ?? '').trim().replace(/^"|"$/g, '');
  return /^\d+$/.test(s) ? Number(s) : NaN;
}

/** Analyse le texte d'un fichier CSV. Les lignes commençant par « # » sont des commentaires. */
export function parseDrawsCsv(text: string, fileName = 'fichier.csv'): ParseResult {
  const lines = text.split(/\r?\n/);
  const report: ImportReport = { fileName, linesRead: 0, imported: 0, skipped: [] };
  const draws: Draw[] = [];

  let headerIdx = lines.findIndex((l) => l.trim() !== '' && !l.trim().startsWith('#'));
  if (headerIdx < 0) {
    report.skipped.push({ line: 0, reason: 'fichier vide' });
    return { draws, report };
  }
  const sep = detectSeparator(lines[headerIdx]);
  const headers = lines[headerIdx].split(sep).map(normalizeHeader);
  const cols = findColumns(headers);
  if (typeof cols === 'string') {
    report.skipped.push({ line: headerIdx + 1, reason: cols });
    return { draws, report };
  }

  const seen = new Set<string>();
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    report.linesRead++;
    const cells = line.split(sep);
    const date = parseFdjDate(cells[cols.date] ?? '');
    if (!date) {
      report.skipped.push({ line: i + 1, reason: `date illisible (${(cells[cols.date] ?? '').trim()})` });
      continue;
    }
    const numbers = cols.numbers.map((c) => parseIntStrict(cells[c]));
    const stars = cols.stars.map((c) => parseIntStrict(cells[c]));
    const draw: Draw = { date, numbers: sortAsc(numbers), stars: sortAsc(stars) };
    const errors = validateDraw(draw);
    if (errors.length) {
      report.skipped.push({ line: i + 1, reason: errors.join(' ; ') });
      continue;
    }
    if (seen.has(date)) {
      report.skipped.push({ line: i + 1, reason: `tirage du ${date} en double dans le fichier` });
      continue;
    }
    seen.add(date);
    draws.push(draw);
    report.imported++;
  }
  return { draws, report };
}

/** Fusionne des tirages dans un historique : la clé est la date, aucun doublon possible. */
export function mergeDraws(existing: Draw[], incoming: Draw[]): Draw[] {
  const map = new Map(existing.map((d) => [d.date, d]));
  for (const d of incoming) map.set(d.date, d);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function drawsToCsv(draws: Draw[]): string {
  const rows = ['date;boule_1;boule_2;boule_3;boule_4;boule_5;etoile_1;etoile_2'];
  for (const d of [...draws].sort((a, b) => a.date.localeCompare(b.date))) {
    const [y, m, j] = d.date.split('-');
    rows.push([`${j}/${m}/${y}`, ...d.numbers, ...d.stars].join(';'));
  }
  return rows.join('\n') + '\n';
}
