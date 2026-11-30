# Chantier d'architecture — NoobHammer40k

État de départ (v1.69.52) : `app.js` = 3 685 lignes / 379 Ko, un seul bloc (IIFE) de ~170 fonctions fléchées + 186 `function`, qui partagent l'état (`S`, `B`, `CALC`, `dbs`, `DSO`, `SY`, `FR`, `net`, `AS`, `TT`, `RS`) par fermeture. Les autres fichiers (engine, effects, wahapedia, importer, alnpdf, kwfilter, loadout, text, battle-data, rules11…) sont déjà des modules autonomes et testés.

## Objectifs
1. Charger au démarrage seulement le noyau + la vue ouverte (aujourd'hui tout `app.js` est parsé d'un coup).
2. Pouvoir modifier une vue sans risque pour les autres (frontières explicites).
3. Tester la logique métier sans navigateur (aujourd'hui seul le moteur, l'import, l'export TTS et le Loadout le sont).
4. Zéro étape de build : scripts classiques, compatibles GitHub Pages et hors-ligne.

## Architecture cible

```
index.html
 ├─ noyau (toujours chargé)
 │   text.js · engine.js · effects.js · loadout.js · wahapedia.js · kwfilter.js
 │   core/store.js     état S + save/load + normalize + migrations (localStorage, sync)
 │   core/ui.js        esc, chip, hd, Modal, wTable/wCard, unitHead, statBoxes, camBtn, Layout (split/c3)
 │   core/router.js    render(), onglets, dispatch data-act → NH.actions, restauration scroll
 │   app.js (≈ 300 l.) amorçage, mise à jour auto, enregistrement des vues
 └─ vues (chargées à la demande, une par onglet, enregistrées par NH.view('nom', {render, actions, css?}))
     views/home.js · views/lists.js (armées + creator + import) · views/codex.js
     views/play.js (partie + batailles) · views/calc.js (+ calc-target.js) · views/rules.js
     views/strats.js · views/online.js (PeerJS, Supabase, amis) · views/info.js
```

Règles de dépendance (à vérifier par un test automatique) :
- `noyau` ne dépend d'aucune vue ; une vue ne dépend que du noyau et de `NH.call('autreVue', …)` (jamais d'un symbole interne d'une autre vue).
- La logique pure (calcul, quantités, import, règles) reste hors DOM, testable sous Node.
- Un seul espace de noms global `NH` (store, ui, router, vues) ; plus aucune variable partagée par fermeture entre vues.

## Découpage de l'état (`S` aujourd'hui fourre-tout)
| Domaine | Contenu | Propriétaire |
|---|---|---|
| `S.lib` | armées, règles d'armée, stratagèmes perso, langue | store |
| `S.game` | partie en cours (play, phase, round, used, bs, enemy) | play |
| `S.ui` | onglet, dépliages, sélections | router / vues (sous-clés par vue) |
| `CALC` | contexte Calculs (déjà isolé, `CalcCtx`) | calc |
| `B` | brouillon Creator | lists |
| `SY`, `FR`, `net` | compte, amis, WebRTC | online |

Objectif : `CalcCtx` disparaît quand les fonctions de calcul reçoivent un contexte `{army, enemy, play, used}` en paramètre au lieu de lire `S` (voir phase 5).

## Phases (chacune déployable seule, tests verts, rendu identique)

| # | Phase | Contenu | Risque | Critère d'acceptation |
|---|---|---|---|---|
| A | Filet de sécurité | Étendre `tests/e2e-smoke.py` et le script de comparaison HTML avant/après à toutes les vues (Accueil, Listes, Creator, Codex, Partie, Batailles, Calculs cible + optimisation, Règles, Infos, desktop + mobile). Test de règle de dépendance (grep des symboles inter-vues). | faible | snapshot de référence versionné ; 0 diff sur un état de test fixe |
| B | Espace de noms `NH` | Créer `core/store.js`, `core/ui.js`, `core/router.js` ; déplacer sans changer le code (copier-coller), `app.js` les consomme. Les vues restent dans `app.js`. | moyen | snapshots identiques ; app.js < 2 500 l. |
| C | Vues feuilles | Extraire dans cet ordre (les moins couplées d'abord) : `rules` → `info` → `online` (PeerJS/Supabase/amis, déjà isolés par sections) → `strats`. Chargement différé au premier affichage de l'onglet. | faible à moyen | démarrage : octets JS bloquants −25 % ; hors-ligne OK (SW précache) |
| D | Vues métier | `codex`, `lists` (armées + import + Creator), `play` (partie + batailles + `battle-data`). Le Creator garde son état `B` privé. | moyen-élevé | snapshots identiques ; aucun symbole partagé hors `NH` |
| E | Calculs | `calc` + `calc-target` : passer un contexte explicite aux fonctions (`fxCollect`, `calcCtx`, `calcBaseRaw`, `calcMulti`), supprimer `CalcCtx`, fusionner les deux pipelines (`fxCollect` vs `calcCtx/calcBaseRaw`) ; module pur `calc-core.js` testé sous Node. | élevé | résultats numériques identiques sur un jeu de cas (golden tests) avant/après |
| F | Optimisation en Worker | Une fois `calc-core.js` pur : `calc-worker.js` (importScripts engine/effects/loadout/text + données faction envoyées en message), progression par `postMessage`. | moyen | l'UI reste fluide pendant « Optimiser » sur 30+ unités |
| G | Données | Découper `data/wahapedia/<faction>.js` en gros (stats, armes) et détail (textes d'aptitudes/stratagèmes), charger le détail à l'ouverture d'une fiche. Cible : SM 896 Ko → < 400 Ko au premier affichage. | moyen | liste/Codex affichés sans le détail ; tests TTS inchangés |
| H | Finitions | Doc des modules, règle CI (`node --test` + e2e + test de dépendances) sur GitHub Actions. | faible | CI verte sur chaque push |

Ordre recommandé : A → B → C → D → E → F → G → H. A et B conditionnent tout ; G est indépendante et peut être faite en parallèle.

## Gestion des risques
- Chaque phase = une ou plusieurs releases (1.70.x) ; retour arrière = `git revert` d'une release.
- Jamais de changement de comportement dans une phase de déplacement : la comparaison HTML avant/après (déjà utilisée pour `dsSheet`) est la preuve.
- Cache : le service worker versionne par `APP_VERSION` ; tout nouveau fichier est ajouté à `ASSETS` (test qui compare `ASSETS` aux `<script>` et aux lazy-loads).
- Vérification réelle sur téléphone à la fin des phases C, E et G (les mesures actuelles sont sur Chromium de bureau).

## Estimation (ordre de grandeur, en sessions de travail)
A : 1 · B : 1–2 · C : 2 · D : 3–4 · E : 3 · F : 1 · G : 2 · H : 0,5 → environ 14–16 sessions.

## Gains attendus
- JS bloquant au démarrage : ~760 Ko → ~250 Ko (noyau + vue d'accueil).
- Données faction au premier affichage : −50 % ou plus.
- Optimisation de cible sans gel de l'interface.
- Une modification de vue touche un seul fichier ; la logique de calcul devient testable en CI.
