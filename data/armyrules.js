/* Règles d'armée par faction (résumés en français, d'après Wahapedia 11e). */
window.ARMYRULES = {
  SM: { names: ['space marines', 'adeptus astartes'], rules: [
    { name: 'Doctrines de combat', text: "Au début de votre phase de Commandement, choisissez une doctrine : elle s'applique à vos unités ADEPTUS ASTARTES jusqu'à votre prochaine phase de Commandement.\n• Doctrine d'assaut : une Avance n'empêche pas de déclarer une charge.\n• Doctrine dévastatrice : les attaques à distance gagnent [ASSAULT].\n• Doctrine tactique : un Repli n'empêche ni de tirer ni de déclarer une charge.\nChaque doctrine ne peut être choisie qu'une fois par bataille (sauf mention contraire). Une seule doctrine active par unité." },
    { name: 'Stratège transhumain', pdf: false, text: "Au début de chaque round de bataille, si le porteur est votre SEIGNEUR DE GUERRE, vous gagnez 1 PC." },
    { name: 'Librarius', pdf: false, text: "Les PSYKER ADEPTUS ASTARTES ont un niveau de psyker ; chaque pouvoir psychique a un niveau psychique. Par round, une unité peut utiliser des pouvoirs dont la somme des niveaux ne dépasse pas son niveau de psyker (ex. niveau 3 : trois pouvoirs de niveau 1, ou 1+2, ou un de niveau 3)." },
    { name: 'Chapitres', pdf: false, text: "Le second mot-clé de Faction d'une unité désigne son Chapitre. Une armée ne peut pas contenir d'unités de plusieurs Chapitres." },
    { name: 'Mouvements spéciaux', pdf: false, text: "• Débarquement choc : une unité embarquée (qui n'a pas embarqué durant la phase) se déploie à 3\" du transport ; elle ne peut pas charger ce tour.\n• Débarquement d'assaut : idem à 3\", mais seulement si le transport n'a effectué ni Avance ni Repli pendant la phase." },
    { name: 'Règles de Chapitre', pdf: false, text: "• Héritiers de Sigismond (Black Templars) : aucun PSYKER ; pas de Gladiator, Impulsor, Repulsor ni Repulsor Executioner.\n• Le Ravenwing (Dark Angels) : les unités MOUNTED et VEHICLE FLY amies ont RAVENWING.\n• Le Deathwing (Dark Angels) : les TERMINATOR (et quelques unités de vétérans, Land Raider, Repulsor, DREADNOUGHT) ont DEATHWING.\n• Recrues vétérans (Deathwatch) : pas de Scout Squad, Terminator Squad ni Terminator Assault Squad.\n• Malédiction du Wulfen (Space Wolves) : à moins de 6\" d'un PERSONNAGE SPACE WOLVES ami (hors WULFEN) ou 12\" d'un WOLF PRIEST, hors choc de bataille : INFANTRY +1 OC, VEHICLE +3 OC. Chaque WULFEN compte pour 2 modèles en transport." }
  ] },
  LoV: { names: ['leagues of votann', 'votann'], rules: [
    { name: 'Efficacité prioritaire', text: "Vos unités LEAGUES OF VOTANN ont en permanence soit Acquisition hostile, soit Prise de contrôle fortifiée, selon vos Points de Rendement (YP).\n• Début de bataille : Acquisition hostile jusqu'à votre prochaine phase de Commandement.\n• Fin de votre phase de Commandement : moins de 7 YP → Acquisition hostile ; 7 YP ou plus → Prise de contrôle fortifiée." },
    { name: 'Acquisition hostile', text: "• +1 pour toucher quand une unité attaque une unité ennemie à portée d'un ou plusieurs objectifs.\n• Vous pouvez relancer les jets d'Avance et de charge de l'unité." },
    { name: 'Prise de contrôle fortifiée', text: "• +1 pour toucher si l'unité attaquante est à portée d'un objectif que vous contrôlez.\n• Quand une attaque cible l'unité : si sa Force dépasse l'Endurance de l'unité (et que ce n'est pas un VEHICLE), −1 pour blesser." },
    { name: 'Points de Rendement (YP)', text: "À la fin de la phase de Commandement de chaque joueur : +1 YP si vous contrôlez un objectif dans votre zone de déploiement. À partir du 2e round, +1 YP supplémentaire pour chaque condition remplie : contrôler un objectif hors de votre zone ; en contrôler deux ou plus hors de votre zone ; en contrôler plus que l'adversaire. Les YP sont comptés avant de déterminer la capacité active. Dépenser des YP réduit le total (jamais sous 0) ; sans assez de YP, la règle est inutilisable. La capacité ne change qu'à la fin de la phase de Commandement." }
  ] },
  EC: { names: ["emperor's children", 'emperors children'], rules: [
    { name: 'Chercheurs de sensations', text: "Une unité peut tirer et déclarer une charge à un tour où elle a fait une Avance ou un Repli. Elle ne peut pas cibler une unité dont elle était engagée au début du tour, ni une unité déjà ciblée par une charge ou une attaque d'une autre unité durant cette phase." },
    { name: "Pacte d'Excès", pdf: false, text: "À la constitution de l'armée, on ne peut pas choisir LEGIONS OF EXCESS comme faction d'armée (sauf mention contraire)." },
    { name: 'Points de pacte (Pledges to the Dark Prince)', pdf: false, text: "Au début de chaque round, si votre SEIGNEUR DE GUERRE est sur le champ de bataille, annoncez un nombre d'unités ennemies à détruire. À la fin du round, s'il est atteint, vous gagnez autant de points de pacte ; sinon aucun, et le SEIGNEUR DE GUERRE subit D3 blessures mortelles. Bonus cumulatifs des unités EMPEROR'S CHILDREN :\n• 1+ : relance des 1 pour toucher.\n• 3+ : relance des 1 pour blesser.\n• 5+ : armes de mêlée LETHAL HITS et SUSTAINED HITS 1.\n• 7+ : coup critique sur un 5+ non modifié pour toucher." }
  ] },
  TS: { names: ['thousand sons'], rules: [
    { name: 'Cabale de sorciers', text: "Au début de votre phase de Tir, des modèles ayant cette règle peuvent tenter des Rituels : choisissez un modèle n'ayant pas encore tenté de Rituel ce tour et un Rituel qu'aucun modèle n'a tenté ce tour, puis faites un test Psychique : 2D6.\n• Canaliser le Warp (facultatif) : lancez 1D6 de plus ; si le test contient un double ou un triple, l'unité du modèle subit D3 blessures mortelles.\n• Si le total est ≥ à la Charge de Warp du Rituel, il est manifesté." },
    { name: 'Rituel : Ruine du destin (Charge 5)', text: "Unité ennemie visible à 24\". Jusqu'à la fin de la phase, les attaques de vos THOUSAND SONS / SCINTILLATING LEGIONS contre elle relancent les 1 pour toucher. Test de 10+ : relance complète des jets pour toucher." },
    { name: 'Rituel : Surge temporel (Charge 6)', text: "Unité amie THOUSAND SONS / SCINTILLATING LEGIONS non engagée, visible à 24\" : mouvement Normal de D6\" ; test de 10+ : 6\". Elle ne peut pas charger ce tour." },
    { name: 'Rituel : Foudre du destin (Charge 7)', text: "Unité ennemie visible à 24\" (Lone Operative non attachés exclus au-delà de 12\") : D3 blessures mortelles ; test de 11+ : D3+3." },
    { name: 'Rituel : Torsion du sort (Charge 9)', text: "Unité ennemie visible à 24\". Jusqu'à la fin de la phase, les attaques de vos THOUSAND SONS / SCINTILLATING LEGIONS contre elle ont +1 de Pénétration d'armure ; test de 12+ : +2." },
    { name: 'Pacte de Sorcellerie', pdf: false, text: "À la constitution de l'armée, on ne peut pas choisir SCINTILLATING LEGIONS comme faction d'armée (sauf mention contraire)." }
  ] }
};
window.armyRulesFor = function (a) {
  if (!a) return null; const R = window.ARMYRULES || {}; const code = (a.build && a.build.fac) || a.facCode || '';
  if (code && R[code]) return { code, rules: R[code].rules };
  const n = String(a.faction || '').toLowerCase();
  for (const k in R) if (R[k].names.some((x) => n.includes(x))) return { code: k, rules: R[k].rules };
  return null;
};
