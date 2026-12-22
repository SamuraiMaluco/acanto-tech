"""Auditoria mobile em navegador real (Chrome), com iPhone e Android simulados.

Servidor de simulação com o cenário mobile:
  MOCK_ADMIN=true MOCK_PRICES=true MOCK_MEDIA_QA=true MOCK_MOBILE_QA=true PORT=4310 \
    node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
Uso: python3 tests/browser/mobile.py [pasta-das-capturas]
Nada é enviado ao WhatsApp: a mensagem é conferida na janela de revisão, antes do botão "Abrir o WhatsApp".
"""
import json, os, sys, urllib.request
from playwright.sync_api import sync_playwright

B = 'http://localhost:4310'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-mobile'
os.makedirs(OUT, exist_ok=True)
QA = json.load(urllib.request.urlopen(B + '/__qa'))
CAT = json.load(urllib.request.urlopen(B + '/api/catalog'))
ok = fail = 0
def check(name, cond, extra=''):
    global ok, fail
    if cond: ok += 1; print('  ok  ', name)
    else: fail += 1; print('  FALHA', name, extra)

# Conteúdo mais largo que a tela alarga a área de layout do celular (innerWidth cresce junto): compara com a tela real.
NO_OVERFLOW = "innerWidth <= document.documentElement.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"
def ctx_for(br, dev, **kw):
    c = br.new_context(**{**dev, **kw}); c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}"); return c
