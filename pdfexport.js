/* Export d'une liste d'armée en PDF : une page A4 paysage, un bloc par unité façon tableur
   (profil, aptitudes, tableau d'armes aligné ; chefs et appuis regroupés sous leur unité). Générateur minimal, polices standard. */
(function () {
  const W = { 32: 278, 33: 278, 34: 355, 35: 556, 36: 556, 37: 889, 38: 667, 39: 191, 40: 333, 41: 333, 42: 389, 43: 584, 44: 278, 45: 333, 46: 278, 47: 278, 58: 278, 59: 278, 60: 584, 61: 584, 62: 584, 63: 556, 64: 1015, 91: 278, 92: 278, 93: 278, 94: 469, 95: 556, 96: 333, 123: 334, 124: 260, 125: 334, 126: 584 };
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => { W[65 + i] = [667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611][i]; });
  'abcdefghijklmnopqrstuvwxyz'.split('').forEach((c, i) => { W[97 + i] = [556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500][i]; });
  for (let d = 48; d <= 57; d++) W[d] = 556;
  const MAP = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '✦': '*', '👑': '', '→': '>', '↳': '>', '≥': '>=', '≤': '<=', '−': '-', ' ': ' ', ' ': ' ', '•': '\x95', '€': '\x80', 'œ': '\x9c', 'Œ': '\x8c' };
  const clean = (s) => String(s == null ? '' : s).replace(/[^\x00-\xff]|[’‘“”–—…✦→↳≥≤−•€œŒ  ]/g, (c) => (c in MAP ? MAP[c] : '?')).replace(/[\r\t\n\u00a0\u202f\u2009]/g, ' ');
  /* largeurs Helvetica-Bold (ASCII 32-126), pour que les segments gras ne se collent pas */
  const WB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const cw = (c, bold) => {
    if (bold) { let k = c.charCodeAt(0); if (k > 126) { const b = c.normalize('NFD').charCodeAt(0); if (b >= 32 && b <= 126) k = b; } if (k >= 32 && k <= 126) return WB[k - 32] / 1000; return ((W[c.charCodeAt(0)] || 556) * 1.06) / 1000; }
    return (W[c.charCodeAt(0)] || 556) / 1000;
  };
  const tw = (s, size, bold) => { let w = 0; for (let i = 0; i < s.length; i++) w += cw(s[i], bold); return w * size; };
  const esc = (s) => s.replace(/[\\()]/g, '\\$&');
  const num = (x) => { const m = String(x == null ? '' : x).match(/^(\d*)D(\d+)(?:\+(\d+))?$/i); if (m) return (+(m[1] || 1)) * ((+m[2] + 1) / 2) + (+(m[3] || 0)); const n = parseFloat(String(x).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; };
  const score = (w) => Math.max(1, num(w.A)) * Math.max(3, num(w.S)) * (1 + 0.4 * Math.abs(num(w.AP))) * Math.max(1, num(w.D));
  const isMelee = (w) => w.type === 'melee' || /m[eê]l/i.test(String(w.range || ''));
  /* segments {s, b, g} -> lignes de segments qui tiennent dans width */
  function wrapSegs(segs, size, width) {
    const lines = []; let line = [], x = 0;
    segs.forEach((sg) => {
      clean(sg.s).split(' ').filter((w) => w !== '').forEach((word) => {
        const ww = tw(word, size, sg.b), sp = tw(' ', size, sg.b) * (line.length ? 1 : 0);
        if (line.length && x + sp + ww > width) { lines.push(line); line = []; x = 0; }
        const lead = line.length ? ' ' : '';
        line.push({ s: lead + word, b: sg.b, g: sg.g, c: sg.c, u: sg.u }); x += (lead ? tw(' ', size, sg.b) : 0) + ww;
      });
    });
    if (line.length) lines.push(line);
    return lines;
  }
  const ENHAB = /^\s*am[ée]lioration\s*[—–-]\s*/i;
  const shortAb = (s) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 26 ? s.slice(0, 25) + '.' : s; };

  const RED = '0.78 0.08 0.08';
  /* nom de base d'une aptitude : sans valeur variable « (D3) », « D6 », « 2 »… */
  /* texte tout en majuscules -> casse normale (« FRAPPE EN PROFONDEUR » -> « Frappe en Profondeur ») */
  const nice = (t) => { t = String(t || ''); const L = t.replace(/[^A-Za-zÀ-ÿ]/g, ''); if (L.length < 3 || L !== L.toUpperCase()) return t; const small = /^(?:de|du|des|la|le|les|en|et|à|au|aux|un|une|sur|sous|par|pour|ou|d|l)$/; let i = 0; return t.toLowerCase().replace(/[a-zà-ÿ]+/g, (w) => { const first = i++ === 0; return !first && small.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1); }); };
  const baseName = (s) => String(s || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+(?:\d*d\d+(?:\s*\+\s*\d+)?|\d+|x)\s*\+?$/i, '').replace(/\s+/g, ' ').trim();
  const normN = (s) => String(s || '').toLowerCase().replace(/\(\d+\)/g, '').replace(/\s+/g, ' ').trim();
  /* aptitude d'un chef / appui qui agit sur l'unité qu'il dirige */
  const LEAD_FX = /dirige|rattach|accompagn|cette unit[ée]|de l'unit[ée]|l'unit[ée] (?:qu|à|a )|unit[ée] men[ée]e|unit[ée] dirig|unit[ée] qui (?:est )?(?:dirig|accompagn)|tant que cette figurine|figurines? de cette unit/i;
  const leadFx = (x) => x && x.name && !/^(meneur|leader|appui|support|chef)\b/i.test(x.name) && !/^Amélioration/.test(x.name) && LEAD_FX.test(String(x.text || ''));
  const SKIP_AB = /^(meneur|leader|appui|support|chef|doctrines?\b|am[ée]lioration|d[ée]ploiement|r[ée]serves? strat|discipline du codex|capacit[ée] de transport|transport|t[ée]l[ée]port|frappe|[ée]claireur|infiltrat|pouvoirs? psychique|psyker|ennemi juré|attaque de flanc)/i;
  const effect = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').replace(/^[^A-Za-zÀ-ÿ0-9+\-]+/, '').replace(/\[[^\]]*\]/g, (m) => m.replace(/\[|\]/g, '')).replace(/\bfigurines?\b/gi, 'fig.').replace(/\bTant que\b/g, 'Si').replace(/\b(?:cette|cet) (?:unit[ée]|fig\.)\b/gi, 'elle').trim(); s = s.split(/(?<=[.!?])\s+/).filter((q) => !/^(exemple|note du concepteur|note\s*:)/i.test(q)).join(' '); if (s.length > 520) { let o = ''; s.split(/(?<=[.!?])\s+/).some((q) => { if (o && (o + ' ' + q).length > 520) return true; o += (o ? ' ' : '') + q; return false; }); s = o; } return s; };
  /* résumé d'une aptitude : texte complet condensé (exemples et rappels retirés, formules abrégées) — rien n'est tronqué */
  const ABBR = [[/\bjets? de touche\b/gi, (m) => (/s$/i.test(m.split(' ')[0]) ? 'JT' : 'JT')], [/\bjets? de blessure\b/gi, 'JB'], [/\bjets? de sauvegarde\b/gi, 'JS'], [/\bjets? de sauvegarde invuln[ée]rable\b/gi, 'JS invul.'], [/\bpoints? de vie\b/gi, 'PV'], [/\bblessures? mortelles?\b/gi, 'BM'], [/\bcaract[ée]ristiques?\b/gi, 'carac.'], [/\bfigurines?\b/gi, 'fig.'], [/\s*\bpouces?\b/gi, '"'], [/\bunit[ée]s? ennemies?\b/gi, (m) => (/s$/i.test(m) ? 'unités ennemies' : 'unité ennemie')], [/\bjusqu'à la fin de (?:la|votre|l'adversaire) phase\b/gi, "jusqu'à la fin de la phase"], [/\bà chaque fois (?:que|qu')/gi, 'quand '], [/\bCette unité peut\b/g, 'Peut'], [/\bCette fig\. peut\b/g, 'Peut'], [/\bpoints? de commandement\b/gi, 'PC'], [/\bcommandement\b(?= de)/gi, 'cmd.'], [/\bTant que\b/g, 'Si']];
  const summarize = (t) => {
    let x = String(t || '').replace(/\s+/g, ' ').replace(/^[^A-Za-zÀ-ÿ0-9+\-]+/, '').replace(/\[[^\]]*\]/g, (m) => m.replace(/\[|\]/g, '')).trim();
    x = x.replace(/\s*\([^)]*(?:exemple|voir |cf\.|rappel)[^)]*\)/gi, '');
    x = x.split(/(?<=[.!?])\s+/).filter((q) => !/^(?:par exemple|exemple|note|remarque|rappel|attention)\b/i.test(q)).join(' ');
    ABBR.forEach((r) => { x = x.replace(r[0], r[1]); });
    return x.replace(/\s+([.,;:])/g, '$1').replace(/\s+/g, ' ').trim();
  };
  /* résumé enregistré (data/abilsum.js) : par empreinte du texte complet, sinon par nom ; repli sur le condenseur */
  const fnv = (x) => { let h = 0x811c9dc5; for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  const SUM = (text, name) => {
    const full = String(text || '').replace(/\s+/g, ' ').replace(/\[[^\]]*\]/g, (m) => m.replace(/\[|\]/g, '')).trim();
    if (full.length <= 300) return full;
    const D = typeof window !== 'undefined' && window.ABILSUM;
    if (D) { const h = D.h[fnv(String(text || '').replace(/\s+/g, ' ').trim())]; if (h) return h; const n = name && D.n[normN(baseName(name))]; if (n) return n; }
    return summarize(text);
  };
  const fullTxt = (t) => String(t || '').replace(/\s+/g, ' ').replace(/\[[^\]]*\]/g, (m) => m.replace(/\[|\]/g, '')).trim();
  const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; let c = s.slice(0, n); const sp = c.lastIndexOf(' '); if (sp > n * 0.5) c = c.slice(0, sp); return c.replace(/[\s,;:.\-]+$/, '').replace(/\s+(?:de|du|des|la|le|les|à|au|aux|si|un|une|qu'|d'|l'|et|ou|en)$/i, '') + '...'; };

  function build(a, rules, strats) {
    const PW = 842, PH = 595, M = 20;
    strats = (strats || []).filter((s) => s && s.name);
    const SW = strats.length ? 168 : 0, GAP = strats.length ? 6 : 0, CW = PW - 2 * M - SW - GAP, FULL = PW - 2 * M;
    const units = a.units || []; const byId = {}; units.forEach((u) => { byId[u.id] = u; });
    const att = {}; units.forEach((u) => { if (u.attachedTo && byId[u.attachedTo] && u.attachedTo !== u.id) (att[u.attachedTo] = att[u.attachedTo] || []).push(u); });
    const attached = new Set(); Object.keys(att).forEach((k) => att[k].forEach((u) => attached.add(u.id)));
    const groups = [];
    units.filter((u) => !attached.has(u.id)).forEach((u) => groups.push([{ u, lead: null }].concat((att[u.id] || []).map((e) => ({ u: e, lead: u })))));
    const pts = a.total && a.total.points != null ? a.total.points : units.reduce((t, u) => t + (+u.pts || 0), 0);
    const figs = units.reduce((t, u) => t + (+u.models || 0), 0);
    /* Colonnes calquées sur le tableur « Salamander Listes » ; colonnes chiffrées au plus étroit */
    const fixed = 17 + 13 + 11 + 26 + 12 + 14 + 12 + 20 + 17 + 14 + 17 + 14 + 15 + 12; // hors Figurine, Aptitude, Arme, Mots-clés d'arme
    const flex = CW - fixed; const fW = Math.round(flex * 0.17), aW = Math.round(flex * 0.42), wW = Math.round(flex * 0.20);
    const COLS = [['Pt', 17], ['Figurine', fW], ['Nb', 13], ['M', 14], ['E', 12], ['SV', 27], ['PV', 13], ['CD', 15], ['CO', 13], ['Aptitude', aW], ['Arme', wW], ['P', 20], ['A', 24], ['C/T', 18], ['F', 15], ['PA', 17], ['D', 15], ["Mots-clés d'arme", 0]];
    COLS[17][1] = CW - COLS.reduce((t, c) => t + c[1], 0);
    const NU = 10;

    function render(s, mode, clipN) {
      const pages = []; let cur = null, y = 0; const tops = [];
      const emit = (c) => cur.push(c);
      const newPage = () => { cur = []; pages.push(cur); y = PH - M; };
      const sz = { sub: 8.5, head: 7 * s, name: 7.8 * s, body: 6.8 * s };
      const fillRect = (x, top, w, h, g) => emit(`${g} g ${x.toFixed(1)} ${(top - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f 0 g`);
      const strokeRect = (x, top, w, h, lw) => emit(`${lw} w ${x.toFixed(1)} ${(top - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
      const vline = (x, y1, y2, lw) => emit(`${lw} w ${x.toFixed(1)} ${y1.toFixed(1)} m ${x.toFixed(1)} ${y2.toFixed(1)} l S`);
      const hline = (x1, x2, yy, lw) => emit(`${lw} w ${x1.toFixed(1)} ${yy.toFixed(1)} m ${x2.toFixed(1)} ${yy.toFixed(1)} l S`);
      const seg = (sg, x, base, size) => { const col = sg.c ? sg.c + ' rg ' : (sg.g != null ? sg.g + ' g ' : ''); emit(`${col}BT /${sg.b ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${base.toFixed(1)} Td (${esc(sg.s)}) Tj ET${col ? ' 0 g' : ''}`); return tw(sg.s, size, sg.b); };
      const lineOut = (segs, x, base, size) => { let cx = x; segs.forEach((sg) => { cx += seg(sg, cx, base, size); }); };
      const textLine = (t, x, size, bold, gray) => { y -= size * 1.25; seg({ s: clean(t), b: bold, g: gray }, x, y + size * 0.22, size); };
      const xs = []; let ax = M; COLS.forEach((c) => { xs.push(ax); ax += c[1]; });
      const xEnd = M + CW;
      const ctr = (t, i, base, size, bold, col) => { const x = xs[i] + (COLS[i][1] - tw(t, size, bold)) / 2; seg({ s: t, b: bold, c: col }, x, base, size); };

      newPage();
      textLine(a.name || 'Armée', M, 16, true); y -= 1;
      textLine([a.faction, a.chapter, pts + ' pts', units.length + ' unités', figs ? figs + ' figurines' : ''].filter(Boolean).join('  -  '), M, sz.sub + 1, false, 0.25);
      if ((a.detachments || []).length) { y -= 1; textLine('Détachement : ' + a.detachments.join('  |  '), M, sz.sub, true); }
      const rl = (rules || []).filter((r) => r && r.name);
      if (rl.length) { const ls = wrapSegs([{ s: "Règles d'armée et de détachement : ", b: true }].concat(rl.map((r, i) => ({ s: (i ? ' - ' : '') + r.name, g: 0.25 }))), sz.sub - 0.5, FULL); ls.forEach((l) => { y -= (sz.sub - 0.5) * 1.25; lineOut(l, M, y + 1.6, sz.sub - 0.5); }); }
      y -= 5; tops[0] = y;

      const header = () => { if (pages.length > 1) tops[pages.length - 1] = y; const hh = sz.head * 1.9; fillRect(M, y, CW, hh, 0.8); strokeRect(M, y, CW, hh, 0.6); COLS.forEach((c, i) => { if (i) vline(xs[i], y, y - hh, 0.4); const left = i === 1 || i === 9 || i === 10 || i === 17; if (left) seg({ s: c[0], b: true }, xs[i] + 3, y - hh + sz.head * 0.62, sz.head); else ctr(c[0], i, y - hh + sz.head * 0.62, sz.head * Math.min(1, (c[1] - 1.5) / Math.max(tw(c[0], sz.head, true), 1)), true); }); y -= hh; };
      header();

      /* mise en forme d'un bloc : renvoie sa hauteur et une fonction de dessin */
      const layout = (r) => {
        const u = r.u; const pad = 2 * Math.min(1, s), lh = sz.body * 1.18, lhn = sz.name * 1.18;
        const sergEq = []; (u.subModels || []).forEach((m) => String(m.equipment || '').split(/\s*,\s*/).forEach((e) => { const k = normN(e); if (k) sergEq.push(k); }));
        const isSerg = (w) => { const k = normN(w.name); return sergEq.some((e) => e === k || e.includes(k) || k.includes(e)); };
        const all = (u.weapons || []).slice(); const rg = all.filter((w) => !isMelee(w)), ml = all.filter(isMelee);
        let ws = rg.concat(ml);
        if (mode >= 2) { const nr = mode >= 4 ? 2 : mode >= 3 ? 3 : 4, nm = mode >= 3 ? 1 : 2; const sr = rg.slice().sort((p, q) => score(q) - score(p)).slice(0, nr), sm = ml.slice().sort((p, q) => score(q) - score(p)).slice(0, nm); ws = sr.concat(sm); }
        const rest = all.length - ws.length;
        const wrows = ws.map((w) => { const red = u.subModels && u.subModels.length && isSerg(w); const kl = wrapSegs([{ s: w.abilities || '', g: 0.25 }], sz.body - 0.4, COLS[17][1] - 5); const nl = wrapSegs([{ s: w.name, b: true, c: red ? RED : undefined }], sz.body, COLS[10][1] - 5); return { w, nl, kl, red, h: Math.max(nl.length, kl.length, 1) * lh + 1.2 * Math.min(1, s) }; });
        if (rest > 0) wrows.push({ more: ` +${rest} autre(s) arme(s)`, nl: [], kl: [], h: lh + 1.2 * Math.min(1, s) });
        const wh = wrows.reduce((t, o) => t + o.h, 0);
        const tags = [r.lead ? (u.role === 'support' ? 'Appui' : 'Chef') + ' > ' + r.lead.name : '', u.warlord ? 'Seigneur de guerre' : '', u.enhancement ? '* ' + u.enhancement : ''].filter(Boolean).join(' / ');
        const sub = tl(u);
        function tl() { return (u.subModels || []).filter((m) => m && (m.name || m.equipment)).map((m) => (m.name ? m.name + ' : ' : '') + (m.equipment || '')); }
        const nameL = wrapSegs([{ s: (r.lead ? '+ ' : '') + u.name, b: true }], sz.name, COLS[1][1] - 5).map((l) => ({ l, size: sz.name, lh: lhn }))
          .concat(tags ? wrapSegs([{ s: tags, g: 0.3 }], sz.body - 0.5, COLS[1][1] - 5).map((l) => ({ l, size: sz.body - 0.5, lh: lh - 0.3 })) : [])
          .concat(sub.reduce((acc, x) => acc.concat(wrapSegs([{ s: x, c: RED }], sz.body - 0.5, COLS[1][1] - 5).map((l) => ({ l, size: sz.body - 0.5, lh: lh - 0.3 }))), []));
        const abil = []; const seen = {}; (u.abilities || []).forEach((x) => { if (x && x.name && !SKIP_AB.test(x.name) && !seen[x.name]) { seen[x.name] = 1; abil.push(x); } });
        const asegs = []; abil.forEach((x, i) => { const red = r.lead && leadFx(x) ? RED : undefined; if (i) asegs.push({ s: ' \x95 ', g: 0.5 }); const tx = x.text ? effect(x.text, 99999) : x.name; asegs.push({ s: tx, c: red, g: red ? undefined : 0.1 }); });
        const abL = wrapSegs(asegs, sz.body - 0.3, COLS[9][1] - 5).map((l) => ({ l, size: sz.body - 0.3, lh: lh - 0.2 }));
        const kw = (u.keywords || []).concat(u.factionKw || []);
        const kwL = kw.length ? wrapSegs([{ s: 'Mots-clés : ', b: true, g: 0.3 }, { s: kw.join(', '), g: 0.35 }], sz.body - 0.6, CW - 6) : [];
        const kwH = kwL.length * (lh - 0.5) + (kwL.length ? 1.5 * Math.min(1, s) : 0);
        const uh = Math.max(nameL.reduce((t, o) => t + o.lh, 0), abL.reduce((t, o) => t + o.lh, 0), 1);
        const mainH = Math.max(wh, uh) + pad * 2, bh = mainH + kwH;
        const draw = (top) => {
          if (r.lead) fillRect(M, top, CW, bh, 0.95);
          strokeRect(M, top, CW, bh, 0.5);
          COLS.forEach((c, i) => { if (i) vline(xs[i], top, top - mainH, 0.25); });
          if (kwH) hline(M, xEnd, top - mainH, 0.25);
          if (r.lead) emit(`1.8 w ${(M + 0.9).toFixed(1)} ${top.toFixed(1)} m ${(M + 0.9).toFixed(1)} ${(top - bh).toFixed(1)} l S`);
          const mid = top - mainH / 2 - sz.body * 0.3;
          const st = [u.pts || '', u.models || '1', u.M || '', u.T || '', u.sv ? (u.sv + (u.inv ? '/' + u.inv + '++' : '')) : '', u.W || '', u.Ld || '', u.OC || ''];
          const stI = [0, 2, 3, 4, 5, 6, 7, 8];
          st.forEach((v, k) => { const i = stI[k]; const tx = clean(String(v)); if (!tx) return; const s2 = sz.body + 0.3; const fit = Math.min(1, (COLS[i][1] - 1.5) / Math.max(tw(tx, s2, k === 0), 1)); const fl = [null, null, 'M', 'T', 'sv', 'W', 'Ld', 'OC'][k]; const mdd = (u.mod && u.mod.s) || {}; const rd = fl && (mdd['0.' + fl] || (fl === 'sv' && mdd['0.inv'])); ctr(tx, i, mid, s2 * fit, k === 0, rd ? RED : undefined); });
          let cy = top - pad - Math.max(0, (mainH - pad * 2 - nameL.reduce((t, o) => t + o.lh, 0)) / 2);
          nameL.forEach((o) => { cy -= o.lh; lineOut(o.l, xs[1] + 3, cy + o.lh * 0.28, o.size); });
          cy = top - pad; abL.forEach((o) => { cy -= o.lh; lineOut(o.l, xs[9] + 3, cy + o.lh * 0.28, o.size); });
          cy = top - pad;
          wrows.forEach((o, k) => {
            if (k) hline(xs[NU], xEnd, cy, 0.2);
            const base = cy - lh + lh * 0.28 - 0.4;
            if (o.more) seg({ s: o.more, g: 0.45 }, xs[NU] + 3, base, sz.body);
            else {
              const w = o.w; let yy = cy; o.nl.forEach((l) => { yy -= lh; lineOut(l, xs[10] + 3, yy + lh * 0.28 - 0.4, sz.body); });
              [isMelee(w) ? 'CC' : (w.range || ''), w.A, w.skill, w.S, w.AP, w.D].forEach((v, j) => { const tx = clean(String(v == null ? '' : v)); const i = 11 + j; const f = Math.min(1, (COLS[i][1] - 1.5) / Math.max(tw(tx, sz.body), 1)); const mw = ((u.mod && u.mod.w) || {})[Math.max(0, (u.weapons || []).indexOf(w)) + '.' + ['range', 'A', 'skill', 'S', 'AP', 'D'][j]]; ctr(tx, i, base, sz.body * f, !!mw, (o.red || mw) ? RED : undefined); });
              yy = cy; o.kl.forEach((l) => { yy -= lh; lineOut(l, xs[17] + 3, yy + lh * 0.28 - 0.4, sz.body - 0.4); });
            }
            cy -= o.h;
          });
          if (kwH) { let ky = top - mainH - 0.5; kwL.forEach((l) => { ky -= lh - 0.5; lineOut(l, M + 3, ky + (lh - 0.5) * 0.28, sz.body - 0.6); }); }
        };
        return { bh, draw };
      };
      groups.forEach((g) => {
        const bl = g.map(layout); const gh = bl.reduce((t, b) => t + b.bh, 0);
        if (y - gh < M + 12 && y < tops[pages.length - 1] - 40) { newPage(); header(); }
        bl.forEach((b) => { if (y - b.bh < M + 12) { newPage(); header(); } b.draw(y); y -= b.bh; });
      });

      /* colonne de droite : stratagèmes propres à la liste */
      if (strats.length) {
        const px = M + CW + GAP; const ps = 6.2 * Math.max(0.8, Math.min(s, 1.15));
        const lines = []; let lastDet = null;
        const mk = (pclip) => { lines.length = 0; lastDet = null; strats.forEach((st) => {
          if (st.detachment && st.detachment !== lastDet) { lastDet = st.detachment; wrapSegs([{ s: st.detachment, b: true, g: 0.2 }], ps + 0.3, SW - 8).forEach((l) => lines.push({ l, size: ps + 0.3, gap: 3 })); }
          wrapSegs([{ s: st.name, b: true }, { s: ' (' + (st.cp || 1) + ' PC)', g: 0.3 }], ps, SW - 8).forEach((l, i) => lines.push({ l, size: ps, gap: i ? 0 : 3 }));
          const tx = [st.when, st.effect].filter(Boolean).join(' - ');
          if (tx && pclip) wrapSegs([{ s: clip(tx, pclip), g: 0.25 }], ps - 0.5, SW - 8).forEach((l) => lines.push({ l, size: ps - 0.5, gap: 0 }));
        }); return lines.reduce((q, o) => q + o.size * 1.18 + o.gap, 0); };
        const availH = tops[0] - (M + 12) - 7 * s * 1.9 - 4;
        [900, 450, 300, 200, 130, 80, 0].some((pc) => mk(pc) <= availH);
        let li = 0;
        pages.forEach((pg, pi) => {
          if (li >= lines.length) return;
          cur = pg; const top = pi === 0 ? tops[0] : tops[pi] != null ? tops[pi] : PH - M; let yy = top;
          const hh = 7 * s * 1.9; fillRect(px, yy, SW, hh, 0.8); strokeRect(px, yy, SW, hh, 0.6); seg({ s: pi === 0 ? 'Stratagèmes de la liste' : 'Stratagèmes (suite)', b: true }, px + 3, yy - hh + 7 * s * 0.62, 7 * s); yy -= hh;
          const start = yy; let used = 0;
          while (li < lines.length) { const o = lines[li]; const need = o.size * 1.18 + o.gap; if (yy - need < M + 12) break; yy -= need; lineOut(o.l, px + 4, yy + o.size * 0.28, o.size); li++; used = 1; }
          strokeRect(px, start, SW, start - yy + 3, 0.5);
        });
        if (li < lines.length) pages.overflow = true;
      }
      return pages;
    }
    const hasMore = (pg) => pg.overflow;
    /* une seule page A4 : on cherche la meilleure combinaison (police la plus grande d'abord, puis texte plus court) */
    let pages = null, best = -1;
    const ok = (pg) => pg.length === 1 && !pg.overflow;
    const combos = [[0, 0], [2, 0], [3, 0], [4, 0]];
    /* pour chaque réglage, la plus grande police qui tient ; on garde le meilleur (à égalité, le moins condensé) */
    combos.forEach(([mode, cn]) => { for (let s = 1.4; s >= 0.3; s -= 0.02) { if (s <= best + 0.001) break; const pg = render(s, mode, cn); if (ok(pg)) { best = s; pages = pg; break; } } });
    if (!pages) pages = render(0.3, 4, 30);

    const n = pages.length; const objs = []; const add = (t) => { objs.push(t); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>'); // remplacé plus bas (référence aux données NoobHammer)
    add(`<< /Type /Pages /Kids [${pages.map((_, i) => (6 + i * 2) + ' 0 R').join(' ')}] /Count ${n} >>`);
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    pages.forEach((p, i) => {
      const foot = `0.4 g BT /F1 6.5 Tf ${M} 10 Td (NoobHammer40k  -  ${n > 1 ? 'page ' + (i + 1) + '/' + n + '  -  ' : ''}liste de ${clean(a.name || '')}) Tj ET 0 g`;
      const body = p.join('\n') + '\n' + foot;
      add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
      add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    });
    /* données de la liste, relisibles par NoobHammer40k à l'import */
    let payload = '';
    try { payload = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, army: a, rules: rules || [], strats: strats || [] })))); } catch (e) { payload = ''; }
    if (payload) { const dn = add(`<< /Length ${payload.length + 11} >>\nstream\nNH40KDATA:${payload}\nendstream`); objs[0] = `<< /Type /Catalog /Pages 2 0 R /NHData ${dn} 0 R >>`; }
    let out = '%PDF-1.4\n'; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
    const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  /* ===== Export « Livret » : page 1 = fiches d'unités (image à gauche, noms d'aptitudes seulement), page 2+ = règles, stratagèmes par phase, détail des aptitudes ===== */
  function buildBooklet(a, rules, strats, o) {
    o = o || {}; const imgs = o.imgs || {}; const PHS = o.phases || []; const core = o.core || [];
    /* A4 paysage = deux pages A5 côte à côte : rien ne chevauche le pli central (x = PW/2) */
    const PW = 842, PH = 595, M = 18, ML = 8 * 72 / 25.4, G = 5, HW = PW / 2, FM = 14, WH = HW - ML - FM, XR = PW - M - WH; /* marges 6,3 mm, 8 mm à gauche ; XR = début de la moitié droite */
    const units = a.units || [];
    const pts = a.total && a.total.points != null ? a.total.points : units.reduce((t, u) => t + (+u.pts || 0), 0);
    const figs = units.reduce((t, u) => t + (+u.models || 0), 0);
    const byId = {}; units.forEach((u) => { byId[u.id] = u; });
    const att = {}; units.forEach((u) => { if (u.attachedTo && byId[u.attachedTo] && u.attachedTo !== u.id) (att[u.attachedTo] = att[u.attachedTo] || []).push(u); });
    const attached = new Set(); Object.keys(att).forEach((k) => att[k].forEach((u) => attached.add(u.id)));
    const order = units.map((u) => ({ u, host: (u.attachedTo && u.attachedTo !== u.id && byId[u.attachedTo]) || null })); /* ordre du Creator */
    /* fiches identiques : une seule fiche, avec un encart « nb fig - nb pts » (et l'amélioration) par exemplaire */
    const enhOf = (u) => { const x = (u.abilities || []).find((q) => q && ENHAB.test(q.name || '')); return x ? { name: u.enhancement || String(x.name).replace(ENHAB, ''), text: x.text || '' } : (u.enhancement ? { name: u.enhancement, text: '' } : null); };
    const cardKey = (r) => { const u = r.u; return JSON.stringify([u.name, r.host && r.host.name, u.M, u.T, u.sv, u.inv, u.fnp, u.W, u.Ld, u.OC, u.profiles, u.mod, (u.weapons || []).map((w) => [w.name, w.range, w.A, w.skill, w.S, w.AP, w.D, w.abilities]), (u.abilities || []).filter((x) => x && !ENHAB.test(x.name)).map((x) => x && x.name), u.equipment, u.subModels, !!u.warlord, u.role]); };
    const cards = []; const byKey = {};
    order.forEach((r) => { const k = cardKey(r), v = { models: r.u.models, pts: r.u.pts, enh: r.u.enhancement || '', en: enhOf(r.u) }; if (byKey[k]) byKey[k].variants.push(v); else { r.variants = [v]; byKey[k] = r; cards.push(r); } });
    const pages = []; let cur = null;
    const newPage = () => { cur = []; pages.push(cur); return cur; };
    /* thèmes de couleur : la palette bleue est convertie par permutation de canaux (le rouge « modifié » et les gris restent inchangés) */
    const PST = (t) => { const l = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2]; if (l < 0.55) return t.map((v) => v * 0.6); const k = l < 0.8 ? 0.45 : 0.35; return t.map((v) => v + (1 - v) * k); };
    const THM = { vert: (r, g, b) => PST([r * 0.85, b, g * 0.9]), orange: (r, g, b) => PST([b, 0.55 * b + 0.45 * r, r * 0.85]), violet: (r, g, b) => PST([b * 0.95, r * 0.9, b]), gris: (r, g, b) => { const l = 0.299 * r + 0.587 * g + 0.114 * b; return [l, l, l]; } }[o && o.theme];
    const TH = THM ? (c) => (typeof c === 'string' ? c.replace(/(\d*\.?\d+) (\d*\.?\d+) (\d*\.?\d+) (rg|RG)\b/g, (m, a, b2, c2, op) => { const r0 = +a, g0 = +b2, bb = +c2; if (!(bb >= r0 + 0.08 && bb >= g0)) return m; const t = THM(r0, g0, bb); return t.map((v) => Math.min(1, v).toFixed(3)).join(' ') + ' ' + op; }) : c) : (c) => c;
    const emit = (c) => cur.push(TH(c));
    const fillRect = (x, top, w, h, g) => emit(`${g} g ${x.toFixed(1)} ${(top - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f 0 g`);
    const strokeRect = (x, top, w, h, lw) => emit(`${lw} w ${x.toFixed(1)} ${(top - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
    const hline = (x1, x2, yy, lw) => emit(`${lw} w ${x1.toFixed(1)} ${yy.toFixed(1)} m ${x2.toFixed(1)} ${yy.toFixed(1)} l S`);
    const seg = (sg, x, base, size) => { const t = clean(sg.s); const col = sg.c ? sg.c + ' rg ' : (sg.g != null ? sg.g + ' g ' : ''); const w = tw(t, size, sg.b); emit(`${col}BT /${sg.b ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${base.toFixed(1)} Td (${esc(t)}) Tj ET${col ? ' 0 g' : ''}`); if (sg.u && t.trim()) emit(`${sg.c ? sg.c.replace(/ /g, ' ') + ' RG ' : ''}0.5 w ${x.toFixed(1)} ${(base - size * 0.14).toFixed(1)} m ${(x + w - (/\s$/.test(t) ? tw(' ', size, sg.b) : 0)).toFixed(1)} ${(base - size * 0.14).toFixed(1)} l S 0 G`); return w; };
    const lineOut = (segs, x, base, size) => { let cx = x; segs.forEach((sg) => { cx += seg(sg, cx, base, size); }); };
    const usedImgs = [];
    const drawImg = (u, x, top, w, h) => {
      const im = imgs[u.id]; if (!im || !im.bin) { fillRR(x, top, w, h, 5, '0.9 0.94 0.99'); return; }
      let k = usedImgs.indexOf(u.id); if (k < 0) { usedImgs.push(u.id); k = usedImgs.length - 1; }
      const r = Math.min(w / im.w, h / im.h), dw = im.w * r, dh = im.h * r;
      emit(`q ${dw.toFixed(1)} 0 0 ${dh.toFixed(1)} ${(x + (w - dw) / 2).toFixed(1)} ${(top - h + (h - dh) / 2).toFixed(1)} cm /Im${k} Do Q`);
    };

    /* ---------- page 1 : fiches ---------- */
    const NAVY = '0.12 0.24 0.45', INK = '0.12 0.12 0.16';
    const rrp = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); const k = r * 0.5523; return `${(x + r).toFixed(1)} ${y.toFixed(1)} m ${(x + w - r).toFixed(1)} ${y.toFixed(1)} l ${(x + w - r + k).toFixed(1)} ${y.toFixed(1)} ${(x + w).toFixed(1)} ${(y + r - k).toFixed(1)} ${(x + w).toFixed(1)} ${(y + r).toFixed(1)} c ${(x + w).toFixed(1)} ${(y + h - r).toFixed(1)} l ${(x + w).toFixed(1)} ${(y + h - r + k).toFixed(1)} ${(x + w - r + k).toFixed(1)} ${(y + h).toFixed(1)} ${(x + w - r).toFixed(1)} ${(y + h).toFixed(1)} c ${(x + r).toFixed(1)} ${(y + h).toFixed(1)} l ${(x + r - k).toFixed(1)} ${(y + h).toFixed(1)} ${x.toFixed(1)} ${(y + h - r + k).toFixed(1)} ${x.toFixed(1)} ${(y + h - r).toFixed(1)} c ${x.toFixed(1)} ${(y + r).toFixed(1)} l ${x.toFixed(1)} ${(y + r - k).toFixed(1)} ${(x + r - k).toFixed(1)} ${y.toFixed(1)} ${(x + r).toFixed(1)} ${y.toFixed(1)} c h`; };
    const fillRR = (x, top, w, h, r, col) => emit(`${col} rg ${rrp(x, top - h, w, h, r)} f 0 g`);
    const strokeRR = (x, top, w, h, r, lw, col) => emit(`${col} RG ${lw} w ${rrp(x, top - h, w, h, r)} S 0 G`);
    const fillStrokeRR = (x, top, w, h, r, lw, fc, sc2) => emit(`${fc} rg ${sc2} RG ${lw} w ${rrp(x, top - h, w, h, r)} B 0 g 0 G`);
    const WARM = '0.99 0.86 0.84', WARMT = '0.62 0.12 0.12';
    function card(r, cw, sc, mode) {
      const u = r.u; const iw = o && o.noImgs ? 0 : Math.round(cw * 0.19), pad = 5, TW = cw - iw - pad * 2 - 2;
      const fn = 9 * sc, fb = 6.6 * sc, fs = 5.6 * sc, lhb = fb * 1.2;
      const vs = r.variants && r.variants.length ? r.variants : [{ models: u.models, pts: u.pts, enh: u.enhancement || '' }];
      const pillH = fb * 1.6, ENH = '0.3 0.4 0.58';
      const chipsD = vs.map((v) => { const t = clean([v.models ? v.models + ' fig.' : '', v.pts ? v.pts + ' pts' : ''].filter(Boolean).join('  -  ')); if (!t && !v.enh) return null; const w0 = t ? tw(t, fb, true) + 10 : 0; const el = v.enh ? wrapSegs([{ s: '* ' + v.enh, c: ENH }], fs, Math.max(w0, 60)) : []; const ew = el.reduce((m, l) => Math.max(m, l.reduce((q, sg) => q + tw(clean(sg.s), fs, sg.b), 0)), 0); return { t, w0, el, cw2: Math.max(w0, ew) + 4 }; }).filter(Boolean);
      const chipRows = []; { let rw = null, cx0 = 0; chipsD.forEach((c) => { if (!rw || cx0 + c.cw2 > TW * 0.6 + 0.5) { rw = { items: [], h: 0, w: 0 }; chipRows.push(rw); cx0 = 0; } rw.items.push({ c, x: cx0 }); cx0 += c.cw2; rw.w = cx0; rw.h = Math.max(rw.h, (c.t ? pillH : 0) + c.el.length * fs * 1.2 + 1.5); }); }
      const chipsW = chipRows.reduce((m, rw) => Math.max(m, rw.w), 0), chipsH = chipRows.reduce((q, rw) => q + rw.h, 0);
      const role = r.host ? (u.role === 'support' ? 'appui' : 'leader') : '';
      const head = wrapSegs([{ s: u.name, b: true, c: NAVY }].concat(r.host ? [{ s: ' (' + role + ' : ' + r.host.name + ')', c: '0.3 0.4 0.58' }] : []), fn, TW - (chipsW ? chipsW + 6 : 0));
      const tagTxt = [u.warlord ? 'Seigneur de guerre' : ''].filter(Boolean).join('  /  ');
      const tags = tagTxt ? wrapSegs([{ s: tagTxt, c: '0.3 0.4 0.58' }], fs, TW) : [];
      const headH = Math.max(head.length * fn * 1.2, chipsH) + tags.length * fs * 1.2 + 1;
      const invT = (v) => String(v || '').replace(/\+*$/, '') + '++';
      const pSig = (p) => JSON.stringify([p.M, p.T, p.sv, p.inv, p.fnp, p.W, p.Ld, p.OC]); const uProf = (u.profiles || []).filter((p, i, A) => A.findIndex((q) => pSig(q) === pSig(p)) === i);
      const profs = uProf.length > 1 ? uProf : [{ name: '', M: u.M, T: u.T, sv: u.sv, inv: u.inv, W: u.W, Ld: u.Ld, OC: u.OC }];
      const mdS = (u.mod && u.mod.s) || {}, mdW = (u.mod && u.mod.w) || {}; const MODRED = '0.88 0.12 0.10';
      const mkStats = (p, pi) => { const m = (f) => !!mdS[(pi || 0) + '.' + f]; const l = [['M', p.M ? (/^\d+$/.test(p.M) ? p.M + '"' : p.M) : '', 'b1', 1, m('M')], ['E', p.T, 'w', 1, m('T')], ['Sv', (p.sv || '') + (p.sv && p.inv ? '/' + invT(p.inv) : (p.inv ? invT(p.inv) : '')), 'w', 1.7, m('sv') || m('inv')], ['PV', p.W, 'w', 1, m('W')], ['CD', p.Ld, 'b2', 1, m('Ld')], ['CO', p.OC, 'b3', 1, m('OC')]]; if (u.fnp) l.push(['FNP', u.fnp + '+', 'b4', 1]); return l.filter((x) => x[1] !== '' && x[1] != null); };
      const statRows = profs.map((p) => ({ name: profs.length > 1 ? clean(p.name || '') : '', stats: mkStats(p, Math.max(0, (u.profiles || []).indexOf(p))) })).filter((q) => q.stats.length);
      const TINT = { b1: '0.88 0.93 0.99', b2: '0.82 0.89 0.98', b3: '0.76 0.85 0.96', b4: '0.70 0.81 0.94', w: '0.62 0.76 0.92' };
      const hasAb = (u.abilities || []).some((x) => x && x.name && !ENHAB.test(x.name) && !SKIP_AB.test(x.name)) || vs.some((v) => v.en); const TWt = TW;
      const bh = fb * 1.12 * 1.3 + 4, capH = fs * 1.2;
      const unitW = Math.min.apply(null, statRows.map((q) => TWt / q.stats.reduce((t, x) => t + x[3], 0)).concat([62]));
      const statF = Math.min.apply(null, [fb * 1.12].concat([].concat.apply([], statRows.map((q) => q.stats.map((x) => fb * 1.12 * (unitW * x[3] - 5) / Math.max(tw(x[0], fb * 1.12, true) + 6 + tw(clean(String(x[1])), fb * 1.12, true), 1))))));
      const statsH = statRows.reduce((t, q) => t + bh + 4 + (q.name ? capH : 0), 0);
      /* équipement en petit, sous les caractéristiques */
      const eqTxt = (u.subModels || []).filter((m) => m && (m.name || m.equipment)).length ? (u.subModels || []).filter((m) => m && (m.name || m.equipment)).map((m) => (m.name ? m.name + ' : ' : '') + (m.equipment || '')).join('  |  ') : String(u.equipment || '').replace(/^Cette figurine est équipée de\s*:?\s*/i, '').replace(/^Chaque figurine est équipée de\s*:?\s*/i, '');
      const EQRE = /[ée]quip|\barmes?\b|remplac|\bpistolet|\bbolter|\blame\b|\bép[ée]e/i;
      const eqMods = vs.filter((v) => v.en && v.en.text && EQRE.test(v.en.text));
      const eqFull = eqTxt + eqMods.map((v) => (eqTxt || '' ? '  |  ' : '') + '* ' + v.en.name + ' : ' + clip(fullTxt(v.en.text).replace(/^Figurine [A-Z' ]+ uniquement\.?\s*/, ''), 150)).join('');
      const eq = eqFull.trim() ? wrapSegs([{ s: 'Équipement : ', b: true, c: '0.3 0.4 0.58' }, { s: clip(eqFull, 480), c: '0.35 0.4 0.5' }], fs + 0.5, TWt) : [];
      const eqH = eq.length ? eq.length * (fs + 0.5) * 1.18 + 3 : 0;
      const all = (u.weapons || []).slice(); const rg = all.filter((w) => !isMelee(w)), ml = all.filter(isMelee);
      let ws = rg.concat(ml);
      if (mode >= 2) { const nr = mode >= 4 ? 2 : mode >= 3 ? 3 : 4, nm = mode >= 3 ? 1 : 2; ws = rg.slice().sort((p, q) => score(q) - score(p)).slice(0, nr).concat(ml.slice().sort((p, q) => score(q) - score(p)).slice(0, nm)); }
      const enW = vs.filter((v) => v.en && v.en.text && /arme suivante/i.test(v.en.text) && !all.some((w) => normN(w.name) === normN(v.en.name))).map((v) => ({ name: v.en.name, range: '—', A: '—', skill: '—', S: '—', AP: '—', D: '—', abilities: 'amélioration (profil : voir Wahapedia)' }));
      ws = ws.concat(enW);
      const rest = all.length - (ws.length - enW.length);
      const names = []; const seen = {}; (u.abilities || []).forEach((x) => { if (x && x.name && !ENHAB.test(x.name) && !SKIP_AB.test(x.name) && !seen[normN(baseName(x.name))]) { seen[normN(baseName(x.name))] = 1; names.push(nice(baseName(x.name) || x.name)); } });
      vs.forEach((v) => { if (v.en && v.en.name && !seen['e:' + normN(v.en.name)]) { seen['e:' + normN(v.en.name)] = 1; names.push('* ' + v.en.name + ' (amélioration)'); } });
      const rwid = Math.min(20 * sc + 4, 0.1 * TWt), cwid = Math.min(16 * sc + 2, (0.46 * TWt - rwid) / 5), nameW = TWt - rwid - cwid * 5;
      const rows = ws.map((w) => { const nl = wrapSegs([{ s: w.name, b: true, c: INK }], fb, nameW - 5); const ab = clean(w.abilities || ''); const inl = !!ab && nl.length === 1 && tw(clean(w.name), fb, true) + 5 + tw(ab, fs) <= nameW - 5; const kl = ab && !inl ? wrapSegs([{ s: w.abilities, g: 0.38, c: mdW[(u.weapons || []).indexOf(w) + '.abilities'] ? MODRED : undefined }], fs, nameW - 5) : []; return { w, nl, kl, inl, ab, h: nl.length * lhb + kl.length * fs * 1.18 + 2.4 }; });
      const thH = fs * 1.25 + 3;
      const wH = ws.length ? thH + rows.reduce((t, x) => t + x.h, 0) + (rest > 0 ? fs * 1.4 : 0) : 0;
      const wNote = eqMods.length && ws.length ? wrapSegs([{ s: '* Armes modifiées par : ' + eqMods.map((v) => v.en.name).join(', '), b: true, c: WARMT }], fs - 0.3, TWt) : [];
      const wnH = wNote.length ? wNote.length * (fs - 0.3) * 1.18 + 2 : 0;
      const kwAll = (u.keywords || []).concat(u.factionKw || []).filter(Boolean);
      const kwL = kwAll.length ? wrapSegs([{ s: 'Mots-clés : ', b: true, c: '0.3 0.4 0.58' }, { s: kwAll.join(', '), c: '0.4 0.45 0.55' }], fs - 0.3, TWt) : [];
      const kwH = kwL.length ? kwL.length * (fs - 0.3) * 1.18 + 3 : 0;
      const abL = names.length ? wrapSegs([{ s: 'Aptitudes : ', b: true, c: NAVY }, { s: names.join(' / '), c: NAVY }], fs - 0.3, TWt) : [];
      const abH = abL.length ? abL.length * (fs - 0.3) * 1.18 + 3 : 0;
      const h = pad + headH + 3 + (statsH + eqH + wH + wnH + abH + kwH) + pad;
      const draw = (x, top, imgH) => {
        fillStrokeRR(x, top, cw, h, 7, 1.7, '0.972 0.985 1', '0.34 0.50 0.74');
        /* image : sans cadre, centrée en hauteur sur la fiche */
        const ih = Math.min(imgH, h - 6), iww = iw - 3, ix = x + 3, iy = top - (h - ih) / 2; if (!(o && o.noImgs)) drawImg(u, ix, iy, iww, ih);
        const tx = x + iw + pad; let y = top - pad;
        { let cyy = y; chipRows.forEach((rw) => { rw.items.forEach((it) => { let cy2 = cyy; const px0 = tx + TW - rw.w + it.x; if (it.c.t) { fillRR(px0, cy2, it.c.w0, pillH, pillH / 2, '0.80 0.88 0.97'); seg({ s: it.c.t, b: true, c: NAVY }, px0 + 5, cy2 - pillH + fb * 0.42, fb); cy2 -= pillH; } it.c.el.forEach((l) => { cy2 -= fs * 1.2; lineOut(l, px0, cy2 + fs * 0.25, fs); }); }); cyy -= rw.h; }); }
        head.forEach((l) => { y -= fn * 1.2; lineOut(l, tx, y + fn * 0.25, fn); });
        y = top - pad - Math.max(head.length * fn * 1.2, chipsH);
        tags.forEach((l) => { y -= fs * 1.2; lineOut(l, tx, y + fs * 0.25, fs); });
        y = top - pad - headH - 3;
        const yTop = y;
        statRows.forEach((q) => { if (q.name) { seg({ s: q.name, b: true, c: '0.3 0.4 0.58' }, tx, y - fs * 0.95, fs); y -= capH; } const tot0 = q.stats.reduce((t, x) => t + x[3], 0) * unitW; let bx = tx + (TWt - tot0) / 2; q.stats.forEach((x) => { const bw = unitW * x[3]; const bx0 = bx + 1.2, w0 = bw - 2.4, lwS = unitW * 0.42; fillRR(bx0, y, w0, bh, 3.5, TINT[x[2]]); strokeRR(bx0, y, w0, bh, 3.5, 0.8, NAVY); emit(`${NAVY} RG 0.8 w ${(bx0 + lwS).toFixed(1)} ${(y - 0.4).toFixed(1)} m ${(bx0 + lwS).toFixed(1)} ${(y - bh + 0.4).toFixed(1)} l S 0 G`); const val = clean(String(x[1])), fz = statF, base = y - bh / 2 - fz * 0.32, col = x[4] ? MODRED : NAVY; seg({ s: x[0], b: true, c: col }, bx0 + (lwS - tw(x[0], fz, true)) / 2, base, fz); seg({ s: val, b: true, c: col }, bx0 + lwS + (w0 - lwS - tw(val, fz, true)) / 2, base, fz); bx += bw; }); y -= bh + 4; });
        eq.forEach((l) => { y -= (fs + 0.5) * 1.18; lineOut(l, tx, y + (fs + 0.5) * 0.25, fs + 0.5); }); if (eqH) y -= 3;
        const y1 = y;
        if (ws.length) {
          fillRR(tx, y, TWt, thH, 3, '0.76 0.85 0.95');
          const cx = [tx + nameW, tx + nameW + rwid]; for (let i = 1; i < 5; i++) cx.push(cx[i] + cwid);
          seg({ s: 'Arme', b: true, c: NAVY }, tx + 3, y - thH + 2.4, fs);
          ['Port.', 'A', 'CT', 'F', 'PA', 'D'].forEach((t, i) => { const x0 = i === 0 ? tx + nameW : cx[i]; const w0 = i === 0 ? rwid : cwid; seg({ s: t, b: true, c: NAVY }, x0 + (w0 - tw(t, fs, true)) / 2, y - thH + 2.4, fs); });
          y -= thH;
          rows.forEach((rw, ri) => {
            const mel = isMelee(rw.w); fillRR(tx, y, TWt, rw.h, 2.5, mel ? '0.87 0.92 0.98' : (ri % 2 ? '0.93 0.96 1' : '0.96 0.98 1'));
            let yy = y - 1.2; rw.nl.forEach((l) => { yy -= lhb; lineOut(l, tx + 3, yy + lhb * 0.25, fb); });
            if (rw.inl) seg({ s: rw.ab, g: 0.38, c: mdW[(u.weapons || []).indexOf(rw.w) + '.abilities'] ? MODRED : undefined }, tx + 3 + tw(clean(rw.w.name), fb, true) + 5, yy + lhb * 0.25, fs);
            rw.kl.forEach((l) => { yy -= fs * 1.18; lineOut(l, tx + 3, yy + fs * 0.25, fs); });
            const w = rw.w; const base = y - 1.2 - lhb + lhb * 0.25;
            [mel ? 'CC' : (w.range || ''), w.A, w.skill, w.S, w.AP, w.D].forEach((v, i) => { const t = clean(String(v == null ? '' : v)); const x0 = i === 0 ? tx + nameW : cx[i]; const w0 = i === 0 ? rwid : cwid; const bold = i === 5 || i === 3; const md = !!mdW[Math.max(0, (u.weapons || []).indexOf(w)) + '.' + ['range', 'A', 'skill', 'S', 'AP', 'D'][i]]; const f = Math.min(1, (w0 - 1.5) / Math.max(tw(t, fb, bold), 1)); seg({ s: t, b: bold || md, c: md ? MODRED : bold ? NAVY : undefined }, x0 + (w0 - tw(t, fb * f, bold)) / 2, base, fb * f); });
            y -= rw.h;
          });
          if (rest > 0) { seg({ s: ' +' + rest + ' autre(s) arme(s)', g: 0.45 }, tx, y - fs * 1.1, fs); y -= fs * 1.4; }
        }
        if (wNote.length) { y -= 1; wNote.forEach((l) => { y -= (fs - 0.3) * 1.18; lineOut(l, tx, y + (fs - 0.3) * 0.25, fs - 0.3); }); }
        if (abL.length) { y -= 1.5; abL.forEach((l) => { y -= (fs - 0.3) * 1.18; lineOut(l, tx, y + (fs - 0.3) * 0.25, fs - 0.3); }); }
        if (kwL.length) { y -= 1.5; kwL.forEach((l) => { y -= (fs - 0.3) * 1.18; lineOut(l, tx, y + (fs - 0.3) * 0.25, fs - 0.3); }); }
      };
      return { h, draw };
    }
    function place(sc, k, mode, availH, list) {
      const c3 = !!(o && o.cols3); const cols = c3 ? 3 : 2 * k, cw = c3 ? (PW - ML - M - 2 * G) / 3 : (WH - (k - 1) * G) / k; const cs = (list || cards).map((r) => card(r, cw, sc, mode));
      const colX = []; for (let i = 0; i < cols; i++) colX.push(c3 ? ML + i * (cw + G) : (i < k ? ML : XR) + (i % k) * (cw + G));
      const colsH = Array(cols).fill(0), colsC = Array.from({ length: cols }, () => []);
      /* ordre conservé : colonnes remplies l'une après l'autre (partition contiguë, hauteur max minimale) */
      const part = (cap) => { const out = [[]]; let h = 0; for (const c of cs) { const ch = c.h + G; if (h + ch > cap && out[out.length - 1].length) { out.push([]); h = 0; } out[out.length - 1].push(c); h += ch; } return out; };
      let lo = 0, hi = cs.reduce((t, c) => t + c.h + G, 0); for (let it = 0; it < 40; it++) { const mid = (lo + hi) / 2; if (part(mid).length <= cols) hi = mid; else lo = mid; }
      part(hi + 0.01).forEach((g, i) => { if (i < cols) { colsC[i] = g; colsH[i] = g.reduce((t, c) => t + c.h + G, 0); } });
      const fit = Math.max.apply(null, colsH) - G <= availH;
      return { fit, cs, colsC, cw, colX, imgH: cs.length ? Math.min.apply(null, cs.map((c) => c.h)) : 0 };
    }
    newPage();
    let y0 = PH - M;
    const title = (t, size, bold, g) => { y0 -= size * 1.25; seg({ s: t, b: bold, g }, ML, y0 + size * 0.22, size); };
    y0 -= 15 * 1.25; { let hx = ML; const nm = a.name || 'Armée'; seg({ s: nm, b: true, c: NAVY }, hx, y0 + 3.3, 15); hx += tw(clean(nm), 15, true) + 12;
      const sub = [a.faction, a.chapter, pts + ' pts', units.length + ' unités', figs ? figs + ' figurines' : ''].filter(Boolean).join('  -  '); seg({ s: sub, g: 0.25 }, hx, y0 + 3.3, 8.5); hx += tw(clean(sub), 8.5) + 12;
      if ((a.detachments || []).length) seg({ s: 'Détachement : ' + a.detachments.join('  |  '), b: true }, hx, y0 + 3.3, 8); }
    y0 -= 4;
    const availH = y0 - (M + 12);
    let chosen = null, fallback = null;
    [0, 2, 3, 4].some((mode) => {
      let bestM = null;
      [1].forEach((cols) => { for (let sc = 1.6; sc >= 0.3; sc -= 0.02) { if (place(sc, cols, mode, availH).fit) { bestM = { sc, cols, mode }; break; } } });
      if (bestM && (!fallback || bestM.sc > fallback.sc)) fallback = bestM;
      if (bestM && bestM.sc >= 0.7) { chosen = bestM; return true; }
      return false;
    });
    chosen = chosen || fallback || { sc: 0.2, cols: 1, mode: 4 };
    const drawPl = (pl, top) => pl.colsC.forEach((col, i) => { let yy = top; const x = pl.colX[i]; col.forEach((c) => { c.draw(x, yy, pl.imgH); yy -= c.h + G; }); });
    if (chosen.sc >= 0.3 && (fallback || chosen.sc >= 0.7)) drawPl(place(chosen.sc, chosen.cols, chosen.mode, availH), y0);
    else {
      /* trop de fiches pour une page lisible : on répartit sur plusieurs pages (toujours deux colonnes A5) */
      const sc = 0.85, mode = 2, full = PH - 2 * M - 12, chunks = []; let curL = [];
      cards.forEach((r) => { const t = curL.concat([r]); if (place(sc, 1, mode, chunks.length ? full : availH, t).fit) curL = t; else { if (curL.length) chunks.push(curL); curL = [r]; } });
      if (curL.length) chunks.push(curL);
      chunks.forEach((ch, i) => { if (i) { newPage(); } drawPl(place(sc, 1, mode, i ? full : availH, ch), i ? PH - M : y0); });
    }

    /* ---------- page 2+ : règles, stratagèmes par phase, aptitudes ---------- */
    const plain = (t) => String(t || '').replace(/\s+/g, ' ').replace(/\[[^\]]*\]/g, (m) => m.replace(/\[|\]/g, '')).trim();
    const phLabel = (id) => (PHS.find((p) => p.id === id) || {}).label || id;
    const blocks = (cond) => {
      const B = []; const cl = (t) => (cond ? summarize(t) : fullTxt(t));
      const rl = (rules || []).filter((r) => r && r.name);
      if (rl.length) { B.push({ k: 'h1', t: "Règles d'armée et de détachement" }); rl.forEach((r) => B.push({ k: 'item', stack: true, head: [{ s: nice(r.name), b: true, c: NAVY }], body: [{ s: cond ? summarize(r.text) : SUM(r.text, r.name) }] })); }
      const all = (core || []).map((x) => Object.assign({}, x, { _core: true })).concat((strats || []).filter((x) => x && x.name));
      if (all.length) {
        B.push({ k: 'h1', t: 'Stratagèmes par phase' });
        const grp = {}; all.forEach((x) => { const ph = x.phases || []; const key = ph.length >= 4 || !ph.length ? '_all' : (PHS.find((p) => ph.includes(p.id)) || {}).id || '_all'; (grp[key] = grp[key] || []).push(x); });
        PHS.map((p) => p.id).concat(['_all']).forEach((key) => {
          const l = grp[key]; if (!l) return;
          B.push({ k: 'h2', t: key === '_all' ? 'Plusieurs phases' : phLabel(key) });
          l.forEach((x) => B.push({ k: 'item', head: [{ s: nice(x.name), b: true, c: NAVY, u: true }, { s: ' (' + (x.cp || 1) + ' PC' + (x._core ? ', de base' : x.detachment ? ', ' + x.detachment : '') + ')', g: 0.35 }], body: [{ s: ' ' }, { s: 'Quand : ', b: true }, { s: cl(x.when) + ' ' }].concat(x.target ? [{ s: 'Cible : ', b: true }, { s: cl(x.target) + ' ' }] : [], [{ s: 'Effet : ', b: true }, { s: cl(x.effect) }]) }));
        });
      }
      const ab = {}; units.forEach((u) => (u.abilities || []).forEach((x) => { if (!x || !x.name || (SKIP_AB.test(x.name) && !ENHAB.test(x.name)) || !x.text) return; const k = normN(baseName(x.name)); const e = ab[k] = ab[k] || { name: nice(baseName(x.name) || x.name), text: x.text, units: [] }; if (!e.units.includes(u.name)) e.units.push(u.name); }));
      const al = Object.keys(ab).map((k) => ab[k]).sort((p, q) => p.name.localeCompare(q.name));
      if (al.length) { B.push({ k: 'h1', t: 'Aptitudes des unités' }); al.forEach((e) => B.push({ k: 'item', stack: true, head: [{ s: e.name + '  ', b: true, c: NAVY }, { s: '(' + e.units.join(', ') + ')', g: 0.4 }], body: [{ s: SUM(e.text, e.name) }] })); }
      return B;
    };
    const flow = (B, fs, draw) => {
      const CW2 = WH, CX = (c) => (c ? XR : ML); let pg = 0, col = 0, yy = PH - M; let np = 1;
      const room = (need) => { if (yy - need >= M + 12) return; if (col === 0) { col = 1; yy = PH - M; } else { col = 0; yy = PH - M; pg++; np = Math.max(np, pg + 1); if (draw) newPage(); } };
      B.forEach((b) => {
        if (b.k === 'h1' || b.k === 'h2') {
          const sz = b.k === 'h1' ? fs + 2.2 : fs + 0.8; room(sz * 1.3 + 8 + fs * 1.2 * 3); yy -= (b.k === 'h1' ? 6 : 3);
          if (draw) { const x = CX(col); if (b.k === 'h1') { fillRR(x, yy, CW2, sz * 1.6, 5, '0.80 0.88 0.97'); seg({ s: b.t, b: true, c: NAVY }, x + 6, yy - sz * 1.6 + sz * 0.42, sz); } else { const tw2 = tw(clean(b.t), sz, true) + 12; fillRR(x, yy, tw2, sz * 1.45, sz * 0.72, '0.88 0.93 0.99'); seg({ s: b.t, b: true, c: NAVY }, x + 6, yy - sz * 1.45 + sz * 0.38, sz); } }
          yy -= sz * (b.k === 'h1' ? 1.6 : 1.45) + 2; return;
        }
        if (b.stack) {
          const hf = fs + 1.3, hl = wrapSegs(b.head, hf, CW2 - 10), ph = hf * 1.5; const lh0 = fs * 1.18;
          room(ph + 2 + lh0 * 2); yy -= 3;
          hl.forEach((l) => { room(ph); if (draw) { const x = CX(col); fillRR(x, yy, CW2, ph, 3.5, '0.88 0.93 0.99'); lineOut(l, x + 6, yy - ph + hf * 0.42, hf); } yy -= ph + 1; });
          const bl = (b.sub ? wrapSegs(b.sub, fs - 0.4, CW2 - 4).map((l) => ({ l, sz: fs - 0.4 })) : []).concat(wrapSegs(b.body, fs, CW2 - 4).map((l) => ({ l, sz: fs })));
          bl.forEach((o) => { const lh1 = o.sz * 1.18; room(lh1); yy -= lh1; if (draw) lineOut(o.l, CX(col) + 2, yy + lh1 * 0.26, o.sz); });
          yy -= 2; return;
        }
        const lines = wrapSegs(b.head.concat(b.body), fs, CW2 - 2); const lh = fs * 1.18;
        lines.forEach((l, i) => { room(lh + (i === 0 ? 2 : 0)); if (i === 0) yy -= 2; yy -= lh; if (draw) lineOut(l, CX(col) + 1, yy + lh * 0.26, fs); });
      });
      return np;
    };
    let plan = null;
    [0, 1].some((cn) => { const B = blocks(cn); for (let fs = 7.4; fs >= (cn ? 4.6 : 5.2); fs -= 0.1) { if (flow(B, fs, false) === 1) { plan = { B, fs }; return true; } } return false; });
    if (!plan) plan = { B: blocks(0), fs: 5.8 };
    if (plan.B.length) { newPage(); flow(plan.B, plan.fs, true); }

    /* ---------- assemblage du PDF ---------- */
    const n = pages.length; const objs = []; const add = (t) => { objs.push(t); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>'); add('PAGES');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const imIds = usedImgs.map((id) => { const im = imgs[id]; return add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bin.length} >>\nstream\n${im.bin}\nendstream`); });
    const xo = imIds.length ? ` /XObject << ${imIds.map((id, k) => `/Im${k} ${id} 0 R`).join(' ')} >>` : '';
    const pids = [];
    pages.forEach((p, i) => {
      const foot = `0.4 g BT /F1 6.5 Tf ${ML} 10 Td (NoobHammer40k  -  livret  -  page ${i + 1}/${n}  -  ${clean(a.name || '')}  -  plier au milieu) Tj ET 0 g 0.6 G 0.4 w ${HW} ${PH - 3} m ${HW} ${PH - 11} l S ${HW} 3 m ${HW} 11 l S 0 G`;
      const body = p.join('\n') + '\n' + foot; const cid = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
      pids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo} >> /Contents ${cid} 0 R >>`));
    });
    objs[1] = `<< /Type /Pages /Kids [${pids.map((x) => x + ' 0 R').join(' ')}] /Count ${n} >>`;
    let payload = ''; try { payload = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, army: a, rules: rules || [], strats: strats || [] })))); } catch (e) { payload = ''; }
    if (payload) { const dn = add(`<< /Length ${payload.length + 11} >>\nstream\nNH40KDATA:${payload}\nendstream`); objs[0] = `<< /Type /Catalog /Pages 2 0 R /NHData ${dn} 0 R >>`; }
    let out = '%PDF-1.4\n'; const off = [];
    objs.forEach((ob, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${ob}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((q) => String(q).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
    const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }
  window.ArmyPdf = { build, buildBooklet };
})();
