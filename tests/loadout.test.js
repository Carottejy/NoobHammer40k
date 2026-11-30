'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
require('../text.js'); const L = require('../loadout.js'); const Txt = require('../text.js');

test('Txt : fold / slug / wbn', () => {
  assert.equal(Txt.fold('  Épée   d’Ultramar '), "epee d'ultramar");
  assert.equal(Txt.slug('Bolt-Rifle (Heavy)!'), "bolt rifle heavy");
  assert.equal(Txt.wbn('Plasma Pistol – Supercharge'), 'plasma pistol');
  assert.equal(Txt.plain('Écu  X').length, 'Ecu  X'.length);
});
test('choices : remplacements et ajouts cumulés', () => {
  const rules = [{ k: 'r', src: ['a'], alts: [[{ w: 'b', q: 2 }], [{ w: 'c' }]] }, { k: 't', alts: [] }];
  const c = L.choices(rules, () => [2, 1]);
  assert.deepEqual(c.repl, { a: 3 }); assert.deepEqual(c.add, { b: 4, c: 1 }); assert.equal(c.picks.length, 2);
  assert.deepEqual(L.choices(rules, () => [0, 0]).picks, []);
});
test('baseQty : « chaque » × effectif, remplacement et ajout', () => {
  const w = (name) => ({ name, e: name });
  const base = [w('Bolt rifle'), w('Close combat weapon')];
  const all = base.concat([w('Plasma gun')]);
  const rules = [{ k: 'r', src: ['bolt rifle'], alts: [[{ w: 'plasma gun', q: 1 }]] }];
  const inp = { n: 5, loadout: 'Chaque Marine : 1 bolt rifle ; 1 close combat weapon.', base, all, rules, sel: () => [1], T: (x) => x };
  const out = L.baseQty(inp); const m = Object.fromEntries(out.map((x) => [x.key, x.q]));
  assert.equal(m['bolt rifle'], 4); assert.equal(m['close combat weapon'], 5); assert.equal(m['plasma gun'], 1);
});
test('defaultQty : arme principale pour tous, options lues, quantités mémorisées', () => {
  const ws = [{ name: 'Bolt rifle', type: 'ranged' }, { name: 'Bolt pistol', type: 'ranged', abilities: 'Pistol' }, { name: 'Sword', type: 'melee' }, { name: 'Plasma gun', type: 'ranged' }];
  const q = L.defaultQty(ws, [{ src: { options: ['1 × Plasma gun (remplace Bolt rifle)'] }, from: null, n: 5 }]);
  assert.deepEqual(q, { 0: 4, 1: 0, 2: 5, 3: 1 });
  const q2 = L.defaultQty(ws, [{ src: { wq: [{ k: 'bolt rifle', q: 2 }, { k: 'sword', q: 3 }] }, from: null, n: 5 }]);
  assert.deepEqual(q2, { 0: 2, 1: 0, 2: 3, 3: 0 });
});
