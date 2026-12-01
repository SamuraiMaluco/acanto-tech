"""Editor visual (Meu site) sob os cabeçalhos de segurança reais. Uso: python3 tests/browser/editor.py [base] [pasta]"""
import sys, json, time, re
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4310'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
def ok(c, m):
    assert c, m
    print('  ok', m)
def wait(fn, t=6):
    end = time.time() + t
    while time.time() < end:
        try:
            if fn(): return True
        except Exception: pass
        time.sleep(.15)
    return False
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = b.new_page(viewport={'width': 1440, 'height': 900}); pg.set_default_timeout(8000)
    errs, csp = [], []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/admin.html#/site'); pg.wait_for_selector('.ve-left')
    fl = pg.frame_locator('iframe.pv-frame')
    fl.locator('#inicio h1').wait_for()
    fr = [f for f in pg.frames if 'preview.html' in f.url][0]
    ok(not csp, 'pré-visualização carrega sem violar a CSP')
    ok(pg.locator('.pv-error').is_hidden(), 'nenhum aviso de falha quando carrega')
    fr.evaluate('window.__semRecarga = 1')

    fl.locator('#inicio h1').dispatch_event('click')
    pg.wait_for_selector('.ve-panel h2:text-is("Topo da loja")')
    fr.evaluate('window.scrollTo(0, 700)'); time.sleep(.3); y0 = fr.evaluate('scrollY')
    pg.fill('.ve-panel input[placeholder^="Seu próximo"]', 'Tecnologia de várias marcas, com nota fiscal.')
    pg.fill('.ve-panel textarea[placeholder^="Ex.: Tecnologia"]', 'Lacrados e seminovos revisados.')
    ok(wait(lambda: 'Tecnologia de várias marcas' in fl.locator('#hero-title').inner_text()), 'título do topo atualiza na prévia')
    ok(wait(lambda: 'Lacrados e seminovos' in fl.locator('#hero-sub').inner_text()), 'descrição do topo atualiza na prévia')
    ok(fr.evaluate('window.__semRecarga') == 1, 'a prévia não recarrega a cada alteração')
    ok(abs(fr.evaluate('scrollY') - y0) < 80, 'posição de rolagem preservada (%d → %d)' % (y0, fr.evaluate('scrollY')))
    ok(fr.evaluate("!document.getElementById('intro')"), 'a abertura não toca nas atualizações')

    pg.click('.pv-devices button:has-text("Celular")'); time.sleep(.3)
    ok(pg.eval_on_selector('iframe.pv-frame', 'f => f.style.width') == '390px', 'alternância para celular')
    pg.click('.pv-devices button:has-text("Computador")'); time.sleep(.3)
    ok(pg.eval_on_selector('iframe.pv-frame', 'f => f.style.width') == '1280px', 'alternância para computador')

    n0 = fr.evaluate("document.querySelectorAll('section[data-section]').length")
    pg.click('.ve-left .ve-add >> nth=0'); pg.click('.lib-card:has(b:text-is("Ofertas da semana"))')
    ok(wait(lambda: fr.evaluate("document.querySelectorAll('section[data-section]').length") == n0 + 1), 'adicionar prateleira aparece na prévia')
    c0 = pg.locator('.ve-panel .comp').count()
    for label in ['Banner', 'Vídeo', 'Fotografia']:
        pg.click('.ve-panel .add-comp'); pg.click('.lib-card:has(b:text-is("%s"))' % label); time.sleep(.2)
    comps = lambda: pg.locator('.ve-panel .comp').count()
    ok(comps() == c0 + 3, 'banner, vídeo e fotografia adicionados ao espaço (%d → %d itens)' % (c0, comps()))
    for _ in range(3): pg.click('[aria-label^="Desfazer"]'); time.sleep(.15)
    ok(wait(lambda: comps() == c0, 3), 'desfazer remove os três itens')
    pg.click('[aria-label^="Refazer"]'); time.sleep(.2); pg.click('[aria-label^="Desfazer"]'); time.sleep(.2)
    ok(comps() == c0, 'refazer e desfazer de novo sem erro')

    order = lambda: fr.evaluate("[...document.querySelectorAll('section[data-section]')].map(s => s.dataset.section).join()")
    if not pg.locator('.ve-slot:has(.ve-row + .ve-row)').count():  # banco recém-criado: garante dois itens no mesmo espaço
        pg.click('.ve-left .ve-add >> nth=0'); pg.click('.lib-card:has(b:text-is("Ofertas da semana"))'); time.sleep(.4)
    o1 = order()
    slot = pg.locator('.ve-slot:has(.ve-row + .ve-row)').first
    slot.locator('.ve-row').last.locator('[aria-label="Subir"]').click()
    ok(wait(lambda: order() != o1), 'reorganizar muda a ordem na prévia')
    pg.locator('.ve-slot .ve-row').first.locator('.ve-row-main').click()
    pg.click('.ve-panel button:has-text("Ocultar")')
    ok(wait(lambda: fr.evaluate("document.querySelectorAll('section.ve-hidden').length") >= 1), 'ocultar componente marca o espaço na prévia')
    pg.click('.ve-panel button:has-text("Mostrar")')
    ok(wait(lambda: 'Rascunho salvo' in pg.inner_text('.ve-status'), 6), 'rascunho salvo')
    pg.screenshot(path=OUT + '/editor-desktop.png')

    ok(fr.evaluate('window.__semRecarga') == 1, 'até publicar, nenhuma alteração recarregou o quadro')
    pg.click('.ve-right .btn:not(.ghost)')
    ok(wait(lambda: json.loads(pg.evaluate("fetch('/api/catalog').then(r => r.text())"))['settings']['headline'].startswith('Tecnologia de várias marcas'), 6), 'publicar leva o topo para a loja')
    pub = b.new_page(); pub.goto(B + '/index.html'); pub.add_init_script("localStorage.setItem('acanto:abertura:v1','1')")
    pub.goto(B + '/index.html')
    ok(wait(lambda: 'Tecnologia de várias marcas' in pub.inner_text('#hero-title')), 'loja publicada mostra a alteração')
    ok(not errs, 'sem erros de JavaScript %s' % errs)

    # Falha real de carregamento e recuperação
    for case, me, title in [('falha', None, 'A pré-visualização não carregou.'), ('sessão', {'user': None}, 'Sua sessão expirou.')]:
        q = b.new_page(viewport={'width': 1440, 'height': 900}); q.set_default_timeout(25000)
        q.route(re.compile(r'.*/preview\.html.*'), lambda r: r.fulfill(status=500, body='erro'))
        q.goto(B + '/admin.html#/site'); q.wait_for_selector('.ve-left')
        if me is not None: q.route(re.compile(r'.*/api/me$'), lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(me)))
        q.wait_for_selector('.pv-error:not([hidden])')
        ok(q.inner_text('.pv-error h3') == title, '%s: aviso claro em português (“%s”)' % (case, title))
        ok(q.locator('.pv-error a:has-text("Ver loja publicada")').count() == 1, '%s: atalho para a loja publicada' % case)
        if case == 'falha':
            q.screenshot(path=OUT + '/editor-falha.png')
            q.unroute(re.compile(r'.*/preview\.html.*'))
            q.click('.pv-error button:has-text("Tentar de novo")')
            q.frame_locator('iframe.pv-frame').locator('#inicio h1').wait_for()
            ok(q.locator('.pv-error').is_hidden(), 'tentar de novo recupera a prévia')
        else:
            ok(q.locator('.pv-error button:has-text("Entrar de novo")').count() == 1, 'sessão expirada pede para entrar de novo')
        q.close()
    b.close()
print('editor ok')
