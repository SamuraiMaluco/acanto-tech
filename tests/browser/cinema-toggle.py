"""Play/Pause das vitrines com vídeo de fundo: posição, tamanho, sobreposição e funcionamento.

Servidor de simulação com o cenário mobile (vitrines "Vitrine com vídeo" e "Vitrine AirPods"):
  MOCK_ADMIN=true MOCK_PRICES=true MOCK_MEDIA_QA=true MOCK_MOBILE_QA=true PORT=4310 \
    node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
Uso: python3 tests/browser/cinema-toggle.py [pasta-das-capturas] [json-com-posicoes-do-computador-de-referencia]
"""
import json, os, sys
from playwright.sync_api import sync_playwright

B = 'http://localhost:4310'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qa-cin'; os.makedirs(OUT, exist_ok=True)
REF = sys.argv[2] if len(sys.argv) > 2 else None
ok_n = fail_n = 0
def ok(cond, msg, extra=''):
    global ok_n, fail_n
    if cond: ok_n += 1
    else: fail_n += 1; print('  FALHA', msg, extra)

MEASURE = """(i)=>{const c=document.querySelectorAll('.cin:has(video)')[i]; c.scrollIntoView({block:'center'});
  const t=c.querySelector(':scope > .amb-toggle'), cr=c.getBoundingClientRect(), tr=t.getBoundingClientRect(), cs=getComputedStyle(t);
  const hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const over=[...c.querySelectorAll('.cin-body *, .cin-product img, .btn, a')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&getComputedStyle(e).visibility!=='hidden'&&hit(tr,r)}).map(e=>e.tagName+'.'+(typeof e.className==='string'?e.className.split(' ')[0]:''));
  return {w:tr.width,h:tr.height,radius:cs.borderRadius,top:tr.top-cr.top,right:cr.right-tr.right,bottom:cr.bottom-tr.bottom,inside:tr.left>=cr.left&&tr.right<=cr.right&&tr.top>=cr.top&&tr.bottom<=cr.bottom,
    over:[...new Set(over)], bg:cs.backgroundColor, label:t.getAttribute('aria-label'), name:c.querySelector('.cin-title').innerText}}"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for w in (320, 360, 375, 390, 412, 414, 430):
        c = br.new_context(viewport={'width': w, 'height': 800}, is_mobile=True, has_touch=True, device_scale_factor=2.625)
        c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}")
        pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.cin video'); pg.wait_for_timeout(800)
        n = pg.evaluate("document.querySelectorAll('.cin:has(video)').length")
        for i in range(n):
            m = pg.evaluate(MEASURE, i); pg.wait_for_timeout(500); m = pg.evaluate(MEASURE, i)
            tag = f'{w}px {m["name"].split(chr(10))[0]}'
            ok(m['w'] >= 44 and m['h'] >= 44 and abs(m['w'] - m['h']) < .5 and m['radius'] == '50%', f'{tag}: círculo de 44 × 44 px ou mais', m)
            ok(m['inside'] and 8 <= m['top'] <= 20 and 8 <= m['right'] <= 20, f'{tag}: canto superior direito, dentro das margens', m)
            ok(not m['over'], f'{tag}: não cobre texto, produto nem botões', m['over'])
            ok(m['bg'].startswith('rgba(10, 10, 12'), f'{tag}: fundo semitransparente', m['bg'])
            if w in (320, 390, 430):
                cl = pg.evaluate(f"(()=>{{const r=document.querySelectorAll('.cin:has(video)')[{i}].getBoundingClientRect();return {{x:0,y:r.top+scrollY,width:innerWidth,height:r.height}}}})()")
                pg.screenshot(path=f'{OUT}/vitrine{i + 1}-{w}.png', clip=cl, full_page=True)
        # Play/Pause continua funcionando (tocar pausa, tocar de novo volta a tocar)
        pg.evaluate("document.querySelector('.cin:has(video)').scrollIntoView({block:'center'})"); pg.wait_for_timeout(1500)
        v = "document.querySelector('.cin:has(video) video')"
        playing = pg.evaluate(f"!{v}.paused"); t = pg.locator('.cin:has(video) > .amb-toggle').first
        lab0 = t.get_attribute('aria-label'); t.tap(); pg.wait_for_timeout(400)
        paused = pg.evaluate(f"{v}.paused"); lab1 = t.get_attribute('aria-label'); t.tap(); pg.wait_for_timeout(600)
        ok(playing and paused and pg.evaluate(f"!{v}.paused") and lab0 != lab1, f'{w}px: Play/Pause funciona e o rótulo acessível muda', (playing, paused, lab0, lab1))
        ok(pg.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && innerWidth <= document.documentElement.clientWidth + 1"), f'{w}px: sem excedente lateral')
        c.close()
    # computador: mesma posição de antes (canto inferior direito, 14 px)
    desk = {}
    for w in (1024, 1440):
        c = br.new_context(viewport={'width': w, 'height': 900}); c.add_init_script("try{localStorage.setItem('acanto:abertura:v1','1')}catch(e){}")
        pg = c.new_page(); pg.goto(B + '/'); pg.wait_for_selector('.cin video'); pg.wait_for_timeout(800)
        for i in range(pg.evaluate("document.querySelectorAll('.cin:has(video)').length")):
            m = pg.evaluate(MEASURE, i); desk[f'{w}#{i}'] = {k: m[k] for k in ('w', 'h', 'right', 'bottom')}
        c.close()
    if REF and os.path.exists(REF):
        ref = json.load(open(REF)); ok(ref == desk, 'computador: Play/Pause na mesma posição e tamanho de antes', (ref, desk))
    else:
        json.dump(desk, open(os.path.join(OUT, 'computador.json'), 'w')); print('posições do computador gravadas em', OUT)
    br.close()
print(f'\n{ok_n} ok, {fail_n} falha(s)')
sys.exit(1 if fail_n else 0)
