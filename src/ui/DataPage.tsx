import { useState } from 'react';
import { drawsToCsv, parseDrawsCsv, type ImportReport } from '../domain/csvImport';
import { type Draw, sortAsc, validateDraw } from '../domain/rules';
import { db, upsertDraws } from '../db/db';
import { Card } from './components';
import { type Settings, type UpdateSettings, frDate } from './settings';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ReportView({ reports }: { reports: ImportReport[] }) {
  return (
    <div className="reports">
      {reports.map((r, i) => (
        <details key={i} className="report" open={r.skipped.length > 0 && r.skipped.length <= 10}>
          <summary>
            <strong>{r.fileName}</strong> : {r.linesRead} lignes lues, {r.imported} importées, {r.skipped.length} ignorée{r.skipped.length > 1 ? 's' : ''}
          </summary>
          {r.skipped.length > 0 && (
            <ul>
              {r.skipped.slice(0, 100).map((s, k) => (
                <li key={k}>
                  {s.line > 0 ? `Ligne ${s.line} : ` : ''}
                  {s.reason}
                </li>
              ))}
              {r.skipped.length > 100 && <li>… et {r.skipped.length - 100} autres</li>}
            </ul>
          )}
        </details>
      ))}
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function ManualEntry() {
  const [date, setDate] = useState(today());
  const [nums, setNums] = useState<string[]>(['', '', '', '', '']);
  const [stars, setStars] = useState<string[]>(['', '']);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const draw: Draw = { date, numbers: sortAsc(nums.map(Number)), stars: sortAsc(stars.map(Number)) };
    const errors = [...nums, ...stars].some((x) => x.trim() === '') ? ['remplis les 5 numéros et les 2 étoiles'] : validateDraw(draw);
    if (errors.length) {
      setMsg({ ok: false, text: `Tirage invalide : ${errors.join(' ; ')}.` });
      return;
    }
    const exists = await db.draws.get(date);
    await db.draws.put(draw);
    setMsg({ ok: true, text: exists ? `Tirage du ${frDate(date)} remplacé.` : `Tirage du ${frDate(date)} ajouté.` });
    setNums(['', '', '', '', '']);
    setStars(['', '']);
  };

  const field = (arr: string[], set: (a: string[]) => void, i: number, max: number, star?: boolean) => (
    <input
      key={i}
      className={star ? 'num star-in' : 'num'}
      type="number"
      inputMode="numeric"
      min={1}
      max={max}
      value={arr[i]}
      aria-label={star ? `étoile ${i + 1}` : `numéro ${i + 1}`}
      onChange={(e) => set(arr.map((x, j) => (j === i ? e.target.value : x)))}
    />
  );

  return (
    <form onSubmit={submit} className="manual">
      <div className="row">
        <label htmlFor="d">Date du tirage</label>
        <input id="d" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </div>
      <div className="nums">
        {nums.map((_, i) => field(nums, setNums, i, 50))}
        <span className="sep" />
        {stars.map((_, i) => field(stars, setStars, i, 12, true))}
      </div>
      <button className="primary" type="submit">Ajouter le tirage</button>
      {msg && <p className={msg.ok ? 'ok' : 'error'}>{msg.text}</p>}
    </form>
  );
}

export function DataPage({ draws, settings, update }: { draws: Draw[]; settings: Settings; update: UpdateSettings }) {
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');

  const importFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setInfo('');
    const reports: ImportReport[] = [];
    const all: Draw[] = [];
    for (const f of Array.from(files)) {
      const buf = await f.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf);
      const { draws: d, report } = parseDrawsCsv(text, f.name);
      reports.push(report);
      all.push(...d);
    }
    const added = await upsertDraws(all);
    update({ lastImport: reports });
    setInfo(`${added} nouveau${added > 1 ? 'x' : ''} tirage${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} (${all.length - added} déjà connu${all.length - added > 1 ? 's' : ''}).`);
    setBusy(false);
  };

  const loadSample = async () => {
    if (!confirm("Charger 20 tirages FICTIFS (datés de lundis 2020, jour sans tirage) pour essayer l'appli ?")) return;
    const text = await (await fetch('./sample-draws.csv')).text();
    const { draws: d, report } = parseDrawsCsv(text, 'sample-draws.csv (fictif)');
    const added = await upsertDraws(d);
    update({ lastImport: [report] });
    setInfo(`${added} tirages fictifs ajoutés. Pense à tout effacer avant d'importer les vrais.`);
  };

  const clearAll = async () => {
    if (!confirm(`Effacer les ${draws.length} tirages et toutes les grilles enregistrées ? Cette action est définitive.`)) return;
    if (!confirm('Vraiment tout effacer ?')) return;
    await db.draws.clear();
    await db.grids.clear();
    update({ lastImport: null });
    setInfo('Tout a été effacé.');
  };

  return (
    <div className="page">
      <Card title="Historique">
        <dl className="kv big">
          <dt>Tirages</dt>
          <dd>{draws.length}</dd>
          <dt>Premier</dt>
          <dd>{frDate(draws[0]?.date)}</dd>
          <dt>Dernier</dt>
          <dd>{frDate(draws[draws.length - 1]?.date)}</dd>
        </dl>
      </Card>

      <Card title="Importer des CSV FDJ">
        <p className="hint">
          Télécharge les fichiers d'historique Euromillions sur fdj.fr (page « historique des résultats »), décompresse-les puis choisis un ou
          plusieurs fichiers. Réimporter un fichier ne crée pas de doublon.
        </p>
        <label className={`primary file ${busy ? 'disabled' : ''}`}>
          {busy ? 'Import en cours…' : 'Choisir des fichiers CSV'}
          <input type="file" accept=".csv,text/csv" multiple disabled={busy} onChange={(e) => { importFiles(e.target.files); e.target.value = ''; }} />
        </label>
        {info && <p className="ok">{info}</p>}
        {settings.lastImport && (
          <>
            <h3>Rapport du dernier import</h3>
            <ReportView reports={settings.lastImport} />
          </>
        )}
      </Card>

      <Card title="Saisir un tirage">
        <ManualEntry />
      </Card>

      <Card title="Sauvegarde">
        <div className="actions">
          <button className="ghost" disabled={draws.length === 0} onClick={() => download(`euromillions-historique-${today()}.csv`, drawsToCsv(draws))}>
            Exporter l'historique (CSV)
          </button>
          <button className="ghost" onClick={loadSample}>Charger des tirages fictifs (démo)</button>
          <button className="ghost danger" onClick={clearAll}>Tout effacer</button>
        </div>
      </Card>

      <Card title="Jeu responsable">
        <p>
          Les jeux d'argent comportent des risques : endettement, isolement, dépendance. Pour être aidé :{' '}
          <a href="https://www.joueurs-info-service.fr" target="_blank" rel="noreferrer">
            joueurs-info-service.fr
          </a>{' '}
          ou le 09 74 75 13 13 (appel non surtaxé).
        </p>
        <p className="hint">
          Chaque tirage est indépendant. Probabilité du jackpot : 1 sur 139 838 160, quelle que soit la grille. Les statistiques servent à jouer de
          façon raisonnée, pas à gagner plus souvent.
        </p>
      </Card>
    </div>
  );
}
