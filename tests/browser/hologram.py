"""Holograma 3D no navegador: carregamento sob demanda, desenho, pausa, movimento reduzido, sem WebGL, liberação de
recursos, laço único, densidade de pixels, rolagem e botões livres, larguras, prévia × loja, painel (criar, editar,
duplicar, remover, publicar, recarregar) e herança das cores da identidade.

Servidor de simulação com o cenário mobile (hologramas holo1 sozinho, holo2 com texto, holo3 ao lado de prateleira):
  MOCK_ADMIN=true MOCK_PRICES=true MOCK_MEDIA_QA=true MOCK_MOBILE_QA=true PORT=4310 \
    node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
Uso: python3 tests/browser/hologram.py [pasta-das-capturas]
Roda no Chrome deste ambiente (WebGL por software); não é um teste em aparelho real.
"""
import json, os, sys, urllib.request
from playwright.sync_api import sync_playwright

B = 'http://localhost:4310'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-holo'; os.makedirs(OUT, exist_ok=True)
ok_n = fail_n = 0
def ok(cond, msg, extra=''):
    global ok_n, fail_n
    if cond: ok_n += 1; print('  ok   ', msg)
    else: fail_n += 1; print('  FALHA ', msg, extra)
def ctx(br, w=1440, h=900, **kw):
    m = w < 768
    c = br.new_context(viewport={'width': w, 'height': h}, is_mobile=m, has_touch=m, **kw)
    c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}"); return c
