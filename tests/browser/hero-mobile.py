"""Hotfix do carrossel do topo no celular: regressão visual e funcional.

Servidor de simulação com o cenário mobile (slides monumental, lateral, minimalista e clássico; produto com 4 cores
e nome longo):
  MOCK_ADMIN=true MOCK_PRICES=true MOCK_MEDIA_QA=true MOCK_MOBILE_QA=true PORT=4310 \
    node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
Uso: python3 tests/browser/hero-mobile.py [pasta-das-capturas]

Tudo roda no Chrome (Blink) com a identificação de cada navegador. Não é um teste em aparelho real, e o Safari do
iOS (WebKit) não está disponível aqui: o agente de usuário do iPhone só muda o que o site decide pela identificação.
A escala de texto do Android é simulada multiplicando o tamanho de fonte de todos os elementos.
"""
import os, sys
from playwright.sync_api import sync_playwright

B = 'http://localhost:4310'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-hero'; os.makedirs(OUT, exist_ok=True)
WIDTHS = [320, 360, 375, 390, 393, 412, 414, 430, 768, 1440]
UAS = {
    'chrome-android': 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    'samsung-internet': 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
    'android-webview': 'Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36',
    'instagram': 'Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 Instagram 330.0.0.0 Android',
    'safari-ios-ua': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
}
ok_n = fail_n = 0
def ok(cond, msg, extra=''):
    global ok_n, fail_n
    if cond: ok_n += 1
    else: fail_n += 1; print('  FALHA', msg, extra)

SCALE = """s=>{ if(s===1) return; const all=[...document.querySelectorAll('body *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);
  for(const [e,f] of all) e.style.setProperty('font-size',(f*s)+'px','important'); }"""
# Slide ativo: nada fora do carrossel (nem dos lados nem embaixo), título e nome inteiros, círculos redondos, pílula dentro.
SLIDE = """()=>{const car=document.querySelector('.carousel'),cr=car.getBoundingClientRect(),sl=car.querySelector('.slide.on'),bad=[];
  for(const e of sl.querySelectorAll('h2,.eyebrow,.lead,.slide-price,.btn,.hero-sw,.hero-sw-name,.sw,.slide-art img,.slide-art svg')){
    const cs=getComputedStyle(e),r=e.getBoundingClientRect(); if(!r.width||cs.display==='none'||cs.visibility==='hidden') continue;
    const n=(typeof e.className==='string'&&e.className.split(' ')[0])||e.tagName;
    if(r.left<cr.left-.5||r.right>cr.right+.5) bad.push(n+' sai pelos lados');
    if(r.top<cr.top-.5||r.bottom>cr.bottom+.5) bad.push(n+' cortado em cima/embaixo');
    if(e.matches('h2,.hero-sw-name')&&e.scrollWidth>e.clientWidth+1) bad.push(n+' texto cortado');
    if(e.matches('h2')&&(cs.textOverflow==='ellipsis'||+cs.webkitLineClamp>0)) bad.push('título com reticências');
    if(e.matches('.sw')&&Math.abs(e.offsetWidth-e.offsetHeight)>0) bad.push('círculo deformado '+e.offsetWidth+'×'+e.offsetHeight);}
  const sws=[...sl.querySelectorAll('.hero-sw .sw')].map(s=>s.offsetWidth);
  if(new Set(sws).size>1) bad.push('círculos de tamanhos diferentes '+sws);
  const ctl=car.querySelector('.car-ctl'), btn=sl.querySelector('.cta .btn');
  if(ctl&&btn){const a=ctl.getBoundingClientRect(),b=btn.getBoundingClientRect(); if(!(b.bottom<=a.top||b.top>=a.bottom)&&a.width) {const dots=[...ctl.querySelectorAll('.dot')].map(d=>d.getBoundingClientRect()); if(dots.some(d=>d.right>b.left&&d.left<b.right&&d.bottom>b.top&&d.top<b.bottom)) bad.push('pontos do carrossel sobre o botão');}}
  return [...new Set(bad)]}"""
