/* Numéro de version + notes de version. À mettre à jour à chaque publication (sw.js s'en sert pour renouveler le cache). */
var APP_VERSION = '1.69.73';
var APP_RELEASES = [
  { v:'1.69.73', date:'2026-12-01', notes:['Livret PDF : noms des règles et des aptitudes mis en évidence, texte à la ligne ; aptitudes à valeur variable (Destruction Néfaste D3/D6…) listées une seule fois'] },
  { v:'1.69.72', date:'2026-12-01', notes:['Export PDF : bouton « PDF », aperçu uniquement sur PC ; livret : images sans cadre centrées, palette bleue avec touches chaudes (E, Sv, PV), équipement sous les caractéristiques, aptitudes à droite du tableau d\'armes'] },
  { v:'1.69.71', date:'2026-12-01', notes:['Livret PDF : deux colonnes (deux A5) exploitées sur toute leur largeur, unités empilées, cadres arrondis et couleurs douces'] },
  { v:'1.69.70', date:'2026-12-01', notes:['Export PDF : un seul bouton, choix « Une page » ou « Livret », aperçu avant téléchargement ; le livret est en A4 paysage à plier en A5 (aucune fiche sur le pli) : fiches avec image, puis règles, stratagèmes par phase et aptitudes'] },
  { v:'1.69.68', date:'2026-12-01', notes:['Image personnalisée d\'une fiche par lien web (bouton 🖼) : attachée à la fiche, enregistrée dans la base du compte et disponible sur tous les appareils'] },
  { v:'1.69.65', date:'2026-11-30', notes:['Bataille — début de tour : textes d\'explication retirés ; marquage : bouton « Réaliser » à côté de « Défausser », points primaires et secondaires en gros'] },
  { v:'1.69.64', date:'2026-11-30', notes:['Armée adverse (bataille) : un clic sur une unité ouvre sa fiche ; effectif initial seul (plus de PV restants, de +/−, ni des boutons Rétablir, Retirer, Remplacer) ; bouton « Choisir comme cible » supprimé de la fiche'] },
  { v:'1.69.63', date:'2026-11-30', notes:['« Refuser de Céder » (Capitaine en Armure Gravis) : le -1 aux dégâts n\'est plus appliqué à tes propres attaques ; c\'est une réduction des dégâts subis par cette figurine, prise en compte quand elle est dans l\'unité ciblée'] },
  { v:'1.69.62', date:'2026-11-30', notes:['Tous les calculs (manuel, bataille, cible) : détail en 4 parties — Touches / Blessures / Sauvegardes / Dégâts — avec le jet, chaque bonus ou malus et son origine (stratagème, règle d\'armée ou de détachement, doctrine, aptitude, règle de la cible, réglage manuel)'] },
  { v:'1.69.61', date:'2026-11-30', notes:['Calcul bataille : le détail explique désormais pourquoi les dégâts par blessure diffèrent du profil (ex. 2 − 1 réduction de dégâts adverse)'] },
  { v:'1.69.60', date:'2026-11-30', notes:['Calcul cible : « figurines tuées sur N » compte aussi le meneur/appui attaché (ex. 6 + Lucius = 7)'] },
  { v:'1.69.59', date:'2026-11-30', notes:['Calculs manuels : titres « Ma liste » et « Liste adverse » au même format que « Cible »'] },
  { v:'1.69.58', date:'2026-11-30', notes:['Synchronisation : une bataille ou une liste supprimée ne revient plus (empreintes indépendantes de l\'ordre des clés du serveur)'] },
  { v:'1.69.57', date:'2026-11-30', notes:['Votann : titre du détachement « Arsenal de Feu de l\'Âtre » corrigé et texte du stratagème « Munitions à retardement » rétabli ; Tyranides : stratagème « Adaptations hypersensorielles » corrigé'] },
  { v:'1.69.56', date:'2026-11-30', notes:['Rejoindre une partie : texte d\'intro et champ pseudo retirés (le nom de joueur de l\'accueil est utilisé)'] },
  { v:'1.69.55', date:'2026-11-30', notes:['Batailles : les 3 boutons de création ont le même style'] },
  { v:'1.69.54', date:'2026-11-30', notes:['Batailles : bouton Exporter supprimé'] },
  { v:'1.69.53', date:'2026-11-30', notes:['Batailles : 3 boutons (partie locale, partie en ligne, rejoindre) ; « Mes batailles » affiche joueurs (ou listes), date et score ; import de fichier supprimé ; Calculs : dernière bataille par défaut'] },
  { v:'1.69.52', date:'2026-11-30', notes:['Règles : les chapitres ne sont construits qu\'à l\'ouverture (affichage de l\'onglet ~20× plus léger)'] },
  { v:'1.69.51', date:'2026-11-30', notes:['Interne : contexte de l\'onglet Calculs encapsulé (CalcCtx) à la place des échanges d\'état dispersés'] },
  { v:'1.69.50', date:'2026-11-30', notes:['Interne : tableau d\'armes et fenêtres (image, règle, détail de calcul) mutualisés ; la touche Échap ferme aussi la fenêtre de règle'] },
  { v:'1.69.49', date:'2026-11-30', notes:['Interne : fiche d\'unité du Codex et du Creator générée par un seul composant (rendu identique)'] },
  { v:'1.69.48', date:'2026-11-30', notes:['Interne : une seule normalisation de texte (text.js) et un seul module d\'équipement/quantités d\'armes (loadout.js), avec tests'] },
  { v:'1.69.47', date:'2026-11-30', notes:['Démarrage plus rapide : exports PDF/TTS et règles chargés à la demande, images en arrière-plan ; mises à jour en arrière-plan (cache instantané)'] },
  { v:'1.69.46', date:'2026-11-30', notes:['Nettoyage : fichiers et code inutilisés supprimés, historique complet déplacé dans CHANGELOG.md (démarrage plus léger)'] },
  { v:'1.69.45', date:'2026-11-30', notes:['Listes importées (PDF, texte, JSON…) : ouvertes dans le même Creator que les autres listes (si toutes les unités sont reconnues dans la base)'] },
  { v:'1.69.44', date:'2026-11-30', notes:['Creator : encart « Seigneur de bataille » replié par défaut'] },
  { v:'1.69.43', date:'2026-11-30', notes:['Creator : points et nombre d\'unités dans un encart en haut, « Seigneur de bataille » en encart repliable, boutons Tout replier / déplier retirés'] },
  { v:'1.69.42', date:'2026-11-30', notes:['PC : Creator en 3 colonnes (réglages / unités / fiche ou options d\'équipement), sans bouton retour sur la fiche','PC : boutons d\'action de la liste alignés à gauche, à droite du bouton retour'] }
];
/* Historique complet : CHANGELOG.md */
