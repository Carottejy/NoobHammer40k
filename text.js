/* Normalisation de texte — UNE seule implémentation partagée par tous les modules (global `Txt`, et module Node pour les tests).
   fold : minuscules, sans accents, apostrophes unifiées, espaces simples.
   slug : fold limité à [a-z0-9'] (clés de comparaison de noms).
   wbn  : nom de base d'une arme (« Plasma Pistol – Supercharge » → « plasma pistol »).
   plain: comme fold mais SANS toucher aux espaces (positions conservées : surlignage de recherche). */
(function (root) {
  'use strict';
  const fold = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  const slug = (s) => fold(s).replace(/[^a-z0-9']+/g, ' ').trim();
  const wbn = (x) => fold(String(x || '').split(/\s+[–-]\s+/)[0]);
  const plain = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘`]/g, "'");
  const api = { fold, slug, wbn, plain };
  root.Txt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