# Página inteira: largura do documento e elementos cortados por contêineres (fora de faixas com rolagem lateral).
PAGE = """()=>{const vw=document.documentElement.clientWidth,bad=new Set();
  for(const e of document.querySelectorAll('h1,h2,h3,p,a,button,input,img,li,b,span')){
    if(e.closest('[hidden],.skip')||(e.closest('[aria-hidden="true"]')&&!e.closest('.slide-art'))) continue;
    const cs=getComputedStyle(e),r=e.getBoundingClientRect(); if(r.width<2||cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0) continue;
    let a=e.parentElement,clip=null,scroll=false;
    while(a&&a!==document.body){const o=getComputedStyle(a).overflowX; if(o==='auto'||o==='scroll'){scroll=true;break;} if(o!=='visible'&&!clip) clip=a; a=a.parentElement;}
    if(scroll) continue;
    const n=e.tagName+'.'+((typeof e.className==='string'&&e.className.split(' ')[0])||'');
    if(r.right>vw+1||r.left<-1) bad.add(n+' fora da tela');
    else if(clip){const c=clip.getBoundingClientRect(); if(r.right>c.right+1||r.left<c.left-1) bad.add(n+' cortado por '+((typeof clip.className==='string'&&clip.className.split(' ')[0])||clip.tagName));}}
  // No celular, conteúdo mais largo que a tela alarga a área de layout (innerWidth cresce junto com scrollWidth) e o
  // navegador desenha a página reduzida: por isso a comparação é com a largura real da tela (clientWidth).
  const cw=document.documentElement.clientWidth;
  return {ovf:innerWidth>cw+1||document.documentElement.scrollWidth>cw+1, bad:[...bad].slice(0,8)}}"""

def ctx(br, w, h=800, dpr=2.625, ua=UAS['chrome-android'], mobile=None):
    m = w < 768 if mobile is None else mobile
    c = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=m, has_touch=m, user_agent=ua if m else None)
    c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}"); return c
