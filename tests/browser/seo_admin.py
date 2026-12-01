"""Cadastro de produto: área recolhida "Visibilidade no Google". Uso: python3 tests/browser/seo_admin.py [base] [pasta]"""
import sys, time, json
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
    pg = b.new_page(viewport={'width': 1440, 'height': 1000}); pg.set_default_timeout(8000); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/admin.html#/produtos/iphone-15'); pg.wait_for_selector('.wizard')
    pg.click('.stepper .step:has-text("Revisar")')
    box = pg.locator('details.seo-box'); box.wait_for()
    ok(not box.evaluate('d => d.open'), 'área começa recolhida (nada obrigatório)')
    box.locator('summary').click()
    ok(wait(lambda: 'Apple iPhone 15 Seminovo | Acanto Tech' in pg.inner_text('.serp')), 'prévia mostra o título automático')
    ok('/produtos/iphone-15' in pg.inner_text('.serp small'), 'prévia mostra o endereço público')
    ok('Esta prévia não indica' in pg.inner_text('.seo-box'), 'aviso de que a prévia é ilustrativa')
    ok(pg.locator('.seo-box .note').is_visible(), 'aviso de domínio ainda não liberado (sem SITE_URL)')
    ok(pg.locator('.seo-box button:has-text("Voltar ao automático")').is_hidden(), 'sem personalização, nada para restaurar')
    pg.fill('.seo-box input', 'iPhone 15 seminovo revisado com garantia')
    ok(wait(lambda: 'iPhone 15 seminovo revisado com garantia | Acanto Tech' in pg.inner_text('.serp')), 'título personalizado aparece na prévia')
    pg.screenshot(path=OUT + '/seo-admin.png')
    pg.click('.seo-box button:has-text("Voltar ao automático")')
    ok(wait(lambda: 'Apple iPhone 15 Seminovo | Acanto Tech' in pg.inner_text('.serp')) and pg.input_value('.seo-box input') == '', 'voltar ao automático limpa a personalização')
    pg.fill('.seo-box textarea', 'Descrição escrita pelo dono da loja.')
    pg.click('.wiz-bar .btn:not(.ghost):has-text("Salvar alterações")')
    time.sleep(1.5)
    html = pg.evaluate("fetch('/produtos/iphone-15').then(r => r.text())")
    ok('<meta name="description" content="Descrição escrita pelo dono da loja.">' in html, 'descrição personalizada vai para a página do produto ao salvar')
    ok(not errs, 'sem erros de JavaScript %s' % errs)
    b.close()
print('seo admin ok')
