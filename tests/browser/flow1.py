# Verificação no navegador (Playwright + Chrome) contra o servidor de simulação:
#   MOCK_ADMIN=true MOCK_PRICES=true PORT=4310 node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
#   BASE=http://localhost:4310 python3 tests/browser/flow1.py
import time
from playwright.sync_api import sync_playwright
import os
B=os.environ.get('BASE','http://localhost:4310'); os.makedirs('/tmp/acanto-qa', exist_ok=True)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(B+'/index.html#explorar?q=iphone%20256gb%20ate%208000'); time.sleep(2); pg.screenshot(path='/tmp/acanto-qa/ex1.png')
    print('count:', pg.locator('.ex-count').inner_text())
    pg.goto(B+'/index.html#p-iphone-18-pro'); time.sleep(1.5); pg.screenshot(path='/tmp/acanto-qa/pdp.png', full_page=True)
    pg.click('[data-pay="pix"]'); time.sleep(.4); print('big:', pg.locator('.buy .big').inner_text())
    pg.click('.buy [data-purchase]'); time.sleep(1.2); pg.screenshot(path='/tmp/acanto-qa/review.png')
    print('msg:', pg.locator('.rv-msg').inner_text()[:600] if pg.locator('.rv-msg').count() else 'none')
    m=b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True); m.on('pageerror',lambda e: errs.append(str(e)))
    m.goto(B+'/index.html#p-iphone-18-pro'); time.sleep(1.5); m.screenshot(path='/tmp/acanto-qa/pdp-mob.png')
    b.close()
print(errs)