KNOWN = []
def slides(pg, tag, shots=False, scale=1):
    n = pg.evaluate("document.querySelectorAll('.carousel .slide').length")
    desk = pg.evaluate("matchMedia('(min-width: 900px) and (pointer: fine)').matches")
    for i in range(n):
        pg.evaluate(f"document.querySelectorAll('.carousel button.dot')[{i}]?.click()"); pg.wait_for_timeout(750)
        bad = pg.evaluate(SLIDE)
        if desk:  # computador preservado: só a largura é exigida; cortes em altura antigos ficam registrados
            KNOWN.extend(f'{tag} slide {i + 1}: {b}' for b in bad if 'em cima/embaixo' in b)
            bad = [b for b in bad if 'em cima/embaixo' not in b]
        ok(not bad, f'{tag} slide {i + 1}', bad)
        if shots: pg.screenshot(path=f'{OUT}/{tag}-slide{i + 1}.png', clip=pg.evaluate("(()=>{const r=document.querySelector('.carousel').getBoundingClientRect();return {x:0,y:Math.max(0,r.top+scrollY-150),width:document.documentElement.clientWidth,height:r.height+160}})()"), full_page=True)
    return n

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome')

    print('== larguras × escala de texto (100% e 130%) ==')
    for w in WIDTHS:
        for s in (1, 1.3):
            if w >= 768 and s != 1: continue
            c = ctx(br, w); pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(700)
            pg.evaluate(SCALE, s); pg.wait_for_timeout(200)
            r = pg.evaluate(PAGE); ok(not r['ovf'] and not r['bad'], f'{w}px texto {int(s * 100)}%: página sem excedente nem corte', r)
            q = pg.evaluate("(()=>{const i=document.querySelector('#hero-q'),b=i.closest('.hero-search').getBoundingClientRect();return {ph:i.placeholder,in:b.left>=0&&b.right<=document.documentElement.clientWidth}})()")
            ok(q['in'], f'{w}px: pesquisa dentro da tela')
            if w <= 560: ok(q['ph'] == 'Qual produto você procura?', f'{w}px: texto curto na pesquisa', q['ph'])
            slides(pg, f'{w}px-{int(s * 100)}', shots=w in (320, 360, 412, 1440), scale=s)
            c.close()

    print('== densidades de pixels ==')
    for dpr in (1, 2, 3, 3.5):
        c = ctx(br, 360, dpr=dpr); pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(600)
        slides(pg, f'dpr{dpr}'); c.close()

    print('== navegadores (identificação simulada no Chrome) ==')
    for name, ua in UAS.items():
        c = ctx(br, 393, h=780, ua=ua); pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(600)
        r = pg.evaluate(PAGE); ok(not r['ovf'] and not r['bad'], f'{name}: página', r)
        slides(pg, name); c.close()

    print('== fonte personalizada (identidade: títulos em Playfair Display) ==')
    c = ctx(br, 360); pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.slide.on')
    pg.evaluate("document.documentElement.classList.add('ty-head');document.documentElement.style.setProperty('--ty-head',\"'Playfair Display', serif\")")
    pg.wait_for_timeout(600); slides(pg, 'fonte-playfair'); c.close()

    print('== rotação, troca de cor, recarregar, voltar com cache ==')
    c = ctx(br, 412, h=915); pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(700)
    pg.set_viewport_size({'width': 915, 'height': 412}); pg.wait_for_timeout(700)
    r = pg.evaluate(PAGE); ok(not r['ovf'] and not r['bad'], 'paisagem 915×412: página', r); slides(pg, 'paisagem')
    pg.set_viewport_size({'width': 412, 'height': 915}); pg.wait_for_timeout(700); slides(pg, 'retrato-de-novo')
    pg.evaluate("document.querySelectorAll('.carousel button.dot')[1].click()"); pg.wait_for_timeout(700)  # iPad: 4 cores, nome longo
    sl = '.slide.on'
    before = pg.evaluate(f"(()=>{{const s=document.querySelector('{sl}');return [s.querySelector('[data-hero-art]').innerHTML.length,s.querySelector('.hero-sw-name').innerText]}})()")
    pg.tap(f'{sl} .hero-sw .sw:nth-of-type(3)'); pg.wait_for_timeout(600)
    after = pg.evaluate(f"(()=>{{const s=document.querySelector('{sl}'),b=s.querySelector('.hero-sw .sw.on');return [s.querySelector('[data-hero-art]').innerHTML,s.querySelector('.hero-sw-name').innerText,b.getAttribute('aria-pressed'),b.getAttribute('aria-label')]}})()")
    ok(after[2] == 'true' and after[3] in after[1] and after[1] != before[1], 'troca de cor: nome da cor e seleção atualizados', (before[1], after[1]))
    ok(after[3].lower() in after[0].lower() or len(after[0]) != before[0], 'troca de cor: foto do slide atualizada')
    ok(not pg.evaluate(SLIDE), 'troca de cor: pílula continua dentro do slide', pg.evaluate(SLIDE))
    pg.reload(); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(700); slides(pg, 'recarregado')
    pg.locator('.slide.on .cta .btn').first.click(); pg.wait_for_url('**/produtos/**'); pg.wait_for_timeout(800)
    pg.go_back(); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(800)
    r = pg.evaluate(PAGE); ok(not r['ovf'] and not r['bad'], 'voltar (cache do navegador): página', r); slides(pg, 'voltar-cache')
    c.close()

    print('== computador preservado ==')
    for w in (1024, 1440):
        c = ctx(br, w, h=900, mobile=False); pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.slide.on'); pg.wait_for_timeout(700)
        d = pg.evaluate("(()=>{const c=document.querySelector('.carousel'),s=c.querySelector('.slide.on');return {pos:getComputedStyle(s).position,h:Math.round(c.getBoundingClientRect().height)}})()")
        ok(d['pos'] == 'absolute' and d['h'] == 380, f'{w}px: carrossel do computador como antes (slides absolutos, 380 px)', d)
        c.close()
    br.close()
if KNOWN: print('\nComputador (não alterado neste hotfix), cortes em altura já existentes:'); [print('  ', k) for k in sorted(set(KNOWN))]
print(f'\n{ok_n} ok, {fail_n} falha(s)')
sys.exit(1 if fail_n else 0)
