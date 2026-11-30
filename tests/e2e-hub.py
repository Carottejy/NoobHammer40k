"""Hub des batailles : 3 boutons, titres/date/score, Calculs sur la dernière bataille.  python3 tests/e2e-hub.py"""
import json, os
from playwright.sync_api import sync_playwright
import importlib.util, sys
HERE=os.path.dirname(os.path.abspath(__file__)); src=open(os.path.join(HERE,'e2e-smoke.py')).read().split('fails = []')[0]
ns={'__file__':os.path.join(HERE,'e2e-smoke.py')}; exec(src.replace("from playwright.sync_api import sync_playwright",""),ns)
ARM=ns['ARMIES']
def gm(): return {'first':'me','step':'play','tk':'','cpOpp':0,'hand':{'me':[],'op':[]},'gone':{'me':[],'op':[]},'newIds':[],'allow':2,'rd':{'me':False,'op':False},'vp':{'me':{'p':[10,10,0,0,0],'s':[5,0,0,0,0]},'op':{'p':[5,0,0,0,0],'s':[0,0,0,0,0]}},'end':{'p':{'me':0,'op':0},'br':{'me':False,'op':False}}}
st={'armies':[dict(ARM[0],id='g1',gameOf='G1',fromId='a1')],'armyId':'g1','enemy':dict(ARM[1],id='e1'),'armyRules':{},'customStrats':[],'round':2,'cp':3,'playerName':'Alice','gm':gm()}
st['enemy']['live']=True; st['enemy']['nick']='Bob'
G=[{'id':'G1','name':'vieux','at':1000,'created':1700000000000,'state':st},{'id':'G2','name':'x','at':2000,'created':1700100000000,'state':dict(st,playerName='',enemy=dict(ARM[1],id='e2'),gm=None)}]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_context(viewport={'width':390,'height':900},service_workers='block').new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(ns['URL']); pg.wait_for_timeout(500)
    pg.evaluate("g=>{localStorage.setItem('noobammer.games.v1',JSON.stringify(g));const k='noobammer.state.v1';const o=JSON.parse(localStorage.getItem(k)||'{}');o.armies=%s;localStorage.setItem(k,JSON.stringify(o));}"%json.dumps(ARM), G); pg.reload(); pg.wait_for_timeout(800)
    pg.evaluate("document.querySelector('#tabs button[data-val=game]').click()"); pg.wait_for_timeout(500)
    t=pg.evaluate("document.getElementById('app').innerText")
    ok=lambda c,m:(print(('OK   ' if c else 'FAIL ')+m), None if c else sys.exit(1))
    ok('Créer une partie locale' in t and 'Créer une partie en ligne' in t and 'Rejoindre une partie en ligne' in t,'hub : 3 boutons')
    ok('Importer' not in t,'hub : plus d\'import de fichier')
    ok('Alice vs Bob' in t and 'score 14 – 6 /20' in t,'batailles : joueurs + score')
    ok('Ma liste vs Liste ennemie' in t,'batailles : listes à défaut')
    pg.evaluate("document.querySelector('#tabs button[data-val=calc]').click()"); pg.wait_for_timeout(600)
    ok(pg.evaluate("document.getElementById('app').innerText").find('Ma liste contre Liste ennemie')>=0,'calculs : dernière bataille par défaut')
    pg.evaluate("document.querySelector('#tabs button[data-val=game]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('[data-act=bwNew][data-val=online]').click()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("!!document.querySelector('[data-act=ngMode][data-val=online].on')"),'assistant : mode en ligne présélectionné')
    ok(not errs,'aucune erreur JS '+str(errs)); b.close()
