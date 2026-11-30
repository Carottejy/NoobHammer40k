/* Numéro de version + notes de version. À mettre à jour à chaque publication (sw.js s'en sert pour renouveler le cache). */
var APP_VERSION = '1.69.45';
var APP_RELEASES = [
  { v:'1.69.45', date:'2026-11-30', notes:['Listes importées (PDF, texte, JSON…) : ouvertes dans le même Creator que les autres listes (si toutes les unités sont reconnues dans la base)'] },
  { v:'1.69.44', date:'2026-11-30', notes:['Creator : encart « Seigneur de bataille » replié par défaut'] },
  { v:'1.69.43', date:'2026-11-30', notes:['Creator : points et nombre d\'unités dans un encart en haut, « Seigneur de bataille » en encart repliable, boutons Tout replier / déplier retirés'] },
  { v:'1.69.42', date:'2026-11-30', notes:['PC : Creator en 3 colonnes (réglages / unités / fiche ou options d\'équipement), sans bouton retour sur la fiche','PC : boutons d\'action de la liste alignés à gauche, à droite du bouton retour'] },
  { v:'1.69.41', date:'2026-11-30', notes:['PC : liste d\'armée ouverte, fiche d\'unité à droite sans bouton retour'] },
  { v:'1.69.40', date:'2026-11-30', notes:['PC : fiche d\'unité sans limite de hauteur, tous les encarts empilés (plus de colonne « Meneurs » à droite)'] },
  { v:'1.69.39', date:'2026-11-30', notes:['PC : bouton « Liste » retiré de la fiche d\'unité du Codex (la liste reste visible à gauche)'] },
  { v:'1.69.38', date:'2026-11-30', notes:['Calculs › Cible : fermer la fenêtre détachement / stratagème ne replie plus l\'unité ouverte'] },
  { v:'1.69.37', date:'2026-11-30', notes:['PC : les filtres du Codex restent en haut, pleine largeur, quand une fiche est ouverte'] },
  { v:'1.69.36', date:'2026-11-30', notes:['Codex : textes d\'introduction retirés, filtres alignés en ligne sur PC'] },
  { v:'1.69.35', date:'2026-11-30', notes:['Optimisation : boutons détachement / stratagème alignés, bouton « Fermer » de la fenêtre corrigé'] },
  { v:'1.69.34', date:'2026-11-30', notes:['PC : la fiche d\'unité s\'affiche à droite de la liste (Codex, Mes listes, Creator) au lieu d\'ouvrir une nouvelle page','PC : cartes de listes de même hauteur, boutons d\'action centrés'] },
  { v:'1.69.33', date:'2026-11-30', notes:['Calculs › Cible : choix de l\'effectif de la cible (ex. 3 ou 6), champ de filtre pour trouver l\'unité','Optimisation : liens 📖 pour lire le détachement, le stratagème, l\'amélioration et la doctrine retenus','Textes inutiles retirés autour du bouton d\'optimisation'] },
  { v:'1.69.32', date:'2026-11-30', notes:['Mobile : plus d\'images (appli plus fluide), bouton 📷 à côté du nom de l\'unité pour l\'afficher en grand','PC : pages en 2 colonnes (3 sur très grand écran) pour mieux exploiter la largeur'] },
  { v:'1.69.31', date:'2026-11-30', notes:['Calculs (Bataille / Manuel) : plusieurs profils d\'armes avec quantités (ex. 4 fusils à fusion + 2 multi-fuseurs), reprises des options d\'équipement de la liste','Tableau d\'armes identique à la fiche d\'unité, avec quantité par arme ; champ « figurines » et texte sous « Quelle cible ? » retirés','Calcul = somme des armes choisies, avec règles d\'armée, de détachement et d\'unité'] },
  { v: '1.69.30', date: '2026-11-30', notes: ['Images : chargement via un proxy d\'images (plus léger, contourne le blocage sur PC) avec repli sur Lexicanum. Codex : la fiche s\'ouvre en pleine page avec bouton retour (sans les champs de recherche), sans boutons « Utiliser comme cible » / « Ajouter à mon armée » ni texte d\'aide sur les mots-clés.'] },
  { v: '1.69.29', date: '2026-11-30', notes: ['Codex : la fiche d\'unité affiche aussi l\'image et les caractéristiques en une ligne (comme les listes, le Creator et l\'armée adverse).'] },
  { v: '1.69.28', date: '2026-11-30', notes: ['Images d\'unités : centrées en hauteur, miniatures plus légères (200 px) pour un affichage plus fluide ; zoom en 800 px au lieu de l\'original.'] },
  { v: '1.69.27', date: '2026-11-30', notes: ['Fiches d\'unité : caractéristiques toujours sur une seule ligne (6×1) à côté de l\'image ; un clic sur l\'image l\'affiche en grand (clic ou Échap pour fermer).'] },
  { v: '1.69.26', date: '2026-11-30', notes: ['Fiches d\'unité : image de la figurine (Lexicanum) à gauche des caractéristiques et des mots-clés, caractéristiques en grille 3×2 quand une image est affichée. 863 unités sur 1152 ont une image.'] },
  { v: '1.69.25', date: '2026-11-30', notes: ['Noms vérifiés sur les Faction Packs Adeptus Mechanicus, Adepta Sororitas et Agents Impériaux (3 corrections).'] },
  { v: '1.69.24', date: '2026-11-30', notes: ['Terminologie vérifiée sur le livre de règles et les Faction Packs officiels français : Ébranlement (au lieu de Choc de Bataille), Terrain (au lieu de Décor), Occultant, Plein, Tir au jugé, Jets de risque, Placement, mouvement d\'arrivée / d\'insertion, Destruction néfaste, Combat en premier, Écran de fumée, Stationnaire, Aérodyne, unité attachée. Corrections d\'une cinquantaine de noms de stratagèmes, améliorations, détachements et unités d\'après les packs.'] },
  { v: '1.69.23', date: '2026-11-30', notes: ['Accueil : version de l\'appli sous le titre, boutons Batailles / Mes Listes retirés, encart de synchronisation remplacé par le seul bouton « Se déconnecter » (le formulaire de connexion reste visible tant qu\'on n\'est pas connecté). Un rafraîchissement garde l\'onglet et la position affichés.'] },
  { v: '1.69.22', date: '2026-11-30', notes: ['Détachements : noms français alignés sur la 2e liste de correspondance (entrées sans conflit uniquement : 36 détachements, toutes factions).'] },
  { v: '1.69.21', date: '2026-11-30', notes: ['Noms français harmonisés d\'après ta liste : missions (Éliminer l\'adversaire, Assassiner, Nettoyer, Pas de prisonniers…), stratagèmes (Courage insensé, État d\'alerte, Arrivée précipitée, Fumigènes), aptitudes (Destruction fatale, Insensible à la douleur, Discrétion, Pont de tir, Frappe en premier), armes (Touches fatales, À risque), détachements, Transport assigné, Tyran des Ruches.'] },
  { v: '1.69.20', date: '2026-11-30', notes: ['Après sauvegarde, plus d\'encart de liste en haut : la liste s\'ouvre directement, avec ← Mes listes et les boutons ✏️ 📄 TTS 🗑️ sur une ligne.'] },
  { v: '1.69.19', date: '2026-11-30', notes: ['Creator : détachements en liste (case + nom + points) avec un bouton 📖 de détail par détachement.'] },
  { v: '1.69.18', date: '2026-11-30', notes: ['Mots-clés en blanc ; Creator : sélecteur des options à gauche des noms ; synchro : plus de copie en double d\'une liste quand le serveur contient une ancienne version envoyée par le même appareil.'] },
  { v: '1.69.17', date: '2026-11-30', notes: ['Fiches d\'unité : entêtes de caractéristiques en bleu, mots-clés en bleu. Creator : « Armes de base » devient « Équipement » et affiche les armes en tableau même sans option.'] },
  { v: '1.69.16', date: '2026-11-29', notes: ['Options d\'armes : correction des remplacements « A et B » où seule une arme était retirée (54 unités, ex. Capitaine en Armure Gravis, Kill Team / Vétérans Deathwatch, Corsaires, Chevaliers…).'] },
  { v: '1.69.15', date: '2026-11-29', notes: ['« Voir le détail » renommé « 📖 Voir la fiche » (Creator et armée adverse).'] },
  { v: '1.69.14', date: '2026-11-29', notes: ['Creator : « 📖 Voir le détail » à gauche de « ⚙️ Voir les options » sur la carte d\'unité.'] },
  { v: '1.69.13', date: '2026-11-29', notes: ['Creator : en-tête d\'unité sur une seule ligne — ▲▼ à gauche, nom et (points), puis Dupliquer / Retirer à droite.'] },
  { v: '1.69.12', date: '2026-11-29', notes: ['Sécurité des listes : la synchronisation en ligne ne peut plus vider toutes les listes (elle est annulée, ou restaure la copie en ligne si l\'appareil est vide) ; copie de secours locale des listes.'] },
  { v: '1.69.11', date: '2026-11-29', notes: ['Creator : « Dupliquer » et « Retirer » remontés sous le nom de l\'unité, avec les flèches ▲▼, visibles sans déplier.'] },
  { v: '1.69.10', date: '2026-11-29', notes: ['Creator, options : armes de base et armes de chaque option affichées en tableaux alignés, comme dans les fiches.'] },
  { v: '1.69.9', date: '2026-11-29', notes: ['Creator, options : bouton « ⚙️ Cacher les options », retrait des aptitudes/équipement sous les options, « Armes de base » avec quantités entre parenthèses ajustées selon les options choisies.'] },
  { v: '1.69.8', date: '2026-11-29', notes: ['Fiche d\'unité unifiée (Codex, Creator, Mes listes, Adversaire) : pleine page avec retour, caractéristiques en cases, un bloc par profil, armes en tableaux alignés, Équipement avant Aptitudes.', 'Codex : suppression du doublon Équipement / Options d\'armement.'] },
  { v: '1.69.7', date: '2026-11-29', notes: ['Creator, fiche d\'unité : « Équipement » placé avant « Aptitudes ».'] },
  { v: '1.69.6', date: '2026-11-29', notes: ['Creator : « Voir le détail » ouvre la fiche en pleine page (retour au même endroit), même présentation que dans Mes listes ; les mots-clés sont déplacés dans cette fiche.'] },
  { v: '1.69.5', date: '2026-11-29', notes: ['Mes listes : une unité s\'ouvre en pleine page (bouton retour), caractéristiques en cases lisibles, un bloc par profil (ex. Rubricae : Rubric Marine + Aspiring Sorcerer), armes en tableaux alignés (Tir / Mêlée).', 'Import : la ligne « Exporté avec… » de l\'appli officielle est ignorée.'] },
  { v: '1.69.4', date: '2026-11-29', notes: ['Modification d\'une liste importée : affichage simplifié des unités (nom, points, profil, rattachement, Éditer) sans les compteurs de figurines/PV de l\'ancienne partie.', 'Nettoyage : suppression du code inutilisé de l\'ancien mode partie.'] },
  { v: '1.69.3', date: '2026-11-29', notes: ['Import texte : export de l\'appli officielle W40k (noms FR ou EN) pris en charge, y compris plusieurs détachements sur une même ligne.'] },
  { v: '1.69.2', date: '2026-11-29', notes: ['Les unités Legends (ex. Centurions) sont retirées de toute l\'appli : codex, créateur, import, listes.'] },
  { v: '1.69.1', date: '2026-11-24', notes: ['Créateur : les options d\'armement affichent maintenant le profil des armes (portée, A, CC/CT, F, PA, D, aptitudes) et le surcoût en points quand il existe.'] },
  { v: '1.69.0', date: '2026-11-24', notes: ['Créateur de liste : ordre des unités modifiable (flèches ▲▼ et poignée ⠿ à glisser-déposer).'] },
  { v: '1.68.4', date: '2026-11-24', notes: [
    'Creator : les améliorations sont proposées à toute unité éligible (hors Héros épiques) : c\'est le texte de l\'amélioration (mots-clés exigés) qui filtre, plus le fait d\'être Personnage. La case ajoutée en 1.68.3 est retirée.'
  ] },
  { v: '1.68.3', date: '2026-11-24', notes: [
    'Creator : une unité qui n\'est pas un Personnage peut maintenant recevoir une amélioration (case « Autoriser une amélioration sur cette unité »), avec toutes les améliorations des détachements choisis.'
  ] },
  { v: '1.68.2', date: '2026-11-19', notes: [
    'Layouts de terrain : images recadrées sur la table uniquement (sans bandeau ni légende), donc plus grandes à l\'écran.'
  ] },
  { v: '1.68.1', date: '2026-11-19', notes: [
    'Layouts de terrain : bouton « 📏 Mesures : oui / non » pour afficher les layouts avec ou sans les distances (dans le choix du champ de bataille et dans le zoom). Le choix est mémorisé.'
  ] },
  { v: '1.68.0', date: '2026-11-19', notes: [
    'Champ de bataille : les plans générés par l\'appli sont remplacés par les 3 layouts officiels recommandés pour chaque duo de dispositions de force (gdmissions.app). Choisir un layout fixe aussi la carte de déploiement ; zoom plein écran et tirage au hasard.',
    'Suppression des cotes de placement, du plan numéroté et du jet de D6 pour les objectifs centraux (les layouts les indiquent).'
  ] },
  { v: '1.67.1', date: '2026-11-19', notes: [
    'Modification d\'une liste importée : on peut maintenant ajouter, retirer ou changer ses détachements (liste des détachements du codex, avec leurs points).'
  ] },
  { v: '1.67.0', date: '2026-11-19', notes: [
    'Import texte : chaque unité est complétée depuis les codex comme dans le Creator (profil, armes, aptitudes, mots-clés, nombre de figurines) et le détachement est rapproché de la base.',
    'Import texte : le format de l\'application (« Nom (65 points) », « Attachée en tant que : Meneur », « Seigneur de Guerre ») est lu directement, les meneurs sont rattachés à leur unité.'
  ] },
  { v: '1.66.2', date: '2026-11-16', notes: [
    'Mes listes : seuls les en-têtes des listes sont affichés. Un clic ouvre le détail dans une vue dédiée avec un bouton « ← Mes listes ». La liste consultée reste ouverte quand on change d\'onglet.'
  ] },
  { v: '1.66.1', date: '2026-11-15', notes: [
    'Règles de détachement : la mission associée (disposition de force et missions primaires possibles) est indiquée en tête des règles, dans la fiche détachement des Règles et dans le constructeur de liste.'
  ] },
  { v: '1.66.0', date: '2026-11-15', notes: [
    'Raccourcis vers les règles : les termes d\'aptitudes, stratagèmes et missions (Touches soutenues, Précision, Couvert, Cohésion, Anti-X, « (10.07) »…) sont cliquables et ouvrent la règle en fenêtre, avec un bouton pour l\'ouvrir dans Règles.',
    '« No Man\'s Land » n\'est plus traduit. Disposition « Purger l\'ennemi » renommée « Éliminez l\'Adversaire » (nom officiel français).'
  ] },
  { v: '1.65.4', date: '2026-11-15', notes: ['Préparation : les plans de décors sont indiqués comme des propositions de l\'appli, avec un lien vers les layouts officiels recommandés (gdmissions.app) pour ta disposition de force.'] },
  { v: '1.65.3', date: '2026-11-15', notes: ['Import PDF ALN : un détachement dont le nom et le début de la règle étaient fusionnés dans le PDF est maintenant lu correctement (ex. « Kauyon (2 pts) »).','Missions : les détachements préfixés par la faction (« T\'au Empire - Kauyon ») sont reconnus.'] },
  { v: '1.65.2', date: '2026-11-15', notes: ['Listes : bouton « Choisir » supprimé ; ouvrir une liste suffit pour la consulter ou la modifier, sans lien avec les batailles.'] },
  { v: '1.65.1', date: '2026-11-15', notes: ['Listes : chaque détachement de la liste est dépliable avec sa mission (Force Disposition, missions primaires possibles) et ses stratagèmes.'] },
  { v: '1.65.0', date: '2026-11-15', notes: ['Batailles : seuls les objectifs réalisables pendant le tour en cours sont affichés (primaires et secondaires, selon que c\'est ton tour ou celui de l\'adversaire) ; les cartes piochées aux tours précédents et non réalisées restent visibles.','Rappels par phase aussi pendant le tour adverse (réactions, aptitudes défensives, stratagèmes de réaction) ; stratagèmes possibles et stratagèmes adverses regroupés dans un encart replié.','10 PV de départ automatiques pour chaque joueur.','Le « Plan de bataille » est remplacé par un encart « Objectifs primaires » (rappel constant des deux missions), disponible dès que la mission est choisie.'] },
  { v: '1.64.0', date: '2026-11-11', notes: ['Cible : objectif « Tuer le meneur » : allocation séquentielle des armes (les plus efficaces contre l\'escorte d\'abord) et Précision vers le meneur ; le classement et la meilleure combinaison maximisent les PV infligés au meneur.','Cible composée : les armes d\'une même unité partagent désormais les PV de l\'escorte/appui/meneur (plus de double comptage entre armes).'] },
  { v: '1.63.0', date: '2026-11-11', notes: ['Cible attachée (escorte + appui + meneur) : allocation des blessures dans l\'ordre unité → appui → meneur, chaque groupe avec ses propres sauvegardes, invulnérable, ignorer la douleur et PV ; détail complet affiché par groupe.','Les aptitudes défensives des meneurs/appuis (invulnérable, ignorer la douleur, malus à toucher/blesser, réduction de dégâts) sont prises en compte.'] },
  { v: '1.62.2', date: '2026-11-11', notes: ['Cible : l\'unité cible peut être composée d\'une escouade + un meneur + un appui (listes issues des unités que l\'escouade peut rejoindre) ; effectif, mots-clés et aptitudes fusionnés.'] },
  { v: '1.62.1', date: '2026-11-11', notes: ['Cible : quand un stratagème, une règle ou une amélioration propose un choix (« X ou Y »), seul l\'effet le plus efficace est retenu, au lieu de cumuler les deux.'] },
  { v: '1.62.0', date: '2026-11-11', notes: ['Calculs : bouton « Détail complet du calcul » (touches normales/critiques, soutenues, fatales, dévastatrices, sauvegardes, ignorer la douleur…).','Dégâts des armes affichés « D: » (ex. D:D3+2).','Batailles : objectifs, missions, règles et marquages réduits à leur titre, détail au clic.'] },
  { v: '1.61.7', date: '2026-11-07', notes: ['Cible : plus d\'affichage des PV / 100 pts.'] },
  { v: '1.61.6', date: '2026-11-07', notes: ['Cible : bouton « À mi-portée » (activé par défaut, comme les bonus Fusion / Tir rapide) pour retrouver exactement les résultats du mode Manuel.'] },
  { v: '1.61.5', date: '2026-11-07', notes: ['Règles › Détachements : les détachements d\'abordage (sans point de détachement) sont indiqués comme tels au lieu d\'un « pt(s) » vide.'] },
  { v: '1.61.4', date: '2026-11-07', notes: ['Cible : un stratagème n\'est retenu que si son texte (QUAND / CIBLE) vise bien l\'unité (ex. « La pitié est une faiblesse » : Dreadnought uniquement).', 'Cible : choix du chapitre pour les Space Marines, pour ne montrer que les unités et détachements éligibles.'] },
  { v: '1.61.3', date: '2026-11-07', notes: ['Cible : seules les combinaisons autorisées sont testées (détachement, stratagème et amélioration compatibles avec le chapitre et les mots-clés de l\'unité)', 'Cible : les options d\'armement remplacent les armes de base dans la meilleure configuration (plus de cumul base + options), configuration retenue affichée'] },
  { v: '1.61.2', date: '2026-11-07', notes: ['Infos : bouton « Forcer la mise à jour » (vide le cache de l\'appli, garde tes données).']},
  { v: '1.61.1', date: '2026-11-07', notes: ['Calculs › Cible : dégâts de l\'unité entière (effectif min/max, équipement de base), aptitudes de l\'unité, et bouton « Chercher la meilleure combinaison » (détachements, stratagèmes, améliorations, doctrines de combat).']},
  { v: '1.61.0', date: '2026-11-07', notes: ['Calculs : nouveau mode « 🎯 Cible » — choisis une unité précise dans un codex, puis un codex attaquant : classement des unités par létalité (meilleure arme, détail de toutes les armes). Les onglets Bataille / Manuel / Cible restent toujours visibles.']},
  { v: '1.60.7', date: '2026-11-06', notes: ['Batailles : l\'armée d\'une partie est toujours celle de sa propre copie ; importer ou créer une liste ne peut plus la remplacer (les parties déjà touchées retrouvent leur armée).']},
  { v: '1.60.6', date: '2026-11-06', notes: ['Import PDF ALN : les caractéristiques (M, E, SV, PV, CD, CO) sont lues même quand les colonnes du PDF sont serrées et fusionnées (liste Chevaliers Impériaux).']},
  { v: '1.60.5', date: '2026-10-25', notes: ['Inviter un ami ouvre directement une nouvelle bataille en ligne, à la sélection des listes, avec l\'ami déjà choisi.']},
  { v: '1.60.4', date: '2026-10-25', notes: ['Listes : plus de surlignage de la liste « active ».']},
  { v: '1.60.3', date: '2026-10-25', notes: ['Listes : coche verte retirée ; Creator / Assistant / Importer gardent icône et texte sur une seule ligne.']},
  { v: '1.60.2', date: '2026-10-25', notes: ['Bataille : toutes les façons de marquer la mission primaire sont visibles en permanence (fin de phase de Commandement, fin de tour, fin de bataille) ; celles qui ne s\'appliquent pas à ce round sont grisées.']},
  { v: '1.60.1', date: '2026-10-25', notes: ['L\'appli démarre toujours sur l\'accueil ; sur l\'accueil, la liste d\'amis passe au-dessus de la synchronisation.']},
  { v: '1.60.0', date: '2026-10-25', notes: ['Bataille : marquage des PV primaires (par ligne de mission) et secondaires directement sous les rappels, pris en compte immédiatement dans le total ; plus d\'écran de comptage de fin de tour, un simple bouton « Tour suivant ».']},
  { v: '1.59.7', date: '2026-10-25', notes: ['Batailles : la suppression d\'une partie nettoie aussi ses copies de listes et son état ; la bataille en préparation peut être abandonnée (🗑).']},
  { v: '1.59.6', date: '2026-10-25', notes: ['Bataille : l\'en-tête n\'affiche plus que le total de PV /100 et ne déborde plus de l\'écran.','Accueil : nom de joueur modifiable (par défaut la partie de l\'e-mail avant le @), utilisé dans les batailles à la place du nom de la liste.']},
  { v: '1.59.5', date: '2026-10-25', notes: ['Bataille : en-tête compact des deux joueurs (round, PC, PV /100) avec marquage des PV primaires et secondaires à tout moment (−, +, +5) ; rappels par phase repliés par défaut.']},
  { v: '1.59.4', date: '2026-10-25', notes: ['Calculs : le chargement automatique des listes de la bataille ne se fait que depuis l\'onglet Batailles ; depuis tout autre onglet, Calculs repart sur l\'initialisation normale.']},
  { v: '1.59.3', date: '2026-10-25', notes: ['Bataille : bouton « Revenir en arrière » (annule la dernière action), score /100 de chaque joueur toujours affiché avec le détail primaire/secondaire.','Comptage : cocher une secondaire « Réalisée » propose directement ses PV ; récapitulatif des PV comptés à la validation du tour.']},
  { v: '1.59.2', date: '2026-10-25', notes: ['Stratagèmes : l\'onglet n\'apparaît plus dans la barre du bas, il est maintenant un 4e volet de Règles (Règles / Codex / Matrice / Stratagèmes).']},
  { v: '1.59.1', date: '2026-10-25', notes: ['Depuis une bataille, l\'onglet Calculs s\'ouvre directement avec les listes de la bataille en cours.']},
  { v: '1.59.0', date: '2026-10-25', notes: ['Comptage des PV primaires détaillé par ligne de mission et par moment : fin de la phase de Commandement (compté au début du tour), fin du tour, fin de la bataille ; seules les lignes applicables au round en cours sont proposées.']},
  { v: '1.58.4', date: '2026-10-25', notes: ['Rappels par phase : ouvrir une phase referme les autres.']},
  { v: '1.58.3', date: '2026-10-25', notes: ['Rappels par phase : une aptitude commune à plusieurs unités (ou déjà listée en règle d\'armée) n\'apparaît qu\'une seule fois.']},
  { v: '1.58.2', date: '2026-10-25', notes: ['Bataille : +1 PC automatique pour chaque joueur au début de chaque tour (bouton retiré).','Secondaires : listes déroulantes alphabétiques pour saisir les cartes tirées, et tirage aléatoire ; une carte tirée ou défaussée n\'est plus dans la pioche.']},
  { v: '1.58.1', date: '2026-10-25', notes: ['Partie en ligne : le tour, les secondaires piochées, les PV et le comptage se synchronisent en direct sur l\'écran de l\'autre joueur (chacun ne gère que ses propres PC).']},
  { v: '1.58.0', date: '2026-10-25', notes: ['Batailles : nouvel écran de partie — round, joueur actif, PC et PV de chaque joueur ; choix du premier joueur.','Début de tour : pioche des secondaires (les non réalisées restent actives, défausse +1 PC, repioche 1 PC).','Fin de tour : comptage des PV primaires et secondaires (plafonds 15/round, 45 au total).','Fin de bataille : score sur 20 (10 + 1 par tranche de 5 PV d\'écart).','Rappels de stratagèmes et d\'aptitudes par phase ; le modèle statistique n\'est plus dans la bataille (voir Calculs).']},
  { v: '1.57.3', date: '2026-10-25', notes: ['Calculs : classement limité aux 15 meilleures cibles (bouton pour tout afficher).','Calculs : « Par faction » = liste déroulante des factions ; toutes les unités de la faction sont chargées comme une liste d\'armée adverse.']},
  { v: '1.57.2', date: '2026-10-25', notes: ['Calculs : en liste adverse « Par défaut », le choix Infanterie de base / Par faction se fait au niveau de la cible.']},
  { v: '1.57.1', date: '2026-10-25', notes: ['Calculs : liste adverse « Par défaut » sans choix de faction : onglet « Infanterie de base » (une unité par faction, toutes comparées) et onglet « Par faction » (faction puis unité).']},
  { v: '1.57.0', date: '2026-10-25', notes: ['Calculs : la liste adverse peut venir des listes de l\'appli, d\'un import ALN (PDF ou texte) ou d\'une liste par défaut (une infanterie de base par faction).']},
  { v: '1.56.0', date: '2026-10-25', notes: ['Calculs : la cible choisie masque les autres unités (touche-la pour la désélectionner) ; stratagèmes sans coût en PC ; situations affichées seulement si les règles de l\'unité, de l\'arme ou de la cible les concernent ; section Cible allégée.']},
  { v: '1.55.1', date: '2026-10-25', notes: ['Onglet Batailles : icône de bolter fournie.']},
  { v: '1.55.0', date: '2026-10-25', notes: ['Nouvelle icône d\'application et nouvelle image d\'accueil (la carotte Space Marine).','Onglets : Listes = 📋, Batailles = bolter, Calculs = 🎲.']},
  { v: '1.54.0', date: '2026-10-25', notes: ['Nouvel onglet « Calculs » : choix des listes d\'une bataille ou à la main, unité + arme, classement des unités adverses, puis détail des jets (touches, blessures, sauvegardes, relances) au toucher d\'une cible.']},
  { v: '1.53.1', date: '2026-10-25', notes: ['Batailles : suppression du bloc « Cotes de placement », du texte sous le plan et des numéros sur le dessin.']},
  { v: '1.53.0', date: '2026-10-25', notes: ['Batailles : plans de table construits avec le kit officiel de 16 empreintes de ruines (4 grands rectangles, 2 triangles, 4 moyens, 2 lignes longues, 4 lignes courtes), bords irréguliers comme les vraies dalles.']},
  { v: '1.52.1', date: '2026-10-25', notes: ['Infos : le nombre de messages déjà reçus s\'affiche entre parenthèses sur les boutons Anomalie et Idée.']},
  { v: '1.52.0', date: '2026-10-25', notes: ['Batailles : plan de table redessiné en style plan imprimé (fond quadrillé, zones pleines, empreintes hachurées, murs de ruines verts, obstacles orange, icônes d\'objectifs).']},
  { v: '1.51.0', date: '2026-10-25', notes: ['Batailles : décors dessinés avec les empreintes officielles 11e (rectangles, triangle, lignes), cotes les plus courtes affichées, plus de lettres sur les objectifs.']},
  { v: '1.50.0', date: '2026-10-25', notes: ['Batailles : plan de table plus précis (ruines avec murs et ouvertures, couverts légers avec caisses) et cotes directement sur le plan (distance au bord gauche / haut, dimensions), affichables ou masquables.']},
  { v: '1.49.1', date: '2026-10-25', notes: ['Batailles : « Twist » devient « Péripétie ».']},
  { v: '1.49.0', date: '2026-10-25', notes: ['Règles : 3e onglet « Matrice » (Force Dispositions de chaque joueur → mission primaire), en français ou en anglais, avec le détail des deux missions du duel.']},
  { v: '1.48.0', date: '2026-10-25', notes: ['« Parties » devient « Batailles » : assistant pas à pas (nom et listes, mission selon les détachements, objectifs primaires des deux joueurs, champ de bataille avec carte de déploiement et plan des décors cotés au choix ou au hasard, Attaquant / Défenseur, missions secondaires tactiques ou fixes, lancement).','Chaque étape a une flèche de retour (en haut à gauche) et une croix (en haut à droite), sans texte.','Le plan de bataille reste consultable pendant la partie.']},
  { v: '1.47.4', date: '2026-10-25', notes: ['Règles : retrait du texte d\'introduction (sections, mention « constitution d\'armée », etc.).']},
  { v: '1.47.3', date: '2026-10-25', notes: ['Infos : retrait des encarts « Sources des règles », « Installer sur le téléphone » et « Import depuis ALN ».']},
  { v: '1.47.2', date: '2026-10-25', notes: ['Règles : l\'icône de Codex est maintenant le casque de Space Marine fourni.']},
  { v: '1.47.1', date: '2026-10-25', notes: ['Règles : l\'icône de Codex est maintenant un casque de la bibliothèque libre game-icons.net (crédit dans Infos).']},
  { v: '1.47.0', date: '2026-10-25', notes: ['Les boutons de langue (Français / English) sont réduits aux drapeaux et placés à droite du titre de la page.','Règles : l\'icône de Codex devient un casque de Space Marine.']},
  { v: '1.46.1', date: '2026-10-25', notes: ['Creator : suppression des boutons « Nouvelle liste » et « Modifier une armée » (on y accède depuis Mes Listes) ; le choix de la liste à modifier et le bouton « Rouvrir » disparaissent aussi.']},
  { v: '1.46.0', date: '2026-10-25', notes: ['Navigation : un seul onglet « Listes » (Mes Listes) avec « Nouvelle liste » : Creator, Assistant, Importer ; chaque liste a des icônes Modifier, PDF, TTS (téléchargement direct de l\'objet Tabletop Simulator) et Supprimer.','Un seul onglet « Règles » : Règles générales ou Codex (ex-Datasheets).']},
  { v: '1.45.1', date: '2026-10-24', notes: ['Export TTS : « Télécharger » produit maintenant un objet sauvegardé Tabletop Simulator (« Liste NoobHammer - NomDeLaListe.json ») qui contient l\'export ; « Copier » reste le JSON brut.']},
  { v: '1.45.0', date: '2026-10-24', notes: ['Armées : nouveau bouton « Exporter pour TTS » (JSON noobhammer-tts) avec contrôle de validité, copie dans le presse-papiers et téléchargement du fichier NomDeLaListe.tts.json.']},
  { v: '1.44.0', date: '2026-10-23', notes: ['Toutes les listes de choix sont triées par ordre alphabétique (factions, chapitres, détachements, améliorations, mots-clés, armées, unités, armes, meneurs et appuis).']},
  { v: '1.43.1', date: '2026-10-22', notes: ['Infos : le champ contact du formulaire de retour est toujours transmis (même rempli par la saisie automatique du téléphone).']},
  { v: '1.43.0', date: '2026-10-22', notes: ['Infos : nouvel encart pour signaler une anomalie ou proposer une idée (message + contact facultatif), envoyé directement au créateur de l\'appli.']},
  { v: '1.42.0', date: '2026-10-19', notes: ['Datasheets : la liste est triée par ordre alphabétique et répartie en pages de 80 fiches (navigation Préc. / Suiv. en haut et en bas).']},
  { v: '1.41.2', date: '2026-10-19', notes: ['Creator : à l\'ouverture d\'une armée, tous les encarts (réglages, chapitre, détachements, ajout) et toutes les unités sont repliés ; les nouvelles unités le sont aussi.']},
  { v: '1.41.1', date: '2026-10-19', notes: ['Creator : les unités sont repliées par défaut (ajout et réouverture de la liste).','Creator : le descriptif de l\'amélioration choisie s\'affiche, avec un bloc repliable pour lire toutes les améliorations disponibles avant de choisir.']},
  { v: '1.41.0', date: '2026-10-19', notes: ['Creator : choix des options d\'armement avec leurs restrictions (nombre de figurines, « pour chaque tranche de N », une option parmi plusieurs, armes déjà remplacées, conditions « si équipé de… »).','Armées : seules les armes et options réellement choisies sont affichées (équipement de base + remplacements) ; la liste des options possibles n\'y figure plus.']},
  { v: '1.40.1', date: '2026-10-18', notes: ['Données : équipements payants et paliers de points en double corrigés (Impulsor, Redemptor, Terminators, Desolation, Invader, Repulsor Executioner…).','Armées : chaque unité affiche ses options choisies (équipements payants, armes retirées) et la liste de ses options d\'armement possibles ; le Creator affiche aussi ces options dans le panneau ⚙️ Options.']},
  { v: '1.40.0', date: '2026-10-18', notes: ['Datasheets : ajout des « Options d\'armement » de chaque unité (remplacements et équipements possibles), en français et en anglais, visibles dans la base de données et dans le Creator.']},
  { v: '1.39.2', date: '2026-10-18', notes: ['Armées : chaque unité est suivie de ses meneurs et appuis rattachés (indentés).']},
  { v: '1.39.1', date: '2026-10-18', notes: ['Calculs : les Attaques fixées par une règle (ex. « ont D3+3 A ») remplacent maintenant celles de l\'arme, au lieu d\'être ignorées.']},
  { v: '1.39.0', date: '2026-10-18', notes: ['Stratagèmes : le résumé « Pris en compte dans le calcul » est refait pour les 1443 stratagèmes : filtres d\'armes (Torrent, armes nommées, sauf…), mêlée/tir, conditions, « à la place », choix d\'options.','Stratagèmes : les effets défensifs ou sur l\'adversaire sont séparés (🛡️) au lieu d\'être affichés comme des bonus.','Calculs : Anti multiples et « Anti-non-… », bonus « +1 pour toucher », conditions de Force/Endurance, de cible et de mots-clés mieux lues.']},
  { v: '1.38.1', date: '2026-10-18', notes: ['Calculs : les règles conditionnées par « Faction d\'armée est … » et par « Doctrine … active » sont maintenant évaluées automatiquement (avant, 60 % des Touches létales/soutenues/dévastatrices restaient décochées).','Calculs : « choisissez une unité ennemie » est coché par défaut (à confirmer) ; les choix d\'options (Pactes Sombres…) donnent une case par option.','Capacités accordées en liste à puces (« ont : • [Lance] ») prises en compte.'] },
  { v: '1.38.0', date: '2026-10-18', notes: ['Calculs : toutes les capacités d\'arme accordées par une règle, un meneur, un appui ou un stratagème sont lues (Torrent, Jumelé, Lourd, Tir rapide, Lance, Psychique, Précision…), avec leurs conditions de cible (« non-Monstre/Véhicule »).','Calculs : Touches soutenues D3, « Attaques bonus », Abattage, Tir rapide D6+3 et qualificatifs des Touches fatales / Blessures dévastatrices / Touches soutenues d\'une arme sont pris en compte.','Calculs : annulation du couvert (« ne peut pas bénéficier du Couvert »), couvert accordé à la cible, Furtivité de la cible.','Options « choisissez l\'une des capacités » : une option par ligne au lieu d\'un cumul.'] },
  { v: '1.37.1', date: '2026-10-17', notes: ['Partie : les règles identiques apportées par plusieurs unités (ex. Doctrines de combat) sont fusionnées, avec la liste des sources.','Calculs : « Touches Létales » (et non seulement « Fatales ») est maintenant reconnu, y compris quand il vient d\'un meneur ou d\'un appui rattaché.'] },
  { v: '1.37.0', date: '2026-10-17', notes: ['Option 🇬🇧 English : l\'onglet Règles est aussi disponible en anglais (résumé).'] },
  { v: '1.36.0', date: '2026-10-17', notes: ['Onglet Armées et Creator totalement indépendants de la partie en cours (toujours les listes de la bibliothèque).','Datasheets : coût en points affiché (fiche, listes et détail du Creator).','Option de langue : datasheets, détachements et stratagèmes en anglais d\'origine (boutons 🇫🇷 / 🇬🇧).','Modifier une liste ouvre directement le constructeur du Creator.'] },
  { v: '1.35.1', date: '2026-10-16', notes: ['Données : texte de « Brandir la Bannière » corrigé (Ancien, Gardelame, Terminator, Héros de Compagnie, Gardiens d\'Ultramar).'] },
  { v: '1.35.0', date: '2026-10-16', notes: ['Creator : « Voir le détail » de l\'unité directement dans le Creator (unités à ajouter et unités de la liste), sans changer d\'onglet.'] },
  { v: '1.34.1', date: '2026-10-16', notes: ['Creator : lien « Datasheet » aussi sur les unités à ajouter.'] },
  { v: '1.34.0', date: '2026-10-16', notes: ['Creator : points affichés sur les unités ajoutables, seules celles qui rentrent dans les points restants sont proposées (« Points insuffisants » sinon).','Creator : lien « Datasheet » sur chaque unité de la liste.'] },
  { v: '1.33.3', date: '2026-10-16', notes: ['Ouvrir une partie : plus de confirmation inutile (seulement si une partie en cours n\'est pas enregistrée).'] },
  { v: '1.33.2', date: '2026-10-16', notes: ['Liste adverse en partie : la flèche (et le retour du téléphone) revient à la partie en cours.'] },
  { v: '1.33.1', date: '2026-10-16', notes: ['Liste adverse : une ligne par unité (nom, points, E, Sv, effectif, PV), tout le reste dans « Voir le détail ».'] },
  { v: '1.33.0', date: '2026-10-16', notes: ['Partie : PC adverses affichés (lecture seule, partie en ligne).','« À ne pas oublier » : replié par défaut, placé au-dessus du choix d\'unité, rappels trop génériques retirés.'] },
  { v: '1.32.1', date: '2026-10-16', notes: ['Liste adverse : « Voir le détail » placé juste sous le nom de chaque unité.'] },
  { v: '1.32.0', date: '2026-10-16', notes: ['Partie : bouton « ⚔️ Adversaire » toujours en haut (onglet Adverse supprimé).','Partie locale : plus de bloc « Partie en ligne » ni d\'attente d\'adversaire, plus de message de création ni de bouton de sauvegarde auto (💾 conservé).'] },
  { v: '1.31.1', date: '2026-10-16', notes: ['Nouvelle partie : plus d\'adversaire fantôme resté d\'une partie précédente.'] },
  { v: '1.31.0', date: '2026-10-16', notes: ['Nouvelle partie locale : choix de la liste adverse (plus tard / import PDF ALN ou NoobHammer40k / une liste de l\'appli).','Les PDF exportés par NoobHammer40k contiennent la liste complète : ils se réimportent tels quels (adversaire ou onglet Armées).'] },
  { v: '1.30.1', date: '2026-10-16', notes: ['Datasheets : les noms d\'unités cités dans le texte des aptitudes sont aussi des liens.'] },
  { v: '1.30.0', date: '2026-10-16', notes: ['Datasheets : les unités citées (Peut rejoindre, Meneurs possibles) sont des liens ; « Retour » revient à la fiche précédente.'] },
  { v: '1.29.0', date: '2026-10-16', notes: ['Creator : bouton « Sauvegarder » (nouvelle liste ou modification) qui enregistre et revient à l\'accueil du Creator.'] },
  { v: '1.28.1', date: '2026-10-16', notes: ['Correction d\'une erreur de syntaxe de la v1.28.0.'] },
  { v: '1.28.0', date: '2026-10-16', notes: [
    'Creator : on arrive sur « Nouvelle liste / Modifier une armée », les options se déplient au clic.',
    'Creator : code YellowScribe retiré.'
  ] },
  { v: '1.27.1', date: '2026-10-16', notes: [
    'PDF : aptitudes complètes (plus de texte tronqué) ; les règles de déploiement / transport / téléportation sont ignorées.'
  ] },
  { v: '1.27.0', date: '2026-10-16', notes: [
    'PDF : toujours une seule page A4 (police la plus grande possible qui tient).',
    'PDF : colonne Aptitude = effets de jeu résumés (sans titres, sans Meneur / Doctrines / etc.).'
  ] },
  { v: '1.26.0', date: '2026-10-16', notes: [
    'PDF : police plus grande, colonnes chiffrées au plus étroit, « Nb » = 1 pour les figurines seules.',
    'PDF : équipements des sergents en rouge, aptitudes des chefs/appuis agissant sur leur unité en rouge, chefs et appuis gardés avec leur unité.',
    'PDF : colonne de droite avec les stratagèmes non génériques de la liste.'
  ] },
  { v: '1.25.0', date: '2026-10-16', notes: [
    'Export PDF repensé comme ton tableur Salamander : un bloc par unité (Pt, figurine, profil M/E/SV/PV/CD/CO, aptitudes) avec un tableau d\'armes aligné (P, A, C/T, F, PA, D, mots-clés d\'arme).',
    'Mots-clés sous chaque unité, chefs et appuis regroupés ; une seule page si possible, sinon armes condensées sur 2-3 pages.'
  ] },
  { v: '1.24.0', date: '2026-10-16', notes: [
    'Export PDF : une seule page A4 paysage, tout dans un tableau (une ligne par unité : figurines, points, profil, armes principales, aptitudes, mots-clés). Chefs et appuis regroupés sous leur unité. La taille du texte s\'adapte à la longueur de la liste.'
  ] },
  { v: '1.23.0', date: '2026-10-16', notes: [
    'Export PDF repensé : chefs et appuis regroupés avec l\'unité qu\'ils rejoignent, bandeau d\'unité, caractéristiques encadrées, mots-clés, tableau d\'armes aligné (portée, attaques, touche, force, PA, dégâts, capacités) et aptitudes dans des encarts séparés.'
  ] },
  { v: '1.22.0', date: '2026-10-16', notes: [
    'Armées : un seul encart « Importer une liste » avec trois onglets (PDF ALN, Texte / BBCode, JSON) ; le message bleu de confirmation est supprimé (les avertissements restent).',
    'Armées : bouton « 📄 PDF » sur chaque armée pour exporter la liste en PDF (détachements, règles, unités, équipement, armes, aptitudes).'
  ] },
  { v: '1.21.2', date: '2026-10-16', notes: [
    'Armées : suppression du message au-dessus de « Nouvelle liste » et de la mention « (autre appareil) » dans les noms.'
  ] },
  { v: '1.21.1', date: '2026-10-16', notes: [
    'Correctif : le message « partie rapide non enregistrée en cours » ne s\'affiche plus à tort dans l\'onglet Parties.'
  ] },
  { v: '1.21.0', date: '2026-10-16', notes: [
    'Parties : « Nouvelle partie » est un bouton. Il propose partie locale (liste adverse facultative) ou en ligne (par code ou en invitant un ami), le choix de ta liste, puis la création.',
    'Le bouton « Partie rapide » est supprimé. Rejoindre une partie par code ou invitation reste dans une carte à part.'
  ] },
  { v: '1.20.0', date: '2026-10-16', notes: [
    'Parties : c\'est la partie qui a une liste associée (et non l\'inverse). Elle s\'affiche en tête de la partie, et tu peux en changer depuis l\'onglet Armées pendant la partie.',
    'Les listes de la bibliothèque ne portent plus aucune mention de partie.'
  ] },
  { v: '1.19.0', date: '2026-10-16', notes: [
    'Armées : liste compacte (nom, faction, points). Touche une armée pour voir son détail : détachements, règles d\'armée et de détachement, puis unités repliées (nom, figurines, points) que tu dépliles pour voir profil, équipement, armes et aptitudes.'
  ] },
  { v: '1.18.0', date: '2026-10-16', notes: [
    'Amis : ajoute un ami par son pseudo, accepte les demandes, et invite-le à une partie en ligne en un clic (en plus du système de code). Les invitations apparaissent sur l\'accueil.',
    'Accueil : suppression des blocs « partie en cours ».'
  ] },
  { v: '1.17.1', date: '2026-10-16', notes: [
    'Le compte et la connexion sont maintenant sur la page d\'accueil.'
  ] },
  { v: '1.17.0', date: '2026-10-16', notes: [
    'Comptes (Infos) : crée un compte (pseudo, email, mot de passe) pour retrouver tes armées et tes parties sur tous tes appareils, avec fusion automatique. Prépare la future liste d\'amis.'
  ] },
  { v: '1.16.2', date: '2026-10-16', notes: [
    'Lisibilité : les mots-clés sélectionnés (orange sur orange) et les listes déroulantes (texte clair sur fond blanc) sont de nouveau lisibles.'
  ] },
  { v: '1.16.1', date: '2026-10-16', notes: [
    'Assistant : chaque unité propose son équipement de base, les options payantes retenues, la liste des armes (★ = armes utilisées en priorité) et toutes ses règles et aptitudes dépliables ; les règles et stratagèmes du détachement et le texte de l\'amélioration choisie sont consultables.',
    'Assistant : les options payantes retenues sont transmises à Creator avec la liste.'
  ] },
  { v: '1.16.0', date: '2026-10-16', notes: [
    'Assistant : plusieurs styles de jeu combinables, mots-clés à privilégier (✓) ou exclure (✗) avec filtre, et un champ libre en français (« beaucoup de Terminators, 2 Dreadnought, sans aéronefs… ») avec récapitulatif de ce qui a été compris.',
    'Assistant : réglages avancés (chefs, taille des escouades, doublons, héros épiques, aéronefs).',
    'Assistant : pour chaque unité, rôle, raisons du choix et objectif de jeu, avec profil et armes clés.'
  ] },
  { v: '1.15.0', date: '2026-10-16', notes: [
    'Nouvel onglet « Assistant » (sans IA générative) : choisis faction, chapitre, format, style de jeu, détachement et mot-clé ; l\'appli compose 3 listes (Ligne pour les objectifs, chefs rattachés, seigneur de bataille, améliorations) à ouvrir dans Creator ou à créer directement.',
    'Correctif : un détachement sans coût de points n\'affiche plus « ( pt) ».'
  ] },
  { v: '1.14.1', date: '2026-10-15', notes: [
    'Les imports (PDF, texte ALN, BBCode, JSON) restent dans l\'onglet « Armées » ; Creator ne garde que « Nouvelle liste » et « Modifier une armée ».'
  ] },
  { v: '1.14.0', date: '2026-10-15', notes: [
    'Armées : l\'onglet présente maintenant la liste de tes armées (choisir, modifier, supprimer) avec le détail de l\'armée choisie.',
    'Creator : trois modes — Construire, Importer (PDF, texte ALN, BBCode, JSON) et Modifier (unités, règles, renommer). Une liste construite peut être rouverte dans le constructeur et mise à jour.',
    'Accueil : titre en haut, encart « Comment ça marche » supprimé.'
  ] },
  { v: '1.13.0', date: '2026-10-15', notes: [
    'Onglets réordonnés : Accueil, Armées, Parties, Adverse, Creator, Datasheets, Stratagèmes, Règles, Infos (« Liste » devient « Creator », « Base » devient « Datasheets »).',
    'Nouvel onglet « Règles » : règles de base de la 11e édition résumées en français (concepts, phases, décor, objectifs, stratagèmes, actions, transports, unités rattachées, réserves, aéronefs, aptitudes de base) avec recherche.',
    'Stratagèmes de base mis à jour d\'après les règles de la 11e (Tir d\'Alerte en fin de Mouvement adverse, Intervention Héroïque, Contre-offensive, etc.).'
  ] },
  { v: '1.12.2', date: '2026-10-15', notes: [
    'Création de liste : choix du seigneur de bataille (👑), repris dans l\'armée et dans le code YellowScribe.',
    'Correctif : les descriptifs d\'aptitudes ne commencent plus par un titre parasite avec des chiffres (ex. « CHEF24.22 »).'
  ] },
  { v: '1.12.1', date: '2026-10-15', notes: [
    'Création de liste : zones repliables (réglages, chapitre, détachements, ajout, chaque unité) + « Tout replier / déplier ».',
    'Création de liste : les unités peuvent être renommées (le nom est repris dans l\'armée).',
    'Partie : les stratagèmes dont la cible ne correspond pas aux mots-clés de l\'unité sont masqués (bouton pour les afficher).',
    'Armées importées : détachements, règles, stratagèmes et améliorations traduits en français automatiquement.'
  ] },
  { v: '1.12.0', date: '2026-10-15', notes: [
    'Création de liste (Space Marines) : choix du chapitre ; les détachements et unités propres à un autre chapitre sont masqués.',
    'Mots-clés : affichés sur les unités, recherche par nom ou mot-clé, filtre par mot-clé (Création de liste et Base), touche un mot-clé d\'une fiche pour lister les unités qui l\'ont.',
    'Améliorations, stratagèmes : filtrés selon les mots-clés de l\'unité (« Figurine X uniquement », cible du stratagème).',
    'Traductions : noms de mots-clés, types de stratagèmes/aptitudes et textes de l\'appli (Choc de Bataille, Tir d\'Alerte, etc.) passés en français.'
  ] },
  { v: '1.11.1', date: '2026-10-15', notes: [
    'Traduction française complète des descriptifs Wahapedia (stratagèmes, améliorations, règles, capacités) : plus aucun texte en anglais dans la base.',
    'Traduction au mieux : la terminologie peut différer légèrement de la version française officielle.'
  ] },
  { v: '1.11.0', date: '2026-10-15', notes: [
    'Onglet « Base » rétabli (consultation des données Wahapedia).',
    'Création de liste : « Ajouter une unité » est maintenant au-dessus des unités ajoutées.',
    'Le code YellowScribe se trouve désormais dans l\'onglet « Armée ».',
    'Traductions : tous les noms (détachements, stratagèmes, améliorations, capacités) sont en français ; une grande partie des descriptifs aussi, le reste est signalé « EN ».'
  ] },
  { v: '1.10.1', date: '2026-10-15', notes: [
    'Correctif : l\'appli ne démarre plus sur « Liste » et ne recharge plus en boucle si les données de la base sont introuvables (message + bouton Réessayer).'
  ] },
  { v: '1.10.0', date: '2026-10-15', notes: [
    'Création de liste : générateur de texte YellowScribe (noms anglais, format application GW) avec bouton Copier.'
  ] },
  { v: '1.9.1', date: '2026-10-15', notes: [
    'Création de liste : points calculés automatiquement (taille de l\'unité, 1re/2e puis 3e+ unité identique) et équipements payants.'
  ] },
  { v: '1.9.0', date: '2026-10-15', notes: [
    'Nouvel onglet « Liste » (remplace « Base ») : crée une liste d\'armée en choisissant faction, format, détachements, unités, meneurs/appuis, améliorations, armes et aptitudes.',
    'Les stratagèmes et règles des détachements choisis sont ajoutés à l\'armée créée.',
    'Les points des unités sont à saisir (absents de la base) ; les améliorations ajoutent leur coût.'
  ] },
  { v: '1.8.1', date: '2026-10-15', notes: [
    'Base Wahapedia : ~1 800 noms d\'armes traduits en français (profils compris, ex. « Lance-missiles - krak »).',
    'Les noms et textes encore en anglais restent repérés « EN ».'
  ] },
  { v: '1.8.0', date: '2026-10-15', notes: [
    'Nouvel onglet « Base » : 1 501 fiches d\'unités Wahapedia (11e) avec profils, armes, aptitudes, mots-clés, meneurs possibles, et les détachements (règles, améliorations, stratagèmes).',
    'Utiliser une fiche comme cible, l\'ajouter à son armée, ou ajouter les stratagèmes d\'un détachement à son armée.',
    'À l\'import d\'un PDF ALN, les unités sans arme (ex. Custodiens Allarus) sont complétées automatiquement depuis la base.',
    'Traduction française en cours : les textes pas encore traduits sont repérés « EN ».'
  ] },
  { v: '1.7.1', date: '2026-10-15', notes: ['Les mises à jour s\'affichent dès la réouverture de l\'appli (chargement réseau d\'abord, cache hors connexion).'] },
  { v: '1.7.0', date: '2026-10-15', notes: [
    'Numéro de version et notes de version dans l\'onglet Infos.',
    'Unités détruites grisées (☠) dans les listes et non ciblables côté adverse.',
    'Section « Cible » masquée quand une armée adverse est chargée : la cible vient de sa liste.',
    'Armées liées aux parties : chaque partie a sa copie de ton armée et son adversaire ; ta bibliothèque reste intacte.',
    'Mise à jour automatique : bandeau « Nouvelle version disponible ».',
    'Import PDF ALN étendu à toutes les factions : meneurs/appuis rattachés, tableaux d\'armes complexes, stratagèmes de tous les détachements.',
    'Nouvelles formulations d\'effets reconnues dans les calculs (+N Attaques/Force/PA, −1 à la touche adverse…).'
  ] },
  { v: '1.0.0', date: '2026-10-01', notes: ['Première version : import ALN (texte, BBCode, PDF), calcul des jets, stratagèmes, armée adverse, parties, jeu en ligne.'] }
];
