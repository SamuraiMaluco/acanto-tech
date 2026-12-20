"""Título e subtítulo: largura do fundo × largura do texto, espaçamentos, prévia do editor e persistência.

Servidor de simulação com o cenário mobile (seção "Título e subtítulo", componente qhead):
  MOCK_ADMIN=true MOCK_PRICES=true MOCK_MEDIA_QA=true MOCK_MOBILE_QA=true PORT=4310 \
    node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
Uso: python3 tests/browser/heading.py [pasta-das-capturas]
"""
import json, os, sys, urllib.request
from playwright.sync_api import sync_playwright

B = 'http://localhost:4310'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-heading'; os.makedirs(OUT, exist_ok=True)
WIDTHS = [320, 360, 390, 414, 768, 1024, 1440, 1920]
ok_n = fail_n = 0
def ok(cond, msg, extra=''):
    global ok_n, fail_n
    if cond: ok_n += 1; print('  ok   ', msg)
    else: fail_n += 1; print('  FALHA ', msg, extra)

def post(path, body):
    r = urllib.request.Request(B + path, data=json.dumps(body).encode(), method='POST', headers={'Content-Type': 'application/json'})
    try: return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e: return {'status': e.code, **json.load(e)}

def publish_layout(layout):
    cur = json.load(urllib.request.urlopen(B + '/api/admin/sections'))
    secs = []
    for x in cur:
        pl = x['live'] if isinstance(x['live'], dict) else json.loads(x['live'])
        for c in pl['components']:
            if c.get('id') == 'qhead': c['layout'] = layout
        secs.append({'id': x['id'], 'hidden': x['hidden'], 'payload': pl})
    r = post('/api/admin/site/publish', {'working': {'sections': secs, 'removed': [], 'settings': {}}})
    assert r.get('ok') is not False and 'status' not in r, r

MEASURE = """()=>{const c=document.querySelector('[data-component="qhead"]');c.scrollIntoView({block:'center'});
 const R=e=>{const r=e.getBoundingClientRect();return {l:Math.round(r.left*10)/10,w:Math.round(r.width*10)/10,r:Math.round(r.right*10)/10}};
 const h=c.querySelector('h2'),s=c.querySelector('.bc-sub'),bg=c.querySelector('.ubg-layer')||c,cs=getComputedStyle(c);
 const lines=e=>Math.round(e.getBoundingClientRect().height/parseFloat(getComputedStyle(e).lineHeight));
 const vw=document.documentElement.clientWidth;
 return {vw, bg:R(bg), h2:R(h), sub:R(s), lines:lines(h), pl:parseFloat(cs.paddingLeft), pr:parseFloat(cs.paddingRight), pt:parseFloat(cs.paddingTop), mt:parseFloat(cs.marginTop), mb:parseFloat(cs.marginBottom),
   gap:parseFloat(getComputedStyle(s).marginTop), ovf:document.documentElement.scrollWidth>innerWidth+1,
   cut:[h,s].some(e=>e.scrollWidth>e.clientWidth+1), radius:getComputedStyle(c).borderTopLeftRadius}}"""

