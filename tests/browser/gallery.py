"""Galeria do produto: fotos únicas, sincronizadas com a cor. Uso: python3 tests/browser/gallery.py [base] [pasta-de-capturas]"""
import asyncio, json, sys, re
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4310'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
U = lambda n: '/api/media/00000000-0000-4000-8000-%012d' % n
TONES = {1: '#202020', 2: '#3a6', 3: '#36a', 4: '#e8a', 5: '#c84', 6: '#eee', 7: '#ccc', 8: '#ddd', 9: '#555', 10: '#a33', 11: '#933', 12: '#393'}
PATCH = {
  # Caso relatado: a foto do Preto também está na galeria (última posição) e aparecia duas vezes.
  'iphone-15': {'colors': [['Rosa', '#f2c9d3', U(4)], ['Amarelo', '#f3e6a1'], ['Verde', '#cfe3c8'], ['Preto', '#2b2b2b', U(1)]], 'gallery': [U(2), U(3), U(1), U(4), U(5)]},
  'airpods-4': {'gallery': [U(6), U(7)]},                                # sem cor para escolher
  'airpods-pro-3': {'gallery': [U(8)]},                                  # uma foto só
  'watch-se-3': {'colors': [['Preto', '#222222', U(9)], ['Branco', '#eeeeee', U(9)]], 'gallery': [U(9), U(10)]},  # mesma foto em duas cores
  'moto-tank': {'colors': [['Preto', '#111111', U(11)], ['Vermelho', '#aa2222'], ['Branco', '#eeeeee']], 'gallery': [U(12)]},  # foto de cor fora da galeria (dado antigo)
}
def svg(n): return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="%s"/><text x="200" y="220" font-size="90" text-anchor="middle" fill="#fff">%d</text></svg>' % (TONES[n], n)

async def thumbs(pg):
    return await pg.eval_on_selector_all('.thumbs .thumb', "l => l.map(b => ({k: b.dataset.media || b.dataset.view, img: (b.querySelector('img')||{}).getAttribute ? b.querySelector('img').getAttribute('src') : null, on: b.classList.contains('on')}))")
async def stage(pg): return await pg.eval_on_selector('.stage', "s => { const i = s.querySelector('img'); return i ? i.getAttribute('src') : (s.querySelector('svg') ? 'ilustração' : s.innerHTML.slice(0, 40)); }")
async def color(pg): return await pg.eval_on_selector('.swatches', "s => [...s.querySelectorAll('.sw')].findIndex(b => b.getAttribute('aria-pressed') === 'true')") if await pg.query_selector('.swatches') else -1
async def until(pg, js, t=8):
    for _ in range(int(t / .1)):
        try:
            if await pg.evaluate(js): return
        except Exception: pass
        await asyncio.sleep(.1)
    raise AssertionError('tempo esgotado: ' + js)
