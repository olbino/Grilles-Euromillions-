# Grilles Euromillions

Application web installable (PWA) qui génère des grilles Euromillions à partir de l'historique des tirages, avec plusieurs stratégies, et explique pourquoi chaque grille a été proposée. 100 % dans le navigateur : pas de serveur, pas de compte.

> **Chaque tirage est indépendant.** Aucune statistique ne change la probabilité de gagner (1 sur 139 838 160 pour le jackpot). Les statistiques servent à jouer de façon raisonnée et ludique. Le seul levier réel est d'éviter les combinaisons très jouées (stratégie « Anti-partage ») pour réduire le risque de partager un gain.

## Utilisation

1. Onglet **Données** : importer les CSV d'historique Euromillions téléchargés sur fdj.fr (un ou plusieurs fichiers ; colonnes détectées par leur nom, séparateur `;`, dates `JJ/MM/AAAA` ou `AAAAMMJJ`). Un rapport liste les lignes ignorées. On peut aussi saisir un tirage à la main, exporter l'historique en CSV, ou charger 20 tirages **fictifs** pour essayer.
2. Onglet **Générer** : choisir une stratégie (hasard pur, chauds, en retard, équilibrée, anti-partage, mixte), le nombre de grilles (1 à 10), des favoris (0 à 4) et des numéros exclus. Réglages : filtres « équilibrée » activables un par un, prix d'une grille et budget par tirage.
3. Onglet **Statistiques** : fréquences, écarts, paires, répartitions pairs/impairs, bas/hauts, sommes, dizaines, suites — sur tout l'historique, 5 ans, 2 ans ou les 100 derniers tirages.
4. Onglet **Mes grilles** : grilles enregistrées, comparées au tirage choisi (bons numéros, étoiles et rang de gain sur 13).

## Développement

```bash
npm install
npm run dev       # serveur de développement
npm test          # tests Vitest (règles, CSV, statistiques, générateur, rangs)
npm run build     # build de production dans dist/ (avec service worker)
npm run preview   # sert le build
```

Stack : React + TypeScript + Vite, Dexie (IndexedDB) pour les tirages et les grilles, localStorage pour les réglages, vite-plugin-pwa pour le hors ligne. Le hasard utilise `crypto.getRandomValues`.

```
src/domain/   logique métier pure (aucune dépendance à React)
  rules.ts        règles et validation
  stats.ts        statistiques
  generator.ts    moteur et stratégies
  csvImport.ts    parseur CSV et rapport d'import
  prizeRank.ts    rang de gain
src/db/db.ts  Dexie : tables draws, grids
src/ui/       écrans
src/tests/    tests Vitest
public/sample-draws.csv   20 tirages FICTIFS pour les tests (dates = lundis, jour sans tirage)
```

## Déploiement

Le workflow `.github/workflows/deploy.yml` lance les tests et publie `dist/` sur GitHub Pages à chaque push sur `main` (activer Pages avec la source « GitHub Actions » dans les réglages du dépôt). Le build utilise des chemins relatifs : il fonctionne aussi depuis n'importe quel hébergement statique.

## À vérifier

Le format exact des CSV FDJ actuels n'a pas été vérifié sur un fichier réel : le parseur suit les noms de colonnes connus (`date_de_tirage`, `boule_1`…`boule_5`, `etoile_1`, `etoile_2`). Si un import échoue, le rapport indique les colonnes manquantes.
