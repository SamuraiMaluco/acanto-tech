/* Motor universal de aparência (loja e pré-visualização do painel usam o mesmo arquivo).
   Três níveis, do mais geral ao mais específico:
     1. identidade global (settings.identity: cores, fontes, medidas) → variáveis no <html>;
     2. aparência do componente / seção / célula ('look') → variáveis e classes no contêiner;
     3. estilo do elemento (linhas do Título Editorial, título da vitrine) → classes/estilo no próprio texto.
   Cada nível só define o que foi escolhido; o resto herda. Uma mudança global nunca apaga o que foi escolhido
   num componente. Nada aqui aceita CSS livre: cada valor é conferido de novo contra listas fechadas. */
(function () {
  'use strict';
  // Fontes: lista única em public/js/fonts.js (a mesma do painel e do servidor).
  var FONTS = (window.AcantoFonts && window.AcantoFonts.stack) || { system: 'var(--font)' };
  var SIZES = { xs: '12px', sm: '15px', md: 'clamp(18px, 1.6vw, 22px)', lg: 'clamp(24px, 2.4vw, 32px)', xl: 'clamp(32px, 4vw, 52px)', '2xl': 'clamp(40px, 5.6vw, 76px)', '3xl': 'clamp(48px, 7.6vw, 108px)', mega: 'clamp(56px, 10.5vw, 160px)' };
  var WEIGHTS = ['300', '400', '500', '600', '700', '800', '900'];
  var HEX = /^#[0-9a-fA-F]{6}$/, MEDIA = /^\/api\/media\/[a-f0-9-]{36}(\?v=\d{1,6})?$/;
  function num(v, lo, hi, d) { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
  function has(o, k) { return o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined && o[k] !== null; }

  /** Ajuste tipográfico parcial em um contêiner: p = 't' (títulos) ou 'b' (textos). */
  function typePatch(node, p, t) {
    if (!t || typeof t !== 'object') return;
    var y = node.style, add = function (c) { node.classList.add('lk-' + p + '-' + c); }, set = function (k, v) { y.setProperty('--lk-' + p + '-' + k, v); };
    if (has(t, 'font') && FONTS[t.font]) { set('ff', FONTS[t.font]); add('ff'); }
    if (has(t, 'size') && SIZES[t.size]) { set('fs', SIZES[t.size]); add('fs'); }
    if (has(t, 'weight') && WEIGHTS.indexOf(String(t.weight)) > -1) { set('fw', String(t.weight)); add('fw'); }
    if (has(t, 'color') && HEX.test(t.color)) { set('col', t.color); add('col'); }
    if (t.italic === true) add('it'); else if (t.italic === false) add('noit');
    if (t.underline === true) add('ul');
    if (has(t, 'align') && ['start', 'center', 'end'].indexOf(t.align) > -1) { set('al', t.align); add('al'); }
    if (has(t, 'case') && ['none', 'upper', 'lower', 'capitalize'].indexOf(t.case) > -1) { set('tt', { none: 'none', upper: 'uppercase', lower: 'lowercase', capitalize: 'capitalize' }[t.case]); add('tt'); }
    if (has(t, 'tracking')) { set('ls', (num(t.tracking, -10, 40, 0) / 100) + 'em'); add('ls'); }
    if (has(t, 'leading')) { set('lh', String(num(t.leading, 80, 200, 120) / 100)); add('lh'); }
    if (t.fill === 'gradient' && HEX.test(t.c1 || '') && HEX.test(t.c2 || '')) { set('g1', t.c1); set('g2', t.c2); add('grad'); }
    else if (t.fill === 'none') add('hollow');
    var sw = num(t.stroke, 0, 6, 0); if (sw) { set('sw', sw + 'px'); set('sc', HEX.test(t.strokeColor || '') ? t.strokeColor : '#f5f5f7'); add('stroke'); }
  }
  function typo(node, tp) { if (!tp) return; node.classList.add('lk'); typePatch(node, 't', tp.title); typePatch(node, 'b', tp.text); }

  /* ---------- fundo universal: camada atrás do conteúdo, sem mexer nos filhos ---------- */
  var videos = [];
  function claim(v) {
    var max = window.matchMedia && window.matchMedia('(max-width: 700px)').matches ? 1 : 3;
    videos = videos.filter(function (x) { return x !== v && x.isConnected && !x.paused; });
    while (videos.length >= max) videos.shift().pause();
    videos.push(v);
  }
  var reduced = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  /** observe(io): o renderizador guarda o observador para desligar ao redesenhar (kit.observe). */
  function background(node, bg, observe) {
    if (!bg || typeof bg !== 'object' || bg.kind === 'inherit' || !bg.kind) return false;
    node.classList.add('ubg');
    if (bg.kind === 'transparent') { node.classList.add('ubg-clear'); return true; }
    var layer = document.createElement('div'); layer.className = 'ubg-layer'; layer.setAttribute('aria-hidden', 'true');
    var y = layer.style;
    y.setProperty('--ubg-op', String(num(bg.opacity, 10, 100, 100) / 100));
    if (bg.kind === 'color' && HEX.test(bg.c1)) y.background = bg.c1;
    else if (bg.kind === 'gradient' && HEX.test(bg.c1) && HEX.test(bg.c2)) y.background = 'linear-gradient(' + num(bg.angle, 0, 360, 160) + 'deg, ' + bg.c1 + ', ' + bg.c2 + ')';
    else if (bg.kind === 'image' || bg.kind === 'video') {
      var pos = bg.pos || {}, pm = bg.posMobile || null;
      y.setProperty('--ubg-x', num(pos.x, 0, 100, 50) + '%'); y.setProperty('--ubg-y', num(pos.y, 0, 100, 50) + '%');
      if (pm) { y.setProperty('--ubg-xm', num(pm.x, 0, 100, 50) + '%'); y.setProperty('--ubg-ym', num(pm.y, 0, 100, 50) + '%'); }
      y.setProperty('--ubg-zoom', String(num(bg.zoom, 100, 200, 100) / 100));
      var blur = num(bg.blur, 0, 20, 0); if (blur) y.setProperty('--ubg-blur', blur + 'px');
      layer.classList.add('fit-' + (bg.fit === 'contain' ? 'contain' : 'cover'));
      var m;
      if (bg.kind === 'video' && MEDIA.test(bg.video || '')) {
        m = document.createElement('video'); m.muted = true; m.loop = true; m.playsInline = true; m.setAttribute('playsinline', ''); m.setAttribute('muted', '');
        m.preload = 'metadata'; if (MEDIA.test(bg.poster || '')) m.poster = bg.poster;
        m.src = bg.video;
        if (!reduced() && 'IntersectionObserver' in window) {
          var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { claim(m); var pr = m.play(); if (pr && pr.catch) pr.catch(function () {}); } else m.pause(); }); }, { threshold: 0.2 });
          io.observe(m); if (observe) observe(io);
        }
      } else if (MEDIA.test(bg.image || bg.poster || '')) {
        m = document.createElement('img'); m.alt = ''; m.loading = 'lazy'; m.decoding = 'async';
        var src = MEDIA.test(bg.image || '') ? bg.image : bg.poster;
        if (MEDIA.test(bg.imageMobile || '')) { var pic = document.createElement('picture'), so = document.createElement('source'); so.media = '(max-width: 700px)'; so.srcset = bg.imageMobile; pic.append(so, m); m.src = src; layer.append(pic); m = null; }
        else m.src = src;
      }
      if (m) layer.append(m);
    }
    var ov = num(bg.overlay, 0, 90, 0);
    if (ov) { var veil = document.createElement('span'); veil.className = 'ubg-veil'; veil.style.background = HEX.test(bg.overlayColor || '') ? bg.overlayColor : '#000'; veil.style.opacity = String(ov / 100); layer.append(veil); }
    node.prepend(layer);
    return true;
  }

  /** Aparência completa de um contêiner (componente ou célula). */
  function apply(node, look, observe) {
    if (!look || typeof look !== 'object') return node;
    typo(node, look.typo);
    background(node, look.bg, observe);
    var cls = function (k, list) { if (list.indexOf(look[k]) > -1) node.classList.add('lk-' + k + '-' + look[k]); };
    cls('pad', ['none', 'sm', 'md', 'lg']); cls('radius', ['none', 'sm', 'md', 'lg', 'xl']); cls('border', ['none', 'line', 'accent']); cls('shadow', ['none', 'soft', 'deep']);
    if (HEX.test(look.textColor || '')) { node.style.setProperty('--lk-text', look.textColor); node.classList.add('lk-text'); }
    var mb = look.mobile;
    if (mb && typeof mb === 'object') {
      if (['start', 'center'].indexOf(mb.align) > -1) node.classList.add('lk-m-al-' + mb.align);
      if (['none', 'sm', 'md'].indexOf(mb.pad) > -1) node.classList.add('lk-m-pad-' + mb.pad);
      var sc = num(mb.scale, 60, 100, 100); if (sc < 100) { node.style.setProperty('--lk-m-scale', String(sc / 100)); node.classList.add('lk-m-scale'); }
    }
    if (node.classList.length) node.classList.add('lk');
    return node;
  }

  /* ---------- identidade global (design tokens) ----------
     Cada token escolhido vira uma variável CSS no <html> e, quando precisa de regra própria, uma classe 'id-*'
     (css/look.css). Token ausente = valor original do Acanto Tech. Chamado de novo, primeiro limpa tudo. */
  // Cor → variáveis CSS que a folha original já usa (assim todos os componentes acompanham).
  var COLOR_VARS = { primary: ['--accent'], primaryInk: ['--accent-ink'], bg: ['--bg'], bg2: ['--bg-2'], card: ['--panel'], text: ['--text'], text2: ['--text-2'],
    border: ['--line', '--line-2'], error: ['--danger'] };
  // Cor → variável própria + classe (regras em look.css).
  var COLOR_CLASS = ['secondary', 'accent', 'heading', 'link', 'price', 'discount', 'badge', 'badgeInk', 'divider', 'icon', 'btn', 'btnInk', 'btn2', 'btn2Ink', 'hover', 'focus', 'success', 'warning', 'info', 'headerBg', 'headerText', 'footerBg', 'footerText'];
  var ROLE = { heading: 'head', subheading: 'sub', price: 'price', button: 'btn', menu: 'menu', description: 'desc' };
  var DUR = { '--dur-instant': 120, '--dur-fast': 180, '--dur-base': 280, '--dur-slow': 520, '--dur-scene': 900 };
  var applied = { vars: [], classes: [] };
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255) + ', ' + a + ')'; }
  function identity(t, root) {
    root = root || document.documentElement;
    var y = root.style;
    applied.vars.forEach(function (k) { y.removeProperty(k); }); applied.classes.forEach(function (c) { root.classList.remove(c); });
    applied = { vars: [], classes: [] };
    if (!t || typeof t !== 'object') return;
    var v = function (k, val) { y.setProperty(k, val); applied.vars.push(k); }, c = function (n) { root.classList.add(n); applied.classes.push(n); };
    var col = t.colors || {}, ty = t.type || {}, sh = t.shape || {};
    Object.keys(COLOR_VARS).forEach(function (k) { if (HEX.test(col[k] || '')) COLOR_VARS[k].forEach(function (name) { v(name, col[k]); }); });
    if (HEX.test(col.bg || '')) c('id-bg');
    if (HEX.test(col.primary || '')) v('--accent-soft', rgba(col.primary, 0.1));
    if (HEX.test(col.bg || '')) { var n = parseInt(col.bg.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; if (lum > 0.6) { v('color-scheme', 'light'); c('id-light'); } }
    COLOR_CLASS.forEach(function (k) { if (HEX.test(col[k] || '')) { v('--c-' + k, col[k]); c('id-c-' + k); } });
    // Tipografia
    if (FONTS[ty.body] && ty.body !== 'system') v('--font', FONTS[ty.body]);
    Object.keys(ROLE).forEach(function (k) { if (ty[k] && ty[k] !== 'inherit' && FONTS[ty[k]]) { v('--ty-' + ROLE[k], FONTS[ty[k]]); c('ty-' + ROLE[k]); } });
    var bs = num(ty.baseSize, 14, 19, 16); if (bs !== 16) v('--fs-base', bs + 'px');
    if (['300', '500'].indexOf(String(ty.bodyWeight)) > -1) { v('--ty-bw', String(ty.bodyWeight)); c('ty-bw'); }
    if (['500', '600', '700', '800', '900'].indexOf(String(ty.headWeight)) > -1) { v('--ty-hw', String(ty.headWeight)); c('ty-hw'); }
    var tr = num(ty.tracking, -6, 12, 0); if (tr) { v('--ty-tr', (tr / 100) + 'em'); c('ty-tr'); }
    var lh = num(ty.leading, 130, 190, 150); if (lh !== 150) { v('--ty-lh', String(lh / 100)); c('ty-lh'); }
    if (['none', 'upper', 'capitalize'].indexOf(ty.headCase) > -1) { v('--ty-tt', { none: 'none', upper: 'uppercase', capitalize: 'capitalize' }[ty.headCase]); c('ty-tt'); }
    // Forma, espaçamento e movimento (limites iguais aos do servidor)
    if (has(sh, 'radiusCard')) { var r = num(sh.radiusCard, 0, 32, 20); v('--r-md', r + 'px'); v('--r-lg', Math.round(r * 1.4) + 'px'); v('--r-sm', Math.round(r * 0.6) + 'px'); }
    if (has(sh, 'radiusButton')) { var rb = num(sh.radiusButton, 0, 40, 40); v('--id-btn-r', rb >= 40 ? '999px' : rb + 'px'); c('id-btn-r'); }
    if (has(sh, 'border')) { v('--id-bw', num(sh.border, 0, 3, 1) + 'px'); c('id-bw'); }
    if (['none', 'soft', 'medium', 'strong'].indexOf(sh.shadow) > -1) c('id-sh-' + sh.shadow);
    if (has(sh, 'cardPad')) { v('--id-pad', num(sh.cardPad, 0, 32, 22) + 'px'); c('id-pad'); }
    if (has(sh, 'sectionGap')) { v('--id-sg', num(sh.sectionGap, 24, 160, 72) + 'px'); c('id-sg'); }
    if (has(sh, 'maxWidth')) { v('--id-mw', num(sh.maxWidth, 960, 1600, 1180) + 'px'); c('id-mw'); }
    if (has(sh, 'productGap')) { v('--id-gap', num(sh.productGap, 8, 40, 18) + 'px'); c('id-gap'); }
    if (has(sh, 'buttonHeight')) { v('--id-btn-h', num(sh.buttonHeight, 36, 60, 44) + 'px'); c('id-btn-h'); }
    if (['outline', 'soft'].indexOf(sh.buttonStyle) > -1) c('id-btn-' + sh.buttonStyle);
    if (has(sh, 'iconSize')) { v('--id-ic', String(num(sh.iconSize, 80, 140, 100) / 100)); c('id-ic'); }
    if (has(sh, 'transition')) { var f = num(sh.transition, 0, 200, 100) / 100; Object.keys(DUR).forEach(function (k) { v(k, Math.round(DUR[k] * f) + 'ms'); }); }
    if (sh.headerBlur === false) c('id-noblur');
  }

  window.AcantoLook = { claim: claim, apply: apply, typo: typo, background: background, identity: identity, FONTS: FONTS, SIZES: SIZES };
})();