H = lambda cid: f"document.querySelector('[data-component=\"{cid}\"]')"
def to(pg, cid, block='center'): pg.evaluate(f"{H(cid)}.scrollIntoView({{block:'{block}'}})"); pg.wait_for_timeout(1400)
def frames(pg, cid): return pg.evaluate(f"(()=>{{const s={H(cid)}.querySelector('.holo-stage');return s.__holo?s.__holo.frames:-1}})()")

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome')

    print('== carregamento sob demanda e desenho ==')
    c = ctx(br); pg = c.new_page(); reqs = []; errs = []
    pg.on('request', lambda r: reqs.append(r.url)); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/'); pg.wait_for_timeout(1500)
    ok(not any('/js/holo' in u for u in reqs), 'motor 3D não é baixado no topo da página (fora da primeira tela)')
    ok(pg.evaluate(f"{H('holo1')}.querySelector('.holo-fallback').complete"), 'imagem estática de reserva já presente no palco')
    h0 = pg.evaluate(f"{H('holo1')}.querySelector('.holo-stage').getBoundingClientRect().height")
    to(pg, 'holo1')
    ok(any(u.endswith('/js/holo.js') for u in reqs) and any(u.endswith('/js/holo-emblem.js') for u in reqs), 'motor e geometria baixados ao chegar perto da tela')
    ok(pg.evaluate(f"{H('holo1')}.querySelector('.holo').classList.contains('holo-on')") and pg.evaluate(f"!!{H('holo1')}.querySelector('canvas')"), 'holograma desenhado em WebGL')
    ok(pg.evaluate(f"{H('holo1')}.querySelector('.holo-stage').getBoundingClientRect().height") == h0 == 460, 'altura do palco igual antes e depois do 3D (sem deslocar o layout)', h0)
    f1 = frames(pg, 'holo1'); pg.wait_for_timeout(800); f2 = frames(pg, 'holo1')
    ok(f2 > f1 + 10, 'animação rodando na tela', (f1, f2))
    # Sem deslocamento de layout acumulado durante o carregamento do 3D
    cls = pg.evaluate("new Promise(r=>{let s=0;new PerformanceObserver(l=>{for(const e of l.getEntries()) if(!e.hadRecentInput) s+=e.value}).observe({type:'layout-shift',buffered:true});setTimeout(()=>r(s),300)})")
    ok(cls < 0.1, f'deslocamento de layout acumulado baixo (CLS {cls:.3f})')

    print('== economia: fora da tela, aba oculta, laço único ==')
    pg.evaluate("scrollTo(0,0)"); pg.wait_for_timeout(600)
    a = frames(pg, 'holo1'); pg.wait_for_timeout(800); b = frames(pg, 'holo1')
    ok(a == b, 'fora da tela não desenha', (a, b))
    to(pg, 'holo1')
    pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(300)
    a = frames(pg, 'holo1'); pg.wait_for_timeout(800); b = frames(pg, 'holo1')
    ok(a == b, 'aba em segundo plano não desenha', (a, b))
    pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(600)
    ok(frames(pg, 'holo1') > b, 'volta a desenhar ao reabrir a aba')
    # dois hologramas na tela ao mesmo tempo: um único requestAnimationFrame por quadro
    # rola até a fronteira entre "Holograma com texto" e "Holograma e prateleira": os dois palcos ficam na tela
    pg.evaluate(f"(()=>{{const a={H('holo2')}.querySelector('.holo-stage').getBoundingClientRect(),b={H('holo3')}.querySelector('.holo-stage').getBoundingClientRect();scrollBy(0,(a.top+b.bottom)/2-innerHeight/2)}})()"); pg.wait_for_timeout(1500)
    n = pg.evaluate("new Promise(r=>{const o=requestAnimationFrame;let n=0;window.requestAnimationFrame=function(f){n++;return o.call(window,f)};setTimeout(()=>{window.requestAnimationFrame=o;r(n)},1000)})")
    vis = pg.evaluate("[...document.querySelectorAll('.holo-stage')].filter(s=>{const r=s.getBoundingClientRect();return s.__holo&&r.bottom>0&&r.top<innerHeight}).length")
    ok(vis >= 2 and n <= 75, f'laço único de desenho ({n} pedidos de quadro em 1 s com {vis} holograma(s) visível(is))', (n, vis))

    print('== pausa acessível ==')
    to(pg, 'holo1'); t = pg.locator('[data-component="holo1"] .holo-toggle')
    ok(t.get_attribute('aria-label') == 'Pausar animação do holograma' and t.is_visible(), 'botão de pausa visível com rótulo')
    sz = t.bounding_box(); ok(sz['width'] >= 44 and sz['height'] >= 44, 'botão com 44 × 44 px')
    t.click(); pg.wait_for_timeout(300); a = frames(pg, 'holo1'); pg.wait_for_timeout(700); b = frames(pg, 'holo1')
    ok(a == b and t.get_attribute('aria-label') == 'Reproduzir animação do holograma' and t.get_attribute('aria-pressed') == 'true', 'pausar para a animação e troca o rótulo', (a, b))
    t.click(); pg.wait_for_timeout(700); ok(frames(pg, 'holo1') > b, 'reproduzir retoma')

    print('== rolagem e botões livres ==')
    ok(pg.evaluate(f"getComputedStyle({H('holo1')}.querySelector('.holo-stage')).touchAction") == 'pan-y', 'canvas deixa a rolagem vertical passar (touch-action: pan-y)')
    y0 = pg.evaluate('scrollY'); box = pg.locator('[data-component="holo1"] canvas').bounding_box()
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.mouse.wheel(0, 400); pg.wait_for_timeout(500)
    ok(pg.evaluate('scrollY') > y0 + 200, 'roda do mouse sobre o holograma rola a página')
    to(pg, 'holo2')
    top = pg.evaluate(f"(()=>{{const b={H('holo2')}.querySelector('.cta a, .cta button');const r=b.getBoundingClientRect();const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return b.contains(e)}})()")
    ok(top, 'botões do texto ficam clicáveis (nada do 3D por cima)')
    ok(not errs, 'sem erros de JavaScript', errs[:2])
    c.close()

    print('== movimento reduzido ==')
    c = ctx(br, reduced_motion='reduce'); pg = c.new_page(); pg.goto(B + '/'); to(pg, 'holo1')
    t = pg.locator('[data-component="holo1"] .holo-toggle')
    a = frames(pg, 'holo1'); pg.wait_for_timeout(800); b = frames(pg, 'holo1')
    ok(a == b and a >= 1 and t.get_attribute('aria-label') == 'Reproduzir animação do holograma', 'começa parado numa pose estática, com botão para reproduzir', (a, b))
    t.click(); pg.wait_for_timeout(700); ok(frames(pg, 'holo1') > b, 'visitante pode reproduzir se quiser')
    c.close()

    print('== sem WebGL ==')
    br2 = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-webgl', '--disable-3d-apis'])
    c = br2.new_context(viewport={'width': 1440, 'height': 900}); c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(B + '/'); to(pg, 'holo1')
    st = pg.evaluate(f"(()=>{{const r={H('holo1')}.querySelector('.holo'),f=r.querySelector('.holo-fallback');return {{st:r.classList.contains('holo-static'),cv:!!r.querySelector('canvas'),op:getComputedStyle(f).opacity,w:f.getBoundingClientRect().width,tog:r.querySelector('.holo-toggle').hidden}}}})()")
    ok(st['st'] and not st['cv'] and st['op'] == '1' and st['w'] > 100 and st['tog'], 'sem WebGL: imagem estática nítida do emblema, sem botão de pausa', st)
    ok(not errs, 'sem WebGL: nenhum erro de JavaScript', errs[:2])
    pg.screenshot(path=f'{OUT}/sem-webgl.png'); c.close(); br2.close()

    print('== celular: densidade, larguras, ordem ==')
    for w in (320, 360, 375, 390, 412, 768, 1024, 1440):
        c = ctx(br, w, 800 if w < 768 else 900, device_scale_factor=3 if w < 768 else 1); pg = c.new_page(); pg.goto(B + '/')
        for cid in ('holo1', 'holo2', 'holo3'): to(pg, cid)
        r = pg.evaluate("""()=>{const cw=document.documentElement.clientWidth,out=[];
          for(const s of document.querySelectorAll('.holo-stage')){const r=s.getBoundingClientRect(),cv=s.querySelector('canvas'),k=s.closest('[data-component]').dataset.component;
            if(r.left<-1||r.right>cw+1) out.push(k+' fora da tela');
            if(cv){const d=cv.width/r.width; if(d>(matchMedia('(pointer: coarse)').matches?1.51:2.01)) out.push(k+' densidade '+d.toFixed(2));}
            const b=s.parentElement.querySelector('.holo-body'); if(b){for(const e of b.querySelectorAll('h2,p,a')){const q=e.getBoundingClientRect(); if(q.right>cw+1||q.left<-1) out.push(k+' texto fora');}}}
          return {bad:out, ovf:innerWidth>cw+1||document.documentElement.scrollWidth>cw+1,
            h:[...document.querySelectorAll('.holo-stage')].map(s=>Math.round(s.getBoundingClientRect().height))}}""")
        ok(not r['bad'] and not r['ovf'], f'{w}px: dentro da tela, densidade limitada, sem excedente', r)
        if w < 768:
            ok(r['h'][0] == 340, f'{w}px: altura própria do celular (340 px)', r['h'])
            order = pg.evaluate(f"(()=>{{const cells=[...{H('holo3')}.closest('.bgrid').children];return cells.map(x=>[x.dataset.component, getComputedStyle(x).order])}})()")
            ok(dict(order).get('holo3') == '99', f'{w}px: holograma por último na seção quando escolhido', order)
        if w in (320, 390, 1440):
            for cid in ('holo1', 'holo2', 'holo3'):
                to(pg, cid); pg.evaluate(f"{H(cid)}.querySelector('.holo-stage').__holo.seek(2.2,0.35)")
                el = pg.query_selector(f'[data-component="{cid}"]'); el.screenshot(path=f'{OUT}/{cid}-{w}.png')
        c.close()

    print('== liberação de recursos ao redesenhar (editor) e prévia × loja ==')
    pg = br.new_page(viewport={'width': 1600, 'height': 1000}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/admin.html#/site'); pg.wait_for_selector('.ve-row-main'); pg.wait_for_timeout(2500)
    pf = lambda: next(f for f in pg.frames if 'preview.html' in f.url)
    pf().evaluate(f"{H('holo2')}.scrollIntoView({{block:'center'}})"); pg.wait_for_timeout(1500)
    pg.locator('.ve-row-main', has_text='Holograma com texto').first.click(); pg.wait_for_timeout(600)
    pg.locator('.comp', has_text='Holograma').first.locator('.comp-head, summary, button').first.click(); pg.wait_for_timeout(800)
    live0 = pf().evaluate("window.AcantoHolo?AcantoHolo.live():0"); d0 = pf().evaluate("window.AcantoHolo?AcantoHolo.disposed:0")
    inp = pg.locator('input[aria-label="Título (opcional)"], label:has-text("Título (opcional)") + input').first
    if not inp.count(): inp = pg.get_by_label('Título (opcional)').first
    for i in range(6): inp.fill(f'O futuro {i}'); pg.wait_for_timeout(700)
    pg.wait_for_timeout(1200)
    pf().evaluate(f"{H('holo2')}.scrollIntoView({{block:'center'}})"); pg.wait_for_timeout(1500)
    live1 = pf().evaluate("AcantoHolo.live()"); d1 = pf().evaluate("AcantoHolo.disposed")
    ok(live1 <= max(live0, 3) and d1 > d0, f'redesenhos liberam o WebGL anterior (ativos {live0}→{live1}, liberados {d0}→{d1})')
    ok(pf().evaluate(f"{H('holo2')}.querySelector('.holo-title').innerText").startswith('O futuro 5'), 'prévia mostra a edição na hora')
    prev_opts = pf().evaluate(f"{H('holo1')}.querySelector('.holo-stage').__holo?.opts()") or pf().evaluate(f"(()=>{{{H('holo1')}.scrollIntoView();return null}})()")
    if not prev_opts: pg.wait_for_timeout(1500); prev_opts = pf().evaluate(f"{H('holo1')}.querySelector('.holo-stage').__holo.opts()")
    c = ctx(br); sp = c.new_page(); sp.goto(B + '/'); to(sp, 'holo1')
    store_opts = sp.evaluate(f"{H('holo1')}.querySelector('.holo-stage').__holo.opts()")
    ok(prev_opts == store_opts, 'prévia e loja usam exatamente as mesmas opções do holograma')
    c.close()

    print('== painel: criar, duplicar, remover, publicar, recarregar ==')
    pg.locator('.ve-row-main', has_text='Holograma sozinho').first.click(); pg.wait_for_timeout(700)
    add = pg.get_by_role('button', name='Adicionar item').first
    if not add.count(): add = pg.locator('button', has_text='Adicionar').first
    add.click(); pg.wait_for_timeout(600)
    pg.locator('.lib-item, button', has_text='Holograma 3D').first.click(); pg.wait_for_timeout(1500)
    comps = pg.locator('.comp', has_text='Holograma')
    ok(comps.count() >= 2, 'novo Holograma 3D adicionado pela biblioteca', comps.count())
    nprev = lambda: pf().evaluate("document.querySelectorAll('[data-section=\"qa-holo-solo\"] .holo, [data-section] .holo').length")
    before = nprev()
    pg.locator('.comp', has_text='Holograma').last.get_by_role('button', name='Duplicar').first.click(); pg.wait_for_timeout(1500)
    ok(nprev() == before + 1, 'duplicar cria outro holograma na prévia', (before, nprev()))
    pg.locator('.comp', has_text='Holograma').last.get_by_role('button', name='Remover').first.click() if pg.locator('.comp', has_text='Holograma').last.get_by_role('button', name='Remover').count() else pg.locator('.comp', has_text='Holograma').last.locator('button[aria-label*="Remover"], button[aria-label*="Excluir"]').first.click()
    pg.wait_for_timeout(1500)
    ok(nprev() == before, 'remover tira o holograma da prévia', (before, nprev()))
    # ajusta uma opção e publica
    pg.locator('.comp', has_text='Holograma').last.locator('.comp-head, summary, button').first.click(); pg.wait_for_timeout(500)
    pg.locator('.comp', has_text='Holograma').last.get_by_label('Título (opcional)').first.fill('Novo holograma'); pg.wait_for_timeout(2600)
    pg.get_by_role('button', name='Publicar alterações').first.click(); pg.wait_for_timeout(3000)
    cat = json.load(urllib.request.urlopen(B + '/api/catalog'))
    holos = [x for s in cat['sections'] for x in s['components'] if x['type'] == 'hologram']
    ok(any(x.get('title') == 'Novo holograma' for x in holos) and any(x.get('title', '').startswith('O futuro 5') for x in holos), 'publicado: loja recebe o novo holograma e a edição', [x.get('title') for x in holos])
    c = ctx(br); sp = c.new_page(); sp.goto(B + '/'); sp.wait_for_timeout(1200)
    ok(sp.evaluate("[...document.querySelectorAll('.holo-title')].some(e=>e.innerText.includes('Novo holograma'))"), 'loja mostra o novo holograma depois de recarregar')
    c.close()
    pg.reload(); pg.wait_for_selector('.ve-row-main'); pg.wait_for_timeout(2000)
    pg.locator('.ve-row-main', has_text='Holograma sozinho').first.click(); pg.wait_for_timeout(700)
    ok(pg.locator('.comp', has_text='Novo holograma').count() >= 1, 'editor reaberto mantém o holograma criado')
    ok(not errs, 'painel sem erros de JavaScript', errs[:2])
    pg.close()

    print('== herança das cores da identidade e cor própria ==')
    def publish_settings(identity):
        cur = json.load(urllib.request.urlopen(B + '/api/admin/sections'))
        secs = [{'id': x['id'], 'hidden': x['hidden'], 'payload': x['live'] if isinstance(x['live'], dict) else json.loads(x['live'])} for x in cur]
        req = urllib.request.Request(B + '/api/admin/site/publish', data=json.dumps({'working': {'sections': secs, 'removed': [], 'settings': {'identity': identity}}}).encode(), method='POST', headers={'Content-Type': 'application/json'})
        return json.load(urllib.request.urlopen(req))
    publish_settings({'colors': {'primary': '#3aa0ff'}})
    c = ctx(br); sp = c.new_page(); sp.goto(B + '/'); to(sp, 'holo1'); to(sp, 'holo2')
    o1 = sp.evaluate(f"{H('holo1')}.querySelector('.holo-stage').__holo.opts()")
    ok(o1['color1'].lower() == '#3aa0ff', 'cor vazia herda a cor principal da identidade visual', o1['color1'])
    c.close()
    # sobrescrita local: cor própria no componente vence a identidade
    cur = json.load(urllib.request.urlopen(B + '/api/admin/sections'))
    secs = []
    for x in cur:
        pl = x['live'] if isinstance(x['live'], dict) else json.loads(x['live'])
        for k in pl['components']:
            if k.get('id') == 'holo1': k['color1'] = '#ff3366'
            if k.get('id') == 'holo2': k['typo'] = {'title': {'font': 'playfair-display', 'weight': '800', 'size': '3xl'}}
        secs.append({'id': x['id'], 'hidden': x['hidden'], 'payload': pl})
    req = urllib.request.Request(B + '/api/admin/site/publish', data=json.dumps({'working': {'sections': secs, 'removed': [], 'settings': {}}}).encode(), method='POST', headers={'Content-Type': 'application/json'}); urllib.request.urlopen(req)
    c = ctx(br); sp = c.new_page(); sp.goto(B + '/'); to(sp, 'holo1'); to(sp, 'holo2')
    o1 = sp.evaluate(f"{H('holo1')}.querySelector('.holo-stage').__holo.opts()"); o2 = sp.evaluate(f"{H('holo2')}.querySelector('.holo-stage').__holo.opts()")
    ty = sp.evaluate(f"(()=>{{const t={H('holo2')}.querySelector('.holo-title'),cs=getComputedStyle(t);return {{ff:cs.fontFamily,fw:cs.fontWeight,acc:getComputedStyle(t.querySelector('.t-outline, .outline, span')||t).webkitTextStrokeWidth,loaded:document.fonts.check('800 40px \"Playfair Display\"')}}}})()")
    ok('Playfair' in ty['ff'] and ty['fw'] == '800', 'tipografia própria do título aplicada na loja publicada', ty)
    ok(o1['color1'].lower() == '#ff3366' and o2['color1'].lower() == '#3aa0ff', 'cor própria vence a identidade; os outros continuam herdando', (o1['color1'], o2['color1']))
    c.close()
    publish_settings(None)
    br.close()
print(f'\n{ok_n} ok, {fail_n} falha(s)')
sys.exit(1 if fail_n else 0)
