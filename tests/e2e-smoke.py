"""Smoke test navigateur (Playwright) :  python3 tests/e2e-smoke.py
Vérifie : aucun pageerror, onglets, Calculs multi-armes, Codex/Creator (PC), import → Creator."""
import os, sys
from playwright.sync_api import sync_playwright
URL = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'index.html'))
W = lambda n, e, r, A, sk, S, AP, D, ab='', t='': {'name': n, 'e': e, 'range': r, 'A': A, 'skill': sk, 'S': S, 'AP': AP, 'D': D, 'abilities': ab, 'type': t, 'b': True}
def unit(i, name, ws, **kw):
    u = {'id': i, 'name': name, 'models': '6', 'pts': 120, 'M': '6', 'T': '6', 'sv': '3+', 'inv': '', 'W': '3', 'Ld': '6+', 'OC': '1', 'fnp': '', 'weapons': ws, 'abilities': [], 'keywords': ['Infantry'], 'factionKw': ['Space Marines'], 'options': [], 'section': 'Infanterie'}
    u.update(kw); return u
ERAD = unit('u1', 'Éradicateurs', [W('Fusil à fusion', 'melta rifle', '18', '1', '3+', '9', '-4', 'D6', 'Fusion 2'), W('Multi-fuseur', 'multi-melta', '18', '2', '3+', '9', '-4', 'D6', 'Fusion 2'), W('Arme de corps à corps', 'close combat weapon', 'Mêlée', '3', '3+', '5', '-1', '1', '', 'melee')], wq=[{'k': 'melta rifle', 'q': 4}, {'k': 'multi-melta', 'q': 2}, {'k': 'close combat weapon', 'q': 6}])
OPT = unit('u2', 'Options texte', [W('Fusil à fusion', 'melta rifle', '18', '1', '3+', '9', '-4', 'D6', 'Fusion 2'), W('Multi-fuseur', 'multi-melta', '18', '2', '3+', '9', '-4', 'D6', 'Fusion 2')], options=['2 × Multi-fuseur (remplace Fusil à fusion)'])
ARMIES = [{'id': 'a1', 'name': 'Ma liste', 'faction': 'Space Marines', 'detachments': [], 'total': {'points': 240}, 'units': [ERAD, OPT]}, {'id': 'a2', 'name': 'Liste ennemie', 'faction': 'Space Marines', 'detachments': [], 'total': {'points': 120}, 'units': [unit('e1', 'Cibles', [W('Bolter', 'bolter', '24', '2', '3+', '4', '0', '1')])]}]
fails = []
def check(ok, msg):
    print(('OK   ' if ok else 'FAIL ') + msg)
    if not ok: fails.append(msg)
def tab(pg, t): pg.evaluate("t=>document.querySelector('#tabs button[data-val='+t+']').click()", t); pg.wait_for_timeout(400)
def click(pg, sel): pg.evaluate("s=>document.querySelector(s).click()", sel); pg.wait_for_timeout(400)
def fresh(b, w, state=None):
    c = b.new_context(viewport={'width': w, 'height': 900}, service_workers='block'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500)
    if state is not None:
        pg.evaluate("s=>{const k='noobammer.state.v1';const o=JSON.parse(localStorage.getItem(k)||'{}');Object.assign(o,s);localStorage.setItem(k,JSON.stringify(o));}", state); pg.reload(); pg.wait_for_timeout(700)
    return pg, errs
