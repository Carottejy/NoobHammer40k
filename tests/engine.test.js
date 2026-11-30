/* Tests de caractérisation du moteur, des effets et des filtres de mots-clés :  node --test tests/ */
const test = require('node:test'); const assert = require('node:assert/strict');
require('../text.js'); const Engine = require('../engine.js'); const Effects = require('../effects.js'); const Kw = require('../kwfilter.js'); const Importer = require('../importer.js');
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, (m || '') + ' ' + a + ' ≠ ' + b);
const W = (ab, extra) => Object.assign({ name: 'x', range: '24', A: '2', skill: '3+', S: '4', AP: '-1', D: '1', abilities: ab || '' }, extra || {});
const run = (ab, over) => Engine.compute(Object.assign({ mode: 'ranged', weapon: W(ab), nModels: 10, situation: { moved: 'stationary' }, target: { T: 4, sv: '3+', inv: 0, fnp: 0, W: 2, models: 10, kw: [] }, mods: {}, battleShocked: false }, over || {})).expected;

test('profil de base : 20 attaques, 3+ pour toucher, F4 vs E4, sauvegarde 3+ avec PA-1', () => {
  const e = run(''); close(e.attacks, 20); close(e.hits, 40 / 3); close(e.wounds, 20 / 3); close(e.unsaved, 10 / 3); close(e.damage, 10 / 3); close(e.kills, 5 / 3);
});
test('Touches soutenues 1 : +1 touche sur chaque critique', () => { const e = run('Touches soutenues 1'); close(e.hits, 50 / 3); close(e.damage, 25 / 6); });
test('Coups fatals : les critiques blessent automatiquement', () => { const e = run('Coups fatals'); close(e.hits, 40 / 3); close(e.damage, 25 / 6); });
test('Blessures dévastatrices : blessures mortelles sans sauvegarde', () => { const e = run('Blessures dévastatrices'); close(e.mortal, 20 / 9); close(e.damage, 40 / 9); });
test('capacités sans effet hors conditions (Tir rapide hors mi-portée)', () => { close(run('Tir rapide 1').attacks, 20); });
test('Tir rapide 1 à mi-portée : +1 attaque par figurine', () => { close(run('Tir rapide 1', { situation: { moved: 'stationary', halfRange: true } }).attacks, 30); });
test('parseAbilities reconnaît FR et EN', () => {
  assert.ok(Engine.parseAbilities('Lourd, Touches soutenues 1').heavy); assert.ok(Engine.parseAbilities('Heavy').heavy); assert.ok(Engine.parseAbilities('Torrent').torrent);
});
test('parseDice', () => { close(Engine.parseDice('D6+1').avg, 4.5); close(Engine.parseDice('2D3').avg, 4); close(Engine.parseDice('3').avg, 3); });

test('Effects : un bonus à la touche est lu dans le texte', () => {
  const it = Effects.parseText('Ajoutez 1 au jet de touche pour les attaques de cette unité.');
  assert.equal(it.length, 1); assert.equal(it[0].mods.hit, 1); assert.equal(Effects.aggregate(it).hit, 1);
});
test('Effects : agrégation de plusieurs bonus', () => {
  const a = Effects.aggregate(Effects.parseText('Ajoutez 1 au jet de touche. Ajoutez 1 au jet de blessure.')); assert.equal(a.hit, 1); assert.equal(a.wound, 1);
});
test('Kw : condition de mots-clés sur une unité', () => {
  assert.equal(typeof Kw.ok, 'function'); assert.equal(Kw.norm('Infanterie'), Kw.norm('INFANTERIE'));
});
test('Importer : lecture d\'une liste texte minimale', () => {
  const r = Importer.parseList('Ma liste (Space Marines) [500 pts]\n\nINFANTERIE\n- Escouade Intercessors (80 pts)\n'); assert.ok(r && Array.isArray(r.units));
});

test('Effects : « Refuser de Céder » (-1 D aux attaques allouées à cette figurine) est un effet défensif, pas un malus à nos dégâts', () => {
  const it = Effects.parseText('Les attaques allouées à cette figurine ont -1 D.');
  assert.equal(it.length, 1); assert.equal(it[0].side, 'def'); assert.equal(it[0].mods.dmgRed, 1); assert.equal(it[0].mods.dmg, undefined); assert.equal(it[0].onModel, true);
  assert.equal(Effects.evalItem(it[0], { mode: 'ranged', ab: {} }).applicable, false);
});
test('Moteur : réduction de dégâts propre à un groupe de la cible (meneur attaché)', () => {
  const w = { name: 'x', A: '1', skill: '2+', S: '9', AP: '0', D: '3', abilities: '' };
  const t = { T: 4, W: 3, models: 2, sv: '6+', groups: [{ name: 'Esc', models: 1, W: 3, sv: '6+' }, { name: 'Chef', models: 1, W: 6, sv: '6+', leader: true, dmgRed: 1 }] };
  const a = Engine.compute({ mode: 'ranged', weapon: w, nModels: 6, situation: {}, target: t, mods: {} }).expected;
  const b = Engine.compute({ mode: 'ranged', weapon: w, nModels: 6, situation: {}, target: Object.assign({}, t, { groups: t.groups.map((g) => Object.assign({}, g, { dmgRed: 0 })) }), mods: {} }).expected;
  assert.ok(a.damage < b.damage);
});