def uniq(t): srcs = [x['img'] for x in t if x['img']]; assert len(srcs) == len(set(srcs)), ('foto repetida', srcs); return srcs
def ok(cond, msg):
    assert cond, msg
    print('  ok', msg)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for vp, name in [({'width': 1280, 'height': 900}, 'desktop'), ({'width': 390, 'height': 844}, 'mobile')]:
            print('==', name)
            ctx = await b.new_context(viewport=vp)
            await ctx.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}")
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            async def media(route):
                n = int(route.request.url.rsplit('-', 1)[1]); await route.fulfill(status=200, content_type='image/svg+xml', body=svg(n))
            async def catalog(route):
                r = await route.fetch(); d = await r.json()
                for x in d['products']:
                    if x['id'] in PATCH: x.update(PATCH[x['id']])
                await route.fulfill(response=r, body=json.dumps(d))
            await pg.route(re.compile(r'.*/api/media/.*'), media)
            await pg.route(re.compile(r'.*/api/catalog.*'), catalog)

            await pg.goto(BASE + '/#p-iphone-15'); await pg.wait_for_selector('.thumbs')
            t = await thumbs(pg); srcs = uniq(t)
            ok(srcs == [U(2), U(3), U(1), U(4), U(5)], 'iPhone 15: cada foto uma vez, na ordem da galeria')
            ok(sum(1 for x in t if not x['img'] and x['k'] != '-2') == 2, 'iPhone 15: cores sem foto (Amarelo, Verde) mantêm a ilustração')
            ok(await stage(pg) == U(4) and [x['img'] for x in t if x['on']] == [U(4)], 'iPhone 15: abre na cor Rosa com a foto dela marcada')
            # escolhas comerciais antes de mexer na galeria
            await pg.click('[data-opt="0"][data-val="1"]')
            await pg.click('.thumb[data-media="m:00000000-0000-4000-8000-000000000001"]')
            ok(await stage(pg) == U(1) and await color(pg) == 3, 'foto do Preto seleciona a cor Preto')
            ok(await pg.get_attribute('[data-opt="0"][data-val="1"]', 'aria-pressed') == 'true', 'armazenamento escolhido continua escolhido')
            await pg.click('.thumb[data-media="m:00000000-0000-4000-8000-000000000002"]')
            ok(await stage(pg) == U(2) and await color(pg) == 3, 'foto geral troca só a imagem, a cor continua Preto')
            await pg.click('.sw[data-color="0"]')
            t = await thumbs(pg); uniq(t)
            ok(await stage(pg) == U(4) and [x['img'] for x in t if x['on']] == [U(4)], 'trocar a cor pela bolinha atualiza a foto principal')
            await pg.click('.sw[data-color="1"]')
            ok(await stage(pg) == 'ilustração' and len(await thumbs(pg)) == len(t), 'cor sem foto mostra a ilustração sem duplicar miniaturas')
            for _ in range(3): await pg.click('[data-pay]')  # várias re-renderizações
            ok(len(uniq(await thumbs(pg))) == 5, 'sem duplicação após várias re-renderizações')
            await pg.screenshot(path='%s/galeria-%s.png' % (OUT, name), full_page=False)

            await pg.goto(BASE + '/#p-iphone-15-pro'); await until(pg, "location.pathname === '/produtos/iphone-15-pro' && document.querySelector('h1#pdp-title').textContent.includes('15 Pro')")
            t = await thumbs(pg)
            ok(len(t) == 3 and not any(x['img'] for x in t), 'troca de modelo: galeria refeita para o novo produto (só ilustrações)')

            await pg.goto(BASE + '/produtos/airpods-4'); await until(pg, "document.querySelector('h1#pdp-title').textContent.includes('AirPods 4')")
            t = await thumbs(pg)
            ok(uniq(t) == [U(6), U(7)] and await stage(pg) == U(6) and t[0]['on'], 'produto sem cor para escolher: capa marcada, sem repetir')

            await pg.goto(BASE + '/#p-airpods-pro-3'); await until(pg, "document.querySelector('h1#pdp-title').textContent.includes('Pro 3')")
            ok(await thumbs(pg) == [] and await stage(pg) == U(8), 'uma foto só: sem fileira de miniaturas, foto no palco')

            await pg.goto(BASE + '/#p-watch-se-3'); await until(pg, "document.querySelector('h1#pdp-title').textContent.includes('SE')")
            ok(uniq(await thumbs(pg)) == [U(9), U(10)], 'mesma foto em duas cores aparece uma vez')
            await pg.click('.sw[data-color="1"]'); await pg.click('.thumb[data-media="m:00000000-0000-4000-8000-000000000009"]')
            ok(await color(pg) == 1 and await stage(pg) == U(9), 'foto de duas cores não troca a cor escolhida')

            await pg.goto(BASE + '/produtos/moto-tank'); await until(pg, "document.querySelector('h1#pdp-title').textContent.toLowerCase().includes('tank')")
            t = await thumbs(pg)
            ok(uniq(t) == [U(12), U(11)] and len(t) == 4, 'outra categoria e foto de cor fora da galeria: ordem da galeria, depois a da cor')
            ok(not errs, 'sem erros de JavaScript: %s' % errs)
            await ctx.close()
        await b.close()
    print('galeria ok')
asyncio.run(main())