def stage_src(pg): return pg.evaluate("(document.querySelector('.pdp .stage img')||{}).getAttribute ? document.querySelector('.pdp .stage img').getAttribute('src') : ''")
def bar(pg): return pg.evaluate("(()=>{const b=document.querySelector('.buybar');if(!b)return null;const s=getComputedStyle(b),r=b.getBoundingClientRect();return {vis:s.visibility!=='hidden'&&r.top<innerHeight-2,top:r.top,h:r.height,text:b.textContent.replace(/\\s+/g,' '),min:Math.min(...[...b.querySelectorAll('.bb-info *')].map(e=>parseFloat(getComputedStyle(e).fontSize)))}})()")

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    devices = [('iphone', p.devices['iPhone 13']), ('android', p.devices['Pixel 7'])]
    for label, dev in devices:
        dev = {k: v for k, v in dev.items() if k != 'default_browser_type'}
        print(f'\n== {label} ({dev["viewport"]["width"]}×{dev["viewport"]["height"]}) ==')
        c = ctx_for(br, dev); pg = c.new_page(); errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))

        # 1–2. Cores × fotos no Series 11 (Preto e Rosa com foto; Prata sem foto, como o caso relatado).
        pg.goto(B + '/produtos/watch-series-11'); pg.wait_for_timeout(1500)
        g = pg.evaluate("(()=>{const g=document.querySelector('.pdp .gallery').getBoundingClientRect(),s=document.querySelector('.pdp .swatches').getBoundingClientRect();return s.top-g.bottom})()")
        check('cores logo abaixo da foto (< 90 px)', g < 90, g)
        sizes = pg.evaluate("[...document.querySelectorAll('.pdp .sw')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]})")
        check('botões de cor com 44 × 44 px ou mais', all(w >= 44 and h >= 44 for w, h in sizes), sizes)
        check('Preto: foto do Preto', stage_src(pg) == QA['wPreto'])
        pg.evaluate("scrollTo(0, 240)"); pg.wait_for_timeout(200); y0 = pg.evaluate('scrollY')
        pg.tap('.pdp .sw[data-color="2"]'); pg.wait_for_timeout(400)
        check('Rosa: foto do Rosa', stage_src(pg) == QA['wRosa'], stage_src(pg))
        check('Rosa: miniatura do Rosa marcada', pg.evaluate("document.querySelector('.thumb.on img').getAttribute('src')") == QA['wRosa'])
        check('Rosa: nome, marca de seleção e aria-pressed', pg.evaluate("(()=>{const b=document.querySelector('.pdp .sw.on');return b.dataset.color==='2'&&b.getAttribute('aria-pressed')==='true'&&!!b.querySelector('.sw-dot svg')&&b.innerText.trim()==='Rosa'})()"))
        check('Rosa: resumo e barra fixa atualizados', 'Rosa' in pg.inner_text('#buy .resumo') and 'Rosa' in (bar(pg) or {}).get('text', ''))
        check('sem salto de rolagem ao escolher a cor', abs(pg.evaluate('scrollY') - y0) <= 1, (y0, pg.evaluate('scrollY')))
        check('foco continua na cor escolhida', pg.evaluate("document.activeElement.dataset.color") == '2')
        check('cor no endereço (?cor=2-rosa)', pg.evaluate("location.search") == '?cor=2-rosa')
        pg.tap('.pdp .sw[data-color="1"]'); pg.wait_for_timeout(400)
        check('Prata: não mostra a foto de outra cor', pg.query_selector('.pdp .stage img') is None)
        check('Prata: aviso de foto indisponível', 'Prata indisponível' in (pg.inner_text('.pdp .stage .ph-note') if pg.query_selector('.pdp .stage .ph-note') else ''))
        pg.screenshot(path=f'{OUT}/{label}-prata.png')
        pg.reload(); pg.wait_for_timeout(1500)
        check('recarregar mantém a cor escolhida', pg.get_attribute('.pdp .sw.on', 'data-color') == '1')

        # 4. Tamanho: preço e resumo acompanham.
        pg.goto(B + '/produtos/watch-series-11?cor=2-rosa'); pg.wait_for_timeout(1200)
        before = (bar(pg) or {}).get('text', '')
        pg.tap('[data-opt="0"][data-val="1"]'); pg.wait_for_timeout(300)
        after = (bar(pg) or {}).get('text', '')
        check('tamanho 46 mm: resumo e preço (+R$ 300) atualizados', '46 mm' in after and '3.599' in after and '3.299' in before, after)

        # 7. Barra fixa: legível, some com o bloco de negociação e no rodapé.
        pg.evaluate("scrollTo(0,0)"); pg.wait_for_timeout(500); b0 = bar(pg)
        check('barra visível no topo da página, com produto, escolha e preço', b0 and b0['vis'] and 'Apple Watch Series 11' in b0['text'] and 'Rosa · 46 mm' in b0['text'] and 'R$' in b0['text'], b0)
        check('texto da barra com 12 px ou mais', b0 and b0['min'] >= 12, b0 and b0['min'])
        pg.evaluate("document.querySelector('#buy').scrollIntoView({block:'center'})"); pg.wait_for_timeout(700)
        check('barra some quando o bloco "Sua escolha" está na tela', not bar(pg)['vis'])
        pg.evaluate("scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(700)
        check('barra some no rodapé (não cobre o rodapé)', not bar(pg)['vis'])
        check('botão flutuante do WhatsApp não compete com a barra', pg.evaluate("(()=>{const w=document.querySelector('.wa-float');return !w||getComputedStyle(w).display==='none'})()"))

        # 8. Mensagem do WhatsApp (conferida na revisão, sem abrir o WhatsApp).
        pg.evaluate("document.querySelector('#buy').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300)
        pg.tap('#buy [data-purchase]'); pg.wait_for_selector('.review .rv-msg', timeout=5000)
        msg = pg.inner_text('.review .rv-msg')
        check('mensagem do WhatsApp com cor e tamanho escolhidos', 'Rosa' in msg and '46 mm' in msg, msg[:200])
        pg.click('.review .btn.ghost')

        # 3. Troca de modelo: só o que é compatível vai junto.
        pg.evaluate("document.querySelector('.models').scrollIntoView({block:'center'})")
        pg.click('.models a.opt[href$="watch-se-3"]'); pg.wait_for_timeout(1000)
        check('troca de modelo abre o SE 3', pg.evaluate("location.pathname") == '/produtos/watch-se-3')
        check('cor sem equivalente volta à primeira disponível', pg.get_attribute('.pdp .sw.on', 'data-color') == '0')
        check('tamanho sem equivalente volta ao primeiro', pg.get_attribute('[data-opt="0"].on', 'data-val') == '0')
        # Par de produtos da mesma categoria com uma cor e uma opção de mesmo nome (iPhones do catálogo de exemplo).
        prods = [x for x in CAT['products'] if x['cat'] == 'iphone' and x.get('available') is not False]
        pair = None
        for a in prods:
            for b2 in prods:
                if a is b2: continue
                shared = [cn[0] for cn in a['colors'][1:] if cn[0] and any(cn[0] == d[0] for d in b2['colors'])]
                if shared: pair = (a, b2, shared[0]); break
            if pair: break
        if pair:
            a, b2, cname = pair; ia = [x[0] for x in a['colors']].index(cname); ib = [x[0] for x in b2['colors']].index(cname)
            pg.goto(B + '/produtos/' + a['id']); pg.wait_for_timeout(1200); pg.tap(f'.pdp .sw[data-color="{ia}"]'); pg.wait_for_timeout(300)
            link = pg.query_selector(f'.models a.opt[href$="/{b2["id"]}"]')
            if link:
                link.click(); pg.wait_for_timeout(1000)
                check(f'troca de modelo mantém a cor compatível ({cname})', pg.get_attribute('.pdp .sw.on', 'data-color') == str(ib))

        # 5. Disponibilidade.
        out = next((x for x in CAT['products'] if x.get('available') is False), None)
        if out:
            pg.goto(B + '/produtos/' + out['id']); pg.wait_for_timeout(1200)
            check('produto indisponível: botão desativado e aviso na barra', pg.is_disabled('#buy button.btn[disabled]') and 'Indisponível' in (bar(pg) or {}).get('text', ''))

        # 6. Escolha de cor na vitrine (leque de acabamentos) é levada para a página do produto.
        pg.goto(B + '/'); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelector('.fin').scrollIntoView({block:'start'})"); pg.wait_for_timeout(800)
        pg.click('.fin .fin-card[data-color="2"]'); pg.wait_for_timeout(300)
        pg.click('.fin .fin-acts a.btn:not(.ghost)'); pg.wait_for_timeout(1300)
        check('"Escolher esta cor" abre o produto na cor escolhida', pg.evaluate("location.pathname+location.search") == '/produtos/watch-series-11?cor=2-rosa' and pg.get_attribute('.pdp .sw.on', 'data-color') == '2')
        check('foto da cor escolhida na vitrine', stage_src(pg) == QA['wRosa'])

        # 10. Vídeo: só baixa perto da tela, tem capa e toca quando aparece.
        pg.goto(B + '/'); pg.wait_for_timeout(1500)
        v = pg.query_selector('.cin video')
        check('vídeo fora da tela ainda não baixou', pg.evaluate("v=>!v.getAttribute('src')", v))
        check('vídeo tem capa', pg.evaluate("v=>!!v.poster", v))
        pg.evaluate("document.querySelector('.cin').scrollIntoView({block:'center'})"); pg.wait_for_timeout(1500)
        check('vídeo carrega e toca na tela', pg.evaluate("v=>!!v.getAttribute('src') && !v.paused", v))
        tx = pg.evaluate("(()=>{const b=document.querySelector('.cin-bg').getBoundingClientRect(),t=document.querySelector('.cin-title').getBoundingClientRect();return t.top>=b.bottom-1})()")
        check('texto da vitrine abaixo do vídeo (sem sobreposição)', tx)

        # 9. Carrosséis: rolagem lateral só dentro deles.
        pg.goto(B + '/'); pg.wait_for_timeout(1500)
        t = pg.query_selector('.spot-track') or pg.query_selector('.track')
        t.scroll_into_view_if_needed(); pg.evaluate("e=>e.scrollBy({left:300})", t); pg.wait_for_timeout(500)
        check('carrossel rola para o lado', pg.evaluate("e=>e.scrollLeft", t) > 50)
        check('próximo card aparece na borda do carrossel', pg.evaluate("e=>{const k=e.children[0].getBoundingClientRect().width;return k<e.clientWidth*0.95}", t))
        check('página não rola para o lado', pg.evaluate(NO_OVERFLOW))

        # 11–12. Rodapé e ausência de rolagem lateral em todas as páginas.
        for path in ['/', '/produtos/watch-series-11', '/categorias/watch', '/#explorar']:
            pg.goto(B + path); pg.wait_for_timeout(1300)
            check(f'sem rolagem lateral {path}', pg.evaluate(NO_OVERFLOW), pg.evaluate('document.documentElement.scrollWidth'))
        pg.evaluate("scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(400)
        check('rodapé alcançável e visível', pg.evaluate("(()=>{const f=document.querySelector('#footer').getBoundingClientRect();return f.top<innerHeight})()"))
        check('sem erros de JavaScript', not errors, errors[:3])
        c.close()

    # 13. Movimento reduzido: tudo aparece sem esperar animação, vídeo parado.
    print('\n== movimento reduzido ==')
    c = ctx_for(br, {k: v for k, v in p.devices['iPhone 13'].items() if k != 'default_browser_type'}, reduced_motion='reduce'); pg = c.new_page()
    pg.goto(B + '/'); pg.wait_for_timeout(1500)
    pg.evaluate("scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(150)
    hidden = pg.evaluate("[...document.querySelectorAll('.rv, .card-img, .bt, .fin-card')].filter(e=>e.getBoundingClientRect().height>0 && +getComputedStyle(e).opacity<0.99).length")
    check('nenhum produto escondido esperando animação', hidden == 0, hidden)
    pg.evaluate("document.querySelector('.cin').scrollIntoView({block:'center'})"); pg.wait_for_timeout(1200)
    check('vídeo não toca sozinho', pg.evaluate("document.querySelector('.cin video').paused"))
    c.close()

    # Larguras pedidas: sem rolagem lateral e capturas.
    print('\n== larguras ==')
    for W in [320, 360, 375, 390, 414, 430, 768, 1024, 1440]:
        c = ctx_for(br, {'viewport': {'width': W, 'height': 844 if W < 768 else 900}, 'is_mobile': W < 768, 'has_touch': W < 768}); pg = c.new_page()
        for name, path in [('home', '/'), ('produto', '/produtos/watch-series-11?cor=2-rosa'), ('categoria', '/categorias/watch')]:
            pg.goto(B + path); pg.wait_for_timeout(1200)
            h = pg.evaluate('document.documentElement.scrollHeight')
            for y in range(0, h, 600): pg.evaluate(f'scrollTo(0,{y})'); pg.wait_for_timeout(40)
            check(f'{W}px {name}: sem rolagem lateral', pg.evaluate(NO_OVERFLOW))
            pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/{name}-{W}.png', full_page=True)
        c.close()
    br.close()
print(f'\n{ok} ok, {fail} falha(s)')
sys.exit(1 if fail else 0)
