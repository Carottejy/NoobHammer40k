/* Équipement d'une unité — logique PURE (sans DOM ni état de l'appli), partagée par le Creator, les listes et les Calculs.
   Loadout.choices(rules, sel)      : options choisies -> { repl:{arme:nb remplacées}, add:{arme:nb ajoutées}, picks:[…] }
   Loadout.baseQty(inp)             : quantités des armes d'une fiche, d'après « Équipement » + options choisies
   Loadout.defaultQty(ws, groups)   : quantités par défaut d'une unité de liste (équipement mémorisé, sinon lecture des options) */
(function (root) {
  'use strict';
  const W = (x) => Txt.wbn(x);
  const baseName = (s) => String(s).split(/\s+[–-]\s+/)[0];

  function choices(rules, sel) {
    const repl = {}, add = {}, picks = [];
    (rules || []).forEach((r, ri) => {
      if (r.k === 't') return;
      (sel(ri) || []).forEach((c, ai) => {
        c = +c || 0; if (c <= 0) return;
        const alt = (r.alts && r.alts[ai]) || [];
        if (r.k === 'r') (r.src || []).forEach((sv) => { repl[sv] = (repl[sv] || 0) + c; });
        alt.forEach((it) => { if (it.w) add[it.w] = (add[it.w] || 0) + (it.q || 1) * c; });
        picks.push({ r, ri, ai, c, alt });
      });
    });
    return { repl, add, picks };
  }

  /* inp : { n (effectif), loadout (texte), base [armes de base], all [toutes les armes], rules, sel(ri), T (traduction) } */
  function baseQty(inp) {
    const { n, base, all, T } = inp;
    const stem = (t) => W(t).split(/[\s'-]+/).filter(Boolean).map((x) => x.replace(/(s|x)$/, ''));
    const sents = String(inp.loadout || '').split(/\.\s*/).map((x) => x.trim()).filter(Boolean).map((x) => {
      const per = /^(chaque|each)/i.test(x);
      const list = (x.split(/:\s*/)[1] || '').split(/\s*;\s*/).filter(Boolean).map((it) => { const m = it.match(/^(\d+)\s+(.*)$/); return { q: m ? +m[1] : 1, st: stem(m ? m[2] : it) }; });
      return { per, list };
    });
    const singles = sents.filter((x) => !x.per).length, hasPer = sents.some((x) => x.per);
    const items = []; sents.forEach((x) => x.list.forEach((it) => items.push({ st: it.st, q: x.per ? it.q * Math.max(1, n - (singles && hasPer ? singles : 0)) : it.q })));
    const sim = (a2, b2) => { const A = new Set(a2), B2 = new Set(b2); let c = 0; A.forEach((t) => { if (B2.has(t)) c++; }); return c / Math.max(1, Math.min(A.size, B2.size)); };
    const out = new Map(), key = (w) => W(w.e || w.name);
    base.forEach((w) => {
      const k = key(w); if (out.has(k)) return;
      const nm = baseName(T(w.name));
      let best = null, bs = 0; items.forEach((it) => { const v = sim(stem(baseName(w.name)), it.st); if (v > bs) { bs = v; best = it; } });
      out.set(k, { key: k, name: nm, q: best && bs >= 0.6 ? best.q : (hasPer ? n : 1) });
    });
    const ch = choices(inp.rules, inp.sel);
    Object.keys(ch.repl).forEach((k) => { if (out.has(k)) out.get(k).q = Math.max(0, out.get(k).q - ch.repl[k]); });
    Object.keys(ch.add).forEach((k) => { if (out.has(k)) out.get(k).q += ch.add[k]; else { const w = all.find((x) => key(x) === k); if (w) out.set(k, { key: k, name: baseName(T(w.name)), q: ch.add[k] }); } });
    return [...out.values()].filter((x) => x.q > 0);
  }

  /* ws : armes de l'unité ; groups : [{ src (unité ou meneur), from (id du meneur ou null), n (effectif) }] -> { indexArme: quantité } */
  function defaultQty(ws, groups) {
    const q = {}, isPist = (w) => /combat rapproch|pistol/i.test(w.abilities || '');
    groups.forEach(({ src, from, n }) => {
      const idx = ws.map((w, i) => i).filter((i) => (from ? ws[i].fromId === from : !ws[i].fromId));
      const fam = new Map();
      idx.forEach((i) => { const k = W(ws[i].e || ws[i].name); if (!fam.has(k)) fam.set(k, { k, i, n: 0, mel: ws[i].type === 'melee', pist: isPist(ws[i]), name: W(ws[i].name) }); });
      if (Array.isArray(src.wq) && src.wq.length) {
        fam.forEach((f) => { const x = src.wq.find((y) => y.k === f.k); f.n = x ? Math.min(x.q, Math.max(n, x.q)) : 0; });
      } else {
        [false, true].forEach((mel) => { const f = [...fam.values()].filter((x) => x.mel === mel).sort((a, b) => (a.pist ? 1 : 0) - (b.pist ? 1 : 0))[0]; if (f) f.n = n; });
        const same = (a, b) => a === b || a.startsWith(b) || b.startsWith(a) || a.replace(/(s|x)\b/g, '') === b.replace(/(s|x)\b/g, '');
        const find = (nm) => { const t = W(nm); return [...fam.values()].find((f) => same(f.name, t)); };
        (src.options || []).forEach((o) => {
          const m = String(o).match(/^(?:(\d+)\s*[×x]\s*)?(.+?)(?:\s*\((?:remplace|replaces)\s+(.+?)\))?\s*(?:\(\+\d+\s*pts\))?$/i); if (!m) return;
          const c = +m[1] || 1;
          (m[3] ? m[3].split(/\s+\+\s+/) : []).forEach((r) => { const f = find(r.replace(/^\d+\s*[×x]\s*/, '')); if (f) f.n = Math.max(0, f.n - c); });
          m[2].split(/\s+\+\s+/).forEach((a) => { const mm = a.match(/^(?:(\d+)\s*[×x]\s*)?(.+)$/); const f = find(mm[2]); if (f) f.n += c * (+mm[1] || 1); });
        });
      }
      fam.forEach((f) => { q[f.i] = f.n; });
    });
    return q;
  }

  const api = { choices, baseQty, defaultQty };
  root.Loadout = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
