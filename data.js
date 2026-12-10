/* Données de règles pré-remplies (paraphrasées, 11e édition).
   `verify: true` = coût ou détail à confirmer dans l'appli officielle Warhammer 40,000. */
const PHASES = [
  { id: 'command', label: 'Commandement' },
  { id: 'move', label: 'Mouvement' },
  { id: 'shoot', label: 'Tir' },
  { id: 'charge', label: 'Charge' },
  { id: 'fight', label: 'Combat' },
];

const PHASE_REMINDERS = {
  command: [],
  move: [
    'Arrivées en réserve / infiltration : pense à tes unités en Frappe en profondeur.',
  ],
  shoot: [
    'Couvert = −1 à la touche (plus de bonus à la sauvegarde). Tir plongeant (≥ 3″ plus haut) = +1 CT.',
  ],
  charge: [
    'Un Relance de Commandement sur une charge relance les DEUX dés.',
    'Intervention Héroïque / État d\'Alerte de l\'adversaire se jouent en réaction : pense à les anticiper.',
  ],
  fight: [
    'Rappel : Lance (+1 blessure) n\'agit que si l\'unité a chargé ce tour.',
  ],
};

/* Rappels pendant le tour de l'adversaire (par phase) */
const PHASE_REMINDERS_OPP = {
  command: [],
  move: ['Surveille les arrivées en réserve / Frappe en profondeur adverses.'],
  shoot: ['Couvert = −1 à la touche de l\'attaquant ; pense à tes capacités défensives (invulnérable, Ignorer la douleur…).'],
  charge: ['État d\'Alerte / Intervention héroïque : réactions possibles quand l\'adversaire déclare une charge.'],
  fight: ['Pense aux stratagèmes et aptitudes de réaction au Combat.'],
};

/* Stratagèmes de base (Core). turn: 'mine' | 'opp' | 'either' */
const CORE_STRATS = [
  { id: 'command_reroll', name: 'Relance de Commandement', cp: 1, phases: ['command', 'move', 'shoot', 'charge', 'fight'], turn: 'either', verify: false,
    when: 'N\'importe quelle phase, juste après un jet d\'Avance, de Charge, de Dégâts, de danger, de Touche, de Blessure ou de Sauvegarde pour une unité/figurine amie, ou le nombre d\'attaques d\'une arme.',
    effect: 'Relance ce jet. Si plusieurs dés sont lancés ensemble, relance l\'un d\'eux (un jet de charge se relance en entier).',
    tip: 'Une même unité ne peut pas recevoir deux stratagèmes dans la même phase.' },
  { id: 'insane_bravery', name: 'Courage Insensé', cp: 1, phases: ['command'], turn: 'mine', verify: false,
    when: 'Étape d’ébranlement de ta phase de Commandement, juste avant un jet d’ébranlement pour une unité amie.',
    effect: 'Ce jet d’ébranlement réussit automatiquement.',
    tip: 'Une seule fois par bataille.' },
  { id: 'epic_challenge', name: 'Défi Épique', cp: 1, phases: ['fight'], turn: 'either', verify: false,
    when: 'Phase de Combat, juste après qu\'une unité PERSONNAGE amie est choisie pour combattre.',
    effect: 'Une figurine PERSONNAGE de l\'unité a [PRÉCISION] sur ses armes de mêlée jusqu\'à la fin de la phase.',
    tip: '' },
  { id: 'explosives', name: 'Explosifs', cp: 1, phases: ['shoot'], turn: 'mine', verify: false,
    when: 'Ta phase de Tir, avec une unité EXPLOSIFS/GRENADES non engagée, éligible pour tirer et sans Avance ce tour.',
    effect: 'Choisis une figurine EXPLOSIFS/GRENADES et une unité ennemie non engagée, visible et à 8" ou moins : lance 6D6, chaque 4+ inflige 1 blessure mortelle.',
    tip: '' },
  { id: 'rapid_ingress', name: 'Arrivée Précipitée', cp: 1, phases: ['move'], turn: 'opp', verify: false,
    when: 'À la fin de la phase de Mouvement ADVERSE, avec une unité amie en réserves stratégiques (hors AÉRODYNE).',
    effect: 'L\'unité fait un mouvement d\'Insertion.',
    tip: 'Impossible au premier round.' },
  { id: 'fire_overwatch', name: 'État d\'Alerte', cp: 1, phases: ['move'], turn: 'opp', verify: false,
    when: 'À la fin de la phase de Mouvement ADVERSE, avec une unité amie non engagée (hors TITANESQUE).',
    effect: 'L\'unité tire en tir au jugé : une seule unité ennemie visible à 24", touche seulement sur 6 non modifié, pas de relance.',
    tip: 'Tir au jugé : seule une unité visible à 24" ou moins peut être ciblée.' },
  { id: 'smokescreen', name: 'Écran de Fumée', cp: 1, phases: ['shoot'], turn: 'opp', verify: false,
    when: 'Début de la phase de Tir ADVERSE, avec une unité amie FUMIGÈNES.',
    effect: 'Jusqu\'à la fin de la phase, la cible bénéficie du couvert contre les attaques si c\'est l\'unité FUMIGÈNES ou si elle n\'est pas entièrement visible à cause de figurines FUMIGÈNES.',
    tip: 'Inutile si l\'attaquant a [IGNORE LE COUVERT] ou [TORRENT].' },
  { id: 'heroic_intervention', name: 'Intervention Héroïque', cp: 1, phases: ['charge'], turn: 'opp', verify: false,
    when: 'À la fin de la phase de Charge ADVERSE, avec une unité amie non engagée à 12" ou moins d\'un ennemi (un VÉHICULE seulement s\'il est PERSONNAGE/WALKER).',
    effect: 'Résous une charge avec ton unité. Mode « Bondir à la défense » : seulement les unités ennemies qui ont chargé. Mode « Dans la mêlée » (+1 PC) : jet de charge plafonné à 6, toute unité ennemie à 6" ou moins.',
    tip: '' },
  { id: 'counteroffensive', name: 'Contre-offensive', cp: 2, phases: ['fight'], turn: 'opp', verify: false,
    when: 'Étape de combat de la phase de Combat ADVERSE, juste après qu\'une unité ennemie a résolu ses attaques.',
    effect: 'Une unité amie éligible pour combattre a Combat en Premier jusqu\'à la fin de la phase et doit être la prochaine unité que tu choisis pour combattre.',
    tip: 'Ne peut pas être utilisé pendant ton propre tour.' },
  { id: 'crushing_impact', name: 'Impact Écrasant', cp: 1, phases: ['charge'], turn: 'mine', verify: false,
    when: 'Ta phase de Charge, juste après qu\'une unité MONSTRE/VÉHICULE amie termine un mouvement de charge.',
    effect: 'Choisis une unité ennemie engagée et une figurine de ton unité engagée avec elle : lance autant de D6 que son Endurance ; chaque 5+ = 1 blessure mortelle à l\'ennemi (max 6), chaque 1 = 1 blessure mortelle à ton unité.',
    tip: '' },
];

