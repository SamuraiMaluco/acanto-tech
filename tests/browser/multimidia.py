"""Vídeos publicados, carrossel multimídia, topo híbrido e ciclo de vida dos produtos — no navegador, como dono e como cliente.
Uso: python3 tests/browser/multimidia.py [base] [pasta]   (servidor de simulação com MOCK_ADMIN=true)"""
import sys, time, json, re
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4310'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
def ok(c, m):
    assert c, m
    print('  ok', m)
def wait(fn, t=8):
    end = time.time() + t
    while time.time() < end:
        try:
            if fn(): return True
        except Exception: pass
        time.sleep(.15)
    return False
YT = 'dQw4w9WgXcQ'

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    adm = b.new_page(viewport={'width': 1440, 'height': 950}); adm.set_default_timeout(10000); errs = []
    adm.on('pageerror', lambda e: errs.append('painel: ' + str(e))); adm.on('dialog', lambda d: d.accept())
    adm.goto(B + '/admin.html#/painel'); adm.wait_for_selector('#app')
    api = lambda path, body=None: adm.evaluate("""([p, b]) => fetch('/api/' + p, b === null ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ s: r.status, j: await r.json().catch(() => null) }))""", [path, body])
    def upload(file, video=False):
        return adm.evaluate("""async ([name, video, data]) => { const f = new FormData(); f.append('file', new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], name, { type: video ? 'video/mp4' : 'image/jpeg' })); const r = await fetch('/api/admin/' + (video ? 'upload-video' : 'upload'), { method: 'POST', body: f }); return (await r.json()).url; }""",
                            [file.split('/')[-1], video, __import__('base64').b64encode(open(file, 'rb').read()).decode()])
    red, blue, green, mp4 = upload('/tmp/foto-red.jpg'), upload('/tmp/foto-blue.jpg'), upload('/tmp/foto-green.jpg'), upload('/tmp/teste.mp4', True)
    ok(all(x and x.startswith('/api/media/') for x in [red, blue, green, mp4]), 'fotos e vídeo enviados pela biblioteca de mídias')

    def client(vp=(1280, 900)):
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}); c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}")
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append('loja: ' + str(e))); return pg

    # ---------------- 1. vídeo do YouTube: o caso relatado ----------------
    print('== vídeo publicado aparece na loja')
    adm.goto(B + '/admin.html#/site'); adm.wait_for_selector('.ve-left'); fl = adm.frame_locator('iframe.pv-frame'); fl.locator('#inicio h1').wait_for()
    adm.click('.ve-left .ve-add >> nth=0'); adm.click('.lib-card:has(b:text-is("Vídeo"))'); time.sleep(.3)
    adm.fill('.ve-panel input[placeholder="https://youtu.be/…"]', 'https://www.youtube.com/shorts/' + YT); time.sleep(1.2)
    fr = [f for f in adm.frames if 'preview.html' in f.url][0]
    ok(wait(lambda: fr.evaluate("!!document.querySelector('.bt-video .video-play')")), 'prévia mostra o vídeo (link de Shorts reconhecido)')
    ok(fr.evaluate("document.querySelectorAll('.ve-incomplete').length") == 0, 'vídeo sem título não fica marcado como incompleto')
    time.sleep(1.5); adm.click('.ve-right .btn:not(.ghost)')
    ok(wait(lambda: any(YT in json.dumps(s) for s in api('catalog')['j']['sections'])), 'publicado: o catálogo público recebe o vídeo')
    for vp, name in [((1280, 900), 'computador'), ((390, 844), 'celular')]:
        pg = client(vp); pg.goto(B + '/'); pg.wait_for_selector('.bt-video .video-play')
        ok(pg.evaluate("!document.querySelector('.bt-video iframe')"), name + ': player externo não carrega antes do clique')
        thumb = pg.evaluate("(document.querySelector('.bt-video .video-cover')||{}).src || 'removida (sem rede para o YouTube aqui)'")
        print('     miniatura:', thumb)
        pg.click('.bt-video .video-play')
        src = pg.get_attribute('.bt-video iframe', 'src')
        ok(src.startswith('https://www.youtube-nocookie.com/embed/' + YT) and 'enablejsapi=1' in src, name + ': clique carrega o player em modo de privacidade')
        ok(pg.is_visible('.bt-video .video-alt a[href="https://www.youtube.com/watch?v=' + YT + '"]'), name + ': alternativa “Assistir no YouTube” para vídeos que não permitem incorporação')
        if name == 'celular': pg.screenshot(path=OUT + '/video-celular.png')
        pg.context.close()

    print('== publicação bloqueada é clara e a prévia avisa')
    adm.wait_for_selector('.ve-left'); adm.frame_locator('iframe.pv-frame').locator('#inicio h1').wait_for(); time.sleep(.5)
    adm.click('.ve-left .ve-add >> nth=0'); adm.click('.lib-card:has(b:text-is("Vídeo"))'); time.sleep(1.5)
    fr = [f for f in adm.frames if 'preview.html' in f.url][-1]
    ok(wait(lambda: fr.evaluate("[...document.querySelectorAll('.ve-incomplete')].some(x => /Não vai para a loja/.test(x.dataset.issue))")), 'prévia marca o vídeo sem link: “não vai para a loja”')
    adm.click('.ve-right .btn:not(.ghost)'); time.sleep(.6)
    ok(adm.inner_text('.ve-status').startswith('Não publicado.'), 'barra de status: “Não publicado.” com o motivo (' + adm.inner_text('.ve-status') + ')')
    adm.screenshot(path=OUT + '/editor-nao-publicado.png')
    adm.click('.ve-panel button[aria-label^="Remover"], .ve-panel .comp-del') if adm.locator('.ve-panel .comp-del').count() else None
    adm.keyboard.press('Control+z'); time.sleep(.3)

    # ---------------- 2. carrossel multimídia ----------------
    print('== carrossel com fotos e vídeos')
    adm.goto(B + '/admin.html#/painel'); time.sleep(1.5)  # sai do editor (ele salva o próprio rascunho ao sair)
    w = api('admin/site/editor')['j']['working']
    w['sections'] = [x for x in w['sections'] if not any(c.get('type') == 'video' and not c.get('videoId') and not c.get('src') for c in x['payload']['components'])]
    items = [{'kind': 'image', 'src': red, 'alt': 'Banner vermelho', 'title': 'Semana do Pix', 'text': 'Ofertas em toda a loja.'},
             {'kind': 'video', 'source': 'youtube', 'videoId': YT, 'title': 'Apresentação'},
             {'kind': 'image', 'src': blue, 'alt': 'Produto azul', 'fit': 'contain'},
             {'kind': 'video', 'source': 'upload', 'src': mp4},
             {'kind': 'image', 'src': green, 'alt': 'Campanha verde'}]
    w['sections'].append({'id': 'tmp-galeria', 'hidden': False, 'payload': {'name': 'Galeria multimídia', 'slot': 'topo', 'components': [{'id': 'g1', 'type': 'gallery', 'layout': 'carousel', 'perView': 'one', 'ratio': '16:9', 'autoplay': True, 'interval': 3, 'images': items}]}})
    api_put = adm.evaluate("w => fetch('/api/admin/site/editor', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ working: w }) }).then(r => r.status)", w)
    adm.goto(B + '/admin.html#/site'); adm.reload(); adm.wait_for_selector('.ve-left'); adm.frame_locator('iframe.pv-frame').locator('#inicio h1').wait_for()
    adm.click('.ve-left .ve-row:has-text("Galeria multimídia") .ve-row-main'); time.sleep(.4)
    adm.click('.ve-panel .comp:has-text("Carrossel") .comp-head, .ve-panel .comp >> nth=0') if adm.locator('.ve-panel .comp').count() else None
    time.sleep(.4)
    rows = lambda: adm.locator('.ve-panel .media-items .mi-row').count()
    ok(rows() == 5, 'editor lista 5 itens (fotos e vídeos na mesma lista)')
    adm.click('.ve-panel .mi-row >> nth=0 >> [aria-label^="Duplicar"]'); ok(rows() == 6, 'duplicar item')
    adm.click('.ve-panel .mi-row >> nth=1 >> [aria-label^="Remover"]'); ok(rows() == 5, 'remover item')
    adm.click('.ve-panel .mi-row >> nth=2 >> [aria-label^="Ocultar"]'); ok(adm.locator('.ve-panel .mi-row.is-hidden').count() == 1, 'ocultar item')
    adm.click('.ve-panel .mi-row >> nth=4 >> [aria-label^="Subir"]'); time.sleep(.3)
    order = adm.eval_on_selector_all('.ve-panel .mi-row > .mi-body > b', 'l => l.map(x => x.textContent)')
    ok(order[3].startswith('Foto') and order[4].startswith('Vídeo'), 'reorganizar: ' + ' / '.join(order))
    ok(wait(lambda: 'Rascunho salvo' in adm.inner_text('.ve-status'), 6), 'rascunho salvo')
    adm.click('.ve-right .btn:not(.ghost)')
    ok(wait(lambda: any('Galeria multimídia' == s.get('name') for s in api('catalog')['j']['sections'])), 'publicado')
    for vp, name in [((1280, 900), 'computador'), ((390, 844), 'celular')]:
        pg = client(vp); pg.goto(B + '/'); pg.wait_for_selector('.mslider')
        n = pg.evaluate("document.querySelectorAll('.mslider .ms-slide').length")
        ok(n == 4, name + ': 4 itens visíveis (o oculto ficou de fora)')
        kinds = pg.evaluate("[...document.querySelectorAll('.mslider .ms-slide')].map(s => s.querySelector('.is-video') ? (s.querySelector('video') ? 'vídeo próprio' : 'YouTube') : 'foto')")
        print('     ordem na loja:', kinds)
        idx = lambda: pg.evaluate("[...document.querySelectorAll('.mslider .ms-dot')].findIndex(d => d.classList.contains('on'))")
        ok(wait(lambda: idx() == 0, 1) and (time.sleep(3.6) or idx() == 0), name + ': fora da tela o carrossel não avança')
        pg.eval_on_selector('.mslider', 'e => e.scrollIntoView({ block: "center" })'); pg.mouse.move(2, 2)
        ok(wait(lambda: idx() >= 1, 5), name + ': avanço automático quando aparece na tela')
        pg.click('.mslider .ms-btn.prev'); ok(wait(lambda: idx() == 0, 2), name + ': seta anterior')
        pg.focus('.mslider'); pg.keyboard.press('ArrowRight'); ok(wait(lambda: idx() == 1, 2), name + ': teclado')
        if name == 'computador':
            # Vídeo próprio tocando: o carrossel não troca sozinho; trocar manualmente pausa o vídeo.
            k = kinds.index('vídeo próprio'); pg.click('.mslider .ms-dot >> nth=%d' % k); time.sleep(.6)
            pg.evaluate("document.querySelector('.mslider video').muted = false; document.querySelector('.mslider video').play()"); time.sleep(.2)
            pg.mouse.move(5, 5); time.sleep(4.2)
            ok(idx() == k, 'vídeo tocando: o carrossel não avança sozinho')
            pg.click('.mslider .ms-btn.next'); time.sleep(.3)
            ok(pg.evaluate("document.querySelector('.mslider video').paused"), 'trocar de item pausa o vídeo anterior')
            pg.click('.mslider .ms-dot >> nth=%d' % kinds.index('YouTube')); time.sleep(.5)
            pg.click('.mslider .ms-slide[aria-hidden="false"] .video-play')
            ok(pg.evaluate("!!document.querySelector('.mslider iframe[data-player=youtube]')"), 'YouTube dentro do carrossel carrega só no clique')
            pg.screenshot(path=OUT + '/carrossel-multimidia.png')
        pg.context.close()

    # ---------------- 3. topo híbrido ----------------
    print('== carrossel do topo')
    cats = api('catalog')['j']
    prods = [x['id'] for x in cats['products']]; cat0 = cats['categories'][0]['id']; brand = next(x['brand'] for x in cats['products'] if x.get('brand'))
    adm.goto(B + '/admin.html#/site?topo'); adm.reload(); adm.wait_for_selector('.ve-left'); fl = adm.frame_locator('iframe.pv-frame'); fl.locator('#inicio h1').wait_for()
    adm.click('.ve-left button:has-text("Carrossel do topo")'); adm.wait_for_selector('.ve-panel h2:text-is("Carrossel do topo")')
    ok(adm.locator('.ve-panel [role=tab]').all_inner_texts() == ['Conteúdo', 'Aparência', 'Agendamento'], 'abas Conteúdo, Aparência e Agendamento')
    def add(kind):
        adm.click('.ve-panel button:has-text("Adicionar slide")'); adm.click('.ve-panel .kind-pick .lib-card:has(b:text-is("%s"))' % kind); time.sleep(.3)
    add('Foto ou banner'); adm.click('.ve-panel .slide-edit button:has-text("Escolher imagem")'); adm.wait_for_selector('dialog[open] .pick-card, dialog[open] [data-url], dialog[open] img')
    adm.click('dialog[open] img >> nth=0'); adm.click('dialog[open] .btn:not(.ghost):has-text("Usar"), dialog[open] button:has-text("Escolher")') if adm.locator('dialog[open] .btn:not(.ghost)').count() else None
    time.sleep(.4)
    if adm.locator('dialog[open]').count(): adm.keyboard.press('Escape')
    sl = lambda: adm.evaluate("JSON.parse(JSON.stringify(window.__lastHero||null))")
    # Completa o slide de foto (descrição) e adiciona os demais pelo próprio painel
    if adm.locator('.ve-panel .slide-edit input[maxlength="160"]').count(): adm.fill('.ve-panel .slide-edit input[maxlength="160"]', 'Vitrine de fim de ano')
    adm.fill('.ve-panel .slide-edit details input[maxlength="120"]', 'Fim de ano Acanto')
    add('Produto'); add('Categoria'); adm.select_option('.ve-panel .slide-edit select', cat0)
    add('Marca'); adm.select_option('.ve-panel .slide-edit select', brand)
    add('Vídeo'); adm.fill('.ve-panel .slide-edit input[placeholder="https://youtu.be/…"]', 'https://youtu.be/' + YT + '?si=x'); time.sleep(.3)
    add('Livre'); adm.fill('.ve-panel .slide-edit input[maxlength="120"]', 'Lançamento em breve')
    ok(adm.locator('.ve-panel .media-items > .mi-row').count() == 6, '6 slides de tipos diferentes no mesmo carrossel')
    adm.click('.ve-panel .mi-row >> nth=5 >> [aria-label^="Subir"]'); time.sleep(.2)
    adm.click('.ve-panel [role=tab]:text-is("Agendamento")'); dates = adm.locator('.ve-panel input[type=datetime-local]')
    dates.nth(2 * 4).fill('2027-12-01T00:00'); dates.nth(2 * 4).dispatch_event('change'); time.sleep(.2)
    adm.click('.ve-panel [role=tab]:text-is("Aparência")'); adm.click('.ve-panel .segment label:has-text("Compacta")')
    adm.select_option('.ve-panel select', '5'); time.sleep(.3)
    fr = [f for f in adm.frames if 'preview.html' in f.url][0]
    ok(wait(lambda: fr.evaluate("document.querySelector('#carousel').classList.contains('h-compact')")), 'prévia aplica a aparência (altura compacta)')
    nprev = fr.evaluate("document.querySelectorAll('#carousel .slide').length")
    adm.screenshot(path=OUT + '/topo-editor.png')
    ok(wait(lambda: 'Rascunho salvo' in adm.inner_text('.ve-status'), 6), 'rascunho salvo')
    adm.click('.ve-right .btn:not(.ghost)'); time.sleep(1.5)
    hero = api('catalog')['j']['settings']['hero']
    print('     publicado:', [s['kind'] for s in hero['slides']], 'status:', adm.inner_text('.ve-status'))
    ok(len(hero['slides']) == 5 and hero['height'] == 'compact' and hero['interval'] == 5, 'publicado: 5 slides no ar (o agendado para 2027 ainda não), altura e tempo')
    for vp, name in [((1280, 900), 'computador'), ((390, 844), 'celular')]:
        pg = client(vp); pg.goto(B + '/'); pg.wait_for_selector('#carousel .slide')
        info = pg.evaluate("[...document.querySelectorAll('#carousel .slide')].map(s => [...s.classList].filter(c => c.startsWith('k-') || c === 'full').join(' ') || 'produto')")
        print('     ' + name + ':', info)
        ok(info[0].startswith('k-image') and 'k-category' in ' '.join(info) and 'k-brand' in ' '.join(info) and 'k-video' in ' '.join(info), name + ': topo híbrido (foto, produto, categoria, marca, vídeo, destaques)')
        ok(pg.evaluate("!document.querySelector('#carousel iframe')"), name + ': vídeo do topo não carrega o player antes do clique')
        ok(pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), name + ': sem rolagem lateral')
        pg.screenshot(path=OUT + '/topo-' + name + '.png')
        pg.reload(); pg.wait_for_selector('#carousel .slide'); ok(pg.evaluate("document.querySelector('#carousel .slide.k-image') !== null"), name + ': continua igual depois de recarregar')
        pg.context.close()

    # ---------------- 4. ciclo de vida pela lista de produtos ----------------
    print('== ocultar, arquivar, restaurar e excluir')
    hero_prod = next(s['ref'] for s in hero['slides'] if s['kind'] == 'product')
    adm.goto(B + '/admin.html#/produtos'); adm.reload(); adm.wait_for_selector('.prod-row')
    def menu(pid, label):
        row = adm.locator('.prod-row:has(a[href="#/produtos/%s"])' % pid); row.locator('details.row-menu summary').click(); row.locator('.menu button:text-is("%s")' % label).click()
        adm.click('dialog[open] .btn:not(.ghost)'); time.sleep(.8)
    menu(hero_prod, 'Arquivar')
    ok(adm.locator('.prod-row a[href="#/produtos/%s"]' % hero_prod).count() == 0, 'arquivado sai da lista principal')
    adm.click('.chip-a:has-text("Arquivados")'); ok(adm.locator('.prod-row a[href="#/produtos/%s"]' % hero_prod).count() == 1, 'aparece no filtro Arquivados')
    pg = client(); pg.goto(B + '/'); pg.wait_for_selector('#carousel .slide')
    ok(not pg.evaluate("[...document.querySelectorAll('#carousel a')].some(a => a.getAttribute('href') === '/produtos/%s')" % hero_prod), 'topo: slide do produto arquivado some, sem slide quebrado')
    pg.fill('#hero-q', hero_prod.split('-')[0]); time.sleep(.6)
    ok(not pg.evaluate("[...document.querySelectorAll('#hero-results a')].some(a => a.getAttribute('href') === '/produtos/%s')" % hero_prod), 'busca não encontra o arquivado')
    ok(pg.evaluate("fetch('/produtos/%s').then(r => r.status)" % hero_prod) == 404, 'página do arquivado: 404')
    pg.context.close()
    menu(hero_prod, 'Restaurar')
    adm.click('.chip-a:has-text("Ocultos")'); ok(adm.locator('.prod-row a[href="#/produtos/%s"]' % hero_prod).count() == 1, 'restaurado volta como Oculto')
    # exclusão: um produto que está numa prateleira é bloqueado; outro sem dependências é excluído
    shelf_ids = [i for s in api('catalog')['j']['sections'] for c in s['components'] if c['type'] == 'products' for i in c.get('productIds', [])]
    free = next(x for x in prods if x not in shelf_ids and x != hero_prod)
    adm.click('.chip-a:has-text("Todas")'); menu(free, 'Arquivar'); adm.click('.chip-a:has-text("Arquivados")')
    row = adm.locator('.prod-row:has(a[href="#/produtos/%s"])' % free); row.locator('details.row-menu summary').click(); row.locator('.menu button:has-text("Excluir definitivamente")').click()
    adm.wait_for_selector('dialog[open] input[placeholder="EXCLUIR"]')
    ok(adm.is_disabled('dialog[open] .btn.danger'), 'excluir só libera depois de digitar EXCLUIR')
    adm.screenshot(path=OUT + '/excluir-produto.png')
    adm.fill('dialog[open] input[placeholder="EXCLUIR"]', 'excluir'); adm.click('dialog[open] .btn.danger'); time.sleep(1)
    ok(not any(x['id'] == free for x in api('admin/catalog')['j']['products']), 'produto excluído de vez')
    st = adm.evaluate("fetch('/produtos/%s').then(r => r.status)" % free); ok(st == 410, 'endereço antigo responde 410 (saiu de vez)')
    ok(not errs, 'sem erros de JavaScript %s' % errs)
    b.close()
print('multimídia ok')
