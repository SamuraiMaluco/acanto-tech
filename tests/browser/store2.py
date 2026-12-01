# Verificação no navegador (Playwright + Chrome) contra o servidor de simulação:
#   MOCK_ADMIN=true MOCK_PRICES=true PORT=4310 node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
#   BASE=http://localhost:4310 python3 tests/browser/store2.py
import time, json
from playwright.sync_api import sync_playwright
import os
B=os.environ.get('BASE','http://localhost:4310'); os.makedirs('/tmp/acanto-qa', exist_ok=True); R={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    c=b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True); c.add_init_script("localStorage.setItem('acanto:abertura:v1','vista')")
    pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(B+'/index.html'); time.sleep(1.8); pg.screenshot(path='/tmp/acanto-qa/m-home.png')
    v=pg.locator('.card .fav:visible'); v.nth(0).tap(); time.sleep(.3); v.nth(1).tap(); time.sleep(.3)
    R['contador favoritos']=pg.locator('#fav-link .count').inner_text()
    pg.goto(B+'/index.html#favoritos'); time.sleep(.6); R['página favoritos']=pg.locator('.ex-grid .card').count()
    pg.goto(B+'/index.html#explorar?q=seminovo'); time.sleep(.6); R['busca seminovo']=pg.locator('.ex-count').inner_text()
    pg.goto(B+'/index.html#explorar?oferta=1'); time.sleep(.6); R['ofertas']=pg.locator('.ex-count').inner_text()
    pg.screenshot(path='/tmp/acanto-qa/m-explore.png')
    pg.goto(B+'/index.html#p-macbook-neo-13'); time.sleep(.8)
    pg.goto(B+'/index.html#inicio'); time.sleep(.5)
    R['vistos guardados']=pg.evaluate("localStorage.getItem('acanto:vistos')")
    R['erros']=errs
    b.close()
print(json.dumps(R, ensure_ascii=False, indent=1))