const UNIT_ABILITY_PHASES = [
  { id: 'all', label: 'Toujours' }, { id: 'command', label: 'Cmd' }, { id: 'move', label: 'Mvt' },
  { id: 'shoot', label: 'Tir' }, { id: 'charge', label: 'Charge' }, { id: 'fight', label: 'Combat' },
  { id: 'def', label: 'Défense' },
];

const TARGET_KEYWORDS = [
  ['infantry', 'Infanterie'], ['vehicle', 'Véhicule'], ['monster', 'Monstre'], ['character', 'Personnage'],
  ['swarm', 'Nuée'], ['fly', 'Volant'], ['titanic', 'Titanesque'],
];

/* Version anglaise (paraphrasée) des stratagèmes de base, utilisée quand l'appli est en anglais */
const CORE_STRATS_EN = {
  command_reroll: { name: 'Command Re-roll', when: 'Any phase, just after you make an advance, charge, damage, hazard, hit, wound or saving roll for a friendly unit/model, or roll for the number of attacks of a weapon.', effect: 'Re-roll that roll. If several dice were rolled together, re-roll one of them (a charge roll is re-rolled in full).', tip: 'The same unit cannot be targeted by the same stratagem twice in a phase.' },
  insane_bravery: { name: 'Insane Bravery', when: 'Battle-shock step of your Command phase, just before you take a battle-shock test for a friendly unit.', effect: 'That battle-shock test is automatically passed.', tip: 'Once per battle.' },
  epic_challenge: { name: 'Epic Challenge', when: 'Fight phase, just after a friendly CHARACTER unit is selected to fight.', effect: 'One CHARACTER model in that unit has [PRECISION] on its melee weapons until the end of the phase.', tip: '' },
  explosives: { name: 'Explosives', when: 'Your Shooting phase, with an unengaged EXPLOSIVES/GRENADES unit that is eligible to shoot and did not advance this turn.', effect: 'Select one EXPLOSIVES/GRENADES model and one unengaged, visible enemy unit within 8": roll 6D6, each 4+ inflicts 1 mortal wound.', tip: '' },
  rapid_ingress: { name: 'Rapid Ingress', when: 'End of your OPPONENT’S Movement phase, with a friendly unit in strategic reserves (excluding AIRCRAFT).', effect: 'That unit makes an ingress move.', tip: 'Not in the first battle round.' },
  fire_overwatch: { name: 'Fire Overwatch', when: 'End of your OPPONENT’S Movement phase, with an unengaged friendly unit (excluding TITANIC).', effect: 'That unit snap shoots: one visible enemy unit within 24" only, hits only on an unmodified 6, no re-rolls.', tip: 'Snap shooting: only a visible unit within 24" can be targeted.' },
  smokescreen: { name: 'Smokescreen', when: 'Start of your OPPONENT’S Shooting phase, with a friendly SMOKE unit.', effect: 'Until the end of the phase, the target has cover against attacks if it is the SMOKE unit or is not fully visible because of SMOKE models.', tip: 'Useless if the attacker has [IGNORES COVER] or [TORRENT].' },
  heroic_intervention: { name: 'Heroic Intervention', when: 'End of your OPPONENT’S Charge phase, with an unengaged friendly unit within 12" of an enemy (a VEHICLE only if it is a CHARACTER/WALKER).', effect: 'Your unit declares and resolves a charge. “Leap to defend” mode: only enemy units that charged. “Into the fray” mode (+1 CP): charge roll capped at 6, any enemy unit within 6".', tip: '' },
  counteroffensive: { name: 'Counter-offensive', when: 'Fight step of your OPPONENT’S Fight phase, just after an enemy unit has resolved its attacks.', effect: 'One eligible friendly unit has Fights First until the end of the phase and must be the next unit you select to fight.', tip: 'Cannot be used during your own turn.' },
  crushing_impact: { name: 'Crushing Impact', when: 'Your Charge phase, just after a friendly MONSTER/VEHICLE unit ends a charge move.', effect: 'Select one engaged enemy unit and one model of your unit engaged with it: roll as many D6 as its Toughness; each 5+ = 1 mortal wound to the enemy (max 6), each 1 = 1 mortal wound to your unit.', tip: '' },
};
const PHASES_EN = { command: 'Command', move: 'Movement', shoot: 'Shooting', charge: 'Charge', fight: 'Fight', all: 'Always', def: 'Defence' };