with sync_playwright() as p:
    b = p.chromium.launch()
    pg, errs = fresh(b, 390, {'armies': ARMIES})
    for t in ['home', 'army', 'game', 'rules', 'calc', 'info']: tab(pg, t); check(len(pg.evaluate("document.getElementById('app').innerHTML")) > 100, 'onglet ' + t)
    tab(pg, 'calc'); click(pg, '[data-act=calcSrc][data-val=manual]'); click(pg, '[data-act=calcMy][data-val=a1]'); click(pg, '[data-act=calcOp][data-val=a2]')
    pg.select_option('select[data-bind="play.unitId"]', 'u1'); pg.wait_for_timeout(300)
    check(pg.evaluate("[...document.querySelectorAll('.wqc b')].map(x=>x.textContent)") == ['4', '2'], 'calculs : quantités par défaut 4 + 2 (liste)')
    click(pg, '.strat[data-act=aim]'); check('Total de l\'unité' in pg.evaluate("document.body.innerText"), 'calculs : total multi-armes')
    pg.evaluate("document.querySelectorAll('[data-act=wq]')[3].click()"); pg.wait_for_timeout(300)
    check(pg.evaluate("[...document.querySelectorAll('.wqc b')].map(x=>x.textContent)") == ['4', '3'], 'calculs : bouton +')
    pg.select_option('select[data-bind="play.unitId"]', 'u2'); pg.wait_for_timeout(300)
    check(pg.evaluate("[...document.querySelectorAll('.wqc b')].map(x=>x.textContent)") == ['4', '2'], 'calculs : quantités déduites des options texte')
    check(not pg.evaluate("document.querySelector('.uimg') && getComputedStyle(document.querySelector('.uimg')).display !== 'none'"), 'mobile : pas d\'image')
    check(not errs, 'aucune erreur JS (mobile) ' + str(errs))
    pg2, errs2 = fresh(b, 1400)
    tab(pg2, 'rules'); click(pg2, '[data-act=tab][data-val=db]'); pg2.wait_for_timeout(600)
    pg2.fill('#dbq', 'intercessor'); pg2.wait_for_timeout(1200); click(pg2, '[data-act=dbOpen]'); pg2.wait_for_timeout(1200)
    check(pg2.evaluate("!!document.querySelector('.split .splitR .card')"), 'PC : codex, fiche à droite')
    check(not pg2.evaluate("document.body.innerText.includes('← Liste')"), 'PC : pas de bouton Liste')
    tab(pg2, 'army'); click(pg2, '[data-act=armyNew]'); pg2.select_option('select[data-bf=fac]', 'SM'); pg2.wait_for_timeout(1500)
    pg2.fill('#bq', 'eradicator'); pg2.wait_for_timeout(700); click(pg2, '#bres [data-act=bAdd]'); click(pg2, '[data-act=bFold]')
    check(pg2.evaluate("!!document.querySelector('.c3')") and pg2.evaluate("document.querySelectorAll('.c3 > div').length") == 3, 'PC : creator en 3 colonnes')
    check(not errs2, 'aucune erreur JS (PC) ' + str(errs2))
    ids = pg2.evaluate("(async()=>{await Wahap.ready();return Wahap.index().units.filter(x=>x.f==='SM'&&/Captain/i.test(x.e)).slice(0,2).map(x=>[x.id,x.n])})()")
    imp = {'id': 'imp1', 'name': 'Importée', 'faction': 'Space Marines', 'detachments': [], 'total': {'points': 200}, 'units': [{'id': 'iu%d' % i, 'name': n, 'models': '3', 'pts': 100, 'wahapId': w, 'weapons': [], 'abilities': [], 'keywords': [], 'factionKw': [], 'options': [], 'section': ''} for i, (w, n) in enumerate(ids)]}
    pg3, errs3 = fresh(b, 1400, {'armies': [imp]}); pg3.wait_for_timeout(1500)
    tab(pg3, 'army'); click(pg3, '[data-act=armyEdit]'); pg3.wait_for_timeout(2500)
    check(pg3.evaluate("document.querySelectorAll('[data-uk]').length") == 2, 'import : liste ouverte dans le Creator (2 unités)')
    check(not errs3, 'aucune erreur JS (import) ' + str(errs3))
    b.close()
print('\n%d échec(s)' % len(fails)); sys.exit(1 if fails else 0)
