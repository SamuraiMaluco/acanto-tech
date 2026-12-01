# Verificação no navegador (Playwright + Chrome) contra o servidor de simulação:
#   MOCK_ADMIN=true MOCK_PRICES=true PORT=4310 node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
#   BASE=http://localhost:4310 python3 tests/browser/admin1.py
import time, json
from playwright.sync_api import sync_playwright
import os
B=os.environ.get('BASE','http://localhost:4310'); os.makedirs('/tmp/acanto-qa', exist_ok=True)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.set_default_timeout(6000)
    pg.on('pageerror',lambda e: errs.append('PAGE '+str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.on('dialog', lambda d: d.accept())
    pg.goto(B+'/admin.html#/painel'); pg.wait_for_selector('.tasks'); pg.screenshot(path='/tmp/acanto-qa/ad-dash.png')
    # cadastro de console
    pg.goto(B+'/admin.html?r=1#/produtos/novo'); pg.wait_for_selector('.stepper')
    pg.fill('.wiz-body .big-input','PlayStation 5 Slim'); pg.fill('input[list=brand-list]','Sony')
    pg.click('.chip-a.add:has-text("Nova categoria")'); pg.fill('.inline-new input','Consoles'); pg.select_option('.inline-new select','console'); pg.click('.inline-new .btn'); time.sleep(.8)
    pg.fill('input[placeholder^="Ex.: Lacrado"]','Lacrado')
    pg.screenshot(path='/tmp/acanto-qa/ad-p1.png')
    pg.click('.wiz-bar .btn:has-text("Continuar")'); time.sleep(.3)
    pg.click('.wiz-bar .btn:has-text("Continuar")'); time.sleep(.3)
    pg.click('.chip-a.add:has-text("+ Edição")'); time.sleep(.2); pg.click('.opt-group .chip-a:has-text("Standard")'); pg.click('.opt-group .chip-a:has-text("Digital")')
    pg.screenshot(path='/tmp/acanto-qa/ad-p3.png', full_page=True)
    pg.click('.wiz-bar .btn:has-text("Continuar")'); time.sleep(.3)
    pg.fill('.wiz-body .big-input','3.999,00')
    pg.click('label.switch:has-text("Aplicar desconto neste produto")') ; time.sleep(.3)
    pg.screenshot(path='/tmp/acanto-qa/ad-p4.png', full_page=True)
    print('terms checked:', pg.locator('.terms-box input:checked').count(), '| preview:', pg.locator('.disc-preview').inner_text())
    pg.click('.wiz-bar .btn:has-text("Continuar")'); time.sleep(2.5)
    pg.screenshot(path='/tmp/acanto-qa/ad-p5.png', full_page=True)
    pg.click('.wiz-bar .btn:has-text("Publicar")'); time.sleep(1.5)
    print('hash after save:', pg.evaluate('location.hash'))
    c=json.loads(pg.evaluate("fetch('/api/catalog').then(r=>r.text())"))
    ps=[x for x in c['products'] if x['name']=='PlayStation 5 Slim']
    print('public:', ps and {k:ps[0][k] for k in ['brand','cond','price','options','terms']}, [o['id'] for o in c['offers'] if 'playstation' in o['id']])
    b.close()
print('ERR', errs[:8])
