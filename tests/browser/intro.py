# Verificação no navegador (Playwright + Chrome) contra o servidor de simulação:
#   MOCK_ADMIN=true MOCK_PRICES=true PORT=4310 node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
#   BASE=http://localhost:4310 python3 tests/browser/intro.py
import time, json
from playwright.sync_api import sync_playwright
import os
B=os.environ.get('BASE','http://localhost:4310'); os.makedirs('/tmp/acanto-qa', exist_ok=True)
R={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(B+'/index.html'); time.sleep(.6)
    R['primeiro acesso: abertura na tela']=pg.locator('#intro').count()==1
    pg.screenshot(path='/tmp/acanto-qa/intro-mid.png')
    time.sleep(2.4)
    R['some sozinha em ~2s']=pg.locator('#intro').count()==0 and not pg.evaluate("document.documentElement.classList.contains('intro-on')")
    R['registrada no localStorage']=bool(pg.evaluate("localStorage.getItem('acanto:abertura:v1')"))
    pg.reload(); time.sleep(.8); R['não volta ao atualizar']=pg.locator('#intro').count()==0
    R['recursos da abertura não carregam de novo']=pg.evaluate("![...document.querySelectorAll('script,link')].some(e=>/intro\\.(js|css)/.test(e.src||e.href||''))")
    pg.goto(B+'/index.html#explorar'); time.sleep(.5); pg.goto(B+'/index.html#inicio'); time.sleep(.5); R['não volta em navegação interna']=pg.locator('#intro').count()==0
    # nova sessão (fechar e reabrir navegador com o mesmo armazenamento)
    state=ctx.storage_state(); ctx.close()
    ctx2=b.new_context(viewport={'width':1440,'height':900}, storage_state=state); p2=ctx2.new_page(); p2.goto(B+'/index.html'); time.sleep(.8)
    R['não volta ao reabrir o navegador']=p2.locator('#intro').count()==0; ctx2.close()
    # pular
    c3=b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True); p3=c3.new_page(); p3.goto(B+'/index.html'); time.sleep(.4)
    bb=p3.locator('.intro-skip').bounding_box(); p3.mouse.click(bb['x']+bb['width']/2, bb['y']+bb['height']/2); time.sleep(.35); R['toque de pular não abre outra coisa']=p3.locator('dialog[open]').count()==0
    R['pular encerra na hora']=p3.locator('#intro').count()==0
    R['pulo registrado']=(p3.evaluate("localStorage.getItem('acanto:abertura:v1')") or '').startswith('pulada')
    c3.close()
    # movimento reduzido
    c4=b.new_context(viewport={'width':1440,'height':900}, reduced_motion='reduce'); p4=c4.new_page(); p4.goto(B+'/index.html'); time.sleep(.6)
    R['movimento reduzido: sem abertura']=p4.locator('#intro').count()==0; c4.close()
    # sem localStorage
    c5=b.new_context(viewport={'width':1440,'height':900}); c5.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('bloqueado')}})")
    p5=c5.new_page(); e5=[]; p5.on('pageerror',lambda e: e5.append(str(e))); p5.goto(B+'/index.html'); time.sleep(1.5)
    R['sem localStorage: sem abertura e loja funciona']=p5.locator('#intro').count()==0 and p5.locator('#catalog-rows .card').count()>0 and not e5
    c5.close()
    # link direto para produto
    c6=b.new_context(); p6=c6.new_page(); p6.goto(B+'/index.html#p-iphone-18-pro'); time.sleep(.6); R['link direto para produto pula a abertura']=p6.locator('#intro').count()==0; c6.close()
    # rolagem: nativa, sem trava, rápida e invertida
    c7=b.new_context(viewport={'width':1440,'height':900}); c7.add_init_script("localStorage.setItem('acanto:abertura:v1','vista')"); p7=c7.new_page(); p7.goto(B+'/index.html'); time.sleep(1.5)
    H=p7.evaluate('document.documentElement.scrollHeight')
    p7.mouse.wheel(0,4000); time.sleep(.15); y1=p7.evaluate('scrollY'); p7.mouse.wheel(0,-2500); time.sleep(.15); y2=p7.evaluate('scrollY')
    R['rolagem rápida responde na hora (sem sequestro)']=y1>=3000 and y2<y1
    R['altura da página (antes ~340vh só da animação)']=H
    p7.evaluate('window.scrollTo(0, document.body.scrollHeight)'); time.sleep(.3); R['chega ao rodapé direto']=p7.evaluate('scrollY + innerHeight >= document.documentElement.scrollHeight - 2')
    # FPS aproximado durante rolagem contínua
    fps=p7.evaluate("""new Promise(r=>{let f=0,t0=performance.now();window.scrollTo(0,0);function step(){f++;window.scrollBy(0,40);if(performance.now()-t0<2000)requestAnimationFrame(step);else r(Math.round(f/((performance.now()-t0)/1000)))}requestAnimationFrame(step)})""")
    R['quadros por segundo rolando (Chrome headless, esta máquina)']=fps
    c7.close()
    b.close()
print(json.dumps(R, ensure_ascii=False, indent=1)); print('erros', errs)