def measure_all(br, tag, shots=False):
    res = {}
    for W in WIDTHS:
        c = br.new_context(viewport={'width': W, 'height': 900}, is_mobile=W < 768, has_touch=W < 768)
        c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}")
        pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('[data-component="qhead"]'); pg.wait_for_timeout(500)
        res[W] = pg.evaluate(MEASURE)
        if shots:
            pg.wait_for_timeout(300)
            clip = pg.evaluate("""()=>{const r=document.querySelector('[data-component="qhead"]').getBoundingClientRect();return {x:0,y:Math.max(0,r.top+scrollY-30),width:document.documentElement.clientWidth,height:r.height+60}}""")
            pg.screenshot(path=f'{OUT}/{tag}-{W}.png', clip=clip, full_page=True)
        c.close()
    return res

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome')

    print('\n== padrão (sem configuração): como antes no computador, texto mais largo no celular ==')
    publish_layout(None); m = measure_all(br, 'padrao', True)
    for W in WIDTHS:
        ok(not m[W]['ovf'] and not m[W]['cut'], f'{W}px: sem rolagem lateral e sem texto cortado')
    ok(m[320]['h2']['w'] >= 250, '320px: título com 250 px ou mais de largura (antes 232)', m[320]['h2'])
    ok(m[320]['lines'] <= 4, '320px: título em até 4 linhas (antes 7)', m[320]['lines'])
    ok(m[1440]['bg']['w'] == 1180 and m[1440]['sub']['w'] < 700, '1440px: largura do site e subtítulo automático, iguais a antes', (m[1440]['bg'], m[1440]['sub']))

    print('\n== tela inteira + texto em toda a largura + espaçamentos ==')
    publish_layout({'container': 'bleed', 'customWidth': 960, 'content': 'full', 'marginTop': 0, 'marginBottom': 24, 'padY': 64, 'padX': None, 'gap': 22,
                    'mobile': {'marginTop': None, 'marginBottom': None, 'padY': 36, 'padX': 20, 'gap': 14}})
    m = measure_all(br, 'tela-inteira', True)
    for W in WIDTHS:
        x = m[W]
        ok(abs(x['bg']['l']) < 0.6 and abs(x['bg']['w'] - x['vw']) < 1, f'{W}px: fundo de ponta a ponta ({x["bg"]["w"]} de {x["vw"]})', x['bg'])
        ok(not x['ovf'] and not x['cut'], f'{W}px: sem rolagem lateral e sem texto cortado')
        ok(x['radius'] == '0px', f'{W}px: cantos retos na tela inteira', x['radius'])
        mobile = W <= 700
        pad = 20 if mobile else (x['vw'] - min(1180, x['vw'] - 40)) / 2
        ok(abs(x['pl'] - pad) < 1.5 and abs(x['pr'] - pad) < 1.5, f'{W}px: margem do texto independente do fundo ({x["pl"]:.0f} px)', (x['pl'], pad))
        ok(abs(x['sub']['w'] - (x['vw'] - 2 * pad)) < 2, f'{W}px: subtítulo usa toda a largura do texto ({x["sub"]["w"]})', x['sub'])
        ok(x['pt'] == (36 if mobile else 64) and x['gap'] == (14 if mobile else 22), f'{W}px: espaço interno vertical e distância título–subtítulo ({x["pt"]}/{x["gap"]})')
        ok(x['mb'] == 24 and x['mt'] == 0, f'{W}px: margens superior e inferior')

    print('\n== largura personalizada 1400 px + texto amplo, centralizado ==')
    publish_layout({'container': 'custom', 'customWidth': 1400, 'content': 'wide', 'marginTop': None, 'marginBottom': None, 'padY': None, 'padX': None, 'gap': None, 'mobile': None})
    m = measure_all(br, 'personalizada', True)
    for W in WIDTHS:
        x = m[W]; want = min(1400, x['vw'] - 32)
        ok(abs(x['bg']['w'] - want) < 1 and abs(x['bg']['l'] - (x['vw'] - want) / 2) < 1, f'{W}px: fundo com {want} px, centralizado', x['bg'])
        ok(not x['ovf'] and not x['cut'], f'{W}px: sem rolagem lateral e sem texto cortado')
    ok(m[1920]['sub']['w'] > 1000, '1920px: centralizado não estreita o texto (ampla ≈ 1040 px)', m[1920]['sub'])

    print('\n== linha inteira + texto restrito ==')
    publish_layout({'container': 'row', 'customWidth': 960, 'content': 'narrow', 'marginTop': None, 'marginBottom': None, 'padY': None, 'padX': None, 'gap': None, 'mobile': None})
    m = measure_all(br, 'linha-restrita')
    for W in WIDTHS:
        x = m[W]
        ok(x['sub']['w'] <= 640.5 and not x['ovf'], f'{W}px: texto restrito a 640 px e sem rolagem lateral', x['sub'])

    # ---------- editor: prévia imediata, salvar, recarregar, publicar ----------
    print('\n== editor ==')
    publish_layout(None)
    pg = br.new_page(viewport={'width': 1600, 'height': 1000}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def pf():
        for f in pg.frames:
            if 'preview.html' in f.url: return f
    def open_comp():
        pg.goto(B + '/admin.html#/site'); pg.wait_for_selector('.ve-row-main'); pg.wait_for_timeout(2200)
        pg.locator('.ve-row-main', has_text='Título e subtítulo').first.click(); pg.wait_for_timeout(600)
        pg.locator('.comp', has_text='O novo Apple Watch').first.locator('.comp-head, summary, button').first.click(); pg.wait_for_timeout(500)
        box = pg.locator('.hd-layout').first
        if not box.evaluate('e=>e.open'): box.locator('summary').click()
        pg.wait_for_timeout(200); return box
    box = open_comp()
    pw = lambda: pf().evaluate("""()=>{const c=document.querySelector('[data-component="qhead"]');const l=c.querySelector('.ubg-layer').getBoundingClientRect();return {w:l.width,vw:document.documentElement.clientWidth,l:l.left}}""")
    before = pw()
    box.locator('select').first.select_option('bleed'); pg.wait_for_timeout(1400)
    after = pw()
    ok(before['w'] < before['vw'] - 30 and abs(after['w'] - after['vw']) < 1 and abs(after['l']) < 1, 'prévia: tela inteira aparece na hora', (before, after))
    box.locator('.segment label', has_text='Toda a largura').click(); pg.wait_for_timeout(300)
    box.locator('input[aria-label="Espaço interno vertical (px)"]').first.fill('72'); box.locator('input[aria-label="Espaço interno vertical (px)"]').first.dispatch_event('change'); pg.wait_for_timeout(1200)
    ok(pf().evaluate("""()=>getComputedStyle(document.querySelector('[data-component="qhead"]')).paddingTop""") == '72px', 'prévia: espaço interno vertical aplicado')
    pg.wait_for_timeout(2500)  # rascunho salvo automaticamente
    box = open_comp()
    ok(box.locator('select').first.input_value() == 'bleed' and box.locator('input[aria-label="Espaço interno vertical (px)"]').first.input_value() == '72', 'rascunho: configurações voltam após recarregar o editor')
    c2 = br.new_context(viewport={'width': 390, 'height': 844}); sp = c2.new_page(); sp.goto(B + '/'); sp.wait_for_selector('[data-component="qhead"]')
    ok(sp.evaluate("""()=>!document.querySelector('[data-component="qhead"]').classList.contains('hd-bleed')"""), 'loja: rascunho não muda a loja antes de publicar')
    pg.get_by_role('button', name='Publicar alterações').first.click(); pg.wait_for_timeout(3000)
    for tag, vp in [('computador', {'width': 1440, 'height': 900}), ('celular', {'width': 390, 'height': 844})]:
        c3 = br.new_context(viewport=vp, is_mobile=vp['width'] < 768); s3 = c3.new_page(); s3.goto(B + '/'); s3.wait_for_selector('[data-component="qhead"]'); s3.wait_for_timeout(500)
        g = lambda: s3.evaluate("""()=>{const c=document.querySelector('[data-component="qhead"]'),l=c.querySelector('.ubg-layer').getBoundingClientRect();return {full:Math.abs(l.width-document.documentElement.clientWidth)<1&&Math.abs(l.left)<1,pt:getComputedStyle(c).paddingTop}}""")
        a = g(); s3.reload(); s3.wait_for_selector('[data-component="qhead"]'); s3.wait_for_timeout(400); b2 = g()
        ok(a['full'] and b2['full'] and a['pt'] == '72px', f'loja ({tag}): publicado em tela inteira e mantido após recarregar', (a, b2))
        c3.close()
    # prévia no modo celular do editor = loja no celular
    pg.locator('.pv-bar button', has_text='Celular').first.click() if pg.locator('.pv-bar button', has_text='Celular').count() else None
    box = open_comp(); box.get_by_role('button', name='Restaurar largura e espaçamento originais').click(); pg.wait_for_timeout(1300)
    ok(pf().evaluate("""()=>!document.querySelector('[data-component="qhead"]').className.match(/hd-/)"""), 'restaurar: volta ao comportamento original')
    ok(not errs, 'editor sem erros de JavaScript', errs[:2])
    c2.close(); pg.close(); br.close()
print(f'\n{ok_n} ok, {fail_n} falha(s)')
sys.exit(1 if fail_n else 0)
