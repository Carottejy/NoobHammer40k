/* Application — Aide-mémoire Warhammer 40 000 (PWA) */
(() => {
  'use strict';
  const KEY = 'noobammer.state.v1', OLD_KEY = 'w40k.state.v1';
  const $app = document.getElementById('app');
  const $tabs = document.getElementById('tabs');
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const abc = (arr, f) => (arr || []).slice().sort((a, b) => String(f ? f(a) : a).localeCompare(String(f ? f(b) : b), 'fr', { sensitivity: 'base', numeric: true }));
  const phaseLabel = (id) => (S.lang === 'en' && typeof PHASES_EN !== 'undefined' && PHASES_EN[id]) || (PHASES.find((p) => p.id === id) || {}).label || id;

  /* ---------- État ---------- */
  const defaults = () => ({
    armies: [], armyId: null, tab: 'home', inGame: false, cp: 0, round: 1, mine: true, phase: 'shoot',
    play: {
      unitId: null, targetUnitId: null, mode: 'attack', weaponIdx: 0, nModels: 1,
      target: { T: 4, sv: '3+', inv: 0, fnp: 0, W: 2, models: 5, kw: ['infantry'], inCover: false, stealth: false },
      sit: { moved: 'stationary', halfRange: false, engaged: false, elevated: false, charged: false, snap: false, hiddenTarget: false, setUp: false },
      fx: {}, mods: { hit: 0, wound: 0, rrHit: 'none', rrWound: 'none', extraA: 0, apImp: 0, lethal: false, sust: 0, dev: false, anti: '', antiX: 4, dmgRed: 0, strength: 0, dmg: 0 },
    },
    enemy: null, net: { role: '', code: '', nick: '', auto: false }, gameId: null, gameName: '', autoGame: true, used: {}, once: [], bs: {}, relayOk: false, lang: 'fr', targets: [], customStrats: [], armyRules: {}, editUnit: null, ui: {},
  });
  function normalize(raw) {
    const d = defaults();
    if (!raw) return d;
    Object.assign(d, raw);
    d.play = Object.assign(defaults().play, raw.play || {});
    d.play.target = Object.assign(defaults().play.target, (raw.play || {}).target || {});
    d.play.sit = Object.assign(defaults().play.sit, (raw.play || {}).sit || {});
    d.play.mods = Object.assign(defaults().play.mods, (raw.play || {}).mods || {});
    d.play.fx = (raw.play || {}).fx || {};
    d.net = Object.assign(defaults().net, raw.net || {});
    if (d.tab === 'play') d.tab = 'game'; if (d.tab === 'settings') d.tab = 'info';
    if (raw.inGame === undefined) d.inGame = !!raw.gameId;
    if (d.libId === undefined) d.libId = null; if (d.park === undefined) d.park = null;
    return d;
  }
  let S = load();
  S.tab = 'home'; /* nouvelle ouverture : accueil ; un simple rafraîchissement garde l'affichage (sessionStorage) */
  try { const t0 = sessionStorage.getItem('noobammer.tab'); if (t0) { S.tab = t0; window.__restoreY = +sessionStorage.getItem('noobammer.y') || 0; } } catch (e) { /* ignoré */ }
  try { Wahap.setLang(S.lang); } catch (e) { /* ignoré */ }
  function load() {
    try { const st = normalize(JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY) || 'null')); st.armies.forEach((x) => { if (x && typeof x.name === 'string') x.name = x.name.replace(/ \(autre appareil\)$/, ''); }); return st; } catch (e) { return defaults(); /* état corrompu */ }
  }
  let calcStash = null;
  const doSave = () => { try { const lib = S.armies.filter((x) => !x.gameOf); if (lib.length) localStorage.setItem(KEY + '.backup', JSON.stringify({ at: Date.now(), armies: lib, rules: S.armyRules, strats: S.customStrats })); } catch (e) { /* ignoré */ } try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage plein/bloqué */ } scheduleGameSave(); netPush(); syncSoon(); };
  const save = () => CalcCtx.suspend(doSave);
  const army = () => S.armies.find((a) => a.id === S.armyId) || null;
  const unit = () => { const a = army(); return a ? a.units.find((u) => u.id === S.play.unitId) || null : null; };
  const setPath = (path, val) => { const k = path.split('.'); let o = S; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = val; };
  const getPath = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  const stratKey = () => `${S.round}|${S.mine ? 1 : 0}|${S.phase}`;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const normT = Txt.fold;
  const stripN = (n) => String(n || '').replace(/\s*#\d+$/, '');

  /* ---------- Effectifs, meneurs/appuis attachés ---------- */
  const maxModels = (u) => { const n = parseInt(u.models, 10); return n > 0 ? n : 1; };
  const curModels = (u) => (u.cur == null || u.cur === '' || isNaN(+u.cur) ? maxModels(u) : clamp(+u.cur, 0, maxModels(u)));
  const curHp = (u) => { const W = parseInt(u.W, 10) || 1; return u.hp == null || u.hp === '' || isNaN(+u.hp) ? W : clamp(+u.hp, 0, W); };
  const alive = (u) => curModels(u) > 0;
  const roleOf = (u) => { if (u.role) return u.role; const n = (u.abilities || []).map((x) => normT(x.name)); return n.includes('meneur') || n.includes('leader') ? 'leader' : n.includes('appui') || n.includes('support') ? 'support' : null; };
  const isStructural = (n) => /^(meneur|appui|leader|support)(\s|$)/i.test(normT(n));
  const hasHost = (ar, u) => !!(u.attachedTo && ar && ar.units.some((b) => b.id === u.attachedTo));
  const topUnits = (ar) => (ar ? ar.units.filter((u) => !hasHost(ar, u)) : []);
  function eligibleFor(l, b) {
    const ab = (l.abilities || []).find((x) => /^(meneur|appui|leader|support)\s+\S/i.test(normT(x.name)));
    if (!ab) return null;
    const t = normT(ab.text), name = normT(stripN(b.name));
    return t.includes(name) || t.split(/,|\bou\b|\bet\b|:/).map((x) => x.trim()).some((e) => e.length > 8 && name.includes(e));
  }
  /* Unité « effective » : l'escouade + ses meneurs/appuis vivants (armes, aptitudes et mots-clés fusionnés) */
  function eff(ar, u) {
    const ls = ar ? ar.units.filter((l) => l.attachedTo === u.id && alive(l)) : [];
    const e = Object.assign({}, u, { base: u, leaders: ls });
    e.nowModels = curModels(u) + ls.reduce((n, l) => n + curModels(l), 0);
    e.allModels = maxModels(u) + ls.reduce((n, l) => n + maxModels(l), 0);
    e.allPts = (+u.pts || 0) + ls.reduce((n, l) => n + (+l.pts || 0), 0);
    e.weapons = (u.weapons || []).slice();
    const abKey = (x) => normT(x.name) + '|' + normT(x.text || ''); const abMap = new Map();
    e.abilities = (u.abilities || []).map((x) => { const c = Object.assign({}, x, { _src: [u.name], _base: true }); if (!abMap.has(abKey(c))) abMap.set(abKey(c), c); return c; });
    const kws = new Map((u.keywords || []).map((k) => [normT(k), k]));
    ls.forEach((l) => {
      (l.weapons || []).forEach((w) => e.weapons.push(Object.assign({}, w, { from: l.name, fromId: l.id })));
      (l.abilities || []).forEach((x) => {
        if (isStructural(x.name)) return;
        const ex = abMap.get(abKey(x));
        if (ex) { if (!ex._src.includes(l.name)) ex._src.push(l.name); return; }
        const c = Object.assign({}, x, { from: l.name, _src: [l.name] }); abMap.set(abKey(c), c); e.abilities.push(c);
      });
      (l.keywords || []).forEach((k) => { if (!kws.has(normT(k))) kws.set(normT(k), k); });
    });
    e.keywords = [...kws.values()];
    e.abilities.forEach((x) => { if (x._src.length > 1) { x.srcLabel = x._src.join(', '); if (!x._base) x.from = x.srcLabel; } });
    return e;
  }
  const parseCache = new Map();
  function ptx(text, opts) {
    const k = (opts && opts.scope || '') + '|' + (opts && opts.condText || '') + '|' + text;
    if (!parseCache.has(k)) parseCache.set(k, Effects.parseText(text, opts));
    return parseCache.get(k);
  }
  function targetFrom(ee) {
    const b = ee.base; const single = !ee.leaders.length && maxModels(b) === 1;
    const kws = ee.keywords || [];
    const kw = TARGET_KEYWORDS.map(([k]) => k).filter((k) => Engine.hasKw(kws, k)).concat(kws.map(normT));
    let fnp = parseInt(b.fnp, 10) || 0;
    (ee.abilities || []).forEach((x) => { const m = normT(x.name).match(/insensible a la douleur\s*(\d)/); if (m && (!fnp || +m[1] < fnp)) fnp = +m[1]; });
    const stealth = (ee.abilities || []).some((x) => /^(?:furtivite|discretion)/.test(normT(x.name)));
    const t = { T: parseInt(b.T, 10) || 0, sv: b.sv || '', inv: parseInt(b.inv, 10) || 0, fnp, stealth, W: single ? curHp(b) : (parseInt(b.W, 10) || 1), models: Math.max(1, ee.nowModels), kw: [...new Set(kw)] };
    if (ee.leaders.length) {
      /* aptitudes des meneurs/appuis accordant une protection à toute l'unité */
      let gInv = 0, gFnp = 0;
      ee.leaders.forEach((l) => (l.abilities || []).forEach((x) => {
        if (isStructural(x.name)) return; const tx = normT(x.text || ''); if (!/\bunite\b/.test(tx)) return;
        let m = tx.match(/insensible a la douleur\s*(\d)\s*\+/); if (m && (!gFnp || +m[1] < gFnp) && /(?:figurines? de (?:cette|l') ?unite|cette unite|unite)[^.]{0,140}insensible|insensible[^.]{0,100}unite/.test(tx)) gFnp = +m[1];
        m = tx.match(/sauvegarde invulnerable (?:de )?(\d)\s*\+/); if (m && (!gInv || +m[1] < gInv) && /(?:cette unite|figurines? de (?:cette|l') ?unite|unite)[^.]{0,140}invulnerable|invulnerable[^.]{0,100}unite/.test(tx)) gInv = +m[1];
      }));
      const better = (a, b2) => (a && (!b2 || a < b2) ? a : b2);
      const own = (x) => { let f = parseInt(x.fnp, 10) || 0; (x.abilities || []).forEach((a) => { const m = normT(a.name).match(/insensible a la douleur\s*(\d)/); if (m && (!f || +m[1] < f)) f = +m[1]; }); return f; };
      const grp = (x, sing) => ({ name: x.name, models: curModels(x), W: sing ? curHp(x) : (parseInt(x.W, 10) || 1), sv: x.sv || '', inv: better(gInv, parseInt(x.inv, 10) || 0), fnp: better(gFnp, own(x)) });
      const isSup = (l) => l.isSupp || roleOf(l) === 'support';
      t.groups = [grp(b, maxModels(b) === 1)].concat(ee.leaders.filter(isSup).map((l) => grp(l, maxModels(l) === 1)), ee.leaders.filter((l) => !isSup(l)).map((l) => Object.assign(grp(l, maxModels(l) === 1), { leader: true })));
      t.fnp = better(gFnp, t.fnp); t.inv = better(gInv, t.inv);
    }
    return t;
  }
  function syncTarget() {
    const id = S.play.targetUnitId; if (!id) return;
    const b = S.enemy && S.enemy.units.find((x) => x.id === id);
    if (!b || !alive(b)) { S.play.targetUnitId = null; return; }
    Object.assign(S.play.target, targetFrom(eff(S.enemy, b)));
  }
  const liveEnemy = (who) => who === 'enemy' && !!(S.enemy && S.enemy.live);
  function modelsCtl(who, x, label) {
    const mx = maxModels(x), c = curModels(x), W = parseInt(x.W, 10) || 0, ro = liveEnemy(who);
    const btn = (act, v) => ro ? '' : `<button class="chip" data-act="${act}" data-who="${who}" data-id="${x.id}" data-val="${v}">${v < 0 ? '−' : '+'}</button>`;
    let h = `<div class="row sp mdl"><span>${esc(label || x.name)}${c === 0 ? ' <span class="tag verify">détruite</span>' : ''}</span><div class="counter">${btn('models', -1)}<b>${c} / ${mx}</b>${btn('models', 1)}</div></div>`;
    if (mx === 1 && W > 1 && c > 0) h += `<div class="row sp mdl"><span class="muted">PV restants</span><div class="counter">${btn('hp', -1)}<b>${curHp(x)} / ${W}</b>${btn('hp', 1)}</div></div>`;
    return h;
  }

  window.addEventListener('popstate', () => { if (S.ui && S.ui.enemyView) { window.__nhEnemyHist = false; S.ui.enemyView = false; render(); } });

  /* ---------- Rendu ---------- */
  /* Les écrans Listes (Mes Listes, Creator, Assistant) travaillent sur la bibliothèque, jamais sur la copie de la partie en cours */
  function libSwap() {
    if (!S.inGame) { S.gameArmyId = null; return; }
    const libTab = S.tab === 'army' || S.tab === 'build'; const cur = army();
    if (libTab) { if (cur && cur.gameOf) { S.gameArmyId = cur.id; restoreLib(); } }
    else if (S.gameArmyId) { if (S.armies.some((x) => x.id === S.gameArmyId)) S.armyId = S.gameArmyId; S.gameArmyId = null; }
  }
  /* Onglets regroupés : « Listes » = Mes listes + Creator + Assistant ; « Règles » = règles générales + Codex */
  const tabOn = (id) => (id === 'army' ? ['army', 'build', 'assist'].includes(S.tab) : id === 'rules' ? ['rules', 'db', 'matrix', 'strats'].includes(S.tab) : S.tab === id);
  const rulesSeg = () => `<div class="seg"><button class="${S.tab === 'rules' ? 'on' : ''}" data-act="tab" data-val="rules">📖 ${S.lang === 'en' ? 'Rules' : 'Règles'}</button><button class="${S.tab === 'db' ? 'on' : ''}" data-act="tab" data-val="db">${ICON_MARINE} Codex</button><button class="${S.tab === 'matrix' ? 'on' : ''}" data-act="tab" data-val="matrix">🎯 ${S.lang === 'en' ? 'Matrix' : 'Matrice'}</button><button class="${S.tab === 'strats' ? 'on' : ''}" data-act="tab" data-val="strats">📜 ${S.lang === 'en' ? 'Stratagems' : 'Stratagèmes'}</button></div>`;
  const backLists = () => '<button class="btn small ghost" data-act="tab" data-val="army" style="margin-bottom:8px">← ' + L('Mes Listes', 'My Lists') + '</button>';
  /* ----- Listes enregistrées affichées en anglais : copie traduite à l'affichage (les données restent en français) ----- */
  const facWait = {}; let idFacM = null;
  function frF(fac) { const f = Wahap.cached(fac); if (!f && !facWait[fac]) { facWait[fac] = 1; Wahap.faction(fac).then(() => { delete facWait[fac]; render(); }).catch(() => { delete facWait[fac]; }); } return f; }
  function idFac(id) { const ix = Wahap.index(); if (!ix) return null; if (!idFacM || idFacM.ix !== ix) { idFacM = new Map(ix.units.map((x) => [x.id, x])); idFacM.ix = ix; } return idFacM.get(id) || null; }
  function enhEn(f, g, nm) { for (let i = 0; i < (f.detachments || []).length; i++) { const d = f.detachments[i]; const j = (d.enh || []).findIndex((e) => T0(e.name) === nm || (e.old || []).includes(nm)); if (j >= 0) { const de = (g.detachments || []).find((x) => x.id === d.id); const ee = de && de.enh[j]; return ee ? { name: T0(ee.name), text: T0(ee.text) } : null; } } return null; }
  /* optimisations qui donnent une arme : profil ajouté aux armes de l'unité (marqué enhW) */
  function enhWpn(u) {
    const ix = Wahap.index(); const map = (ix && ix.ewp) || {}; if (!u) return false;
    const w = u.enhancement && map[String(u.enhancement).replace(/[’]/g, "'").trim()];
    const old = (u.weapons || []).filter((x) => x.enhW);
    if (w && old.length === 1 && old[0].name === w.name) return false;
    if (!w && !old.length) return false;
    u.weapons = (u.weapons || []).filter((x) => !x.enhW);
    if (w) u.weapons.push({ name: w.name, range: w.range, A: w.A, skill: w.skill, S: w.S, AP: w.AP, D: w.D, abilities: w.abilities, type: w.type, e: w.e, enhW: true });
    return true;
  }
  function locUnit(u) {
    const x = u && u.wahapId && idFac(u.wahapId); if (!x) return u;
    const f = frF(x.f), g = enF(x.f); if (!f || !g) return u;
    const d = f.units.find((y) => y.id === u.wahapId), de = g._m.get(u.wahapId); if (!d || !de) return u;
    const c = Object.assign({}, u); const mm = String(u.name || '').match(/^(.*?)(\s#\d+)?$/);
    if ([T0(d.name)].concat(x.o || []).includes(mm[1])) c.name = T0(de.name) + (mm[2] || '');
    c.weapons = (u.weapons || []).map((w) => { if (w.enhW) { const ew = ((Wahap.index() || {}).ewp || {})[w.name]; return ew ? Object.assign({}, w, { name: ew.e, abilities: ew.abEn, range: w.range === 'Mêlée' ? 'Melee' : w.range }) : w; } const i = (d.weapons || []).findIndex((z) => (w.e ? z.e === w.e : T0(z.name) === w.name) && (!w.type || z.type === w.type)); const ze = i >= 0 && de.weapons[i]; return ze ? Object.assign({}, w, { name: T0(ze.name), abilities: ze.ab || '', range: w.range === 'Mêlée' ? 'Melee' : w.range }) : w; });
    const fa = (d.abilities || []).filter((a) => a.name), ea = (de.abilities || []).filter((a) => a.name);
    c.abilities = (u.abilities || []).map((ab) => {
      const i = fa.findIndex((a) => T0(a.name) + (a.param ? ' ' + a.param : '') === ab.name);
      if (i >= 0 && ea[i]) return Object.assign({}, ab, { name: T0(ea[i].name) + (ea[i].param ? ' ' + ea[i].param : ''), text: T0(ea[i].text) });
      const m = String(ab.name || '').match(/^Amélioration — (.+)$/); const e = m && enhEn(f, g, m[1]);
      return e ? Object.assign({}, ab, { name: 'Enhancement — ' + e.name, text: e.text }) : ab;
    });
    if (u.enhancement) { const e = enhEn(f, g, u.enhancement); if (e) c.enhancement = e.name; }
    if ((u.keywords || []).length === (d.kw || []).length) c.keywords = (de.kw || []).map((k) => Wahap.kwT(k));
    if ((u.factionKw || []).length === (d.fkw || []).length) c.factionKw = (de.fkw || []).map((k) => Wahap.kwT(k));
    if (u.equipment === T0(d.loadout).replace(/\n/g, ' ')) c.equipment = T0(de.loadout).replace(/\n/g, ' ');
    if (u.profiles && (d.models || []).length === u.profiles.length) c.profiles = u.profiles.map((p, i) => Object.assign({}, p, { name: T0((de.models[i] || {}).name) || p.name }));
    return c;
  }
  /* règle de détachement enregistrée dans la liste : version anglaise si on la retrouve dans le détachement */
  function ruleLoc(a, r) {
    if (Wahap.lang !== 'en') return r;
    const facs = [...new Set((a.units || []).map((u) => { const x = u.wahapId && idFac(u.wahapId); return x && x.f; }).filter(Boolean))];
    for (const fc of facs) { const f = frF(fc), g = enF(fc); if (!f || !g) continue; for (const d of f.detachments || []) { const i = (d.abilities || []).findIndex((x) => T0(x.name) === r.name); if (i >= 0) { const de = g.detachments.find((y) => y.id === d.id); const ea = de && de.abilities[i]; if (ea) return Object.assign({}, r, { name: T0(ea.name), text: T0(ea.text) }); } } }
    return r;
  }
  function locArmy(a) {
    if (!a || Wahap.lang !== 'en') return a;
    const facs = [...new Set((a.units || []).map((u) => { const x = u.wahapId && idFac(u.wahapId); return x && x.f; }).filter(Boolean))];
    const det = (s) => { const m = String(s).match(/^(.*?)(\s*\(\d+\s*pts?\))?$/); for (const fc of facs) { const f = frF(fc), g = enF(fc); const d = f && (f.detachments || []).find((y) => [T0(y.name)].concat(y.old || []).includes(m[1].trim())); if (d && g) { const de = g.detachments.find((y) => y.id === d.id); if (de) return T0(de.name) + (m[2] || ''); } } return s; };
    return Object.assign({}, a, { units: (a.units || []).map(locUnit), detachments: (a.detachments || []).map(det) });
  }
  function render() {
    const calcWas = CalcCtx.leave();
    libSwap();
    if (!['home', 'game', 'army', 'build', 'assist', 'db', 'enemy', 'strats', 'rules', 'matrix', 'calc', 'info'].includes(S.tab)) S.tab = 'home';
    const a = army();
    if (a && ['army', 'game', 'strats'].includes(S.tab)) frAuto(a);
    if (a) {
      let cu = a.units.find((u) => u.id === S.play.unitId);
      if (cu && hasHost(a, cu)) { S.play.unitId = cu.attachedTo; cu = a.units.find((u) => u.id === S.play.unitId); S.play.nModelsUnit = null; }
      if (!cu) S.play.unitId = topUnits(a)[0] ? topUnits(a)[0].id : null;
    }
    if (S.play.targetUnitId && !(S.enemy && S.enemy.units.some((x) => x.id === S.play.targetUnitId))) S.play.targetUnitId = null;
    if (!S.inGame && a && a.gameOf && !S.park) restoreLib();
    else if (!S.inGame && a && !a.gameOf) S.libId = a.id;
    if (!army() && S.armies.some((x) => !x.gameOf)) restoreLib();
    if (S.tab === 'enemy') { S.tab = 'game'; if (S.inGame) S.ui.enemyView = true; }
    const tabs = [['home', '🏠', L('Accueil', 'Home') + (frOn() && (FR.invites.length + FR.incoming.length) ? ' (' + (FR.invites.length + FR.incoming.length) + ')' : '')], ['army', '📋', L('Listes', 'Lists')], ['game', '<img src="icons/bolter.png" alt="" style="display:block;margin:2px auto 0;height:20px;width:auto;image-rendering:pixelated">', L('Batailles', 'Battles')], ['calc', '🎲', L('Calculs', 'Dice')]].concat([]).concat([['rules', '📖', L('Règles', 'Rules')], ['info', 'ℹ️', L('Infos', 'Info')]]);
    $tabs.innerHTML = tabs.map(([id, ic, lb]) => `<button class="${tabOn(id) ? 'on' : ''}" data-act="tab" data-val="${id}"><span>${ic}</span>${lb}</button>`).join('');
    const realA = S.armies, realE = S.enemy; if (Wahap.lang === 'en' && S.tab !== 'build') { S.armies = realA.map(locArmy); S.enemy = locArmy(realE); }
    try {
      if (S.tab === 'calc') $app.innerHTML = CalcCtx.run(viewCalc); else $app.innerHTML = { home: viewHome, game: viewGame, army: viewArmy, enemy: viewEnemy, strats: viewStrats, build: viewBuild, assist: viewAssist, db: viewDb, rules: viewRules, matrix: viewMatrix, info: viewInfo }[S.tab]();
    } finally { S.armies = realA; S.enemy = realE; }
    try { linkRules($app); } catch (e) { /* raccourcis facultatifs */ }
    if (window.__restoreY != null) { const y = window.__restoreY; window.__restoreY = null; render.last = S.tab; setTimeout(() => window.scrollTo(0, y), 0); } else { window.scrollTo(0, S.tab === (render.last || S.tab) ? window.scrollY : 0); render.last = S.tab; }
    try { sessionStorage.setItem('noobammer.tab', S.tab); } catch (e) { /* ignoré */ }
    save();
    if (calcWas && S.tab === 'calc') CalcCtx.enter();
  }
  const chip = (label, on, attrs) => `<button class="chip ${on ? 'on' : ''}" ${attrs}>${label}</button>`;
  const tog = (label, path) => chip(label, getPath(path), `data-act="toggle" data-path="${path}"`);
  const radio = (label, path, val) => chip(label, getPath(path) === val, `data-act="set" data-path="${path}" data-val="${val}"`);
  const num = (label, path, extra = '') => `<div><label>${label}</label><input type="number" inputmode="decimal" ${extra} data-bind="${path}" data-type="number" value="${esc(getPath(path))}"></div>`;
  const txt = (label, path) => `<div><label>${label}</label><input type="text" data-bind="${path}" value="${esc(getPath(path))}"></div>`;
  const stepper = (label, path) => `<div><label>${label}</label><div class="counter"><button class="chip" data-act="step" data-path="${path}" data-val="-1">−</button><b>${getPath(path) > 0 ? '+' : ''}${getPath(path)}</b><button class="chip" data-act="step" data-path="${path}" data-val="1">+</button></div></div>`;

  /* ----- Écran « Jouer » ----- */
  /* ----- Déroulement de la bataille : tours, PC, secondaires, PV, score /20 ----- */
  const GROUNDS = 5;
  const gwho = () => (S.mine ? 'me' : 'op');
  const gother = (w) => (w === 'me' ? 'op' : 'me');
  function defPlayerName() { try { const c = syCfg(); const m = c && c.s && c.s.email; if (m) return String(m).split('@')[0]; } catch (e) { /* ignoré */ } return 'Joueur'; }
  const playerName = () => (S.playerName || '').trim() || defPlayerName();
  function gNames() { return { me: playerName(), op: (S.enemy && S.enemy.live && S.enemy.nick) || 'Adversaire' }; }
  function gm() {
    if (!S.gm) {
      S.gm = { first: null, step: 'start', tk: '', cpOpp: 0, hand: { me: [], op: [] }, gone: { me: [], op: [] }, newIds: [], allow: 2, rd: { me: false, op: false },
        vp: { me: { p: [0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0] }, op: { p: [0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0] } },
        draft: { p: { me: 0, op: 0 }, c: { me: {}, op: {} }, pl: { me: {}, op: {} }, ps: { me: {}, op: {} } }, end: { p: { me: 0, op: 0 }, br: { me: true, op: true } }, over: false, msg: '' };
      ['me', 'op'].forEach((w) => { const s = S.battle && S.battle.sec && S.battle.sec[w]; if (s && s.m === 'fix') S.gm.hand[w] = (s.f || []).slice(); });
    }
    const g = S.gm; const tk = S.round + '|' + (S.mine ? 1 : 0);
    if (!g.gone) g.gone = { me: [], op: [] };
    if (g.tk !== tk) { g.tk = tk; if (g.first) { g.step = 'start'; gAward(); } g.newIds = []; g.allow = 2; g.draft = { p: { me: 0, op: 0 }, c: { me: {}, op: {} }, pl: { me: {}, op: {} }, ps: { me: {}, op: {} } }; }
    if (!g.draft.pl) { g.draft.pl = { me: {}, op: {} }; g.draft.ps = { me: {}, op: {} }; }
    return g;
  }
  /* +1 PC à chaque joueur au début de chaque tour (l'adversaire en direct gère ses propres PC) */
  function gAward() { gAddCp('me', 1); gAddCp('op', 1); }
  const gSecMode = (w) => ((S.battle && S.battle.sec && S.battle.sec[w]) || {}).m || 'tac';
  const gCp = (w) => (w === 'me' ? S.cp : (S.enemy && S.enemy.live ? (S.enemy.cp == null ? 0 : S.enemy.cp) : (S.gm.cpOpp || 0)));
  const gAddCp = (w, d) => { if (w === 'me') S.cp = Math.max(0, S.cp + d); else if (S.enemy && S.enemy.live) return; else S.gm.cpOpp = Math.max(0, (S.gm.cpOpp || 0) + d); };
  function gApply(w, k, d, cur) {
    const g = S.gm, r = S.round - 1;
    if (d > 0) { const room = Math.max(0, Math.min(15 - g.vp[w][k][r], 45 - gSum(g.vp[w][k]))); const a = Math.min(d, room); g.vp[w][k][r] += a; g.msg = a < d ? 'Plafond atteint (15 PV par round, 45 au total).' : ''; return a; }
    const a = Math.min(-d, cur, g.vp[w][k][r]); g.vp[w][k][r] -= a; return -a;
  }
  const gLiveOp = (w) => w === 'op' && !!(S.enemy && S.enemy.live);
  const gSum = (a) => a.reduce((x, y) => x + y, 0);
  const gmTot = (g, w) => gSum(g.vp[w].p) + gSum(g.vp[w].s) + ((g.end && g.end.p[w]) || 0) + (g.end && g.end.br[w] ? 10 : 0);
  const gTot = (w) => gmTot(S.gm, w);
  const score20 = (d) => Math.max(0, Math.min(20, 10 + Math.trunc(d / 5)));
  const gScore20 = (w) => score20(gTot(w) - gTot(gother(w)));
  const smById = (id) => BD.SM.find((c) => c.id === id) || { id, n: id, t: '' };
  const gStep = (path, act, who, d, label) => `<button class="chip" data-act="${act}" data-who="${who}" data-val="${d}">${label || (d < 0 ? '−' : '+') + Math.abs(d)}</button>`;

  function phaseBlock(ph) {
    const a = army(); let h = '';
    const rem = (S.mine ? PHASE_REMINDERS : PHASE_REMINDERS_OPP)[ph.id] || [];
    if (rem.length) h += `<ul style="margin:0 0 8px;padding-left:18px">${rem.map((x) => `<li class="muted">${esc(x)}</li>`).join('')}</ul>`;
    const sTurn = (s) => (s.turns && s.turns[ph.id]) || s.turn;
    const list = allStrats().filter((s) => s.phases.includes(ph.id) && (sTurn(s) === 'either' || (S.mine ? sTurn(s) === 'mine' : sTurn(s) === 'opp')));
    const sline = (s) => `<details class="note"><summary><b>${esc(s.name)}</b> · ${s.cp} PC${s.detachment ? ' · ' + esc(s.detachment) : ''}</summary><div class="muted"><b>${L('Quand', 'When')} :</b> ${esc(s.when || '—')}</div>${s.target ? `<div class="muted"><b>${L('Cible', 'Target')} :</b> ${esc(s.target)}</div>` : ''}<div><b>${L('Effet', 'Effect')} :</b> ${esc(s.effect || '—')}</div></details>`;
    if (list.length) h += `<details class="note"><summary><b>Stratagèmes possibles</b> · ${list.length}</summary>${list.map(sline).join('')}</details>`;
    const e = S.enemy;
    const el = e && (e.strats || []).length ? e.strats.filter((s) => (s.phases || []).includes(ph.id) && (sTurn(s) === 'either' || (S.mine ? sTurn(s) === 'opp' : sTurn(s) === 'mine'))) : [];
    if (el.length) h += `<details class="note"><summary><b>Stratagèmes de l'adversaire</b> · ${el.length}</summary>${el.map(sline).join('')}</details>`;
    const rules = (S.armyRules[S.armyId] || []).filter((r) => (r.phases || ['all']).includes(S.mine ? ph.id : 'def') && (S.mine || !(r.phases || ['all']).includes('all')));
    if (rules.length) h += `<h3>Règles d'armée / détachement</h3>` + rules.map(ruleNote).join('');
    if (a) {
      const ruleNames = new Set(rules.map((r) => normT(r.name))); const map = new Map(); const abs = [];
      a.units.forEach((u) => { if (!alive(u)) return; (u.abilities || []).forEach((r) => { const ph0 = r.phases || ['all']; if (ph0.includes('all') || !ph0.includes(S.mine ? ph.id : 'def')) return; const k = normT(r.name); if (ruleNames.has(k)) return; let e = map.get(k); if (!e) { e = { r, units: [] }; map.set(k, e); abs.push(e); } if (!e.units.includes(u.name)) e.units.push(u.name); }); });
      abs.forEach((e, n) => { abs[n] = Object.assign({}, e.r, { srcLabel: e.units.length > 1 ? 'aptitude commune · ' + e.units.length + ' unités' : e.units[0] }); });
      if (abs.length) h += `<h3>Aptitudes d'unités</h3>` + (abs.length > 5 ? `<details><summary>${abs.length} aptitudes</summary>${abs.map(ruleNote).join('')}</details>` : abs.map(ruleNote).join(''));
    }
    return h || '<p class="muted">Rien de particulier à cette phase.</p>';
  }
  /* Quand une carte secondaire peut être marquée : pendant son propre tour, pendant le tour adverse, ou les deux */
  function secWhen(c) {
    const t = String(c.t || '').toLowerCase(); const any = /fin d'un tour/.test(t);
    const own = any || /fin de votre tour|début de votre tour/.test(t); const opp = any || /fin du tour adverse|fin du round 5/.test(t);
    return own || opp ? { own, opp } : { own: true, opp: true };
  }
  function secCardLine(id, extra) {
    const c = smById(id);
    return `<details class="note"><summary><b>${esc(c.n)}</b>${extra || ''}</summary><div class="muted">${esc(c.t)}</div></details>`;
  }
  /* Lignes de marquage d'une mission primaire : moment (cmd = fin de la phase de Commandement, end = fin du tour, battle = fin de la bataille) et rounds concernés */
  function pmInfo(when, round) {
    const t = String(when).toLowerCase(); let timing = /bataille/.test(t) ? 'battle' : /commandement/.test(t) ? 'cmd' : 'end';
    if (timing === 'cmd' && round >= 5 && /round 5/.test(t.replace(/^.*\(/, ''))) timing = 'end';
    let r1 = 1, r2 = 5; const m = /rounds? (\d)( et suivants| (?:à|et) (\d))?/.exec(t.split(' · ')[0]);
    if (m) { r1 = +m[1]; r2 = /suivants/.test(m[2] || '') ? 5 : m[3] ? +m[3] : r1; }
    return { timing, r1, r2 };
  }
  function pmApplicable(who, timing, isAct) {
    const id = S.battle && S.battle.pm && S.battle.pm[who]; const m = id && BD.PM[id]; if (!m) return null;
    const out = [];
    (m.s || []).forEach((x, i) => {
      const inf = pmInfo(x[0], S.round); if (inf.timing !== timing) return;
      if (timing !== 'battle' && (S.round < inf.r1 || S.round > inf.r2)) return;
      if (!isAct && !/fin d'un tour/i.test(x[0])) return;
      const mm = /(\d+) PV/.exec(x[1]); out.push({ i, when: x[0], text: x[1], u: mm ? +mm[1] : 1 });
    });
    return out;
  }
  function gPriLines(g, w, timing, key, isAct) {
    const id = S.battle && S.battle.pm && S.battle.pm[w]; const m = id && BD.PM[id]; if (!m) return null;
    const rows = [];
    (m.s || []).forEach((x, i) => {
      const inf = pmInfo(x[0], S.round); if (timing !== 'all' && inf.timing !== timing) return;
      const inR = inf.timing !== 'battle' && S.round >= inf.r1 && S.round <= inf.r2; const okP = isAct || /fin d'un tour/i.test(x[0]);
      if (timing !== 'all' && !(inR && okP)) return;
      const mm = /(\d+) PV/.exec(x[1]); rows.push({ i, when: x[0], text: x[1], u: mm ? +mm[1] : 1, on: inR && okP, why: inf.timing === 'battle' ? 'compté en fin de bataille' : !inR ? 'pas à ce round' : 'tour adverse : non applicable' });
    });
    if (!rows.some((x) => x.on)) return '<p class="muted">Aucun marquage primaire à ce moment.</p>';
    return rows.map((x) => {
      if (!x.on) return '';
      const v = (g.draft[key][w] || {})[x.i] || 0; const b = (d, lab) => `<button class="chip" data-act="gmPl" data-key="${key}" data-who="${w}" data-id="${x.i}" data-val="${d}">${lab}</button>`;
      return `<div class="note"><details><summary class="muted"><b>${esc(x.when)}</b></summary>${esc(x.text)}</details><div class="counter" style="margin-top:6px"><span class="muted">PV</span>${b(-x.u, '−' + (x.u > 1 ? x.u : 1))}<b>${v}</b>${b(x.u, '+' + x.u)}${x.u > 1 ? b(1, '+1') : ''}</div></div>`;
    }).join('');
  }
  function pmLines(who) {
    const id = S.battle && S.battle.pm && S.battle.pm[who]; const m = id && BD.PM[id]; if (!m) return '';
    return `<details class="note"><summary><b>${esc(m.n)}</b> — comment on marque</summary>${(m.s || []).map((x) => `<div class="muted"><b>${esc(x[0])}</b> : ${esc(x[1])}</div>`).join('')}</details>`;
  }
  function gStart(g, N) {
    const w = gwho(); let h = `<div class="card"><h2>Début du tour — ${esc(N[w])}</h2>`;
    if (gSecMode(w) === 'fix') {
      h += g.hand[w].map((id) => secCardLine(id)).join('');
    } else {
      if (g.hand[w].length) h += g.hand[w].map((id) => `<div class="row sp">${secCardLine(id, g.newIds.includes(id) ? ' <span class="tag">nouvelle</span>' : '')}<span>${g.newIds.includes(id) ? `<button class="chip xs" data-act="gmUndraw" data-val="${id}">✕</button>` : `<button class="chip xs" ${g.rd[w] || gCp(w) < 1 || gLiveOp(w) ? 'disabled' : ''} data-act="gmRedraw" data-val="${id}" title="1 PC, une fois par bataille">♻ 1 PC</button>`}</span></div>`).join('');
      else h += '<p class="muted">Aucune carte active.</p>';
      const left = g.allow - g.newIds.length;
      const pool = abc(BD.SM.filter((c) => !g.gone[w].includes(c.id)), (c) => c.n);
      h += `<h3>Cartes piochées ce tour (${g.newIds.length}/${g.allow})</h3>`;
      if (left > 0) {
        for (let i = 0; i < left; i++) h += `<select data-gmdraw="1" style="margin-bottom:6px"><option value="">— Carte tirée n° ${g.newIds.length + i + 1} —</option>${pool.map((c) => `<option value="${c.id}">${esc(c.n)}</option>`).join('')}</select>`;
        h += `<button class="btn small ghost" data-act="gmRand" ${pool.length ? '' : 'disabled'}>🎲 Tirage aléatoire${left > 1 ? ' (' + left + ' cartes)' : ''}</button><div class="muted">${pool.length} carte(s) restante(s) dans la pioche (les cartes déjà tirées ou défaussées n'y sont plus).</div>`;
      } else h += '<p class="muted">Pioche terminée.</p>';
    }
    const pl = gPriLines(g, w, 'cmd', 'pl', true);
    if (pl && pl.indexOf('Aucun') !== 0) h += `<h3>Points de victoire — fin de la phase de Commandement</h3>${pl}`;
    return h + `<button class="btn" style="margin-top:10px" data-act="gmStep" data-val="play">Jouer le tour ▶</button></div>`;
  }
  function gScoreWho(g, w, N, isAct) {
    let h = `<div class="card"><h2>Marquage — ${esc(N[w])}${isAct ? ' (joueur actif)' : ''}</h2>`;
    const r = S.round - 1;
    h += `<div class="vpbox"><div><span>Primaire</span><b>${g.vp[w].p[r]}<small>/15</small></b><em>ce round · total ${gSum(g.vp[w].p)}/45</em></div><div><span>Secondaires</span><b>${g.vp[w].s[r]}<small>/15</small></b><em>ce round · total ${gSum(g.vp[w].s)}/45</em></div></div>${pmLines(w)}`;
    const pl = gPriLines(g, w, 'all', 'pl', isAct);
    if (pl !== null) h += pl;
    else h += `<div class="counter" style="margin:6px 0"><span class="muted">PV primaires</span>${gStep('', 'gmPri', w, -1)}<b>${g.draft.p[w]}</b>${gStep('', 'gmPri', w, 1)}${gStep('', 'gmPri', w, 5)}</div>`;
    const vis = g.hand[w].filter((id) => g.draft.c[w][id] != null || (isAct ? secWhen(smById(id)).own : secWhen(smById(id)).opp));
    if (!g.hand[w].length) h += '<p class="muted">Aucune carte secondaire active.</p>';
    else if (!vis.length) h += '<p class="muted">Aucune carte secondaire réalisable pendant ce tour.</p>';
    if (vis.length < g.hand[w].length && vis.length) h += `<p class="muted" style="font-size:.85rem">${g.hand[w].length - vis.length} carte(s) active(s) non réalisable(s) pendant ce tour (masquée(s)).</p>`;
    vis.forEach((id) => {
      const c = smById(id); const v = g.draft.c[w][id]; const ok = v != null;
      h += `<div class="note"><div class="row sp"><b>${esc(c.n)}</b>${ok ? chip('✓ Réalisée', true, `data-act="gmAch" data-who="${w}" data-val="${id}"`) : ''}</div><div class="muted">${esc(c.t)}</div>`;
      if (ok) h += `<div class="counter" style="margin-top:6px"><span class="muted">PV</span>${gStep('', 'gmCv', w, -1).replace('data-who', 'data-id="' + id + '" data-who')}<b>${v}</b>${gStep('', 'gmCv', w, 1).replace('data-who', 'data-id="' + id + '" data-who')}${gStep('', 'gmCv', w, 5).replace('data-who', 'data-id="' + id + '" data-who')}</div>`;
      else h += `<div class="row" style="margin-top:6px;gap:8px"><button class="btn small" data-act="gmAch" data-who="${w}" data-val="${id}">Réaliser</button>${isAct && gSecMode(w) === 'tac' && !gLiveOp(w) ? `<button class="btn small ghost" data-act="gmDiscard" data-val="${id}">Défausser (+1 PC)</button>` : ''}</div>`;
      h += '</div>';
    });
    return h + '</div>';
  }
  function gEnd(g, N) {
    let h = `<div class="card"><h2>🏁 Fin de la bataille</h2><p class="muted">Ajoute les PV marqués « à la fin de la bataille » (primaire). Les 10 PV de départ (Prêt au combat) sont déjà comptés ; décoche-les si l'armée n'était pas prête.</p>`;
    ['me', 'op'].forEach((w) => {
      const bl = pmApplicable(w, 'battle', true) || [];
      h += `<div class="note"><b>${esc(N[w])}</b>${bl.map((x) => `<div class="muted">${esc(x.text)}</div>`).join('')}<div class="counter" style="margin:6px 0"><span class="muted">PV de fin de bataille</span>${gStep('', 'gmEnd', w, -1)}<b>${g.end.p[w]}</b>${gStep('', 'gmEnd', w, 1)}${gStep('', 'gmEnd', w, 5)}</div>${chip('10 PV de départ (Prêt au combat)', g.end.br[w], `data-act="gmBr" data-val="${w}"`)}</div>`;
    });
    h += '</div>';
    const rows = ['me', 'op'].map((w) => `<div class="step" style="margin:0;text-align:center"><div class="t">${esc(N[w])}</div><div class="big">${gScore20(w)}/20</div><div class="muted">${gTot(w)} PV<br>primaire ${gSum(g.vp[w].p)} · secondaire ${gSum(g.vp[w].s)}${g.end.p[w] ? ' · fin ' + g.end.p[w] : ''}${g.end.br[w] ? ' · +10' : ''}</div></div>`).join('');
    h += `<div class="card"><h2>Score final</h2><div class="grid g2">${rows}</div><p class="muted" style="margin-top:8px">Score sur 20 : 10 au départ, +1 par tranche de 5 PV d'avance sur l'adversaire (−1 par tranche de 5 PV de retard).</p><button class="btn small ghost" data-act="gmReopen">← Revenir au dernier tour</button></div>`;
    return h;
  }
  function viewPlay() {
    const g = gm(); const N = gNames();
    let h = `<h1>NoobHammer40k</h1>${netChip()}`;
    const cb = (act, d, lab, ex) => `<button class="chip xs" data-act="${act}" ${ex || ''} data-val="${d}">${lab}</button>`;
    const col = (w) => {
      const act = gwho() === w && g.first && !g.over; const live = w === 'op' && S.enemy && S.enemy.live;
      const cpa = w === 'me' ? 'data-path="cp"' : 'data-path="gm.cpOpp"';
      const cpv = live ? `<b>${S.enemy.cp == null ? '?' : S.enemy.cp}</b>` : `${cb('step', -1, '−', cpa)}<b>${gCp(w)}</b>${cb('step', 1, '+', cpa)}`;
      const row = (lab, mid) => `<div class="counter" style="gap:4px;margin-top:3px"><span class="muted" style="min-width:2.4em;font-size:.8rem">${lab}</span>${mid}</div>`;
      return `<div class="note" style="padding:6px 8px;margin:0;${act ? 'border:2px solid var(--accent,#c9a227)' : ''}"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.9rem"><b>${act ? '▶ ' : ''}${esc(N[w])}</b></div>${row('PC', cpv)}<div style="margin-top:3px"><b style="font-size:1.3rem">${gTot(w)}</b><span class="muted" style="font-size:.8rem"> /100 PV</span></div></div>`;
    };
    h += `<div class="card" style="padding:10px"><div class="row sp"><b>Round ${S.round} / ${GROUNDS}</b><span class="muted" style="font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">${g.over ? 'Bataille terminée' : g.first ? 'Tour de ' + esc(N[gwho()]) : ''}</span></div><div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-top:6px">${col('me')}${col('op')}</div></div>`;
    const canUndo = (S.gh || []).length && !(S.enemy && S.enemy.live && (S.gh[S.gh.length - 1].round !== S.round || S.gh[S.gh.length - 1].mine !== S.mine));
    const undo = canUndo ? `<button class="btn small ghost" data-act="gmUndo" style="margin:0 0 10px">↩ Revenir en arrière</button>` : '';
    h += undo;
    if (!g.first) {
      return h + `<div class="card"><h2>Qui joue en premier ?</h2><div class="chips"><button class="chip" data-act="gmFirst" data-val="me">${esc(N.me)}</button><button class="chip" data-act="gmFirst" data-val="op">${esc(N.op)}</button></div></div>`;
    }
    if (g.over) return h + gEnd(g, N);
    if (g.msg) h += `<div class="note">${esc(g.msg)}</div>`;
    if (g.step === 'start') return h + gStart(g, N);
    if (g.step === 'score') g.step = 'play';
    h += `<div class="card"><div class="row sp" data-act="remAll" style="cursor:pointer"><h2 style="margin:0">Rappels par phase</h2><span class="muted">${S.ui.remAll ? '▾' : '▸'}</span></div>${S.ui.remAll ? `<p class="muted">${S.mine ? 'Ton tour' : 'Tour adverse'} — ${esc(N[gwho()])} joue. ${S.mine ? 'Stratagèmes et aptitudes utilisables pendant ton tour.' : 'Réactions, stratagèmes et aptitudes défensives utilisables pendant son tour.'}</p>${PHASES.map((p) => { const o = S.ui.phOpen === p.id; return `<details class="note" ${o ? 'open' : ''}><summary data-act="phOpen" data-val="${p.id}"><b>${p.label}</b></summary>${o ? phaseBlock(p) : ''}</details>`; }).join('')}` : ''}</div>`;
    h += gScoreWho(g, gwho(), N, true) + gScoreWho(g, gother(gwho()), N, false);
    h += `<button class="btn" data-act="gmValidate">${S.round >= GROUNDS && S.mine !== (g.first === 'me') ? 'Terminer la bataille 🏁' : 'Tour suivant ▶'}</button>`;
    return h;
  }

  const ruleNote = (r) => { const nm = `<b>${esc(r.name)}</b>${r.srcLabel || r.from ? ' <span class="muted">(' + esc(r.srcLabel || r.from) + ')</span>' : ''}`; return r.text ? `<details class="note"><summary>${nm}</summary>${esc(r.text)}</details>` : `<div class="note">${nm}${r.text ? ' — ' + esc(r.text) : ''}</div>`; };

  function attackCard(u, calc) {
    const melee = S.phase === 'fight';
    const weapons = (u.weapons || []).map((w, i) => ({ w, i })).filter((x) => (x.w.type === 'melee') === melee);
    let h = `<div class="card"><h2>${melee ? 'Corps à corps' : 'Tir'}</h2>`;
    if (!weapons.length) return h + `<p class="muted">Aucune arme ${melee ? 'de mêlée' : 'de tir'} enregistrée pour cette unité.</p></div>`;
    let w, sel = [];
    if (calc) {
      calcQty(u); sel = calcSel(u, melee); w = (sel[0] || weapons[0]).w;
      h += weaponTable(u, weapons, melee);
      if (!sel.length) h += '<p class="muted" style="margin:8px 0 0">Mets au moins une arme à 1 ou plus pour voir le calcul.</p>';
    } else {
      if (!weapons.find((x) => x.i === S.play.weaponIdx)) S.play.weaponIdx = weapons[0].i;
      if (S.play.nModelsUnit !== u.id) { S.play.nModelsUnit = u.id; S.play.nModels = Math.max(1, curModels(u.base)); }
      w = u.weapons[S.play.weaponIdx];
      h += `<label>Arme</label><select data-bind="play.weaponIdx" data-type="number">${abc(weapons, (x) => x.w.name).map((x) => `<option value="${x.i}" ${x.i === S.play.weaponIdx ? 'selected' : ''}>${esc(x.w.name)}${x.w.from ? ' — ' + esc(x.w.from) : ''}${x.w.abilities ? ' [' + esc(x.w.abilities) + ']' : ''}</option>`).join('')}</select>`;
      h += `<div class="grid g2" style="margin-top:8px">${num('Figurines qui utilisent cette arme', 'play.nModels', 'min="1"')}<div><label>Profil</label><div class="muted">A${esc(w.A)} · ${esc(w.skill)} · F${esc(w.S)} · PA${esc(w.AP)} · D:${esc(w.D)}</div></div></div>`;
    }
    const rel = calc ? calcRelevantMulti(u, sel.length ? sel : weapons.slice(0, 1), melee) : null; const R = (k) => !calc || rel[k];
    if (!calc || Object.keys(rel).some((k) => rel[k] && (melee ? k === 'charged' : k !== 'charged'))) h += `<h3>Situation</h3>`;
    if (!melee) {
      if (R('moved')) h += `<div class="chips">${[['stationary', 'Immobile'], ['le3', 'Bougé ≤ 3″'], ['normal', 'Bougé'], ['advanced', 'Avancé'], ['fellback', 'Retraite']].map(([v, l]) => radio(l, 'play.sit.moved', v)).join('')}</div>`;
      const tg = (R('halfRange') ? tog('À mi-portée', 'play.sit.halfRange') : '') + (R('engaged') ? tog('Unité engagée', 'play.sit.engaged') : '') + (R('elevated') ? tog('Tir plongeant', 'play.sit.elevated') : '') + (R('setUp') ? tog('Déployée ce tour', 'play.sit.setUp') : '') + (R('snap') ? tog('Tir de réaction (Overwatch)', 'play.sit.snap') : '') + (R('hiddenTarget') ? tog('Cible cachée / non visible', 'play.sit.hiddenTarget') : '');
      if (tg) h += `<div class="chips" style="margin-top:8px">${tg}</div>`;
    } else if (R('charged')) {
      h += `<div class="chips">${tog('L\'unité a chargé ce tour', 'play.sit.charged')}</div>`;
    }
    const top = h; h = '';
    h += `<h3>Cible</h3>`;
    const hasEn = !!(S.enemy && S.enemy.units.length);
    if (hasEn && !calc) {
      const ts = topUnits(S.enemy);
      const firstAlive = ts.find(alive);
      if (!S.play.targetUnitId && firstAlive) { S.play.targetUnitId = firstAlive.id; syncTarget(); }
      h += `<label>Unité adverse ciblée</label><select data-bind="play.targetUnitId">${abc(ts, (x) => x.name).map((x) => { const e = eff(S.enemy, x); return `<option value="${x.id}" ${alive(x) ? '' : 'disabled style="color:#888"'} ${x.id === S.play.targetUnitId ? 'selected' : ''}>${alive(x) ? '' : '☠ '}${esc(x.name)}${e.leaders.length ? ' (+ ' + esc(e.leaders.map((l) => l.name).join(', ')) + ')' : ''} · ${alive(x) ? e.nowModels + ' fig.' : 'détruite'}</option>`; }).join('')}</select>`;
      if (S.play.targetUnitId) h += `<p class="muted">Profil lu depuis la liste adverse. Modifie ses effectifs dans l'onglet « Adverse ».</p>`;
    }
    if (!hasEn && S.targets.length) h += `<div class="chips" style="margin-bottom:8px">${S.targets.map((t, i) => chip(esc(t.name), false, `data-act="loadTarget" data-val="${i}"`)).join('')}</div>`;
    if (hasEn) h += `<div class="chips">${melee ? '' : tog('Cible à couvert', 'play.target.inCover') + tog('Cible Furtive', 'play.target.stealth')}</div>`;
    else h += `<div class="grid">${num('Endurance', 'play.target.T')}${txt('Sauvegarde (3+)', 'play.target.sv')}${num('Invulnérable (0 = aucune)', 'play.target.inv')}${num('Ignorer douleur (0 = aucun)', 'play.target.fnp')}${num('PV / figurine', 'play.target.W')}${num('Figurines', 'play.target.models')}</div>
      <div class="chips" style="margin-top:8px">${TARGET_KEYWORDS.map(([k, l]) => chip(l, S.play.target.kw.includes(k), `data-act="toggleKw" data-val="${k}"`)).join('')}</div>
      <div class="chips" style="margin-top:8px">${melee ? '' : tog('Cible à couvert', 'play.target.inCover') + tog('Cible Furtive', 'play.target.stealth')}<button class="chip" data-act="saveTarget">💾 Mémoriser cette cible</button></div>`;
    h += fxPanel(u, w, melee, calc, calc ? fxCollectMulti(u, sel.length ? sel : weapons.slice(0, 1), melee) : null);
    h += `<details style="margin-top:10px"><summary>Bonus manuels supplémentaires</summary>
      <div class="grid g2">${stepper('Modif. à la touche', 'play.mods.hit')}${stepper('Modif. à la blessure', 'play.mods.wound')}</div>
      <label style="margin-top:8px">Relance des touches</label><div class="chips">${[['none', 'Aucune'], ['ones', 'Les 1'], ['all', 'Tout']].map(([v, l]) => radio(l, 'play.mods.rrHit', v)).join('')}</div>
      <label style="margin-top:8px">Relance des blessures</label><div class="chips">${[['none', 'Aucune'], ['ones', 'Les 1'], ['all', 'Tout']].map(([v, l]) => radio(l, 'play.mods.rrWound', v)).join('')}</div>
      <div class="chips" style="margin-top:8px">${tog('Coups fatals', 'play.mods.lethal')}${tog('Blessures dévastatrices', 'play.mods.dev')}${radio('Touches soutenues 1', 'play.mods.sust', 1)}${radio('Touches soutenues 2', 'play.mods.sust', 2)}${radio('Sans soutenues', 'play.mods.sust', 0)}</div>
      <div class="grid g2" style="margin-top:8px">${num('Attaques en plus (par fig.)', 'play.mods.extraA')}${num('PA améliorée de', 'play.mods.apImp')}${num('Force en plus', 'play.mods.strength')}${num('Dégâts en plus', 'play.mods.dmg')}${num('Réduction de dégâts adverse', 'play.mods.dmgRed')}</div>
      <div class="grid g2" style="margin-top:8px">${txt('Anti-… (mot-clé)', 'play.mods.anti')}${num('Anti seuil (X+)', 'play.mods.antiX')}</div></details>`;
    if (calc) {
      const dp = CALC.opSrc === 'def' && CALC.src === 'manual' ? calcDefPicker() : '';
      if (dp && !(S.enemy && S.enemy.units.length)) return top + '</div>' + dp;
      const showT = !(S.enemy && S.enemy.units.length) || !!S.play.targetUnitId;
      return top + '</div>' + dp + (sel.length ? rankCard(u, w, melee) : '') + (showT && sel.length ? `<div class="card">${h}</div>` + resultCardMulti(u, melee) : showT ? `<div class="card">${h}</div>` : '<p class="muted" style="text-align:center">Touche une unité adverse ci-dessus pour voir les jets à faire.</p>');
    }
    h = top + h + '</div>';
    h += resultCard(u, w, melee);
    h += rankCard(u, w, melee);
    return h;
  }

  const RRV = { none: 0, ones: 1, all: 2 };
  const bestRr = (x, y) => ((RRV[y || 'none'] > RRV[x || 'none']) ? y : x);
  /* Calcul complet d'une attaque contre une cible donnée (profil + unité adverse éventuelle) */
  function calcAttack(u, w, melee, target, enemyEff, n) {
    const p = S.play;
    const sit = melee ? { charged: p.sit.charged } : Object.assign({}, p.sit);
    const usedNow = S.used[stratKey()] || [];
    if (!melee && usedNow.some((x) => x.strat === 'fire_overwatch' && x.unitId === u.id)) sit.snap = true;
    const manual = Object.assign({}, p.mods, { anti: p.mods.anti ? { kw: p.mods.anti, x: +p.mods.antiX || 4 } : null, sust: +p.mods.sust || 0 });
    const srcs = fxCollect(u, w, melee, target, enemyEff);
    const active = srcs.flatMap((src) => src.entries.filter((e) => fxOn(src, e)).map((e) => ({ src, e })));
    const fxm = Effects.aggregate(active.map((x) => x.e.it));
    const mods = Object.assign({}, manual, {
      hit: (+manual.hit || 0) + (fxm.hit || 0), wound: (+manual.wound || 0) + (fxm.wound || 0), strength: (+manual.strength || 0) + (fxm.strength || 0),
      extraA: (+manual.extraA || 0) + (fxm.extraA || 0), apImp: (+manual.apImp || 0) + (fxm.apImp || 0), dmg: (+manual.dmg || 0) + (fxm.dmg || 0),
      dmgRed: (+manual.dmgRed || 0) + (fxm.dmgRed || 0),
      rrHit: bestRr(manual.rrHit, fxm.rrHit), rrWound: bestRr(manual.rrWound, fxm.rrWound), lethal: !!(manual.lethal || fxm.lethal), dev: !!(manual.dev || fxm.dev),
      sust: (() => { const av = (x) => { const q = String(x || 0).match(/^(\d*)[dD](\d+)/); return q ? (q[1] ? +q[1] : 1) * (+q[2] + 1) / 2 : (parseInt(x, 10) || 0); }; return av(fxm.sust) > av(manual.sust) ? fxm.sust : (+manual.sust || 0); })(), anti: manual.anti || fxm.anti || null, antis: fxm.antis, setA: fxm.setA, addAbil: fxm.addAbil, removeAbil: fxm.removeAbil, addAbilTok: fxm.addAbilTok, noCover: !!fxm.noCover, forceCover: !!fxm.forceCover, rrDmg: !!fxm.rrDmg });
    const r = Engine.compute({ mode: melee ? 'melee' : 'ranged', weapon: w, nModels: n, situation: sit, target, mods, battleShocked: !!S.bs[u.id] });
    return { r, srcs, active, mods, manual };
  }
  function enemyEffNow() {
    const b = S.enemy && S.play.targetUnitId && S.enemy.units.find((x) => x.id === S.play.targetUnitId);
    return b ? eff(S.enemy, b) : null;
  }

  function resultCard(u, w, melee) {
    const c = calcAttack(u, w, melee, S.play.target, enemyEffNow(), S.play.nModels);
    return `<div class="card"><h2>Ce que tu dois jeter — ${esc(w.name)}</h2>${resultBody(c)}</div>`;
  }
  function resultBody({ r, srcs, active, manual }) {
    const p = S.play;
    let h = '';
    r.warnings.forEach((x) => { h += `<div class="warn">⚠️ ${esc(x)}</div>`; });
    const e = r.expected;
    h += `<h3>Espérance (moyenne)</h3><div class="exp"><div><b>${e.hits.toFixed(1)}</b><span>touches</span></div><div><b>${e.wounds.toFixed(1)}</b><span>blessures</span></div><div><b>${e.unsaved.toFixed(1)}</b><span>non sauvées</span></div><div><b>${e.damage.toFixed(1)}</b><span>PV perdus</span></div></div>`;
    if (e.kills != null) h += `<p class="muted">≈ ${e.kills.toFixed(1)} figurine(s) tuée(s) (${p.target.W} PV chacune). Estimation moyenne, sans débordement de dégâts.</p>`;
    h += calcDetailHtml(e, fxFromActive(active, manual), true);
    const lines = active.map((x) => `<li><b>${esc(x.src.title)}</b>${x.src.sub && x.src.group !== 'strat' ? ' <span class="muted">(' + esc(x.src.sub) + ')</span>' : ''} — ${esc(Effects.summarize(x.e.it.mods).join(', '))}</li>`);
    srcs.filter((s) => s.group === 'strat' && s.used && !s.entries.some((e) => e.ev.applicable)).forEach((s) => lines.push(`<li><b>${esc(s.title)}</b> — effet à appliquer à la main : ${esc(s.strat.effect || '')}</li>`));
    if (lines.length) h += `<h3>Effets pris en compte</h3><ul class="fxlist">${lines.join('')}</ul>`;
    r.notes.forEach((x) => { h += `<div class="note">ℹ️ ${esc(x)}</div>`; });
    return h;
  }

  /* ----- Calculs : plusieurs profils d'armes avec quantités ----- */
  /* quantités par défaut : celles de la liste (équipement + options choisies) ; à défaut, lecture des options, sinon l'arme principale pour tout le monde */
  function calcDefQty(u) {
    const groups = [{ src: u.base || u, from: null }].concat((u.leaders || []).map((l) => ({ src: l, from: l.id })));
    groups.forEach((g) => { g.n = Math.max(1, curModels(g.src)); });
    return Loadout.defaultQty(u.weapons || [], groups);
  }
  function calcQty(u) {
    const P = S.play, ws = u.weapons || [];
    const sig = [u.id, ws.length, curModels(u.base || u), (u.leaders || []).map((l) => l.id + ':' + curModels(l)).join(',')].join('|');
    if (!P.wq || P.wq.sig !== sig) P.wq = { sig, q: calcDefQty(u) };
    return P.wq.q;
  }
  const calcSel = (u, melee) => { const q = calcQty(u); return (u.weapons || []).map((w, i) => ({ w, i, q: +q[i] || 0 })).filter((x) => (x.w.type === 'melee') === melee && x.q > 0); };
  function weaponTable(u, weapons, melee) {
    const q = calcQty(u);
    const ws = weapons.map((x) => Object.assign(wRow(x.w, x.w.name + (x.w.from ? ' — ' + x.w.from : '')), { _i: x.i, _q: +q[x.i] || 0 }));
    const qf = (w) => `<div class="counter wqc"><button class="chip" data-act="wq" data-val="${w._i}:-1">−</button><b>${w._q}</b><button class="chip" data-act="wq" data-val="${w._i}:1">+</button><span class="muted">dans l'unité</span></div>`;
    return wTable(ws, melee, qf);
  }
  function calcRelevantMulti(u, sel, melee) {
    const out = {};
    sel.forEach((x) => { const r = calcRelevant(u, x.w, melee); Object.keys(r).forEach((k) => { out[k] = out[k] || r[k]; }); });
    return out;
  }
  function fxCollectMulti(u, sel, melee) {
    const merged = []; const cnt = (x) => x.entries.filter((e) => e.ev.applicable).length;
    sel.forEach((x) => fxCollect(u, x.w, melee, S.play.target, enemyEffNow()).forEach((src) => {
      const j = merged.findIndex((m) => m.key === src.key);
      if (j < 0) merged.push(src); else if (cnt(src) > cnt(merged[j])) merged[j] = src;
    }));
    return merged;
  }
  /* dégâts attendus de toutes les armes choisies (quantité × profil) */
  function calcMulti(u, melee, target, enemyEff) {
    const parts = calcSel(u, melee).map((x) => Object.assign({ x }, calcAttack(u, x.w, melee, target, enemyEff, x.q)));
    const tot = { hits: 0, wounds: 0, unsaved: 0, damage: 0, kills: null };
    parts.forEach((c) => { const e = c.r.expected; tot.hits += e.hits; tot.wounds += e.wounds; tot.unsaved += e.unsaved; tot.damage += e.damage; if (e.kills != null) tot.kills = (tot.kills || 0) + e.kills; });
    return { parts, tot, active: parts.flatMap((c) => c.active) };
  }
  function resultCardMulti(u, melee) {
    const m = calcMulti(u, melee, S.play.target, enemyEffNow());
    if (!m.parts.length) return '';
    const t = m.tot;
    let h = `<div class="card"><h2>Ce que tu dois jeter</h2>`;
    if (m.parts.length > 1) {
      h += `<h3>Total de l'unité</h3><div class="exp"><div><b>${t.hits.toFixed(1)}</b><span>touches</span></div><div><b>${t.wounds.toFixed(1)}</b><span>blessures</span></div><div><b>${t.unsaved.toFixed(1)}</b><span>non sauvées</span></div><div><b>${t.damage.toFixed(1)}</b><span>PV perdus</span></div></div>`;
      if (t.kills != null) h += `<p class="muted">≈ ${t.kills.toFixed(1)} figurine(s) tuée(s) (${S.play.target.W} PV chacune). Estimation moyenne, sans débordement de dégâts.</p>`;
    }
    m.parts.forEach((c) => {
      const e = c.r.expected;
      h += `<details class="wres" ${m.parts.length === 1 ? 'open' : ''}><summary><b>${esc(c.x.w.name)}</b> × ${c.x.q}${m.parts.length > 1 ? ` <span class="muted">— ≈ ${e.damage.toFixed(1)} PV</span>` : ''}</summary>${resultBody(c)}</details>`;
    });
    return h + '</div>';
  }

  /* ----- Quelle cible choisir ? (classement des unités adverses pour l'arme choisie) ----- */
  function rankCard(u, w, melee) {
    if (!S.enemy) return '';
    const rows = topUnits(S.enemy).filter(alive).map((b) => {
      const ee = eff(S.enemy, b); const t = targetFrom(ee);
      if (!t.T) return { b, ee, noProfile: true, score: -1 };
      t.inCover = !melee && S.play.target.inCover; t.stealth = !melee && S.play.target.stealth;
      const c = S.tab === 'calc' ? calcMulti(u, melee, t, ee) : calcAttack(u, w, melee, t, ee, S.play.nModels);
      const dmg = c.r ? c.r.expected.damage : c.tot.damage;
      const kills = Math.min(ee.nowModels, t.W ? dmg / t.W : 0);
      const frac = Math.min(1, kills / ee.allModels);
      const single = !ee.leaders.length && maxModels(b) === 1;
      const pct = single ? Math.min(1, dmg / t.W) : kills / ee.nowModels;
      const pts = ee.allPts * (single ? Math.min(1, dmg / t.W) : frac);
      return { b, ee, t, dmg, kills, pct, pts, single, fx: c.active.filter((x) => x.src.group === 'enemy').map((x) => x.src.title), score: pts };
    }).sort((x, y) => y.score - x.score || (y.dmg || 0) - (x.dmg || 0));
    if (!rows.length) return '';
    const pickedOnly = S.tab === 'calc' && S.play.targetUnitId && rows.some((x) => x.b.id === S.play.targetUnitId);
    if (pickedOnly) rows.splice(0, rows.length, ...rows.filter((x) => x.b.id === S.play.targetUnitId));
    let h = `<div class="card"><h2>${pickedOnly ? 'Cible choisie' : 'Quelle cible ?'}</h2>`;
    const cap = S.tab === 'calc' && !pickedOnly && rows.length > 20 && !CALC.rankAll ? 15 : rows.length;
    rows.slice(0, cap).forEach((x, i) => {
      if (x.noProfile) { h += `<div class="strat used"><b>${esc(x.b.name)}</b><div class="muted">Profil adverse incomplet (pas d'Endurance) : impossible de calculer.</div></div>`; return; }
      const sel = x.b.id === S.play.targetUnitId;
      h += `<div class="strat ${sel ? 'sel' : ''}" data-act="aim" data-val="${x.b.id}" style="cursor:pointer"><div class="row sp"><span class="nm">${i === 0 && x.pts > 0 ? '★ ' : ''}${esc(x.b.name)}${x.ee.leaders.length ? ' <span class="muted">+ ' + esc(x.ee.leaders.map((l) => l.name).join(', ')) + '</span>' : ''}</span><span class="cp">≈ ${Math.round(x.pts)} pts</span></div>
        <div>${x.single ? `PV perdus ≈ <b>${x.dmg.toFixed(1)}</b> / ${x.t.W}` : `≈ <b>${x.kills.toFixed(1)}</b> fig. tuée(s) sur ${x.ee.nowModels} (${Math.round(x.pct * 100)} %)`}</div>
        <div class="muted">E${x.t.T} · Sv ${esc(x.t.sv || '?')}${x.t.inv ? '/' + x.t.inv + '++' : ''}${x.t.fnp ? ' · IdD ' + x.t.fnp + '+' : ''} · PV ${x.t.W} · ${x.ee.allPts} pts${x.fx.length ? ' · règles de la cible : ' + esc(x.fx.join(', ')) : ''}</div>
        <div class="row" style="margin-top:6px"><button class="btn small ${sel ? 'ghost' : ''}" data-act="aim" data-val="${x.b.id}">${sel ? (S.tab === 'calc' ? '✕ Désélectionner' : 'Cible actuelle') : 'Viser cette unité'}</button></div></div>`;
    });
    if (cap < rows.length) h += `<div class="row" style="margin-top:8px"><button class="btn small ghost grow" data-act="calcRankAll">Afficher les ${rows.length - cap} autres unités</button></div>`;
    else if (S.tab === 'calc' && !pickedOnly && rows.length > 20) h += '<div class="row" style="margin-top:8px"><button class="btn small ghost grow" data-act="calcRankAll">Réduire la liste</button></div>';
    return h + '</div>';
  }

  /* ----- Effets des règles et stratagèmes (lus dans leur texte) ----- */
  const FX_GROUPS = [['strat', 'Stratagèmes'], ['rule', 'Règles d\'armée et de détachement'], ['doctrine', 'Doctrines de combat'], ['unit', 'Règles de l\'unité'], ['leader', 'Meneurs et appuis attachés'], ['aura', 'Règles d\'autres unités (aura)'], ['enemy', 'Règles de la cible (défense)']];
  function armyKwSet() {
    const ar = army(); if (!ar) return [];
    const set = new Set(); const add = (x) => { const n = normT(x); if (n) set.add(n); };
    add(ar.faction); add(ar.chapter);
    ar.units.forEach((u) => (u.factionKw || []).forEach(add));
    return [...set];
  }
  function fxCollect(u, w, melee, target, enemyEff) {
    const ctx = { armyKw: armyKwSet(), doctrines: Object.keys(S.play.fx || {}).filter((k) => /^rule:doctrines:/.test(k) && S.play.fx[k]).map((k) => normT(k.replace(/^rule:doctrines:/, ''))), mode: melee ? 'melee' : 'ranged', ab: Engine.parseAbilities(w.abilities), unit: u, sit: melee ? { charged: S.play.sit.charged } : S.play.sit, target: target || S.play.target, wname: w.name, wS: +w.S || 0, tT: +((target || S.play.target) || {}).T || 0 };
    const used = S.used[stratKey()] || [];
    const srcs = [];
    const push = (group, key, title, sub, items, extra) => {
      if (srcs.some((x) => x.key === key)) return;
      const def = !!(extra && extra.def);
      const keep = items.filter((it) => (def ? it.side === 'def' : it.side !== 'def'));
      if (!keep.length && !(extra && extra.show)) return;
      const c = def ? Object.assign({}, ctx, { asTarget: true }) : ctx;
      srcs.push(Object.assign({ group, key, title, sub, entries: keep.map((it, i) => ({ it, key: key + '#' + i, ev: Effects.evalItem(it, c) })) }, extra || {}));
    };
    allStrats().filter((s) => s.phases.includes(S.phase) && (stratTurn(s) === 'either' || (S.mine ? stratTurn(s) === 'mine' : stratTurn(s) === 'opp'))).forEach((s) => {
      const isUsed = !!used.find((x) => x.strat === s.id && x.unitId === u.id);
      const items = ptx(s.effect || '', { condText: (s.when || '') + ' ' + (s.target || ''), scope: s.phases.length === 1 ? ({ shoot: 'ranged', fight: 'melee' })[s.phases[0]] : null });
      push('strat', 'strat:' + s.id, s.name, `${s.cp} PC${s.detachment ? ' · ' + s.detachment : ''}`, items, { strat: s, used: isUsed, show: isUsed });
    });
    (S.armyRules[S.armyId] || []).forEach((r) => {
      if (/^Doctrines de combat/i.test(r.name)) Effects.splitDoctrines(r.text || '').forEach((d) => push('doctrine', 'rule:doctrines:' + d.name, d.name, '', ptx(d.text)));
      else push('rule', 'rule:' + r.name, r.name, '', ptx(r.text || ''));
    });
    const own = new Set();
    (u.abilities || []).forEach((ab) => {
      own.add(ab.name);
      if (/^Doctrines de combat/i.test(ab.name)) { Effects.splitDoctrines(ab.text || '').forEach((d) => push('doctrine', 'rule:Doctrines de combat:' + d.name, d.name, '', ptx(d.text))); return; }
      const sub = ab.srcLabel || ab.from || u.name;
      push(ab.from ? 'leader' : 'unit', 'u:' + sub + ':' + ab.name, ab.name, sub, ptx(ab.text || ''));
    });
    const ar = army(); const seen = new Set(); const mine = new Set([u.id].concat((u.leaders || []).map((l) => l.id)));
    (ar ? ar.units : []).forEach((o) => {
      if (mine.has(o.id) || !alive(o)) return;
      (o.abilities || []).forEach((ab) => {
        if (own.has(ab.name) || seen.has(ab.name) || !/\bamie?s?\b/i.test(ab.text || '')) return;
        const its = ptx(ab.text || ''); if (!its.some((x) => x.side !== 'def')) return;
        seen.add(ab.name); push('aura', 'a:' + ab.name, ab.name, 'via ' + o.name, its);
      });
    });
    if (enemyEff) {
      const partial = (t) => /figurine/i.test(t || '');
      (enemyEff.abilities || []).forEach((ab) => { if (!isStructural(ab.name)) push('enemy', 'e:' + enemyEff.id + ':' + ab.name, ab.name, ab.from || enemyEff.name, ptx(ab.text || ''), { def: true, partial: partial(ab.text) }); });
      ((S.enemy && S.enemy.rules) || []).forEach((r) => push('enemy', 'er:' + r.name, r.name, 'règle adverse', ptx(r.text || ''), { def: true, partial: partial(r.text) }));
    }
    return srcs;
  }
  function fxOn(src, e) {
    if (!e.ev.applicable) return false;
    if (src.group === 'strat') return !!src.used;
    const v = S.play.fx[e.key]; if (v !== undefined) return v;
    if (src.group === 'doctrine' || src.group === 'aura') return false;
    return e.ev.manual.length === 0 && !src.partial;
  }
  function calcRelevant(u, w, melee) {
    const ab = Engine.parseAbilities(w.abilities); const keys = new Set();
    fxCollect(u, w, melee, S.play.target, enemyEffNow()).filter((x) => x.group !== 'strat').forEach((x) => x.entries.forEach((e) => (e.it.conds || []).forEach((c) => keys.add(c.t === 'sit' ? c.key : c.t))));
    return { moved: !!(ab.heavy || ab.assault || keys.has('moved_normal')), halfRange: !!(ab.rapidFire || ab.melta || keys.has('halfRange')), engaged: !!(ab.heavy || ab.pistol || keys.has('engaged')), elevated: keys.has('elevated'), setUp: !!(ab.heavy || keys.has('setUp')), snap: keys.has('snap'), hiddenTarget: !!(ab.indirectFire || keys.has('hiddenTarget')), charged: !!(ab.lance || keys.has('charged')) };
  }
  function fxPanel(u, w, melee, calc, srcs0) {
    const srcs = srcs0 || fxCollect(u, w, melee, S.play.target, enemyEffNow());
    if (!srcs.length) return '';
    let h = `<h3>Règles et stratagèmes pris en compte</h3>${calc ? '' : '<p class="muted">Coche ce qui s\'applique à cette attaque : l\'effet est ajouté au calcul ci-dessous. Les conditions sont vérifiées quand c\'est possible, sinon c\'est à toi de les confirmer.</p>'}`;
    FX_GROUPS.forEach(([g, label]) => {
      const list = srcs.filter((s) => s.group === g); if (!list.length) return;
      h += `<div class="fxgrp"><div class="t">${label}</div>` + list.map(fxSource).join('') + '</div>';
    });
    return h;
  }
  function fxSource(src) {
    let h = `<div class="fx"><div class="row sp"><b>${esc(src.title)}</b><span class="muted">${esc(src.sub || '')}</span></div>`;
    src.entries.forEach((e) => {
      const sum = Effects.describe(e.it) || Effects.summarize(e.it.mods).join(', ');
      const conds = Effects.describe(e.it) ? '' : e.it.conds.map(Effects.condLabel).join(' · ');
      const on = fxOn(src, e);
      const soft = (e.ev.soft || []).length ? ' ⚠ ' + e.ev.soft.join(', ') + ' (à confirmer)' : '';
      if (!e.ev.applicable) h += `<div class="muted fxoff">${esc(sum)} — ${esc(e.ev.why)}</div>`;
      else if (src.group === 'strat') h += `<div class="${src.used ? 'pos' : 'muted'}">${src.used ? '✓ ' : ''}${esc(sum)}${conds ? ' <span class="muted">(' + esc(conds) + ')</span>' : ''}</div>`;
      else h += `<button class="chip ${on ? 'on' : ''}" data-act="fxToggle" data-key="${esc(e.key)}" data-val="${on ? 0 : 1}">${on ? '☑' : '☐'} ${esc(sum)}${conds ? ' · ' + esc(conds) : ''}${esc(soft)}</button> `;
    });
    if (src.group === 'strat') h += `<div class="row" style="margin-top:6px"><button class="btn small ${src.used ? 'ghost' : ''}" data-act="fxStrat" data-val="${esc(src.strat.id)}">${S.tab === 'calc' ? (src.used ? 'Retirer ce stratagème' : 'Appliquer ce stratagème') : (src.used ? 'Annuler ce stratagème (+' + src.strat.cp + ' PC)' : 'Utiliser (−' + src.strat.cp + ' PC)')}</button></div>`;
    return h + '</div>';
  }


  /* ----- Stratagèmes ----- */
  function allStrats() { return CORE_STRATS.map((s) => (S.lang === 'en' && typeof CORE_STRATS_EN !== 'undefined' && CORE_STRATS_EN[s.id] ? Object.assign({}, s, CORE_STRATS_EN[s.id]) : s)).concat(S.customStrats.filter((s) => !s.armyId || s.armyId === S.armyId).map((s) => Object.assign({ custom: true }, s))); }
  const stratTurn = (s) => (s.turns && s.turns[S.phase]) || s.turn;

  function viewStrats() {
    const f = S.ui.stratPhase || 'all';
    const ar = army(); const onlyKw = !!S.ui.stratKw && !!ar;
    let list = allStrats().filter((s) => (f === 'all' || s.phases.includes(f)) && (!onlyKw || !s.target || ar.units.some((u) => Kw.ok(s.target, u, 'strat'))));
    let h = `${hd(L('Stratagèmes', 'Stratagems'))}${rulesSeg()}${ar ? `<div class="chips" style="margin-bottom:8px">${chip(L('Seulement ceux dont la cible correspond aux mots-clés de mon armée', 'Only those whose target matches my army keywords'), onlyKw, 'data-act="setUi" data-path="stratKw" data-val="' + (onlyKw ? '' : '1') + '"')}</div>` : ''}<div class="chips" style="margin-bottom:10px">${chip(L('Tous', 'All'), f === 'all', 'data-act="setUi" data-path="stratPhase" data-val="all"')}${PHASES.map((p) => chip(phaseLabel(p.id), f === p.id, `data-act="setUi" data-path="stratPhase" data-val="${p.id}"`)).join('')}</div>`;
    h += `<div class="card">${list.map((s) => `<div class="strat"><div class="row sp"><span class="nm">${esc(s.name)}</span><span><span class="cp">${s.cp} ${L('PC', 'CP')}</span> ${s.verify ? '<span class="tag verify">' + L('à vérifier', 'to check') + '</span>' : ''} ${s.custom ? '<span class="tag">perso</span>' : '<span class="tag">base</span>'}</span></div>
      <div class="muted">${s.phases.map(phaseLabel).join(', ')} · ${s.turn === 'mine' ? L('mon tour', 'my turn') : s.turn === 'opp' ? L('tour adverse', 'opponent\'s turn') : L('les deux tours', 'either turn')}</div>
      ${s.detachment ? `<div class="muted">${esc(s.detachment)}</div>` : ''}<div class="muted"><b>${L('Quand', 'When')} :</b> ${esc(s.when || '—')}</div>${s.target ? `<div class="muted"><b>${L('Cible', 'Target')} :</b> ${esc(s.target)}</div>` : ''}<div><b>${L('Effet', 'Effect')} :</b> ${esc(s.effect || '—')}</div>
      ${s.custom ? `<button class="btn small danger" style="margin-top:6px" data-act="delStrat" data-val="${esc(s.id)}">Supprimer</button>` : ''}</div>`).join('') || '<p class="muted">Aucun stratagème.</p>'}</div>`;
    const n = S.ui.newStrat || (S.ui.newStrat = { name: '', cp: 1, phases: ['shoot'], turn: 'mine', when: '', effect: '' });
    h += `<div class="card"><h2>Ajouter un stratagème (détachement / faction)</h2>
      ${txt('Nom', 'ui.newStrat.name')}<div class="grid g2" style="margin-top:8px">${num('Coût (PC)', 'ui.newStrat.cp')}<div><label>Tour</label><select data-bind="ui.newStrat.turn">${[['mine', 'Mon tour'], ['opp', 'Tour adverse'], ['either', 'Les deux']].map(([v, l]) => `<option value="${v}" ${n.turn === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <label style="margin-top:8px">Phases</label><div class="chips">${PHASES.map((p) => chip(p.label, n.phases.includes(p.id), `data-act="toggleNewPhase" data-val="${p.id}"`)).join('')}</div>
      <label style="margin-top:8px">Quand</label><textarea data-bind="ui.newStrat.when" style="min-height:60px">${esc(n.when)}</textarea>
      <label style="margin-top:8px">Effet</label><textarea data-bind="ui.newStrat.effect" style="min-height:60px">${esc(n.effect)}</textarea>
      <button class="btn" style="margin-top:10px" data-act="addStrat">Ajouter</button></div>`;
    return h;
  }

  /* ----- Ligne d'unité (mon armée / adverse) : effectifs et attachement des meneurs/appuis ----- */
  function attachHtml(who, ar, u, role) {
    let h = '';
    if (role) {
      const hosts = ar.units.filter((b) => b.id !== u.id && !roleOf(b));
      const clash = u.attachedTo && ar.units.some((b) => b.id !== u.id && b.attachedTo === u.attachedTo && roleOf(b) === role);
      h += `<div class="mdl"><label>${role === 'support' ? 'Appui' : 'Meneur'} attaché à…</label><select data-attach="${u.id}" data-who="${who}" ${liveEnemy(who) ? 'disabled' : ''}><option value="">Non attaché</option>${abc(hosts, (x) => x.name).map((b) => { const el = eligibleFor(u, b); return `<option value="${b.id}" ${u.attachedTo === b.id ? 'selected' : ''}>${el === true ? '✓ ' : el === false ? '✗ ' : ''}${esc(b.name)}</option>`; }).join('')}</select>
        <div class="muted">✓ = éligible d'après le texte de la règle · ✗ = non listé.</div>${clash ? '<div class="warn">Max. 1 meneur et 1 appui par unité : un autre est déjà attaché ici.</div>' : ''}</div>`;
    } else {
      const att = ar.units.filter((l) => l.attachedTo === u.id);
      if (att.length) h += `<div class="muted">Attaché(s) : ${att.map((l) => esc(l.name)).join(', ')}</div>`;
    }
    return h;
  }

  function enemyRow(e, u) {
    const mx = maxModels(u), dead = !alive(u);
    const st = [u.pts ? esc(u.pts) + 'pt' : '', u.T ? 'E' + esc(u.T) : '', u.sv ? esc(u.sv) : ''].filter(Boolean).join(' ');
    return `<div class="unit-item col${dead ? ' dead' : ''}" data-act="enemyUnitOpen" data-val="${u.id}" style="cursor:pointer"><div class="erow"><span class="nm">${dead ? '☠ ' : ''}${u.warlord ? '👑 ' : ''}${esc(u.name)}</span><span class="st">${st}</span><span class="cc"><b>× ${mx}</b></span></div></div>`;
  }

  /* ----- Armée adverse ----- */
  function enemyImportCard() {
    const m = S.ui.enemyMsg || '';
    return `<div class="card"><h2>Importer l'armée adverse</h2>
      <p class="muted">Charge un <b>PDF ALN</b> ou un <b>PDF exporté par NoobHammer40k</b> : unités, profils, armes, aptitudes, règles d'armée et stratagèmes de détachement. Tu pourras ensuite choisir tes cibles et voir laquelle est la plus rentable.</p>
      <label class="btn" style="display:inline-block;margin:0;cursor:pointer">📄 Importer un PDF<input type="file" id="pdfEnemy" accept=".pdf,application/pdf" hidden></label>
      <details style="margin-top:10px"><summary>Ou coller son export texte / BBCode</summary><textarea id="enemyText" placeholder="Orks : Liste adverse&#10;Boyz (10) : 90 pts"></textarea><button class="btn small" style="margin-top:8px" data-act="importEnemyList">Importer la liste</button></details>
      ${m ? `<div class="note" style="margin-top:8px;white-space:pre-wrap">${esc(m)}</div>` : ''}</div>`;
  }
  /* Détail du calcul en 4 parties (touches / blessures / sauvegardes / dégâts) avec l'origine de chaque bonus ou malus */
  const FXSEC = { hit: ['hit', 'rrHit', 'extraA', 'setA', 'lethal', 'sust', 'noCover', 'forceCover', 'addAbil', 'addAbilTok', 'removeAbil'], wound: ['wound', 'strength', 'rrWound', 'antis', 'anti', 'dev'], save: ['apImp'], dmg: ['dmg', 'dmgRed', 'rrDmg'] };
  const FXORG = { strat: 'stratagème', rule: 'règle d\'armée / de détachement', det: 'règle de détachement', doctrine: 'doctrine de combat', unit: 'aptitude de l\'unité', leader: 'aptitude du meneur / de l\'appui', aura: 'aptitude d\'une autre unité', enemy: 'règle de la cible', enh: 'amélioration', manual: 'réglage manuel' };
  const fxFromActive = (active, manual) => {
    const l = (active || []).map((x) => ({ kind: x.src.group, name: x.src.title, sub: x.src.sub, mods: x.e.it.mods || {} }));
    if (manual) {
      const m = {}; ['hit', 'wound', 'strength', 'extraA', 'apImp', 'dmg', 'dmgRed'].forEach((k) => { if (+manual[k]) m[k] = +manual[k]; });
      if (manual.rrHit && manual.rrHit !== 'none') m.rrHit = manual.rrHit; if (manual.rrWound && manual.rrWound !== 'none') m.rrWound = manual.rrWound;
      if (manual.lethal) m.lethal = true; if (manual.dev) m.dev = true; if (manual.sust) m.sust = manual.sust; if (manual.anti) m.anti = manual.anti;
      if (Object.keys(m).length) l.push({ kind: 'manual', name: 'Modificateurs saisis à la main', mods: m });
    }
    return l;
  };
  function fxContrib(fx, sec) {
    return (fx || []).map((x) => {
      const m = {}; FXSEC[sec].forEach((k) => { if (x.mods && x.mods[k]) m[k] = x.mods[k]; });
      const t = Effects.summarize(m); return t.length ? { t: t.join(', '), x } : null;
    }).filter(Boolean);
  }
  const BD_TITLES = { hit: 'Touches', wound: 'Blessures', save: 'Sauvegardes', dmg: 'Dégâts' };
  function calcDetailHtml(e, fx, open) {
    if (!e || !e.sec) return '';
    const body = ['hit', 'wound', 'save', 'dmg'].map((k, i) => {
      const rows = e.sec[k].map((r) => {
        if (r.t === 'note') return `<tr class="bdn"><td colspan="2">${esc(r.l)}</td></tr>`;
        const lab = esc(r.l) + (r.o ? ` <span class="muted">· ${esc(r.o)}</span>` : '');
        return `<tr class="${r.t === 'head' || r.t === 'roll' ? 'bdh2' : ''} ${r.cls || ''}"><td>${lab}</td><td>${esc(r.v)}</td></tr>`;
      }).join('');
      const c = fxContrib(fx, k);
      const org = c.length ? `<div class="bdo"><b>Bonus / malus et origine</b><ul>${c.map((q) => `<li><b>${esc(q.t)}</b> — ${esc(q.x.name)} <span class="muted">· ${esc(FXORG[q.x.kind] || '')}${q.x.sub && q.x.kind !== 'strat' ? ' · ' + esc(q.x.sub) : ''}${q.x.assumed ? ' · condition supposée remplie' : ''}</span></li>`).join('')}</ul></div>` : '<div class="bdo muted">Aucun bonus ni malus de règle, de stratagème ou d\'aptitude.</div>';
      return `<div class="bdsec"><div class="bdt0">${i + 1}. ${BD_TITLES[k]}</div><table class="bdt">${rows}</table>${org}</div>`;
    }).join('');
    return open ? `<div class="bd bdopen">${body}</div>` : `<details class="bd"><summary>Détail complet du calcul</summary>${body}</details>`;
  }
  function viewEnemy() {
    const e = S.enemy;
    if (e && S.ui.enemyUnit) { const eu = e.units.find((x) => x.id === S.ui.enemyUnit); if (eu) return unitPage(e, eu, 'enemyUnitOpen'); S.ui.enemyUnit = ''; }
    let h = '<h1>Armée adverse</h1>';
    if (!e) return h + (S.net.code && net.status !== 'off' ? '<div class="note">En attente de la liste de l\'adversaire (partie en ligne)…</div>' : '') + enemyImportCard();
    h += `<div class="card">${e.live ? `<div class="note">🟢 En direct${e.nick ? ' avec <b>' + esc(e.nick) + '</b>' : ''} · PC adverses : <b>${e.cp == null ? '?' : e.cp}</b>. Sa liste, ses effectifs et ses stratagèmes se mettent à jour tout seuls ; il gère ses propres pertes.</div>` : ''}${enemyUsedHtml()}<h2 style="margin:0">${esc(e.name)}</h2>
      ${(e.detachments || []).map((d) => `<div class="note">${esc(d)}</div>`).join('')}${e.total ? `<p class="muted">Total : ${e.total.points} pts${e.total.models ? ' · ' + e.total.models + ' figurines' : ''}</p>` : ''}
      ${S.ui.enemyMsg ? `<div class="note" style="white-space:pre-wrap">${esc(S.ui.enemyMsg)}</div>` : ''}</div>`;
    h += `<div class="card"><h2 style="margin:0 0 6px">Unités (${e.units.length})</h2>`;
    e.units.forEach((u) => {
      h += enemyRow(e, u);
    });
    h += '</div>';
    if ((e.rules || []).length) h += `<div class="card"><h2>Règles d'armée / détachement</h2>${e.rules.map(ruleNote).join('')}</div>`;
    if ((e.strats || []).length) h += `<div class="card"><h2>Stratagèmes adverses (${e.strats.length})</h2>${e.strats.map((s) => `<details class="note"><summary><b>${esc(s.name)}</b> · ${s.cp} PC${s.detachment ? ' · ' + esc(s.detachment) : ''}</summary><div class="muted"><b>${L('Quand', 'When')} :</b> ${esc(s.when || '—')}</div>${s.target ? `<div class="muted"><b>${L('Cible', 'Target')} :</b> ${esc(s.target)}</div>` : ''}<div><b>${L('Effet', 'Effect')} :</b> ${esc(s.effect || '—')}</div></details>`).join('')}</div>`;
    return h;
  }
  /* PDF exporté par NoobHammer40k : la liste complète est incluse dans le fichier */
  async function nhFromPdf(file) {
    try {
      const buf = new Uint8Array(await file.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
      const i = s.indexOf('NH40KDATA:'); if (i < 0) return null; let j = s.indexOf('\n', i); if (j < 0) j = s.length;
      const d = JSON.parse(decodeURIComponent(escape(atob(s.slice(i + 10, j).trim())))); return d && d.army && Array.isArray(d.army.units) ? d : null;
    } catch (e) { return null; }
  }
  /* copie d'une armée (liste de l'appli ou PDF NoobHammer) comme armée adverse, avec de nouveaux identifiants */
  function enemyFromArmy(src, rules, strats) {
    const c = JSON.parse(JSON.stringify(src)); const map = {};
    c.id = uid(); delete c.gameOf; delete c.fromId; delete c.build;
    c.units.forEach((u) => { const n = uid(); map[u.id] = n; u.id = n; delete u.cur; delete u.hp; });
    c.units.forEach((u) => { if (u.attachedTo) u.attachedTo = map[u.attachedTo] || ''; });
    c.rules = JSON.parse(JSON.stringify(rules || [])); c.strats = JSON.parse(JSON.stringify(strats || [])).map((s) => Object.assign(s, { id: 'e_' + uid() }, { armyId: undefined }));
    return c;
  }
  async function importEnemyPdf(file) {
    S.ui.enemyMsg = 'Lecture du PDF…'; render();
    const nh = await nhFromPdf(file);
    if (nh) { S.enemy = enemyFromArmy(nh.army, nh.rules, nh.strats); S.play.targetUnitId = null; S.ui.enemyMsg = `Armée adverse importée depuis un PDF NoobHammer40k : ${S.enemy.units.length} unité(s).`; render(); return; }
    let res = null, err = '';
    try { res = await parsePdfStructured(file); } catch (x) { err = x && x.message ? x.message : 'erreur'; }
    if (res && res.units.length) {
      S.enemy = { id: uid(), name: (res.faction ? res.faction + ' — ' : '') + (res.name || 'Armée adverse'), faction: res.faction, detachments: res.detachments.map((d) => d.name + (d.dp != null ? ` (${d.dp} pt${d.dp > 1 ? 's' : ''})` : '')), total: res.total, units: res.units.map(unitFromParsed), rules: res.rules.slice(), strats: res.strats.map((s) => Object.assign({ id: 'e_' + uid() }, s)) };
      linkParsed(S.enemy.units, res.units); S.ui.enemyMsg = `Armée adverse importée : ${S.enemy.units.length} unité(s), ${res.rules.length} règle(s), ${res.strats.length} stratagème(s).`;
      Wahap.fill(S.enemy.units, Wahap.facIds(res.faction)).then((n) => { if (n) { S.ui.enemyMsg += `\n+ ${n} unité(s) complétée(s) depuis la base.`; render(); } }).catch(() => {});
    } else {
      let text = '';
      try { text = await readPdf(file); } catch (x) { S.ui.enemyMsg = 'Impossible de lire ce PDF (' + (err || (x && x.message) || 'erreur') + ').'; render(); return; }
      const r = Importer.parseList(text, impOpts()); const ar = makeArmy(r, Importer.parseAlnPage(text));
      if (!ar.units.length) { S.ui.enemyMsg = 'Aucune unité reconnue dans ce PDF.'; render(); return; }
      S.enemy = Object.assign(ar, { rules: [], strats: [] }); S.ui.enemyMsg = `Armée adverse importée (lecture générique) : ${ar.units.length} unité(s).`;
    }
    S.play.targetUnitId = null; render();
  }

  /* ----- Partie en ligne : synchronisation directe entre deux téléphones (WebRTC via PeerJS) ----- */
  const PEER_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  const NET_PREFIX = 'noobammer-';
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const net = { gver: 0, lastG: '', peer: null, conn: null, status: 'off', msg: '', ver: 0, lastTurn: '', lastArmy: '', lastMsg: '', timer: null, push: null, tries: 0, dirty: false };
  const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const turnStr = () => `${S.round}|${S.phase}|${S.mine ? 1 : 0}`;
  const otherRole = () => (S.net.role === 'h' ? 'g' : 'h');
  const loadPeer = () => (window.Peer ? Promise.resolve() : loadScript(PEER_URL));
  const netErr = (m) => { net.status = 'err'; net.msg = m; render(); };

  /* Bataille en ligne : l'état partagé (tour, mains secondaires, PV, brouillon de comptage) est échangé en termes de rôles (h/g) */
  const gRole = (w) => (w === 'me' ? S.net.role : otherRole());
  const gLocal = (r) => (r === S.net.role ? 'me' : 'op');
  function gmToNet() {
    if (!S.gm) return null; const g = S.gm; const o = {};
    const per = (f) => { const r = {}; ['me', 'op'].forEach((w) => { r[gRole(w)] = f(w); }); return r; };
    o.first = g.first ? gRole(g.first) : null; o.step = g.step; o.newIds = g.newIds; o.allow = g.allow; o.over = g.over; o.msg = g.msg;
    o.hand = per((w) => g.hand[w]); o.gone = per((w) => g.gone[w]); o.rd = per((w) => g.rd[w]); o.vp = per((w) => g.vp[w]); o.dp = per((w) => g.draft.p[w]); o.dc = per((w) => g.draft.c[w]); o.dpl = per((w) => g.draft.pl[w]); o.dps = per((w) => g.draft.ps[w]);
    o.ep = per((w) => g.end.p[w]); o.eb = per((w) => g.end.br[w]);
    return JSON.parse(JSON.stringify(o));
  }
  function gmFromNet(o) {
    if (!o) return; if (!S.gm) gm(); const g = S.gm; const hadFirst = !!g.first; const un = (m, f) => { Object.keys(m).forEach((r) => f(gLocal(r), m[r])); };
    g.first = o.first ? gLocal(o.first) : null; g.step = o.step; g.newIds = o.newIds || []; g.allow = o.allow || 2; g.over = !!o.over; g.msg = o.msg || '';
    un(o.hand, (w, v) => { g.hand[w] = v; }); un(o.gone || {}, (w, v) => { g.gone[w] = v; }); un(o.rd, (w, v) => { g.rd[w] = v; }); un(o.vp, (w, v) => { g.vp[w] = v; }); un(o.dp, (w, v) => { g.draft.p[w] = v; }); un(o.dpl || {}, (w, v) => { g.draft.pl[w] = v; }); un(o.dps || {}, (w, v) => { g.draft.ps[w] = v; }); un(o.dc, (w, v) => { g.draft.c[w] = v; });
    un(o.ep, (w, v) => { g.end.p[w] = v; }); un(o.eb, (w, v) => { g.end.br[w] = v; });
    const tk = S.round + '|' + (S.mine ? 1 : 0); if (g.tk !== tk || (!hadFirst && g.first)) { g.tk = tk; if (g.first) gAward(); }
  }
  function netPush() {
    if (net.status !== 'on' || !net.conn) return;
    clearTimeout(net.push); net.push = setTimeout(() => netSend(false), 250);
  }
  function netSend(force) {
    if (net.status !== 'on' || !net.conn) return;
    const cur = turnStr(); if (cur !== net.lastTurn) { net.ver++; net.lastTurn = cur; }
    const a = (S.gameArmyId && S.armies.find((x) => x.id === S.gameArmyId)) || army();
    const aj = JSON.stringify(a ? { name: a.name, faction: a.faction, detachments: a.detachments, total: a.total, units: a.units, rules: S.armyRules[a.id] || [], strats: S.customStrats.filter((s) => s.armyId === a.id) } : null);
    const msg = { t: 'sync', nick: playerName(), cp: S.cp, force: !!force, turn: { v: net.ver, round: S.round, phase: S.phase, active: S.mine ? S.net.role : otherRole() }, used: Object.entries(S.used).flatMap(([k, arr]) => arr.map((x) => ({ k, name: x.name }))) };
    if (S.net.role) { const gn = gmToNet(); const gs = JSON.stringify(gn); if (gs !== net.lastG) { net.gver++; net.lastG = gs; } msg.gm = gn; msg.gv = net.gver; }
    const sig = JSON.stringify(msg);
    if (!force && sig === net.lastMsg && aj === net.lastArmy) return;
    if (force || aj !== net.lastArmy) { msg.army = aj; net.lastArmy = aj; }
    net.lastMsg = sig;
    try { net.conn.send(msg); } catch (e) { /* connexion en train de tomber */ }
  }
  function netRecv(msg) {
    if (!msg) return;
    if (msg.t === 'busy') { netStop(false); netErr('Cette partie a déjà deux joueurs.'); return; }
    if (msg.t !== 'sync') return;
    if (msg.army) { try { const ar = JSON.parse(msg.army); if (ar && Array.isArray(ar.units)) S.enemy = Object.assign({}, ar, { id: 'live', live: true }); } catch (e) { /* message illisible */ } }
    if (S.enemy && S.enemy.live) { S.enemy.cp = msg.cp; S.enemy.used = msg.used || []; S.enemy.nick = msg.nick || 'Adversaire'; }
    const t = msg.turn;
    if (t && (t.v > net.ver || (msg.force && S.net.role === 'g'))) {
      S.round = t.round; S.phase = t.phase; S.mine = t.active === S.net.role; net.ver = t.v; net.lastTurn = turnStr();
    }
    if (msg.gm && (msg.gv > net.gver || (msg.force && S.net.role === 'g'))) { gmFromNet(msg.gm); net.gver = msg.gv; net.lastG = JSON.stringify(gmToNet()); }
    syncTarget();
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { net.dirty = true; save(); return; }
    render();
  }
  function netAttach(c) {
    net.conn = c;
    c.on('open', () => { net.status = 'on'; net.msg = ''; net.tries = 0; net.lastMsg = ''; net.lastArmy = ''; netSend(true); render(); });
    c.on('data', netRecv);
    c.on('close', () => {
      if (net.conn !== c) return;
      net.conn = null;
      if (!S.net.auto) return;
      net.status = S.net.role === 'h' ? 'wait' : 'connecting'; net.msg = 'Connexion perdue, nouvelle tentative…';
      if (S.net.role === 'g') { clearTimeout(net.timer); net.timer = setTimeout(netConnectGuest, 3000); }
      render();
    });
    c.on('error', () => { /* géré par close */ });
  }
  function netConnectGuest() {
    if (!net.peer || net.conn && net.conn.open) return;
    net.status = 'connecting'; net.msg = 'Connexion à la partie ' + S.net.code + '…'; render();
    const c = net.peer.connect(NET_PREFIX + S.net.code, { reliable: true });
    netAttach(c);
    clearTimeout(net.timer);
    net.timer = setTimeout(() => {
      if (net.conn === c && !c.open) {
        net.tries++; try { c.close(); } catch (e) { /* déjà fermée */ }
        net.conn = null;
        if (net.tries < 5) netConnectGuest(); else netErr('Partie introuvable : vérifie le code, et que l\'hôte a bien créé la partie et reste connecté.');
      }
    }, 9000);
  }
  async function netStart(role, code) {
    netStop(true);
    S.net.role = role; S.net.code = code; S.net.auto = true; net.tries = 0;
    net.status = 'connecting'; net.msg = 'Connexion au service de mise en relation…'; render();
    try { await loadPeer(); } catch (e) { netErr('Impossible de charger la bibliothèque de connexion : internet est nécessaire.'); return; }
    const peer = role === 'h' ? new window.Peer(NET_PREFIX + code) : new window.Peer();
    net.peer = peer;
    peer.on('open', () => {
      if (net.peer !== peer) return;
      if (role === 'h') { net.status = 'wait'; net.msg = ''; render(); } else netConnectGuest();
    });
    peer.on('connection', (c) => {
      if (role !== 'h') return;
      if (net.conn && net.conn.open) { c.on('open', () => { try { c.send({ t: 'busy' }); } catch (e) { /* ignoré */ } setTimeout(() => c.close(), 300); }); return; }
      netAttach(c);
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignoré */ } });
    peer.on('error', (err) => {
      const t = err && err.type;
      if (t === 'unavailable-id') {
        net.tries++;
        if (net.tries < 8) { net.msg = 'Reprise de la partie…'; render(); clearTimeout(net.timer); net.timer = setTimeout(() => netStart('h', code), 3000); } else netErr('Ce code est déjà utilisé. Crée une nouvelle partie.');
      } else if (t === 'peer-unavailable') { /* le délai de netConnectGuest réessaie */ }
      else if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') netErr('Service de mise en relation injoignable (vérifie ta connexion).');
      else if (t === 'webrtc') netErr('Connexion directe impossible sur ce réseau (essaie en Wi-Fi ou avec un autre réseau).');
    });
  }
  function netStop(keepAuto) {
    clearTimeout(net.timer); clearTimeout(net.push);
    try { if (net.conn) net.conn.close(); } catch (e) { /* ignoré */ }
    try { if (net.peer) net.peer.destroy(); } catch (e) { /* ignoré */ }
    net.peer = null; net.conn = null; net.status = 'off'; net.msg = '';
    if (!keepAuto) { S.net.auto = false; if (S.enemy && S.enemy.live) S.enemy.live = false; }
  }
  function enemyUsedHtml() {
    const e = S.enemy; if (!e || !e.live || !(e.used || []).length) return '';
    const now = e.used.filter((x) => { const k = String(x.k).split('|'); return +k[0] === S.round && k[2] === S.phase; });
    return now.length ? `<div class="note">L'adversaire a joué ce round, cette phase : <b>${esc(now.map((x) => x.name).join(', '))}</b></div>` : '';
  }
  function netChip() {
    if (!S.net.code || net.status === 'off') return '';
    const s = net.status === 'on' ? `🟢 En ligne${S.enemy && S.enemy.nick ? ' avec ' + esc(S.enemy.nick) : ''}` : net.status === 'err' ? '🔴 Hors ligne' : '🟠 ' + (net.status === 'wait' ? 'En attente de l\'adversaire (code ' + esc(S.net.code) + ')' : 'Connexion…');
    return `<div class="muted" style="margin:-4px 0 8px">${s}</div>`;
  }
  function onlineCard() {
    const n = S.net, st = net.status;
    let h = `<div class="card"><h2>${S.inGame ? 'Partie en ligne' : 'Rejoindre une partie'}</h2>`;
    if (location.protocol === 'file:') h += `<div class="warn">Tu as ouvert l'appli depuis un fichier : la partie en ligne a besoin que l'appli soit hébergée en HTTPS (voir le guide HEBERGER.md).</div>`;
    if (st === 'off') {
      h += `
        ${frInvitesHtml()}
        ${S.inGame ? '<div class="row" style="margin-top:10px"><button class="btn" data-act="netHost">Créer une partie en ligne</button></div><hr>' : ''}<label>Rejoindre une partie avec un code</label><div class="row"><input type="text" id="joinCode" maxlength="8" placeholder="Code (5 caractères)" style="flex:1;text-transform:uppercase" value=""><button class="btn" data-act="netJoin">Rejoindre</button></div>
        ${n.code ? `<hr><div class="row sp"><span class="muted">Dernière partie : code <b>${esc(n.code)}</b> (${n.role === 'h' ? 'créée par toi' : 'rejointe'})</span><button class="btn small ghost" data-act="netResume">Reprendre</button></div>` : ''}`;
    } else {
      h += `<div style="text-align:center;margin:8px 0"><div class="muted">Code de la partie</div><div style="font-size:2rem;font-weight:800;letter-spacing:.25em;color:var(--accent)">${esc(n.code)}</div></div>`;
      h += st === 'on' ? `<div class="note">🟢 Connecté${S.enemy && S.enemy.nick ? ' à <b>' + esc(S.enemy.nick) + '</b>' : ''}. Tes données et les siennes se synchronisent automatiquement.</div>`
        : st === 'wait' ? `<div class="note">🟠 En attente de l'adversaire : donne-lui ce code, il doit l'entrer dans « Rejoindre avec un code ».</div>`
        : st === 'err' ? '' : `<div class="note">🟠 Connexion en cours…</div>`;
      if (net.msg) h += `<div class="${st === 'err' ? 'warn' : 'note'}">${esc(net.msg)}</div>`;
      if (n.role === 'h' && st !== 'on') h += frInviteButtons();
      h += `<div class="row" style="margin-top:8px"><button class="btn small danger" data-act="netLeave">Quitter la partie en ligne</button>${st === 'err' ? '<button class="btn small ghost" data-act="netResume">Réessayer</button>' : ''}</div>`;
    }
    return h + '</div>';
  }

  /* ----- Parties (sauvegardes) ----- */
  const GKEY = 'noobammer.games.v1';
  const readGames = () => { try { return JSON.parse(localStorage.getItem(GKEY) || '[]'); } catch (e) { return []; } };
  const writeGames = (l) => { try { localStorage.setItem(GKEY, JSON.stringify(l)); return true; } catch (e) { alert('Sauvegarde impossible (stockage plein ou bloqué). Utilise « Exporter » pour garder un fichier.'); return false; } };
  const snapshot = () => { const c = JSON.parse(JSON.stringify(S)); c.ui = {}; c.tab = 'game'; if (S.gameArmyId) c.armyId = S.gameArmyId; { const ga = S.armies.find((x) => x.gameOf && x.gameOf === (S.gameId || 'quick')); if (ga) c.armyId = ga.id; } delete c.gameArmyId; delete c.park; delete c.libId; { const ids = new Set(c.armies.filter((x) => x.gameOf).map((x) => x.id)); c.armies = c.armies.filter((x) => ids.has(x.id)); Object.keys(c.armyRules).forEach((k) => { if (!ids.has(k)) delete c.armyRules[k]; }); c.customStrats = c.customStrats.filter((s) => s.armyId && ids.has(s.armyId)); } delete c.inGame; delete c.gameId; delete c.gameName; delete c.net; if (c.enemy && c.enemy.live) { c.enemy.live = false; } return c; };
  let gameTimer = null;
  function scheduleGameSave() {
    if (!S.gameId || !S.autoGame || !S.inGame) return;
    clearTimeout(gameTimer);
    gameTimer = setTimeout(() => {
      try { const l = readGames(); const g = l.find((x) => x.id === S.gameId); if (!g) return; g.at = Date.now(); g.state = snapshot(); localStorage.setItem(GKEY, JSON.stringify(l)); } catch (e) { /* ignoré */ }
    }, 1500);
  }
  function freshGame() {
    S.battle = pendingBattle; pendingBattle = null;
    S.round = 1; S.cp = 0; S.gm = null; S.gh = []; S.mine = true; S.phase = 'command'; S.used = {}; S.once = []; S.bs = {}; S.gameId = null; S.gameName = '';
    [army(), S.enemy && !S.enemy.live ? S.enemy : null].forEach((ar) => ar && ar.units.forEach((u) => { delete u.cur; delete u.hp; }));
    S.play.nModelsUnit = null; S.play.fx = {}; syncTarget();
  }
  const libArmies = () => S.armies.filter((x) => !x.gameOf);
  function flushGameSave() {
    if (!S.gameId || !S.autoGame || !S.inGame) return; clearTimeout(gameTimer);
    try { const l = readGames(); const g = l.find((x) => x.id === S.gameId); if (!g) return; g.at = Date.now(); g.state = snapshot(); localStorage.setItem(GKEY, JSON.stringify(l)); } catch (e) { /* ignoré */ }
  }
  function restoreLib() { const l = libArmies(); S.armyId = (l.find((x) => x.id === S.libId) || l[0] || {}).id || null; }
  /* Chaque partie a sa propre copie de l'armée (effectifs, PV) : la bibliothèque reste intacte. */
  function makeGameArmy(src, gid) {
    const c = JSON.parse(JSON.stringify(src)); c.id = uid(); c.gameOf = gid; c.fromId = src.id;
    c.units.forEach((u) => { delete u.cur; delete u.hp; });
    S.armyRules[c.id] = JSON.parse(JSON.stringify(S.armyRules[src.id] || []));
    S.customStrats.filter((s) => s.armyId === src.id).forEach((s) => S.customStrats.push(Object.assign({}, JSON.parse(JSON.stringify(s)), { id: 'c_' + uid(), armyId: c.id })));
    return c;
  }
  function dropGameArmies() {
    const ids = new Set(S.armies.filter((x) => x.gameOf).map((x) => x.id));
    S.armies = libArmies(); ids.forEach((i) => delete S.armyRules[i]); S.customStrats = S.customStrats.filter((s) => !ids.has(s.armyId));
  }
  function attachGameArmy(gid) {
    const lib = army(); if (!lib || lib.gameOf) return;
    S.libId = lib.id; dropGameArmies();
    const c = makeGameArmy(lib, gid); S.armies.push(c); S.armyId = c.id; S.play.unitId = null; S.play.nModelsUnit = null; S.play.weaponIdx = 0;
  }
  function ensureGame(name, named) {
    if (S.inGame) return;
    if (!S.gameId) { flushGameSave(); freshGame(); const g = { id: uid(), name, at: Date.now(), created: Date.now(), named: !!named }; S.gameId = g.id; S.gameName = name; attachGameArmy(g.id); g.state = snapshot(); const l = readGames(); l.unshift(g); writeGames(l); }
    S.park = null; S.inGame = true; S.tab = 'game';
  }
  const defaultGameName = () => { const d = new Date(); return `${(army() || {}).name || 'Partie'}${S.enemy ? ' vs ' + S.enemy.name : ''} — ${d.getDate()}/${d.getMonth() + 1}`; };
  function download(name, text) {
    const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); el.download = name;
    document.body.appendChild(el); el.click(); setTimeout(() => { URL.revokeObjectURL(el.href); el.remove(); }, 800);
  }
  const fmtDate = (t) => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  /* titre (joueurs, sinon listes), date et score d'une bataille sauvegardée */
  function gameInfo(g) {
    const st = g.state || {}, gmx = st.gm;
    const mine = (st.armies || []).find((x) => x.id === st.armyId), en = st.enemy;
    const me = (st.playerName || '').trim(), op = (en && en.live && en.nick) || '';
    const title = g.named ? g.name : (me && op ? me + ' vs ' + op : (mine ? mine.name : 'Ma liste') + ' vs ' + (en ? en.name : 'Adversaire'));
    let score = '';
    if (gmx && gmx.vp) { try { const a = gmTot(gmx, 'me'), b = gmTot(gmx, 'op'); score = a || b ? score20(a - b) + ' – ' + score20(b - a) + ' /20' : ''; } catch (e) { /* ignoré */ } }
    return { title, score, date: new Date(g.created || g.at).toLocaleDateString('fr-FR'), lists: (mine ? mine.name : '—') + (en ? ' vs ' + en.name : '') };
  }
  const gamesSorted = () => readGames().slice().sort((x, y) => (y.created || y.at) - (x.created || x.at));
  function gamesCard() {
    const l = gamesSorted();
    return `<div class="card"><h2>${L('Mes batailles', 'My battles')}</h2>
      ${S.ui.gameMsg ? `<div class="note">${esc(S.ui.gameMsg)}</div>` : ''}
      ${l.map((g) => { const i = gameInfo(g); return `<div class="unit-item col"><div><b>${esc(i.title)}</b>${g.id === S.gameId ? ' <span class="tag">' + L('en cours', 'ongoing') + '</span>' : ''}<div class="muted">${i.date}${i.score ? ' · score ' + i.score : ' · ' + L('pas de score', 'no score')}</div><div class="muted">${esc(i.lists)}</div></div>
        <div class="row"><button class="btn small" data-act="gameLoad" data-val="${g.id}">${L('Ouvrir', 'Open')}</button><button class="btn small ghost" data-act="gameRename" data-val="${g.id}">${L('Renommer', 'Rename')}</button><button class="btn small danger" data-act="gameDel" data-val="${g.id}">${L('Suppr.', 'Delete')}</button></div></div>`; }).join('') || '<p class="muted" style="margin-top:8px">Aucune bataille. Crée ta première bataille ci-dessus.</p>'}</div>`;
  }

  /* ----- Armée ----- */
  const phaseCodes = { all: 'all', toujours: 'all', cmd: 'command', commandement: 'command', command: 'command', mvt: 'move', mouvement: 'move', move: 'move', tir: 'shoot', shoot: 'shoot', charge: 'charge', combat: 'fight', fight: 'fight', cac: 'fight', def: 'def', defense: 'def', défense: 'def' };
  function parseWeapons(text) {
    const out = [], errors = [];
    text.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
      const t = l.split(/\s*[|;\t]\s*/);
      if (t.length < 7) { errors.push(`Ligne ${i + 1} : 7 champs minimum (nom | portée | A | CT | F | PA | D | capacités)`); return; }
      const melee = /m[eê]l|corps|melee|cac/i.test(t[1]) || t[1] === '';
      out.push({ name: t[0], range: t[1], A: t[2], skill: t[3], S: t[4], AP: t[5], D: t[6], abilities: t[7] || '', type: melee ? 'melee' : 'ranged' });
    });
    return { out, errors };
  }
  const weaponsToText = (ws) => (ws || []).map((w) => [w.name, w.range, w.A, w.skill, w.S, w.AP, w.D, w.abilities].join(' | ')).join('\n');
  function parseAbilities(text) {
    return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const t = l.split(/\s*\|\s*/);
      const phases = (t[1] || 'all').split(/[ ,]+/).map((x) => phaseCodes[x.toLowerCase()]).filter(Boolean);
      return { name: t[0], phases: phases.length ? phases : ['all'], text: t.slice(2).join(' | ') };
    });
  }
  const abilitiesToText = (as) => (as || []).map((a) => `${a.name} | ${(a.phases || ['all']).join(',')} | ${a.text || ''}`).join('\n');

  /* Rappel des détachements d'une liste : mission (Force Disposition) et stratagèmes de chacun */
  /* Mission associée à un détachement (disposition de force + missions primaires possibles) */
  function detMissionHtml(name) {
    const nm = bwDet(Wahap.T ? Wahap.T(name) : name); const fd = BD.NAMEFD[Wahap.norm(nm)] || '';
    if (!fd) return '';
    const pms = [...new Set(BD.MATRIX[fd])].map((id) => { const p = BD.PM[id] || {}; return L(p.n, p.e || p.n); }).filter(Boolean).sort();
    return `<div class="bwr" style="margin-top:6px"><b>${L('Mission associée', 'Mission')} : ${esc(L(BD.FD[fd].n, BD.FD[fd].e))}</b>${Wahap.lang === 'en' ? '' : `<div class="muted">${esc(BD.FD[fd].d)}</div>`}${pms.length ? `<div class="muted" style="margin-top:4px"><b>${L('Missions primaires possibles', 'Possible primary missions')} :</b> ${esc(pms.join(' · '))}</div>` : ''}</div>`;
  }
  function detRecap(a) {
    const strats = S.customStrats.filter((s) => s.armyId === a.id); const used = new Set();
    const sline = (s) => `<details class="note"><summary><b>${esc(s.name)}</b> · ${s.cp} PC · ${esc((s.phases || []).map((x) => phaseLabel(x)).join(' / '))}</summary>${s.when ? `<div class="muted"><b>${L('Quand', 'When')} :</b> ${esc(s.when)}</div>` : ''}${s.target ? `<div class="muted"><b>${L('Cible', 'Target')} :</b> ${esc(s.target)}</div>` : ''}<div>${esc(s.effect || s.text || '—')}</div></details>`;
    const out = (a.detachments || []).map((d) => {
      const nm = bwDet(d); const k = Wahap.norm(nm); const dd = detEnOf(a, nm);
      /* mission : on essaie le nom enregistré, puis les noms actuels, anciens et anglais du détachement */
      const fd = [nm].concat(dd ? detAll(dd).concat(dd.e ? [dd.e] : []) : []).map((n) => BD.NAMEFD[Wahap.norm(Wahap.T(n))]).find(Boolean) || '';
      const full = Wahap.norm(String(d).replace(/\s*\(\d+\s*pts?\)\s*$/i, '')); const mine = strats.filter((s) => s.detachment && [k, full].includes(Wahap.norm(Wahap.T(s.detachment)))); mine.forEach((s) => used.add(s.id));
      const pms = fd ? [...new Set(BD.MATRIX[fd])].map((id) => { const p = BD.PM[id] || {}; return L(p.n, p.e || p.n); }).filter(Boolean).sort() : [];
      const fdHtml = fd ? `<div class="bwr"><b>Mission : ${esc(L(BD.FD[fd].n, BD.FD[fd].e))}</b>${Wahap.lang === 'en' ? '' : `<div class="muted">${esc(BD.FD[fd].d)}</div>`}${pms.length ? `<div class="muted" style="margin-top:4px"><b>${L('Missions primaires possibles', 'Possible primary missions')} :</b> ${esc(pms.join(' · '))}</div>` : ''}</div>` : `<div class="muted">${L('Mission : non reconnue pour ce détachement.', 'Mission: not recognised for this detachment.')}</div>`;
      return `<details class="note"><summary><b>${esc(dd ? L(T0(dd.name), dd.e || T0(dd.name)) : nm)}</b>${fd ? ' (' + esc(L(BD.FD[fd].n, BD.FD[fd].e)) + ')' : ''}${mine.length ? ' · ' + mine.length + ' strat.' : ''}</summary>${fdHtml}${mine.length ? '<h3>' + L('Stratagèmes', 'Stratagems') + '</h3>' + mine.map(sline).join('') : '<p class="muted">' + L('Aucun stratagème enregistré pour ce détachement.', 'No stratagem saved for this detachment.') + '</p>'}</details>`;
    }).join('');
    const rest = strats.filter((s) => !used.has(s.id));
    return out + (rest.length ? `<details class="note"><summary><b>Autres stratagèmes</b> · ${rest.length}</summary>${rest.map(sline).join('')}</details>` : '');
  }
  /* Ligne d'unité de l'éditeur de liste : nom, points, profil, attachement et boutons (sans compteurs de partie) */
  function editRow(a, u) {
    const role = roleOf(u);
    const info = [u.pts ? esc(u.pts) + ' pts' + (u.ptsNote ? ' (' + esc(u.ptsNote) + ')' : '') : '', u.models ? esc(u.models) + ' fig.' : '', role ? (role === 'support' ? 'Appui' : 'Meneur') : '', u.hasProfile || (u.weapons || []).length ? '✅ ' + (u.weapons || []).length + ' arme(s)' : '⚠️ sans profil'].filter(Boolean).join(' · ');
    return `<div class="unit-item col"><div class="row sp"><div><b>${u.warlord ? '👑 ' : ''}${esc(u.name)}</b>${u.enhancement ? ' <span class="tag">✦ ' + esc(u.enhancement) + '</span>' : ''}<div class="muted">${info}</div></div><button class="btn small ghost" data-act="editUnit" data-val="${u.id}">Éditer</button></div>${attachHtml('mine', a, u, role)}</div>`;
  }
  function armyBody(a) {
    let h = '';
    if (S.editUnit) return unitEditor(a);
    if (a.detachments && a.detachments.length) h += `<div class="card"><h2>Détachements</h2>${detRecap(a)}${a.total ? `<p class="muted">Total : ${a.total.points} pts${a.total.models ? ' · ' + a.total.models + ' ' + L('figurines', 'models') : ''}${a.total.units ? ' · ' + a.total.units + ' ' + L('unités', 'units') : ''}</p>` : ''}</div>`;
    h += `<div class="card"><div class="row sp"><h2 style="margin:0">Unités (${a.units.length})</h2><button class="btn small" data-act="addUnit">+ Unité</button></div>
      ${a.units.map((u) => editRow(a, u)).join('') || '<p class="muted">Aucune unité pour l\'instant.</p>'}</div>`;
    const rules = S.armyRules[a.id] || [];
    h += `<div class="card"><h2>Règles d'armée / détachement</h2><p class="muted">Une règle par ligne : <code>Nom | phases | texte</code> (phases : cmd, mvt, tir, charge, combat, def, all).</p>
      <textarea data-act-change="saveRules" data-bind-rules="1" placeholder="Oath of Moment | tir,combat | Relance les touches contre l'unité choisie">${esc(abilitiesToText(rules))}</textarea></div>`;
    return h;
  }
  /* Détail d'une armée de la bibliothèque : détachements, règles, unités repliées */
  /* ligne d'unité dans la liste : un tap ouvre la fiche en pleine page */
  function unitDetail(u, act) {
    return `<div class="unit-item col urow" data-act="${act || 'unitOpen'}" data-val="${u.id}" style="cursor:pointer"><div class="row sp" style="flex-wrap:nowrap"><span><b>${u.warlord ? '👑 ' : ''}${esc(u.name)}</b>${u.enhancement ? ' <span class="tag">✦ ' + esc(u.enhancement) + '</span>' : ''}</span><span class="muted" style="white-space:nowrap">${u.models ? esc(u.models) + ' fig. · ' : ''}${u.pts ? esc(u.pts) + ' pts' : ''} ›</span></div></div>`;
  }
  /* cases de caractéristiques (M, E, Sv, PV, CD, CO) : une rangée par profil */
  /* image de l'unité (Lexicanum, lien direct) : miniature, repli sur l'original, masquée si introuvable */
  /* image personnalisée d'une fiche : simple lien web, stocké dans la base du compte (table unit_images) et gardé en cache local */
  const UIMG_KEY = 'noobammer.uimg.v1';
  let UIMG = {}; try { UIMG = JSON.parse(localStorage.getItem(UIMG_KEY) || '{}') || {}; } catch (e) { UIMG = {}; }
  const uimgStore = () => { try { localStorage.setItem(UIMG_KEY, JSON.stringify(UIMG)); } catch (e) { /* ignoré */ } };
  const okUrl = (x) => /^https?:\/\/[^\s"'<>]+$/i.test(String(x || '').trim());
  const uKey = (wid, name) => (wid ? String(wid) : 'n:' + String(name || '').toLowerCase().slice(0, 100));
  const imgEditBtn = (wid, name) => ` <button class="imgedit" data-act="uimgEdit" data-key="${esc(uKey(wid, name))}" data-name="${esc(name || '')}" title="Image personnalisée">🖼</button>`;
  /* export PDF : fenêtre unique (type « Une page » ou « Livret ») avec aperçu avant téléchargement */
  let PDFX = null;
  function pdfxDraw(msg) {
    const box = document.getElementById('pdfxBox'); if (!box || !PDFX) return;
    const k = PDFX.kind, po = PDFX_OPT, ob = (key, v, lab) => `<button class="${String(po[key]) === String(v) ? 'on' : ''}" data-act="pdfxOpt" data-val="${key}:${v}">${lab}</button>`, seg = (v, lab) => `<button class="${k === v ? 'on' : ''}" data-act="pdfxKind" data-val="${v}">${lab}</button>`;
    box.innerHTML = `<div class="row sp" style="margin-bottom:8px"><h3 style="margin:0">Exporter en PDF</h3><button class="btn small ghost" data-uclose="1">✕</button></div>
      <div class="seg" style="margin-bottom:6px">${seg('page', '📄 Une page')}${seg('booklet', '📘 Livret')}</div>
      <p class="muted" style="margin:4px 0 8px">${k === 'page' ? 'Toute la liste sur une page A4 paysage, façon tableur.' : 'A4 paysage à plier en deux pour un livret A5 : fiches d\'unités avec image, puis règles, stratagèmes par phase et aptitudes. Aucune fiche ne chevauche le pli.'}</p>
      ${k === 'booklet' ? `<div class="row" style="gap:10px;align-items:center;margin-bottom:6px"><span class="muted">Colonnes</span><span class="seg">${ob('cols', 2, '2')}${ob('cols', 3, '3')}</span><span class="muted">Images</span><span class="seg">${ob('imgs', 1, 'Oui')}${ob('imgs', 0, 'Non')}</span></div><div class="row" style="gap:10px;align-items:center;margin-bottom:6px"><span class="muted">Thème</span><span class="seg">${ob('theme', 'bleu', 'Bleu')}${ob('theme', 'vert', 'Vert')}${ob('theme', 'orange', 'Orange')}${ob('theme', 'violet', 'Violet')}${ob('theme', 'gris', 'Gris')}</span></div>` : ''}
      ${isPC() ? `<div id="pdfxPrev" style="background:#555;border-radius:8px;padding:6px;min-height:80px;max-height:56vh;overflow:auto;text-align:center">${msg ? `<div class="muted" style="color:#ddd;padding:24px 0">${esc(msg)}</div>` : ''}</div>` : (msg ? `<div class="muted" style="padding:8px 0">${esc(msg)}</div>` : '')}
      <div class="row" style="gap:8px;margin-top:10px"><button class="btn" data-act="pdfxDl" ${PDFX.bytes ? '' : 'disabled'}>⬇ Télécharger le PDF</button><button class="btn small ghost" data-uclose="1">Fermer</button></div>`;
  }
  const PDFX_OPT = (() => { const d = { cols: 2, theme: 'bleu', imgs: 1 }; try { const o = Object.assign(d, JSON.parse(localStorage.getItem('noobammer.pdfopt') || '{}')); if (o.theme === 'rouge') o.theme = 'orange'; return o; } catch (e) { return d; } })();
  async function pdfxBuild() {
    const st = PDFX; if (!st) return; const my = ++st.seq; const a = S.armies.find((x) => x.id === st.aid); if (!a) return;
    pdfxDraw('Préparation…');
    try {
      await lazy('ArmyPdf'); try { await lazy('ABILSUM'); } catch (e) { /* repli : condenseur */ }
      const rules = armyRulesAll(a), strats = S.customStrats.filter((x) => x.armyId === a.id);
      let bytes;
      if (st.kind === 'booklet') {
        if (!st.imgs && PDFX_OPT.imgs) { st.imgs = {}; await Promise.all((a.units || []).map(async (u) => { try { const im = await pdfImage(u); if (im) st.imgs[u.id] = im; } catch (e) { /* case grise */ } })); }
        let ixo = null; try { await Wahap.ready(); ixo = await Wahap.showIndex(); } catch (e) { /* noms enregistrés */ } const ix = ixo ? ixo.units : []; const aa = Object.assign({}, a, { units: (a.units || []).map((u) => { const e = u.wahapId && ix.find((x) => x.id === u.wahapId); return e && e.n ? Object.assign({}, u, { name: e.n }) : u; }) });
        bytes = ArmyPdf.buildBooklet(aa, rules, strats, { imgs: PDFX_OPT.imgs ? (st.imgs || {}) : {}, noImgs: !PDFX_OPT.imgs, cols3: +PDFX_OPT.cols === 3, theme: PDFX_OPT.theme, phases: PHASES, core: CORE_STRATS });
      } else bytes = ArmyPdf.build(a, rules, strats);
      if (PDFX !== st || st.seq !== my) return;
      st.bytes = bytes; if (!isPC()) { pdfxDraw(); return; } /* pas d'aperçu sur mobile */
      pdfxDraw('Génération de l\'aperçu…');
      const pdfjs = await loadPdfJs(); const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
      if (PDFX !== st || st.seq !== my) return;
      pdfxDraw(); const prev = document.getElementById('pdfxPrev'); if (!prev) return;
      const wpx = Math.min(prev.clientWidth - 12, 680) || 320;
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i); const vp0 = pg.getViewport({ scale: 1 }); const sc = (wpx / vp0.width) * (window.devicePixelRatio || 1); const vp = pg.getViewport({ scale: sc });
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.cssText = `width:${wpx}px;display:block;margin:0 auto 8px;background:#fff`;
        await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        if (PDFX !== st || st.seq !== my) return; prev.appendChild(c);
      }
    } catch (e) { if (PDFX === st && st.seq === my) pdfxDraw('Export impossible : ' + e.message); }
  }
  /* image d'une unité pour le PDF « Livret » : JPEG réduit (lien personnalisé, sinon image Lexicanum via proxy) ; null si inaccessible */
  async function pdfImage(u) {
    const cu = UIMG[uKey(u.wahapId, u.name)]; const custom = cu && cu.u && okUrl(cu.u) ? cu.u : '';
    const wsrv = (src) => 'https://wsrv.nl/?url=' + encodeURIComponent(src) + '&w=360&h=500&fit=inside&q=80&output=jpg';
    const urls = [];
    /* lien personnalisé : par le proxy d'images (en-têtes CORS), sinon en direct ; puis image de la fiche officielle */
    if (custom) urls.push(wsrv(custom), custom);
    const p = u.wahapId && window.UNIT_IMG && window.UNIT_IMG[u.wahapId]; if (p) urls.push(wsrv((window.UNIT_IMG_BASE || '') + p));
    for (const url of urls) {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
      try {
        const r = await fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) continue;
        const bmp = await createImageBitmap(await r.blob()); const k = Math.min(1, 420 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
        const buf = new Uint8Array(await (await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82))).arrayBuffer());
        let bin = ''; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
        return { w: c.width, h: c.height, bin };
      } catch (e) { /* source suivante */ } finally { clearTimeout(to); }
    }
    return null;
  }
  let uimgCur = null, uimgBusy = false;
  function uimgSet(url) {
    if (uimgCur) { UIMG[uimgCur.key] = { u: url, t: Date.now(), p: 1 }; uimgStore(); uimgSync(); }
    const m = document.getElementById('uimgm'); if (m) m.remove();
  }
  async function uimgSync() {
    const cfg = syCfg(); if (!cfg || !cfg.s || !cloud() || uimgBusy) return;
    uimgBusy = true;
    try {
      const tok = await syToken(cfg);
      const rows = (await syReq('/rest/v1/unit_images?select=key,url,updated_at', {}, tok)) || []; const R = {};
      rows.forEach((r) => { R[r.key] = { u: r.url, t: Date.parse(r.updated_at) || 0 }; });
      for (const k of Object.keys(UIMG)) {
        const l = UIMG[k]; if (!l.p) continue;
        if (l.u) { await syReq('/rest/v1/unit_images?on_conflict=user_id,key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key: k, url: l.u }) }, tok); R[k] = { u: l.u, t: Date.now() }; }
        else { await syReq('/rest/v1/unit_images?key=eq.' + encodeURIComponent(k), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }, tok); delete R[k]; delete UIMG[k]; }
      }
      let chg = false;
      Object.keys(R).forEach((k) => { if (!UIMG[k] || UIMG[k].u !== R[k].u) { UIMG[k] = { u: R[k].u, t: R[k].t }; chg = true; } else if (UIMG[k].p) delete UIMG[k].p; });
      Object.keys(UIMG).forEach((k) => { if (!R[k] && !UIMG[k].p) { delete UIMG[k]; chg = true; } });
      uimgStore(); if (chg && !document.getElementById('uimgm')) render();
    } catch (e) { /* hors ligne : les changements restent en attente et partiront à la prochaine synchro */ }
    uimgBusy = false;
  }
  const customImg = (url, name) => { const q = esc(url); return `<img class="uimg" data-act="imgZoom" data-val="1" title="Agrandir" src="${q}" alt="${esc(name || '')}" referrerpolicy="no-referrer" data-big="${q}">`; };
  const unitImg = (wid, name) => {
    const cu = UIMG[uKey(wid, name)]; if (cu && cu.u && okUrl(cu.u)) return customImg(cu.u, name);
    const p = wid && window.UNIT_IMG && window.UNIT_IMG[wid]; if (!p) return '';
    const base = window.UNIT_IMG_BASE || ''; const file = p.slice(p.lastIndexOf('/') + 1);
    const full = base + p, px = (w) => base + 'thumb/' + p + '/' + w + 'px-' + file;
    /* proxy d'images (réduit et compresse, évite le blocage « hotlink » de certains navigateurs), puis repli sur Lexicanum en direct */
    const wsrv = (w, q) => 'https://wsrv.nl/?url=' + encodeURIComponent(full) + '&w=' + w + '&h=' + Math.round(w * 1.4) + '&fit=inside&q=' + q + '&output=webp';
    const chain = (list) => list.map(encodeURI).join('|');
    return `<img class="uimg" data-act="imgZoom" data-val="1" title="Agrandir" src="${wsrv(200, 70)}" alt="${esc(name || '')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-n="${esc(chain([px(200), full]))}" data-big="${esc([wsrv(900, 80), px(800), full].join('|'))}" onerror="var a=(this.dataset.n||'').split('|');var n=a.shift();if(n){this.dataset.n=a.join('|');this.src=n}else{this.style.display='none'}">`;
  };
  const camBtn = (img) => { const m = img && img.match(/data-big="([^"]*)"/); return m ? ` <button class="camb" data-act="imgZoom" data-big="${m[1]}" title="Voir l'image">📷</button>` : ''; };
  const unitHead = (img, main) => (img ? `<div class="uhd">${img}<div class="umain">${main}</div></div>` : main);
  /* Creator PC : la fiche affichée est éditable (caractéristiques / armes de l'unité ouverte) */
  let OVE = null, OVST = false;
  const ovIn = (kind, key, base, st, box) => { const cur = OVE && OVE.ov && OVE.ov[kind] ? OVE.ov[kind][key] : undefined; const ch = cur != null; if (box) return `<input type="text" data-ov="${kind}|${key}" value="${esc(ch ? cur : (base == null ? '' : base))}" style="${st || ''};box-sizing:border-box;background:#f2efe6;border:0;border-radius:0;text-align:center;font:inherit;font-size:1.15rem;font-weight:700;padding:6px 0;color:${ch ? '#d0261c' : '#111'}">`; return `<input type="text" data-ov="${kind}|${key}" value="${esc(ch ? cur : (base == null ? '' : base))}" style="${st || ''};background:transparent;border:0;border-bottom:1px dashed var(--line);text-align:center;font:inherit;font-weight:700;padding:1px 0;${ch ? 'color:#e5483b' : 'color:inherit'}">`; };
  const statBoxes = (p, fnp, compact, pi) => {
    if (OVE) { const f = (k, lb, v) => `<div class="stc"><span>${lb}</span>${ovIn('s', (pi || 0) + '.' + k, v, 'width:100%;min-width:0', true)}</div>`; return `<div class="stb${compact ? ' c3' : ''}">${f('M', 'M', p.M)}${f('T', 'E', p.T)}${f('sv', 'Sv', p.sv)}${f('W', 'PV', p.W)}${f('Ld', 'CD', p.Ld)}${f('OC', 'CO', p.OC)}</div><div class="muted" style="margin-top:2px">Invulnérable ${ovIn('s', (pi || 0) + '.inv', p.inv, 'width:44px')}</div>`; }
    const q = (v) => (v !== '' && v != null && /^\d+$/.test(String(v)) ? v + '"' : v);
    const md = (f) => !!(MODV && MODV.s && MODV.s[(pi || 0) + '.' + f]); const RD = ' style="color:#e5483b"';
    const c = [['M', q(p.M), md('M')], [L('E', 'T'), p.T, md('T')], ['Sv', p.sv, md('sv') || md('inv')], [L('PV', 'W'), p.W, md('W')], [L('CD', 'Ld'), p.Ld, md('Ld')], [L('CO', 'OC'), p.OC, md('OC')]];
    if (fnp) c.push(['FNP', fnp + '+']);
    return `<div class="stb${compact ? ' c3' : ''}">${c.filter((x) => x[1] !== '' && x[1] != null).map(([k, v, m]) => `<div class="stc"><span>${k}</span><b${m ? RD : ''}>${esc(v)}</b></div>`).join('')}</div>${p.inv ? `<div class="muted"${md('inv') ? ' style="margin-top:2px;color:#e5483b"' : ' style="margin-top:2px"'}>${L('Invulnérable', 'Invulnerable save')} ${esc(p.inv)}++</div>` : ''}`;
  };
  /* armes : ligne normalisée, séparation tir / mêlée, carte « Armes » — un seul chemin pour fiches, listes, Creator et Calculs */
  const wRow = (w, name) => ({ name: name == null ? w.name : name, range: String(w.range || '').replace(/"/g, ''), A: w.A, skill: w.skill, S: w.S, AP: w.AP, D: w.D, abilities: w.ab || w.abilities || '', type: w.type, _i: w._i });
  const wSplit = (ws) => { const rg = ws.filter((w) => w.type !== 'melee' && w.range !== 'Mêlée'); return [rg, ws.filter((w) => !rg.includes(w))]; };
  const wCard = (ws, loc) => {
    if (!ws.length) return '';
    const [rg, ml] = wSplit(ws), lb = (fr, en) => L(fr, en);
    return `<div class="card"><h2>${lb('Armes', 'Weapons')} (${ws.length})</h2>${rg.length ? `<div style="font-weight:600;margin:4px 0">${lb('Tir', 'Ranged')}</div>` + wTable(rg, false) : ''}${ml.length ? `<div style="font-weight:600;margin:8px 0 4px">${lb('Mêlée', 'Melee')}</div>` + wTable(ml, true) : ''}</div>`;
  };
  const wc = (w, fl, v) => (OVE && !OVST && w._i != null ? ovIn('w', w._i + '.' + fl, v, 'width:44px') : (MODV && w._j != null && MODV.w && MODV.w[w._j + '.' + fl] ? `<span style="color:#e5483b;font-weight:700">${esc(v)}</span>` : esc(v)));
  const wTable = (ws, melee, qf) => `<table class="wtb"><thead><tr><th>${L('Arme', 'Weapon')}</th>${melee ? '' : '<th>' + L('Portée', 'Range') + '</th>'}<th>A</th><th>${melee ? L('CC', 'WS') : L('CT', 'BS')}</th><th>${L('F', 'S')}</th><th>${L('PA', 'AP')}</th><th>D</th></tr></thead><tbody>${ws.map((w) => `<tr${qf && qf(w) ? ' class="wq' + (w._q > 0 ? ' on' : '') + '"' : ''}><td class="wn">${esc(w.name)}${OVE && !OVST && w._i != null ? `<div class="muted">${ovIn('w', w._i + '.abilities', w.abilities, 'width:100%;font-weight:400;text-align:left')}</div>` : (w.abilities ? `<div class="muted"${MODV && w._j != null && MODV.w && MODV.w[w._j + '.abilities'] ? ' style="color:#e5483b"' : ''}>${esc(w.abilities)}</div>` : '')}${qf ? qf(w) : ''}</td>${melee ? '' : `<td>${wc(w, 'range', w.range || '')}</td>`}<td>${wc(w, 'A', w.A)}</td><td>${wc(w, 'skill', w.skill)}</td><td>${wc(w, 'S', w.S)}</td><td>${wc(w, 'AP', w.AP)}</td><td>${wc(w, 'D', w.D)}</td></tr>`).join('')}</tbody></table>`;
  /* fiche d'unité en pleine page */
  /* valeurs personnalisées dans le Creator (u.mod) : en rouge dans la fiche d'une liste */
  let MODV = null;
  function unitPage(a, u, act, extra, noBack) { MODV = u.mod || null; try { return unitPage0(a, u, act, extra, noBack); } finally { MODV = null; } }
  function unitPage0(a, u, act, extra, noBack) {
    act = act || 'unitOpen';
    const ws = u.weapons || [], ab = (u.abilities || []).filter((x) => x && x.name);
    const profs = (u.profiles && u.profiles.length > 1) ? u.profiles : [{ name: '', M: u.M, T: u.T, sv: u.sv, inv: u.inv, W: u.W, Ld: u.Ld, OC: u.OC }];
    const hasStat = profs.some((p) => p.T || p.sv || p.W);
    let h = noBack ? '' : `<button class="btn small ghost" style="margin:0 0 8px" data-act="${act}" data-val="">← ${esc(a.name)}</button>`;
    h += `<div class="card"><div class="row sp" style="flex-wrap:nowrap"><h2 style="margin:0">${u.warlord ? '👑 ' : ''}${esc(u.name)}${camBtn(unitImg(u.wahapId, u.name))}${imgEditBtn(u.wahapId, u.name)}</h2><span class="muted" style="white-space:nowrap">${u.models ? esc(u.models) + ' fig. · ' : ''}${u.pts ? esc(u.pts) + ' pts' : ''}</span></div>`;
    if (u.enhancement) h += `<div style="margin-top:4px"><span class="tag">✦ ${esc(u.enhancement)}</span></div>`;
    const img = unitImg(u.wahapId, u.name);
    let main = '';
    if (hasStat) main += profs.map((p, i) => `<div style="margin-top:${i || !img ? 10 : 0}px">${profs.length > 1 && p.name ? `<div style="font-weight:600;margin-bottom:4px">${esc(p.name)}</div>` : ''}${statBoxes(p, u.fnp, !!img, (u.profiles || []).indexOf(p) < 0 ? 0 : (u.profiles || []).indexOf(p))}</div>`).join('');
    if ((u.keywords || []).length) main += `<div class="kws" style="margin-top:10px">${u.keywords.concat(u.factionKw || []).map((k) => `<span class="kw">${esc(k)}</span>`).join('')}</div>`;
    h += unitHead(img, main);
    h += (extra || '') + '</div>';
    h += wCard(ws.map((w, j) => Object.assign({}, w, { _j: j })), false);
    if (u.equipment || (u.options || []).length || u.ptsNote) h += `<div class="card"><h2>${L('Équipement et options', 'Wargear and options')}</h2>${u.equipment ? `<div class="muted">${esc(u.equipment)}</div>` : ''}${(u.options || []).length ? `<div class="muted">Options choisies : ${u.options.map(esc).join(' · ')}</div>` : ''}${u.ptsNote ? `<div class="muted">${esc(u.ptsNote)}</div>` : ''}</div>`;
    if (ab.length) h += `<div class="card"><h2>${L('Aptitudes', 'Abilities')} (${ab.length})</h2>${ab.map((x) => `<details class="note"><summary><b>${esc(x.name)}</b></summary><div>${esc(x.text || '').replace(/\n/g, '<br>')}</div></details>`).join('')}</div>`;
    if (!hasStat && !ws.length && !ab.length) h += '<div class="card"><div class="muted">Aucun profil enregistré pour cette unité.</div></div>';
    const att = a.units.filter((l) => l.attachedTo === u.id), host = u.attachedTo && a.units.find((x) => x.id === u.attachedTo);
    if (att.length || host) h += `<div class="card"><h2>${L('Attachements', 'Attachments')}</h2>${host ? `<div class="muted">${roleOf(u) === 'support' ? 'Appui' : 'Meneur'} de :</div>${unitDetail(host, act)}` : ''}${att.length ? '<div class="muted">Attaché(s) :</div>' + att.map((x) => unitDetail(x, act)).join('') : ''}</div>`;
    return h;
  }
  /* Unités regroupées : chaque escouade suivie de ses meneurs / appuis attachés */
  function armyUnitsHtml(a) {
    const out = [];
    a.units.forEach((u) => {
      if (hasHost(a, u)) return;
      out.push(unitDetail(u));
      a.units.filter((l) => l.attachedTo === u.id).forEach((l) => {
        out.push(`<div style="margin-left:14px;border-left:3px solid var(--accent,#888);padding-left:8px"><div class="muted" style="margin-top:4px">↳ ${roleOf(l) === 'support' ? L('Appui', 'Support') : L('Meneur', 'Leader')} ${L('de', 'of')} ${esc(u.name)}</div>${unitDetail(l)}</div>`);
      });
    });
    return out.join('');
  }
  const armyRuleCard = (r) => r ? `<div class="card"><h2>Règle d'armée</h2>${r.rules.map((x) => `<details class="note"><summary><b>${esc(x.name)}</b></summary><div>${esc(x.text || '').replace(/\n/g, '<br>')}</div></details>`).join('')}</div>` : '';
  const armyRulesAll = (a) => { const r = window.armyRulesFor && window.armyRulesFor(a); const mine = (S.armyRules[a.id] || []).filter((x) => x && x.name); const have = new Set(mine.map((x) => String(x.name).toLowerCase())); return (r ? r.rules.filter((x) => x.pdf !== false && !have.has(x.name.toLowerCase())) : []).concat(mine); };
  function armyDetail(a, parts) {
    let h = '';
    h += `<div class="card"><h2>${L('Détachements', 'Detachments')}</h2>${(a.detachments || []).length ? detRecap(a) : '<p class="muted" style="margin:0">' + L('Aucun détachement.', 'No detachment.') + '</p>'}${a.total ? `<p class="muted" style="margin-bottom:0">Total : ${a.total.points} pts${a.total.models ? ' · ' + a.total.models + ' ' + L('figurines', 'models') : ''}${a.total.units ? ' · ' + a.total.units + ' ' + L('unités', 'units') : ''}</p>` : ''}</div>`;
    const rules = (S.armyRules[a.id] || []).filter((r) => r && r.name).map((r) => ruleLoc(a, r));
    h += armyRuleCard(window.armyRulesFor && window.armyRulesFor(a));
    h += `<div class="card"><h2>${L('Règles de détachement et autres', 'Detachment rules and others')}</h2>${rules.length ? rules.map((r) => `<details class="note"><summary><b>${esc(r.name)}</b></summary><div>${esc(r.text || '').replace(/\n/g, '<br>')}</div></details>`).join('') : '<p class="muted" style="margin:0">Aucune règle enregistrée pour cette armée.</p>'}</div>`;
    const un = `<div class="card"><h2>${L('Unités', 'Units')} (${a.units.length})</h2>${armyUnitsHtml(a) || '<p class="muted">' + L('Aucune unité.', 'No unit.') + '</p>'}</div>`;
    if (parts) return [h, un];
    return h + un;
  }
  function ttsNote(x) {
    if (TT.id !== x.id) return '';
    if (TT.busy) return '<div class="note" style="margin-top:8px">Préparation de l\'export TTS…</div>';
    if (TT.err) return '<div class="warn" style="margin-top:8px">' + esc(TT.err) + '</div>';
    if (TT.errs && TT.errs.length) return '<div class="warn" style="margin-top:8px"><b>Export TTS impossible : ' + TT.errs.length + ' problème(s)</b><ul style="margin:6px 0 0 18px;padding:0">' + TT.errs.slice(0, 12).map((e) => '<li>' + (e.unit ? '<b>' + esc(e.unit) + '</b> : ' : '') + esc(e.msg) + '</li>').join('') + (TT.errs.length > 12 ? '<li>… et ' + (TT.errs.length - 12) + ' autre(s)</li>' : '') + '</ul></div>';
    if (TT.msg) return '<div class="note" style="margin-top:8px">' + esc(TT.msg) + '<br><span class="muted">Placez ce fichier dans Documents\\My Games\\Tabletop Simulator\\Saves\\Saved Objects</span>' + (TT.warns.length ? '<details style="margin-top:6px"><summary class="muted">' + TT.warns.length + ' remarque(s) sur la répartition</summary><ul style="margin:6px 0 0 18px;padding:0">' + TT.warns.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul></details>' : '') + '</div>';
    return '';
  }
  /* PC : la fiche s'affiche à droite de la liste au lieu de remplacer la page */
  const isPC = () => !!(window.matchMedia && window.matchMedia('(min-width:1000px)').matches);
  const splitWrap = (left, right) => `<div class="split"><div class="splitL">${left}</div><div class="splitR">${right}</div></div>`;
  try { const mq = window.matchMedia('(min-width:1000px)'); const rr = () => { if (typeof render === 'function' && ['army', 'db', 'build'].includes(S.tab)) render(); }; (mq.addEventListener ? mq.addEventListener('change', rr) : mq.addListener(rr)); } catch (x) {}
  function viewArmy() {
    const a = army();
    const lib = libArmies();
    const sendCard = (x) => {
      let c = `<div class="card" style="margin-bottom:8px"><div class="row sp"><b>📤 Envoyer « ${esc(x.name || 'Armée')} » à…</b><button class="btn small ghost" data-act="armySend" data-val="${x.id}" aria-label="Fermer">✕</button></div>`;
      if (!frOn()) c += '<p class="muted" style="margin:6px 0 0">Connecte-toi à ton compte (onglet Infos) pour envoyer une liste à un ami.</p>';
      else if (!FR.loaded) c += '<p class="muted" style="margin:6px 0 0">Chargement de tes amis…</p>';
      else if (!FR.friends.length) c += '<p class="muted" style="margin:6px 0 0">Tu n\'as pas encore d\'ami. Ajoute-en depuis l\'onglet Infos → Amis.</p>';
      else c += '<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px">' + FR.friends.map((f) => `<button class="btn small" data-act="armySendTo" data-val="${f.uid}">${esc(f.pseudo)}</button>`).join('') + '</div>';
      if (FR.sendMsg) c += `<p class="${FR.sendErr ? 'err' : 'muted'}" style="margin:6px 0 0">${esc(FR.sendMsg)}</p>`;
      return c + '</div>';
    };
    const ib = (act, val, ic, title, cls) => `<button class="btn small ${cls || 'ghost'}" data-act="${act}" data-val="${val}" title="${title}" aria-label="${title}" style="min-height:30px;padding:4px 8px">${ic}</button>`;
    const open0 = S.ui.openArmy; const oa = open0 && lib.find((x) => x.id === open0);
    let sheet = '';
    if (oa && S.ui.openUnit) { const ou = oa.units.find((x) => x.id === S.ui.openUnit); if (ou) { if (!isPC()) return unitPage(oa, ou); sheet = unitPage(oa, ou, 'unitOpen', '', true); } else S.ui.openUnit = ''; }
    let h = oa ? `<div class="hd"><span></span>${langBar()}</div>` : `${hd(L('Mes Listes', 'My Lists'))}<div class="card"><h2>Nouvelle liste</h2><div class="row"><button class="btn grow" style="white-space:nowrap;padding:11px 6px" data-act="armyNew">🛠️ Creator</button><button class="btn grow" style="white-space:nowrap;padding:11px 6px" data-act="tab" data-val="assist">🧭 Assistant</button><button style="white-space:nowrap;padding:11px 6px" class="btn grow ${S.ui.showImport ? 'ghost' : ''}" data-act="impToggle">📥 Importer</button></div></div>`;
    const okRe = /^Armée «|^\d+ unité|^\d+ détachement|^\+ \d+ unité/; const mlines = String(S.ui.importMsg || '').split('\n').filter(Boolean);
    if (oa) { /* vue dédiée à la liste */ }
    else if (S.ui.showImport) { h += importCard(null); const ok = mlines.filter((l) => okRe.test(l)); if (ok.length) h += `<div class="note" style="white-space:pre-wrap">${esc(ok.join('\n'))}</div>`; }
    else if (mlines.length) h += `<div class="note" style="white-space:pre-wrap">${esc(mlines.join('\n'))}</div>`;
    if (!lib.length) return h + '<div class="card"><p class="muted">Aucune liste pour l\'instant : crée-la avec le Creator ou l\'Assistant, ou importe-la (PDF, texte ALN, BBCode, JSON).</p></div>';
    if (oa) {
      const x = oa;
      h += '<div class="row sp army-actions" style="flex-wrap:nowrap;margin:0 0 8px"><button class="btn small ghost" data-act="armyOpen" data-val="' + x.id + '">← ' + L('Mes listes', 'My lists') + '</button><span class="row" style="flex-wrap:nowrap;gap:6px">' + ib('armyEdit', x.id, '✏️', 'Modifier') + ib('armyPdf', x.id, '<b>PDF</b>', 'Exporter en PDF') + `<button class="btn small ghost" data-act="armyTts" data-val="${x.id}" title="Exporter pour Tabletop Simulator" aria-label="Exporter pour Tabletop Simulator" style="min-height:30px;padding:4px 8px;font-weight:700">TTS</button>` + ib('armySend', x.id, '📤', 'Envoyer à un ami') + ib('armyDel', x.id, '🗑️', 'Supprimer', 'danger') + '</span></div>';
      if (S.ui.sendFor === x.id) h += sendCard(x);
      if (isPC()) { const [c1, c2] = armyDetail(x, true); return h + ttsNote(x) + `<div class="c3"><div>${c1}</div><div>${c2}</div><div>${sheet || '<div class="card"><p class="muted" style="margin:0">' + L('Clique une unité pour afficher sa fiche.', 'Click a unit to show its datasheet.') + '</p></div>'}</div></div>`; }
      return h + ttsNote(x) + armyDetail(x);
    }
    h += '<div class="armygrid">' + lib.map((x) => {
      const pts = x.total && x.total.points != null ? x.total.points : x.units.reduce((t, u) => t + (+u.pts || 0), 0);
      let c = `<div class="card army-card" style="margin-bottom:8px"><div class="row sp" data-act="armyOpen" data-val="${x.id}" style="cursor:pointer;flex-wrap:nowrap"><div style="min-width:0"><b>${esc(x.name)}</b><div class="muted">${esc(x.faction || '')}${x.chapter ? ' · ' + esc(x.chapter) : ''} · ${pts} pts · ${x.units.length} unité(s)</div></div><span class="row" style="flex-wrap:nowrap;gap:6px">${ib('armyEdit', x.id, '✏️', 'Modifier')}${ib('armyPdf', x.id, '<b>PDF</b>', 'Exporter en PDF')}<button class="btn small ghost" data-act="armyTts" data-val="${x.id}" title="Exporter pour Tabletop Simulator" aria-label="Exporter pour Tabletop Simulator" style="min-height:30px;padding:4px 8px;font-weight:700">TTS</button>${ib('armyDel', x.id, '🗑️', 'Supprimer', 'danger')}<span class="muted" style="font-size:1.1rem">▸</span></span></div>`;
      c += ttsNote(x);
      return c + '</div>';
    }).join('') + '</div>';
    return h;
  }

  function unitEditor(a) {
    const u = a.units.find((x) => x.id === S.editUnit);
    if (!u) { S.editUnit = null; return ''; }
    return `<div class="card" data-unit="${u.id}"><h2>Éditer l'unité</h2>
      <label>Nom</label><input type="text" id="u_name" value="${esc(u.name)}">
      <div class="grid" style="margin-top:8px"><div><label>Endurance</label><input type="number" id="u_T" value="${esc(u.T || '')}"></div><div><label>Sauvegarde</label><input type="text" id="u_sv" placeholder="3+" value="${esc(u.sv || '')}"></div><div><label>Invulnérable</label><input type="number" id="u_inv" value="${esc(u.inv || '')}"></div>
      <div><label>Ignorer douleur</label><input type="number" id="u_fnp" value="${esc(u.fnp || '')}"></div><div><label>PV / fig.</label><input type="number" id="u_W" value="${esc(u.W || '')}"></div><div><label>Figurines</label><input type="number" id="u_models" value="${esc(u.models || '')}"></div></div>
      <label style="margin-top:8px">Armes (une par ligne)</label>
      <textarea id="u_weapons" placeholder="Fusil bolter | 24 | 2 | 3+ | 4 | -1 | 1 | Assault, Heavy&#10;Épée énergétique | Mêlée | 4 | 3+ | 5 | -2 | 1 | ">${esc(weaponsToText(u.weapons))}</textarea>
      <p class="muted">Format : nom | portée (ou « Mêlée ») | A | CT/CC | F | PA | D | capacités. Capacités reconnues (FR ou EN) : Tir rapide X, Touches soutenues X, Coups fatals, Blessures dévastatrices, Anti-… X+, Fusion X, Jumelé, Torrent, Explosion, Lourde, Assaut, Pistolet, Lance, Ignore le couvert, Tir indirect, Précision, Dangereux…</p>
      <label>Règles de l'unité (une par ligne)</label>
      <textarea id="u_abilities" placeholder="Discrétion | def | Bénéficie du couvert hors terrain&#10;Bouclier | def | Invulnérable 4+">${esc(abilitiesToText(u.abilities))}</textarea>
      <p class="muted">Format : nom | phases | texte. Phases : cmd, mvt, tir, charge, combat, def (quand elle est attaquée), all.</p>
      <div class="row" style="margin-top:10px"><button class="btn" data-act="saveUnit">Enregistrer</button><button class="btn ghost" data-act="cancelUnit">Annuler</button><button class="btn ghost" data-act="dupUnit">Dupliquer</button><button class="btn danger" data-act="delUnit">Supprimer</button></div></div>`;
  }


  /* ----- Import (liste ALN texte/BBCode + profils depuis la page ALN) ----- */
  const RELAY = 'https://api.allorigins.win/raw?url=';
  function unitStatLine(u) {
    if (!u.T) return '';
    return `<div class="muted" style="margin-top:6px">${u.M ? 'M' + esc(u.M) + ' · ' : ''}E${esc(u.T)} · Sv ${esc(u.sv)}${u.inv ? '/' + esc(u.inv) + '++' : ''} · PV ${esc(u.W)}${u.Ld ? ' · CD ' + esc(u.Ld) : ''}${u.OC ? ' · CO ' + esc(u.OC) : ''}${u.fnp ? ' · IdD ' + esc(u.fnp) + '+' : ''}</div>`;
  }
  function importCard(a) {
    const t = S.ui.impTab || 'pdf';
    const msg = String(S.ui.importMsg || '').split('\n').filter((l) => l && !/^Armée «|^\d+ unité|^\d+ détachement|^\+ \d+ unité/.test(l)).join('\n');
    let h = `<div class="card"><h2>Importer une liste</h2><div class="seg"><button type="button" class="${t === 'pdf' ? 'on' : ''}" data-act="impTab" data-val="pdf">📄 PDF ALN</button><button type="button" class="${t === 'txt' ? 'on' : ''}" data-act="impTab" data-val="txt">📝 Texte / BBCode</button><button type="button" class="${t === 'json' ? 'on' : ''}" data-act="impTab" data-val="json">{ } JSON</button></div>`;
    if (t === 'pdf') h += `<p class="muted" style="margin-top:0">Charge le <b>PDF</b> ALN (liste + fiches) : armée, profils, armes et aptitudes sont importés en une fois.</p>
      <label class="btn" style="display:inline-block;margin:0;cursor:pointer">📄 Choisir un PDF<input type="file" id="pdfNew" accept=".pdf,application/pdf" hidden></label>`;
    else if (t === 'txt') h += `<p class="muted" style="margin-top:0">Colle l'export <b>texte</b> de l'<b>appli officielle Warhammer 40,000</b> (noms français ou anglais) ou l'export <b>texte / BBCode</b> de ALN40k : l'appli crée l'armée, les unités, les détachements et les options.</p>
      <textarea id="importText" placeholder="Space Marines : Ma liste&#10;### Détachements :&#10;* …&#10;Escouade Aggressor (6) : 180 pts"></textarea>
      <button class="btn" style="margin-top:8px" data-act="importList">Importer la liste</button>`;
    else h += `<p class="muted" style="margin-top:0">Colle ici une armée exportée depuis NoobHammer40k (bouton « Copier » de Creator &gt; Modifier une armée).</p><textarea id="jsonBox"></textarea><div class="row" style="margin-top:8px"><button class="btn" data-act="importJson">Importer ce JSON</button></div>`;
    if (msg) h += `<div class="warn" style="margin-top:8px;white-space:pre-wrap">${esc(msg)}</div>`;
    return h + `</div>${a ? profilesCard(a) : ''}`;
  }
  function profilesCard(a) {
    return `<div class="card"><h2>Profils des unités et armes</h2>
      <p class="muted">${a.alnUrl ? 'Lien ALN détecté : ' + esc(a.alnUrl) : 'Aucun lien ALN dans l\'export : utilise le collage ou le fichier ci-dessous.'}</p>
      ${a.alnUrl ? '<button class="btn" data-act="fetchProfiles">Récupérer les profils depuis ALN</button>' : ''}
      <details style="margin-top:10px"><summary>Ou coller la page ALN / charger un fichier</summary>
        <p class="muted">Ouvre ta liste sur le site ALN, sélectionne toute la page, copie, puis colle ici. Ou enregistre la page (.html) et charge-la.</p>
        <textarea id="alnPage" placeholder="Colle ici le contenu de la page ALN…"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn small" data-act="parsePage">Analyser le texte collé</button>
        <label class="btn small ghost" style="margin:0;display:inline-block;cursor:pointer;color:var(--text)">Charger un fichier<input type="file" id="alnFile" accept=".html,.htm,.txt" hidden></label>
        <label class="btn small ghost" style="margin:0;display:inline-block;cursor:pointer;color:var(--text)">📄 PDF<input type="file" id="pdfEnrich" accept=".pdf,application/pdf" hidden></label></div></details>
      ${S.ui.profMsg ? `<div class="note" style="margin-top:8px;white-space:pre-wrap">${esc(S.ui.profMsg)}</div>` : ''}</div>`;
  }
  function applyPage(text) {
    const a = army(); if (!a) return;
    const blocks = Importer.parseAlnPage(text);
    if (!blocks.length) { S.ui.profMsg = 'Aucune fiche d\'unité reconnue dans ce contenu (je cherche des lignes « Nom : 100 pts » suivies des tableaux de caractéristiques et d\'armes). Si c\'est bien la page ALN, copie-moi un extrait d\'une unité pour que j\'ajuste la lecture.'; return; }
    const rep = Importer.enrichArmy(a, blocks, uid);
    const lines = [`${blocks.length} fiche(s) lue(s) sur la page. ${rep.matched}/${a.units.length} unité(s) reliée(s) à un profil.`];
    if (rep.missing.length) lines.push('Sans profil : ' + [...new Set(rep.missing)].join(', '));
    if (rep.noStats.length) lines.push('Caractéristiques non lues : ' + [...new Set(rep.noStats)].join(', '));
    if (rep.noWeapons.length) lines.push('Armes non lues : ' + [...new Set(rep.noWeapons)].join(', '));
    S.ui.profMsg = lines.join('\n');
  }

  /* ----- PDF : extraction du texte (pdf.js embarqué, hors ligne) ----- */
  /* fenêtres modales : une seule mécanique (création, Échap, fermeture, remplacement) pour l'image, les règles et le détail de calcul */
  const Modal = (() => {
    const cur = {};
    /* onClick(e, close) : retourne false pour ignorer le clic ; par défaut tout clic ferme */
    function open(cls, html, o) {
      o = o || {}; const id = o.id || cls;
      if (cur[id]) cur[id]();
      const el = document.createElement('div'); el.className = cls; if (o.id) el.id = o.id; el.innerHTML = html;
      const close = () => { el.remove(); document.removeEventListener('keydown', key); delete cur[id]; };
      const key = (e) => { if (e.key === 'Escape') close(); };
      el.addEventListener('click', (e) => { if (!o.onClick || o.onClick(e, close) !== false) { if (!o.onClick) close(); } });
      document.addEventListener('keydown', key); cur[id] = close; document.body.appendChild(el);
      return { el, close };
    }
    /* feuille du bas pilotée par l'état (calcul) : fond cliquable + bouton Fermer */
    const sheet = (inner, closeAct) => `<div class="zoomov" style="align-items:flex-end;cursor:default"><div data-act="${closeAct}" style="position:absolute;inset:0"></div><div class="rpop-box" style="max-width:640px;margin:0 auto;position:relative">${inner}<button class="btn" style="width:100%;margin-top:10px" data-act="${closeAct}">Fermer</button></div></div>`;
    return { open, sheet };
  })();
  /* scripts volumineux chargés à la demande (export PDF, export TTS, règles FR) */
  const LAZY = { ArmyPdf: 'pdfexport.js', ABILSUM: 'data/abilsum.js', TtsExport: 'tts-export.js', RULES11: 'rules11.js' };
  const lazyP = {};
  function lazy(name) {
    if (window[name] || (name === 'RULES11' && typeof RULES11 !== 'undefined')) return Promise.resolve();
    return lazyP[name] || (lazyP[name] = loadScript(LAZY[name] + '?v=' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '')).catch((e) => { delete lazyP[name]; throw e; }));
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = () => rej(new Error('chargement de ' + src + ' impossible')); document.head.appendChild(el); });
  }
  async function loadPdfJs() {
    if (!globalThis.pdfjsLib) { await loadScript('lib/pdf.worker.classic.js'); await loadScript('lib/pdf.classic.js'); }
    globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.classic.js';
    return globalThis.pdfjsLib;
  }
  async function pdfToText(buf) {
    const pdfjs = await loadPdfJs();
    const doc = await pdfjs.getDocument({ data: buf }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const items = tc.items.filter((it) => typeof it.str === 'string' && (it.str.trim() || it.hasEOL)).map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0, h: Math.abs(it.transform[3]) || it.height || 8 }));
      items.sort((a, b) => (Math.abs(b.y - a.y) > 2.5 ? b.y - a.y : a.x - b.x));
      const rows = [];
      items.forEach((it) => {
        const r = rows[rows.length - 1];
        if (r && Math.abs(r.y - it.y) <= Math.max(2.5, it.h * 0.35)) r.items.push(it); else rows.push({ y: it.y, items: [it] });
      });
      rows.forEach((r) => {
        r.items.sort((a, b) => a.x - b.x);
        let line = '', end = null, size = 8;
        r.items.forEach((it) => {
          size = it.h || size;
          if (end !== null) {
            const gap = it.x - end;
            if (gap > size * 1.3) line += '\t';
            else if (gap > size * 0.12 && !/\s$/.test(line) && !/^\s/.test(it.s)) line += ' ';
          }
          line += it.s; end = it.x + it.w;
        });
        if (line.trim()) out.push(line.replace(/[ \t]+$/, ''));
      });
      out.push('');
    }
    return out.join('\n');
  }
  async function readPdf(file) {
    const buf = await file.arrayBuffer();
    return pdfToText(buf);
  }
  /* Import texte : complète chaque unité depuis les codex (profil, armes, aptitudes, mots-clés) comme le Creator, attache les meneurs et rapproche le détachement */
  /* noms de l'export officiel ≠ noms de la base (« Lance-flammes Léger » / « Lance-flammes à main », « Sergent Terminator » / « Terminator Sergeant ») */
  const IMP_SYN = { gantelet: 'poing', leger: 'main', legers: 'main', novice: 'neophyte' };
  const impToks = (s) => Importer.norm(s).replace(/['’-]/g, ' ').split(' ').filter((t) => t.length > 2 && !['des', 'les', 'avec', 'the', 'and', 'with'].includes(t)).map((t) => IMP_SYN[t] || t);
  const impSim = (a, b) => { const x = impToks(a), y = impToks(b); if (!x.length || !y.length) return 0; if (x[0] !== y[0]) return 0; const sh = x.filter((t) => y.includes(t)).length; return sh / Math.max(x.length, y.length); };
  function impKey(pool, names, taken) {
    const nk = Importer.norm; for (const n of names) { const k = nk(n || ''); if (k && pool[k] != null) return k; }
    let best = '', bs = 0; Object.keys(pool).forEach((k) => { if (taken && taken.has(k)) return; const v = Math.max(...names.filter(Boolean).map((n) => impSim(n, k))); if (v > bs) { bs = v; best = k; } });
    return bs >= 0.5 ? best : '';
  }
  async function enrichFromBase(a, r) {
    await Wahap.ready();
    const hint = Wahap.facIds(a.faction); const ix = Wahap.index();
    const ids = hint.length ? hint : ix.factions.map((f) => f.id);
    const facs = (await Promise.all(ids.map((id) => Wahap.faction(id).catch(() => null)))).filter(Boolean);
    const nk = Importer.norm; const lines = []; let nOk = 0; const miss = [];
    const find = (name) => {
      const q = nk(name); let best = null, bs = 1e9;
      facs.forEach((f) => f.units.forEach((d) => {
        const n1 = nk(d.name), n2 = nk(d.en || '');
        if (n1 === q || n2 === q) { if (bs > -1) { best = d; bs = -1; } return; }
        const toks = q.split(' ').filter((t) => t.length > 2);
        const hit = (n) => n && toks.length && (toks.every((t) => n.includes(t)) || n.split(' ').filter((t) => t.length > 2).every((t) => q.includes(t)));
        const dist = Math.min(hit(n1) ? Math.abs(n1.length - q.length) : 1e9, hit(n2) ? Math.abs(n2.length - q.length) : 1e9);
        if (dist < bs) { best = d; bs = dist; }
      }));
      return best;
    };
    a.units.forEach((u, i) => {
      const src = r.units[i] || {}; const d = find(src.name || u.name);
      if (!d) { miss.push(u.name); return; }
      const app = Wahap.toApp(d, () => u.id); const counts = src.counts || {};
      let models = 0;
      if (!src.counts) models = +u.models || 0;
      else if (src.mc && Object.keys(src.mc).length) models = Object.values(src.mc).reduce((x, y) => x + y, 0);
      else {
        /* figurines = lignes de l'export qui ne sont ni une arme ni un équipement de la fiche */
        const gear = new Set(); const pool0 = Object.assign({}, counts);
        const gnames = (d.weapons || []).flatMap((w) => [T0(w.name).replace(/\s[–-]\s.*$/, ''), String(w.e || '').replace(/\s[–-]\s.*$/, '')]).concat((d.wr || []).flatMap((rr) => (rr.alts || []).flat().flatMap((it) => [T0(it.n || ''), it.e || ''])));
        Object.keys(pool0).forEach((k) => { if (gnames.some((n) => n && (nk(n) === k || impSim(n, k) >= 0.5))) gear.add(k); });
        ['close combat weapon', 'arme de corps a corps'].forEach((k) => gear.add(k));
        Object.keys(counts).forEach((k) => { if (!gear.has(k)) models += +counts[k] || 0; });
        if ((d.models || []).length > 1 && !models) (d.models || []).forEach((m) => { models += counts[nk(m.name)] || 0; });
      }
      if (!models) models = Math.max(1, ...Object.values(counts).map((v) => +v || 0));
      let pAuto = 0; try { const fd = facs.find((x) => x.units.includes(d)); pAuto = fd ? bAuto(fd, { id: d.id, models }) : 0; } catch (x) { /* base */ }
      Object.assign(u, app, { id: u.id, pts: pAuto || app.pts || u.pts, section: src.section || app.section, models: String(models), options: src.options || [], enhancement: '', hasProfile: true, wahapId: d.id });
      if (src.warlord) u.warlord = true; if (src.attRole === 'leader') u.role = 'leader';
      nOk++;
    });
    const byG = {};
    a.units.forEach((u, i) => { const s2 = r.units[i]; if (s2 && s2.group) (byG[s2.group] = byG[s2.group] || { l: [], g: [] })[s2.attRole === 'leader' ? 'l' : 'g'].push(u); });
    let nAtt = 0; Object.values(byG).forEach((g) => { if (g.g[0]) g.l.forEach((l) => { l.attachedTo = g.g[0].id; nAtt++; }); });
    const dets = facs.reduce((t, f) => t.concat(f.detachments || []), []);
    a.detachments = (a.detachments || []).reduce((out, s2) => {
      const nm = String(s2).replace(/\s*\(.*$/, ''); const q = nk(nm); const pts = (String(s2).match(/\((\d+)/) || [])[1];
      const exact = dets.find((x) => nk(x.name) === q || nk(x.e || x.en || '') === q);
      if (exact) { out.push(exact.name + ' (' + (pts || exact.dp || 0) + ' pts)'); return out; }
      /* l'export officiel peut lister plusieurs détachements sur une ligne (« A et B (3 Points de Détachement) ») */
      const nms = (x) => [nk(x.e || x.en || ''), nk(x.name)].filter((v) => v.length > 4);
      let hits = dets.filter((x) => nms(x).some((v) => q.includes(v)));
      hits = hits.filter((x) => !hits.some((y) => y !== x && nms(y).some((vy) => nms(x).every((vx) => vy.includes(vx) && vy !== vx))));
      const seen = new Set(); hits = hits.filter((x) => (seen.has(x.id) ? false : seen.add(x.id)));
      hits.sort((x, y) => Math.min(...nms(x).map((v) => q.indexOf(v)).filter((i) => i >= 0)) - Math.min(...nms(y).map((v) => q.indexOf(v)).filter((i) => i >= 0)));
      if (hits.length === 1) out.push(hits[0].name + ' (' + (pts || hits[0].dp || 0) + ' pts)');
      else if (hits.length > 1) hits.forEach((x) => out.push(x.name + ' (' + (x.dp || 0) + ' pt' + ((x.dp || 0) > 1 ? 's' : '') + ')'));
      else out.push(s2);
      return out;
    }, []);
    lines.push(`+ ${nOk}/${a.units.length} unité(s) complétée(s) depuis les codex` + (nAtt ? `, ${nAtt} meneur(s) attaché(s)` : '') + '.');
    if (miss.length) lines.push('Introuvables dans les codex : ' + [...new Set(miss)].join(', '));
    return lines.join('\n');
  }
  /* noms connus pour découper une liste de l'appli officielle collée sur une seule ligne */
  const FAC_FR = ['Space Marines', 'Adepta Sororitas', 'Adeptus Custodes', 'Adeptus Mechanicus', 'Astra Militarum', 'Chevaliers Impériaux', 'Agents de l’Imperium', 'Grey Knights', 'Chaos Space Marines', 'Death Guard', 'Thousand Sons', 'World Eaters', 'Emperor’s Children', 'Démons du Chaos', 'Chevaliers du Chaos', 'Aeldari', 'Drukhari', 'Cultes Genestealers', 'Empire T’au', 'Nécrons', 'Orks', 'Tyranides', 'Ligues de Votann'];
  function impOpts() {
    const ix = Wahap.index(); if (!ix) return {};
    const heads = FAC_FR.concat(ix.factions.map((f) => f.name));
    Object.values(CHAPTERS).forEach((l) => l.forEach((c) => { heads.push(c[0]); heads.push(c[1].replace(/\s*\(.*$/, '')); const m = c[1].match(/\(([^)]+)\)/); if (m) heads.push(m[1]); }));
    return { names: ix.units.flatMap((u) => [u.n, u.e].concat(u.o || [])).filter(Boolean), heads };
  }
  function makeArmy(r, blocks) {
    const withProfile = (blocks || []).filter((b) => b.stats || b.weapons.length);
    let units;
    if (withProfile.length) {
      const sameOrder = r.units.length === withProfile.length;
      units = withProfile.map((b, i) => {
        const lu = sameOrder ? r.units[i] : null;
        return Importer.toUnit(uid, { name: b.name, models: b.models, pts: b.pts, section: lu ? lu.section : '', options: lu ? lu.options : [], enhancement: lu ? lu.enhancement : '' }, b);
      });
    } else units = r.units.map((u) => Importer.toUnit(uid, u, null));
    const total = r.total || { points: units.reduce((a, u) => a + (+u.pts || 0), 0), models: null, units: units.length };
    return { id: uid(), name: (r.faction ? r.faction + ' — ' : '') + (r.name || 'Liste importée'), faction: r.faction, detachments: r.detachments, alnUrl: r.url || '', total, units };
  }
  async function parsePdfStructured(file) {
    const pdfjs = await loadPdfJs();
    const rows = await AlnPdf.extractRows(pdfjs, await file.arrayBuffer());
    return AlnPdf.parse(rows);
  }
  const unitFromParsed = (u) => ({ id: uid(), name: u.name, models: u.models || '', pts: u.pts, ptsNote: u.ptsNote || '', section: u.section || '', tag: u.tag || '', M: u.M, T: u.T, sv: u.sv, inv: u.inv, W: u.W, Ld: u.Ld, OC: u.OC, fnp: u.fnp || '', weapons: u.weapons, abilities: u.abilities, keywords: u.keywords, factionKw: u.factionKw, equipment: u.equipment, subModels: u.subModels, enhancement: u.enhancement ? u.enhancement.name : '', options: u.enhancement ? [u.enhancement.name] : [], hasProfile: u.hasProfile, role: u.role || '', profiles: u.profiles });
  function linkParsed(units, parsed) { parsed.forEach((p, i) => { if (p.attachedToExp != null && units[i] && units[p.attachedToExp]) units[i].attachedTo = units[p.attachedToExp].id; }); }
  function summary(a, res) {
    const nW = a.units.reduce((n, u) => n + (u.weapons || []).length, 0), nA = a.units.reduce((n, u) => n + (u.abilities || []).length, 0);
    const lines = [`Armée « ${a.name} » créée depuis le PDF.`, `${a.units.length} unité(s)${a.total ? ' · ' + a.total.points + ' pts' : ''} · ${nW} arme(s) · ${nA} aptitude(s) d'unité.`,
      `${res.detachments.length} détachement(s) · ${res.rules.length} règle(s) d'armée/détachement · ${res.strats.length} stratagème(s) de détachement.`];
    const miss = a.units.filter((u) => !u.hasProfile).map((u) => u.name); if (miss.length) lines.push('Sans profil : ' + [...new Set(miss)].join(', '));
    const noW = a.units.filter((u) => u.hasProfile && !(u.weapons || []).length).map((u) => u.name); if (noW.length) lines.push('Sans arme : ' + [...new Set(noW)].join(', '));
    const sum = a.units.reduce((n, u) => n + (+u.pts || 0), 0);
    if (a.total && sum && sum !== a.total.points) lines.push(`⚠️ La somme des unités (${sum} pts) ne correspond pas au total du PDF (${a.total.points} pts).`);
    return lines.join('\n');
  }
  function enrichFromParsed(a, res) {
    const key = (n) => AlnPdf.norm(String(n).replace(/\s*#\d+$/, ''));
    const pool = res.units.map((u) => ({ u, used: false })); const map = new Map(); let n = 0; const miss = [];
    a.units.forEach((x) => {
      const c = pool.find((p) => !p.used && key(p.u.name) === key(x.name) && (!x.models || !p.u.models || +x.models === +p.u.models)) || pool.find((p) => !p.used && key(p.u.name) === key(x.name)) || pool.find((p) => !p.used && (key(p.u.name).includes(key(x.name)) || key(x.name).includes(key(p.u.name))));
      if (!c) { miss.push(x.name); return; }
      c.used = true; n++; map.set(c.u, x);
      const f = unitFromParsed(c.u); const keep = { id: x.id, name: x.name, pts: x.pts || f.pts, section: x.section || f.section, models: x.models || f.models };
      Object.assign(x, f, keep);
    });
    res.units.forEach((p) => { const x = map.get(p), h = p.attachedToExp != null ? map.get(res.units[p.attachedToExp]) : null; if (x && h && !x.attachedTo) x.attachedTo = h.id; });
    if (res.rules.length) S.armyRules[a.id] = res.rules.slice();
    if (res.strats.length) { S.customStrats = S.customStrats.filter((s) => s.armyId !== a.id); res.strats.forEach((s) => S.customStrats.push(Object.assign({ id: 'c_' + uid(), armyId: a.id }, s))); }
    if (res.detachments.length) a.detachments = res.detachments.map((d) => d.name + (d.dp != null ? ` (${d.dp} pt${d.dp > 1 ? 's' : ''})` : ''));
    return `${n}/${a.units.length} unité(s) mises à jour depuis le PDF · ${res.rules.length} règle(s) · ${res.strats.length} stratagème(s).` + (miss.length ? '\nSans correspondance : ' + [...new Set(miss)].join(', ') : '');
  }
  async function importPdfFile(file, mode) {
    const key = mode === 'new' ? 'importMsg' : 'profMsg';
    S.ui[key] = 'Lecture du PDF…'; render();
    if (mode === 'new') { const nh = await nhFromPdf(file); if (nh) { const a = JSON.parse(JSON.stringify(nh.army)); const map = {}; delete a.gameOf; delete a.fromId; a.id = uid(); a.units.forEach((u) => { const n = uid(); map[u.id] = n; u.id = n; }); a.units.forEach((u) => { if (u.attachedTo) u.attachedTo = map[u.attachedTo] || ''; }); S.armies.push(a); S.armyId = a.id; S.armyRules[a.id] = nh.rules || []; (nh.strats || []).forEach((s) => S.customStrats.push(Object.assign({}, s, { id: 'c_' + uid(), armyId: a.id }))); S.ui.importMsg = `Armée « ${a.name} » importée depuis un PDF NoobHammer40k : ${a.units.length} unité(s).`; render(); return; } }
    let res = null, err = '';
    try { res = await parsePdfStructured(file); } catch (e) { err = e && e.message ? e.message : 'erreur'; }
    if (!res || !res.units.length) {
      /* repli : lecture « texte » générique si le format n'est pas celui d'ALN */
      let text = '';
      try { text = await readPdf(file); } catch (e) { S.ui[key] = 'Impossible de lire ce PDF (' + (err || (e && e.message) || 'erreur') + ').'; render(); return; }
      if (text.replace(/\s/g, '').length < 40) { S.ui[key] = 'Ce PDF ne contient pas de texte exploitable (scan ou image ?).'; render(); return; }
      if (mode === 'enrich') { applyPage(text); render(); return; }
      const r = Importer.parseList(text, impOpts()); const a = makeArmy(r, Importer.parseAlnPage(text));
      if (!a.units.length) { S.ui.importMsg = 'Aucune unité reconnue dans ce PDF.'; render(); return; }
    S.armies.push(a); S.armyId = a.id; S.play.unitId = a.units[0].id; S.play.nModelsUnit = null;
      S.ui.importMsg = `Armée « ${a.name} » créée (lecture générique) : ${a.units.length} unité(s).`; render(); return;
    }
    if (mode === 'enrich') { const a = army(); S.ui.profMsg = a ? enrichFromParsed(a, res) : 'Crée d\'abord une armée.'; render(); return; }
    const a = { id: uid(), name: (res.faction ? res.faction + ' — ' : '') + (res.name || 'Liste importée'), faction: res.faction, author: res.author, detachments: res.detachments.map((d) => d.name + (d.dp != null ? ` (${d.dp} pt${d.dp > 1 ? 's' : ''})` : '')), alnUrl: '', total: res.total, units: res.units.map(unitFromParsed) };
    linkParsed(a.units, res.units);
    S.armies.push(a); S.armyId = a.id; S.play.unitId = a.units[0].id; S.play.nModelsUnit = null; S.play.weaponIdx = 0;
    S.armyRules[a.id] = res.rules.slice();
    res.strats.forEach((s) => S.customStrats.push(Object.assign({ id: 'c_' + uid(), armyId: a.id }, s)));
    S.ui.importMsg = summary(a, res); S.ui.profMsg = ''; render();
    Wahap.fill(a.units, Wahap.facIds(res.faction)).then((n) => { if (n) { S.ui.importMsg += `\n+ ${n} unité(s) sans arme complétée(s) depuis la base Wahapedia.`; render(); } }).catch(() => {});
  }
  async function runFetch(autoOnly) {
    const a = army(); if (!a || !a.alnUrl) return;
    S.ui.profMsg = 'Récupération des profils depuis ALN…'; render();
    const get = async (u) => {
      const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 15000);
      try { const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(timer); }
    };
    let html = null, via = '';
    try { html = await get(a.alnUrl); via = 'accès direct'; } catch (e) { /* CORS probable */ }
    if (html == null && !autoOnly) {
      if (!S.relayOk && !confirm('Le navigateur bloque l\'accès direct à ALN. Passer par un relais public (api.allorigins.win) ? Seule l\'adresse de ta liste lui est transmise.')) {
        S.ui.profMsg = 'Récupération annulée. Tu peux coller la page ALN ou charger un fichier ci-dessous.'; render(); return;
      }
      S.relayOk = true;
      try { html = await get(RELAY + encodeURIComponent(a.alnUrl)); via = 'relais public'; } catch (e) { /* échec */ }
    }
    if (html == null) {
      S.ui.profMsg = autoOnly ? 'Accès direct à ALN bloqué par le navigateur (sécurité CORS, normal). Appuie sur « Récupérer les profils depuis ALN » pour passer par un relais public, ou colle/charge la page ci-dessous.' : 'Impossible de récupérer la page ALN (relais indisponible ?). Colle son contenu ou charge le fichier ci-dessous.';
      render(); return;
    }
    applyPage(html); S.ui.profMsg = `(${via})\n` + S.ui.profMsg; render();
  }

  /* ----- Infos ----- */

  /* ----- Base Wahapedia ----- */
  const ABT = { Datasheet: 'Fiche', Core: 'Règle de base', Faction: 'Faction', Wargear: 'Équipement', 'Wargear profile': "Profil d'équipement", Primarch: 'Primarque', Psychic: 'Psychique' };
  const abType = (t) => { t = String(t || ''); if (Wahap.lang === 'en') return t; if (/^Special/.test(t)) return 'Spécial'; if (/^Fortification/.test(t)) return 'Fortification'; return ABT[t] || t; };
  const STT = { 'Battle Tactic': 'Tactique de bataille', 'Strategic Ploy': 'Ruse stratégique', 'Epic Deed': 'Haut fait', Requisition: 'Réquisition', Wargear: 'Équipement' };
  const stType = (t) => { const m = String(t || '').match(/(?:–|-)\s*(.+?)\s+Stratagem$/i); return m ? (STT[m[1]] || m[1]) + ' · stratagème' : 'Stratagème'; };
  /* ----- Langue d'affichage des datasheets (français / anglais d'origine) ----- */
  const L = (fr, en) => (Wahap.lang === 'en' ? en : fr);
  const enBusy = {};
  function enF(id) {
    if (Wahap.lang !== 'en') return null;
    const g = Wahap.shown(id); if (g) { if (!g._m) g._m = new Map(g.units.map((u) => [u.id, u])); return g; }
    if (!enBusy[id]) { enBusy[id] = 1; Wahap.showFaction(id).then(() => { delete enBusy[id]; render(); }).catch(() => { delete enBusy[id]; }); }
    return null;
  }
  const dsp = (d) => { const g = d && enF(d.fac); return (g && g._m.get(d.id)) || d; };
  const dsd = (f, d) => { const g = f && enF(f.fac); return (g && g.detachments.find((x) => x.id === d.id)) || d; };
  const uname = (e) => (Wahap.lang === 'en' && e.e ? e.e : Wahap.T(e.n));
  const ptsList = (d) => { const t = d && d.pc && d.pc.t.length ? d.pc.t.slice().sort((a, b) => a[0] - b[0])[0][1] : []; const seen = new Set(); return t.slice().sort((a, b) => a[0] - b[0]).filter((z) => (seen.has(z[0]) ? false : seen.add(z[0]))); };
  const figs = (n) => n + ' ' + L('fig.', n > 1 ? 'models' : 'model');
  const ptsShort = (d) => { const t = ptsList(d); if (!t.length) return ''; const m = Math.min(...t.map((z) => z[1])); return (t.length > 1 ? L('dès ', 'from ') : '') + m + ' pts'; };
  /* Drapeaux de langue, à droite du titre de la page */
  const langBar = () => `<div class="flags">${[['fr', '🇫🇷', 'Français'], ['en', '🇬🇧', 'English (original)']].map(([k, f, l]) => `<button class="${(S.lang || 'fr') === k ? 'on' : ''}" data-act="lang" data-val="${k}" title="${l}" aria-label="${l}">${f}</button>`).join('')}</div>`;
  const hd = (t) => `<div class="hd"><h1>${t}</h1>${langBar()}</div>`;
  const ICON_MARINE = '<img class="ico" src="icons/codex.png" width="22" height="22" alt="" style="object-fit:contain">';
  const ptsRow = (u) => (u.pc && ptsShort(u) ? '<b>' + ptsShort(u) + '</b> · ' : '');
  const wt = (x) => (Wahap.isEn(x) ? esc(Wahap.T(x)) + ' <span class="tag">EN</span>' : esc(x || '').replace(/\n/g, '<br>'));
  function splitWTE(t) {
    const s = String(t || '').replace(/\r/g, ''); const rx = /(?:^|\n)\s*(WHEN|TARGET|EFFECT|RESTRICTIONS|QUAND|CIBLE|EFFET|RESTRICTIONS?)\s*:\s*/gi; const marks = []; let m;
    while ((m = rx.exec(s))) marks.push({ k: m[1].toLowerCase(), i: m.index, e: rx.lastIndex });
    const o = { when: '', target: '', effect: '' };
    marks.forEach((k, n) => { const v = s.slice(k.e, n + 1 < marks.length ? marks[n + 1].i : undefined).trim(); if (/when|quand/.test(k.k)) o.when = v; else if (/target|cible/.test(k.k)) o.target = v; else o.effect = (o.effect ? o.effect + ' ' : '') + (/restr/.test(k.k) ? 'Restrictions : ' : '') + v; });
    if (!marks.length) o.effect = s.trim();
    return o;
  }
  /* ----- Base Wahapedia ----- */
  const dbs = { fac: '', ch: '', kw: '', q: '', mode: 'units', unit: null, detFac: '', det: null, msg: '', err: '' };
  function viewDb() {
    let h = hd(L('Règles', 'Rules')) + rulesSeg();
    const ix = Wahap.index();
    if (!ix) {
      if (dbs.err) return h + `<div class="card"><div class="warn">${esc(dbs.err)}</div><button class="btn small" data-act="dbRetry">Réessayer</button></div>`;
      if (!dbs.loading) { dbs.loading = true; Wahap.ready().then(() => { dbs.loading = false; render(); }).catch((e) => { dbs.loading = false; dbs.err = e.message; render(); }); }
      return h + '<div class="card"><p class="muted">Chargement de la base…</p></div>';
    }
    let sheet = '';
    if (dbs.unit && dbs.mode !== 'det') { if (!isPC()) return dbUnitView(dbs.unit); sheet = dbUnitView(dbs.unit); }
    const facOpts = abc(ix.factions, (f) => f.name).map((f) => `<option value="${f.id}" ${f.id === (dbs.mode === 'det' ? dbs.detFac : dbs.fac) ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
    h += `<div class="card"><div class="dbf">
      <div><div class="chips"><button class="chip ${dbs.mode === 'units' ? 'on' : ''}" data-act="dbMode" data-val="units">${L('Unités', 'Units')}</button><button class="chip ${dbs.mode === 'det' ? 'on' : ''}" data-act="dbMode" data-val="det">${L('Détachements', 'Detachments')}</button></div></div>
      <div><label style="margin-top:8px">Faction</label><select data-dbfac="1"><option value="">${dbs.mode === 'det' ? L('— choisir —', '— choose —') : L('Toutes', 'All')}</option>${facOpts}</select></div>
      ${(dbs.mode === 'det' ? dbs.detFac : dbs.fac) && chList(dbs.mode === 'det' ? dbs.detFac : dbs.fac) ? `<div><label style="margin-top:8px">Chapitre</label><select data-dbch="1"><option value="">— tous les chapitres —</option><option value="codex" ${dbs.ch === 'codex' ? 'selected' : ''}>Chapitre générique (Codex)</option>${chList(dbs.mode === 'det' ? dbs.detFac : dbs.fac).map((c) => `<option value="${c[0]}" ${dbs.ch === c[0] ? 'selected' : ''}>${esc(c[1])}</option>`).join('')}</select></div>` : ''}
      ${dbs.mode === 'units' ? '<div><label style="margin-top:8px">Recherche (nom ou mot-clé)</label><input type="search" id="dbq" placeholder="Nom ou mot-clé (français ou anglais)…" value="' + esc(dbs.q) + '" autocomplete="off"></div>' + (dbKwSel() ? '<div>' + dbKwSel() + '</div>' : '') : ''}</div></div>`;
    if (dbs.msg) h += `<div class="note">${esc(dbs.msg)}</div>`;
    if (dbs.mode === 'det') return h + dbDetView();
    if (dbs.unit && !sheet) return h + dbUnitView(dbs.unit);
    const res = `<div class="card" id="dbres">${dbResults()}</div>`;
    return sheet ? h + splitWrap(res, sheet) : h + res;
  }
  function dbKwSel() {
    const f = dbs.fac && Wahap.cached(dbs.fac); if (!f) return '';
    const c = {}; f.units.filter((d) => chOkUnit(d, dbs.ch, dbs.fac)).forEach((d) => new Set(kwShow(d)).forEach((k) => { c[k] = (c[k] || 0) + 1; }));
    const o = Object.entries(c).filter(([k, n]) => n >= 2 && !/^(imperium|chaos|adeptus astartes)$/i.test(k)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 80).sort((a, b) => a[0].localeCompare(b[0], 'fr', { sensitivity: 'base' }));
    return `<label style="margin-top:8px">Mot-clé</label><select data-dbkw="1"><option value="">— tous —</option>${o.map(([k, n]) => `<option value="${esc(k)}" ${dbs.kw === k ? 'selected' : ''}>${esc(k)} (${n})</option>`).join('')}</select>`;
  }
  function dbResults() {
    if (!dbs.q && !dbs.fac) return '';
    let r;
    if (dbs.fac) {
      const f = Wahap.cached(dbs.fac);
      if (!f) { if (!dbs.facLoad) { dbs.facLoad = true; Wahap.faction(dbs.fac).then(() => { dbs.facLoad = false; render(); }).catch((e) => { dbs.facLoad = false; dbs.err = e.message; dbs.fac = ''; render(); }); } return '<p class="muted">Chargement de la faction…</p>'; }
      const terms = Wahap.norm(dbs.q).split(' ').filter(Boolean);
      r = f.units.filter((d) => chOkUnit(d, dbs.ch, dbs.fac) && (!dbs.kw || kwShow(d).includes(dbs.kw)) && terms.every((t) => Wahap.norm(d.name).includes(t) || Wahap.norm(d.en).includes(t) || Wahap.norm(d.role).includes(t) || kwShow(d).some((k) => Wahap.norm(k).includes(t)))).map((d) => ({ id: d.id, n: d.name, e: d.en, f: d.fac, r: dsp(d).role, pc: d.pc }));
    } else {
      const ix = Wahap.index();
      r = Wahap.search(dbs.q, '', 100000);
    }
    r.sort((x, y) => uname(x).localeCompare(uname(y), Wahap.lang === 'en' ? 'en' : 'fr', { sensitivity: 'base' }));
    const PG = 80, key = [dbs.fac, dbs.ch, dbs.kw, dbs.q, Wahap.lang].join('|');
    if (dbs.pgKey !== key) { dbs.pgKey = key; dbs.page = 0; }
    const np = Math.max(1, Math.ceil(r.length / PG)); dbs.page = Math.min(Math.max(0, dbs.page || 0), np - 1);
    const pager = np > 1 ? `<div class="row sp" style="margin:8px 0"><button class="btn small ghost" data-act="dbPage" data-val="-1" ${dbs.page === 0 ? 'disabled' : ''}>◀ Préc.</button><span class="muted">Page ${dbs.page + 1} / ${np} · ${r.length} fiches</span><button class="btn small ghost" data-act="dbPage" data-val="1" ${dbs.page >= np - 1 ? 'disabled' : ''}>Suiv. ▶</button></div>` : '';
    return pager + (r.slice(dbs.page * PG, dbs.page * PG + PG).map((u) => `<div class="unit-item"><div><b>${esc(uname(u))}</b>${Wahap.lang !== 'en' && Wahap.isEn(u.n) ? ' <span class="tag">EN</span>' : ''}<div class="muted">${ptsRow(u)}${esc(Wahap.factionName(u.f))} · ${esc(u.r)}</div></div><button class="btn small" data-act="dbOpen" data-val="${u.id}">Ouvrir</button></div>`).join('') || '<p class="muted">Aucun résultat.</p>') + pager;
  }
  /* fiche de datasheet (Codex et Creator) : une seule mise en page ; les variantes passent par `o`
     o.back : bouton retour · o.sub : ligne sous le nom · o.kw(d) : mots-clés · o.abType : afficher le type d'aptitude · o.abText(txt) : liens dans les textes · o.tail : cartes finales */
  function dsSheet(d, o) {
    const pl = ptsList(d), img = unitImg(d.id, d.name);
    let h = (o.back || '') + `<div class="card"><h2 style="margin:0">${wt(d.name)}${camBtn(img)}${imgEditBtn(d.id, d.name)}${OVE && ovN(OVE, 's') ? ovBtn(OVE, 's', '↺ Caractéristiques') : ''}</h2>${o.sub || ''}`;
    if (pl.length) h += `<div style="margin-top:${o.sub ? 6 : 4}px"><b>${pl.map((z) => z[1] + ' pts').join(' · ')}</b> <span class="muted">(${pl.map((z) => figs(z[0])).join(' · ')})</span></div>`;
    h += unitHead(img, dsStats(d, !!img) + o.kw(d)) + '</div>';
    if (!o.noWeap) h += dsWeapons(d);
    if (!o.noWeap && (d.loadout || (d.wo || []).length)) h += `<div class="card">${d.loadout ? `<h2>${L('Équipement', 'Wargear')}</h2><div>${wt(d.loadout)}</div>` : ''}${(d.wo || []).length ? `<h3>${L('Options d\'armement', 'Wargear options')}</h3><ul class="fxlist">${d.wo.map((x) => `<li>${wt(x)}</li>`).join('')}</ul>` : ''}</div>`;
    const tx = o.abText || ((t) => t);
    if ((d.abilities || []).length) h += `<div class="card"><h2>${L('Aptitudes', 'Abilities')}</h2>${d.abilities.map((a) => `<details class="note"><summary><b>${wt(a.name) || esc(a.type)}</b>${a.param ? ' ' + esc(a.param) : ''}${o.abType ? ` <span class="muted">${esc(abType(a.type))}</span>` : ''}</summary><div>${tx(wt(a.text))}</div></details>`).join('')}</div>`;
    return h + (o.tail || '');
  }
  function dbUnitView(d0) {
    const d = dsp(d0);
    const ix = Wahap.index(); const nameOf = (id) => { const e = ix.units.find((x) => x.id === id); return e ? uname(e) : id; };
    const lnames = (() => { const m = new Map(); ix.units.filter((e) => e.f === d.fac && e.id !== d.id).forEach((e) => { const n = Wahap.T(e.n); if (n && n.length >= 6 && !m.has(n.toLowerCase())) m.set(n.toLowerCase(), e.id); }); return m; })();
    const lre = lnames.size ? new RegExp('(^|[^A-Za-zÀ-ÿ0-9])(' + [...lnames.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-zÀ-ÿ0-9])', 'gi') : null;
    const linkUnits = (html) => (lre ? String(html).split(/(<[^>]*>)/).map((p, k) => (k % 2 ? p : p.replace(lre, (m0, pre, nm) => pre + '<button class="ulink" data-act="dbGo" data-val="' + lnames.get(nm.toLowerCase()) + '">' + nm + '</button>'))).join('') : html);
    const ulink = (i) => `<button class="ulink" data-act="dbGo" data-val="${esc(i)}">${esc(nameOf(i))}</button>`;
    const back = ((dbs.hist || []).length || !isPC() ? `<button class="btn small ghost" style="margin:0 0 8px" data-act="dbBack">${(dbs.hist || []).length ? '← Retour' : '← Liste'}</button>` : '');
    let t = '';
    if (d.pc) t += `<div class="card"><h2>${L('Points', 'Points')}</h2>${d.pc.t.slice().sort((a, b) => a[0] - b[0]).map((t) => `<div class="muted">${t[0] >= 9999 ? L('Unités suivantes', 'Further units') : L('Jusqu\'à la ' + t[0] + 'e unité', 'Up to unit #' + t[0])} : ${t[1].filter((z, i, arr) => arr.findIndex((y) => y[0] === z[0]) === i).map((z) => figs(z[0]) + ' = ' + z[1] + ' pts').join(' · ')}</div>`).join('')}${d.pc.w.length ? '<div class="muted">' + L('Équipements', 'Wargear') + ' : ' + d.pc.w.map((w) => wt(w[0]) + ' +' + w[1]).join(' · ') + '</div>' : ''}</div>`;
    if ((d.leads || []).length) t += `<div class="card"><h2>${L('Peut rejoindre', 'Can lead')}</h2><div class="muted">${d.leads.map(ulink).join(' · ')}</div></div>`;
    if ((d.ledBy || []).length) t += `<div class="card"><h2>${L('Meneurs possibles', 'Can be led by')}</h2><div class="muted">${d.ledBy.map(ulink).join(' · ')}</div></div>`;
    return dsSheet(d, { back, sub: `<div class="muted">${esc(Wahap.factionName(d.fac))} · ${esc(d.role)}</div>`, abType: true, abText: linkUnits, tail: t,
      kw: (x) => `<div class="chips" style="margin-top:8px">${(x.kw || []).concat(x.fkw || []).map((k) => `<button class="chip" data-act="dbKw" data-val="${esc(Wahap.kwT(k))}" title="${L('Voir les unités avec ce mot-clé', 'List units with this keyword')}">${esc(Wahap.kwT(k))}</button>`).join('')}</div>` });
  }
  function dbDetView() {
    if (!dbs.detFac) return '';
    const f = Wahap.cached(dbs.detFac);
    if (!f) { Wahap.faction(dbs.detFac).then(() => render()).catch((e) => { dbs.err = e.message; dbs.detFac = ''; render(); }); return '<div class="card"><p class="muted">Chargement…</p></div>'; }
    if (dbs.det) {
      const d0 = f.detachments.find((x) => x.id === dbs.det); if (!d0) { dbs.det = null; return ''; }
      const d = dsd(f, d0);
      let h = `<div class="card"><div class="row sp"><h2 style="margin:0">${wt(d.name)}</h2><button class="btn small ghost" data-act="dbBack">← Détachements</button></div><div class="muted">${+d.dp ? esc(d.dp) + ' ' + L('pt(s) de détachement', 'detachment point(s)') : L('Détachement d\'abordage · sans point de détachement', 'Boarding Actions detachment · no detachment points')}</div>${army() && d.strats.length ? '<button class="btn small" style="margin-top:8px" data-act="dbAddStrats">➕ Ajouter ses stratagèmes à mon armée</button>' : ''}</div>`;
      if (detMissionHtml(d.name) && !d.abilities.length) h += `<div class="card">${detMissionHtml(d.name)}</div>`;
      if (d.abilities.length) h += `<div class="card"><h2>${L('Règles', 'Rules')}</h2>${detMissionHtml(d.name)}${d.abilities.map((a) => `<details class="note" open><summary><b>${wt(a.name)}</b></summary><div>${wt(a.text)}</div></details>`).join('')}</div>`;
      if (d.enh.length) h += `<div class="card"><h2>${L('Améliorations', 'Enhancements')}</h2>${d.enh.map((a) => `<details class="note"><summary><b>${wt(a.name)}</b> · ${esc(a.cost)} pts</summary><div>${wt(a.text)}</div></details>`).join('')}</div>`;
      if (d.strats.length) h += `<div class="card"><h2>${L('Stratagèmes', 'Stratagems')}</h2>${d.strats.map((a) => `<details class="note"><summary><b>${wt(a.name)}</b> · ${esc(a.cp)} ${L('PC', 'CP')}</summary><div class="muted">${esc(stType(a.type))}</div><div>${wt(a.text)}</div></details>`).join('')}</div>`;
      return h;
    }
    return `<div class="card"><h2>Détachements (${f.detachments.filter((d) => chOkDet(d, dbs.ch, dbs.detFac)).length})</h2>${f.detachments.filter((d) => chOkDet(d, dbs.ch, dbs.detFac)).map((d0) => { const d = dsd(f, d0); return `<div class="unit-item"><div><b>${wt(d.name)}</b><div class="muted">${+d.dp ? esc(d.dp) + ' pt(s)' : 'Abordage · sans point'} · ${d.strats.length} stratagèmes · ${d.enh.length} améliorations</div></div><button class="btn small" data-act="dbDet" data-val="${d.id}">Voir</button></div>`; }).join('')}</div>`;
  }

  /* ----- Création de liste (données Wahapedia) ----- */
  const BKEY = 'noobammer.build.v1';
  const FORMATS = [['500', 'Escarmouche (500)'], ['1000', 'Incursion (1000)'], ['2000', 'Force de frappe (2000)'], ['3000', 'Offensive (3000)'], ['0', 'Libre']];
  const bdef = () => ({ cm: '', editId: '', fac: '', ch: '', kw: '', allEnh: false, warlord: '', fold: { wl: true }, fmt: '1000', limit: 1000, name: '', dets: [], units: [], open: null, q: '', grp: '', msg: '' });
  const B = (() => { try { return Object.assign(bdef(), JSON.parse(localStorage.getItem(BKEY) || '{}'), { open: null }); } catch (e) { return bdef(); } })();
  B.fold = B.fold || {};
  const fh = (id, title, right) => `<div class="row sp fold" data-act="bFold" data-val="${id}" style="cursor:pointer"><h2 style="margin:0">${B.fold[id] ? '▸' : '▾'} ${title}</h2>${right || ''}</div>`;
  const bsave = () => { try { localStorage.setItem(BKEY, JSON.stringify(B)); } catch (e) { /* ignoré */ } };
  const bfac = () => (B.fac ? Wahap.cached(B.fac) : null);
  /* noms affichés dans la langue choisie (les clés internes restent en français) */
  const dnm = (d) => (d ? L(T0(d.name), T0(dsp(d).name)) : '');
  const wnm = (w) => L(T0(w.name), w.e || T0(w.name));
  const dwo = (d) => (Wahap.lang === 'en' ? dsp(d).wo || d.wo || [] : d.wo || []);
  const bdef1 = (f, id) => f.units.find((x) => x.id === id);
  const kwOf = (d) => (d.kw || []).map((k) => Wahap.norm(k));
  const bgrp = (d) => { const k = kwOf(d), r = Wahap.norm(d.role); if (d.support) return 'Appuis'; if (k.includes('personnage') || k.includes('heros epique') || (d.leads || []).length) return 'Chefs'; if (/transport/.test(r)) return 'Transports'; if (/vehicule|marcheur|monstre|titanesque|aeronef|aerodyne|monte/.test(r)) return 'Véhicules & monstres'; return 'Troupes'; };
  /* Chapitres Space Marines : filtre les détachements et les unités selon le mot-clé de faction du chapitre */
  const CHAPTERS = { SM: [['Ultramarines', 'Ultramarines'], ['Dark Angels', 'Dark Angels (Anges Sombres)'], ['Blood Angels', 'Blood Angels (Anges Sanglants)'], ['Space Wolves', 'Space Wolves (Loups Spatiaux)'], ['Black Templars', 'Black Templars (Templiers Noirs)'], ['Deathwatch', 'Deathwatch'], ['Iron Hands', 'Iron Hands (Mains de Fer)'], ['Salamanders', 'Salamanders (Salamandres)'], ['Imperial Fists', 'Imperial Fists (Poings Impériaux)'], ['Raven Guard', 'Raven Guard (Garde du Corbeau)'], ['White Scars', 'White Scars (Cicatrices Blanches)']] };
  const DET_CHAPTER = { 'Black Spear Task Force': 'Deathwatch', 'Deathwatch Support': 'Deathwatch', 'Inner Circle Task Force': 'Dark Angels', 'Wrath of the Rock': 'Dark Angels', 'Darkflight Pursuit': 'Dark Angels', 'Angelic Inheritors': 'Blood Angels', 'Encarmine Speartip': 'Blood Angels', 'Wrath of the Doomed': 'Blood Angels', 'Champions of Fenris': 'Space Wolves', 'Saga of the Beastslayer': 'Space Wolves', 'Saga of the Great Wolf': 'Space Wolves', "Forgefather's Seekers": 'Salamanders', 'Spearpoint Task Force': 'White Scars', 'Ceramite Sentinels': 'Imperial Fists', 'Blade of Ultramar': 'Ultramarines', 'Shadowmark Talon': 'Raven Guard', "Marshal's Household": 'Black Templars', 'Vow-sworn Crusaders': 'Black Templars', 'Fist of the God-Emperor': 'Black Templars', "Medusa's Wrath": 'Iron Hands' };
  const chList = (fac) => { const c = CHAPTERS[fac || B.fac]; return c ? abc(c, (x) => x[1]) : null; };
  const chNames = (fac) => (chList(fac) || []).map((c) => c[0]);
  const chOfUnit = (d, fac) => (d.fkw || []).map(T0).find((k) => chNames(fac || d.fac || B.fac).includes(k)) || '';
  const chOfDet = (d) => DET_CHAPTER[d.e || T0(d.name)] || '';
  /* '' = tous les chapitres ; 'codex' = chapitre générique (ni unités ni détachements propres à un chapitre) */
  const chOkUnit = (d, ch, fac) => { ch = ch === undefined ? B.ch : ch; fac = fac || B.fac; if (!chList(fac) || !ch) return true; const c = chOfUnit(d, fac); return ch === 'codex' ? !c : (!c || c === ch); };
  const chOkDet = (d, ch, fac) => { ch = ch === undefined ? B.ch : ch; fac = fac || B.fac; if (!chList(fac) || !ch) return true; const c = chOfDet(d); return ch === 'codex' ? !c : (!c || c === ch); };
  const chLabel = () => { const c = (chList() || []).find((x) => x[0] === B.ch); return B.ch === 'codex' ? 'Chapitre générique' : c ? c[1] : ''; };
  const kwShow = (d) => (d.kw || []).concat(d.fkw || []).map((k) => Wahap.kwT(k));
  const BGRPS = ['Chefs', 'Appuis', 'Troupes', 'Véhicules & monstres', 'Transports'];
  const canEnhChar = (d) => { const k = kwOf(d); return k.includes('personnage') && !k.includes('heros epique'); };
  /* 11e : c'est le texte de l'amélioration qui limite les porteurs (mots-clés), pas le fait d'être Personnage */
  const canEnh = (d) => !kwOf(d).includes('heros epique');
  const enhType = (en, d) => { const t = T0(en.text || ''); const ch = kwOf(d).includes('personnage'); if (/^\s*Figurines?\b/i.test(t)) return ch; if (/^\s*Unit[ée]s?\b/i.test(t)) return !ch; return true; };
  const enhOk = (en, d) => enhType(en, d) && Kw.ok(T0(en.text), Object.assign({}, d, { chapter: B.ch && B.ch !== 'codex' ? B.ch : '' }), 'enh');
  const bEnhs = (f) => { const o = [], alias = {}; f.detachments.filter((d) => B.dets.includes(d.id)).forEach((d) => (d.enh || []).forEach((e) => { const key = d.id + '|' + T0(e.name); (e.old || []).forEach((n) => { alias[d.id + '|' + n] = key; }); o.push({ key, name: L(T0(e.name), e.e || T0(e.name)), en: e.e || (e.name && e.name.en) || '', cost: +e.cost || 0, text: e.text, det: T0(d.name) }); }));
    /* noms officiels : une amélioration renommée garde ses anciens noms (e.old) pour les listes déjà enregistrées */
    B.units.forEach((u) => { if (u.enh && alias[u.enh]) u.enh = alias[u.enh]; }); return abc(o, (x) => x.name); };
  const detAll = (d) => [T0(d.name)].concat(d.old || []);
  const detEnOf = (a, nm) => { const k = Wahap.norm(Wahap.T(nm)); for (const id of detEditFac(a)) { const f = Wahap.cached(id); const d = f && (f.detachments || []).find((x) => detAll(x).concat(x.e ? [x.e] : []).some((n) => Wahap.norm(Wahap.T(n)) === k)); if (d) return d; } return null; };
  const T0 = (x) => Wahap.T(x);
  const bSizes = (d, ord) => { const t = d.pc && d.pc.t.slice().sort((a, b) => a[0] - b[0]).find((x) => ord <= x[0]); return t ? t[1] : []; };
  const bOrd = (e) => B.units.filter((x) => x.id === e.id).indexOf(e) + 1;
  function bAuto(f, e) {
    const d = bdef1(f, e.id); if (!d || !d.pc) return 0;
    const sz = bSizes(d, bOrd(e)); if (!sz.length) return 0; const n = +e.models || 0;
    const hit = sz.find((x) => x[0] === n) || sz.find((x) => x[0] >= n) || sz[sz.length - 1]; return hit[1];
  }
  /* ----- Options d'armement structurées (règles `wr` des fiches) ----- */
  const wbn = Txt.wbn;
  const wrRules = (d) => (d && d.wr) || [];
  const wrNum = (e) => Math.max(1, +e.models || 1);
  const wrCap = (r, n) => {
    if (r.minM && n < r.minM) return 0; if (r.maxM && n > r.maxM) return 0;
    let c = r.max < 0 ? n : r.max; if (r.per) c = Math.floor(n / r.per) * (r.max < 0 ? 1 : r.max);
    return Math.max(0, c) * (r.x > 1 ? r.x : 1);
  };
  /* plafond d'un choix précis : « sans doublons » = au plus 1 par figurine éligible (choix multiples par figurine)
     ou au plus 1 dans l'unité (un seul choix par figurine) ; doublon interdit sur un seul élément = 1 par figurine */
  const wrAltCap = (r, n, ai) => {
    const cap = wrCap(r, n), per = r.x > 1 ? Math.floor(cap / r.x) : cap;
    const alt = (r.alts || [])[ai] || [];
    if (alt.some((it) => it.nd)) return Math.min(cap, per);
    if (r.nd) return r.x > 1 ? per : Math.min(cap, 1);
    return cap;
  };
  const wrBase = (d) => { const w = d.weapons || []; return w.some((x) => x.b) ? w.filter((x) => x.b) : w; };
  const wrSel = (e, ri) => ((e.sel || {})[ri] || []);
  const wrSum = (e, ri) => wrSel(e, ri).reduce((a, b) => a + (+b || 0), 0);
  /* armes présentes (hors celles remplacées) : sert aux conditions « si équipé de… » */
  const wrHave = (d, e) => {
    const have = new Set(wrBase(d).map((w) => wbn(w.e || w.name)));
    wrRules(d).forEach((r, ri) => { if (r.k === 't') return; wrSel(e, ri).forEach((c, ai) => { if (+c > 0) ((r.alts[ai] || []).forEach((it) => { if (it.w) have.add(it.w); })); }); });
    return have;
  };
  /* ce qu'il reste à répartir pour une règle (plafond de la règle, armes remplacées déjà utilisées) */
  const wrRoom = (d, e, ri) => {
    const rules = wrRules(d), r = rules[ri], n = wrNum(e); if (!r || r.k === 't') return 0;
    const have = wrHave(d, e);
    if (r.req && !have.has(r.req)) return 0;
    if (r.forb && wrBase(d).some((w) => wbn(w.e || w.name) === r.forb)) return 0;
    let room = wrCap(r, n) - wrSum(e, ri);
    if (r.k === 'r') (r.src || []).forEach((sv) => {
      let used = 0; rules.forEach((o, oi) => { if (oi !== ri && o.k === 'r' && (o.src || []).includes(sv)) used += wrSum(e, oi); });
      room = Math.min(room, n - used - wrSum(e, ri));
    });
    return Math.max(0, room);
  };
  /* ramène les choix dans les plafonds (après changement du nombre de figurines ou d'une autre option) */
  const wrFix = (d, e) => {
    if (!e.sel) return;
    for (let pass = 0; pass < 3; pass++) wrRules(d).forEach((r, ri) => {
      if (r.k === 't' || !e.sel[ri]) return;
      e.sel[ri] = e.sel[ri].map((c, ai) => Math.min(Math.max(0, +c || 0), wrAltCap(r, wrNum(e), ai)));
      let over = wrSum(e, ri) - Math.max(0, wrRoom(d, e, ri) + wrSum(e, ri));
      for (let ai = e.sel[ri].length - 1; ai >= 0 && over > 0; ai--) { const t = Math.min(over, e.sel[ri][ai]); e.sel[ri][ai] -= t; over -= t; }
    });
  };
  /* caractéristiques + surcoût d'un élément d'option d'armement */
  /* quantités des armes de base (d'après « Équipement » de la fiche), ajustées selon les options choisies */
  const wrBaseQty = (d, e) => Loadout.baseQty({ n: wrNum(e), loadout: d.loadout, base: wrBase(d), all: d.weapons || [], rules: wrRules(d), sel: (ri) => wrSel(e, ri), T: T0 });
  const wTables = (arr) => { const [rg, ml] = wSplit(arr.map((w) => wRow(w, wnm(w).split(/\s+[–-]\s+/)[0] + (w.q != null ? ' (' + w.q + ')' : '') + (/\s[–-]\s/.test(wnm(w)) ? ' – ' + wnm(w).split(/\s+[–-]\s+/).slice(1).join(' – ') : '')))); return (rg.length ? wTable(rg, false) : '') + (ml.length ? wTable(ml, true) : ''); };
  const wBaseTable = (d, e) => { const q = wrBaseQty(d, e); const nk2 = (x) => wbn(String(x).split(/\s+[–-]\s+/)[0]); const ws = []; q.forEach((it) => { (d.weapons || []).filter((w) => nk2(w.e || w.name) === wbn(it.key || it.name) || nk2(w.name) === nk2(it.name)).forEach((w, i) => ws.push(Object.assign({}, w, { q: i === 0 ? it.q : null, _i: (d.weapons || []).indexOf(w) }))); }); return wTables(ws); };
  const wrItemInfo = (d, it) => {
    const ws = it.w ? (d.weapons || []).filter((w) => wbn(w.e || w.name) === it.w) : [];
    let h = ws.map((w) => `<div class="muted" style="font-size:.78rem;margin-left:8px">${ws.length > 1 ? esc(w.name) + ' : ' : ''}${esc(w.range)} · A${esc(w.A)} · ${esc(w.skill)} · F${esc(w.S)} PA${esc(w.AP)} D${esc(w.D)}${w.ab ? ' · ' + esc(w.ab) : ''}</div>`).join('');
    const nm = wbn(it.e || it.n), nm2 = wbn(it.n), pw = d.pc ? d.pc.w.find((x) => wbn(x[0]) === nm || wbn(x[0]) === nm2) : null;
    return { h, ws, pts: pw ? pw[1] : 0 };
  };
  const wrItemTxt = (it, en) => (it.q > 1 ? it.q + ' × ' : '') + (en ? it.e : it.n);
  /* armes finales de l'unité + lignes « options choisies » */
  const bFinal = (d, e) => {
    wrFix(d, e);
    const n = wrNum(e), en = Wahap.lang === 'en';
    const ch = Loadout.choices(wrRules(d), (ri) => wrSel(e, ri));
    const lines = ch.picks.map(({ r, c, alt }) => (c > 1 ? c + ' × ' : '') + alt.map((it) => wrItemTxt(it, en)).join(' + ') + (r.k === 'r' && r.sf ? ' (' + L('remplace', 'replaces') + ' ' + (en ? r.se : r.sf).join(' + ') + ')' : ''));
    let ws = wrBase(d).filter((w) => !(e.woff || []).includes((d.weapons || []).indexOf(w)));
    ws = ws.filter((w) => !((ch.repl[wbn(w.e || w.name)] || 0) >= n));
    (d.weapons || []).forEach((w) => { const b = wbn(w.e || w.name); if (ch.add[b] && !ws.includes(w)) ws.push(w); });
    return { weapons: ws, lines };
  };
  /* options choisies (équipements payants + options d'armement) sous forme de lignes lisibles */
  const bChosen = (f, e) => {
    const d = bdef1(f, e.id); if (!d) return [];
    const o = [];
    if (d.pc) { const wq = wgQty(d, e).q; d.pc.w.forEach((w, j) => { const q = wq[j]; if (q > 0) o.push((q > 1 ? q + ' × ' : '') + T0(w[0]) + ' (+' + w[1] * q + ' pts)'); }); }
    return o.concat(bFinal(d, e).lines);
  };
  /* équipements payants : quantité saisie, ou déduite des options d'armement choisies quand l'équipement y figure */
  const wgQty = (d, e) => {
    const q = (d.pc ? d.pc.w : []).map((w, j) => +(e.wg || {})[j] || 0); const inR = q.map(() => false);
    if (!d.pc || !wrRules(d).length) return { q, inR };
    wrFix(d, e); const ch = Loadout.choices(wrRules(d), (ri) => wrSel(e, ri));
    d.pc.w.forEach((w, j) => { const nm = wbn(w[0]); const is = (it) => wbn(it.n) === nm || wbn(it.e) === nm; if (!wrRules(d).some((r) => (r.alts || []).some((alt) => alt.some(is)))) return; inR[j] = true; let t = 0; ch.picks.forEach(({ c, alt }) => alt.forEach((it) => { if (is(it)) t += c * (it.q || 1); })); q[j] = t; });
    return { q, inR };
  };
  const bWg = (f, e) => { const d = bdef1(f, e.id); if (!d || !d.pc) return 0; const { q } = wgQty(d, e); return d.pc.w.reduce((s, w, j) => s + w[1] * q[j], 0); };
  const bBase = (f, e) => (+e.pts > 0 ? +e.pts : bAuto(f, e));
  const bCost = (f, e) => { const en = bEnhs(f).find((x) => x.key === e.enh); return bBase(f, e) + bWg(f, e) + (en ? en.cost : 0); };
  function creatorTabs() {
    return `${backLists()}${hd('Creator')}`;
  }
  /* Liste importée : choix des détachements (le Creator n'est pas utilisé pour ces listes) */
  const detStrip = (x) => String(x || '').replace(/\s*\(\s*\d+\s*pts?\s*\)\s*$/i, '').trim();
  function detEditFac(a) {
    const ix = Wahap.index(); let ids = [];
    if (ix) { a.units.forEach((u) => { const e = u.wahapId && ix.units.find((x) => x.id === u.wahapId); if (e && !ids.includes(e.f)) ids.push(e.f); }); }
    if (!ids.length) ids = Wahap.facIds(a.faction);
    return ids;
  }
  function detEditCard(a) {
    if (!Wahap.index()) { Wahap.ready().then(render).catch(() => {}); return '<div class="card"><p class="muted">Chargement de la base…</p></div>'; }
    const ids = detEditFac(a); const fs = ids.map((id) => Wahap.cached(id));
    if (fs.some((f) => !f)) { ids.forEach((id) => { if (!Wahap.cached(id)) Wahap.faction(id).then(render).catch(() => {}); }); return '<div class="card"><p class="muted">Chargement des détachements…</p></div>'; }
    const dets = fs.reduce((t, f) => t.concat(f.detachments || []), []); const cur = (a.detachments || []).map((x) => Wahap.norm(Wahap.T(detStrip(x))));
    const known = new Set(dets.flatMap((d) => detAll(d).map((n) => Wahap.norm(Wahap.T(n)))));
    let h = '<div class="card"><h2>Détachements</h2>';
    const extra = (a.detachments || []).map((x, i) => ({ x, i })).filter((o) => !known.has(Wahap.norm(Wahap.T(detStrip(o.x)))));
    if (extra.length) h += '<div class="row" style="margin-bottom:6px">' + extra.map((o) => `<button class="btn small" data-act="aDetDel" data-val="${o.i}">${esc(o.x)} ✕</button>`).join('') + '</div>';
    h += '<div class="row" style="flex-wrap:wrap;gap:6px">' + dets.map((d) => { const on = detAll(d).some((n) => cur.includes(Wahap.norm(Wahap.T(n)))); return `<button class="btn small ${on ? '' : 'ghost'}" data-act="aDetToggle" data-val="${esc(d.id)}">${on ? '✓ ' : ''}${esc(Wahap.T(d.name))}${d.dp ? ' (' + d.dp + ')' : ''}</button>`; }).join('') + '</div></div>';
    return h;
  }
  function viewBuild() {
    if (DSO) {
      const f0 = bfac(); const d0 = f0 && f0.units.find((x) => x.id === DSO.id);
      if (d0) {
        if (!isPC()) { const ke = DSO.k && B.units.find((x) => x.k === DSO.k); if (!ke) return dsPage(f0, d0); OVE = ke; OVST = true; try { return dsPage(f0, d0); } finally { OVE = null; OVST = false; } }
        if (B.cm === 'edit') { const sv = DSO; DSO = null; let l = ''; try { l = viewBuild0(); } finally { DSO = sv; } return splitWrap(l, dsPage(f0, d0, true)); }
      } else DSO = null;
    }
    return viewBuild0();
  }
  function viewBuild0() {
    const head = creatorTabs();
    if (B.cm === 'conv') return head + '<div class="card"><p class="muted">Ouverture de la liste…</p></div>';
    if (B.cm === 'edit') {
      const a = army();
      let h = head + `<div class="card"><b>${a ? esc(a.name) : 'Aucune liste'}</b>`;
      if (a) h += `<div class="row" style="margin-top:8px"><button class="btn small ghost" data-act="renameArmy">Renommer</button><button class="btn small" data-act="bDone">💾 Sauvegarder</button></div>${a.build ? '' : '<p class="muted">Cette liste a été importée : tu peux modifier ses unités et ses règles ci-dessous.</p>'}`;
      h += '</div>';
      if (!a) return h + '<p class="muted">Aucune liste à modifier : retourne dans Mes Listes.</p>';
      if (S.ui.importMsg) h += `<div class="note" style="white-space:pre-wrap">${esc(S.ui.importMsg)}</div>`;
      if (!a.build && !S.editUnit) h += detEditCard(a);
      h += armyBody(a);
      if (!S.editUnit) h += `<div class="card"><button class="btn" data-act="bDone">💾 Sauvegarder</button></div>` + profilesCard(a) + `<div class="card"><h2>Sauvegarde / partage (JSON)</h2><textarea id="jsonBox">${esc(JSON.stringify({ army: a, rules: S.armyRules[a.id] || [] }, null, 1))}</textarea><div class="row" style="margin-top:8px"><button class="btn small ghost" data-act="copyJson">Copier</button></div></div>`;
      return h;
    }
    let h = head;
    if (B.editId) { const ea = S.armies.find((x) => x.id === B.editId); h += ea ? `<div class="note">Modification de la liste « ${esc(ea.name)} ».</div>` : ''; if (!ea) B.editId = ''; }
    return viewBuilder(h);
  }
  function viewBuilder(h) {
    h += '<!--T--><!--P-->';
    const ix = Wahap.index();
    if (!ix) {
      if (B.err) return h + `<div class="card"><div class="warn">${esc(B.err)}</div><p class="muted">Les fichiers du dossier « data/wahapedia » doivent être hébergés avec l'appli (GitHub Pages).</p><button class="btn small" data-act="bRetry">Réessayer</button></div>`;
      if (!B.loading) { B.loading = true; Wahap.ready().then(() => { B.loading = false; render(); }).catch((e) => { B.loading = false; B.err = e.message; render(); }); }
      return h + `<div class="card">${B.err ? '<div class="warn">' + esc(B.err) + '</div>' : '<p class="muted">Chargement de la base…</p>'}</div>`;
    }
    h += `<div class="card">${fh('set', L('Faction, format et nom', 'Faction, format and name') + (B.fac ? ' · ' + esc((ix.factions.find((x) => x.id === B.fac) || {}).name || '') : ''))}<div ${B.fold.set ? 'hidden' : ''}><label>Faction</label><select data-bf="fac"><option value="">— choisir —</option>${abc(ix.factions, (f) => f.name).map((f) => `<option value="${f.id}" ${f.id === B.fac ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
      <div class="row" style="margin-top:8px"><div style="flex:1"><label>Format</label><select data-bf="fmt">${FORMATS.map((x) => `<option value="${x[0]}" ${x[0] === B.fmt ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div>
      <div style="width:110px"><label>Limite (pts)</label><input type="number" inputmode="numeric" data-bf="limit" value="${B.limit || ''}"></div></div>
      <label style="margin-top:8px">Nom de la liste</label><input type="text" data-bf="name" value="${esc(B.name)}" placeholder="Ma liste"></div></div>`;
    if (B.msg) h += `<div class="note">${esc(B.msg)}</div>`;
    if (!B.fac) return h + '<p class="muted">Choisis une faction pour commencer.</p>';
    if (chList()) h += `<div class="card">${fh('ch', 'Chapitre' + (B.ch ? ' · ' + esc(chLabel()) : ''))}<div ${B.fold.ch ? 'hidden' : ''}><label>Chapitre</label><select data-bf="ch"><option value="" ${B.ch ? '' : 'selected'}>— tous les chapitres —</option><option value="codex" ${B.ch === 'codex' ? 'selected' : ''}>Chapitre générique (Codex)</option>${chList().map((c) => `<option value="${c[0]}" ${B.ch === c[0] ? 'selected' : ''}>${esc(c[1])}</option>`).join('')}</select><p class="muted">Le chapitre filtre les détachements et les unités qui lui sont propres.</p></div></div>`;
    const f = bfac();
    if (!f) { if (B.facErr === B.fac) return h + `<div class="card"><div class="warn">Faction introuvable (fichier data/wahapedia/${esc(B.fac)}.js manquant ?).${B.facMsg ? '<br><small>' + esc(B.facMsg) + '</small>' : ''}</div><button class="btn small" data-act="bRetry">Réessayer</button></div>`; if (!B.facLoad) { B.facLoad = true; Wahap.faction(B.fac).then(() => { B.facLoad = false; B.facMsg = ''; if (!Wahap.cached(B.fac)) B.facErr = B.fac; try { render(); } catch (er) { B.facMsg = 'Erreur d\'affichage : ' + (er && er.message || er); try { console.error(er); } catch (x) { /* */ } B.facErr = B.fac; render(); } }).catch((er) => { try { console.error(er); } catch (x) { /* */ } B.facLoad = false; B.facMsg = 'Chargement : ' + (er && er.message || er); B.facErr = B.fac; render(); }); } return h + '<div class="card"><p class="muted">Chargement de la faction…</p></div>'; }
    const dp = f.detachments.filter((d) => B.dets.includes(d.id)).reduce((s, d) => s + (+d.dp || 0), 0);
    h += `<div class="card">${fh('det', L('Détachements', 'Detachments') + (B.dets.length ? ' · ' + dp + ' pt(s)' : ''))}<div ${B.fold.det ? 'hidden' : ''}><div class="detlist" style="margin-top:8px">${f.detachments.filter((d) => chOkDet(d) || B.dets.includes(d.id)).map((d) => { const on = B.dets.includes(d.id), op = B.fold['x' + d.id] === true; return `<div class="detrow ${on ? 'on' : ''}"><button class="detsel" data-act="bDet" data-val="${d.id}" aria-pressed="${on}"><span class="detck">${on ? '✔' : ''}</span><span class="detnm">${esc(L(T0(d.name), d.e || T0(d.name)))}${d.e && Wahap.norm(d.e) !== Wahap.norm(T0(d.name)) ? ` <span class="muted">(${esc(L(d.e, T0(d.name)))})</span>` : ''}</span><span class="muted">${+d.dp ? esc(d.dp) + ' pt' + (+d.dp > 1 ? 's' : '') : 'abordage'}</span></button><button class="btn small ghost detinfo" data-act="bFold" data-val="x${d.id}" aria-label="Détail du détachement" title="Détail">${op ? '✖️' : '📖'}</button></div>${op ? `<div class="note">${detMissionHtml(d.name)}${(d.abilities || []).map((a) => `<div style="margin-top:6px"><b>${wt(a.name)}</b><div>${wt(a.text)}</div></div>`).join('') || '<div class="muted">Aucune règle de détachement.</div>'}</div>` : ''}`; }).join('')}</div>${chList() && B.ch ? `<p class="muted">${f.detachments.filter((d) => !chOkDet(d)).length} détachement(s) masqué(s) pour : ${esc(chLabel())}.</p>` : ''}
      </div></div>`;
    const pts = B.units.reduce((s, e) => s + bCost(f, e), 0), over = B.limit && pts > B.limit;
    if (B.warlord && !B.units.some((x) => x.k === B.warlord)) B.warlord = '';
    const wlc = B.units.filter((x) => { const d = bdef1(f, x.id); return d && kwOf(d).some((k) => k === 'personnage' || k === 'heros epique'); });
    const ptsCard = `<div class="card"><div class="row sp"><b style="${over ? 'color:#e5484d' : ''}">${pts}${B.limit ? ' / ' + B.limit : ''} pts</b><span class="muted">${B.units.length} unité(s) · ${B.units.reduce((s, e) => s + (+e.models || 0), 0)} fig.</span></div>${over ? '<div class="warn">Au-dessus de la limite du format.</div>' : ''}</div>`;
    h = h.replace('<!--P-->', ptsCard);
    const wsel = wlc.find((x) => x.k === B.warlord);
    h += armyRuleCard(window.armyRulesFor && window.armyRulesFor({ build: { fac: B.fac }, faction: Wahap.factionName ? Wahap.factionName(B.fac) : '' }));
    h += `<div class="card">${fh('wl', 'Seigneur de bataille' + (wsel ? ' · ' + esc(wsel.nm || dnm(bdef1(f, wsel.id))) : ''))}<div ${B.fold.wl ? 'hidden' : ''}>${wlc.length ? `<select data-bf="warlord" style="margin-top:8px"><option value="">— non choisi —</option>${abc(wlc, (x) => x.nm || dnm(bdef1(f, x.id))).map((x) => `<option value="${x.k}" ${B.warlord === x.k ? 'selected' : ''}>${esc(x.nm || dnm(bdef1(f, x.id)))} #${B.units.indexOf(x) + 1}</option>`).join('')}</select>` : '<p class="muted" style="margin:8px 0 0">Ajoute un personnage pour choisir ton seigneur de bataille.</p>'}</div></div>`;
    h += `<div class="card">${fh('add', L('Ajouter une unité', 'Add a unit'))}<div ${B.fold.add ? 'hidden' : ''}><div class="chips" style="margin-top:8px"><button class="chip ${B.grp ? '' : 'on'}" data-act="bGrp" data-val="">Toutes</button>${BGRPS.map((g) => `<button class="chip ${B.grp === g ? 'on' : ''}" data-act="bGrp" data-val="${g}">${g}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><input type="search" id="bq" placeholder="Nom ou mot-clé (français ou anglais)…" value="${esc(B.q)}" autocomplete="off" style="flex:1"><select data-bf="kw" style="width:42%"><option value="">Mot-clé…</option>${bKwOpts(f).map(([k, n]) => `<option value="${esc(k)}" ${B.kw === k ? 'selected' : ''}>${esc(k)} (${n})</option>`).join('')}</select></div><div id="bres" style="margin-top:6px">${bResults(f)}</div></div></div>`;
    h += '<!--U-->' + B.units.map((e, i) => bUnitCard(f, e, i)).join('') + '<!--S-->';
    h += `<div class="card"><div style="display:flex;gap:8px">${B.editId ? `<button class="btn" style="flex:1" data-act="bUpdate" ${B.units.length ? '' : 'disabled'}>💾 Sauvegarder</button><button class="btn ghost" style="flex:1" data-act="bCreate" ${B.units.length ? '' : 'disabled'}>Enregistrer comme copie</button>` : `<button class="btn" style="flex:1" data-act="bCreate" ${B.units.length ? '' : 'disabled'}>💾 Sauvegarder</button>`}<button class="btn danger" style="flex:1" data-act="bReset">Vider</button></div></div>`;
    if (!isPC()) return h.replace(/<!--[TUS]-->/g, '');
    const [top, rest] = h.split('<!--T-->'); const [c1, r2] = rest.split('<!--U-->'); const [c2, sv] = r2.split('<!--S-->');
    let c3 = '';
    const d0 = DSO && f.units.find((x) => x.id === DSO.id);
    if (d0 && !B.open) c3 = dsPage(f, d0, true);
    else if (B.open) { const oe = B.units.find((x) => x.k === B.open); const od = oe && bdef1(f, oe.id); if (od) { let fs0 = ''; if (d0) { OVE = oe; try { fs0 = dsPage(f, d0, true, true); } finally { OVE = null; } } c3 = fs0 + `<div class="card"><h2>⚙️ Options — ${esc(oe.nm || T0(od.name))}${ovN(oe, 'w') ? ovBtn(oe, 'w', '↺ Caractéristiques Armes') : ''}</h2>${bUnitOptions(f, oe, od)}</div>`; } }
    return top + `<div class="c3"><div>${c1}${sv}</div><div>${c2}</div><div>${c3}</div></div>`;
  }
  function bKwOpts(f) {
    const c = {}; f.units.filter(chOkUnit).forEach((d) => new Set(kwShow(d)).forEach((k) => { c[k] = (c[k] || 0) + 1; }));
    return Object.entries(c).filter(([k, n]) => n >= 2 && !/^(imperium|chaos|adeptus astartes)$/i.test(k)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 60).sort((a, b) => a[0].localeCompare(b[0], 'fr', { sensitivity: 'base' }));
  }
  /* changement de chapitre : retire les détachements et unités qui ne sont plus permis */
  function bChapter(v) {
    B.ch = v; const f = bfac(); if (!f) return;
    const nd = B.dets.length, nu = B.units.length;
    B.dets = B.dets.filter((id) => { const d = f.detachments.find((x) => x.id === id); return d && chOkDet(d); });
    B.units = B.units.filter((e) => { const d = bdef1(f, e.id); return d && chOkUnit(d); });
    B.units.forEach((e) => { if (e.to && !B.units.some((x) => x.k === e.to)) e.to = ''; if (e.enh && !B.dets.some((id) => e.enh.startsWith(id + '|'))) e.enh = ''; });
    const rd = nd - B.dets.length, ru = nu - B.units.length;
    B.msg = rd || ru ? `Chapitre « ${chLabel() || 'tous'} » : ${rd} détachement(s) et ${ru} unité(s) retiré(s) car non permis.` : '';
  }
  const dsStats = (d, compact) => { const ms = d.models || []; const prof = (m) => ({ M: String(m.M || '').replace(/"/g, ''), T: m.T, sv: m.Sv, inv: m.inv, W: m.W, Ld: m.Ld, OC: m.OC }); return ms.map((m, i) => `<div style="margin-top:10px">${ms.length > 1 ? `<div style="font-weight:600;margin-bottom:4px">${wt(m.name)}</div>` : ''}${statBoxes(prof(m), '', compact, i)}</div>`).join(''); };
  const dsWeapons = (d) => wCard((d.weapons || []).map((w, i) => Object.assign(wRow(w, wnm(w)), { _i: i })), true);
  /* fiche d'une unité du Creator : bouton qui ouvre la même fiche pleine page que dans Mes listes */
  let DSO = null;
  function dsInline(f, d0) {
    return `<button class="btn small ghost" style="margin-top:6px" data-act="bDsOpen" data-val="${d0.id}">📖 ${L('Voir la fiche', 'View sheet')}</button>`;
  }
  function dsPage(f, d0, noBack, noWeap) {
    const d = dsp(d0);
    const nm = (id) => { const x = f.units.find((u) => u.id === id); return x ? esc(T0(dsp(x).name)) : ''; };
    const back = noBack ? '' : `<button class="btn small ghost" style="margin:0 0 8px" data-act="bDsClose">← ${L('Retour', 'Back')}</button>`;
    const tail = ((d.leads || []).length || (d.ledBy || []).length) ? `<div class="card">${(d.leads || []).length ? `<h3>${L('Peut rejoindre', 'Can lead')}</h3><div class="muted">${d.leads.map(nm).filter(Boolean).join(' · ')}</div>` : ''}${(d.ledBy || []).length ? `<h3>${L('Meneurs possibles', 'Can be led by')}</h3><div class="muted">${d.ledBy.map(nm).filter(Boolean).join(' · ')}</div>` : ''}</div>` : '';
    return dsSheet(d, { back, tail, noWeap, kw: (x) => { const k = kwShow(x); return k.length ? `<div class="kws" style="margin-top:10px">${k.map((y) => `<span class="kw">${esc(y)}</span>`).join('')}</div>` : ''; } });
  }
  function bResults(f) {
    const terms = Wahap.norm(B.q).split(' ').filter(Boolean);
    const addCost = (d) => { const sz = bSizes(d, B.units.filter((x) => x.id === d.id).length + 1); return sz.length ? Math.min(...sz.map((z) => z[1])) : 0; };
    const left = B.limit > 0 ? B.limit - B.units.reduce((s, e) => s + bCost(f, e), 0) : Infinity;
    const r0 = f.units.filter((d) => chOkUnit(d) && (!B.grp || bgrp(d) === B.grp) && (!B.kw || kwShow(d).includes(B.kw)) && terms.every((t) => Wahap.norm(d.name).includes(t) || Wahap.norm(d.en).includes(t) || kwShow(d).some((k) => Wahap.norm(k).includes(t))));
    const r = r0.filter((d) => { const c = addCost(d); return left === Infinity || (c > 0 && c <= left); }).slice(0, 60);
    if (!r.length && r0.length && left !== Infinity) return '<p class="muted">Points insuffisants : il reste ' + Math.max(0, left) + ' pt(s) et aucune unité ne rentre.</p>';
    return r.map((d) => `<div class="unit-item"><div><b>${esc(T0(dsp(d).name))}</b>${Wahap.lang !== 'en' && Wahap.isEn(d.name) ? ' <span class="tag">EN</span>' : ''}<div class="muted">${addCost(d) ? '<b>' + addCost(d) + ' pts</b> · ' : ''}${esc(bgrp(d))} · ${esc(dsp(d).role)}${chOfUnit(d) ? ' · ' + esc(chOfUnit(d)) : ''}</div>${dsInline(f, d)}</div><span style="display:flex;align-items:center;gap:6px;flex:none">${B.units.filter((e) => e.id === d.id).length ? '<span class="muted">(' + B.units.filter((e) => e.id === d.id).length + ')</span>' : ''}<button class="btn small" data-act="bAdd" data-val="${d.id}">＋</button></span></div>`).join('') || '<p class="muted">Aucune unité.</p>';
  }
  /* personnalisation des caractéristiques / armes d'une unité du Creator : e.ov = { s: {'i.champ': val}, w: {'indexArme.champ': val} } — propre à cette liste */
  const OV_ST = [['M', 'M'], ['T', 'E'], ['sv', 'Sv'], ['inv', 'Inv'], ['W', 'PV'], ['Ld', 'CD'], ['OC', 'CO']];
  const OV_W = [['range', 'Port.'], ['A', 'A'], ['skill', 'CT'], ['S', 'F'], ['AP', 'PA'], ['D', 'D'], ['abilities', 'Aptitudes']];
  const ovN = (e, k) => Object.keys((e.ov && e.ov[k]) || {}).length;
  const ovBtn = (e, k, lb) => `<button class="btn small danger" style="margin-left:6px;padding:2px 8px;min-height:0" data-act="bOvReset" data-val="${e.k}|${k}">${lb}</button>`;
  const ovCount = (e) => Object.keys((e.ov && e.ov.s) || {}).length + Object.keys((e.ov && e.ov.w) || {}).length;
  /* applique e.ov à une unité « app » (toApp) ; renvoie les champs modifiés pour l'export (u.mod) */
  function ovApply(u, e, wIdx) {
    const o = e.ov; if (!o) return; const mod = { s: {}, w: {} };
    Object.keys(o.s || {}).forEach((k) => { const [i, fl] = k.split('.'); const pr = u.profiles && u.profiles[+i]; if (pr) pr[fl] = o.s[k]; if (+i === 0) u[fl] = o.s[k]; mod.s[k] = 1; });
    Object.keys(o.w || {}).forEach((k) => { const [oi, fl] = k.split('.'); const j = wIdx.indexOf(+oi); if (j >= 0 && u.weapons[j]) { u.weapons[j][fl] = o.w[k]; mod.w[j + '.' + fl] = 1; } });
    if (Object.keys(mod.s).length || Object.keys(mod.w).length) u.mod = mod;
  }
  function bOvHtml(f, e, d, wOnly) {
    const wl = bFinal(d, e).weapons; const wIdx = wl.map((w) => (d.weapons || []).indexOf(w));
    const base = Wahap.toApp(Object.assign({}, d, { weapons: wl }), () => 'x'); const ov = e.ov || { s: {}, w: {} };
    const inp = (kind, key, val, w) => { const cur = (ov[kind] || {})[key]; const ch = cur != null; return `<input type="text" data-ov="${kind}|${key}" value="${esc(ch ? cur : val)}" style="width:100%;min-width:0;box-sizing:border-box;text-align:center;padding:4px 2px;${ch ? 'color:#e5483b;font-weight:700' : ''}">`; };
    const profs = (base.profiles && base.profiles.length > 1) ? base.profiles : [base];
    let h = `<label style="margin-top:8px">Caractéristiques <span class="muted">(modifiables · rouge = modifié)</span>${ovN(e, 's') ? ovBtn(e, 's', '↺ Caractéristiques') : ''}</label>`;
    if (!wOnly) profs.forEach((p, i) => { h += `<div style="margin-top:6px">${profs.length > 1 ? `<div class="muted">${esc(p.name || '')}</div>` : ''}<div class="row" style="gap:4px;flex-wrap:nowrap">${OV_ST.map(([fl, lb]) => `<div style="text-align:center;flex:1;min-width:0"><div class="muted" style="font-size:.7rem">${lb}</div>${inp('s', i + '.' + fl, p[fl] == null ? '' : p[fl], 46)}</div>`).join('')}</div></div>`; });
    return h;
  }
  function bUnitOptions(f, e, d) {
    let h = '';
    if (!isPC() && ovN(e, 'w')) h += `<div style="margin-bottom:6px">${ovBtn(e, 'w', '↺ Caractéristiques Armes').replace('margin-left:6px;', '')}</div>`;
    const wbt = () => { OVE = e; try { return wBaseTable(d, e); } finally { OVE = null; } };
      const hosts = (d.leads || []).length ? B.units.filter((x) => x.k !== e.k && d.leads.includes(x.id)) : [];
      if ((d.leads || []).length) h += `<label style="margin-top:8px">Rejoint (meneur / appui)</label><select data-bu="${e.k}" data-bk="to"><option value="">— aucune —</option>${abc(hosts, (x) => x.nm || dnm(bdef1(f, x.id))).map((x) => `<option value="${x.k}" ${x.k === e.to ? 'selected' : ''}>${esc(x.nm || dnm(bdef1(f, x.id)))} #${B.units.indexOf(x) + 1}</option>`).join('')}</select>${hosts.length ? '' : '<div class="muted">Ajoute d\'abord une unité compatible : ' + d.leads.map((id) => { const u = bdef1(f, id); return u ? esc(T0(u.name)) : ''; }).filter(Boolean).slice(0, 6).join(', ') + '</div>'}`;
      if (canEnh(d)) { const used = new Set(B.units.filter((x) => x.k !== e.k).map((x) => x.enh)); h += `<label style="margin-top:8px">Amélioration</label><select data-bu="${e.k}" data-bk="enh"><option value="">— aucune —</option>${bEnhs(f).filter((x) => !used.has(x.key) && (x.key === e.enh || (enhType(x, d) && (B.allEnh || enhOk(x, d))))).map((x) => `<option value="${esc(x.key)}" ${x.key === e.enh ? 'selected' : ''}>${esc(x.name)} (${x.cost} pts)</option>`).join('')}</select>${(() => { const av = bEnhs(f).filter((x) => !used.has(x.key) && (x.key === e.enh || (enhType(x, d) && (B.allEnh || enhOk(x, d))))); const cur = av.find((x) => x.key === e.enh); return (cur ? `<div class="note" style="margin-top:6px"><b>${esc(cur.name)}</b> <span class="muted">(${cur.cost} pts)</span><div>${wt(cur.text)}</div></div>` : '') + (av.length ? `<details style="margin-top:6px"><summary class="muted">Voir le descriptif des améliorations (${av.length})</summary>${av.map((x) => `<div class="note" style="margin-top:4px"><b>${esc(x.name)}</b> <span class="muted">(${x.cost} pts)</span><div>${wt(x.text)}</div></div>`).join('')}</details>` : ''); })()}${B.dets.length ? `<label class="chk"><input type="checkbox" data-bf="allEnh" ${B.allEnh ? 'checked' : ''}> Afficher aussi les améliorations non compatibles avec les mots-clés (${bEnhs(f).filter((x) => !used.has(x.key) && !enhOk(x, d)).length})</label>` : '<div class="muted">Choisis un détachement pour voir ses améliorations.</div>'}`; }
      const wgx = d.pc ? wgQty(d, e).inR : []; if (d.pc && d.pc.w.some((w, j) => !wgx[j])) h += `<label style="margin-top:8px">Équipements payants (quantité)</label>${d.pc.w.map((w, j) => wgx[j] ? '' : `<div class="row sp"><span>${wt(w[0])} <span class="muted">+${w[1]} pts</span></span><input type="number" inputmode="numeric" style="width:70px" data-bu="${e.k}" data-bg="${j}" value="${(e.wg || {})[j] || 0}"></div>`).join('')}`;
      if (wrRules(d).length) {
        wrFix(d, e);
        h += `<label style="margin-top:8px">${L('Équipement', 'Wargear')}</label>${wbt()}`;
        h += `<label style="margin-top:8px">${L('Options d\'armement', 'Wargear options')}</label>`;
        wrRules(d).forEach((r, ri) => {
          const txt = (dwo(d) || [])[r.i] || '';
          if (r.k === 't') { h += `<div class="muted" style="margin-top:4px">${wt(txt)}</div>`; return; }
          const n = wrNum(e), cap = wrCap(r, n), room = wrRoom(d, e, ri), sum = wrSum(e, ri);
          const off = cap === 0 || (room === 0 && sum === 0);
          h += `<div class="note" style="margin-top:6px;${off ? 'opacity:.55' : ''}"><div class="muted" style="font-size:.85rem">${wt(txt)}</div>`;
          if (cap === 0) h += `<div class="muted">${L('Non disponible avec ' + n + ' figurine(s).', 'Not available with ' + n + ' model(s).')}</div>`;
          else if (off) h += `<div class="muted">${L('Indisponible (condition ou arme déjà remplacée).', 'Unavailable (condition or weapon already replaced).')}</div>`;
          else {
            h += `<div class="muted" style="font-size:.8rem">${L('Choisi', 'Chosen')} ${sum} / ${cap}${r.nd ? ' · ' + L(r.x > 1 ? 'pas de doublon sur une même figurine' : 'sans doublons', r.x > 1 ? 'no duplicates per model' : 'no duplicates') : ''}</div>`;
            r.alts.forEach((alt, ai) => {
              const cur = +(wrSel(e, ri)[ai]) || 0; const m = Math.min(cur + room, wrAltCap(r, n, ai));
              h += `<div class="row" style="margin-top:4px;flex-wrap:nowrap;align-items:flex-start;gap:8px"><select style="width:64px;flex:none" data-bu="${e.k}" data-bs="${ri}:${ai}">${Array.from({ length: m + 1 }, (_, v) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${v}</option>`).join('')}</select><span style="flex:1;min-width:0;padding-top:6px">${alt.map((it) => wrItemTxt(it, Wahap.lang === 'en')).join(' + ')}${(() => { const inf = alt.map((it) => wrItemInfo(d, it)); const pts = inf.reduce((a, x) => a + x.pts, 0); return pts ? ` <span class="muted">+${pts} pts</span>` : ''; })()}</span></div>${wTables(alt.reduce((t, it) => t.concat(wrItemInfo(d, it).ws), []))}`;
            });
          }
          h += '</div>';
        });
      } else if ((d.weapons || []).length) h += `<label style="margin-top:8px">${L('Équipement', 'Wargear')}</label>${wbt()}`;
      if (!wrRules(d).length && (d.wo || []).length) h += `<label style="margin-top:8px">${L('Options d\'armement', 'Wargear options')}</label><ul class="fxlist">${dwo(d).map((x) => `<li>${wt(x)}</li>`).join('')}</ul>`;
    return h;
  }
  function bUnitCard(f, e, i) {
    const d = bdef1(f, e.id); if (!d) return '';
    const sizes = bSizes(d, bOrd(e)); const open = B.open === e.k, host = e.to && B.units.find((x) => x.k === e.to);
    const fd = B.fold['u' + e.k] !== false;
    let h = `<div class="card" data-uk="${e.k}"><div class="row fold" style="flex-wrap:nowrap;align-items:center;gap:4px"><span class="bdrag" data-drag="${e.k}" title="Glisser pour déplacer" aria-label="Déplacer">⠿</span><button class="btn small ghost bmv" data-act="bMove" data-val="${e.k}|-1" ${i === 0 ? 'disabled' : ''} aria-label="Monter">▲</button><button class="btn small ghost bmv" data-act="bMove" data-val="${e.k}|1" ${i === B.units.length - 1 ? 'disabled' : ''} aria-label="Descendre">▼</button><div data-act="bFold" data-val="u${e.k}" style="cursor:pointer;flex:1;min-width:0;line-height:1.2;font-size:.92rem"><b>${fd ? '▸' : '▾'} ${B.warlord === e.k ? '👑 ' : ''}${esc(e.nm || dnm(d))}</b> <span class="muted" style="white-space:nowrap">(${bCost(f, e)} pts)</span></div><button class="btn small ghost" style="padding:3px 5px;font-size:.7rem" data-act="bDup" data-val="${e.k}">Dupliquer</button><button class="btn small danger" style="padding:3px 5px;font-size:.7rem" data-act="bDel" data-val="${e.k}">Retirer</button></div><div ${fd ? 'hidden' : ''}>
      <label style="margin-top:6px">Nom de l'unité${e.nm ? ' <span class="muted">(' + esc(dnm(d)) + ')</span>' : ''}</label><input type="text" data-bu="${e.k}" data-bk="nm" value="${esc(e.nm || '')}" placeholder="${esc(dnm(d))}">
      <div class="muted">${esc(bgrp(d))}${host ? ' · rejoint ' + esc(host.nm || dnm(bdef1(f, host.id))) : ''}${e.enh ? ' · ' + esc((bEnhs(f).find((x) => x.key === e.enh) || {}).name || '') : ''}</div>
      <div class="row" style="margin-top:6px"><div style="flex:1"><label>Figurines</label>${sizes.length ? `<select data-bu="${e.k}" data-bk="models">${sizes.map((z) => `<option value="${z[0]}" ${z[0] === +e.models ? 'selected' : ''}>${z[0]}</option>`).join('')}</select>` : `<input type="number" inputmode="numeric" data-bu="${e.k}" data-bk="models" value="${e.models}">`}</div><div style="flex:1"><label>Points${bAuto(f, e) ? ' (auto ' + bAuto(f, e) + ')' : ''}</label><input type="number" inputmode="numeric" data-bu="${e.k}" data-bk="pts" value="${e.pts || ''}" placeholder="${bAuto(f, e) || ''}"></div></div>
      ${isPC() ? '' : `<div class="row" style="margin-top:6px">${dsInline(f, d).replace('margin-top:6px', 'margin:0').replace(`data-val="${d.id}"`, `data-val="${d.id}|${e.k}"`)}<button class="btn small ghost" data-act="bOpen" data-val="${e.k}">${open ? '⚙️ Cacher les options' : '⚙️ Voir les options'}</button></div>`}`;
    if (open && !isPC()) h += bUnitOptions(f, e, d);
    return h + '</div></div>';
  }
  function bBuildArmy(rid) {
    const f = bfac(); const ix = Wahap.index();
    const idmap = {}; const units = B.units.map((e) => {
      const d = bdef1(f, e.id); const d2 = Object.assign({}, d, { weapons: bFinal(d, e).weapons, abilities: (d.abilities || []).filter((a, j) => !(e.aoff || []).includes(j)) });
      const u = Wahap.toApp(d2, uid); ovApply(u, e, d2.weapons.map((w) => (d.weapons || []).indexOf(w))); if (e.ov && ovCount(e)) u.ov = JSON.parse(JSON.stringify(e.ov)); if (B.ch && B.ch !== 'codex' && !u.factionKw.includes(B.ch)) u.factionKw.push(B.ch); idmap[e.k] = u.id; if (e.nm) u.name = e.nm; if (B.warlord === e.k) u.warlord = true; u.pts = bCost(f, e); u.ptsNote = bWg(f, e) ? 'dont équipements ' + bWg(f, e) + ' pts' : ''; u.models = String(e.models || ''); u.options = bChosen(f, e); try { u.wq = wrBaseQty(d, e).map((x) => ({ k: x.key, q: x.q })); } catch (x) { u.wq = null; } u.section = bgrp(d); u.role = d.support ? 'support' : (d.leads || []).length ? 'leader' : '';
      const en = bEnhs(f).find((x) => x.key === e.enh);
      if (en) { u.enhancement = en.name; u.options = [en.name]; u.abilities.push({ name: 'Amélioration — ' + en.name, text: T0(en.text), phases: AlnPdf.phasesFromText(T0(en.text), en.name), en: Wahap.isEn(en.text) }); enhWpn(u); }
      return u;
    });
    B.units.forEach((e, i) => { if (e.to && idmap[e.to]) units[i].attachedTo = idmap[e.to]; });
    const fname = (ix.factions.find((x) => x.id === B.fac) || {}).name || '';
    const dets = f.detachments.filter((d) => B.dets.includes(d.id));
    const a = { chapter: B.ch && B.ch !== 'codex' ? B.ch : '', id: rid || uid(), name: B.name || (fname + ' — ' + (B.limit || 'liste') + ' pts'), faction: fname, detachments: dets.map((d) => T0(d.name) + (+d.dp ? ` (${d.dp} pt${+d.dp > 1 ? 's' : ''})` : '')), alnUrl: '', total: { points: units.reduce((s, u) => s + u.pts, 0), models: units.reduce((s, u) => s + (+u.models || 0), 0), units: units.length }, units };
    a.build = JSON.parse(JSON.stringify({ fac: B.fac, ch: B.ch, kw: '', allEnh: B.allEnh, warlord: B.warlord, fmt: B.fmt, limit: B.limit, name: B.name, dets: B.dets, units: B.units }));
    const oi = rid ? S.armies.findIndex((x) => x.id === rid) : -1;
    if (oi >= 0) { S.customStrats = S.customStrats.filter((x) => x.armyId !== rid); S.armies[oi] = a; } else S.armies.push(a);
    S.armyId = a.id; S.armyRules[a.id] = []; dets.forEach((d) => addDetTo(a, d));
    S.play.unitId = null; S.play.nModelsUnit = null; S.play.weaponIdx = 0; return a;
  }
  /* Liste texte de l'appli officielle : on reconstruit la liste dans le Creator avec les options d'armement comptées dans l'export */
  async function importToBuild(a, r) {
    await Wahap.ready(); const ix = Wahap.index(); const nz = Wahap.norm, nk = Importer.norm;
    const ents = a.units.map((u) => u.wahapId && ix.units.find((x) => x.id === u.wahapId)); if (!ents.length || ents.some((x) => !x)) return '';
    const facs = [...new Set(ents.map((x) => x.f))]; if (facs.length !== 1) return '';
    const fac = facs[0]; await Wahap.faction(fac); const f = Wahap.cached(fac); if (!f) return '';
    const saved = JSON.parse(JSON.stringify(B)); let nOpt = 0;
    try {
      const b = { fac, name: r.name || a.name || '' };
      if (CHAPTERS[fac] && (r.chapter || a.chapter)) { const c = CHAPTERS[fac].find((x) => nz(x[1]) === nz(r.chapter || a.chapter) || x[0] === (r.chapter || a.chapter)); if (c) b.ch = c[0]; }
      b.dets = (a.detachments || []).map((en) => { const n = String(en).replace(/\s*\(\s*\d+\s*pts?\s*\)\s*$/i, ''); const d = f.detachments.find((x) => detAll(x).some((y) => nz(y) === nz(n)) || nz(x.e) === nz(n)); return d && d.id; }).filter(Boolean);
      const tot = (r.total && +r.total.points) || a.units.reduce((t, u) => t + (+u.pts || 0), 0);
      const fm = FORMATS.find((x) => +x[0] > 0 && +x[0] >= tot) || FORMATS[FORMATS.length - 1]; b.fmt = fm[0]; b.limit = +fm[0] || tot;
      Object.assign(B, bdef(), b);
      B.units = a.units.map((u, i) => {
        const d = bdef1(f, u.wahapId); const src = r.units[i] || {};
        const e = { k: uid(), id: u.wahapId, models: parseInt(u.models, 10) || 1, pts: 0, wg: {}, to: '', enh: '', woff: [], aoff: [], sel: {} };
        const pool = Object.assign({}, src.counts || {}); const base = new Set(wrBase(d).map((w) => wbn(w.e || w.name)));
        const key = (it) => impKey(pool, [T0(it.n || ''), it.e]);
        wrRules(d).forEach((rr, ri) => {
          if (rr.k === 't') return; const n = wrNum(e); const cap = wrCap(rr, n); let used = 0;
          e.sel[ri] = (rr.alts || []).map(() => 0);
          (rr.alts || []).forEach((alt, ai) => {
            const own = alt.filter((it) => !(it.w && base.has(it.w))); if (!own.length) return;
            const ks = own.map(key); if (ks.some((k) => !k)) return;
            const c = Math.min(...own.map((it, j) => Math.floor((+pool[ks[j]] || 0) / (it.q || 1))), wrAltCap(rr, n, ai), cap - used); if (c <= 0) return;
            e.sel[ri][ai] = c; used += c; nOpt += c; own.forEach((it, j) => { pool[ks[j]] -= c * (it.q || 1); });
          });
        });
        if (nz(u.name) !== nz(T0(d.name))) e.nm = u.name;
        return e;
      });
      const byG = {}; a.units.forEach((u, i) => { const s2 = r.units[i]; if (s2 && s2.group) (byG[s2.group] = byG[s2.group] || []).push(i); });
      Object.values(byG).forEach((ids) => { const g = ids.find((i) => !['leader', 'support'].includes((r.units[i] || {}).attRole)); if (g == null) return; ids.forEach((i) => { if (i !== g) B.units[i].to = B.units[g].k; }); });
      a.units.forEach((u, i) => {
        const e = B.units[i]; const src = r.units[i] || {}; if (src.warlord) B.warlord = e.k;
        const want = src.enhancement || u.enhancement; const en = want && bEnhs(f).find((x) => nz(x.name) === nz(want) || nz(x.en) === nz(want)); if (en) e.enh = en.key;
        /* points : toujours ceux de l'appli (Munitorum), jamais ceux écrits dans le texte importé */
      });
      const na = bBuildArmy(a.id); na.name = a.name; na.alnUrl = a.alnUrl || '';
      return `+ Liste reconstruite dans le Creator : ${nOpt} option(s) d'armement reprise(s)` + (B.units.some((e) => e.enh) ? ', amélioration(s) comprise(s)' : '') + '.';
    } finally { Object.assign(B, bdef(), saved); bsave(); }
  }
  /* Armées importées (PDF/ALN) : détachements, règles, stratagèmes et améliorations remplacés par la version française de la base */
  const frBusy = new Set();
  async function frDets(a) {
    await Wahap.ready(); const nz = Wahap.norm;
    let ids = Wahap.facIds(a.faction); if (!ids.length) ids = Wahap.index().factions.map((f) => f.id);
    await Promise.all(ids.map((id) => Wahap.faction(id).catch(() => null)));
    const dets = []; ids.forEach((id) => { const f = Wahap.cached(id); if (f) f.detachments.forEach((d) => dets.push(d)); });
    a.detachments = (a.detachments || []).map((entry) => {
      const m = String(entry).match(/^(.*?)(\s*\(\d+\s*pts?\))?$/); const n = m[1];
      const d = dets.find((x) => nz(x.e) === nz(n)); if (!d || nz(Wahap.T(d.name)) === nz(n)) return entry;
      S.customStrats = S.customStrats.filter((x) => !(x.armyId === a.id && nz(x.detachment) === nz(n)));
      S.armyRules[a.id] = (S.armyRules[a.id] || []).filter((r) => nz(r.name) !== nz('Détachement ' + n));
      addDetTo(a, d);
      a.units.forEach((u) => (d.enh || []).forEach((en) => {
        if (!u.enhancement || nz(u.enhancement) !== nz(en.e)) return;
        const old = u.enhancement, fr = Wahap.T(en.name); u.enhancement = fr;
        u.options = (u.options || []).map((o) => (nz(o) === nz(old) ? fr : o));
        u.abilities = (u.abilities || []).map((x) => (nz(x.name).includes(nz(old)) ? Object.assign({}, x, { name: 'Amélioration — ' + fr, text: Wahap.T(en.text), en: Wahap.isEn(en.text) }) : x));
      }));
      return Wahap.T(d.name) + (m[2] || '');
    });
  }
  function frAuto(a) {
    if (!a || a.frDone || frBusy.has(a.id) || !(a.detachments || []).length) return;
    frBusy.add(a.id);
    frDets(a).catch(() => {}).then(() => { frBusy.delete(a.id); a.frDone = 1; save(); render(); });
  }
  function addDetTo(a, d) {
    let n = 0; (d.strats || []).forEach((s) => {
      const p = splitWTE(Wahap.T(s.text)); const t = AlnPdf.stratTiming(p.when || Wahap.T(s.text));
      S.customStrats.push({ id: 'c_' + uid(), armyId: a.id, name: Wahap.T(s.name), detachment: Wahap.T(d.name), cp: +s.cp || 1, when: p.when, target: p.target, effect: p.effect, phases: t.phases, turn: t.turn, turns: t.turns }); n++;
    });
    (d.abilities || []).forEach((r) => { (S.armyRules[a.id] = S.armyRules[a.id] || []).push({ name: Wahap.T(r.name), phases: AlnPdf.phasesFromText(Wahap.T(r.text), Wahap.T(r.name)), text: Wahap.T(r.text) }); });
    return n;
  }

  /* ---- Assistant de création de liste (sans IA générative : règles de composition locales) ---- */
  const AKEY = 'noobammer.assist.v1';
  const adef = () => ({ fac: '', ch: '', fmt: '1000', limit: 1000, styles: ['equilibre'], det: '', kws: {}, free: '', leaders: 'normal', sizeMode: 'auto', dups: 'low', epic: 'oui', air: 'non', seed: 1, q: '' });
  const AS = Object.assign(adef(), (() => { try { const o = JSON.parse(localStorage.getItem(AKEY) || '{}'); if (o.style && !o.styles) o.styles = [o.style]; if (!Array.isArray(o.kws) && o.kws && typeof o.kws === 'object') { /* ok */ } else o.kws = {}; return o; } catch (e) { return {}; } })(), { res: [], err: '', load: false, parsed: [], expand: false });
  const asave = () => { try { const c = Object.assign({}, AS); ['res', 'err', 'load', 'parsed', 'expand'].forEach((k) => delete c[k]); localStorage.setItem(AKEY, JSON.stringify(c)); } catch (e) { /* ignoré */ } };
  const STYLES = [['equilibre', 'Équilibrée'], ['tir', 'Tir'], ['melee', 'Corps à corps'], ['blindes', 'Blindés & monstres'], ['elite', 'Élite'], ['horde', 'Horde'], ['objectifs', 'Objectifs'], ['mobile', 'Mobilité'], ['durable', 'Résistance']];
  const AW = { equilibre: { m: 0.5, r: 0.5, d: 0.3, o: 0.3 }, tir: { m: 0.15, r: 1, d: 0.25, o: 0.25 }, melee: { m: 1, r: 0.15, d: 0.35, o: 0.25 }, blindes: { m: 0.5, r: 0.6, d: 0.5, o: 0.1, veh: 1 }, elite: { m: 0.5, r: 0.5, d: 0.7, o: 0.2, elite: 1 }, horde: { m: 0.5, r: 0.5, d: 0.2, o: 0.4, horde: 1 }, objectifs: { m: 0.3, r: 0.4, d: 0.3, o: 1 }, mobile: { m: 0.5, r: 0.5, d: 0.2, o: 0.3, mob: 1 }, durable: { m: 0.3, r: 0.3, d: 1, o: 0.3 } };
  const AKW = { tir: /\b(tir|a distance|portee|ct)\b/g, melee: /(melee|combat|charge)/g, objectifs: /(objectif|controle)/g, blindes: /(vehicule|monstre)/g, elite: /(gravis|terminator|personnage|invulnerable)/g, horde: /(infanterie|figurines)/g, mobile: /(mouvement|avance|frappe en profondeur|insertion|retraite)/g, durable: /(invulnerable|ignore la douleur|sauvegarde|couvert)/g };
  const aW = (o) => { const st = (o.styles && o.styles.length ? o.styles : ['equilibre']); const w = { m: 0, r: 0, d: 0, o: 0 }; st.forEach((s) => { const x = AW[s] || AW.equilibre; ['m', 'r', 'd', 'o'].forEach((k) => { w[k] += x[k] / st.length; }); ['veh', 'elite', 'horde', 'mob'].forEach((k) => { if (x[k]) w[k] = 1; }); }); (o.avoid || []).forEach((a) => { if (a === 'tir') w.r = 0.05; if (a === 'melee') w.m = 0.05; }); return w; };
  const aNum = (x) => parseFloat(String(x == null ? '' : x).replace(/[^\d.]/g, '')) || 0;
  const aDice = (s) => { s = String(s == null ? '' : s).trim().toUpperCase(); const m = s.match(/^(\d*)D(\d+)(?:\+(\d+))?$/); if (m) return (+(m[1] || 1)) * ((+m[2] + 1) / 2) + (+(m[3] || 0)); const n = parseFloat(s); return isNaN(n) ? 0 : n; };
  const aWeap = (w) => { const a = aDice(w.A) || 1, s = aDice(w.S) || 4, ap = Math.abs(aDice(w.AP)), dm = aDice(w.D) || 1; const sk = /^(\d)\+/.exec(String(w.skill || '')); const hit = sk ? (7 - +sk[1]) / 6 : 0.9; return a * hit * (0.3 + 0.1 * Math.min(s, 12)) * (1 + 0.25 * ap) * dm; };
  const aRng = (seed) => { let t = (seed * 2654435761) >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
  const aSizes = (d, ord) => { const seen = {}; return bSizes(d, ord).filter(([n, p]) => p > 0 && !seen[n] && (seen[n] = true)); };
  const aTags = (d) => { const n = (d.abilities || []).map((a) => Wahap.norm(a.name)); const has = (re) => n.some((x) => re.test(x)); const k = kwOf(d); return { ds: has(/frappe en profondeur/), sc: has(/eclaireurs/), inf: has(/infiltrateurs/), st: has(/furtivite/), fnp: has(/(ignore|insensible a) la douleur/), lone: has(/(agent|operateur) solitaire/), fly: k.includes('volant') }; };
  const aMetC = {};
  function aMet(d, n) {
    const key = d.id + '|' + n; if (aMetC[key]) return aMetC[key];
    const ms = d.models || []; const m = ms[ms.length > 1 ? 1 : 0] || ms[0] || {};
    const top = (t) => (d.weapons || []).filter((w) => w.type === t).map(aWeap).sort((a, b) => b - a).slice(0, 3).reduce((s, v) => s + v, 0);
    const k = Math.pow(Math.max(1, n), 0.75); const sv = Math.min(aNum(m.Sv) || 7, aNum(m.inv) || 7);
    return (aMetC[key] = { r: top('ranged') * k, m: top('melee') * k, d: n * (aNum(m.W) || 1) * (1 + aNum(m.T) / 3) * (1 + (7 - sv) / 3), o: n * aNum(m.OC), mv: aNum(m.M), n });
  }
  function aCands(f, o) {
    const out = [];
    f.units.forEach((d) => {
      if (!d.pc || !chOkUnit(d, o.ch, o.fac)) return;
      const r = Wahap.norm(d.role); if (/fortification|transport (?:dedie|assigne)/.test(r)) return;
      const air = /aeronef|aerodyne/.test(r); if (air && o.air !== 'oui') return;
      const epic = /heros epique/.test(r); if (epic && o.epic === 'non') return;
      if (!aSizes(d, 1).length) return;
      const c = { d, grp: bgrp(d), epic, air, ligne: /ligne/.test(r), veh: /vehicule|marcheur|monstre|titanesque|artillerie/.test(r) };
      if ((o.excl || []).some((x) => x.test(c))) return;
      out.push(c);
    });
    return out;
  }
  /* ---- champ libre : « beaucoup de terminators, sans aérodynes, 2 dreadnought… » ---- */
  const A_STYLEW = [[/corps a corps|melee|assaut/, 'melee'], [/\btir\b|a distance|tireurs?|artillerie/, 'tir'], [/objectifs?/, 'objectifs'], [/horde|nombreu|beaucoup de figurines|masse/, 'horde'], [/elite|peu de figurines/, 'elite'], [/blindes?|chars?\b|vehicules?|monstres?/, 'blindes'], [/mobil|rapide|vitesse|frappe en profondeur/, 'mobile'], [/resistan|durable|solide|encaiss/, 'durable']];
  function aParse(txt, f, o) {
    const nz = Wahap.norm; const R = { boost: [], excl: [], must: [], styles: [], avoid: [], notes: [], unknown: [], flags: {} };
    const kwmap = {}; f.units.filter((d) => chOkUnit(d, o.ch, o.fac)).forEach((d) => kwShow(d).forEach((k) => { kwmap[nz(k)] = k; }));
    const sing = (t) => t.replace(/(eaux|aux)$/, 'al').replace(/s$/, '');
    String(txt || '').split(/[,;\n]+|\s+et\s+/i).map((s) => s.trim()).filter(Boolean).forEach((raw) => {
      let n = nz(raw).replace(/[.!]+$/g, ''); let neg = false, w = 2, must = false, cnt = 0;
      let m;
      for (let i = 0; i < 3; i++) {
        if ((m = n.match(/^(sans|pas d['e ]\s*|pas de|aucune?s?|eviter|evite|exclure|sauf|no|without|ni)\s+(.*)$/))) { neg = true; n = m[2]; continue; }
        if ((m = n.match(/^(beaucoup d['e ]\s*|beaucoup de|plus d['e ]\s*|plus de|surtout|majorite d['e ]\s*|que des|maximum d['e ]\s*|privilegier|favoriser)\s*(.*)$/))) { w = 2.6; n = m[2]; continue; }
        if ((m = n.match(/^(peu d['e ]\s*|peu de|moins d['e ]\s*|moins de|limiter|reduire)\s*(.*)$/))) { w = 0.5; n = m[2]; continue; }
        if ((m = n.match(/^(avec|inclure|ajouter|prendre|obligatoire|je veux|j'ai|je possede|au moins|minimum|min)\s+(.*)$/))) { must = true; n = m[2]; continue; }
        if ((m = n.match(/^(\d+)\s*(?:x\s*)?(.*)$/))) { cnt = +m[1]; must = true; n = m[2]; continue; }
        break;
      }
      const term = sing(n.replace(/^(les |des |du |de la |de l'|d'|de |la |le |l'|un |une |unites? |escouades? |figurines? )+/, '').trim()); if (term.length < 2) return;
      const label = raw.trim();
      // options générales
      if (/aeronef|aerodyne|avion|flyer/.test(term)) { R.flags.air = neg ? 'non' : 'oui'; R.notes.push((neg ? 'Sans' : 'Avec') + ' aérodynes'); return; }
      if (/heros epique|personnage unique|champion/.test(term) && !/chef/.test(term)) { R.flags.epic = neg ? 'non' : 'oui'; R.notes.push((neg ? 'Sans' : 'Avec') + ' héros épiques'); return; }
      if (/transport/.test(term)) { R.unknown.push(label + ' (transports non gérés par l\'assistant)'); return; }
      if (/^(chefs?|leaders?|heros)$/.test(term)) { R.flags.leaders = neg || w < 1 ? 'few' : (w > 2 ? 'many' : 'normal'); R.notes.push('Chefs : ' + (R.flags.leaders === 'few' ? 'peu' : R.flags.leaders === 'many' ? 'beaucoup' : 'normal')); return; }
      // styles
      const sty = A_STYLEW.find(([re]) => re.test(term));
      if (sty && !neg && !cnt) { R.styles.push(sty[1]); R.notes.push('Style : ' + (STYLES.find((x) => x[0] === sty[1]) || [0, sty[1]])[1]); return; }
      if (sty && neg) { if (sty[1] === 'tir' || sty[1] === 'melee') { R.avoid.push(sty[1]); R.notes.push('Éviter : ' + (sty[1] === 'tir' ? 'le tir' : 'le corps à corps')); return; } }
      // mots-clés
      let kwk = kwmap[term] ? term : Object.keys(kwmap).find((k) => sing(k) === term);
      if (!kwk) kwk = Object.keys(kwmap).filter((k) => k.length >= 4 && (' ' + term + ' ').includes(' ' + k + ' ')).sort((a, b) => b.length - a.length)[0];
      let test = null, lab = '';
      if (kwk) { const kk = kwk; test = (c) => kwShow(c.d).some((k) => nz(k) === kk); lab = 'mot-clé « ' + kwmap[kk] + ' »'; }
      else {
        const ids = f.units.filter((d) => term.length >= 3 && chOkUnit(d, o.ch, o.fac) && nz(T0(d.name)).includes(term)).map((d) => d.id);
        if (ids.length && ids.length <= 14) { test = (c) => ids.includes(c.d.id); lab = ids.length === 1 ? 'unité « ' + T0(f.units.find((d) => d.id === ids[0]).name) + ' »' : ids.length + ' unités dont le nom contient « ' + term + ' »'; }
      }
      if (!test) { R.unknown.push(label); return; }
      if (neg) { R.excl.push({ test }); R.notes.push('Exclure ' + lab); }
      else if (must) { R.must.push({ test, n: cnt || 1, label: lab }); R.notes.push('Inclure ' + (cnt || 1) + ' × ' + lab); }
      else { R.boost.push({ test, w, label: lab }); R.notes.push((w > 2 ? 'Privilégier fortement ' : w < 1 ? 'Limiter ' : 'Privilégier ') + lab); }
    });
    return R;
  }
  function aRaw(c, n, o) {
    const t = aMet(c.d, n), W = o.W, mx = o.mx;
    let s = W.m * t.m / mx.m + W.r * t.r / mx.r + W.d * t.d / mx.d + W.o * t.o / mx.o;
    if (W.veh && c.veh) s *= 1.5;
    if (W.horde) s *= 1 + Math.min(1, n / 20) * 0.6;
    if (W.elite) s *= 1 + Math.min(1, (aSizes(c.d, 1).find((x) => x[0] === n) || [n, 0])[1] / Math.max(1, n) / 45) * 0.6;
    if (W.mob) { const tg = aTags(c.d); s *= 1 + (t.mv >= 8 ? 0.35 : 0) + (tg.ds || tg.sc || tg.inf ? 0.4 : 0) + (tg.fly ? 0.25 : 0); }
    (o.boost || []).forEach((b) => { if (b.test(c)) s *= b.w; });
    return s;
  }
  function aDetScore(det, o) {
    const txt = Wahap.norm([].concat((det.abilities || []).map((a) => T0(a.name) + ' ' + T0(a.text)), (det.strats || []).map((s) => T0(s.name) + ' ' + T0(s.text)), (det.enh || []).map((e) => T0(e.name) + ' ' + T0(e.text))).join(' '));
    let s = (det.strats || []).length * 0.2 + (det.enh || []).length * 0.2;
    (o.styles || []).forEach((st) => { const re = AKW[st]; if (re) s += (txt.match(re) || []).length / o.styles.length; });
    (o.kwPref || []).forEach((k) => { if (txt.includes(Wahap.norm(k))) s += 6; });
    (o.boost || []).forEach((b) => { const k = (b.label.match(/« (.*) »/) || [])[1]; if (k && txt.includes(Wahap.norm(k))) s += 4; });
    return s;
  }
  const A_LEAD = { few: [0.5, 0.12], normal: [1, 0.22], many: [1.6, 0.32] };
  function aBuild(f, o0, noise, seed, rank) {
    const rnd = aRng(seed); const limit = o0.limit || 1000;
    const all = aCands(f, o0); if (!all.length) return null;
    const mx = { r: 1e-6, m: 1e-6, d: 1e-6, o: 1e-6 };
    all.forEach((c) => aSizes(c.d, 1).forEach(([n]) => { const t = aMet(c.d, n); ['r', 'm', 'd', 'o'].forEach((k) => { if (t[k] > mx[k]) mx[k] = t[k]; }); }));
    const o = Object.assign({}, o0, { mx, W: aW(o0) });
    const dets = f.detachments.filter((d) => chOkDet(d, o.ch, o.fac));
    let det = o.det ? dets.find((d) => d.id === o.det) : null;
    if (!det && dets.length) { const rk = dets.map((d) => [aDetScore(d, o), d]).sort((a, b) => b[0] - a[0]); det = rk[Math.min(rank, rk.length - 1)][1]; }
    const picks = []; let used = 0, nk = 0;
    const lowDup = o.dups !== 'ok';
    const cnt = (c) => picks.filter((e) => e.c === c).length;
    const cap = (c) => (c.epic ? 1 : c.ligne ? (lowDup ? 4 : 6) : (lowDup ? 2 : 3));
    const dupPen = lowDup ? 0.45 : 0.85;
    const jit = () => 1 - noise / 2 + noise * rnd();
    const mk = (c, n, p, origin) => { const e = { k: 'a' + seed + '_' + (++nk), c, n, p, to: '', enh: '', enhName: '', enhCost: 0, origin, up: 0 }; picks.push(e); used += p; return e; };
    const leaderGrp = (c) => c.grp === 'Chefs' || c.grp === 'Appuis';
    const troops = all.filter((c) => !leaderGrp(c)), leaders = all.filter(leaderGrp);
    const [lf, lshare] = A_LEAD[o.leaders] || A_LEAD.normal;
    const leaderBudget = Math.round(limit * (lshare + (o.W.elite ? 0.05 : 0)));
    const troopBudget = limit - (leaders.length ? leaderBudget : 0);
    const bigSz = o.sizeMode === 'big' || o.W.horde;
    const pickSize = (c, k, big) => { const sz = aSizes(c.d, k + 1); if (!sz.length) return null; if (o.sizeMode === 'small') return sz[0]; if (big) return sz.filter((x) => x[1] <= limit * 0.2).pop() || sz[0]; return sz[0]; };
    const forcedLeaders = [];
    // 0) unités demandées
    (o.must || []).forEach((mu) => {
      for (let i = 0; i < mu.n; i++) {
        const pool = all.filter((c) => mu.test(c) && cnt(c) < cap(c) && (leaderGrp(c) || !c.air || true));
        let best = null, bv = -1; pool.forEach((c) => { const pk = pickSize(c, cnt(c), false); if (!pk || used + pk[1] > limit * 0.6) return; const v = aRaw(c, pk[0], o) / Math.pow(pk[1], 0.75); if (v > bv) { bv = v; best = [c, pk]; } });
        if (best) { const e = mk(best[0], best[1][0], best[1][1], 'must'); e.pref = [mu.label]; if (leaderGrp(best[0])) forcedLeaders.push(e); }
      }
    });
    // 1) Ligne
    const nLigne = Math.max(0, (limit >= 2000 ? 3 : limit >= 1000 ? 2 : 1) - picks.filter((e) => e.c.ligne).length);
    const ligne = troops.filter((c) => c.ligne);
    for (let i = 0; i < nLigne && ligne.length; i++) {
      let best = null, bv = -1;
      ligne.forEach((c) => { if (cnt(c) >= 1 && ligne.some((x) => cnt(x) === 0)) return; if (cnt(c) >= cap(c)) return; const pick = pickSize(c, cnt(c), o.W.horde || o.W.o > 0.6); if (!pick || used + pick[1] > troopBudget) return; const v = aRaw(c, pick[0], o) / Math.pow(pick[1], 0.75) * jit(); if (v > bv) { bv = v; best = [c, pick]; } });
      if (best) mk(best[0], best[1][0], best[1][1], 'ligne');
    }
    // 2) troupes
    for (let g = 0; g < 80; g++) {
      let best = null, bv = -1;
      troops.forEach((c) => { const k = cnt(c); if (k >= cap(c)) return; const pick = pickSize(c, k, o.sizeMode === 'big'); if (!pick || used + pick[1] > troopBudget) return; const v = aRaw(c, pick[0], o) / Math.pow(pick[1], 0.75) * jit() * Math.pow(dupPen, k); if (v > bv) { bv = v; best = [c, pick]; } });
      if (!best) break; mk(best[0], best[1][0], best[1][1], 'troop');
    }
    // 3) chefs et appuis
    const nLead = Math.max(1, Math.min(8, Math.round(limit / 500 * lf))), nSup = Math.max(1, Math.floor(nLead / 2));
    const hostsOf = (c) => picks.filter((e) => !leaderGrp(e.c) && (c.d.leads || []).includes(e.c.d.id));
    const taken = { leader: {}, support: {} }; let nl = forcedLeaders.filter((e) => !e.c.d.support).length, ns = forcedLeaders.filter((e) => e.c.d.support).length;
    const attach = (e) => { const sup = !!e.c.d.support; const hs = hostsOf(e.c).filter((h) => !(sup ? taken.support : taken.leader)[h.k]); if (hs.length) { const h = hs.sort((a, b) => b.p - a.p)[0]; e.to = h.k; (sup ? taken.support : taken.leader)[h.k] = true; } };
    forcedLeaders.forEach(attach);
    for (let g = 0; g < nLead + 2 && nl + ns < nLead && leaders.length; g++) {
      let best = null, bv = -1;
      leaders.forEach((c) => {
        const k = cnt(c); if (k >= cap(c)) return; const pick = aSizes(c.d, k + 1)[0]; if (!pick || used + pick[1] > limit) return;
        const sup = !!c.d.support; if (sup && ns >= nSup) return; if (!sup && nl >= nLead - Math.min(ns, nSup) && nl > 0) return;
        const hs = hostsOf(c).filter((h) => !(sup ? taken.support : taken.leader)[h.k]); if (picks.some((e) => !leaderGrp(e.c)) && !hs.length) return;
        const syn = hs.length ? 0.5 : 0; const v = (0.3 + aRaw(c, pick[0], o) / Math.pow(pick[1], 0.75) + syn) * jit() * Math.pow(dupPen, k);
        if (v > bv) { bv = v; best = [c, pick, sup]; }
      });
      if (!best) break;
      const e = mk(best[0], best[1][0], best[1][1], 'leader'); if (best[2]) ns++; else nl++; attach(e);
    }
    // 4) améliorations
    const maxEnh = limit <= 1000 ? 1 : limit <= 2000 ? 2 : 3; let nEnh = 0;
    if (det && (det.enh || []).length) {
      const re = AKW[(o.styles || [])[0]]; const tk = new Set();
      picks.filter((e) => canEnhChar(e.c.d) && !e.c.epic).sort((a, b) => (b.to ? 1 : 0) - (a.to ? 1 : 0)).forEach((e) => {
        if (nEnh >= maxEnh) return;
        const opts = (det.enh || []).filter((en) => !tk.has(en.e || T0(en.name)) && used + (+en.cost || 0) <= limit && Kw.ok(T0(en.text), Object.assign({}, e.c.d, { chapter: o.ch && o.ch !== 'codex' ? o.ch : '' }), 'enh'));
        if (!opts.length) return;
        const sc = (en) => (re ? (Wahap.norm(T0(en.text)).match(re) || []).length : 0) - (+en.cost || 0) / 100;
        const en = opts.sort((a, b) => sc(b) - sc(a))[0];
        tk.add(en.e || T0(en.name)); e.enh = det.id + '|' + T0(en.name); e.enhName = T0(en.name); e.enhCost = +en.cost || 0; used += e.enhCost; nEnh++;
      });
    }
    // 5) remplissage
    for (let g = 0; g < 80; g++) {
      const rem = limit - used; let best = null, bv = 0;
      if (o.sizeMode !== 'small') picks.forEach((e) => {
        if (leaderGrp(e.c)) return; const ord = picks.filter((x) => x.c === e.c).indexOf(e) + 1; const nx = aSizes(e.c.d, ord).find((x) => x[0] > e.n); if (!nx) return; const dp = nx[1] - e.p; if (dp <= 0 || dp > rem) return;
        const v = (aRaw(e.c, nx[0], o) - aRaw(e.c, e.n, o)) / Math.pow(dp, 0.75) * jit(); if (v > bv) { bv = v; best = { up: e, nx }; }
      });
      troops.forEach((c) => { const k = cnt(c); if (k >= cap(c)) return; const pick = aSizes(c.d, k + 1)[0]; if (!pick || pick[1] > rem) return; const v = aRaw(c, pick[0], o) / Math.pow(pick[1], 0.75) * jit() * Math.pow(dupPen, k); if (v > bv) { bv = v; best = { add: c, pick }; } });
      if (!best) break;
      if (best.up) { used += best.nx[1] - best.up.p; best.up.n = best.nx[0]; best.up.p = best.nx[1]; best.up.up = 1; } else mk(best.add, best.pick[0], best.pick[1], 'fill');
    }
    // 5b) équipements payants : un par unité, si les points restants le permettent
    picks.forEach((e) => { e.wg = {}; e.wgl = []; });
    for (let g = 0; g < 3; g++) picks.slice().sort(() => rnd() - 0.5).forEach((e) => {
      const d = e.c.d; if (!d.pc || !(d.pc.w || []).length || e.wgl.length >= 1) return; const rem = limit - used;
      const seen = {}; const opts = d.pc.w.map((w, j) => ({ n: w[0], p: w[1], j })).filter((w) => w.p > 0 && w.p <= rem && !seen[w.n] && (seen[w.n] = true));
      if (!opts.length || rnd() > 0.6) return;
      const w = opts.sort((a, b) => a.p - b.p)[Math.floor(rnd() * Math.min(2, opts.length))];
      e.wg[w.j] = 1; e.wgl.push({ n: w.n, p: w.p }); e.p += w.p; used += w.p;
    });
    const wl = picks.find((e) => leaderGrp(e.c) && !e.c.d.support) || picks.find((e) => leaderGrp(e.c)) || picks[0];
    const fname = (Wahap.index().factions.find((x) => x.id === o.fac) || {}).name || '';
    const sl = (o.styles || ['equilibre']).map((s) => (STYLES.find((x) => x[0] === s) || [0, s])[1]).join(' + ');
    const sum = (fn) => picks.reduce((s, e) => s + fn(e), 0);
    const shares = {}; picks.forEach((e) => { shares[e.c.grp] = (shares[e.c.grp] || 0) + e.p; });
    const why = [];
    if (det) why.push(`Détachement « ${T0(det.name)} » : ${o.det ? 'choisi par toi' : rank ? 'alternative n°' + (rank + 1) + ' pour « ' + sl + ' »' : 'le plus adapté à « ' + sl + ' » d\'après ses règles et stratagèmes'}.`);
    const lg = picks.filter((e) => e.c.ligne);
    if (lg.length) why.push(`${lg.length} unité(s) de Ligne (${Math.round(sum((e) => (e.c.ligne ? aMet(e.c.d, e.n).o : 0)))} de CO) pour tenir les objectifs.`);
    if (limit - used > 0) why.push(`Il reste ${limit - used} pts non utilisés.`);
    // prefs
    picks.forEach((e) => { e.pref = (e.pref || []).concat((o.boost || []).filter((b) => b.w >= 1 && b.test(e.c)).map((b) => b.label)); });
    const units = picks.map((e) => Object.assign({ k: e.k, id: e.c.d.id, name: T0(e.c.d.name), n: e.n, pts: e.p, to: e.to, grp: e.c.grp, support: !!e.c.d.support, enh: e.enh, enhName: e.enhName, enhCost: e.enhCost, wg: e.wg, wgl: e.wgl, warlord: e === wl }, aInfo(e, picks, o)));
    return { name: `${fname} — ${sl} ${limit} pts`, detId: det ? det.id : '', detName: det ? T0(det.name) : '—', units, total: used, limit, figs: sum((e) => e.n), oc: Math.round(sum((e) => aMet(e.c.d, e.n).o)), shares, why, warlord: wl ? wl.k : '' };
  }
  /* Pour chaque unité : rôle, raisons du choix, objectif de jeu */
  function aInfo(e, picks, o) {
    const d = e.c.d, nz = Wahap.norm, ms = d.models || [], m = ms[ms.length > 1 ? 1 : 0] || ms[0] || {}, tg = aTags(d), n = e.n, mx = o.mx;
    const rw = (d.weapons || []).filter((w) => w.type === 'ranged').sort((a, b) => aWeap(b) - aWeap(a)), mw = (d.weapons || []).filter((w) => w.type === 'melee').sort((a, b) => aWeap(b) - aWeap(a));
    const heavy = (w) => aDice(w.D) >= 3 && (Math.abs(aDice(w.AP)) >= 2 || aDice(w.S) >= 8);
    const atR = rw.slice(0, 3).some(heavy), atM = mw.slice(0, 2).some(heavy);
    const antiInf = rw.slice(0, 3).some((w) => (aDice(w.A) >= 3 && aDice(w.D) <= 1.5) || /explosion|torrent/.test(nz(w.ab || '')));
    const t = aMet(d, n), rN = t.r / mx.r, mN = t.m / mx.m, dN = t.d / mx.d;
    const lead = e.c.grp === 'Chefs' || e.c.grp === 'Appuis'; const host = e.to ? picks.find((x) => x.k === e.to) : null;
    const wdesc = (w) => `${T0(w.name)} (${/^\d/.test(w.range || '') ? w.range + ', ' : ''}A${w.A} F${w.S} PA${w.AP} D:${w.D})`;
    let key = 'poly', role = 'Polyvalent';
    if (lead) { key = 'lead'; role = e.c.d.support ? 'Appui' : e.c.epic ? 'Héros épique' : 'Chef'; }
    else if (e.c.ligne) { key = 'obj'; role = 'Tenir les objectifs'; }
    else if (tg.ds) { key = 'ds'; role = 'Frappe en profondeur'; }
    else if (tg.sc || tg.inf) { key = 'scout'; role = 'Avant-garde / infiltration'; }
    else if (e.c.veh && atR) { key = 'at'; role = 'Chasseur de blindés'; }
    else if (atR && rN >= mN) { key = 'at'; role = 'Tir anti-char'; }
    else if (rN >= 0.15 && rN > mN * 1.2) { key = antiInf ? 'ai' : 'tir'; role = antiInf ? 'Tir anti-infanterie' : 'Tir polyvalent'; }
    else if (mN >= 0.15 && mN > rN * 1.2) { key = 'cac'; role = e.c.veh ? 'Briseur de ligne' : 'Combat rapproché'; }
    else if (dN >= 0.45) { key = 'tank'; role = 'Encaisseur'; }
    const oc = aNum(m.OC);
    const goals = {
      obj: `Reste sur ou près d'un objectif de ta moitié de table et ne le lâche que pour le sécuriser ou en reprendre un. ${oc ? 'CO ' + oc + ' par figurine, ' + Math.round(t.o) + ' pour l\'unité.' : ''} Garde-la à couvert : en terrain dense, l'infanterie est cachée (visible à 15" seulement) tant qu'elle ne tire pas.`,
      ds: `Garde-la en réserves stratégiques : elle arrive par mouvement d’arrivée (dès le round 2, à plus de 8" des ennemis) pour prendre un objectif adverse ou frapper l'arrière d'une unité de tir.`,
      scout: `Déploie-la en avant (Éclaireurs / Infiltrateurs) pour poser un objectif en premier ou gêner l'avance adverse.`,
      at: `Cible prioritaire : véhicules et monstres ennemis. ${rw[0] ? 'Arme clé : ' + wdesc(rw[0]) + '.' : ''} Tire dès le tour 1 depuis un couvert et reste hors de portée de charge.`,
      ai: `Nettoie les unités d'infanterie nombreuses et les unités qui tiennent un objectif. ${rw[0] ? 'Arme clé : ' + wdesc(rw[0]) + '.' : ''} Avance avec le milieu de table pour couvrir les objectifs.`,
      tir: `Appuie le reste de l'armée en tirant sur la menace la plus proche. ${rw[0] ? 'Arme clé : ' + wdesc(rw[0]) + '.' : ''} Reste à couvert (le couvert coûte −1 à la touche à l'adversaire).`,
      cac: `Avance à couvert, puis charge au tour 2 (une unité qui a Avancé ne peut pas charger) : après une charge elle a Combat en Premier. ${mw[0] ? 'Arme clé : ' + wdesc(mw[0]) + '.' : ''} Vise des unités déjà affaiblies par ton tir.`,
      tank: `Avance en tête pour absorber les tirs adverses et protéger les unités derrière elle ; sa résistance (${aNum(m.W)} PV, E${aNum(m.T)}, sauvegarde ${m.Sv || '?'}) lui permet de tenir un objectif central.`,
      poly: `Unité de remplissage : adapte-la à la situation (tir ou mêlée selon la cible) et garde-la près d'un objectif.`,
      lead: host ? `Rejoint ${host.c.d.name ? T0(host.c.d.name) : 'son escouade'} pour la faire profiter de ses aptitudes${(d.abilities || []).length ? ' (' + (d.abilities || []).filter((a) => a.type !== 'Core' && a.type !== 'Faction').slice(0, 2).map((a) => T0(a.name)).join(', ') + ')' : ''}. Reste dans l'unité : seul, il serait une cible facile.` : `Sans escouade à rejoindre dans cette liste : garde-le derrière tes lignes et utilise ses aptitudes (${(d.abilities || []).slice(0, 2).map((a) => T0(a.name)).join(', ') || 'voir la fiche'}) en soutien.`
    };
    if (e.c.epic) goals.lead += ' Héros épique : unique, protège-le.';
    const why = [];
    if (e.origin === 'must') why.push('Tu l\'as demandé dans tes préférences.');
    (e.pref || []).filter((x) => e.origin !== 'must' || true).slice(0, 2).forEach((x) => { if (e.origin !== 'must') why.push('Correspond à ta préférence : ' + x + '.'); });
    if (e.origin === 'ligne') why.push('Unité de Ligne : nécessaire pour disposer d\'assez de CO sur les objectifs.');
    if (lead) why.push(host ? 'Se attache à une unité de ta liste, ce qui multiplie sa valeur.' : 'Chef retenu pour son efficacité par point.');
    const sl = (o.styles || []).map((s) => (STYLES.find((x) => x[0] === s) || [0, s])[1]);
    if (!lead) {
      if (key === 'at' || key === 'tir' || key === 'ai') why.push(`Bonne puissance de tir pour son prix (${e.p} pts)${sl.length ? ', cohérente avec le style « ' + sl.join(' + ') + ' »' : ''}.`);
      else if (key === 'cac') why.push(`Bonne puissance au corps à corps pour son prix (${e.p} pts)${sl.length ? ', cohérente avec le style « ' + sl.join(' + ') + ' »' : ''}.`);
      else if (key === 'tank') why.push('Solide pour son prix : elle protège le reste de la liste.');
      else if (key === 'ds' || key === 'scout') why.push('Apporte de la mobilité et de la souplesse de déploiement.');
      else if (e.origin === 'troop' || e.origin === 'fill') why.push(`Bon rapport puissance/points parmi les unités disponibles (${e.p} pts).`);
    }
    if (e.up) why.push(`Agrandie à ${e.n} figurines pour utiliser les points restants.`);
    if (e.origin === 'fill' && !e.up) why.push('Ajoutée en fin de composition pour dépenser les points restants.');
    if (e.enhName) why.push(`Porte l'amélioration « ${e.enhName} » (+${e.enhCost} pts).`);
    return { role, key, why, goal: goals[key], stats: `M ${m.M || '?'} · E ${m.T || '?'} · Sv ${m.Sv || '?'}${m.inv ? ' (' + m.inv + '++)' : ''} · PV ${m.W || '?'} · CO ${m.OC || '-'}`, wr: rw[0] ? wdesc(rw[0]) : '', wm: mw[0] ? wdesc(mw[0]) : '' };
  }
  const asKwChips = (f) => {
    const kc = {}; f.units.filter((d) => chOkUnit(d, AS.ch, AS.fac)).forEach((d) => new Set(kwShow(d)).forEach((k) => { kc[k] = (kc[k] || 0) + 1; }));
    const q = Wahap.norm(AS.q || ''); let l = Object.entries(kc).filter((x) => !q || Wahap.norm(x[0]).includes(q));
    l.sort((a, b) => ((AS.kws[b[0]] ? 1000 : 0) + b[1]) - ((AS.kws[a[0]] ? 1000 : 0) + a[1]));
    return l.slice(0, 36).map(([k, n]) => `<button type="button" class="chip${AS.kws[k] > 0 ? ' on' : ''}${AS.kws[k] < 0 ? ' no' : ''}" data-act="asKw" data-val="${esc(k)}">${AS.kws[k] > 0 ? '✓ ' : AS.kws[k] < 0 ? '✗ ' : ''}${esc(k)} <small>${n}</small></button>`).join('') || '<span class="muted">Aucun mot-clé.</span>';
  };
  function viewAssist() {
    let h = backLists() + '<h1>Assistant</h1>';
    const ix = Wahap.index();
    if (!ix) {
      if (!AS.load) { AS.load = true; Wahap.ready().then(() => { AS.load = false; render(); }).catch((e) => { AS.load = false; AS.err = e.message; render(); }); }
      return h + `<div class="card">${AS.err ? '<div class="warn">' + esc(AS.err) + '</div>' : '<p class="muted">Chargement de la base…</p>'}</div>`;
    }
    const f = AS.fac ? Wahap.cached(AS.fac) : null;
    if (AS.fac && !f && !AS.load) { AS.load = true; Wahap.faction(AS.fac).then(() => { AS.load = false; render(); }).catch(() => { AS.load = false; AS.err = 'Faction introuvable.'; render(); }); }
    const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
    const sel2 = (k, arr) => `<select data-af="${k}">${arr.map((x) => opt(x[0], x[1], AS[k] === x[0])).join('')}</select>`;
    h += `<div class="card"><p class="muted" style="margin-top:0">Décris ce que tu veux : l'assistant compose 3 listes avec les données de l'appli (points, chapitre, détachement, chefs, améliorations) et explique chaque choix. Aucune IA générative : des règles de composition, tu gardes la main dans Creator.</p>
      <label>Faction</label><select data-af="fac"><option value="">— choisir —</option>${abc(ix.factions, (x) => x.name).map((x) => opt(x.id, x.name, x.id === AS.fac)).join('')}</select>`;
    if (AS.fac && chList(AS.fac)) h += `<label style="margin-top:8px">Chapitre</label><select data-af="ch">${opt('', '— tous les chapitres —', !AS.ch)}${opt('codex', 'Chapitre générique (Codex)', AS.ch === 'codex')}${chList(AS.fac).map((c) => opt(c[0], c[1], AS.ch === c[0])).join('')}</select>`;
    h += `<div class="row" style="margin-top:8px"><div style="flex:1"><label>Format</label><select data-af="fmt">${FORMATS.map((x) => opt(x[0], x[1], x[0] === AS.fmt)).join('')}</select></div><div style="width:110px"><label>Limite (pts)</label><input type="number" inputmode="numeric" data-af="limit" value="${AS.limit || ''}"></div></div>
      <label style="margin-top:8px">Style de jeu (plusieurs possibles)</label><div class="chips">${STYLES.map(([k, l]) => `<button type="button" class="chip${(AS.styles || []).includes(k) ? ' on' : ''}" data-act="asStyle" data-val="${k}">${l}</button>`).join('')}</div>
      <label style="margin-top:10px">Tes préférences, en français libre</label><textarea data-af="free" placeholder="ex : beaucoup de Terminators, au moins 2 Dreadnought, avec un Apothicaire, sans aérodynes, pas de Lieutenant, peu de chefs" style="min-height:70px">${esc(AS.free || '')}</textarea>
      <div class="muted">Mots reconnus : <i>sans / pas de</i> (exclure), <i>beaucoup de / plus de</i> (favoriser), <i>peu de</i> (limiter), <i>2 …</i> ou <i>avec …</i> (inclure), un nom d'unité, un mot-clé, un style (tir, corps à corps, objectifs…).</div>`;
    if (f) {
      h += `<label style="margin-top:10px">Mots-clés : touche une fois pour privilégier ✓, deux fois pour exclure ✗</label><input type="search" id="asq" placeholder="Filtrer les mots-clés…" value="${esc(AS.q || '')}" autocomplete="off"><div class="chips" id="askw" style="margin-top:6px">${asKwChips(f)}</div>`;
      const dets = f.detachments.filter((d) => chOkDet(d, AS.ch, AS.fac));
      h += `<label style="margin-top:10px">Détachement</label><select data-af="det">${opt('', '— laisser l\'assistant choisir —', !AS.det)}${abc(dets, (d) => T0(d.name)).map((d) => opt(d.id, T0(d.name), d.id === AS.det)).join('')}</select>`;
    } else if (AS.fac) h += '<p class="muted">Chargement des données de la faction…</p>';
    h += `<details style="margin-top:10px"><summary>Réglages avancés</summary><div class="grid g2">
      <div><label>Chefs</label>${sel2('leaders', [['few', 'Peu'], ['normal', 'Normal'], ['many', 'Beaucoup']])}</div>
      <div><label>Taille des escouades</label>${sel2('sizeMode', [['small', 'Petites'], ['auto', 'Auto'], ['big', 'Grandes']])}</div>
      <div><label>Doublons</label>${sel2('dups', [['low', 'Peu (variété)'], ['ok', 'Autorisés']])}</div>
      <div><label>Héros épiques</label>${sel2('epic', [['oui', 'Oui'], ['non', 'Non']])}</div>
      <div><label>Aérodynes</label>${sel2('air', [['non', 'Non'], ['oui', 'Oui']])}</div></div></details>`;
    h += `<div class="row" style="margin-top:12px"><button class="btn grow" data-act="asRun" ${f ? '' : 'disabled'}>🧭 Proposer 3 listes</button>${AS.res.length ? '<button class="btn ghost" data-act="asMore">🎲 Autres</button>' : ''}</div>${AS.err ? '<div class="warn" style="margin-top:8px">' + esc(AS.err) + '</div>' : ''}</div>`;
    if (AS.res.length && (AS.parsed.notes.length || AS.parsed.unknown.length)) h += `<div class="card"><h2>Ce que j'ai compris</h2><ul class="fxlist">${AS.parsed.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${AS.parsed.unknown.length ? `<div class="warn">Non compris (ignoré) : ${AS.parsed.unknown.map(esc).join(' · ')}</div>` : ''}</div>`;
    if (AS.res.length) h += `<div class="row" style="margin:0 0 8px"><button class="btn small ghost" data-act="asExpand">${AS.expand ? '▴ Replier les explications' : '▾ Déplier les explications'}</button></div>`;
    AS.res.forEach((p, i) => {
      const L = 'ABC'[i]; const fc = AS.fac ? Wahap.cached(AS.fac) : null; const dOf = (id) => fc && fc.units.find((x) => x.id === id);
      const wrow = (w, key) => `<li>${key ? '★ ' : ''}<b>${wt(w.name)}</b>${w.ab ? ' <span class="muted">[' + esc(w.ab) + ']</span>' : ''} — ${esc(w.range)} · A${esc(w.A)} · ${esc(w.skill)} · F${esc(w.S)} · PA${esc(w.AP)} · D:${esc(w.D)}</li>`;
      const det = fc && p.detId ? fc.detachments.find((x) => x.id === p.detId) : null;
      const tot = p.units.reduce((s, u) => s + u.pts, 0) || 1;
      const row = (u, ind) => `<details class="unit-item" style="${ind ? 'margin-left:18px' : ''}" ${AS.expand ? 'open' : ''}><summary style="color:inherit"><span>${ind ? '↳ ' : ''}${u.warlord ? '👑 ' : ''}<b>${esc(u.name)}</b> <span class="muted">(${u.n}) · ${u.pts + u.enhCost} pts</span></span> <span class="tag">${esc(u.role)}</span></summary>
        <div class="muted" style="margin:4px 0">${esc(u.stats)}${u.wr ? '<br>Tir : ' + esc(u.wr) : ''}${u.wm ? '<br>Mêlée : ' + esc(u.wm) : ''}${u.enhName ? '<br>✦ ' + esc(u.enhName) + ' (+' + u.enhCost + ' pts)' : ''}</div>
        ${(() => { const d = dOf(u.id); if (!d) return ''; const ws = d.weapons || []; const tw = (t) => ws.filter((w) => w.type === t).sort((a, b) => aWeap(b) - aWeap(a)); const key = new Set([].concat(tw('ranged').slice(0, 2), tw('melee').slice(0, 1)));
          const en = u.enhName && det ? (det.enh || []).find((x) => T0(x.name) === u.enhName) : null;
          return `${d.loadout ? '<div style="font-size:.9rem;margin:4px 0"><b>Équipement de base</b><div class="muted">' + wt(d.loadout) + '</div></div>' : ''}
          ${(u.wgl || []).length ? '<div style="font-size:.9rem;margin:4px 0"><b>Options choisies</b><ul class="fxlist" style="margin:2px 0">' + u.wgl.map((x) => '<li>' + wt(x.n) + ' <span class="muted">+' + x.p + ' pts</span></li>').join('') + '</ul></div>' : ''}
          ${ws.length ? '<details class="note"><summary><b>Armes (' + ws.length + ')</b> <span class="muted">★ = utilisées en priorité</span></summary><ul class="fxlist">' + ws.map((w) => wrow(w, key.has(w))).join('') + '</ul></details>' : ''}
          ${(d.abilities || []).length ? '<details class="note"><summary><b>Règles et aptitudes (' + d.abilities.length + ')</b></summary>' + d.abilities.map((a) => '<details class="note"><summary><b>' + (wt(a.name) || esc(a.type)) + '</b>' + (a.param ? ' ' + esc(a.param) : '') + ' <span class="muted">' + esc(abType(a.type)) + '</span></summary><div>' + wt(a.text) + '</div></details>').join('') + '</details>' : ''}
          ${en ? '<details class="note"><summary><b>✦ ' + wt(en.name) + '</b> · ' + esc(en.cost) + ' pts</summary><div>' + wt(en.text) + '</div></details>' : ''}`; })()}
        <div style="font-size:.9rem"><b>Pourquoi ce choix</b><ul class="fxlist" style="margin:2px 0 6px">${u.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><b>Objectif de jeu</b><div style="margin-top:2px">${esc(u.goal)}</div></div></details>`;
      const top = p.units.filter((u) => !u.to);
      h += `<div class="card"><div class="row sp"><h2 style="margin:0">Proposition ${L}</h2><b ${p.total > p.limit ? 'style="color:#e5484d"' : ''}>${p.total} / ${p.limit} pts</b></div>
        <div class="muted">${esc(p.detName)} · ${p.units.length} unités · ${p.figs} figurines · CO ${p.oc} · ${Object.entries(p.shares).map(([g, v]) => esc(g) + ' ' + Math.round(100 * v / tot) + ' %').join(' · ')}</div>
        <ul class="fxlist" style="margin-top:8px">${p.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
        ${det ? `<details class="note"><summary><b>Règles du détachement</b> · ${(det.strats || []).length} stratagèmes</summary>${(det.abilities || []).map((a) => `<details class="note"><summary><b>${wt(a.name)}</b></summary><div>${wt(a.text)}</div></details>`).join('')}${(det.strats || []).map((a) => `<details class="note"><summary>${wt(a.name)} <span class="muted">· ${esc(a.cp)} PC</span></summary><div>${wt(a.text)}</div></details>`).join('')}</details>` : ''}
        ${top.map((u) => row(u, false) + p.units.filter((x) => x.to === u.k).map((x) => row(x, true)).join('')).join('')}
        <div class="row" style="margin-top:10px"><button class="btn small" data-act="asOpen" data-val="${i}">✏️ Ouvrir dans Creator</button><button class="btn small ghost" data-act="asCreate" data-val="${i}">✅ Créer l'armée</button></div></div>`;
    });
    if (AS.res.length) h += '<p class="muted">Estimations heuristiques (puissance calculée d\'après les profils). Les points viennent de la base ; les limites de composition sont simplifiées (2 exemplaires par fiche par défaut, 3 en « Doublons autorisés », 4 à 6 pour la Ligne, 1 pour les Héros épiques) : vérifie la liste dans Creator.</p>';
    return h;
  }
  function asRunOpts(f) {
    const base = { fac: AS.fac, ch: AS.ch, limit: AS.limit || 1000, styles: (AS.styles || []).slice(), det: AS.det, leaders: AS.leaders, sizeMode: AS.sizeMode, dups: AS.dups, epic: AS.epic, air: AS.air };
    const P = aParse(AS.free, f, base);
    base.styles = Array.from(new Set(base.styles.concat(P.styles))); if (!base.styles.length) base.styles = ['equilibre'];
    base.avoid = P.avoid; base.must = P.must; base.excl = P.excl.slice(); base.boost = P.boost.slice();
    if (P.flags.air) base.air = P.flags.air; if (P.flags.epic) base.epic = P.flags.epic; if (P.flags.leaders) base.leaders = P.flags.leaders;
    base.kwPref = [];
    Object.entries(AS.kws || {}).forEach(([k, v]) => { const nk = Wahap.norm(k); const test = (c) => kwShow(c.d).some((x) => Wahap.norm(x) === nk); if (v > 0) { base.boost.push({ test, w: 1.8, label: 'mot-clé « ' + k + ' »' }); base.kwPref.push(k); } else if (v < 0) base.excl.push({ test }); });
    P.notes.push(...Object.entries(AS.kws || {}).filter(([, v]) => v).map(([k, v]) => (v > 0 ? 'Privilégier' : 'Exclure') + ' le mot-clé « ' + k + ' »'));
    AS.parsed = { notes: P.notes, unknown: P.unknown }; return base;
  }
  function asLoadB(i) {
    const p = AS.res[i]; if (!p) return false;
    Object.assign(B, bdef(), { fac: AS.fac, ch: AS.ch, fmt: AS.fmt, limit: AS.limit, name: p.name, dets: p.detId ? [p.detId] : [], units: p.units.map((u) => ({ k: u.k, id: u.id, models: u.n, pts: 0, wg: Object.assign({}, u.wg || {}), to: u.to || '', enh: u.enh || '', woff: [], aoff: [] })), warlord: p.warlord, cm: 'build', editId: '' });
    bsave(); return true;
  }

  /* ---- Onglet Règles (11e) ---- */
  const RS = { q: '', open: {} };
  const rnorm = Txt.plain;
  function rBody(lines, terms) {
    const seg = (t) => { if (!terms.length) return esc(t); const np = rnorm(t); const rg = []; terms.forEach((w) => { let i = 0; while ((i = np.indexOf(w, i)) >= 0) { rg.push([i, i + w.length]); i += w.length; } }); if (!rg.length || np.length !== t.length) return esc(t); rg.sort((x, y) => x[0] - y[0]); const m = []; rg.forEach((r) => { const l = m[m.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else m.push(r.slice()); }); let o = '', p = 0; m.forEach((r) => { o += esc(t.slice(p, r[0])) + '<mark>' + esc(t.slice(r[0], r[1])) + '</mark>'; p = r[1]; }); return o + esc(t.slice(p)); };
    const mark = (t) => String(t).split(/(\[[^\]]+\])/).map((x) => (/^\[[^\]]+\]$/.test(x) ? '<b>' + seg(x) + '</b>' : seg(x))).join('');
    let h = '', ul = false, tb = false;
    const close = () => { if (ul) { h += '</ul>'; ul = false; } if (tb) { h += '</tbody></table>'; tb = false; } };
    lines.forEach((l) => {
      if (l.startsWith('- ')) { if (tb) close(); if (!ul) { h += '<ul class="fxlist">'; ul = true; } h += '<li>' + mark(l.slice(2)) + '</li>'; }
      else if (l.startsWith('| ')) { if (ul) close(); const c = l.replace(/^\|\s*|\s*\|$/g, '').split(/\s*\|\s*/); if (!tb) { h += '<table class="rtab"><tbody>'; tb = true; h += '<tr>' + c.map((x) => '<th>' + mark(x) + '</th>').join('') + '</tr>'; } else h += '<tr>' + c.map((x) => '<td>' + mark(x) + '</td>').join('') + '</tr>'; }
      else if (l.startsWith('## ')) { close(); h += '<h4>' + mark(l.slice(3)) + '</h4>'; }
      else if (l.startsWith('! ')) { close(); h += '<p class="rfaq">💡 ' + mark(l.slice(2)) + '</p>'; }
      else { close(); h += '<p>' + mark(l) + '</p>'; }
    });
    close(); return h;
  }
  const rchBody = (c) => c.s.map((x) => `<div class="rsec" id="r${esc(x.n.replace(/\./g, '_'))}"><h3><span class="rn">${esc(x.n)}</span> ${esc(x.t)}</h3>${rBody(x.p, [])}</div>`).join('');
  function rulesResults() {
    const R = rulesSrc();
    const terms = rnorm(RS.q).split(/\s+/).filter((w) => w.length > 1 || /^\d$/.test(w));
    if (!terms.length) {
      let h = '', g = '';
      R.forEach((c, ci) => {
        if (c.g !== g) { g = c.g; h += `<div class="rgrp">${esc(g)}</div>`; }
        const id = 'c' + c.n; const op = RS.open[id];
        /* rendu allégé : le contenu d'un chapitre n'est construit que s'il est ouvert (sinon à l'ouverture, voir rchBody) */
        h += `<details class="rch" data-rid="${id}" data-ci="${ci}" ${op ? 'open' : ''}><summary><span class="rn">${esc(c.n)}</span> ${esc(c.t)}</summary>${op ? rchBody(c) : ''}</details>`;
      });
      return h || '<p class="muted">Aucune règle chargée.</p>';
    }
    const hits = [];
    R.forEach((c) => c.s.forEach((x) => {
      const head = rnorm(c.n + ' ' + c.t + ' ' + x.n + ' ' + x.t), body = rnorm(x.p.join(' '));
      const all = head + ' ' + body;
      if (terms.every((w) => all.includes(w))) hits.push({ c, x, score: terms.reduce((a, w) => a + (head.includes(w) ? 3 : 0) + (body.split(w).length - 1), 0) });
    }));
    hits.sort((a, b) => b.score - a.score);
    if (!hits.length) return S.lang === 'en' ? '<p class="muted">No rule matches. Try a single word (e.g. "cover", "coherency", "Hazardous").</p>' : '<p class="muted">Aucune règle ne correspond. Essaie un seul mot (ex. « couvert », « cohésion », « Dangereux »).</p>';
    return `<p class="muted">${hits.length} ${S.lang === 'en' ? 'section(s) found' : 'section(s) trouvée(s)'}</p>` + hits.map(({ c, x }) => `<div class="card rsec"><div class="muted" style="font-size:.78rem">${esc(c.n)} · ${esc(c.t)}</div><h3><span class="rn">${esc(x.n)}</span> ${esc(x.t)}</h3>${rBody(x.p, terms)}</div>`).join('');
  }
  let rulesEnLoading = false;
  function rulesSrc() {
    if (S.lang === 'en') {
      if (typeof RULES11_EN !== 'undefined') return RULES11_EN;
      if (!rulesEnLoading) { rulesEnLoading = true; const sc = document.createElement('script'); sc.src = 'rules11en.js?v=' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : ''); sc.onload = () => { rulesEnLoading = false; render(); }; sc.onerror = () => { rulesEnLoading = false; }; document.head.appendChild(sc); }
    }
    if (typeof RULES11 === 'undefined') { lazy('RULES11').then(() => render()).catch(() => {}); return []; }
    return RULES11 || [];
  }
  function viewRules() {
    const R = rulesSrc();
    if (S.lang === 'en') return `${hd('Rules')}${rulesSeg()}<div class="card"><input type="search" id="rq" placeholder="Search a rule: cover, charge, Hazardous, coherency…" value="${esc(RS.q)}" autocomplete="off"></div><div id="rres">${rulesResults()}</div>`;
    return `${hd('Règles')}${rulesSeg()}<div class="card"><input type="search" id="rq" placeholder="Chercher une règle : couvert, charge, À risque, cohésion…" value="${esc(RS.q)}" autocomplete="off"></div><div id="rres">${rulesResults()}</div>`;
  }

  /* ----- Export Tabletop Simulator (tts-export.js) ----- */
  var TT = { id: '', busy: false, errs: null, warns: [], json: '', name: '', units: 0, err: '', msg: '' };
  var FB = { counts: null, cLoad: false, kind: 'bug', msg: '', contact: '', busy: false, ok: '', err: '' };
  function viewInfo() {
    const rel = (typeof APP_RELEASES !== 'undefined' && APP_RELEASES) || [];
    const last = rel[0];
    const ver = `<div class="card"><h2>Version ${esc(typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?')}</h2>${last ? `<div class="muted">Notes de version · ${esc(last.date || '')}</div><ul class="fxlist">${last.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<button class="btn small ghost" style="margin:8px 0" data-act="forceUpdate">🔄 Forcer la mise à jour</button>${rel.length > 1 ? `<details><summary>Versions précédentes</summary>${rel.slice(1).map((r) => `<h3>${esc(r.v)} · ${esc(r.date || '')}</h3><ul class="fxlist">${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`).join('')}</details>` : ''}</div>`;
    if (!FB.counts && !FB.cLoad) { FB.cLoad = true; syReq('/rest/v1/rpc/feedback_counts', { method: 'POST', body: '{}' }).then((r) => { if (r && typeof r.bug === 'number') FB.counts = r; FB.cLoad = false; if (S.tab === 'info') render(); }).catch(() => { setTimeout(() => { FB.cLoad = false; }, 30000); }); }
    return `<h1>Infos</h1>${ver}<div class="card"><h2>Signaler une anomalie / proposer une idée</h2>
        <p class="muted" style="margin-top:0">Un bug, une règle mal calculée, une idée d'amélioration ? Dis-le ici : le message est envoyé au créateur de l'appli. Ne mets aucune information personnelle.</p>
        <div class="seg" style="margin-bottom:8px"><button type="button" class="${FB.kind === 'bug' ? 'on' : ''}" data-act="fbKind" data-val="bug">🐞 Anomalie${FB.counts ? ' (' + FB.counts.bug + ')' : ''}</button><button type="button" class="${FB.kind === 'idee' ? 'on' : ''}" data-act="fbKind" data-val="idee">💡 Idée${FB.counts ? ' (' + FB.counts.idee + ')' : ''}</button></div>
        <label>${FB.kind === 'bug' ? 'Que s\'est-il passé ? (unité, phase, règle concernée…)' : 'Ton idée'}</label><textarea id="fbMsg" maxlength="2000" placeholder="${FB.kind === 'bug' ? 'Ex. : avec les Intercessors, la touche létale n\'est pas comptée…' : 'Ex. : pouvoir exporter la liste en PDF…'}">${esc(FB.msg)}</textarea>
        <label>Contact (facultatif, pour te répondre)</label><input type="text" id="fbContact" maxlength="200" placeholder="email ou pseudo" value="${esc(FB.contact)}">
        <button class="btn" style="margin-top:8px" data-act="fbSend" ${FB.busy ? 'disabled' : ''}>${FB.busy ? 'Envoi…' : 'Envoyer'}</button>
        ${FB.ok ? `<div class="note" style="margin-top:8px">${esc(FB.ok)}</div>` : ''}${FB.err ? `<div class="warn" style="margin-top:8px">${esc(FB.err)}</div>` : ''}</div>
      <div class="card"><h2>Données</h2><button class="btn danger" data-act="resetAll">Tout effacer</button></div>`;
  }

  /* ----- Compte en ligne + synchronisation entre appareils (Supabase, fusion à trois voies) ----- */
  var SY = { busy: false, msg: '', err: '', timer: null, applying: false, mode: 'login', chg: false };
  const SKEY = 'noobammer.sync.v2';
  const cloud = () => (window.NH_CLOUD && NH_CLOUD.url && NH_CLOUD.key ? { url: NH_CLOUD.url.replace(/\/+$/, ''), key: NH_CLOUD.key } : null);
  const syCfg = () => { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } };
  const sySet = (c) => { try { if (c) localStorage.setItem(SKEY, JSON.stringify(c)); else localStorage.removeItem(SKEY); } catch (e) { /* ignoré */ } };
  /* empreinte indépendante de l'ordre des clés (le serveur jsonb les réordonne : sinon une suppression locale était prise pour une modification distante et l'élément revenait) */
  const syCanon = (o) => (Array.isArray(o) ? '[' + o.map(syCanon).join(',') + ']' : o && typeof o === 'object' ? '{' + Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => JSON.stringify(k) + ':' + syCanon(o[k])).join(',') + '}' : JSON.stringify(o));
  const syHash = (o) => { const s = syCanon(o); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h) + ':' + s.length; };
  const syErr = (j, st) => {
    const m = String((j && (j.msg || j.error_description || j.message || j.error)) || '');
    if (/invalid login/i.test(m)) return 'Email ou mot de passe incorrect.';
    if (/already registered|already been registered/i.test(m)) return 'Un compte existe déjà avec cet email.';
    if (/email not confirmed/i.test(m)) return 'Confirme ton email (lien reçu par mail), puis connecte-toi.';
    if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return 'Mot de passe trop court (6 caractères minimum).';
    if (/database error saving/i.test(m)) return 'Pseudo déjà pris ou invalide.';
    if (/rate limit|too many/i.test(m)) return 'Trop de tentatives, réessaie dans un instant.';
    if (/pseudo|profiles/i.test(m) && /(unique|duplicate)/i.test(m)) return 'Ce pseudo est déjà pris.';
    return m || ('Erreur ' + st + '.');
  };
  async function syReq(path, opt, token) {
    const c = cloud(); if (!c) throw new Error('Compte en ligne non configuré.');
    const o = opt || {}; const headers = Object.assign({ apikey: c.key, Authorization: 'Bearer ' + (token || c.key) }, o.body ? { 'Content-Type': 'application/json' } : {}, o.headers || {});
    let r; try { r = await fetch(c.url + path, Object.assign({}, o, { headers })); } catch (e) { throw new Error('Hors ligne ou serveur inaccessible.'); }
    let j = null; try { j = await r.json(); } catch (e) { /* corps vide */ }
    if (!r.ok) { const er = new Error(syErr(j, r.status)); er.status = r.status; throw er; }
    return j;
  }
  const sySession = (j, prev) => ({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user.id, email: j.user.email, pseudo: ((j.user.user_metadata || {}).pseudo) || (prev && prev.pseudo) || '' });
  async function syToken(cfg) {
    if (cfg.s.exp - Date.now() > 60000) return cfg.s.access;
    try { const j = await syReq('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: cfg.s.refresh }) }); cfg.s = sySession(j, cfg.s); sySet(cfg); return cfg.s.access; }
    catch (e) { if (e.status >= 400 && e.status < 500) { cfg.s = null; sySet(Object.assign({}, cfg, { s: null })); throw new Error('Session expirée : reconnecte-toi.'); } throw e; }
  }
  function syLocal() {
    const armies = {}; libArmies().forEach((a) => { armies[a.id] = { army: a, rules: S.armyRules[a.id] || [], strats: S.customStrats.filter((s) => s.armyId === a.id) }; });
    const games = {}; readGames().forEach((g) => { games[g.id] = g; });
    return { v: 1, armies, games };
  }
  /* Fusion à trois voies par élément : local / distant / dernier état synchronisé (base) */
  function syMerge(L, R, base, seen) {
    seen = seen || { armies: {}, games: {} };
    const out = { v: 1, armies: {}, games: {} }; let conflicts = 0;
    ['armies', 'games'].forEach((k) => {
      const ids = Array.from(new Set(Object.keys(L[k] || {}).concat(Object.keys(R[k] || {}), Object.keys(base[k] || {}))));
      ids.forEach((id) => {
        const l = (L[k] || {})[id], r = (R[k] || {})[id], b = (base[k] || {})[id];
        const hl = l ? syHash(l) : null, hr = r ? syHash(r) : null;
        let pick;
        if (hl === hr) pick = l;
        else if (hl === b) pick = r;
        else if (hr === b) pick = l;
        else if (l && r && ((seen[k] || {})[id] || []).includes(hr)) pick = l; /* le distant est une ancienne version que cet appareil a lui-même envoyée : pas un vrai conflit */
        else if (!l) pick = r;
        else if (!r) pick = l;
        else if (k === 'games') pick = (l.at || 0) >= (r.at || 0) ? l : r;
        else {
          pick = l; conflicts++;
          const c = JSON.parse(JSON.stringify(r)); const nid = uid(); c.army.id = nid; c.army.name = c.army.name || 'Armée'; c.strats.forEach((s) => { s.armyId = nid; s.id = 'c_' + uid(); });
          out.armies[nid] = c;
        }
        if (pick) out[k][id] = pick;
      });
    });
    out.conflicts = conflicts; return out;
  }
  function syApply(m) {
    const ids = new Set(Object.keys(m.armies)); const old = libArmies();
    const order = old.filter((a) => ids.has(a.id)).map((a) => a.id).concat(Object.keys(m.armies).filter((id) => !old.some((a) => a.id === id)));
    S.armies = S.armies.filter((a) => a.gameOf).concat(order.map((id) => m.armies[id].army));
    const lib = new Set(old.map((a) => a.id).concat(order));
    lib.forEach((id) => { delete S.armyRules[id]; });
    S.customStrats = S.customStrats.filter((s) => !lib.has(s.armyId));
    order.forEach((id) => { const e = m.armies[id]; if (e.rules && e.rules.length) S.armyRules[id] = e.rules; (e.strats || []).forEach((s) => S.customStrats.push(s)); });
    const cur = S.gameId; const gl = readGames(); const keep = {};
    Object.keys(m.games).forEach((id) => { keep[id] = (id === cur && gl.find((g) => g.id === id)) || m.games[id]; });
    if (cur && !keep[cur]) { const g = gl.find((x) => x.id === cur); if (g) keep[cur] = g; }
    writeGames(Object.keys(keep).map((id) => keep[id]).sort((a, b) => (b.at || 0) - (a.at || 0)));
    if (!S.armies.some((a) => a.id === S.armyId && !a.gameOf)) restoreLib();
  }
  async function syncRun(manual) {
    const cfg = syCfg(); if (!cfg || !cfg.s || SY.busy || !cloud()) return;
    SY.busy = true; if (manual) { SY.err = ''; SY.msg = 'Synchronisation…'; render(); }
    try {
      const tok = await syToken(cfg);
      const rows = await syReq('/rest/v1/sync_docs?select=doc&user_id=eq.' + cfg.s.uid, {}, tok);
      const remote = (rows && rows[0] && rows[0].doc) || { v: 1, armies: {}, games: {} };
      remote.armies = remote.armies || {}; remote.games = remote.games || {};
      const L = syLocal();
      if (cfg.hv !== 2) { /* anciennes empreintes (autre méthode de calcul) : listes → base vide ; batailles → base = état distant, pour qu'une suppression locale soit bien prise en compte */ cfg.base = { armies: {}, games: {} }; Object.keys(remote.games).forEach((i) => { cfg.base.games[i] = syHash(remote.games[i]); }); cfg.seen = { armies: {}, games: {} }; }
      const base = cfg.base || { armies: {}, games: {} };
      let m = syMerge(L, remote, base, cfg.seen);
      /* garde-fou : une synchro ne doit jamais vider toutes les listes (stockage local perdu, autre appareil vide…) */
      const nL = Object.keys(L.armies).length, nR = Object.keys(remote.armies).length;
      if (!Object.keys(m.armies).length && (nL || nR) && !(SY.allowEmpty && Date.now() - SY.allowEmpty < 600000)) {
        if (nR && !nL) m = { v: 1, armies: remote.armies, games: m.games, conflicts: 0 };
        else throw new Error('Synchronisation annulée : elle aurait supprimé toutes tes listes. Exporte-les (JSON) avant de réessayer.');
      }
      const mh = { armies: {}, games: {} }; ['armies', 'games'].forEach((k) => Object.keys(m[k]).forEach((i) => { mh[k][i] = syHash(m[k][i]); }));
      const same = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((i) => b[i] && syHash(a[i]) === syHash(b[i])); };
      const changeLocal = !(same(m.armies, L.armies) && same(m.games, L.games));
      const changeRemote = !(same(m.armies, remote.armies) && same(m.games, remote.games)) || !rows.length;
      if (changeRemote) { cfg.seen = cfg.seen || { armies: {}, games: {} }; ['armies', 'games'].forEach((k) => Object.keys(mh[k]).forEach((i) => { const a0 = (cfg.seen[k][i] || []).filter((x) => x !== mh[k][i]); a0.push(mh[k][i]); cfg.seen[k][i] = a0.slice(-8); })); sySet(cfg); }
      if (changeRemote) await syReq('/rest/v1/sync_docs?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: cfg.s.uid, doc: { v: 1, armies: m.armies, games: m.games }, updated_at: new Date().toISOString() }) }, tok);
      if (changeLocal) { SY.chg = true; SY.applying = true; syApply(m); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignoré */ } SY.applying = false; }
      cfg.base = mh; cfg.hv = 2; cfg.last = Date.now(); sySet(cfg);
      SY.err = ''; SY.msg = (changeLocal || changeRemote ? 'Synchronisé : ' + (changeLocal ? 'données reçues' : '') + (changeLocal && changeRemote ? ' et ' : '') + (changeRemote ? 'données envoyées' : '') : 'Déjà à jour') + (m.conflicts ? ' · ' + m.conflicts + ' conflit(s) : les deux versions ont été conservées' : '') + '.';
    } catch (e) { SY.applying = false; SY.err = e.message || 'Échec de la synchronisation.'; SY.msg = ''; }
    SY.busy = false; if (manual || SY.err || SY.chg) render(); SY.chg = false;
    uimgSync();
  }
  async function syAuth(mode) {
    const g = (id) => ((document.getElementById(id) || {}).value || '').trim();
    const email = g('sy-email'), pw = (document.getElementById('sy-pw') || {}).value || '', pseudo = g('sy-pseudo');
    SY.email = email; SY.pseudo = pseudo;
    if (!email || !pw) { SY.err = 'Renseigne email et mot de passe.'; SY.msg = ''; render(); return; }
    if (mode === 'signup' && !/^[A-Za-z0-9_\-]{3,20}$/.test(pseudo)) { SY.err = 'Pseudo : 3 à 20 caractères (lettres, chiffres, _ ou -).'; SY.msg = ''; render(); return; }
    SY.busy = true; SY.err = ''; SY.msg = mode === 'signup' ? 'Création du compte…' : 'Connexion…'; render();
    try {
      let j;
      if (mode === 'signup') {
        j = await syReq('/auth/v1/signup?redirect_to=' + encodeURIComponent(location.origin + location.pathname.replace(/[^/]*$/, '')), { method: 'POST', body: JSON.stringify({ email, password: pw, data: { pseudo } }) });
        if (!j.access_token) { SY.busy = false; SY.msg = 'Compte créé. Confirme ton email (lien reçu par mail), puis connecte-toi.'; SY.mode = 'login'; render(); return; }
      } else j = await syReq('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password: pw }) });
      sySet({ s: sySession(j), base: { armies: {}, games: {} }, last: 0 }); SY.busy = false; SY.msg = ''; await syncRun(true); frLoad(true);
    } catch (e) { SY.busy = false; SY.err = e.message; SY.msg = ''; render(); }
  }
  function syncSoon() { if (SY.applying || !syCfg() || !syCfg().s) return; clearTimeout(SY.timer); SY.timer = setTimeout(() => syncRun(false), 6000); }
  function syncCard() {
    const c = syCfg(); let h = '<div class="card"><h2>Compte et synchronisation</h2>';
    if (!cloud()) h += '<p class="muted" style="margin:0">Le compte en ligne n\'est pas encore activé sur ce site (configuration du service manquante).</p>';
    else if (!c || !c.s) {
      h += `<p class="muted" style="margin-top:0">Crée un compte pour retrouver tes armées et tes parties sur tous tes appareils (téléphone, PC…).</p>
        <div class="seg"><button type="button" class="${SY.mode === 'login' ? 'on' : ''}" data-act="syMode" data-val="login">Se connecter</button><button type="button" class="${SY.mode === 'signup' ? 'on' : ''}" data-act="syMode" data-val="signup">Créer un compte</button></div>
        ${SY.mode === 'signup' ? `<label>Pseudo</label><input type="text" id="sy-pseudo" value="${esc(SY.pseudo || '')}" autocomplete="nickname" maxlength="20" placeholder="Ton pseudo (visible de tes amis)">` : ''}
        <label>Email</label><input type="text" id="sy-email" value="${esc(SY.email || '')}" inputmode="email" autocomplete="email" placeholder="toi@exemple.fr">
        <label style="margin-top:8px">Mot de passe</label><input type="password" id="sy-pw" autocomplete="${SY.mode === 'signup' ? 'new-password' : 'current-password'}" placeholder="6 caractères minimum">
        <button class="btn" style="margin-top:10px" data-act="${SY.mode === 'signup' ? 'syncUp' : 'syncIn'}" ${SY.busy ? 'disabled' : ''}>${SY.mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}</button>`;
    } else {
      return '<div class="row" style="margin:0 0 10px"><button class="btn ghost grow" data-act="syncOff">Se déconnecter</button></div>' + (SY.err ? `<div class="warn">${esc(SY.err)}</div>` : '');
    }
    if (SY.msg) h += `<div class="note" style="margin-top:8px">${esc(SY.msg)}</div>`;
    if (SY.err) h += `<div class="warn" style="margin-top:8px">${esc(SY.err)}</div>`;
    return h + '</div>';
  }

  /* ----- Amis et invitations de parties en ligne (Supabase) ----- */
  var FR = { friends: [], incoming: [], outgoing: [], invites: [], msg: '', err: '', busy: false, loaded: false, sig: '' };
  const frOn = () => { const c = syCfg(); return !!(cloud() && c && c.s); };
  async function frReq(path, opt) { const cfg = syCfg(); const tok = await syToken(cfg); return syReq(path, opt, tok); }
  async function frLoad(silent) {
    if (!frOn() || FR.busy) return;
    FR.busy = true;
    try {
      const uid = syCfg().s.uid;
      const rows = await frReq('/rest/v1/friendships?select=id,requester,addressee,status');
      const others = Array.from(new Set(rows.map((r) => (r.requester === uid ? r.addressee : r.requester))));
      const prof = others.length ? await frReq('/rest/v1/profiles?select=id,pseudo&id=in.(' + others.join(',') + ')') : [];
      const nm = {}; prof.forEach((p) => { nm[p.id] = p.pseudo; });
      const mk = (r) => ({ fid: r.id, uid: r.requester === uid ? r.addressee : r.requester, pseudo: nm[r.requester === uid ? r.addressee : r.requester] || '?' });
      FR.friends = rows.filter((r) => r.status === 'accepted').map(mk).sort((a, b) => a.pseudo.localeCompare(b.pseudo));
      FR.incoming = rows.filter((r) => r.status === 'pending' && r.addressee === uid).map(mk);
      FR.outgoing = rows.filter((r) => r.status === 'pending' && r.requester === uid).map(mk);
      const inv = await frReq('/rest/v1/game_invites?select=id,from_user,code,created_at&to_user=eq.' + uid + '&order=created_at.desc');
      const fresh = inv.filter((i) => Date.now() - new Date(i.created_at).getTime() < 6 * 3600 * 1000);
      inv.filter((i) => !fresh.includes(i)).forEach((i) => { frReq('/rest/v1/game_invites?id=eq.' + i.id, { method: 'DELETE' }).catch(() => {}); });
      const fn = {}; FR.friends.forEach((f) => { fn[f.uid] = f.pseudo; });
      FR.invites = fresh.map((i) => ({ id: i.id, from: fn[i.from_user] || 'Un ami', code: i.code }));
      await frRecvLists(uid);
      FR.err = ''; FR.loaded = true;
    } catch (e) { FR.err = e.message; }
    FR.busy = false;
    const sig = JSON.stringify([FR.friends, FR.incoming, FR.invites, FR.err]);
    if (sig !== FR.sig) { FR.sig = sig; if (!silent || !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) render(); }
  }
  /* listes envoyées par des amis : ajoutées aux listes de l'utilisateur sous « nom (ami) », puis retirées du serveur */
  async function frRecvLists(me) {
    const rows = await frReq('/rest/v1/shared_lists?select=id,from_user,army,created_at&to_user=eq.' + me + '&order=created_at.asc');
    if (!rows || !rows.length) return;
    const pseudos = {}; FR.friends.forEach((f) => { pseudos[f.uid] = f.pseudo; });
    const miss = rows.map((r) => r.from_user).filter((u) => !pseudos[u]);
    if (miss.length) { (await frReq('/rest/v1/profiles?select=id,pseudo&id=in.(' + Array.from(new Set(miss)).join(',') + ')') || []).forEach((p) => { pseudos[p.id] = p.pseudo; }); }
    const got = [];
    rows.forEach((r) => {
      const d = r.army || {}; const a = d.army;
      if (a && Array.isArray(a.units)) {
        const who = pseudos[r.from_user] || 'un ami'; const map = {};
        delete a.gameOf; delete a.fromId; a.id = uid(); a.name = `${a.name || 'Armée'} (${who})`;
        a.units.forEach((u) => { const n = uid(); map[u.id] = n; u.id = n; });
        a.units.forEach((u) => { if (u.attachedTo) u.attachedTo = map[u.attachedTo] || ''; });
        S.armies.push(a); S.armyRules[a.id] = d.rules || [];
        (d.strats || []).forEach((x) => S.customStrats.push(Object.assign({}, x, { id: 'c_' + uid(), armyId: a.id })));
        got.push(`Armée « ${a.name} » reçue de ${who}.`);
      }
      frReq('/rest/v1/shared_lists?id=eq.' + r.id, { method: 'DELETE' }).catch(() => {});
    });
    if (got.length) { S.ui = Object.assign({}, S.ui, { importMsg: got.join('\n') }); save(); FR.sig = ''; renameLists(); }
  }
  const frDo = async (fn, ok) => { FR.err = ''; FR.msg = ''; while (FR.busy) await new Promise((r) => setTimeout(r, 100)); try { await fn(); FR.msg = ok || ''; } catch (e) { FR.err = e.message; } FR.sig = ''; await frLoad(); render(); };
  function frInvitesHtml() {
    if (!frOn() || !FR.invites.length) return '';
    return FR.invites.map((i) => `<div class="note" style="border-color:var(--accent)"><div class="row sp"><span>🎲 <b>${esc(i.from)}</b> t'invite à une partie en ligne</span><span class="row"><button class="btn small" data-act="frJoin" data-val="${esc(i.id)}">Rejoindre</button><button class="btn small ghost" data-act="frDecline" data-val="${esc(i.id)}">Ignorer</button></span></div></div>`).join('');
  }
  function frInviteButtons() {
    if (!frOn() || !FR.friends.length) return '';
    return `<label style="margin-top:8px">Inviter un ami</label><div class="chips">${FR.friends.map((f) => `<button type="button" class="chip" data-act="frInvite" data-val="${esc(f.uid)}">✉ ${esc(f.pseudo)}</button>`).join('')}</div>`;
  }
  function friendsCard() {
    if (!frOn()) return '';
    let h = '<div class="card"><h2>Amis</h2>';
    if (FR.incoming.length) h += `<label>Demandes reçues</label>${FR.incoming.map((f) => `<div class="row sp" style="margin:4px 0"><b>${esc(f.pseudo)}</b><span class="row"><button class="btn small" data-act="frAccept" data-val="${esc(f.fid)}">Accepter</button><button class="btn small ghost" data-act="frRemove" data-val="${esc(f.fid)}">Refuser</button></span></div>`).join('')}`;
    h += FR.friends.length ? FR.friends.map((f) => `<div class="row sp" style="margin:4px 0"><span>👤 <b>${esc(f.pseudo)}</b></span><span class="row"><button class="btn small" data-act="frInvite" data-val="${esc(f.uid)}">🎲 Inviter</button><button class="btn small ghost" data-act="frRemove" data-val="${esc(f.fid)}" title="Retirer">✕</button></span></div>`).join('') : (FR.loaded ? '<p class="muted" style="margin:0 0 6px">Aucun ami pour l\'instant.</p>' : '<p class="muted" style="margin:0 0 6px">Chargement…</p>');
    if (FR.outgoing.length) h += `<div class="muted">En attente de réponse : ${FR.outgoing.map((f) => esc(f.pseudo)).join(', ')}</div>`;
    h += `<label style="margin-top:8px">Ajouter un ami (son pseudo)</label><div class="row"><input type="text" id="fr-pseudo" maxlength="20" placeholder="Pseudo exact" style="flex:1" autocomplete="off" autocapitalize="off"><button class="btn" data-act="frAdd">Ajouter</button></div>`;
    if (FR.msg) h += `<div class="note" style="margin-top:8px">${esc(FR.msg)}</div>`;
    if (FR.err) h += `<div class="warn" style="margin-top:8px">${esc(FR.err)}</div>`;
    return h + '</div>';
  }
  const frInvitesCardHome = () => (frOn() && FR.invites.length ? `<div class="card"><h2>Invitations</h2>${frInvitesHtml()}</div>` : '');
  const frActions = {
    frAdd() {
      const p = ((document.getElementById('fr-pseudo') || {}).value || '').trim(); if (!p) { FR.err = 'Entre le pseudo de ton ami.'; render(); return; }
      frDo(async () => {
        const uid = syCfg().s.uid;
        const r = await frReq('/rest/v1/rpc/find_user', { method: 'POST', body: JSON.stringify({ p }) });
        if (!r || !r[0]) throw new Error('Aucun joueur avec ce pseudo.');
        const t = r[0];
        const inc = FR.incoming.find((f) => f.uid === t.id);
        if (inc) { await frReq('/rest/v1/friendships?id=eq.' + inc.fid, { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) }); return; }
        if (FR.friends.some((f) => f.uid === t.id)) throw new Error(t.pseudo + ' est déjà dans tes amis.');
        if (FR.outgoing.some((f) => f.uid === t.id)) throw new Error('Demande déjà envoyée à ' + t.pseudo + '.');
        await frReq('/rest/v1/friendships', { method: 'POST', body: JSON.stringify({ requester: uid, addressee: t.id }) });
      }, 'Demande envoyée (ou ami ajouté).');
    },
    frAccept(id) { frDo(() => frReq('/rest/v1/friendships?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) }), 'Ami ajouté.'); },
    frRemove(id) { if (!confirm('Retirer cette personne de tes amis ?')) return; frDo(() => frReq('/rest/v1/friendships?id=eq.' + id, { method: 'DELETE' }), 'Retiré.'); },
    frInvite(uid) {
      const f = FR.friends.find((x) => x.uid === uid); if (!f) return;
      if (!(S.net.code && S.net.role === 'h' && net.status !== 'off')) { actions.bwNew(); S.ui.ng = { open: true, mode: 'online', online: 'friend', friend: uid }; S.tab = 'game'; return; }
      frDo(async () => {
        if (!(S.net.code && S.net.role === 'h' && net.status !== 'off')) { S.net.nick = S.net.nick && S.net.nick !== 'Joueur' ? S.net.nick : (syCfg().s.pseudo || 'Joueur'); const code = newCode(); ensureGame('Partie en ligne ' + code); netStart('h', code); }
        await frReq('/rest/v1/game_invites', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ from_user: syCfg().s.uid, to_user: uid, code: S.net.code }) });
      }, 'Invitation envoyée à ' + f.pseudo + '. Ta partie est créée (code ' + (S.net.code || '') + ') : va dans « Parties » pour l\'attendre.');
    },
    frJoin(id) {
      const i = FR.invites.find((x) => x.id === id); if (!i) return;
      if (S.enemy && !S.enemy.live && !confirm('Rejoindre une partie en ligne ? Ton armée adverse locale sera remplacée par celle de ton adversaire.')) return;
      if (!S.net.nick || S.net.nick === 'Joueur') S.net.nick = (syCfg().s.pseudo) || 'Joueur';
      ensureGame('Partie en ligne ' + i.code); netStart('g', i.code); S.tab = 'game';
      frReq('/rest/v1/game_invites?id=eq.' + id, { method: 'DELETE' }).catch(() => {}); FR.invites = FR.invites.filter((x) => x.id !== id); FR.sig = '';
    },
    frDecline(id) { frDo(() => frReq('/rest/v1/game_invites?id=eq.' + id, { method: 'DELETE' }), ''); },
  };

  /* ----- Accueil, hub des parties, écran de partie ----- */
  function viewHome() {
    const a = army(); const l = readGames();
    let h = `<h1 style="text-align:center;margin:4px 0 2px">NoobHammer40k</h1><p class="muted" style="text-align:center;margin:0 0 10px">Version ${typeof APP_VERSION !== 'undefined' ? APP_VERSION : ''}</p><div class="hero" style="margin-top:0"><img src="icons/accueil.jpg" alt="NoobHammer40k : une carotte en armure de Space Marine" width="640" height="640" style="max-width:100%;height:auto;border-radius:12px"></div><div style="height:12px"></div>`;
    h += `<div class="card"><label>Nom de joueur</label><input type="text" data-bind="playerName" value="${esc(S.playerName || '')}" placeholder="${esc(defPlayerName())}"><div class="muted">Affiché dans les batailles. Par défaut : la partie de ton e-mail avant le @ (une fois connecté).</div></div>`;
    h += frInvitesCardHome() + friendsCard() + syncCard();
    return h;
  }
  /* ----- Batailles : assistant pas à pas ----- */
  const BD = window.BattleData, BM = window.BattleMap;
  let pendingBattle = null;
  const bwOn = () => !!(S.bw && S.bw.open);
  const bwDet = (s) => { const t = String(s).replace(/\s*\(\d+\s*pts?\)\s*$/i, ''); if (!BD.NAMEFD[Wahap.norm(t)]) { const m = t.match(/^.+?\s-\s(.+)$/); if (m && BD.NAMEFD[Wahap.norm(m[1])]) return m[1]; } return t; };
  function bwFds(a) {
    const rows = ((a && a.detachments) || []).map((s) => { const n = bwDet(s); return [n, BD.NAMEFD[Wahap.norm(n)] || '']; });
    return { rows, fds: BD.FD_ORDER.filter((c) => rows.some((r) => r[1] === c)) };
  }
  function bwPrim(w) {
    let me = BD.MATRIX[w.fdMe][BD.FD_ORDER.indexOf(w.fdOpp)], op = BD.MATRIX[w.fdOpp][BD.FD_ORDER.indexOf(w.fdMe)];
    if (w.twist === 'mirror' && w.mirror) { me = w.mirror; op = w.mirror; } else if (w.twist === 'scrambled') { const t = me; me = op; op = t; }
    return { me, op };
  }
  const bwNames = () => ({ me: (army() || {}).name || 'Ma liste', op: S.enemy ? S.enemy.name : 'Adversaire' });
  const bwHead = (w, title) => `<div class="bwh"><button class="bwi" data-act="bwBack" aria-label="Retour">←</button><div class="bwt"><b>${title}</b><span class="muted">Étape ${w.step + 1} sur 7</span></div><button class="bwi" data-act="bwClose" aria-label="Fermer">✕</button></div>` + (w.step >= 3 && w.fdMe && w.fdOpp ? primCard(bwPrim(w), bwNames()) : '');
  const bwNote = '<p class="muted" style="margin:6px 0 0">Résumé en français : en cas de doute, le texte officiel de la carte fait foi.</p>';
  /* Rappel constant des objectifs primaires des deux joueurs */
  function primCard(pm, n) {
    const one = (w) => { const m = BD.PM[pm[w]]; if (!m) return ''; return `<details class="note" style="margin:6px 0"><summary><span class="muted">${esc(n[w])} :</span> <b>${esc(m.n)}</b></summary>${m.a ? `<div class="muted" style="margin:4px 0"><b>Règle :</b> ${esc(m.a)}</div>` : ''}${m.s.map(([t, x]) => `<div style="margin:4px 0"><b>${esc(t)}</b><div class="muted">${esc(x)}</div></div>`).join('')}</details>`; };
    return `<div class="card" style="margin-bottom:10px"><h2 style="margin:0 0 2px">🎯 Objectifs primaires</h2>${one('me')}${one('op')}</div>`;
  }
  function pmCard(id, who) {
    const m = BD.PM[id];
    return `<div class="card"><div class="muted">${esc(who)}</div><h2 style="margin:2px 0 6px">${esc(m.n)} <span class="muted" style="font-weight:400;font-size:.8rem">(${esc(m.e)})</span></h2>${m.a ? `<details class="note"><summary><b>Règle de la mission</b></summary>${esc(m.a)}</details>` : ''}${m.s.map(([t, x]) => `<details class="bwr"><summary><b>${esc(t)}</b></summary><div>${esc(x)}</div></details>`).join('')}${m.act ? `<details class="note"><summary><b>Action : ${esc(m.act.n)}</b></summary>${esc(m.act.t)}</details>` : ''}</div>`;
  }
  function smCard(c, mode) {
    return `<details class="bwr"><summary><b>${esc(c.n)}</b> <span class="muted">(${esc(c.e)})</span></summary><div>${esc(c.t)}</div></details>`;
  }
  const bwChips = (act, cur, items, extra) => `<div class="chips" style="margin:6px 0 10px">${items.map(([v, l]) => `<button type="button" class="chip${cur === v ? ' on' : ''}" data-act="${act}" data-val="${esc(v)}"${extra || ''}>${l}</button>`).join('')}</div>`;
  const bwLayId = (w) => { if (!w.lay || !w.fdMe || !w.fdOpp) return ''; return w.lay.indexOf(BD.layPair(w.fdMe, w.fdOpp) + '-') === 0 ? w.lay : ''; };
  const layUrl = (id) => 'layouts/' + id + (S.ui.layMeas ? '-m' : '') + '.webp';
  const layBtn = () => `<button class="btn small ${S.ui.layMeas ? '' : 'ghost'}" data-act="layMeas">📏 Mesures : ${S.ui.layMeas ? 'oui' : 'non'}</button>`;
  const bwMapHtml = (w, big) => { const id = bwLayId(w); return id ? `<img class="lay${big ? ' big' : ''}" src="${layUrl(id)}" alt="Layout ${esc(id)}" loading="lazy">` : ''; };
  function bwSecPick(w, who, label) {
    const s = w.sec[who];
    let h = `<div class="card"><h2 style="margin:0 0 6px">${esc(label)}</h2>${bwChips('bwSecMode', s.m, [['tac', 'Tactique'], ['fix', 'Fixe']], ` data-who="${who}"`)}`;
    if (s.m === 'tac') h += '<p class="muted" style="margin:0">Tactique : piochez 2 cartes au début de chaque phase de Commandement. Une fois par bataille, dépensez 1 PC en fin de phase de Commandement pour défausser une carte active et repiocher. Les cartes réussies sont défaussées ; vous pouvez défausser une carte active à votre tour pour gagner 1 PC.</p>';
    else {
      h += `<p class="muted" style="margin:0 0 6px">Fixe : choisissez 2 cartes parmi les 4 ci-dessous (face visible, jamais défaussées, 20 PV max chacune).</p>${bwChips('bwFix', '', BD.SM.filter((c) => c.f).map((c) => [c.id, (s.f.includes(c.id) ? '✓ ' : '') + esc(c.n)]), ` data-who="${who}"`)}`;
      h += BD.SM.filter((c) => s.f.includes(c.id)).map((c) => smCard(c, 'fix')).join('');
    }
    return h + '</div>';
  }
  function bwRecap(b, big) {
    const n = b.names; const d = BD.DEPLOY[b.dep]; const role = b.role === 'A' ? [n.me, n.op] : [n.op, n.me];
    const sec = (who) => { const s = b.sec[who]; return s.m === 'tac' ? 'Tactique' : 'Fixe : ' + (s.f.map((i) => (BD.SM.find((c) => c.id === i) || {}).n).join(' + ') || '—'); };
    let h = `<div class="card"><div class="bwr"><b>Missions primaires</b><div>${esc(n.me)} : <b>${esc(BD.PM[b.pm.me].n)}</b> (${esc(BD.FD[b.fdMe].n)})<br>${esc(n.op)} : <b>${esc(BD.PM[b.pm.op].n)}</b> (${esc(BD.FD[b.fdOpp].n)})</div></div>
      ${b.twist ? `<div class="bwr"><b>Péripétie</b><div>${esc(BD.TWISTS.find((t) => t.id === b.twist).n)}</div></div>` : ''}
      <div class="bwr"><b>Déploiement</b><div>${esc(d.n)} <span class="muted">(${esc(d.e)})</span> ${b.lay ? '· layout n° ' + b.lay.split('-').pop() : ''}</div></div>
      <div class="bwr"><b>Rôles</b><div>Attaquant : ${esc(role[0])}<br>Défenseur : ${esc(role[1])}</div></div>
      <div class="bwr"><b>Missions secondaires</b><div>${esc(n.me)} : ${esc(sec('me'))}<br>${esc(n.op)} : ${esc(sec('op'))}</div></div></div>`;
    if (big && b.lay) h += `<div class="card"><img class="lay" src="${layUrl(b.lay)}" alt="Layout" loading="lazy"></div>`;
    return h;
  }
  function bwBattle(w) { return { names: bwNames(), fdMe: w.fdMe, fdOpp: w.fdOpp, twist: w.twist || '', pm: bwPrim(w), dep: w.dep, lay: bwLayId(w), role: w.role, sec: w.sec }; }
  const bwNext = (w, ok) => `<div class="row" style="margin-top:12px"><button class="btn grow" data-act="bwNext" ${ok ? '' : 'disabled'}>Suivant →</button></div>`;
  function viewBattle() {
    const w = S.bw; const n = bwNames(); let h = '';
    const zoom = w.zoom ? `<div class="bwz"><button class="bwi" data-act="bwZoom" aria-label="Fermer l'aperçu" style="position:absolute;top:10px;right:10px">✕</button><span style="position:fixed;top:12px;left:10px;z-index:2">${layBtn()}</span>${w.zoom === true ? bwMapHtml(w, true) : `<img class="lay big" src="${layUrl(w.zoom)}" alt="Layout">`}</div>` : '';
    if (w.step === 0) {
      const b = ngBody();
      h = bwHead(w, 'Nouvelle bataille') + `<div class="card">${b.h}</div>` + bwNext(w, b.can);
    } else if (w.step === 1) {
      const me = bwFds(army()), op = bwFds(S.enemy);
      const blk = (who, label, f, cur) => {
        const fds = f.fds.length ? f.fds : BD.FD_ORDER;
        return `<div class="card"><h2 style="margin:0 0 4px">${esc(label)}</h2>${f.rows.length ? f.rows.map((r) => `<div class="muted">${esc(r[0])} → ${r[1] ? esc(BD.FD[r[1]].n) : '<i>non reconnu</i>'}</div>`).join('') : '<div class="muted">Détachements inconnus : choisis librement.</div>'}
          <label style="margin-top:8px">Mission choisie${f.fds.length ? '' : ' (au choix)'}</label>${bwChips('bwFd', cur, fds.map((c) => [c, esc(BD.FD[c].n)]), ` data-who="${who}"`)}${cur ? `<div class="muted">${esc(BD.FD[cur].d)}</div>` : ''}</div>`;
      };
      h = bwHead(w, 'Choix de la mission') + '<p class="muted" style="margin:0 0 8px">Chaque joueur choisit (en secret) une mission parmi celles que permettent ses détachements, puis on les révèle.</p>' + blk('me', n.me, me, w.fdMe) + blk('op', n.op, op, w.fdOpp) + bwNext(w, !!(w.fdMe && w.fdOpp));
    } else if (w.step === 2) {
      const p = bwPrim(w);
      h = bwHead(w, 'Objectifs primaires') + pmCard(p.me, n.me) + pmCard(p.op, n.op) + bwNote;
      h += `<div class="card" style="margin-top:10px"><h2 style="margin:0 0 4px">Péripétie (facultative)</h2><div class="muted">À utiliser seulement si les deux joueurs sont d'accord.</div>${bwChips('bwTwist', w.twist || '', [['', 'Aucun']].concat(BD.TWISTS.map((t) => [t.id, esc(t.n)])))}`;
      const t = BD.TWISTS.find((x) => x.id === w.twist);
      if (t) h += `<div class="note"><b>${esc(t.n)}</b> (${esc(t.e)}) — ${esc(t.t)}</div>`;
      if (w.twist === 'mirror') h += `<label>Mission commune</label>${bwChips('bwMirror', w.mirror || '', BD.MIRROR.map((i) => [i, esc(BD.PM[i].n)]))}<button class="btn small ghost" data-act="bwMirror" data-val="">🎲 Au hasard</button>`;
      h += '</div>' + bwNext(w, w.twist !== 'mirror' || !!w.mirror);
    } else if (w.step === 3) {
      const pk = w.fdMe && w.fdOpp ? BD.layPair(w.fdMe, w.fdOpp) : ''; const cur = bwLayId(w);
      h = bwHead(w, 'Champ de bataille') + `<div class="card"><h2 style="margin:0 0 4px">Layout de terrain</h2><p class="muted" style="margin:0 0 6px">Les 3 layouts recommandés pour ${esc(BD.FD[w.fdMe].n)} contre ${esc(BD.FD[w.fdOpp].n)}. Choisir un layout fixe aussi la carte de déploiement.</p><div class="row" style="margin-bottom:6px"><button class="btn small ghost" data-act="bwLay" data-val="">🎲 Au hasard</button>${layBtn()}</div>`;
      h += [1, 2, 3].map((n) => { const id = pk + '-' + n; const d = BD.DEPLOY[BD.LAYOUTS[id]] || { n: '', e: '' }; return `<div class="card" style="margin:8px 0;padding:8px;${cur === id ? 'border:2px solid var(--accent)' : ''}"><div class="row sp"><b>Layout ${n} · ${esc(d.n)}</b><span class="row"><button class="btn small ${cur === id ? '' : 'ghost'}" data-act="bwLay" data-val="${n}">${cur === id ? '✓ Choisi' : 'Choisir'}</button><button class="btn small ghost" data-act="bwZoom" data-val="${id}" aria-label="Agrandir">⤢</button></span></div><div data-act="bwLay" data-val="${n}"><img class="lay" src="${layUrl(id)}" alt="Layout ${n}" loading="lazy"></div></div>`; }).join('');
      h += '</div>';
      h += bwNext(w, !!w.dep);
    } else if (w.step === 4) {
      h = bwHead(w, 'Attaquant et Défenseur') + `<div class="card"><p class="muted" style="margin:0 0 6px">Chaque joueur jette un dé : le gagnant choisit d'être Attaquant ou Défenseur.</p>${bwChips('bwRole', w.role || '', [['A', 'Je suis Attaquant'], ['D', 'Je suis Défenseur']])}<button class="btn small ghost" data-act="bwRole" data-val="">🎲 Tirage au sort</button>${w.role ? `<div class="note" style="margin-top:8px">Attaquant : <b>${esc(w.role === 'A' ? n.me : n.op)}</b><br>Défenseur : <b>${esc(w.role === 'A' ? n.op : n.me)}</b></div>` : ''}</div>` + (w.role ? `<div class="card">${bwMapHtml(w)}</div>` : '') + bwNext(w, !!w.role);
    } else if (w.step === 5) {
      h = bwHead(w, 'Missions secondaires') + bwSecPick(w, 'me', n.me) + bwSecPick(w, 'op', n.op)
        + `<details class="card"><summary><b>Voir les 18 cartes secondaires</b></summary>${BD.SM.map((c) => smCard(c, 'tac')).join('')}${bwNote}</details>`
        + bwNext(w, w.sec.me.m === 'tac' || w.sec.me.f.length === 2 ? (w.sec.op.m === 'tac' || w.sec.op.f.length === 2) : false);
    } else {
      const b = bwBattle(w);
      h = bwHead(w, 'Prêt à commencer') + bwRecap(b, true) + `<details class="card"><summary><b>Déroulé à suivre</b></summary>${BD.SEQ.slice(6).map((s, i) => `<div class="bwr"><b>${i + 7}. ${esc(s[0])}</b><div>${esc(s[1])}</div></div>`).join('')}</details><div class="row" style="margin-top:12px"><button class="btn grow" data-act="bwStart">⚔️ Commencer la bataille</button></div>`;
    }
    return h + zoom;
  }
  function viewMatrix() {
    const en = S.lang === 'en'; const O = BD.FD_ORDER; const sel = S.ui.mx || null;
    const fn = (c) => (en ? BD.FD[c].e : BD.FD[c].n), pn = (id) => (en ? BD.PM[id].e : BD.PM[id].n);
    let h = hd(en ? 'Rules' : 'Règles') + rulesSeg();
    h += `<div class="card"><p class="muted" style="margin:0 0 8px">${en ? 'Your Force Disposition (rows) against your opponent\'s (columns) gives your Primary Mission. Tap a cell for details.' : 'Ta Force Disposition (lignes) face à celle de l\'adversaire (colonnes) donne ta mission primaire. Touche une case pour le détail.'}</p>
      <div style="overflow-x:auto"><table class="bwtab mx"><tr><th>${en ? 'You ▼ / Opp ▶' : 'Toi ▼ / Adv. ▶'}</th>${O.map((c) => `<th>${esc(fn(c))}</th>`).join('')}</tr>
      ${O.map((r, i) => `<tr><th>${esc(fn(r))}</th>${O.map((c, j) => `<td class="${sel && sel[0] === i && sel[1] === j ? 'on' : ''}${i === j ? ' same' : ''}" data-act="mxPick" data-val="${i}-${j}">${esc(pn(BD.MATRIX[r][j]))}</td>`).join('')}</tr>`).join('')}</table></div></div>`;
    if (sel) {
      const me = BD.MATRIX[O[sel[0]]][sel[1]], op = BD.MATRIX[O[sel[1]]][sel[0]];
      h += `<div class="card"><b>${en ? 'Matchup' : 'Duel'} : ${esc(fn(O[sel[0]]))} ${en ? 'vs' : 'contre'} ${esc(fn(O[sel[1]]))}</b></div>`;
      h += en ? `<div class="card"><h2 style="margin:0">${esc(BD.PM[me].e)} <span class="muted" style="font-weight:400">(you)</span></h2></div><div class="card"><h2 style="margin:0">${esc(BD.PM[op].e)} <span class="muted" style="font-weight:400">(opponent)</span></h2></div><p class="muted">Scoring summaries are in French; see the official card for the English text.</p>` : pmCard(me, 'Toi') + pmCard(op, 'Adversaire') + bwNote;
    }
    return h;
  }

  /* ----- Onglet Calculs : module de calcul indépendant (listes d'une bataille ou choisies à la main) ----- */
  const CALC = { obj: 'pv', atkDets: [], atkCh: '', atkSize: 'max', opt: null, optBusy: false, tgtFac: '', tgtUnits: [], tgtUnit: '', tgtLeader: '', tgtSupport: '', atkFac: '', atkUnits: [], atkN: 1, cover: false, tgtMsg: '', rankAll: false, src: 'manual', opSrc: 'app', defTab: 'base', defFac: '', defUnit: '', defUnits: [], defBasics: null, loading: false, myLib: '', opLib: '', gameSel: '', mode: 'shoot', play: null, used: {}, bs: {}, extra: [], rules: {}, strats: [], enemy: null, armyId: null, open: true, msg: '' };
  function calcFresh() { CALC.play = JSON.parse(JSON.stringify(defaults().play)); CALC.used = {}; CALC.bs = {}; }
  /* Contexte de calcul : l'onglet Calculs travaille sur ses propres listes (CALC.*) ; ce contexte les « branche » sur S le temps d'un rendu ou d'une action,
     puis restaure l'état réel. Point d'entrée unique : CalcCtx.run(fn) ; enter/leave/suspend ne servent qu'à render() et save(). */
  const CalcCtx = {
    get active() { return !!calcStash; },
    enter() {
      if (calcStash) return; if (!CALC.play) calcFresh();
      calcStash = { armies: S.armies, armyId: S.armyId, enemy: S.enemy, armyRules: S.armyRules, customStrats: S.customStrats, play: S.play, phase: S.phase, inGame: S.inGame, gameName: S.gameName, mine: S.mine, round: S.round, used: S.used, bs: S.bs };
      S.armies = calcStash.armies.concat(CALC.extra); S.armyRules = Object.assign({}, calcStash.armyRules, CALC.rules); S.customStrats = calcStash.customStrats.concat(CALC.strats);
      S.armyId = CALC.armyId; S.enemy = CALC.enemy; S.play = CALC.play; S.phase = CALC.mode === 'fight' ? 'fight' : 'shoot'; S.mine = true; S.round = 1; S.used = CALC.used; S.bs = CALC.bs;
    },
    /* sort du contexte (restaure S) ; renvoie true s'il était actif */
    leave() {
      if (!calcStash) return false;
      CALC.armyId = S.armyId; CALC.enemy = S.enemy; CALC.play = S.play; CALC.used = S.used; CALC.bs = S.bs;
      const k = calcStash; calcStash = null; Object.assign(S, k); return true;
    },
    /* exécute fn dans le contexte (réentrant) */
    run(fn) { const was = this.active; if (!was) this.enter(); try { return fn(); } finally { if (!was) this.leave(); } },
    /* exécute fn hors contexte (état réel), puis rétablit le contexte s'il était actif */
    suspend(fn) { const was = this.leave(); try { return fn(); } finally { if (was) this.enter(); } }
  };
  const cdeep = (o) => JSON.parse(JSON.stringify(o));
  function calcSetMine(src, rules, strats) {
    const c = cdeep(src); c.id = uid(); delete c.gameOf; delete c.fromId; delete c.live;
    CALC.extra = [c]; CALC.rules = { [c.id]: cdeep(rules || []) }; CALC.strats = (strats || []).map((x) => Object.assign(cdeep(x), { id: 'c_' + uid(), armyId: c.id }));
    CALC.armyId = c.id; const keep = CALC.enemy; calcFresh(); CALC.enemy = keep; CALC.open = !CALC.enemy;
  }
  function calcSetEnemy(e) { if (e) { const c = cdeep(e); delete c.live; c.id = uid(); CALC.enemy = c; } else CALC.enemy = null; if (!CALC.play) calcFresh(); CALC.play.targetUnitId = null; }
  const CALC_DEF = { AC: 'Garde Custodian', AE: 'Gardiens Défenseurs', AM: 'Troupes de Choc Cadiennes', AS: 'Escouade de Soeurs de Bataille', AdM: 'Rangers Skitarii', AoI: 'Breachers de la Marine Impériale', CD: 'Sanguinaires', CSM: 'Légionnaires', DG: 'Plague Marines', DRU: 'Guerriers Kabalites', EC: 'Infracteurs', GC: 'Hybrides Neophytes', GK: 'Escouade d\'Assaut', LoV: 'Guerriers Âtrekogs', NEC: 'Guerriers Nécrons', ORK: 'Boyz', QT: 'Bande de Cultistes', SM: 'Escouade d\'Intercessors', TAU: 'Équipe D\'attaque', TS: 'Marines Rubricae', TYR: 'Termagants', WE: 'Berzerks de Khorne' };
  const calcPpm = (x) => { const t = x.pc && x.pc.t && x.pc.t[0] && x.pc.t[0][1] && x.pc.t[0][1][0]; return t ? t[1] / t[0] : 999; };
  function calcBasicDs(f, v) {
    const own = f.units.filter((x) => x.fac === v); const cheap = (a) => a.slice().sort((x, y) => calcPpm(x) - calcPpm(y))[0];
    return f.units.find((x) => CALC_DEF[v] && Wahap.norm(x.name) === Wahap.norm(CALC_DEF[v])) || cheap(own.filter((x) => x.role === 'Ligne')) || cheap(own.filter((x) => x.role === 'Infanterie' && !x.support)) || cheap(own);
  }
  function calcUnitFrom(d) {
    const u = Wahap.toApp(d, uid); const t = d.pc && d.pc.t && d.pc.t[0] && d.pc.t[0][1] && d.pc.t[0][1][0];
    u.wid = d.id; u.leadsIds = d.leads || []; u.isSupp = !!d.support; u.wr = d.wr || []; u.wo = d.wo || []; u.chap = chOfUnit(d, d.fac); if (t) { u.models = String(t[0]); u.pts = t[1]; } u.sizes = (d.pc && d.pc.t && d.pc.t[0] && d.pc.t[0][1]) || []; return u;
  }
  function calcDefPicker() {
    const ix = Wahap.index(); if (!ix && !CALC.loading) { CALC.loading = true; Wahap.ready().then(() => { CALC.loading = false; render(); }).catch(() => { CALC.loading = false; }); }
    let h = `<div class="card"><h2>Cible</h2><div class="seg"><button class="${CALC.defTab === 'base' ? 'on' : ''}" data-act="calcDefTab" data-val="base">Infanterie de base</button><button class="${CALC.defTab === 'fac' ? 'on' : ''}" data-act="calcDefTab" data-val="fac">Par faction</button></div>`;
    if (CALC.defTab === 'base') h += '<p class="muted" style="margin:0">Une unité d\'infanterie de base de chaque faction : le classement ci-dessous les compare toutes.</p>';
    else if (!ix) h += '<p class="muted">Chargement de la base…</p>';
    else {
      h += `<label>Faction</label><select data-calcfac="1"><option value="">— choisir une faction —</option>${abc(ix.factions, (f) => f.name).map((f) => `<option value="${esc(f.id)}" ${CALC.defFac === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`;
    }
    if (CALC.msg && CALC.opSrc === 'def') h += `<div class="note" style="margin-top:8px">${esc(CALC.msg)}</div>`;
    return h + '</div>';
  }
  async function calcImportPdf(file) {
    CALC.msg = 'Lecture du PDF…'; render();
    try {
      const nh = await nhFromPdf(file);
      if (nh) { calcSetEnemy(enemyFromArmy(nh.army, nh.rules, nh.strats)); CALC.msg = `Liste adverse importée (PDF NoobHammer40k) : ${CALC.enemy.units.length} unité(s).`; }
      else {
        let res = null; try { res = await parsePdfStructured(file); } catch (x) { res = null; }
        if (res && res.units.length) {
          const en = { id: uid(), name: (res.faction ? res.faction + ' — ' : '') + (res.name || 'Armée adverse'), faction: res.faction, detachments: res.detachments.map((d) => d.name), total: res.total, units: res.units.map(unitFromParsed), rules: res.rules.slice(), strats: res.strats.map((x) => Object.assign({ id: 'e_' + uid() }, x)) };
          linkParsed(en.units, res.units); calcSetEnemy(en); CALC.msg = `Liste adverse importée : ${en.units.length} unité(s).`;
          Wahap.fill(en.units, Wahap.facIds(res.faction)).then((n) => { if (n) { CALC.msg += ` + ${n} unité(s) complétée(s) depuis la base.`; render(); } }).catch(() => {});
        } else {
          const text = await readPdf(file); const r = Importer.parseList(text, impOpts()); const ar = makeArmy(r, Importer.parseAlnPage(text));
          if (!ar.units.length) CALC.msg = 'Aucune unité reconnue dans ce PDF.'; else { calcSetEnemy(Object.assign(ar, { rules: [], strats: [] })); CALC.msg = `Liste adverse importée (lecture générique) : ${ar.units.length} unité(s).`; }
        }
      }
      CALC.opLib = ''; CALC.defFac = ''; CALC.open = !CALC.armyId;
    } catch (e) { CALC.msg = 'Impossible de lire ce PDF (' + (e.message || 'erreur') + ').'; }
    render();
  }
  /* ----- Calculs : mode « Cible » (une cible précise + classement des unités d'un codex) ----- */
  const calcIx = () => { const ix = Wahap.index(); if (!ix && !CALC.loading) { CALC.loading = true; Wahap.ready().then(() => { CALC.loading = false; render(); }).catch(() => { CALC.loading = false; }); } return ix; };
  const facSel = (ix, attr, cur, ph) => `<select ${attr}="1"><option value="">${ph}</option>${abc(ix.factions, (f) => f.name).map((f) => `<option value="${esc(f.id)}" ${cur === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`;
  /* Moteur du mode Cible : effectif, aptitudes, détachements, stratagèmes, améliorations, doctrines */
  const calcSize = (u) => { const z = (u.sizes || []).slice().sort((x, y) => x[0] - y[0]); if (!z.length) return { n: Math.max(1, parseInt(u.models, 10) || 1), pts: +u.pts || 0 }; const p = CALC.atkSize === 'min' ? z[0] : z[z.length - 1]; return { n: p[0], pts: p[1] }; };
  const calcIsChar = (u) => /personnage|character/i.test(u.section || '') || (u.keywords || []).some((k) => /^(personnage|character)$/i.test(k));
  function calcOne(w, melee, n, t, raw, ctx0) {
    const ctx = Object.assign({}, ctx0, { ab: Engine.parseAbilities(w.abilities), wname: w.name, wS: +w.S || 0, tT: +t.T || 0 });
    const actX = (t.defRaw && t.defRaw.length ? raw.concat(t.defRaw) : raw).map((x) => ({ x, ev: Effects.evalItem(x.it, x.def ? Object.assign({}, ctx, { asTarget: true }) : ctx) })).filter((y) => y.ev.applicable && (y.x.ideal || y.ev.manual.length === 0));
    /* réductions de dégâts « allouées à cette figurine » (meneur attaché…) : ne concernent que le groupe porteur, pas toute l'unité */
    const onM = (y) => y.x.def && y.x.it.onModel && t.groups && t.groups.length > 1;
    const grpRed = {};
    actX.filter(onM).forEach((y) => { const fr = (y.x.o && y.x.o.from) || ''; let gi = fr ? t.groups.findIndex((g) => g.name === fr) : 0; if (gi < 0) gi = t.groups.findIndex((g) => g.leader); grpRed[gi] = (grpRed[gi] || 0) + (+y.x.it.mods.dmgRed || 0); });
    const t2 = Object.keys(grpRed).length ? Object.assign({}, t, { groups: t.groups.map((g, i) => (grpRed[i] ? Object.assign({}, g, { dmgRed: grpRed[i] }) : g)) }) : t;
    const act = actX.filter((y) => !onM(y)).map((y) => y.x.it);
    const fxl = actX.map((y) => ({ kind: (y.x.o && y.x.o.kind) || (y.x.def ? 'enemy' : 'unit'), name: (y.x.o && y.x.o.name) || '', sub: y.x.o && y.x.o.sub, mods: y.x.it.mods || {}, assumed: y.x.ideal && y.ev.manual.length > 0 }));
    const fxm = Effects.aggregate(act);
    const mods = Object.assign({}, defaults().play.mods, { hit: fxm.hit || 0, wound: fxm.wound || 0, strength: fxm.strength || 0, extraA: fxm.extraA || 0, apImp: fxm.apImp || 0, dmg: fxm.dmg || 0, dmgRed: fxm.dmgRed || 0, rrHit: fxm.rrHit || 'none', rrWound: fxm.rrWound || 'none', lethal: !!fxm.lethal, dev: !!fxm.dev, sust: fxm.sust || 0, anti: null, antis: fxm.antis, setA: fxm.setA, addAbil: fxm.addAbil, removeAbil: fxm.removeAbil, addAbilTok: fxm.addAbilTok, noCover: !!fxm.noCover, forceCover: !!fxm.forceCover, rrDmg: !!fxm.rrDmg });
    const sit = melee ? { charged: true } : Object.assign({}, defaults().play.sit, { moved: 'stationary', halfRange: CALC.half !== false });
    return Object.assign(Engine.compute({ mode: melee ? 'melee' : 'ranged', weapon: w, nModels: n, situation: sit, target: t2, mods, battleShocked: false }).expected, { fx: fxl });
  }
  /* dégâts attendus de l'unité entière avec la MEILLEURE configuration d'armement :
     les options (règles `wr` des fiches) remplacent les armes de base, elles ne s'y ajoutent pas */
  function calcUnitTotal(u, melee, t, raw, ctx0) {
    const n = calcSize(u).n, ws = u.weapons || [], hasB = ws.some((w) => w.b);
    const key = (w) => wbn(w.e || w.name), inMode = (w) => (w.range === 'Mêlée') === melee;
    const fams = new Map();
    ws.forEach((w) => { const k = key(w); if (!fams.has(k)) fams.set(k, { k, name: String(w.name).split(' - ')[0], ws: [], cnt: 0, base: false }); const f = fams.get(k); f.ws.push(w); if (!hasB || w.b) { f.base = true; f.cnt = n; } });
    if (![...fams.values()].some((f) => f.ws.some(inMode))) return null;
    const isPist = (f) => !melee && f.ws.some((w) => /combat rapproch|pistol/i.test(w.abilities || ''));
    const hasMain = [...fams.values()].some((f) => f.cnt > 0 && !isPist(f) && f.ws.some(inMode));
    const memo = {};
    const val1 = (k) => {
      if (k in memo) return memo[k]; const f = fams.get(k); let b = 0;
      if (f && !(hasMain && isPist(f))) f.ws.filter(inMode).forEach((w) => { try { const e = calcOne(w, melee, 1, t, raw, ctx0); if (e.damage > b) b = e.damage; } catch (x) {} });
      return (memo[k] = b);
    };
    const cnt = (k) => (fams.get(k) ? fams.get(k).cnt : 0);
    /* unités à plusieurs types de figurines (ex. Kill Team) : au plus une arme principale par figurine */
    if (n >= 3) {
      const mains = [...fams.values()].filter((f) => f.cnt > 0 && !isPist(f) && f.ws.some(inMode));
      if (mains.reduce((x, f) => x + f.cnt, 0) > n) { let left = n; mains.sort((x, y) => val1(y.k) - val1(x.k)).forEach((f) => { f.cnt = Math.min(f.cnt, left); left -= f.cnt; }); }
    }
    const cfg = [];
    (u.wr || []).forEach((r) => {
      if (r.k === 't' || !r.alts) return;
      const cap = wrCap(r, n); if (cap <= 0) return;
      if (r.req && !(cnt(r.req) > 0)) return;
      if (r.forb && fams.get(r.forb) && fams.get(r.forb).base) return;
      const srcs = r.k === 'r' ? (r.src || []) : []; let room = cap;
      srcs.forEach((sv) => { room = Math.min(room, cnt(sv)); }); if (room <= 0) return;
      const srcVal = srcs.reduce((x, sv) => x + val1(sv), 0);
      const alts = r.alts.map((alt) => ({ alt, gain: alt.reduce((x, it) => x + (it.w ? val1(it.w) * (it.q || 1) : 0), 0) - srcVal })).filter((x) => x.gain > 1e-9).sort((x, y) => y.gain - x.gain);
      alts.forEach((x) => {
        if (room <= 0) return; const take = Math.min(room, wrAltCap(r, n, r.alts.indexOf(x.alt)));
        srcs.forEach((sv) => { fams.get(sv).cnt -= take; });
        x.alt.forEach((it) => { if (it.w && fams.get(it.w)) fams.get(it.w).cnt += take * (it.q || 1); });
        room -= take;
        cfg.push((take > 1 ? take + ' × ' : '') + x.alt.map((it) => (it.q > 1 ? it.q + ' × ' : '') + (Wahap.lang === 'en' ? it.e : it.n)).join(' + ') + (srcs.length ? ' (remplace ' + (r.sf || srcs).join(' + ') + ')' : ' (en plus)'));
      });
    });
    const lines = []; const G = t.groups, li = G ? G.findIndex((g) => g.leader) : -1; const leaderObj = CALC.obj === 'leader' && li >= 0;
    const objOf = (e) => (leaderObj && e.groupPv ? e.groupPv[li] : e.damage);
    fams.forEach((f) => {
      if (f.cnt <= 0) return; let best = null;
      f.ws.filter(inMode).forEach((w) => { let e; try { e = calcOne(w, melee, f.cnt, t, raw, ctx0); } catch (x) { return; } if (!best || objOf(e) > objOf(best.e)) best = { w, e }; });
      if (best) lines.push({ fam: f.name, n: f.cnt, base: f.base, w: best.w, e: best.e });
    });
    if (!lines.length) return null;
    const isPistol = (l) => /combat rapproch|pistol/i.test(l.w.abilities || '') && !melee;
    const main = lines.filter((l) => !isPistol(l)); let used = main.length ? main : lines;
    let leaderPv = 0, groupPv = null;
    if (G && G.length > 1) {
      /* allocation séquentielle : les armes les plus efficaces contre l'escorte tirent d'abord, celles qui valent le plus contre le meneur ensuite */
      if (leaderObj && used.length > 1) {
        const solo = (gs) => (l) => { try { return calcOne(l.w, melee, l.n, Object.assign({}, t, { groups: null, W: gs.W, sv: gs.sv, inv: gs.inv, fnp: gs.fnp }), raw, ctx0).damage; } catch (x) { return 0; } };
        const sc = used.map((l) => ({ l, k: (solo(G[li])(l) + 1e-6) / (solo(G[0])(l) + 1e-6) * (/precision/i.test(l.w.abilities || '') ? 1.5 : 1) }));
        used = sc.sort((x, y) => x.k - y.k).map((x) => x.l);
      }
      const pre = G.map(() => 0); let tot = 0, kl = 0;
      used = used.map((l) => { const e = calcOne(l.w, melee, l.n, Object.assign({}, t, { pre: pre.slice() }), raw, ctx0); (e.groupPv || []).forEach((v, i) => { pre[i] += v; }); tot += e.damage; kl += e.kills || 0; return Object.assign({}, l, { e }); });
      leaderPv = li >= 0 ? pre[li] : 0; groupPv = pre;
      return { total: tot, kills: kl, lines: used, used, cfg, leaderPv, groupPv, score: leaderObj ? leaderPv : tot };
    }
    const total = used.reduce((x, l) => x + l.e.damage, 0); const kills = used.reduce((x, l) => x + (l.e.kills || 0), 0);
    return { total, kills, lines: used, used, cfg, score: total };
  }
  const calcStratItems = (s, melee) => {
    const tx = String(s.text || ''); const m = tx.split(/EFFET\s*:/i); const eff = (m[1] || tx).trim(); const cond = (m[0] || '').replace(/^[\s\S]*?QUAND\s*:/i, '');
    return ptx(eff, { condText: cond, scope: /Shoot|Tir/i.test(s.phase || '') && /Fight|Combat/i.test(s.phase || '') ? null : (/Shoot|Tir/i.test(s.phase || '') ? 'ranged' : (/Fight|Combat/i.test(s.phase || '') ? 'melee' : null)) });
  };
  function calcBaseRaw(u) {
    const raw = []; let doctrines = [];
    (u.abilities || []).forEach((ab) => { if (/^Doctrines de combat/i.test(ab.name)) { doctrines = Effects.splitDoctrines(ab.text || ''); return; } ptx(ab.text || '').forEach((it) => raw.push({ it, ideal: false, o: { kind: 'unit', name: ab.name, sub: ab.from || '' } })); });
    return { raw, doctrines };
  }
  function calcCtx(u, melee, t, doctrine) {
    const kw = []; const add = (x) => { const n = normT(x); if (n) kw.push(n); };
    add(Wahap.factionName(CALC.atkFac)); (u.factionKw || []).forEach(add); (u.keywords || []).forEach(add);
    return { armyKw: kw, doctrines: doctrine ? [normT(doctrine.name)] : [], mode: melee ? 'melee' : 'ranged', unit: u, sit: melee ? { charged: true } : Object.assign({}, defaults().play.sit, { moved: 'stationary', halfRange: CALC.half !== false }), target: t };
  }
  function calcStratOk(s, ukw) {
    const p = splitWTE(Wahap.T(s.text)); const m = String(p.target || '').match(/cette unit[ée]s?\s+(.+?)\s*\.?\s*$/i);
    return Kw.ok(p.when, ukw, 'strat') && (!m || Kw.ok('une unité ' + m[1].replace(/\(.*?\)/g, '') + ' amie', ukw, 'strat')) && Kw.ok(p.target, ukw, 'strat');
  }
  function calcVariants(items) {
    const sets = {}, fixed = [];
    items.forEach((x) => { const k = x.it.altSet; if (k == null) fixed.push(x); else { const g = (sets[k] = sets[k] || {}); (g[x.it.altGroup] = g[x.it.altGroup] || []).push(x); } });
    let out = [fixed];
    Object.keys(sets).forEach((k) => { const gs = Object.keys(sets[k]).map((g) => sets[k][g]); const nx = []; out.forEach((o) => gs.forEach((g) => nx.push(o.concat(g)))); out = nx.slice(0, 12); });
    return out;
  }
  function calcOptimize1(u, melee, t) {
    const { raw: braw, doctrines } = calcBaseRaw(u); const isChar = calcIsChar(u);
    const cand = [{ doc: null }].concat(doctrines.map((d) => ({ doc: d })));
    const mk = (doc, extra) => braw.concat(doc ? ptx(doc.text).map((it) => ({ it, ideal: true, o: { kind: 'doctrine', name: doc.name } })) : []).concat(extra);
    /* choix « X ou Y » : on ne retient que l'alternative la plus efficace (une seule par groupe) */
    const run = (doc, extra) => {
      let bestR = null; const ctx = calcCtx(u, melee, t, doc);
      calcVariants(mk(doc, extra)).forEach((v) => { const r = calcUnitTotal(u, melee, t, v, ctx); if (r && (!bestR || r.score > bestR.score)) bestR = r; });
      return bestR;
    };
    /* doctrine : la meilleure seule */
    let bestDoc = null, bd = run(null, []); if (!bd) return null; const plain = bd;
    doctrines.forEach((d) => { const r = run(d, []); if (r && r.score > bd.score) { bd = r; bestDoc = d; } });
    let best = { res: bd, doc: bestDoc, det: null, strat: null, enh: null };
    const uch = u.chap || CALC.atkCh || '';
    (CALC.atkDets || []).forEach((d) => {
      const dc = chOfDet(d); if (dc && uch && dc !== uch) return; /* détachement d'un autre chapitre : interdit */
      const ukw = Object.assign({}, u, { chapter: uch || dc });
      const dr = []; (d.abilities || []).forEach((ab) => ptx(ab.text || '').forEach((it) => dr.push({ it, ideal: true, o: { kind: 'det', name: ab.name, sub: d.name } })));
      let cur = run(bestDoc, dr); if (!cur) return; let pick = { res: cur, strat: null, enh: null };
      const ph = melee ? /Fight|Any/i : /Shoot|Any/i;
      (d.strats || []).filter((s) => /Your|Either/i.test(s.turn || '') && ph.test(s.phase || '') && calcStratOk(s, ukw)).forEach((s) => {
        const items = calcStratItems(s, melee).map((it) => ({ it, ideal: true, o: { kind: 'strat', name: s.name, sub: s.cp + ' PC' } })); if (!items.length) return;
        const r = run(bestDoc, dr.concat(items)); if (r && r.score > pick.res.score + 1e-9) pick = { res: r, strat: s, enh: null, sItems: items };
      });
      if (isChar) (d.enh || []).filter((en) => Kw.ok(T0(en.text), ukw, 'enh')).forEach((en) => {
        const items = ptx(en.text || '').map((it) => ({ it, ideal: true, o: { kind: 'enh', name: en.name } })); if (!items.length) return;
        const r = run(bestDoc, dr.concat(pick.sItems || [], items)); if (r && r.score > pick.res.score + 1e-9) pick = Object.assign({}, pick, { res: r, enh: en });
      });
      if (pick.res.score > best.res.score + 1e-9) best = { res: pick.res, doc: bestDoc, det: d, strat: pick.strat, enh: pick.enh };
    });
    return { plain, best };
  }
  /* unité cible effective : escouade + meneur + appui choisis */
  function calcTgtSized(tu) {
    const z = (tu.sizes || []).find((x) => x[0] === CALC.tgtN) || (tu.sizes || [])[0];
    return z ? Object.assign({}, tu, { models: String(z[0]), pts: z[1] }) : tu;
  }
  function calcTgtEff(tu0) {
    const tu = calcTgtSized(tu0);
    const att = [['tgtLeader', 'leader'], ['tgtSupport', 'support']].map(([k]) => CALC.tgtUnits.find((x) => x.id === CALC[k])).filter(Boolean).map((l) => Object.assign({}, l, { attachedTo: tu.id, models: '1', cur: null }));
    return eff({ units: [tu].concat(att) }, tu);
  }
  function calcTgtOptions(tu, role) {
    return CALC.tgtUnits.filter((l) => l.id !== tu.id && l.leadsIds.includes(tu.wid) && (l.isSupp ? 'support' : 'leader') === role);
  }
  function calcTgtRows() {
    const tu0 = CALC.tgtUnits.find((x) => x.id === CALC.tgtUnit); if (!tu0 || !CALC.atkUnits.length) return null;
    const tu = calcTgtSized(tu0); const tee = calcTgtEff(tu0); const t = targetFrom(tee); t.defRaw = []; (tee.abilities || []).forEach((ab) => { if (!isStructural(ab.name)) ptx(ab.text || '').forEach((it) => { if (it.side === 'def') t.defRaw.push({ it, ideal: false, def: true, o: { kind: 'enemy', name: ab.name, sub: ab.from || tee.name, from: ab.from || '' } }); }); }); const melee = CALC.mode === 'fight'; t.inCover = !melee && CALC.cover; t.stealth = false;
    const sig = [CALC.tgtUnit, CALC.tgtN, CALC.atkFac, CALC.mode, CALC.cover, CALC.atkSize, CALC.atkCh, CALC.half, CALC.tgtLeader, CALC.tgtSupport, CALC.obj].join('|'); const opt = CALC.opt && CALC.opt.sig === sig ? CALC.opt : null;
    const rows = CALC.atkUnits.filter((u) => !CALC.atkCh || !u.chap || u.chap === CALC.atkCh).map((u) => {
      const ctx0 = calcCtx(u, melee, t, null); const { raw } = calcBaseRaw(u); const r = calcUnitTotal(u, melee, t, raw, ctx0); if (!r) return null;
      const o = opt && opt.map[u.id]; return { u, r, o, score: o ? o.best.res.score : r.score };
    }).filter(Boolean).sort((x, y) => y.score - x.score);
    return { t, tu, rows, melee, opt, sig, tm: Math.max(1, t.groups && t.groups.length > 1 ? t.groups.reduce((n, g) => n + (+g.models || 0), 0) : parseInt(tu.models, 10) || 1) };
  }
  const calcTuOptions = () => {
    const q = Wahap.norm(CALC.tgtQ || '');
    const us = CALC.tgtUnits.filter((u) => !q || Wahap.norm(u.name).includes(q) || u.id === CALC.tgtUnit);
    return `<option value="">— choisir une unité${q ? ' (' + us.filter((u) => u.id !== CALC.tgtUnit || Wahap.norm(u.name).includes(q)).length + ')' : ''} —</option>` + us.map((u) => `<option value="${u.id}" ${CALC.tgtUnit === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
  };
  /* fenêtre de lecture d'un détachement / stratagème / amélioration / doctrine retenus par l'optimisation */
  function calcViewBox() {
    if (!CALC.view) return '';
    const [uid2, kind] = String(CALC.view).split(':'); const o = CALC.opt && CALC.opt.map[uid2]; const b = o && o.best; if (!b) return '';
    let h = '';
    if (kind === 'det' && b.det) { const d = b.det; h = `<h2>${wt(d.name)}</h2>` + (d.abilities || []).map((a) => `<details class="note" open><summary><b>${wt(a.name)}</b></summary><div>${wt(a.text)}</div></details>`).join(''); }
    else if (kind === 'strat' && b.strat) { const a = b.strat; h = `<h2>${wt(a.name)} <span class="muted">· ${esc(a.cp)} PC</span></h2><div class="muted">${esc(stType(a.type))}${b.det ? ' · ' + wt(b.det.name) : ''}</div><div>${wt(a.text)}</div>`; }
    else if (kind === 'enh' && b.enh) { const a = b.enh; h = `<h2>${wt(a.name)}</h2><div class="muted">${esc(a.cost)} pts${b.det ? ' · ' + wt(b.det.name) : ''}</div><div>${wt(a.text)}</div>`; }
    else if (kind === 'doc' && b.doc) { h = `<h2>${wt(b.doc.name)}</h2><div>${wt(b.doc.text)}</div>`; }
    else return '';
    return Modal.sheet(h, 'calcShowClose');
  }
  function viewCalcTarget() { return viewCalcTarget0() + calcViewBox(); }
  function viewCalcTarget0() {
    const ix = calcIx(); let h = '';
    h += '<div class="card"><h2>Cible</h2>';
    if (!ix) h += '<p class="muted">Chargement de la base…</p>';
    else {
      h += `<label>Codex de la cible</label>${facSel(ix, 'data-calctf', CALC.tgtFac, '— choisir un codex —')}`;
      if (CALC.tgtFac && CALC.tgtUnits.length) h += `<label style="margin-top:8px">Unité cible</label><input type="text" data-calctq="1" placeholder="Filtrer par nom…" value="${esc(CALC.tgtQ || '')}" style="margin-bottom:6px"><select data-calctu="1">${calcTuOptions()}</select>`;
      { const tz = CALC.tgtUnits.find((x) => x.id === CALC.tgtUnit); if (tz && (tz.sizes || []).length > 1) { const cur = calcTgtSized(tz).models; h += `<label style="margin-top:8px">Effectif de la cible</label><div class="chips" style="margin:6px 0 4px">${tz.sizes.map((z) => chip(z[0] + ' fig. · ' + z[1] + ' pts', String(z[0]) === String(cur), `data-act="calcTgtN" data-val="${z[0]}"`)).join('')}</div>`; } }
      { const tu0 = CALC.tgtUnits.find((x) => x.id === CALC.tgtUnit); if (tu0) [['leader', 'Meneur', 'tgtLeader'], ['support', 'Appui', 'tgtSupport']].forEach(([role, lab, k]) => { const os = calcTgtOptions(tu0, role); if (os.length) h += `<label style="margin-top:8px">${lab} attaché (optionnel)</label><select data-calcatt="1" data-key="${role}"><option value="">— aucun —</option>${os.map((u) => `<option value="${u.id}" ${CALC[k] === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>`; }); }
      if (CALC.tgtLeader) h += `<label style="margin-top:8px">Objectif du classement</label><div class="chips" style="margin:6px 0 4px">${chip('Détruire toute la cible', CALC.obj !== 'leader', 'data-act="calcObj" data-val="pv"')}${chip('Tuer le meneur', CALC.obj === 'leader', 'data-act="calcObj" data-val="leader"')}</div>${CALC.obj === 'leader' ? '<p class="muted" style="margin:0">Les armes les plus efficaces contre l\'escorte tirent en premier ; Précision alloue ses touches critiques au meneur.</p>' : ''}`;
      const tu = CALC.tgtUnits.find((x) => x.id === CALC.tgtUnit);
      if (tu) h += unitStatLine(eff({ units: [tu] }, tu));
    }
    if (CALC.tgtMsg) h += `<div class="note" style="margin-top:8px">${esc(CALC.tgtMsg)}</div>`;
    h += '</div><div class="card"><h2>Unités attaquantes</h2>';
    if (ix) h += `<label>Codex à classer</label>${facSel(ix, 'data-calcaf', CALC.atkFac, '— choisir un codex —')}`;
    if (ix && CALC.atkFac === 'SM') h += `<label style="margin-top:8px">Chapitre</label><select data-calcch="1"><option value="">— tous les chapitres —</option>${abc(CHAPTERS.SM, (c) => c[1]).map((c) => `<option value="${esc(c[0])}" ${CALC.atkCh === c[0] ? 'selected' : ''}>${esc(c[1])}</option>`).join('')}</select>`;
    h += `<div class="chips" style="margin:10px 0">${chip('🎯 Tir', CALC.mode === 'shoot', 'data-act="calcMode" data-val="shoot"')}${chip('⚔️ Corps à corps', CALC.mode === 'fight', 'data-act="calcMode" data-val="fight"')}${CALC.mode === 'fight' ? '' : chip('Cible à couvert', CALC.cover, 'data-act="calcCover"') + chip('À mi-portée', CALC.half !== false, 'data-act="calcHalf"')}</div>`;
    h += `<label>Effectif des unités</label><div class="chips" style="margin:0 0 6px">${chip('Minimum', CALC.atkSize === 'min', 'data-act="calcSize" data-val="min"')}${chip('Maximum', CALC.atkSize !== 'min', 'data-act="calcSize" data-val="max"')}</div></div>`;
    const r = calcTgtRows();
    if (!r) return h + '<p class="muted" style="text-align:center">Choisis une unité cible et un codex à classer.</p>';
    h += `<div class="card"><h2>Classement — ${esc(Wahap.factionName(CALC.atkFac))} contre ${esc(r.tu.name)}${[CALC.tgtLeader, CALC.tgtSupport].map((id) => CALC.tgtUnits.find((x) => x.id === id)).filter(Boolean).map((x) => ' + ' + esc(x.name)).join('')}</h2>`;
    h += `<button class="btn ${r.opt ? 'ghost' : ''}" style="width:100%" data-act="calcOptimize" ${CALC.optBusy ? 'disabled' : ''}>${CALC.optBusy ? esc(CALC.tgtMsg || 'Optimisation…') : r.opt ? '🔄 Relancer l\'optimisation' : '⚙️ Chercher la meilleure combinaison'}</button>`;
    const cap = r.rows.length > 25 && !CALC.rankAll ? 20 : r.rows.length;
    r.rows.slice(0, cap).forEach((x, i) => {
      const sz = calcSize(x.u); const res = x.o ? x.o.best.res : x.r; const pts = sz.pts;
      const combo = x.o ? [x.o.best.det ? 'Détachement : ' + x.o.best.det.name : 'sans détachement', x.o.best.doc ? x.o.best.doc.name : '', x.o.best.strat ? 'Stratagème : ' + x.o.best.strat.name + ' (' + x.o.best.strat.cp + ' PC)' : '', x.o.best.enh ? 'Amélioration : ' + x.o.best.enh.name : ''].filter(Boolean) : [];
      h += `<details class="strat" data-tu="${x.u.id}" ${(CALC.tgtOpen || {})[x.u.id] ? 'open' : ''}><summary><div class="row sp"><span class="nm">${i === 0 ? '★ ' : ''}${esc(x.u.name)} <span class="muted">× ${sz.n}</span></span><span class="cp">${r.t.groups && CALC.obj === 'leader' && res.groupPv ? 'Meneur ≈ ' + res.leaderPv.toFixed(1) + ' / ' + r.t.groups.find((g) => g.leader).W + ' PV' : '≈ ' + res.total.toFixed(1) + ' PV'}</span></div><div class="muted">≈ ${Math.min(res.kills, r.tm).toFixed(1)} fig. tuée(s) sur ${r.tm}${pts ? ' · ' + pts + ' pts' : ''}${r.t.groups && CALC.obj === 'leader' ? ' · total ≈ ' + res.total.toFixed(1) + ' PV' : ''}${x.o ? ' · sans optimisation ≈ ' + (r.t.groups && CALC.obj === 'leader' ? x.r.leaderPv : x.r.total).toFixed(1) : ''}</div>${combo.length ? `<div style="margin-top:4px"><b>Meilleure combinaison</b> : ${combo.map(esc).join(' · ')}</div>` : ''}</summary>`;
      if (x.o) { const bb = x.o.best; const lk = [bb.det ? ['det', 'Détachement : ' + bb.det.name] : null, bb.doc ? ['doc', bb.doc.name] : null, bb.strat ? ['strat', 'Stratagème : ' + bb.strat.name] : null, bb.enh ? ['enh', 'Amélioration : ' + bb.enh.name] : null].filter(Boolean); if (lk.length) h += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px;margin:6px 0">${lk.map(([k, l]) => `<button class="chip" style="width:100%;justify-content:flex-start;text-align:left" data-act="calcShow" data-val="${x.u.id}:${k}">📖 ${esc(l)}</button>`).join('')}</div>`; }
      if (res.cfg && res.cfg.length) h += `<div class="note"><b>Configuration retenue</b><br>${res.cfg.map(esc).join('<br>')}</div>`;
      res.lines.forEach((y) => {
        const e = y.e; h += `<div class="note"><b>${esc(y.w.name)}</b> <span class="muted">× ${y.n}${y.base ? '' : ' (option)'} · ${y.w.range === 'Mêlée' ? 'Mêlée' : esc(String(y.w.range))} · A${esc(y.w.A)} · ${esc(y.w.skill)} · F${esc(y.w.S)} · PA${esc(y.w.AP)} · D:${esc(y.w.D)}${y.w.abilities ? ' · ' + esc(y.w.abilities) : ''}</span>
          <div class="exp"><div><b>${e.hits.toFixed(1)}</b><span>touches</span></div><div><b>${e.wounds.toFixed(1)}</b><span>blessures</span></div><div><b>${e.unsaved.toFixed(1)}</b><span>non sauvées</span></div><div><b>${e.damage.toFixed(1)}</b><span>PV perdus</span></div></div>${calcDetailHtml(e, e.fx)}</div>`;
      });
      h += '</details>';
    });
    if (cap < r.rows.length) h += `<div class="row" style="margin-top:8px"><button class="btn small ghost grow" data-act="calcRankAll">Afficher les ${r.rows.length - cap} autres unités</button></div>`;
    else if (r.rows.length > 25) h += '<div class="row" style="margin-top:8px"><button class="btn small ghost grow" data-act="calcRankAll">Réduire la liste</button></div>';
    return h + '</div>';
  }
  function viewCalc() {
    const R = calcStash || S; const a = army();
    const libs = R.armies.filter((x) => !x.gameOf);
    const chipsOf = (items, cur, act) => `<div class="chips" style="margin:6px 0 10px">${items.map(([v, l]) => chip(esc(l), cur === v, `data-act="${act}" data-val="${esc(v)}"`)).join('')}</div>`;
    let h = hd('Calculs');
    h += `<div class="seg" style="margin:0 0 10px"><button class="${CALC.src === 'game' ? 'on' : ''}" data-act="calcSrc" data-val="game">⚔️ Bataille</button><button class="${CALC.src === 'manual' ? 'on' : ''}" data-act="calcSrc" data-val="manual">✋ Manuel</button><button class="${CALC.src === 'target' ? 'on' : ''}" data-act="calcSrc" data-val="target">🎯 Cible</button></div>`;
    if (CALC.src === 'target') return h + viewCalcTarget();
    const ready = !!(a && CALC.enemy);
    const sum = `${a ? esc(a.name) : '<i>aucune liste</i>'} <span class="muted">contre</span> ${CALC.enemy ? esc(CALC.enemy.name) : '<i>aucune liste adverse</i>'}`;
    h += `<div class="card"><div class="row sp" data-act="calcToggle" style="cursor:pointer"><b>${sum}</b><span class="muted">${CALC.open ? '▾' : '▸'}</span></div>`;
    if (CALC.open) {
      if (CALC.src === 'game') {
        h += '<div style="height:6px"></div>';
        const games = gamesSorted(); const items = (R.inGame && R.armyId ? [['cur', '⚔️ Bataille en cours' + (R.gameName ? ' — ' + R.gameName : '')]] : []).concat(games.filter((g) => !(R.inGame && g.id === R.gameId)).map((g) => { const i = gameInfo(g); return [g.id, i.title + ' · ' + i.date]; }));
        h += items.length ? `<label>Bataille</label>${chipsOf(items, CALC.gameSel, 'calcGame')}` : '<p class="muted">Aucune bataille enregistrée. Utilise « Manuel » ou crée une bataille.</p>';
        if (items.length) h += '<p class="muted" style="margin:0">Par défaut : la dernière bataille. Touche une autre bataille pour la choisir.</p>';
      } else {
        const items = abc(libs, (x) => x.name).map((x) => [x.id, x.name]);
        h += items.length ? `<h2>Ma liste</h2>${chipsOf(items, CALC.myLib, 'calcMy')}` : '<p class="muted">Aucune liste : crée ou importe-en une dans l\'onglet « Listes ».</p>';
        h += `<h2 style="margin-top:10px">Liste adverse</h2><div class="seg"><button class="${CALC.opSrc === 'app' ? 'on' : ''}" data-act="calcOpSrc" data-val="app">📚 Mes listes</button><button class="${CALC.opSrc === 'aln' ? 'on' : ''}" data-act="calcOpSrc" data-val="aln">📄 Import ALN</button><button class="${CALC.opSrc === 'def' ? 'on' : ''}" data-act="calcOpSrc" data-val="def">🧪 Par défaut</button></div>`;
        if (CALC.opSrc === 'app') h += items.length ? chipsOf(items, CALC.opLib, 'calcOp') : '<p class="muted">Aucune liste dans l\'appli.</p>';
        else if (CALC.opSrc === 'aln') h += `<p class="muted" style="margin-top:0">PDF ALN ou PDF exporté par NoobHammer40k, ou export texte.</p><label class="btn" style="display:inline-block;margin:0;cursor:pointer">📄 Importer un PDF<input type="file" id="pdfCalcEnemy" accept=".pdf,application/pdf" hidden></label><details style="margin-top:10px"><summary>Ou coller un export texte / BBCode</summary><textarea id="calcEnemyText" placeholder="Orks : Liste adverse&#10;Boyz (10) : 90 pts"></textarea><button class="btn small" style="margin-top:8px" data-act="calcImportText">Importer la liste</button></details>`;
        else h += '<p class="muted" style="margin-top:0">Choisis la cible plus bas : « Infanterie de base » (une unité par faction) ou « Par faction ».</p>';
      }
      if (CALC.msg && !(CALC.src === 'manual' && CALC.opSrc === 'def')) h += `<div class="note">${esc(CALC.msg)}</div>`;
    }
    h += '</div>';
    if (!a) return h + '<p class="muted" style="text-align:center">Choisis ta liste pour commencer.</p>';
    if (!a.units.length) return h + '<p class="muted" style="text-align:center">Cette liste ne contient aucune unité.</p>';
    if (!unit()) S.play.unitId = (topUnits(a)[0] || {}).id || null;
    const ub = unit(); const u = eff(a, ub);
    const label = (x) => { const e = eff(a, x); return (alive(x) ? '' : '☠ ') + esc(x.name) + (e.leaders.length ? ' (+ ' + e.leaders.map((l) => esc(l.name)).join(', ') + ')' : ''); };
    h += `<div class="chips" style="margin-bottom:10px">${chip('🎯 Tir', CALC.mode === 'shoot', 'data-act="calcMode" data-val="shoot"')}${chip('⚔️ Corps à corps', CALC.mode === 'fight', 'data-act="calcMode" data-val="fight"')}</div>`;
    h += `<div class="card"><label>Unité</label><select data-bind="play.unitId">${abc(topUnits(a), (x) => x.name).map((x) => `<option value="${x.id}" ${x.id === ub.id ? 'selected' : ''}>${label(x)}</option>`).join('')}</select>
      ${unitStatLine(u)}<div style="margin-top:8px">${modelsCtl('mine', ub, 'Figurines')}${u.leaders.map((l) => modelsCtl('mine', l, (roleOf(l) === 'support' ? 'Appui' : 'Meneur') + ' — ' + l.name)).join('')}</div></div>`;
    if (!CALC.enemy) h += '<div class="note">Choisis aussi une liste adverse pour comparer les cibles (sinon saisis le profil de la cible à la main).</div>';
    return h + attackCard(u, true);
  }
  function battleCard() {
    const b = S.battle; if (!b || !b.pm) return '';
    return primCard(b.pm, b.names || bwNames());
  }
  function ngBody() {
    const ng = S.ui.ng || {}; const a = army(); const lib = libArmies();
    const seg = (act, cur, items) => `<div class="seg">${items.map(([v, l]) => `<button type="button" class="${cur === v ? 'on' : ''}" data-act="${act}" data-val="${v}">${l}</button>`).join('')}</div>`;
    let h = `<label>Type de bataille</label>${seg('ngMode', ng.mode || '', [['local', '🏠 Locale'], ['online', '🌐 En ligne']])}`;
    if (!ng.mode) return { h: h + '<p class="muted">Locale : vous jouez à la même table. En ligne : chacun sur son appareil, avec un code ou en invitant un ami.</p>', can: false };
    h += `<label>Ma liste d'armée</label><select data-bind="armyId">${abc(lib, (x) => x.name).map((x) => `<option value="${x.id}" ${x.id === S.armyId ? 'selected' : ''}>${esc(x.name)}</option>`).join('') || '<option value="">(aucune armée)</option>'}</select>
      ${a ? '' : '<div class="warn" style="margin-top:8px">Importe ou crée d\'abord une armée (onglet Listes).</div>'}
      <label style="margin-top:8px">Nom de la bataille (facultatif)</label><input type="text" data-bind="ui.ngName" value="${esc(S.ui.ngName || '')}" placeholder="${esc(defaultGameName())}">`;
    if (ng.mode === 'local') {
      h += `<label style="margin-top:8px">Liste de l'adversaire</label>`;
      if (S.enemy) h += `<div class="note">Adversaire : <b>${esc(S.enemy.name)}</b>${S.enemy.live ? ' (en direct)' : ''} · ${S.enemy.units.length} unités.${S.enemy.live ? '' : ' <button class="btn small ghost" data-act="enemyDrop">Changer</button>'}</div>`;
      else {
        h += seg('ngEnemy', ng.enemy || '', [['', 'Plus tard'], ['pdf', '📄 Importer un PDF'], ['app', '📚 Mes listes']]);
        if (ng.enemy === 'pdf') h += enemyImportCard();
        else if (ng.enemy === 'app') h += lib.length ? `<div class="chips" style="margin-top:8px">${lib.map((x) => `<button type="button" class="chip" data-act="ngEnemyApp" data-val="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '<p class="muted">Aucune liste dans l\'appli.</p>';
        else h += '<p class="muted">Tu pourras aussi l\'ajouter plus tard, pendant la partie.</p>';
      }
    } else {
      const on = frOn();
      h += `<label style="margin-top:8px">Comment inviter l'adversaire ?</label>${seg('ngOnline', ng.online || 'code', [['code', '🔑 Avec un code'], ['friend', '👥 Inviter un ami']])}`;
      if ((ng.online || 'code') === 'code') h += '<p class="muted">Un code à 5 caractères sera créé : donne-le à ton adversaire, qui le saisit dans « Rejoindre une partie ».</p>';
      else if (!on) h += '<div class="warn">Connecte-toi à ton compte (page d\'accueil) pour inviter un ami.</div>';
      else if (!FR.friends.length) h += '<div class="muted">Tu n\'as pas encore d\'ami : ajoute-en depuis la page d\'accueil.</div>';
      else h += `<div class="chips">${FR.friends.map((f) => `<button type="button" class="chip${ng.friend === f.uid ? ' on' : ''}" data-act="ngFriend" data-val="${esc(f.uid)}">${esc(f.pseudo)}</button>`).join('')}</div>`;
    }
    const can = !!a && (ng.mode === 'local' || (ng.online || 'code') === 'code' || !!ng.friend);
    return { h, can };
  }
  function viewHub() {
    let h = hd(L('Batailles', 'Battles')) + (S.bw && !S.bw.open ? '<div class="row" style="margin-bottom:8px"><button class="btn ghost grow" data-act="bwResume">▶ ' + L('Reprendre la bataille en préparation', 'Resume the battle being set up') + '</button><button class="btn danger" data-act="bwDrop" title="Abandonner la préparation">🗑</button></div>' : '');
    h += '<div class="hubbtns"><button class="btn" data-act="bwNew" data-val="local">🏠 ' + L('Créer une partie locale', 'Create a local game') + '</button><button class="btn" data-act="bwNew" data-val="online">🌐 ' + L('Créer une partie en ligne', 'Create an online game') + '</button><button class="btn" data-act="hubJoin">🔑 ' + L('Rejoindre une partie en ligne', 'Join an online game') + '</button></div>';
    h += frInvitesHtml() ? `<div class="card"><h2>Invitations</h2>${frInvitesHtml()}</div>` : '';
    if (S.ui.joinOpen || net.status !== 'off') h += onlineCard();
    h += gamesCard();
    return h;
  }
  function viewGame() {
    if (bwOn()) return viewBattle();
    if (!S.inGame) return viewHub();
    const onlineOn = !!(S.net.code && net.status !== 'off');
    const showE = !!S.ui.enemyView;
    const head = `<div class="row sp" style="margin-bottom:8px">${showE ? '<button class="btn small ghost" data-act="enemyView" data-val="">← Partie</button>' : '<button class="btn small ghost" data-act="gameClose">← Batailles</button>'}<span class="muted" style="flex:1;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${S.gameId ? esc(S.gameName) : 'Partie'}</span><button class="btn small ${showE ? '' : 'ghost'}" data-act="enemyView" data-val="${showE ? '' : '1'}" title="Liste de l'adversaire">⚔️ Adversaire</button><button class="btn small" data-act="gameSave">💾</button></div>`;
    if (showE) return head + viewEnemy().replace('<h1>Armée adverse</h1>', '');
    const sub = army() ? `<div class="muted" style="margin:-4px 0 8px;text-align:center">Liste associée : <b>${esc(army().name)}</b></div>` : '';
    const online = onlineOn ? `<details style="margin-bottom:10px"><summary>🌐 Partie en ligne${net.status === 'on' ? ' — connecté' : ''}</summary>${onlineCard()}</details>` : '';
    return head + sub + battleCard() + viewPlay().replace('<h1>NoobHammer40k</h1>', '').replace(/^/, online);
  }

  /* ---------- Actions ---------- */
  const gSnap = () => ({ gm: JSON.stringify(S.gm), round: S.round, mine: S.mine, cp: S.cp });
  const actions = {
    enemyView(v) { if (v) { S.ui.enemyView = true; if (!window.__nhEnemyHist) { window.__nhEnemyHist = true; try { history.pushState({ nh: 1 }, ''); } catch (e) { /* ignoré */ } } } else { S.ui.enemyView = false; if (window.__nhEnemyHist) { window.__nhEnemyHist = false; try { history.back(); } catch (e) { /* ignoré */ } } } },
    tab(v) {
      if (v === 'calc' && S.tab !== 'calc' && S.tab !== 'game' && CALC.auto) { Object.assign(CALC, { src: 'manual', myLib: '', opLib: '', gameSel: '', enemy: null, armyId: null, open: true, msg: '', auto: false }); calcFresh(); }
      if (v === 'calc' && S.tab === 'game' && S.inGame && S.armyId && (CALC.gameSel !== 'cur' || !CALC.armyId || (S.enemy && (!CALC.enemy || CALC.enemy.name !== S.enemy.name)))) { CALC.src = 'game'; actions.calcGame('cur'); CALC.auto = true; }
      if (v === 'calc' && !CALC.dflt && !CALC.armyId && !CALC.myLib) {
        CALC.dflt = true; const last = gamesSorted()[0];
        if (S.inGame && S.armyId) { CALC.src = 'game'; actions.calcGame('cur'); CALC.auto = true; }
        else if (last) { CALC.src = 'game'; actions.calcGame(last.id); }
      }
      if (v === 'build' && S.tab !== 'build') { B.cm = ''; S.editUnit = null; bsave(); } S.tab = v; },
    set(v, el) { const val = v === 'true' ? true : v === 'false' ? false : isNaN(v) || v === '' ? v : +v; setPath(el.dataset.path, val); },
    setUi(v, el) { S.ui[el.dataset.path] = v; },
    toggle(v, el) { setPath(el.dataset.path, !getPath(el.dataset.path)); },
    step(v, el) { setPath(el.dataset.path, (+getPath(el.dataset.path) || 0) + +v); },
    models(v, el) {
      if (liveEnemy(el.dataset.who)) return;
      const ar = el.dataset.who === 'enemy' ? S.enemy : army(); const u = ar && ar.units.find((x) => x.id === el.dataset.id); if (!u) return;
      const before = curModels(u); u.cur = clamp(before + +v, 0, maxModels(u));
      if (before === 0 && u.cur > 0) delete u.hp;
      if (u.cur === 0 && maxModels(u) === 1) u.hp = 0;
      if (el.dataset.who === 'enemy') syncTarget(); S.play.nModelsUnit = null;
    },
    hp(v, el) {
      if (liveEnemy(el.dataset.who)) return;
      const ar = el.dataset.who === 'enemy' ? S.enemy : army(); const u = ar && ar.units.find((x) => x.id === el.dataset.id); if (!u) return;
      u.hp = clamp(curHp(u) + +v, 0, parseInt(u.W, 10) || 1);
      u.cur = u.hp === 0 ? 0 : Math.max(1, curModels(u));
      if (el.dataset.who === 'enemy') syncTarget();
    },
    resetModels(v, el) {
      if (liveEnemy(el.dataset.who)) return;
      const ar = el.dataset.who === 'enemy' ? S.enemy : army(); if (!ar || !confirm('Rétablir l\'effectif complet de toutes les unités ?')) return;
      ar.units.forEach((u) => { delete u.cur; delete u.hp; }); S.play.nModelsUnit = null; syncTarget();
    },
    aim(id, el) { S.play.targetUnitId = (S.tab === 'calc' && S.play.targetUnitId === id) ? null : id; syncTarget(); if (el && el.dataset.go) { S.tab = 'game'; S.inGame = true; } },
    removeEnemy() { if (!confirm('Retirer l\'armée adverse ?')) return; S.enemy = null; S.play.targetUnitId = null; },
    importEnemyList() {
      const r = Importer.parseList(document.getElementById('enemyText').value, impOpts());
      if (!r.units.length) { S.ui.enemyMsg = 'Aucune unité reconnue. Il me faut des lignes du type « Boyz (10) : 90 pts ».'; return; }
      S.enemy = Object.assign(makeArmy(r, null), { rules: [], strats: [] }); S.play.targetUnitId = null;
      S.ui.enemyMsg = `Armée adverse importée : ${S.enemy.units.length} unité(s). Sans profils : ajoute un PDF ALN pour avoir armes et aptitudes.`;
    },
    ngMode(v) { if (!S.inGame && S.enemy && v === 'local') { S.enemy = null; S.play.targetUnitId = null; S.ui.enemyMsg = ''; } S.ui = Object.assign({}, S.ui, { ng: Object.assign({}, S.ui.ng, { mode: v }) }); },
    ngEnemy(v) { S.ui = Object.assign({}, S.ui, { ng: Object.assign({}, S.ui.ng, { enemy: v }) }); },
    ngEnemyApp(id) { const src = libArmies().find((x) => x.id === id); if (!src) return; S.enemy = enemyFromArmy(src, S.armyRules[src.id], S.customStrats.filter((s) => s.armyId === src.id)); S.play.targetUnitId = null; S.ui.enemyMsg = `Armée adverse : « ${src.name} » (liste de l'appli).`; },
    ngOnline(v) { S.ui = Object.assign({}, S.ui, { ng: Object.assign({}, S.ui.ng, { online: v }) }); },
    ngFriend(v) { S.ui = Object.assign({}, S.ui, { ng: Object.assign({}, S.ui.ng, { friend: v }) }); },
    calcOpSrc(v) { CALC.opSrc = v; CALC.msg = ''; if (v === 'def' && CALC.defTab === 'base' && !(CALC.enemy && CALC.defBasics && CALC.enemy.units === CALC.defBasics)) return actions.calcDefBase(); },
    calcImportText() {
      const r = Importer.parseList((document.getElementById('calcEnemyText') || {}).value || '', impOpts());
      if (!r.units.length) { CALC.msg = 'Aucune unité reconnue. Il me faut des lignes du type « Boyz (10) : 90 pts ».'; return; }
      calcSetEnemy(Object.assign(makeArmy(r, null), { rules: [], strats: [] })); CALC.opLib = ''; CALC.defFac = ''; CALC.msg = `Liste adverse importée : ${CALC.enemy.units.length} unité(s). Sans profils : importe plutôt un PDF ALN.`; CALC.open = !CALC.armyId;
    },
    calcDefTab(v) { CALC.defTab = v; CALC.msg = ''; if (v === 'base') return actions.calcDefBase(); if (CALC.defFac) return actions.calcDef(CALC.defFac); CALC.enemy = null; },
    async calcDefBase() {
      if (!CALC.defBasics) {
        CALC.msg = 'Chargement des factions…'; render();
        try {
          await Wahap.ready(); const out = [];
          for (const fi of Wahap.index().factions) { let f; try { f = await Wahap.faction(fi.id); } catch (e) { continue; } const d = calcBasicDs(f, fi.id); if (!d) continue; const u = calcUnitFrom(d); u.name = `${u.name} (${fi.name})`; out.push(u); }
          CALC.defBasics = out;
        } catch (e) { CALC.msg = 'Chargement impossible (' + (e.message || 'erreur') + ').'; render(); return; }
      }
      CALC.opLib = ''; calcSetEnemy({ id: uid(), name: 'Infanterie de base — toutes factions', detachments: [], units: CALC.defBasics, rules: [], strats: [] });
      CALC.msg = `${CALC.defBasics.length} factions : une unité de base chacune.`; CALC.open = !CALC.armyId; render();
    },
    async calcDef(v) {
      CALC.defFac = v; CALC.defUnit = ''; CALC.opLib = ''; CALC.enemy = null;
      if (!v) { CALC.msg = ''; render(); return; }
      CALC.msg = 'Chargement…'; render();
      try {
        const f = await Wahap.faction(v); const list = f.units.filter((x) => x.fac === v).sort((a, b) => (Wahap.norm(a.name) < Wahap.norm(b.name) ? -1 : 1)).map(calcUnitFrom);
        if (!list.length) { CALC.msg = 'Aucune unité dans cette faction.'; render(); return; }
        calcSetEnemy({ id: uid(), name: Wahap.factionName(v) + ' — toutes les unités', faction: Wahap.factionName(v), detachments: [], units: list, rules: [], strats: [] });
        CALC.msg = `${list.length} unités de ${Wahap.factionName(v)} chargées.`; CALC.open = !CALC.armyId;
      } catch (e) { CALC.msg = 'Chargement impossible (' + (e.message || 'erreur') + ').'; }
      render();
    },
    async calcTgtFac(v) {
      CALC.tgtFac = v; CALC.tgtUnits = []; CALC.tgtUnit = ''; CALC.tgtMsg = ''; if (!v) { render(); return; }
      CALC.tgtMsg = 'Chargement…'; render();
      try { const f = await Wahap.faction(v); CALC.tgtUnits = f.units.filter((x) => x.fac === v).sort((a, b) => (Wahap.norm(a.name) < Wahap.norm(b.name) ? -1 : 1)).map(calcUnitFrom); CALC.tgtMsg = CALC.tgtUnits.length ? '' : 'Aucune unité dans ce codex.'; } catch (e) { CALC.tgtMsg = 'Chargement impossible (' + (e.message || 'erreur') + ').'; }
      render();
    },
    calcTgtUnit(v) { CALC.tgtUnit = v; CALC.tgtN = 0; CALC.tgtLeader = ''; CALC.tgtSupport = ''; CALC.opt = null; },
    calcTgtN(v) { CALC.tgtN = +v; CALC.opt = null; },
    calcShow(v) { CALC.view = v; },
    calcShowClose() { CALC.view = null; },
    calcObj(v) { CALC.obj = v; CALC.opt = null; },
    calcTgtAtt(v, d) { CALC[d.key === 'support' ? 'tgtSupport' : 'tgtLeader'] = v; CALC.opt = null; },
    async calcAtkFac(v) {
      CALC.atkFac = v; CALC.atkCh = ''; CALC.atkUnits = []; CALC.tgtMsg = ''; if (!v) { render(); return; }
      CALC.tgtMsg = 'Chargement…'; render();
      try { const f = await Wahap.faction(v); CALC.atkUnits = f.units.filter((x) => x.fac === v).map(calcUnitFrom); CALC.atkDets = f.detachments || []; CALC.opt = null; CALC.tgtMsg = ''; } catch (e) { CALC.tgtMsg = 'Chargement impossible (' + (e.message || 'erreur') + ').'; }
      render();
    },
    async calcOptimize() {
      const r = calcTgtRows(); if (!r || CALC.optBusy) return; CALC.optBusy = true; const map = {}; let n = 0;
      for (const x of r.rows) { CALC.tgtMsg = `Optimisation… ${n}/${r.rows.length}`; if (n % 4 === 0) { render(); await new Promise((res) => setTimeout(res, 0)); } try { const o = calcOptimize1(x.u, r.melee, r.t); if (o) map[x.u.id] = o; } catch (e) { /* ignoré */ } n++; }
      CALC.opt = { sig: r.sig, map }; CALC.optBusy = false; CALC.tgtMsg = ''; render();
    },
    forceUpdate() {
      if (!confirm('Recharger l\'appli en vidant son cache ? Tes données (listes, parties) sont conservées.')) return;
      const go = () => { const u = new URL(location.href); u.searchParams.set('r', Date.now()); location.replace(u.toString()); };
      Promise.all([(navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then((r) => Promise.all(r.map((x) => x.unregister()))) : Promise.resolve()), (window.caches ? caches.keys().then((k) => Promise.all(k.map((x) => caches.delete(x)))) : Promise.resolve())]).then(go, go);
    },
    calcSize(v) { CALC.atkSize = v; },
    calcCover() { CALC.cover = !CALC.cover; },
    calcHalf() { CALC.half = CALC.half === false; CALC.opt = null; },
    calcRankAll() { CALC.rankAll = !CALC.rankAll; },
    calcSrc(v) { CALC.src = v; CALC.msg = ''; },
    calcToggle() { CALC.open = !CALC.open; },
    wq(v) { const [i, d] = String(v).split(':'); const q = S.play.wq && S.play.wq.q; if (!q) return; q[i] = Math.max(0, Math.min(99, (+q[i] || 0) + (+d || 0))); },
    calcMode(v) { CALC.mode = v; if (CALC.play) CALC.play.weaponIdx = 0; },
    calcMy(v) { const src = S.armies.find((x) => x.id === v); if (!src) return; CALC.myLib = v; CALC.gameSel = ''; calcSetMine(src, S.armyRules[src.id], S.customStrats.filter((x) => x.armyId === src.id)); CALC.msg = ''; },
    calcOp(v) { const src = S.armies.find((x) => x.id === v); if (!src) return; CALC.opLib = v; CALC.defFac = ''; CALC.enemy = enemyFromArmy(src, S.armyRules[src.id], S.customStrats.filter((x) => x.armyId === src.id)); if (!CALC.play) calcFresh(); CALC.play.targetUnitId = null; CALC.open = !CALC.armyId; },
    calcGame(v) {
      CALC.gameSel = v; CALC.myLib = ''; CALC.opLib = '';
      if (v === 'cur') { const my = S.armies.find((x) => x.id === S.armyId); if (!my) { CALC.msg = 'Aucune liste dans la bataille en cours.'; return; } calcSetMine(my, S.armyRules[my.id], S.customStrats.filter((x) => x.armyId === my.id)); calcSetEnemy(S.enemy); CALC.msg = S.enemy ? '' : 'Cette bataille n\'a pas encore de liste adverse.'; }
      else { const g = readGames().find((x) => x.id === v); const st = g && g.state; const my = st && st.armies.find((x) => x.id === st.armyId); if (!my) { CALC.msg = 'Bataille illisible.'; return; } calcSetMine(my, (st.armyRules || {})[my.id], (st.customStrats || []).filter((x) => x.armyId === my.id)); calcSetEnemy(st.enemy); CALC.msg = st.enemy ? '' : 'Cette bataille n\'a pas de liste adverse.'; }
      CALC.open = !CALC.enemy;
    },
    mxPick(v) { const [i, j] = v.split('-').map(Number); S.ui = Object.assign({}, S.ui, { mx: [i, j] }); },
    hubJoin() { S.ui = Object.assign({}, S.ui, { joinOpen: !S.ui.joinOpen }); },
    bwNew(v) { if (!S.inGame && S.enemy) { S.enemy = null; S.play.targetUnitId = null; S.ui.enemyMsg = ''; } S.ui = Object.assign({}, S.ui, { ng: { open: true }, ngName: '' }); S.bw = { open: true, step: 0, fdMe: '', fdOpp: '', twist: '', mirror: '', dep: '', lay: '', role: '', sec: { me: { m: 'tac', f: [] }, op: { m: 'tac', f: [] } } }; window.scrollTo(0, 0); if (v === 'local' || v === 'online') actions.ngMode(v); },
    bwDrop() { if (confirm('Abandonner la bataille en préparation ?')) S.bw = null; },
    bwResume() { if (S.bw) S.bw.open = true; },
    bwClose() { if (S.bw) { S.bw.open = false; S.bw.zoom = false; } },
    bwBack() { if (!S.bw) return; if (S.bw.step <= 0) { S.bw.open = false; return; } S.bw.step--; window.scrollTo(0, 0); },
    bwNext() { if (S.bw && S.bw.step < 6) { S.bw.step++; window.scrollTo(0, 0); } },
    bwFd(v, el) { S.bw[el.dataset.who === 'me' ? 'fdMe' : 'fdOpp'] = v; },
    bwTwist(v) { S.bw.twist = v; if (v !== 'mirror') S.bw.mirror = ''; },
    bwMirror(v) { S.bw.mirror = v || BD.MIRROR[Math.floor(Math.random() * BD.MIRROR.length)]; },
    layMeas() { S.ui = Object.assign({}, S.ui, { layMeas: !S.ui.layMeas }); },
    bwLay(v) { const w = S.bw; const pk = BD.layPair(w.fdMe, w.fdOpp); const n = v ? +v : 1 + Math.floor(Math.random() * 3); w.lay = pk + '-' + n; w.dep = BD.LAYOUTS[w.lay]; },
    bwRole(v) { S.bw.role = v || (Math.random() < 0.5 ? 'A' : 'D'); },
    bwSecMode(v, el) { const s = S.bw.sec[el.dataset.who]; s.m = v; if (v === 'tac') s.f = []; },
    bwFix(v, el) { const s = S.bw.sec[el.dataset.who]; const i = s.f.indexOf(v); if (i >= 0) s.f.splice(i, 1); else { if (s.f.length >= 2) s.f.shift(); s.f.push(v); } },
    bwZoom(v) { S.bw.zoom = S.bw.zoom ? false : (v || true); },
    bwStart() { pendingBattle = bwBattle(S.bw); S.bw = null; actions.gameCreate(); },
    gameCreate() {
      const a = army(); if (!a) { alert('Importe ou crée d\'abord une armée.'); return; }
      const ng = S.ui.ng || {}; const typed = (S.ui.ngName || '').trim();
      if (ng.mode === 'online') {
        if (S.enemy && !S.enemy.live && !confirm('Créer une partie en ligne ? Ton armée adverse locale sera remplacée par celle de ton adversaire.')) return;
        if (!S.net.nick || !S.net.nick.trim()) S.net.nick = (frOn() && syCfg().s.pseudo) || 'Joueur';
        const code = newCode(); ensureGame(typed || ('Partie en ligne ' + code), !!typed); netStart('h', code);
        S.ui = { gameMsg: '✓ Partie en ligne créée (code ' + code + ').' };
        if ((ng.online || 'code') === 'friend' && ng.friend) {
          const f = FR.friends.find((x) => x.uid === ng.friend);
          frReq('/rest/v1/game_invites', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ from_user: syCfg().s.uid, to_user: ng.friend, code }) })
            .then(() => { S.ui = Object.assign({}, S.ui, { gameMsg: '✓ Partie créée. Invitation envoyée à ' + (f ? f.pseudo : 'ton ami') + ' (code ' + code + ').' }); render(); })
            .catch((e) => { S.ui = Object.assign({}, S.ui, { gameMsg: 'Partie créée (code ' + code + ') mais invitation non envoyée : ' + e.message }); render(); });
        }
        return;
      }
      const name = typed || defaultGameName();
      flushGameSave(); freshGame(); const g = { id: uid(), name, at: Date.now(), created: Date.now(), named: !!typed }; S.park = null; attachGameArmy(g.id);
      S.gameId = g.id; S.gameName = name; S.inGame = true; S.tab = 'game'; S.ui = { gameMsg: `✓ Partie « ${name} » créée.` };
      g.state = snapshot(); const l = readGames(); l.unshift(g); writeGames(l);
    },

    aDetToggle(id) {
      const a = army(); if (!a) return; const ix = Wahap.index(); if (!ix) return;
      const d = detEditFac(a).map((f) => Wahap.cached(f)).filter(Boolean).reduce((t, f) => t.concat(f.detachments || []), []).find((x) => x.id === id); if (!d) return;
      a.detachments = a.detachments || []; const q = Wahap.norm(Wahap.T(d.name)); const i = a.detachments.findIndex((x) => Wahap.norm(Wahap.T(detStrip(x))) === q);
      if (i >= 0) a.detachments.splice(i, 1); else a.detachments.push(Wahap.T(d.name) + ' (' + (d.dp || 0) + ' pts)');
    },
    aDetDel(i) { const a = army(); if (a && a.detachments) a.detachments.splice(+i, 1); },
    bDet(id) { const i = B.dets.indexOf(id); if (i >= 0) { B.dets.splice(i, 1); B.units.forEach((e) => { if (e.enh && e.enh.startsWith(id + '|')) e.enh = ''; }); } else B.dets.push(id); bsave(); },
    dbRetry() { dbs.err = ''; dbs.loading = false; },
    lang(v) { S.lang = v === 'en' ? 'en' : 'fr'; Wahap.setLang(S.lang); dbs.kw = ''; B.kw = ''; if (v === 'en') Wahap.showIndex().then(() => render()).catch(() => {}); },
    dbMode(v) { dbs.mode = v; dbs.unit = null; dbs.det = null; dbs.msg = ''; },
    dbBack() { dbs.msg = ''; if (dbs.mode === 'det') { dbs.det = null; return; } if ((dbs.hist || []).length) { const id = dbs.hist.pop(); Wahap.unit(id).then((u) => { dbs.unit = u; render(); }); return; } dbs.unit = null; },
    dbGo(id) { dbs.msg = ''; (dbs.hist = dbs.hist || []).push(dbs.unit.id); Wahap.unit(id).then((u) => { dbs.unit = u; window.scrollTo(0, 0); render(); }).catch((e) => { dbs.hist.pop(); dbs.msg = e.message; render(); }); },
    dbDet(id) { dbs.det = id; },
    dbPage(v) { dbs.page = (dbs.page || 0) + (+v || 0); window.scrollTo(0, 0); },
    dbKw(v) { const d = dbs.unit; dbs.mode = 'units'; if (d) dbs.fac = d.fac; dbs.kw = v; dbs.q = ''; dbs.unit = null; },
    dbOpen(id) { dbs.msg = ''; dbs.hist = []; Wahap.unit(id).then((u) => { dbs.unit = u; render(); }).catch((e) => { dbs.msg = e.message; render(); }); },
    dbAdd() { const a = army(); const d = dbs.unit; if (!a || !d) return; const u = Wahap.toApp(d, uid); a.units.push(u); dbs.msg = `« ${u.name} » ajoutée à « ${a.name} » (points non renseignés).`; },
    dbAddStrats() {
      const a = army(); const f = Wahap.cached(dbs.detFac); const d = f && f.detachments.find((x) => x.id === dbs.det); if (!a || !d) return;
      const n = addDetTo(a, d); dbs.msg = `${n} stratagème(s) et ${(d.abilities || []).length} règle(s) ajoutés à « ${a.name} ».`;
    },
    bRetry() { B.err = ''; B.facErr = ''; B.loading = false; B.facLoad = false; },
    bGrp(v) { B.grp = v; bsave(); },
    bFold(id) { if (isPC() && /^u/.test(id) && B.units.some((x) => 'u' + x.k === id)) { const ue = B.units.find((x) => 'u' + x.k === id); if (B.fold[id] !== false) { B.units.forEach((x) => { B.fold['u' + x.k] = true; }); B.fold[id] = false; B.open = ue.k; DSO = { id: ue.id, y: window.scrollY }; } else { B.fold[id] = true; B.open = null; DSO = null; } bsave(); return; } B.fold[id] = /^u/.test(id) && B.fold[id] === undefined ? false : !B.fold[id]; bsave(); },
    bAdd(id) { const f = bfac(); const d = f && bdef1(f, id); if (!d) return; const k = uid(); B.units.push({ k, id, models: ((d.pc && d.pc.t.length && d.pc.t[0][1].length) ? d.pc.t[0][1][0][0] : 1), pts: 0, wg: {}, to: '', enh: '', woff: [], aoff: [] }); B.open = null; B.msg = ''; bsave(); },
    bOpen(k) { B.open = B.open === k ? null : k; if (isPC()) { const ue = B.open && B.units.find((x) => x.k === B.open); DSO = ue ? { id: ue.id, y: window.scrollY } : null; } },
    bMove(v) { const [k, d] = String(v).split('|'); const i = B.units.findIndex((x) => x.k === k), j = i + (+d); if (i < 0 || j < 0 || j >= B.units.length) return; const t = B.units[i]; B.units[i] = B.units[j]; B.units[j] = t; bsave(); },
    bMoveTo(v) { const [k, t] = String(v).split('|'); const i = B.units.findIndex((x) => x.k === k), j = B.units.findIndex((x) => x.k === t); if (i < 0 || j < 0 || i === j) return; const [u] = B.units.splice(i, 1); B.units.splice(j, 0, u); bsave(); },
    bOvReset(v) { const [k, kind] = String(v).split('|'); const e = B.units.find((x) => x.k === k); if (e && e.ov) { if (kind) delete e.ov[kind]; else delete e.ov; if (e.ov && !ovCount(e)) delete e.ov; bsave(); } },
    bDup(k) { const e = B.units.find((x) => x.k === k); if (!e) return; const c = JSON.parse(JSON.stringify(e)); c.k = uid(); c.enh = ''; c.to = ''; B.units.splice(B.units.indexOf(e) + 1, 0, c); bsave(); },
    bDel(k) { B.units = B.units.filter((x) => x.k !== k); B.units.forEach((x) => { if (x.to === k) x.to = ''; }); bsave(); },
    bReset() { if (confirm('Vider la liste en cours ?')) { B.units = []; B.dets = []; B.open = null; bsave(); } },
    uimgEdit(v, el) {
      uimgCur = { key: el.dataset.key, name: el.dataset.name };
      const cu = UIMG[uimgCur.key], url = (cu && cu.u) || '', cfg = syCfg();
      Modal.open('zoomov', `<div class="rpop-box" style="max-width:440px;margin:auto;position:relative;cursor:default"><h3 style="margin-top:0">Image — ${esc(uimgCur.name)}</h3>
        <p class="muted">Colle le lien web d'une image (clic droit → « Copier l'adresse de l'image »). Il s'applique à cette fiche, dans toutes tes listes et parties.${cfg && cfg.s ? ' Il est enregistré dans ton compte et suit tous tes appareils.' : ' Connecte-toi (Infos → Compte) pour le retrouver sur tes autres appareils.'}</p>
        <input id="uimgUrl" type="url" inputmode="url" placeholder="https://…" value="${esc(url)}" autocomplete="off">
        <div class="row" style="gap:8px;margin-top:10px"><button class="btn" data-act="uimgSave">Enregistrer</button>${url ? '<button class="btn small ghost" data-act="uimgReset">↺ Image d\'origine</button>' : ''}<button class="btn small ghost" data-uclose="1">Fermer</button></div>
        <div id="uimgMsg" class="warn" style="margin-top:8px;display:none"></div></div>`, { id: 'uimgm', onClick: (e, close) => { if (e.target.classList.contains('zoomov') || e.target.closest('[data-uclose]')) close(); return false; } });
    },
    uimgSave() {
      const inp = document.getElementById('uimgUrl'); const url = ((inp && inp.value) || '').trim();
      if (!okUrl(url)) { const m = document.getElementById('uimgMsg'); if (m) { m.style.display = 'block'; m.textContent = 'Lien invalide : il doit commencer par http:// ou https://'; } return; }
      uimgSet(url);
    },
    uimgReset() { uimgSet(''); },
    imgZoom(v, el) {
      const list = String((el && el.dataset.big) || '').split('|').filter(Boolean); if (!list.length) return;
      const m = Modal.open('zoomov', '<img alt="" referrerpolicy="no-referrer"><span class="zoomx">✕</span>');
      const im = m.el.querySelector('img'); im.onerror = () => { const n = list.shift(); if (n) im.src = n; else im.onerror = null; }; im.src = list.shift();
    },
    bCreate() { const a = bBuildArmy(); Object.assign(B, bdef()); B.msg = ''; S.tab = 'army'; S.ui = Object.assign({}, S.ui, { importMsg: `Armée « ${a.name} » enregistrée : ${a.units.length} unité(s), ${a.total.points} pts.`, showImport: false, openArmy: a.id }); bsave(); },
    gameClose() {
      if (S.inGame) {
        flushGameSave();
        S.park = { armyId: S.armyId, enemy: S.enemy && !S.enemy.live ? S.enemy : null };
        if (S.park.enemy) { S.enemy = null; S.play.targetUnitId = null; }
        restoreLib();
      }
      S.inGame = false; S.ui.gameMsg = ''; S.ui.enemyView = false;
    },
    enemyDrop() { if (S.enemy && !S.enemy.live && confirm('Retirer l\'armée adverse ?')) { S.enemy = null; S.play.targetUnitId = null; S.ui.enemyMsg = ''; } },
    netHost() {
      if (!S.net.nick.trim()) { S.net.nick = 'Joueur'; }
      if (S.enemy && !S.enemy.live && !confirm('Créer une partie en ligne ? Ton armée adverse locale sera remplacée par celle de ton adversaire.')) return;
      const code = newCode(); ensureGame('Partie en ligne ' + code); netStart('h', code);
    },
    netJoin() {
      const c = (document.getElementById('joinCode').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length < 4) { alert('Entre le code de la partie (5 caractères).'); return; }
      if (!S.net.nick.trim()) { S.net.nick = 'Joueur'; }
      if (S.enemy && !S.enemy.live && !confirm('Rejoindre une partie en ligne ? Ton armée adverse locale sera remplacée par celle de ton adversaire.')) return;
      ensureGame('Partie en ligne ' + c); netStart('g', c);
    },
    ...frActions,
    netResume() { netStart(S.net.role, S.net.code); },
    netLeave() { if (!confirm('Quitter la partie en ligne ? Ton adversaire ne verra plus tes mises à jour.')) return; netStop(false); S.net.code = ''; S.net.role = ''; },
    gameSave() {
      const l = readGames(); let g = l.find((x) => x.id === S.gameId);
      if (!g) { const name = prompt('Nom de la partie :', defaultGameName()); if (!name) return; g = { id: uid(), name }; l.unshift(g); S.gameId = g.id; S.gameName = name; }
      g.at = Date.now(); g.state = snapshot();
      if (!writeGames(l)) return; S.ui.gameMsg = `✓ Partie « ${g.name} » sauvegardée.`;
    },
    gameLoad(id) {
      const g = readGames().find((x) => x.id === id); if (!g) return;
      if (S.inGame && !S.gameId && !confirm(`Ouvrir « ${g.name} » ? La partie en cours, non enregistrée, sera perdue.`)) return;
      const old = S; flushGameSave();
      S = normalize(g.state);
      { /* bibliothèque conservée ; l'armée de la partie lui est propre */
        { const mine0 = S.armies.find((x) => x.gameOf === g.id); if (mine0) S.armyId = mine0.id; }
        const gAr = S.armies.find((x) => x.id === S.armyId);
        if (gAr && !gAr.gameOf) { const keepId = gAr.id; const c = JSON.parse(JSON.stringify(gAr)); c.id = uid(); c.gameOf = g.id; c.fromId = keepId; S.armyRules[c.id] = S.armyRules[keepId] || []; S.customStrats.filter((s) => s.armyId === keepId).forEach((s) => S.customStrats.push(Object.assign({}, s, { id: 'c_' + uid(), armyId: c.id }))); S.armyId = c.id; S.armies.push(c); }
        const have = new Set(S.armies.map((x) => x.id)); const mine = S.armies.filter((x) => x.gameOf === g.id);
        const lib = old.armies.filter((x) => !x.gameOf); const libIds = new Set(lib.map((x) => x.id));
        S.armies.filter((x) => !x.gameOf && !libIds.has(x.id)).forEach((x) => lib.push(x));
        lib.forEach((x) => { if (!S.armyRules[x.id] && old.armyRules[x.id]) S.armyRules[x.id] = old.armyRules[x.id]; });
        const sIds = new Set(S.customStrats.map((s) => s.id)); old.customStrats.forEach((s) => { if (!sIds.has(s.id) && !(s.armyId && old.armies.some((x) => x.id === s.armyId && x.gameOf))) S.customStrats.push(s); });
        S.armies = lib.concat(mine); S.libId = old.libId || (lib[0] || {}).id || null; S.park = null; S.targets = old.targets || S.targets; void have;
      }
      S.gameId = g.id; S.gameName = g.name; S.net = Object.assign({}, S.net, { auto: false }); S.tab = 'game'; S.inGame = true; S.ui = { gameMsg: `Partie « ${g.name} » chargée.` };
    },
    gameDel(id) {
      const l = readGames(); const g = l.find((x) => x.id === id); if (!g || !confirm(`Supprimer la partie « ${g.name} » ?`)) return;
      if (!writeGames(l.filter((x) => x.id !== id))) return;
      clearTimeout(gameTimer);
      if (S.gameId === id) { S.gameId = null; S.gameName = ''; S.inGame = false; S.gm = null; S.gh = []; S.battle = null; }
      const orphan = S.armies.filter((x) => x.gameOf === id).map((x) => x.id);
      if (orphan.length) { S.armies = S.armies.filter((x) => x.gameOf !== id); orphan.forEach((k) => { delete S.armyRules[k]; S.customStrats = S.customStrats.filter((c) => c.armyId !== k); }); }
      if (!army() || S.armyId && orphan.includes(S.armyId)) restoreLib();
      S.ui.gameMsg = 'Partie supprimée.';
    },
    gameRename(id) { const l = readGames(); const g = l.find((x) => x.id === id); if (!g) return; const n = prompt('Nouveau nom :', gameInfo(g).title); if (!n) return; g.name = n; g.named = true; if (writeGames(l) && S.gameId === id) S.gameName = n; },
    toggleKw(k) { const a = S.play.target.kw; const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); },
    gmUndo() {
      const h = S.gh || []; const z = h.pop(); if (!z) return;
      S.gm = JSON.parse(z.gm); S.round = z.round; S.mine = z.mine; S.cp = z.cp; S.gm.tk = S.round + '|' + (S.mine ? 1 : 0);
    },
    gmFirst(v) { const g = gm(); g.first = v; S.mine = v === 'me'; g.tk = ''; g.step = 'start'; gm(); },
    remAll() { S.ui.remAll = !S.ui.remAll; },
    phOpen(v) { S.ui.phOpen = S.ui.phOpen === v ? '' : v; },
    gmStep(v) { gm().step = v; },
    gmPl(v, el) { const g = gm(), w = el.dataset.who, d = (g.draft[el.dataset.key][w] = g.draft[el.dataset.key][w] || {}), i = el.dataset.id; d[i] = (d[i] || 0) + gApply(w, 'p', +v, d[i] || 0); },
    gmDraw(id) { const g = gm(), w = gwho(); if (g.newIds.length >= g.allow || g.hand[w].includes(id) || g.gone[w].includes(id)) return; g.hand[w].push(id); g.newIds.push(id); g.gone[w].push(id); },
    gmRand() { const g = gm(), w = gwho(); while (g.newIds.length < g.allow) { const p = BD.SM.filter((c) => !g.gone[w].includes(c.id)); if (!p.length) break; const c = p[Math.floor(Math.random() * p.length)]; g.hand[w].push(c.id); g.newIds.push(c.id); g.gone[w].push(c.id); } },
    gmUndraw(id) { const g = gm(), w = gwho(); g.hand[w] = g.hand[w].filter((x) => x !== id); g.newIds = g.newIds.filter((x) => x !== id); g.gone[w] = g.gone[w].filter((x) => x !== id); },
    gmRedraw(id) { const g = gm(), w = gwho(); if (gLiveOp(w)) return; if (g.rd[w] || gCp(w) < 1) return; gAddCp(w, -1); g.rd[w] = true; g.hand[w] = g.hand[w].filter((x) => x !== id); g.allow += 1; },
    gmPri(v, el) { const g = gm(), w = el.dataset.who; g.draft.p[w] += gApply(w, 'p', +v, g.draft.p[w]); },
    gmAch(id, el) { const g = gm(), w = el.dataset.who; const cur = g.draft.c[w][id]; if (cur != null) { gApply(w, 's', -cur, cur); delete g.draft.c[w][id]; } else { const mm = /(\d+) PV/.exec(smById(id).t || ''); g.draft.c[w][id] = gApply(w, 's', mm ? +mm[1] : 0, 0); } },
    gmCv(v, el) { const g = gm(), w = el.dataset.who, id = el.dataset.id, cur = g.draft.c[w][id] || 0; g.draft.c[w][id] = cur + gApply(w, 's', +v, cur); },
    gmDiscard(id) { const g = gm(), w = gwho(); if (gLiveOp(w)) return; g.hand[w] = g.hand[w].filter((x) => x !== id); gAddCp(w, 1); },
    gmEnd(v, el) { const g = gm(), w = el.dataset.who; g.end.p[w] = Math.max(0, (g.end.p[w] || 0) + +v); },
    gmBr(w) { const g = gm(); g.end.br[w] = !g.end.br[w]; },
    gmReopen() { const g = gm(); g.over = false; g.step = 'play'; },
    gmValidate() {
      const g = gm(); g.msg = '';
      ['me', 'op'].forEach((w) => { if (gSecMode(w) === 'tac') g.hand[w] = g.hand[w].filter((id) => g.draft.c[w][id] == null); });
      const firstMine = g.first === 'me';
      if (S.mine === firstMine) S.mine = !S.mine;
      else if (S.round >= GROUNDS) { g.over = true; g.step = 'end'; return; }
      else { S.mine = firstMine; S.round += 1; }
      g.tk = ''; gm();
    },
    saveTarget() { const name = prompt('Nom de la cible (ex. Marines, Rhino, Garde) :'); if (name) S.targets.push(Object.assign({ name }, JSON.parse(JSON.stringify(S.play.target)))); },
    loadTarget(i) { const { name, ...t } = S.targets[i]; S.play.target = Object.assign(S.play.target, JSON.parse(JSON.stringify(t))); },
    useStrat(id) {
      const s = allStrats().find((x) => x.id === id); if (!s) return;
      const u = unit(); const k = stratKey(); (S.used[k] = S.used[k] || []).push({ strat: id, name: s.name, unitId: u ? u.id : null });
      if (s.once || id === 'insane_bravery') S.once.push(id);
      S.cp = Math.max(0, S.cp - s.cp);
    },
    fxToggle(v, el) { S.play.fx[el.dataset.key] = v === '1'; },
    fxStrat(id) {
      const s = allStrats().find((x) => x.id === id); const u = unit(); if (!s || !u) return;
      if (S.tab === 'calc') { const k0 = stratKey(); const u0 = S.used[k0] || []; const m0 = u0.find((x) => x.strat === id && x.unitId === u.id); S.used[k0] = m0 ? u0.filter((x) => x !== m0) : u0.concat([{ strat: id, name: s.name, unitId: u.id }]); return; }
      const k = stratKey(); const used = S.used[k] || []; const mine = used.find((x) => x.strat === id && x.unitId === u.id);
      if (mine) { S.used[k] = used.filter((x) => x !== mine); S.cp += s.cp; S.once = S.once.filter((x) => x !== id); return; }
      if (S.bs[u.id]) { alert('Unité ébranlée : elle ne peut pas être ciblée par un stratagème.'); return; }
      if (used.find((x) => x.strat === id)) { alert('Ce stratagème a déjà été joué cette phase.'); return; }
      if (S.once.includes(id)) { alert('Ce stratagème est limité à une fois par bataille et a déjà été utilisé.'); return; }
      if (used.find((x) => x.unitId === u.id)) { alert('Cette unité a déjà bénéficié d\'un stratagème cette phase (un seul par unité et par phase).'); return; }
      if (S.cp < s.cp && !confirm(`Il te reste ${S.cp} PC pour un stratagème à ${s.cp} PC. Continuer quand même ?`)) return;
      actions.useStrat(id);
    },
    toggleNewPhase(p) { const a = S.ui.newStrat.phases; const i = a.indexOf(p); if (i >= 0) a.splice(i, 1); else a.push(p); },
    addStrat() {
      const n = S.ui.newStrat; if (!n.name.trim()) { alert('Donne un nom au stratagème.'); return; }
      S.customStrats.push({ id: 'c_' + uid(), name: n.name.trim(), cp: +n.cp || 1, phases: n.phases.length ? n.phases : ['shoot'], turn: n.turn, when: n.when, effect: n.effect });
      S.ui.newStrat = null;
    },
    delStrat(id) { if (confirm('Supprimer ce stratagème ?')) S.customStrats = S.customStrats.filter((s) => s.id !== id); },
    asStyle(v) { const l = AS.styles || []; AS.styles = l.includes(v) ? l.filter((x) => x !== v) : l.concat(v); if (!AS.styles.length) AS.styles = ['equilibre']; AS.res = []; asave(); },
    asKw(v) { const c = AS.kws[v] || 0; const n = c === 0 ? 1 : c === 1 ? -1 : 0; if (n) AS.kws[v] = n; else delete AS.kws[v]; AS.res = []; asave(); },
    asExpand() { AS.expand = !AS.expand; },
    asRun() { const f = AS.fac ? Wahap.cached(AS.fac) : null; if (!f) { AS.err = 'Choisis une faction.'; return; } const o = asRunOpts(f); AS.res = [0, 1, 2].map((i) => aBuild(f, o, [0.1, 0.3, 0.5][i], AS.seed * 7 + i * 13 + 1, i)).filter(Boolean); AS.err = AS.res.length ? '' : 'Aucune unité utilisable avec ces critères.'; asave(); },
    asMore() { AS.seed++; actions.asRun(); },
    asOpen(i) { if (asLoadB(+i)) S.tab = 'build'; },
    asCreate(i) { if (!asLoadB(+i)) return; const a = bBuildArmy(); B.msg = ''; S.tab = 'army'; S.ui = Object.assign({}, S.ui, { importMsg: `Armée « ${a.name} » créée par l'assistant : ${a.units.length} unité(s), ${a.total.points} pts.` }); },
    bNew() { B.editId = ''; B.units = []; B.dets = []; B.warlord = ''; B.name = ''; B.open = null; B.cm = 'build'; bsave(); },
    bUpdate() { const a = bBuildArmy(B.editId); Object.assign(B, bdef()); B.msg = ''; S.tab = 'army'; S.ui = Object.assign({}, S.ui, { importMsg: `Armée « ${a.name} » mise à jour : ${a.units.length} unité(s), ${a.total.points} pts.`, showImport: false, openArmy: a.id }); bsave(); },
    bDone() { const a = army(); S.editUnit = null; B.cm = ''; B.msg = ''; S.tab = 'army'; S.ui = Object.assign({}, S.ui, { importMsg: a ? `Armée « ${a.name} » enregistrée.` : '', showImport: false }); bsave(); },
    /* liste importée (PDF, texte, JSON…) : reconstruite dans le Creator pour avoir la même interface que les autres listes */
    async bFromArmy(a) {
      const fail = () => { B.cm = 'edit'; B.editId = ''; bsave(); render(); };
      try {
        await Wahap.ready(); const ix = Wahap.index(); const nz = Wahap.norm;
        const ids = a.units.map((u) => u.wahapId); if (!ids.length || ids.some((x) => !x)) return fail();
        const ents = ids.map((id) => ix.units.find((x) => x.id === id)); if (ents.some((x) => !x)) return fail();
        const facs = [...new Set(ents.map((e) => e.f))]; if (facs.length !== 1) return fail();
        const fac = facs[0]; await Wahap.faction(fac); const f = Wahap.cached(fac); if (!f || a.units.some((u) => !bdef1(f, u.wahapId))) return fail();
        const b = Object.assign(bdef(), { fac, name: a.name || '' });
        if (CHAPTERS[fac] && a.chapter) { const c = CHAPTERS[fac].find((x) => x[0] === a.chapter || nz(x[1]) === nz(a.chapter)); if (c) b.ch = c[0]; }
        b.dets = (a.detachments || []).map((en) => { const n = String(en).replace(/\s*\(\s*\d+\s*pts?\s*\)\s*$/i, ''); const d = f.detachments.find((x) => detAll(x).some((y) => nz(y) === nz(n)) || nz(x.e) === nz(n)); return d && d.id; }).filter(Boolean);
        const tot = (a.total && +a.total.points) || a.units.reduce((t, u) => t + (+u.pts || 0), 0);
        const fm = FORMATS.find((x) => +x[0] > 0 && +x[0] >= tot) || FORMATS[FORMATS.length - 1]; b.fmt = fm[0]; b.limit = +fm[0] || tot;
        const idmap = {};
        b.units = a.units.map((u) => { const d = bdef1(f, u.wahapId); const k = uid(); idmap[u.id] = k; const sz = (d.pc && d.pc.t.length && d.pc.t[0][1].length) ? d.pc.t[0][1][0][0] : 1; const e = { k, id: u.wahapId, models: parseInt(u.models, 10) || sz, pts: 0, wg: {}, to: '', enh: '', woff: [], aoff: [] }; if (nz(u.name) !== nz(T0(d.name))) e.nm = u.name; if (u.ov) e.ov = JSON.parse(JSON.stringify(u.ov)); return e; });
        a.units.forEach((u, i) => { if (u.attachedTo && idmap[u.attachedTo]) b.units[i].to = idmap[u.attachedTo]; if (u.warlord) b.warlord = b.units[i].k; });
        Object.assign(B, bdef(), b, { cm: 'build', editId: a.id, fold: { wl: true, set: true, ch: true, det: true, add: true }, open: null, q: '', msg: 'Liste importée : vérifie les options d\'équipement, elles sont à resélectionner avant de sauvegarder.' });
        a.units.forEach((u, i) => {
          const e = B.units[i]; const en = u.enhancement && bEnhs(f).find((x) => nz(x.name) === nz(u.enhancement)); if (en) e.enh = en.key;
          try { const extra = bCost(f, e) - bBase(f, e); const want = (+u.pts || 0) - extra; if (u.pts && want > 0 && want !== bAuto(f, e)) e.pts = want; } catch (x) { /* points automatiques */ }
        });
        bsave(); render();
      } catch (x) { fail(); }
    },
    bReopen() { const a = army(); if (!a || !a.build) return; const b = JSON.parse(JSON.stringify(a.build)); Object.assign(B, bdef(), b, { cm: 'build', editId: a.id, fold: { wl: true, set: true, ch: true, det: true, add: true }, open: null, q: '', msg: '' }); bsave(); },
    armyNew() { actions.bNew(); S.tab = 'build'; },
    impTab(v) { S.ui = Object.assign({}, S.ui, { impTab: v }); },
    armyPdf(id) {
      const a = S.armies.find((x) => x.id === id); if (!a) return;
      PDFX = { aid: id, kind: 'page', bytes: null, seq: 0, imgs: null };
      Modal.open('zoomov', '<div class="rpop-box" id="pdfxBox" style="max-width:720px;margin:auto;max-height:92vh;cursor:default;border-radius:14px"></div>', { id: 'pdfxm', onClick: (e, close) => { if (e.target.classList.contains('zoomov') || e.target.closest('[data-uclose]')) { close(); PDFX = null; } return false; } });
      pdfxDraw(); pdfxBuild();
    },
    pdfxOpt(v) { const [k, x] = String(v).split(':'); if (!PDFX || !(k in PDFX_OPT)) return; PDFX_OPT[k] = k === 'theme' ? x : +x; try { localStorage.setItem('noobammer.pdfopt', JSON.stringify(PDFX_OPT)); } catch (e) { /* ignoré */ } PDFX.bytes = null; pdfxDraw(); pdfxBuild(); },
    pdfxKind(v) { if (PDFX && PDFX.kind !== v) { PDFX.kind = v; PDFX.bytes = null; pdfxDraw(); pdfxBuild(); } },
    pdfxDl() {
      const a = PDFX && S.armies.find((x) => x.id === PDFX.aid); if (!a || !PDFX.bytes) return;
      const el = document.createElement('a');
      el.href = URL.createObjectURL(new Blob([PDFX.bytes], { type: 'application/pdf' })); el.download = (a.name || 'armee').replace(/[^\w\-À-ÿ ]+/g, '').trim().replace(/\s+/g, '_') + '.pdf';
      document.body.appendChild(el); el.click(); setTimeout(() => { URL.revokeObjectURL(el.href); el.remove(); }, 1500);
    },
    bDsOpen(v) { const [id, k] = String(v).split('|'); if (isPC() && DSO && DSO.id === id) { DSO = null; return; } DSO = { id, k: k || '', y: window.scrollY }; if (isPC()) B.open = null; else setTimeout(() => window.scrollTo(0, 0), 0); },
    bDsClose() { const y = DSO ? DSO.y : 0; DSO = null; if (!isPC()) setTimeout(() => window.scrollTo(0, y), 0); },
    enemyUnitOpen(id) { S.ui = Object.assign({}, S.ui, { enemyUnit: id || '' }); setTimeout(() => window.scrollTo(0, 0), 0); },
    unitOpen(id) { S.ui = Object.assign({}, S.ui, { openUnit: id || '' }); if (!isPC()) setTimeout(() => window.scrollTo(0, 0), 0); },
    armyOpen(id) { const opening = S.ui.openArmy !== id; S.ui = Object.assign({}, S.ui, { openArmy: opening ? id : '', openUnit: '' }); const x = S.armies.find((y) => y.id === id); if (opening && x && !x.gameOf) { S.armyId = id; S.libId = id; } },
    armyEdit(id) { S.armyId = id; S.libId = id; S.editUnit = null; S.ui = Object.assign({}, S.ui, { importMsg: '' }); const a = S.armies.find((x) => x.id === id); if (a && a.build) actions.bReopen(); else if (a) { B.cm = 'conv'; B.editId = a.id; actions.bFromArmy(a); } else { B.cm = 'edit'; bsave(); } S.tab = 'build'; },
    armyDel(id) { const x = S.armies.find((y) => y.id === id); if (!x || !confirm('Supprimer l\'armée « ' + x.name + ' » ?')) return; SY.allowEmpty = Date.now(); S.customStrats = S.customStrats.filter((c) => c.armyId !== id); delete S.armyRules[id]; S.armies = S.armies.filter((y) => y.id !== id); if (B.editId === id) B.editId = ''; if (S.ui.openArmy === id) S.ui = Object.assign({}, S.ui, { openArmy: '' }); if (S.armyId === id) S.armyId = libArmies()[0] ? libArmies()[0].id : null; },
    renameArmy() { const a = army(); const n = prompt('Nouveau nom :', a.name); if (n) a.name = n; },
    addUnit() { const a = army(); const u = { id: uid(), name: 'Nouvelle unité', weapons: [], abilities: [] }; a.units.push(u); S.editUnit = u.id; },
    editUnit(id) { S.editUnit = id; },
    cancelUnit() { S.editUnit = null; },
    delUnit() { if (!confirm('Supprimer cette unité ?')) return; const a = army(); a.units = a.units.filter((u) => u.id !== S.editUnit); S.editUnit = null; },
    dupUnit() { const a = army(); const u = a.units.find((x) => x.id === S.editUnit); const c = JSON.parse(JSON.stringify(u)); c.id = uid(); c.name += ' (copie)'; a.units.push(c); S.editUnit = c.id; },
    saveUnit() {
      const a = army(); const u = a.units.find((x) => x.id === S.editUnit); const g = (id) => document.getElementById(id).value;
      const w = parseWeapons(g('u_weapons'));
      if (w.errors.length) { alert(w.errors.join('\n')); return; }
      Object.assign(u, { name: g('u_name') || 'Unité', T: g('u_T'), sv: g('u_sv'), inv: g('u_inv'), fnp: g('u_fnp'), W: g('u_W'), models: g('u_models'), weapons: w.out, abilities: parseAbilities(g('u_abilities')) });
      if (u.models) S.play.nModels = Math.max(1, +u.models || 1);
      S.editUnit = null;
    },
    importList() {
      const r = Importer.parseList(document.getElementById('importText').value, impOpts());
      if (!r.units.length) { S.ui.importMsg = 'Aucune unité reconnue. Il me faut des lignes du type « Escouade Aggressor (6) : 180 pts ».'; return; }
      const a = makeArmy(r, null);
      S.armies.push(a); S.armyId = a.id; S.play.unitId = a.units[0].id; S.play.nModelsUnit = null;
      S.ui.importMsg = `Armée « ${a.name} » créée : ${a.units.length} unité(s), ${a.detachments.length} détachement(s)${r.total ? ', ' + r.total.points + ' pts' : ''}.`;
      S.ui.profMsg = '';
      if (r.units.some((u) => u.counts) || !a.alnUrl) enrichFromBase(a, r).then(async (m) => { S.ui.importMsg += '\n' + m; if (r.units.some((u) => u.counts)) { const m2 = await importToBuild(a, r).catch(() => ''); if (m2) S.ui.importMsg += '\n' + m2; const a2 = S.armies.find((x) => x.id === a.id); if (a2 && a2.total) S.ui.importMsg = S.ui.importMsg.replace(/, \d+ pts\./, ', ' + a2.total.points + ' pts (points de l’appli).'); } render(); }).catch(() => {});
      else if (a.alnUrl) runFetch(true);
    },
    fetchProfiles() { runFetch(false); },
    parsePage() { S.ui.profMsg = ''; const t = document.getElementById('alnPage').value; if (!t.trim()) { S.ui.profMsg = 'Colle d\'abord le contenu de la page.'; return; } applyPage(t); },
    copyJson() { const el = document.getElementById('jsonBox'); if (navigator.clipboard) navigator.clipboard.writeText(el.value); else { el.select(); document.execCommand('copy'); } },
    importJson() {
      try {
        const d = JSON.parse(document.getElementById('jsonBox').value); const a = d.army; if (!a || !Array.isArray(a.units)) throw new Error('format');
        a.id = uid(); a.units.forEach((u) => { u.id = uid(); }); S.armies.push(a); S.armyId = a.id; S.armyRules[a.id] = d.rules || [];
      } catch (e) { alert('JSON invalide.'); }
    },
    armySend(id) { S.ui.sendFor = S.ui.sendFor === id ? null : id; FR.sendMsg = ''; FR.sendErr = false; if (S.ui.sendFor && frOn() && !FR.loaded) frLoad(true); },
    async armySendTo(to) {
      const a = S.armies.find((x) => x.id === S.ui.sendFor); const f = FR.friends.find((x) => x.uid === to); if (!a || !f || FR.sending) return;
      FR.sending = true; FR.sendMsg = 'Envoi…'; FR.sendErr = false; render();
      try {
        const c = JSON.parse(JSON.stringify(a)); delete c.gameOf; delete c.fromId;
        const army = { army: c, rules: S.armyRules[a.id] || [], strats: S.customStrats.filter((x) => x.armyId === a.id).map((x) => { const y = Object.assign({}, x); delete y.id; delete y.armyId; return y; }) };
        await frReq('/rest/v1/shared_lists', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ from_user: syCfg().s.uid, to_user: to, army }) });
        FR.sendMsg = `Liste envoyée à ${f.pseudo}. Elle apparaîtra dans ses listes dès qu'il ouvrira l'appli.`;
      } catch (e) { FR.sendErr = true; FR.sendMsg = 'Envoi impossible : ' + e.message; }
      FR.sending = false; render();
    },
    fbKind(v) { FB.kind = v === 'idee' ? 'idee' : 'bug'; FB.ok = ''; FB.err = ''; },
    async armyTts(id) {
      const a = S.armies.find((x) => x.id === id); if (!a || TT.busy) return;
      TT = { id, busy: true, errs: null, warns: [], json: '', data: null, name: a.name, units: 0, err: '', msg: '' }; render();
      try {
        await lazy('TtsExport');
        const r = TtsExport.build(await TtsExport.prepare(a, Wahap, { lang: Wahap.lang }));
        if (r.errors.length) TT = Object.assign(TT, { busy: false, errs: r.errors });
        else { const so = TtsExport.savedObject(r.data, r.json); download(so.fileName, so.content); TT = Object.assign(TT, { busy: false, warns: r.warnings, json: r.json, data: r.data, units: r.data.units.length, msg: 'Fichier « ' + so.fileName + ' » téléchargé.' }); }
      } catch (e) { TT = Object.assign(TT, { busy: false, err: 'Export TTS impossible : ' + (e && e.message || e) }); }
      render();
    },
    impToggle() { S.ui = Object.assign({}, S.ui, { showImport: !S.ui.showImport, importMsg: S.ui.showImport ? S.ui.importMsg : '' }); },
    async fbSend() {
      FB.ok = ''; FB.err = '';
      const em = document.getElementById('fbMsg'), ec = document.getElementById('fbContact');
      if (em) FB.msg = em.value; if (ec) FB.contact = ec.value;
      const m = String(FB.msg || '').trim();
      if (m.length < 5) { FB.err = 'Décris le problème ou l\'idée en quelques mots (5 caractères minimum).'; render(); return; }
      FB.busy = true; render();
      try {
        const ctx = ['onglet ' + S.tab, 'langue ' + (S.lang || 'fr'), (navigator.userAgent || '').replace(/^Mozilla\/5\.0 /, '').slice(0, 160)].join(' · ');
        await syReq('/rest/v1/feedback', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: FB.kind, message: m.slice(0, 2000), contact: String(FB.contact || '').trim().slice(0, 200) || null, app_version: typeof APP_VERSION !== 'undefined' ? String(APP_VERSION).slice(0, 20) : null, context: ctx.slice(0, 500) }) });
        FB.msg = ''; FB.counts = null; FB.ok = 'Merci ! Ton message a bien été envoyé.';
      } catch (e) { FB.err = 'Envoi impossible (' + (e.message || 'erreur') + '). Réessaie plus tard.'; }
      FB.busy = false; render();
    },
    resetAll() { if (confirm('Effacer toutes les données de l\'appli ?' + (syCfg() ? '\n\nLa synchronisation sera déconnectée pour ne pas effacer tes autres appareils.' : ''))) { sySet(null); S = defaults(); } },
    syMode(v) { SY.mode = v; SY.err = ''; SY.msg = ''; },
    syncIn() { syAuth('login'); },
    syncUp() { syAuth('signup'); },
    syncOff() { if (confirm('Te déconnecter sur cet appareil ? Tes données restent ici et dans ton compte.')) { sySet(null); SY.msg = 'Déconnecté.'; SY.err = ''; FR.friends = []; FR.incoming = []; FR.outgoing = []; FR.invites = []; FR.loaded = false; } },
  };  Object.keys(actions).filter((k) => /^gm/.test(k) && k !== 'gmUndo').forEach((k) => {
    const f = actions[k];
    actions[k] = function (v, el) { if (S.gm) { S.gh = (S.gh || []).concat([gSnap()]).slice(-40); } return f.call(this, v, el); };
  });

  /* ----- Raccourcis vers les règles : termes cliquables dans les textes (aptitudes, stratagèmes, missions…) ----- */
  const RL_TERMS = [
    ['touches soutenues', '24.02'], ['touche soutenue', '24.02'], ['coups fatals', '24.02'], ['coup fatal', '24.02'], ['touches létales', '24.02'], ['touches fatales', '24.02'], ['touche fatale', '24.02'], ['touche létale', '24.02'],
    ['blessures dévastatrices', '24.01'], ['blessure dévastatrice', '24.01'], ['précision', '24.02'], ['fusion', '24.02'], ['melta', '24.02'], ['torrent', '24.02'], ['jumelée', '24.02'], ['jumelé', '24.02'],
    ['tir rapide', '24.02'], ['un seul tir', '24.02'], ['ignore le couvert', '24.01'], ['dangereux', '24.01'], ['à risque', '24.01'], ['explosion', '24.01'], ['tir indirect', '10.07'],
    ['ignore la douleur', '24.03'], ['insensible à la douleur', '24.03'], ['frappe en profondeur', '24.03'], ['infiltrateurs', '24.03'], ['combat en premier', '24.03'], ['combat en premier', '24.03'], ['fin mortelle', '24.03'], ['destruction néfaste', '24.03'], ['vol stationnaire', '24.03'], ['pont de tir', '24.03'],
    ['éclaireurs', '24.04'], ['furtivité', '24.04'], ['discrétion', '24.04'], ['agent solitaire', '24.04'], ['attaques supplémentaires', '24.04'], ['attaques bonus', '24.04'],
    ['bénéfice du couvert', '13.08'], ['le couvert', '13.08'], ['blessures mortelles', '06.02'], ['blessure mortelle', '06.02'], ['jet de risque', '06.03'], ['jets de risque', '06.03'],
    ['cohésion', '03.03'], ['jet de commandement', '01.06'], ['jet d’ébranlement', '01.07'], ['réserves stratégiques', '20.01'], ['mouvement d\'arrivée', '20.04'], ['arrivée', '20.04'], ['mouvement d\'insertion', '12.03'],
    ['débarquement d\'urgence', '18.05'], ['mouvement de charge', '11.04'], ['mouvement de consolidation', '12.08'], ['mouvement d\'élan', '21.02'], ['retraite', '09.07'], ['tir d\'assaut', '10.05'],
    ['tir en combat rapproché', '10.06'], ['niveau de contrôle', '14.02'], ['objectif sécurisé', '14.03'], ['objectifs sécurisés', '14.03'], ['tir plongeant', '22.05'], ['unité attachée', '19.01'], ['unités attachées', '19.01'],
    ['état d\'alerte', '15.08'], ['écran de fumée', '15.10'], ['relance de commandement', '15.02'], ['défi épique', '15.03'], ['courage insensé', '15.04'], ['impact écrasant', '15.06'], ['arrivée précipitée', '15.07'],
    ['intervention héroïque', '15.11'], ['contre-offensive', '15.12'], ['occultant', '13.10'], ['aptitudes d\'aura', '22.01']
  ];
  const rlNorm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’]/g, "'");
  const RL_MAP = {}; RL_TERMS.forEach(([t, n]) => { RL_MAP[rlNorm(t)] = n; });
  const RL_RE = new RegExp('(^|[^a-z0-9])(anti-[a-z]+ [0-9]\\+|' + Object.keys(RL_MAP).sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![a-z0-9])', 'g');
  const RL_NUM = /\((\d\d\.\d\d(?:\.\d\d)?)\)/g;
  const RL_SEL = '.note, .fxlist li, .strat, .bwr, .bwt, .bd, .exp, .st, .fx, .muted, .card p, .rsec p, .rsec li, .rfaq, .rpop-box p, .rpop-box li';
  const RL_SKIP = 'a, button, input, textarea, select, h1, h2, h3, h4, summary, .rlk, .rn, .nm, .chip, .tag, .kw, table';
  function rlSecOf(n) { const R = rulesSrc(); for (let i = 0; i < R.length; i++) { const s = R[i].s.find((x) => x.n === n); if (s) return { c: R[i], s }; } return null; }
  function rlWrap(txt, inRules) {
    const nt = rlNorm(txt); if (nt.length !== txt.length) return null;
    const hits = [];
    if (!inRules) { RL_RE.lastIndex = 0; let m; while ((m = RL_RE.exec(nt))) { const st = m.index + m[1].length, en = st + m[2].length; const sec = RL_MAP[m[2]] || (/^anti-/.test(m[2]) ? '24.01' : null); if (sec) hits.push([st, en, sec]); RL_RE.lastIndex = en; } }
    RL_NUM.lastIndex = 0; let q; while ((q = RL_NUM.exec(txt))) { if (rlSecOf(q[1])) hits.push([q.index + 1, q.index + 1 + q[1].length, q[1]]); }
    if (!hits.length) return null;
    hits.sort((a, b) => a[0] - b[0]);
    const f = document.createDocumentFragment(); let pos = 0;
    hits.forEach(([s, e, sec]) => { if (s < pos) return; if (s > pos) f.appendChild(document.createTextNode(txt.slice(pos, s))); const a = document.createElement('a'); a.className = 'rlk'; a.href = '#'; a.dataset.rule = sec; a.dataset.term = txt.slice(s, e); a.textContent = txt.slice(s, e); f.appendChild(a); pos = e; });
    if (pos < txt.length) f.appendChild(document.createTextNode(txt.slice(pos)));
    return f;
  }
  function linkRules(root) {
    if (!root || !root.querySelectorAll) return;
    const seen = new Set();
    root.querySelectorAll(RL_SEL).forEach((box) => {
      const inRules = !!box.closest('.rsec, .rpop-box');
      const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null); const nodes = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) { if (seen.has(n) || n.nodeValue.length < 4) continue; seen.add(n); if (n.parentNode.closest(RL_SKIP)) continue; nodes.push(n); }
      nodes.forEach((n) => { const f = rlWrap(n.nodeValue, inRules); if (f) n.parentNode.replaceChild(f, n); });
    });
  }
  function rulePop(sec, term) {
    const f = rlSecOf(sec); if (!f) return;
    const t = term ? [rnorm(term)] : [];
    const m = Modal.open('rpop', `<div class="rpop-box"><div class="row sp"><div class="muted" style="font-size:.78rem">${esc(f.c.n)} · ${esc(f.c.t)}</div><button class="btn small ghost" data-rclose="1">✕</button></div><h3 style="margin:6px 0"><span class="rn">${esc(f.s.n)}</span> ${esc(f.s.t)}</h3>${rBody(f.s.p, t)}<div class="row" style="margin-top:10px"><button class="btn small ghost grow" data-rgo="${esc(f.s.n)}">📖 Ouvrir dans Règles</button></div></div>`, {
      id: 'rpop',
      onClick: (e, close) => {
        const ln = e.target.closest('[data-rule]'); if (ln) { e.preventDefault(); rulePop(ln.dataset.rule, ln.dataset.term); return; }
        if (e.target === m.el || e.target.closest('[data-rclose]')) { close(); return; }
        const g = e.target.closest('[data-rgo]'); if (g) { const n = g.dataset.rgo; close(); RS.q = ''; const cn = f.c.n; RS.open['c' + cn] = true; S.tab = 'rules'; render(); setTimeout(() => { const el = document.getElementById('r' + n.replace(/\./g, '_')); if (el) el.scrollIntoView(); }, 30); }
      }
    });
    linkRules(m.el.querySelector('.rpop-box'));
  }
  /* Déplacement des unités par glisser-déposer (poignée ⠿) */
  (() => {
    let drag = null;
    const cardAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('[data-uk]') : null; };
    document.addEventListener('pointerdown', (e) => {
      const h = e.target.closest && e.target.closest('[data-drag]'); if (!h) return;
      e.preventDefault(); const card = h.closest('[data-uk]'); if (!card) return;
      drag = { k: h.dataset.drag, card, over: null }; card.classList.add('dragging');
      try { h.setPointerCapture(e.pointerId); } catch (x) { /* ignoré */ }
    });
    document.addEventListener('pointermove', (e) => {
      if (!drag) return; e.preventDefault();
      const c = cardAt(e.clientX, e.clientY);
      document.querySelectorAll('.dragover').forEach((n) => n.classList.remove('dragover'));
      drag.over = c && c !== drag.card ? c : null; if (drag.over) drag.over.classList.add('dragover');
      const m = 70; if (e.clientY < m) window.scrollBy(0, -12); else if (e.clientY > window.innerHeight - m) window.scrollBy(0, 12);
    }, { passive: false });
    const end = () => {
      if (!drag) return; const d = drag; drag = null;
      document.querySelectorAll('.dragover,.dragging').forEach((n) => n.classList.remove('dragover', 'dragging'));
      if (d.over) { actions.bMoveTo(d.k + '|' + d.over.dataset.uk); render(); }
    };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  })();
  window.NH_linkRules = linkRules; window.NH_dbg = { get S() { return S; }, render: () => render() };
  document.addEventListener('click', (e) => { const ln = e.target.closest && e.target.closest('[data-rule]'); if (ln && !ln.closest('#rpop')) { e.preventDefault(); e.stopPropagation(); rulePop(ln.dataset.rule, ln.dataset.term); } }, true);


  document.addEventListener('click', (e) => {
    /* Creator (PC) : cliquer sur une autre unité referme le panneau d'options ouvert */
    if (B.open && isPC()) { const uc = e.target.closest('[data-uk]'); const ac = e.target.closest('[data-act]'); if (uc && uc.dataset.uk !== B.open && !(ac && ac.dataset.act === 'bOpen')) { B.open = null; DSO = null; render(); } }
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const fn = actions[el.dataset.act]; if (!fn) return;
    if (S.tab !== 'calc' || /^calc/.test(el.dataset.act)) fn(el.dataset.val, el); else CalcCtx.run(() => fn(el.dataset.val, el)); render();
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'fbMsg') { FB.msg = e.target.value; return; } if (e.target.id === 'fbContact') { FB.contact = e.target.value; return; } if (e.target.id === 'rq') { RS.q = e.target.value; const r = document.getElementById('rres'); if (r) r.innerHTML = rulesResults(); } if (e.target.id === 'dbq') { dbs.q = e.target.value; const r = document.getElementById('dbres'); if (r) r.innerHTML = dbResults(); } if (e.target.id === 'asq') { AS.q = e.target.value; const f = AS.fac ? Wahap.cached(AS.fac) : null; const r = document.getElementById('askw'); if (r && f) r.innerHTML = asKwChips(f); } if (e.target.id === 'bq') { B.q = e.target.value; const r = document.getElementById('bres'); const f = bfac(); if (r && f) r.innerHTML = bResults(f); } });
  document.addEventListener('toggle', (e) => {
    const d = e.target; if (!d || !d.dataset || !d.dataset.rid) return;
    RS.open[d.dataset.rid] = d.open;
    if (d.open && d.dataset.ci != null && !d.querySelector('.rsec')) { const c = rulesSrc()[+d.dataset.ci]; if (c) { d.insertAdjacentHTML('beforeend', rchBody(c)); try { linkRules(d); } catch (err) { /* facultatif */ } } }
  }, true);
  document.addEventListener('change', (e) => { if (e.target.id === 'fbContact') FB.contact = e.target.value; if (e.target.id === 'fbMsg') FB.msg = e.target.value; });
  document.addEventListener('toggle', (e) => { const t = e.target; if (t && t.dataset && t.dataset.tu) { CALC.tgtOpen = CALC.tgtOpen || {}; CALC.tgtOpen[t.dataset.tu] = t.open; } }, true);
  document.addEventListener('input', (e) => { const t = e.target; if (t && t.dataset && t.dataset.calctq) { CALC.tgtQ = t.value; const sel = t.parentNode.querySelector('select[data-calctu]'); if (sel) sel.innerHTML = calcTuOptions(); } });
  document.addEventListener('change', (e) => { const dd = e.target.dataset || {}; if (dd.calctf) { actions.calcTgtFac(e.target.value); return; } if (dd.calcatt !== undefined) { actions.calcTgtAtt(e.target.value, dd); render(); return; } if (dd.calcch !== undefined) { CALC.atkCh = e.target.value; CALC.opt = null; render(); return; } if (dd.calcaf) { actions.calcAtkFac(e.target.value); return; } if (dd.calctu) { actions.calcTgtUnit(e.target.value); render(); return; } if (e.target.dataset && e.target.dataset.calcfac) { actions.calcDef(e.target.value); return; } if (S.tab === 'calc') CalcCtx.run(() => onChange(e)); else onChange(e); });
  function onChange(e) {
    if (e.target.dataset && e.target.dataset.dbfac) { if (dbs.mode === 'det') { dbs.detFac = e.target.value; dbs.det = null; } else { dbs.fac = e.target.value; dbs.unit = null; } dbs.ch = ''; dbs.kw = ''; render(); return; }
    if (e.target.dataset && e.target.dataset.dbch !== undefined) { dbs.ch = e.target.value; dbs.det = null; dbs.unit = null; render(); return; }
    if (e.target.dataset && e.target.dataset.dbkw !== undefined) { dbs.kw = e.target.value; dbs.unit = null; render(); return; }
    const t0 = e.target, ds = t0.dataset || {};
    if (ds.gmdraw) { if (t0.value) { actions.gmDraw(t0.value); save(); render(); } return; }
    if (ds.bf) { const v = t0.value; if (ds.bf === 'fac') { B.facErr = ''; B.fac = v; B.dets = []; B.units = []; B.open = null; B.ch = ''; B.kw = ''; } else if (ds.bf === 'ch') bChapter(v); else if (ds.bf === 'kw') B.kw = v; else if (ds.bf === 'warlord') B.warlord = v; else if (ds.bf === 'allEnh') B.allEnh = !!t0.checked; else if (ds.bf === 'fmt') { B.fmt = v; if (+v) B.limit = +v; } else if (ds.bf === 'limit') B.limit = +v || 0; else B.name = v; bsave(); render(); return; }
    if (ds.ov) { const en = (DSO && DSO.k && B.units.find((x) => x.k === DSO.k)) || B.units.find((x) => x.k === (t0.closest('[data-uk]') || {}).dataset?.uk) || B.units.find((x) => x.k === B.open); if (en) { const [kind, key] = ds.ov.split('|'); const d0 = bdef1(bfac(), en.id); const base = Wahap.toApp(d0, () => 'x'); const fl = key.split('.')[1], ix = key.split('.')[0]; let bv; if (kind === 's') { const pr = (base.profiles && base.profiles.length > 1) ? base.profiles[+ix] : base; bv = pr[fl]; } else { bv = base.weapons[+ix] ? base.weapons[+ix][fl] : ''; } en.ov = en.ov || { s: {}, w: {} }; en.ov[kind] = en.ov[kind] || {}; const v = t0.value.trim(); if (v === '' || v === String(bv == null ? '' : bv)) delete en.ov[kind][key]; else en.ov[kind][key] = v; if (!ovCount(en)) delete en.ov; bsave(); render(); } return; }
    if (ds.bu) { const en = B.units.find((x) => x.k === ds.bu); if (en) { if (ds.bs != null) { const [ri, ai] = String(ds.bs).split(':').map(Number); en.sel = en.sel || {}; en.sel[ri] = en.sel[ri] || []; en.sel[ri][ai] = Math.max(0, +t0.value || 0); } else if (ds.bw != null) { const j = +ds.bw; en.woff = (en.woff || []).filter((x) => x !== j); if (!t0.checked) en.woff.push(j); } else if (ds.bg != null) { en.wg = en.wg || {}; en.wg[ds.bg] = Math.max(0, +t0.value || 0); } else if (ds.ba != null) { const j = +ds.ba; en.aoff = (en.aoff || []).filter((x) => x !== j); if (!t0.checked) en.aoff.push(j); } else en[ds.bk] = ['models', 'pts'].includes(ds.bk) ? Math.max(0, +t0.value || 0) : t0.value; bsave(); render(); } return; }
    if (ds.af) { const v = t0.value; if (ds.af === 'fac') { AS.fac = v; AS.ch = ''; AS.det = ''; AS.kws = {}; AS.q = ''; AS.err = ''; } else if (ds.af === 'ch') { AS.ch = v; AS.det = ''; AS.kws = {}; } else if (ds.af === 'fmt') { AS.fmt = v; if (+v) AS.limit = +v; } else if (ds.af === 'limit') AS.limit = +v || 0; else AS[ds.af] = v; AS.res = []; asave(); render(); return; }
    const el = e.target;
    if ((el.id === 'pdfNew' || el.id === 'pdfEnrich') && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; importPdfFile(f, el.id === 'pdfNew' ? 'new' : 'enrich'); return; }
    if (el.id === 'pdfCalcEnemy' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; calcImportPdf(f); return; }
    if (el.id === 'pdfEnemy' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; importEnemyPdf(f); return; }
    if (el.dataset.attach) {
      if (liveEnemy(el.dataset.who)) return;
      const ar = el.dataset.who === 'enemy' ? S.enemy : army(); const l = ar && ar.units.find((x) => x.id === el.dataset.attach);
      if (l) { if (el.value) l.attachedTo = el.value; else delete l.attachedTo; S.play.nModelsUnit = null; S.play.weaponIdx = 0; if (el.dataset.who === 'enemy') syncTarget(); }
      render(); return;
    }
    if (el.id === 'alnFile' && el.files && el.files[0]) { const fr = new FileReader(); fr.onload = () => { applyPage(String(fr.result)); render(); }; fr.readAsText(el.files[0]); return; }
    if (el.dataset.bindRules) { S.armyRules[S.armyId] = parseAbilities(el.value); save(); return; }
    const path = el.dataset.bind; if (!path) return;
    let v = el.value;
    if (el.dataset.type === 'number') v = v === '' ? 0 : +v;
    if (path === 'armyId') { const t = S.armies.find((x) => x.id === v); if (t && !t.gameOf) S.libId = v; }
    if (path === 'play.unitId') { S.play.weaponIdx = 0; S.play.nModelsUnit = null; }
    setPath(path, v);
    if (path === 'net.nick' || path === 'playerName' || path.startsWith('ui.')) { save(); return; }
    if (path === 'play.targetUnitId') { if (!v) S.play.targetUnitId = null; syncTarget(); }
    if (path === 'play.weaponIdx') { const ub = unit(); const ew = ub && eff(army(), ub).weapons[v]; if (ew) S.play.nModels = ew.fromId ? 1 : Math.max(1, curModels(ub)); }
    render();
  }

  document.addEventListener('focusout', () => { if (net.dirty) { net.dirty = false; setTimeout(() => { if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) render(); }, 50); } });
  if (S.net.auto && S.net.code) setTimeout(() => netStart(S.net.role, S.net.code), 400);
  /* ---------- Mise à jour automatique ---------- */
  function updateBanner(reg) {
    if (document.getElementById('updBar')) return;
    const d = document.createElement('div'); d.id = 'updBar'; d.className = 'updbar';
    d.innerHTML = '<span>🔄 Nouvelle version disponible</span><button id="updGo">Mettre à jour</button><button id="updLater" class="ghost" aria-label="Plus tard">✕</button>';
    document.body.appendChild(d);
    document.getElementById('updLater').onclick = () => d.remove();
    document.getElementById('updGo').onclick = () => { d.querySelector('span').textContent = 'Mise à jour…'; if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING'); else location.reload(); };
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) updateBanner(reg); });
      if (reg.waiting && navigator.serviceWorker.controller) updateBanner(reg);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      const check = () => reg.update().catch(() => {});
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; location.reload(); });
    }).catch(() => {});
  }
  /* filet de sécurité : compare la version publiée (version.js, sans cache) à celle chargée, même si le service worker est bloqué */
  const hardRefresh = () => { const go = () => { const u = new URL(location.href); u.searchParams.set('r', Date.now()); location.replace(u.toString()); }; Promise.all([(navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then((r) => Promise.all(r.map((x) => x.unregister()))) : Promise.resolve()), (window.caches ? caches.keys().then((k) => Promise.all(k.map((x) => caches.delete(x)))) : Promise.resolve())]).then(go, go); };
  const vNum = (v) => String(v).split('.').map((x) => +x || 0);
  const vNewer = (a, b) => { const x = vNum(a), y = vNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  const remoteCheck = () => { if (!location.protocol.startsWith('http') || document.getElementById('updBar')) return; fetch('version.js?t=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => { const m = /APP_VERSION\s*=\s*'([\d.]+)'/.exec(t || ''); if (!m || !vNewer(m[1], APP_VERSION) || document.getElementById('updBar')) return; const d = document.createElement('div'); d.id = 'updBar'; d.className = 'updbar'; d.innerHTML = '<span>🔄 Version ' + m[1] + ' disponible</span><button id="updGo">Mettre à jour</button><button id="updLater" class="ghost" aria-label="Plus tard">✕</button>'; document.body.appendChild(d); document.getElementById('updLater').onclick = () => d.remove(); document.getElementById('updGo').onclick = () => { d.querySelector('span').textContent = 'Mise à jour…'; hardRefresh(); }; }).catch(() => {}); };
  setTimeout(remoteCheck, 4000); setInterval(remoteCheck, 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(remoteCheck, 1500); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncRun(false); });
  /* listes enregistrées : noms officiels (unités, détachements, améliorations) d'après les anciens noms gardés dans l'index */
  function renameLists() {
    const ix = Wahap.index(); if (!ix || !ix.units) return 0;
    const byId = {}; ix.units.forEach((x) => { if (x.o) byId[x.id] = x; });
    const dren = ix.dren || {}, eren = ix.eren || {}; let n = 0;
    const det = (s) => { const m = String(s).match(/^(.*?)(\s*\(\d+\s*pts?\))?$/); const nm = m[1].trim(); return dren[nm] ? (n++, dren[nm] + (m[2] || '')) : s; };
    const all = S.armies.concat(S.enemy ? [S.enemy] : []);
    all.forEach((a) => {
      (a.units || []).forEach((u) => {
        const d = byId[u.wahapId]; const m = String(u.name || '').match(/^(.*?)(\s#\d+)?$/);
        if (d && m && d.o.includes(m[1]) && d.n !== m[1]) { u.name = d.n + (m[2] || ''); n++; }
        if (u.enhancement && eren[u.enhancement]) { const o = u.enhancement; u.enhancement = eren[o]; n++; (u.abilities || []).forEach((ab) => { if (ab.name === 'Amélioration — ' + o) ab.name = 'Amélioration — ' + u.enhancement; }); }
        if (enhWpn(u)) n++;
      });
      if (Array.isArray(a.detachments)) a.detachments = a.detachments.map(det);
    });
    S.customStrats.forEach((x) => { if (x.detachment && dren[x.detachment]) { x.detachment = dren[x.detachment]; n++; } });
    if (n) { save(); render(); }
    return n;
  }
  render();
  if (!window.UNIT_IMG) window.__imgReady = () => { window.__imgReady = null; render(); };
  /* détachements renommés : leur nouveau nom français retrouve la même mission */
  const fdAlias = () => { const ix = Wahap.index(); Object.entries((ix && ix.dren) || {}).forEach(([o, n]) => { const k = BD.NAMEFD[Wahap.norm(o)]; if (k && !BD.NAMEFD[Wahap.norm(n)]) BD.NAMEFD[Wahap.norm(n)] = k; }); };
  Wahap.ready().then(() => { fdAlias(); renameLists(); render(); }).catch(() => {});
  setTimeout(async () => { try { await syncRun(false); } catch (e) { /* hors ligne */ } Wahap.ready().then(renameLists).catch(() => {}); }, 800);
  setTimeout(() => frLoad(true), 1500);
  setInterval(() => { if (document.visibilityState === 'visible') frLoad(true); }, 20000);
})();

;(function () { let t; window.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { try { sessionStorage.setItem('noobammer.y', String(window.scrollY)); } catch (e) { /* ignoré */ } }, 150); }, { passive: true }); })();
