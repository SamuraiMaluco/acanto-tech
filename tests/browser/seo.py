"""Páginas rastreáveis no navegador: HTML do servidor sem JavaScript, JavaScript assumindo, navegação por endereço real.
Uso: python3 tests/browser/seo.py [base] [pasta]"""
import sys, time, json
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4310'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
def ok(c, m):
    assert c, m
    print('  ok', m)
def until(pg, js, t=8):
    for _ in range(int(t / .1)):
        try:
            if pg.evaluate(js): return True
        except Exception: pass
        time.sleep(.1)
    raise AssertionError('tempo esgotado: ' + js)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    # 1. Sem JavaScript: o que o robô lê no HTML
    nojs = b.new_context(java_script_enabled=False, viewport={'width': 1280, 'height': 900}); n = nojs.new_page()
    n.goto(B + '/produtos/iphone-15')
    ok(n.inner_text('#pdp-title') == 'iPhone 15', 'sem JavaScript: H1 do produto no HTML')
    ok(n.locator('.crumbs a[href="/categorias/iphone"]').count() == 1 and n.locator('a[href="/marcas/apple"]').count() == 1, 'sem JavaScript: trilha e marca com links reais')
    ok(n.locator('dl.specs').count() == 1 and n.locator('.related a[href^="/produtos/"]').count() > 0, 'sem JavaScript: ficha e "Veja também" com links')
    ok(n.get_attribute('link[rel=canonical]', 'href').endswith('/produtos/iphone-15'), 'canônica do produto')
    n.screenshot(path=OUT + '/seo-produto-sem-js.png')
    n.goto(B + '/'); ok(n.locator('#ssr-catalogo a[href^="/produtos/"]').count() > 10, 'sem JavaScript: página inicial lista os produtos com links')
    n.goto(B + '/categorias/mac'); ok(n.inner_text('#pdp-title') == 'Mac' and n.locator('.ssr-list a').count() > 0, 'sem JavaScript: página de categoria')
    n.goto(B + '/marcas/apple'); ok(n.inner_text('#pdp-title') == 'Produtos Apple', 'sem JavaScript: página de marca')
    nojs.close()

    # 2. Com JavaScript: a loja assume a mesma página
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("""window.__cls = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}""")
    pg.goto(B + '/produtos/iphone-15'); until(pg, "!!document.querySelector('.config .sw, .config [data-opt]')")
    ok(pg.evaluate('!document.getElementById("intro")'), 'quem chega por um produto não vê a abertura')
    ok(pg.title() == 'Apple iPhone 15 Seminovo | Acanto Tech', 'título igual ao do servidor: ' + pg.title())
    ok(pg.evaluate('location.pathname') == '/produtos/iphone-15', 'endereço continua o do produto')
    time.sleep(1); cls = pg.evaluate('window.__cls')
    print('  CLS medido na troca HTML do servidor → página interativa: %.3f' % cls)
    pg.screenshot(path=OUT + '/seo-produto-com-js.png')
    pg.evaluate('window.__semRecarga = 1')
    pg.click('.related .card-a >> nth=0'); until(pg, "location.pathname !== '/produtos/iphone-15'")
    second = pg.evaluate('location.pathname')
    ok(pg.evaluate('window.__semRecarga') == 1 and second.startswith('/produtos/'), 'link de produto abre sem recarregar: ' + second)
    until(pg, "document.title.indexOf('iPhone 15 Seminovo') < 0")
    pg.go_back(); until(pg, "location.pathname === '/produtos/iphone-15' && document.querySelector('#pdp-title').textContent === 'iPhone 15'")
    ok(True, 'voltar do navegador retorna ao produto anterior')
    pg.click('.crumbs a[href="/categorias/iphone"]'); until(pg, "location.pathname === '/categorias/iphone' && !!document.querySelector('#product .card')")
    ok(pg.evaluate('window.__semRecarga') == 1, 'categoria abre como vitrine filtrada, sem recarregar')
    pg.click('#header .logo'); until(pg, "location.pathname === '/' && !document.getElementById('home').hidden")
    ok(pg.evaluate("!location.hash || location.hash === '#inicio'"), 'logo volta para a raiz')
    ok(pg.locator('#ssr-catalogo').count() == 0 and pg.locator('#catalogo .card').count() > 0, 'na página inicial, a lista do servidor deu lugar à vitrine')
    pg.goto(B + '/index.html#p-iphone-15-pro'); until(pg, "location.pathname === '/produtos/iphone-15-pro'")
    ok(True, 'link antigo /index.html#p-… chega ao endereço do produto')
    pg.goto(B + '/#p-iphone-16'); until(pg, "location.pathname === '/produtos/iphone-16'")
    ok(True, 'link antigo /#p-… chega ao endereço do produto')
    pg.goto(B + '/produtos/nao-existe'); until(pg, "/não está disponível/.test(document.querySelector('#pdp-title').textContent)")
    ok(True, 'produto inexistente mostra o aviso de indisponível')
    ok(not errs, 'sem erros de JavaScript %s' % errs)
    m = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True).new_page()
    m.goto(B + '/produtos/iphone-15'); until(m, "!!document.querySelector('.buybar')")
    ok(m.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'celular: sem rolagem lateral na página do produto')
    m.screenshot(path=OUT + '/seo-produto-celular.png')
    b.close()
print('seo ok')
