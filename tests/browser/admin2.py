# Verificação no navegador (Playwright + Chrome) contra o servidor de simulação:
#   MOCK_ADMIN=true MOCK_PRICES=true PORT=4310 node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
#   BASE=http://localhost:4310 python3 tests/browser/admin2.py
import time, json
from playwright.sync_api import sync_playwright
import os
B=os.environ.get('BASE','http://localhost:4310'); os.makedirs('/tmp/acanto-qa', exist_ok=True)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.set_default_timeout(7000)
    pg.on('pageerror',lambda e: errs.append('PAGE '+str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.on('dialog', lambda d: d.accept())
    pg.goto(B+'/admin.html#/site'); pg.wait_for_selector('.ve-left'); time.sleep(2.5); pg.screenshot(path='/tmp/acanto-qa/ed-1.png')
    fr=pg.frame_locator('iframe.pv-frame')
    fr.locator('#inicio h1').dispatch_event('click'); time.sleep(.6)
    pg.fill('.ve-panel input[placeholder^="Seu próximo"]','Tecnologia de verdade, de várias marcas.'); time.sleep(1.5)
    pg.screenshot(path='/tmp/acanto-qa/ed-hero.png')
    print('hero in preview:', fr.locator('#hero-title').inner_text())
    pg.click('.ve-left .ve-add >> nth=0'); time.sleep(.4)
    pg.click('.lib-card:has(b:text-is("Ofertas da semana"))'); time.sleep(1)
    # abrir item prateleira
    if not pg.locator('.comp.open').count(): pg.click('.comp-head >> nth=0')
    time.sleep(.3)
    pg.click('summary:has-text("Desconto na prateleira")'); time.sleep(.2)
    pg.click('label.switch:has-text("Aplicar desconto na prateleira")'); time.sleep(.3)
    sel=pg.locator('.ve-panel select[aria-label="Condição"]'); sel.select_option('pix'); time.sleep(1.5)
    pg.screenshot(path='/tmp/acanto-qa/ed-shelf.png', full_page=False)
    print('table rows:', pg.locator('.disc-table .dt-row').count())
    # clicar num produto da prateleira na prévia
    fr.locator('section[data-section] .card .card-img >> nth=0').dispatch_event('click'); time.sleep(.8)
    pg.screenshot(path='/tmp/acanto-qa/ed-prod.png')
    print('panel title:', pg.locator('.ve-panel .ve-head h2').inner_text() if pg.locator('.ve-panel .ve-head h2').count() else '?')
    pg.click('.ve-right .btn:not(.ghost)'); time.sleep(2)
    c=json.loads(pg.evaluate("fetch('/api/catalog').then(r=>r.text())"))
    print('headline:', c['settings']['headline'], '| shelf offers:', [ (o['id'], o['conditionLabel'], len(o['items'])) for o in c['offers'] if o['kind']=='shelf'])
    m=b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    m.goto(B+'/index.html#s-catalogo'); time.sleep(2); m.evaluate("window.scrollTo(0,0)"); time.sleep(.5)
    m.screenshot(path='/tmp/acanto-qa/home-mob-after.png', full_page=True)
    pg.goto(B+'/admin.html?r=2#/produtos'); pg.wait_for_selector('.row-pick'); 
    pg.locator('.row-pick').nth(0).check(); pg.locator('.row-pick').nth(1).check(); time.sleep(.2)
    pg.click('.bulk-actions .btn:has-text("Aplicar desconto")'); time.sleep(1.2); pg.screenshot(path='/tmp/acanto-qa/bulk.png')
    print('bulk rows:', pg.locator('dialog .dt-row').count(), pg.locator('dialog .btn:not(.ghost)').inner_text())
    b.close()
print('ERR', errs[:8])
