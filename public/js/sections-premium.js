/* Componentes de composição premium do "Personalizar site": Vitrine cinematográfica, Galeria de acabamentos
   em leque, Bento Grid e Atendimento. Registrados no mesmo renderizador (sections.js) e com as mesmas regras:
   tudo que vem do painel entra como texto ou atributo validado; mídia só da biblioteca; links só internos ou
   WhatsApp; produtos, cores, fotos e preços sempre lidos do catálogo (nada duplicado aqui). */
(function () {
  'use strict';
  var S = window.AcantoSections; if (!S || !S.register) return;
  var K = S.kit, el = K.el, media = K.media;

  /* ---------- tipografia validada (schema: typeStyleSchema) ----------
     Classes para fonte/tamanho/caixa/sombra/largura; estilos só com números ou #rrggbb conferidos aqui de novo. */
  var HEX = /^#[0-9a-f]{6}$/i, FONTS = ((window.AcantoFonts && window.AcantoFonts.ids) || []).filter(function (f) { return f !== 'system'; }); // lista única: public/js/fonts.js
  var SIZES = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'mega'], WEIGHTS = ['300', '400', '500', '600', '700', '800', '900'];
  function num(v, lo, hi, d) { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
  function typeApply(node, st) {
    if (!st) return node;
    if (FONTS.indexOf(st.font) > -1) node.classList.add('ff-' + st.font);
    node.classList.add('tsz-' + (SIZES.indexOf(st.size) > -1 ? st.size : 'xl'));
    if (['upper', 'lower', 'capitalize'].indexOf(st.case) > -1) node.classList.add('tcase-' + st.case);
    if (['soft', 'deep', 'glow'].indexOf(st.shadow) > -1) node.classList.add('tsh-' + st.shadow);
    if (['narrow', 'medium', 'wide'].indexOf(st.width) > -1) node.classList.add('tw-' + st.width);
    var y = node.style;
    if (WEIGHTS.indexOf(String(st.weight)) > -1) y.fontWeight = st.weight;
    y.letterSpacing = (num(st.tracking, -10, 40, 0) / 100) + 'em';
    y.lineHeight = String(num(st.leading, 80, 170, 100) / 100);
    var op = num(st.opacity, 10, 100, 100); if (op < 100) y.opacity = String(op / 100);
    if (HEX.test(st.color || '')) y.color = st.color;
    if (st.fill === 'gradient' && HEX.test(st.c1) && HEX.test(st.c2)) { node.classList.add('t-grad'); y.setProperty('--tg1', st.c1); y.setProperty('--tg2', st.c2); }
    else if (st.fill === 'none') node.classList.add('t-hollow');
    var sw = num(st.stroke, 0, 6, 0); if (sw) { y.setProperty('--tsw', sw + 'px'); y.setProperty('--tsc', HEX.test(st.strokeColor) ? st.strokeColor : '#f5f5f7'); node.classList.add('t-stroke'); }
    return node;
  }
  /* Vídeos de ambiente simultâneos: no celular só um toca por vez; no computador, até três. */
  var playingVideos = [];
  function claimPlay(v) {
    // Uma fila só para a página toda (vídeos de fundo do motor universal entram na mesma conta).
    if (window.AcantoLook && window.AcantoLook.claim) return window.AcantoLook.claim(v);
    var max = window.matchMedia('(max-width: 700px)').matches ? 1 : 3;
    playingVideos = playingVideos.filter(function (x) { return x !== v && !x.paused && x.isConnected; });
    while (playingVideos.length >= max) playingVideos.shift().pause();
    playingVideos.push(v);
  }
  function head(c, level) {
    if (!c.eyebrow && !c.title && !c.accent) return null;
    var h = el('header', 'pc-head');
    if (c.eyebrow) h.append(el('p', 'eyebrow-line', c.eyebrow));
    if (c.title || c.accent) h.append(K.titleLine(level || 'h2', c.title, c.accent, 'pc-title'));
    return h;
  }
  function picture(src, mob, alt, cls, eager) {
    src = media(src); mob = media(mob); if (!src && !mob) return null;
    var pic = document.createElement('picture');
    if (src && mob) { var so = document.createElement('source'); so.media = '(max-width: 700px)'; so.srcset = mob; pic.append(so); }
    var img = el('img', cls || ''); img.src = src || mob; img.alt = alt || ''; img.decoding = 'async'; if (!eager) img.loading = 'lazy';
    pic.append(img); return pic;
  }
  /* Vídeo próprio de ambiente: mudo, sem controles nativos, toca só enquanto visível (e se a pessoa não pediu
     menos movimento). Sempre com botão de pausar/reproduzir, para ninguém ficar preso a movimento contínuo. */
  function ambientVideo(src, poster, opt) {
    var wrap = el('div', 'amb-video'), v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = opt.loop !== false; v.preload = 'metadata';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.disablePictureInPicture = true;
    if (media(poster)) v.poster = poster;
    // O arquivo só começa a baixar perto da tela (vídeos fora da área visível não carregam juntos). Sem
    // reprodução possível (erro, economia de dados), a capa continua no lugar.
    var near = !('IntersectionObserver' in window);
    function attach() { if (v.getAttribute('src')) return; v.preload = 'metadata'; v.src = src; }
    if (near) attach(); else { v.preload = 'none'; K.observe(new IntersectionObserver(function (en, io) { if (en[0].isIntersecting) { attach(); io.disconnect(); if (visible && !userPaused) v.play().catch(function () {}); } }, { rootMargin: '300px 0px' })).observe(wrap); }
    v.addEventListener('error', function () { wrap.classList.add('amb-failed'); });
    var auto = opt.autoplay !== false && !K.reduced, userPaused = !auto;
    var tog = el('button', 'amb-toggle'); tog.type = 'button';
    function label() { var on = !v.paused; tog.setAttribute('aria-label', on ? 'Pausar vídeo' : 'Reproduzir vídeo'); tog.replaceChildren(K.icon(on ? 'pause' : 'play')); }
    tog.addEventListener('click', function () { if (v.paused) { userPaused = false; v.play().catch(function () {}); } else { userPaused = true; v.pause(); } });
    v.addEventListener('play', function () { claimPlay(v); label(); }); v.addEventListener('pause', label);
    if (!v.loop) v.addEventListener('ended', function () { userPaused = true; });
    var visible = false;
    if (opt.inView !== false && 'IntersectionObserver' in window) {
      K.observe(new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible && !userPaused) { attach(); v.play().catch(function () {}); } else if (!visible) v.pause(); }, { threshold: 0.25 })).observe(wrap);
    } else if (auto) { attach(); v.autoplay = true; }
    var ac = new AbortController(); K.timer({ clear: function () { ac.abort(); v.pause(); } }); // limpo a cada nova renderização
    document.addEventListener('visibilitychange', function () { if (document.hidden) v.pause(); else if (visible && !userPaused) v.play().catch(function () {}); }, { signal: ac.signal });
    label(); wrap.append(v, tog); return wrap;
  }

  /* ---------------- Vitrine cinematográfica ---------------- */
  function cinema(c, ctx) {
    var root = el('div', ['cin', 'lay-' + c.layout, 'side-' + c.side, 'h-' + c.height].join(' '));
    root.style.setProperty('--dim', (Math.max(0, Math.min(90, c.dim)) / 100).toFixed(2));
    var bg = el('div', 'cin-bg'), ext = c.media === 'youtube' || c.media === 'vimeo';
    if (c.media === 'upload' && media(c.video)) bg.append(ambientVideo(c.video, c.poster, c));
    else if (ext) { var vb = K.videoBlock(c.media, '', c.videoId, c.title, c.poster, false); if (!vb) return null; root.classList.add('cin-ext'); bg.append(vb); }
    else if (c.media === 'color') { var c1 = HEX.test(c.c1) ? c.c1 : '#17171b', c2 = HEX.test(c.c2) ? c.c2 : '#050506'; bg.style.background = c.bgStyle === 'solid' ? c1 : 'linear-gradient(160deg, ' + c1 + ', ' + c2 + ')'; root.classList.add('cin-color'); }
    else { var pic = picture(c.image, c.imageMobile, c.alt, 'cin-img'); if (pic) bg.append(pic); else if (!ctx.edit) root.classList.add('cin-plain'); }
    if (!ext) bg.append(el('div', 'cin-shade'));
    var body = el('div', 'cin-body');
    if (c.eyebrow) body.append(el('p', 'chip-tag', c.eyebrow));
    if (c.badges && c.badges.length) { var bd = el('ul', 'cin-badges'); bd.setAttribute('aria-label', 'Selos'); c.badges.forEach(function (b) { bd.append(el('li', '', b)); }); body.append(bd); }
    var ttl = K.titleLine('h2', c.title, c.accent, 'cin-title'); if (c.typo && c.typo.title) { ttl.classList.add('typo-own'); typeApply(ttl, c.typo.title); }
    body.append(ttl);
    if (c.text) body.append(K.rich(c.text, 'cin-text'));
    if (c.until && Date.parse(c.until) - Date.now() - (ctx.offset || 0) > 0) body.append(K.countdown(c.until, ctx.offset || 0, function (w) { w.remove(); }));
    if (c.features.length) { var ul = el('ul', 'cin-feats'); c.features.forEach(function (f) { var li = el('li'); li.append(K.icon('check'), el('span', '', f)); ul.append(li); }); body.append(ul); }
    if (c.specs.length) { var sp = el('ul', 'cin-specs'); sp.setAttribute('aria-label', 'Especificações'); c.specs.forEach(function (s) { sp.append(el('li', '', s)); }); body.append(sp); }
    var btns = c.buttons.map(function (b) { return K.button(b, ctx); }).filter(Boolean);
    if (btns.length) { var cta = el('p', 'cta'); btns.forEach(function (b) { cta.append(b); }); body.append(cta); }
    var p = c.productId ? ctx.byId(c.productId) : null, auto = p && ctx.colorPhoto ? ctx.colorPhoto(p, 0) : '';
    if (auto && c.productCutout !== false && p.cutouts && media(p.cutouts[auto])) auto = p.cutouts[auto]; // versão sem fundo, se existir
    var prodSrc = media(c.productImage) || auto, fig = null, L = c.layer;
    if (prodSrc) {
      fig = el('figure', 'cin-product'); var im = el('img'); im.src = prodSrc; im.alt = c.productAlt || (p ? p.name : ''); im.loading = 'lazy'; im.decoding = 'async'; fig.append(im);
      if (L) {
        fig.classList.add('sh-' + (['none', 'soft', 'deep', 'glow'].indexOf(L.shadow) > -1 ? L.shadow : 'deep'), L.z === 'behind' ? 'z-behind' : 'z-front');
        if (L.float && !K.reduced) fig.classList.add('floaty');
        fig.style.setProperty('--ly-size', num(L.size, 20, 120, 80) + '%'); fig.style.setProperty('--ly-op', String(num(L.opacity, 10, 100, 100) / 100));
        fig.style.setProperty('--ly-r', num(L.radius, 0, 40, 0) + 'px'); fig.style.setProperty('--ly-rot', num(L.rotate, -20, 20, 0) + 'deg');
        if (L.pos === 'free') { fig.classList.add('ly-free'); fig.style.setProperty('--ly-x', num(L.x, 0, 100, 72) + '%'); fig.style.setProperty('--ly-y', num(L.y, 0, 100, 50) + '%'); }
      }
    }
    root.append(bg, body); if (fig) root.append(fig); else root.classList.add('no-product');
    if (fig && fig.classList.contains('ly-free')) root.classList.add('has-free');
    var tg = bg.querySelector('.amb-toggle'); if (tg) root.append(tg); // controle acima do produto e do texto
    return root;
  }

  /* ---------------- Galeria de acabamentos em leque ---------------- */
  function finishes(c, ctx) {
    function shot(p, ci) { return ctx.colorShot ? ctx.colorShot(p, ci) : { src: ctx.colorPhoto ? ctx.colorPhoto(p, ci) : '', note: '' }; }
    var items = c.items.map(function (it) {
      var p = ctx.byId(it.productId); if (!p || p.available === false) return null;
      var out = p.colorsOut || [], all = p.colors.map(function (_, i) { return i; });
      var idx = (it.colors.length ? it.colors : all).filter(function (i, k, a) { return p.colors[i] && out.indexOf(i) < 0 && a.indexOf(i) === k; });
      var imgs = {}; it.images.forEach(function (x) { if (media(x.src)) imgs[x.color] = x.src; });
      return idx.length ? { p: p, idx: idx, imgs: imgs } : null;
    }).filter(Boolean);
    if (!items.length) return null;
    var disp = ['fan', 'grid', 'carousel', 'cards', 'center'].indexOf(c.display) > -1 ? c.display : 'fan';
    var root = el('div', ['fin', 'trig-' + c.trigger, 'gap-' + c.gap, 'glow-' + c.glow, 'disp-' + disp].join(' '));
    root.style.setProperty('--spread', String(c.spread / 100));
    // Fundo do contêiner e dos cartões: o mesmo seletor de fundo das fotos (graphite = padrão).
    var SV = window.AcantoSections.stageVars;
    if (c.bg) { var bv = SV(c.bg); root.classList.add('own-bg'); root.style.setProperty('--fin-bg', bv && bv['--shelf'] ? bv['--shelf'] : 'var(--panel)'); if (bv && bv._light) root.classList.add('bg-light'); }
    if (c.cardBg) { var cv = SV(c.cardBg); root.classList.add('own-card'); root.style.setProperty('--fin-card', cv && cv['--shelf'] ? cv['--shelf'] : 'linear-gradient(180deg, #1a1a1e, #111114)'); if (cv && cv._light) root.classList.add('card-light'); }
    var hd = el('header', 'pc-head fin-head');
    if (c.eyebrow) hd.append(el('p', 'eyebrow-line', c.eyebrow));
    var title = K.titleLine('h2', '', '', 'pc-title fin-title'); hd.append(title);
    root.append(hd);
    var tabs = null;
    if (items.length > 1) { tabs = el('div', 'fin-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Produtos'); root.append(tabs); }
    var stage = el('div', 'fin-stage'), fan = el('div', 'fin-fan'), cap = el('p', 'fin-cap'); cap.setAttribute('aria-live', 'polite');
    var big = disp === 'center' ? el('div', 'fin-big') : null; if (big) stage.append(big);
    stage.append(fan); root.append(stage, cap);
    var priceLine = el('p', 'fin-price');
    var foot = el('div', 'fin-foot'), specs = el('ul', 'fin-specs'), acts = el('p', 'cta fin-acts');
    foot.append(specs, priceLine, acts); root.append(foot);
    var cur = 0, sel = 0;
    function href(p) { return window.AcantoProductHref ? window.AcantoProductHref(p.id) : '#p-' + p.id; }
    function draw(k) {
      cur = k; var it = items[k], p = it.p; sel = it.idx[0];
      title.replaceChildren(); var t2 = K.titleLine('h2', c.title || p.name, c.accent || (it.idx.length > 1 ? it.idx.length + ' acabamentos' : ''), '');
      Array.prototype.slice.call(t2.childNodes).forEach(function (n) { title.append(n); });
      if (tabs) Array.prototype.forEach.call(tabs.children, function (b, j) { b.setAttribute('aria-selected', String(j === k)); b.tabIndex = j === k ? 0 : -1; });
      fan.replaceChildren();
      var n = it.idx.length, mid = (n - 1) / 2;
      fan.style.setProperty('--n', n);
      it.idx.forEach(function (ci, j) {
        var col = p.colors[ci], b = el('button', 'fin-card'); b.type = 'button';
        var off = j - mid; b.style.setProperty('--k', off.toFixed(2)); b.style.setProperty('--k2', (off * off).toFixed(2)); b.style.setProperty('--i', j);
        b.dataset.color = ci; b.setAttribute('aria-pressed', String(ci === sel)); b.setAttribute('aria-label', (col[0] || 'Cor ' + (ci + 1)) + ' — ' + p.name);
        var ph = el('span', 'fin-ph'), src = it.imgs[ci] || shot(p, ci).src;
        if (src) { var im = el('img'); im.src = src; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; ph.append(im); }
        else { ph.innerHTML = ctx.art(p, ci, false, true); if (!it.imgs[ci] && shot(p, ci).note) ph.append(el('span', 'ph-flag', 'Ilustração')); } // ilustração gerada pelo próprio código (escapada em app.js)
        var lab = el('span', 'fin-lab'), dot = el('i', 'fin-dot'); dot.style.setProperty('--sw', /^#[0-9a-f]{6}$/i.test(col[1] || '') ? col[1] : '#888');
        lab.append(dot, el('span', '', col[0] || 'Cor ' + (ci + 1)));
        b.append(ph, lab);
        b.addEventListener('click', function () { pick(ci); });
        fan.append(b);
      });
      specs.replaceChildren();
      (p.specs || []).slice(0, c.specs).forEach(function (s) { var li = el('li'); li.append(el('small', '', s[0]), document.createTextNode(' ' + s[1])); specs.append(li); });
      specs.hidden = !specs.children.length;
      priceLine.replaceChildren();
      if (c.price !== false && ctx.priceInfo) { var pi = ctx.priceInfo(p); if (!pi.hidden && pi.label) priceLine.append(el('b', '', pi.label)); }
      priceLine.append(el('span', 'fin-av', 'Pronta entrega · ' + it.idx.length + (it.idx.length === 1 ? ' cor disponível' : ' cores disponíveis')));
      pick(sel, true);
    }
    function pick(ci, quiet) {
      sel = ci; var p = items[cur].p, col = p.colors[ci] || [];
      Array.prototype.forEach.call(fan.children, function (b) { var on = +b.dataset.color === ci; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); });
      var sh = items[cur].imgs[ci] ? { src: items[cur].imgs[ci], note: '' } : shot(p, ci);
      if (big) { var bs = sh.src; big.replaceChildren(); if (bs) { var bi = el('img'); bi.src = bs; bi.alt = p.name + (col[0] ? ' na cor ' + col[0] : ''); bi.decoding = 'async'; big.append(bi); } else big.innerHTML = ctx.art(p, ci, false, true); big.classList.remove('swap'); void big.offsetWidth; big.classList.add('swap'); } // ilustração do próprio código
      // Sem foto própria da cor: avisado na legenda (nunca a foto de outra cor como se fosse esta).
      cap.textContent = (quiet ? '' : 'Cor escolhida: ' + (col[0] || 'Cor ' + (ci + 1)) + '. ') + (sh.note || '');
      root.style.setProperty('--glow-c', /^#[0-9a-f]{6}$/i.test(col[1] || '') ? col[1] : '#f7d046');
      acts.replaceChildren();
      if (c.details) { var d = el('a', 'btn ghost', 'Ver ficha técnica'); d.href = href(p); d.dataset.pickColor = p.id + ':' + ci; acts.append(d); }
      if (c.buy) { var a = el('a', 'btn', 'Escolher esta cor'); a.href = href(p); a.dataset.pickColor = p.id + ':' + ci; if (col[0]) a.setAttribute('aria-label', 'Escolher ' + p.name + ' na cor ' + col[0]); acts.append(a); }
      acts.hidden = !acts.children.length;
    }
    if (tabs) items.forEach(function (it, k) {
      var b = el('button', 'fin-tab', it.p.name); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { draw(k); });
      b.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); var j = (k + d + items.length) % items.length; draw(j); tabs.children[j].focus(); });
      tabs.append(b);
    });
    draw(0);
    // Abertura do leque: ao entrar na tela, ao passar o mouse, acompanhando a rolagem ou sempre aberto.
    if (K.reduced || c.trigger === 'none' || window.ACANTO_PREVIEW || disp !== 'fan') root.classList.add('open');
    else if (c.trigger === 'enter' || (c.trigger === 'scroll' && !(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')))) {
      if ('IntersectionObserver' in window) { var io = K.observe(new IntersectionObserver(function (en) { if (en[0].isIntersecting) { root.classList.add('open'); io.disconnect(); } }, { threshold: 0.35 })); io.observe(stage); }
      else root.classList.add('open');
    } else if (c.trigger === 'hover' && window.matchMedia('(hover: none)').matches) root.classList.add('open');
    return root;
  }

  /* ---------------- Bento Grid ---------------- */
  function tileData(t, ctx, srcId, ph) {
    var d = { title: t.title, text: t.text, eyebrow: t.eyebrow, img: media(t.image), mob: media(t.imageMobile), alt: t.alt, href: null, artP: null };
    // Foto dos produtos: as mesmas regras das prateleiras (escolhida à mão → sem fundo → principal).
    var P = ctx.products || [], photo = function (p) { return !p ? '' : ph && ctx.photoSrc ? ctx.photoSrc(p, ph) : ctx.colorPhoto ? ctx.colorPhoto(p, 0) : ''; };
    switch (t.kind) {
      case 'specs':
        var ps = ctx.byId(t.productId || srcId); if (!ps) return null;
        d.title = d.title || 'Ficha técnica'; d.eyebrow = d.eyebrow || ps.name; d.specs = (ps.specs || []).slice(0, t.specs || 4);
        if (!d.specs.length) return null; d.href = window.AcantoProductHref ? window.AcantoProductHref(ps.id) : '#p-' + ps.id; break;
      case 'list': d.list = t.items; break;
      case 'product':
        var p = ctx.byId(t.productId || srcId); if (!p) return null;
        d.title = d.title || p.name; d.eyebrow = d.eyebrow || [p.brand, p.cond].filter(Boolean).join(' · ');
        d.subtitle = t.subtitle;
        if (ctx.priceInfo) { var pi = ctx.priceInfo(p); if (!pi.hidden && pi.label) { if (t.showPrice) { d.price = pi.label; if (t.showDiscount && pi.regular > pi.total) { d.was = pi.regular.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); d.off = pi.off || ''; } } else if (!d.text) d.text = pi.label; } }
        if (!d.img) { d.img = photo(p); d.contain = true; if (!d.img) d.artP = p; }
        d.alt = d.alt || p.name; d.href = window.AcantoProductHref ? window.AcantoProductHref(p.id) : '#p-' + p.id; break;
      case 'category':
        var cat = (ctx.cats || []).filter(function (x) { return x.id === t.ref; })[0]; if (!cat) return null;
        var inC = P.filter(function (x) { return x.cat === cat.id || (ctx.cats || []).some(function (y) { return y.id === x.cat && y.parentId === cat.id; }); });
        if (!inC.length && !ctx.edit) return null;
        d.title = d.title || cat.name; d.text = d.text || (inC.length + (inC.length === 1 ? ' modelo' : ' modelos'));
        if (!d.img) { d.img = photo(inC[0]); d.contain = true; if (!d.img && inC[0]) d.artP = inC[0]; }
        d.alt = d.alt || cat.name; d.href = '#explorar?cat=' + encodeURIComponent(cat.id); break;
      case 'brand':
        var ofB = P.filter(function (x) { return x.brand === t.ref; }); if (!ofB.length) return null;
        d.title = d.title || t.ref; d.text = d.text || (ofB.length + (ofB.length === 1 ? ' produto' : ' produtos'));
        if (!d.img) { d.img = photo(ofB[0]); d.contain = true; if (!d.img) d.artP = ofB[0]; }
        d.alt = d.alt || t.ref; d.href = '#explorar?marca=' + encodeURIComponent(t.ref); break;
      case 'shelf':
        var sec = (ctx.sections || []).filter(function (x) { return x.id === t.ref && !x.__hidden; })[0]; if (!sec) return null;
        var comp = (sec.components || []).filter(function (x) { return x.type === 'products'; })[0] || {};
        d.title = d.title || comp.title || sec.name; d.text = d.text || comp.subtitle || '';
        if (!d.img && comp.productIds && comp.productIds[0]) { d.img = photo(ctx.byId(comp.productIds[0])); d.contain = true; }
        d.href = '#s-sec-' + sec.id; break;
      case 'promotion':
        var pr = (ctx.promotions || []).filter(function (x) { return x.id === t.ref; })[0]; if (!pr) return null;
        d.title = d.title || pr.name; d.text = d.text || pr.description || ''; d.eyebrow = d.eyebrow || pr.badge || '';
        if (!d.img && media(pr.banner)) d.img = pr.banner;
        d.href = '#s-promo-' + pr.id; break;
      case 'contact':
        d.title = d.title || 'Fale com a nossa equipe'; d.href = ctx.wa(t.text || t.title || 'Olá! Vim pelo site e gostaria de atendimento.'); d.external = true; break;
    }
    return d;
  }
  var TILE_POS = ['center', 'top', 'bottom', 'left', 'right'], TILE_ANIM = ['fade', 'rise', 'zoom'];
  function bentoTile(t, ctx, srcId, ph) {
    var d = tileData(t, ctx, srcId, ph); if (!d) return null;
    if (t.kind === 'countdown' && t.until && Date.parse(t.until) - Date.now() - (ctx.offset || 0) <= 0 && !ctx.edit) return null;
    var link = t.link ? K.linkHref(t.link, ctx) : (!t.button && d.href ? { href: d.href, external: d.external } : null);
    // Bloco com vídeo tem botão de pausa: o link vai no título (estendido ao bloco), nunca um botão dentro de <a>.
    var vid = t.kind === 'video' && media(t.video), whole = link && !vid;
    var tile = el(whole ? 'a' : 'div', ['bt', 'bt-' + t.size, 'tone-' + t.tone, 'k-' + (t.kind === 'highlight' ? 'text k-highlight' : t.kind), 'v-' + t.valign, 'a-' + t.align, link && vid ? 'bt-stretch' : '',
      TILE_POS.indexOf(t.imgPos) > 0 ? 'ip-' + t.imgPos : '', TILE_ANIM.indexOf(t.anim) > -1 ? 'ta-' + t.anim : '', t.hideMobile ? 'bt-hide-m' : ''].join(' ').replace(/\s+/g, ' ').trim());
    tile.dataset.tile = t.id;
    if (whole) { tile.href = link.href; if (link.external) { tile.target = '_blank'; tile.rel = 'noopener'; } }
    var mediaBox = null;
    if (t.kind === 'video' && media(t.video)) { mediaBox = el('div', 'bt-media'); mediaBox.append(ambientVideo(t.video, t.poster, { loop: true, autoplay: true, inView: true })); tile.classList.add('has-media'); }
    else if (d.img || d.mob) { mediaBox = el('div', 'bt-media fit-' + (t.image ? t.fit : 'contain')); mediaBox.append(picture(d.img, d.mob, d.alt || '', '', false)); tile.classList.add('has-media'); }
    else if (d.artP) { mediaBox = el('div', 'bt-media fit-contain'); mediaBox.innerHTML = ctx.art(d.artP, 0); tile.classList.add('has-media'); } // ilustração do próprio código
    if (mediaBox) tile.append(mediaBox);
    // Foto inteira (produto, categoria, marca): área própria acima do texto, então texto e foto nunca se sobrepõem.
    if (mediaBox && mediaBox.classList.contains('fit-contain')) tile.classList.add('bt-split');
    var sc = num(t.imgScale, 60, 140, 100); if (sc !== 100 && mediaBox) tile.style.setProperty('--bt-scale', String(sc / 100));
    // Véu de leitura, cor dos textos, fundo e tipografia próprios da célula (motor universal: look.js).
    var ov = num(t.overlay, 0, 90, 0); if (ov) { tile.classList.add('bt-veil'); tile.style.setProperty('--bt-veil', String(ov / 100)); }
    if (/^#[0-9a-fA-F]{6}$/.test(t.textColor || '')) { tile.classList.add('bt-color'); tile.style.setProperty('--bt-ink', t.textColor); }
    if (window.AcantoLook) { window.AcantoLook.background(tile, t.bg, K.observe); window.AcantoLook.typo(tile, t.typo); }
    var body = el('div', 'bt-body');
    if (t.badge) body.append(el('span', 'bt-badge', t.badge));
    if (t.icon && window.AcantoInstitutional) { var ic = el('span', 'bt-ico'); ic.innerHTML = window.AcantoInstitutional.icon(t.icon); body.append(ic); }
    if (d.eyebrow) body.append(el('p', 'bt-eyebrow', d.eyebrow));
    if (d.title && link && vid) { var ht = el('h3', 'bt-title'), ha = el('a', 'bt-link', d.title); ha.href = link.href; if (link.external) { ha.target = '_blank'; ha.rel = 'noopener'; } ht.append(ha); body.append(ht); }
    else if (d.title) body.append(el('h3', 'bt-title', d.title));
    if (t.subtitle && t.kind !== 'product') d.subtitle = t.subtitle;
    if (d.subtitle) body.append(el('p', 'bt-sub', d.subtitle));
    if (d.text) body.append(el('p', 'bt-text', d.text));
    if (d.price) { var pr = el('p', 'bt-price'); if (d.was) { var was = el('s', 'bt-was', d.was); pr.append(was, document.createTextNode(' ')); } pr.append(el('b', '', d.price)); if (d.off) pr.append(document.createTextNode(' '), el('span', 'bt-off', d.off)); body.append(pr); }
    if (d.specs) { var dl = el('dl', 'bt-specs'); d.specs.forEach(function (s) { var r = el('div'); r.append(el('dt', '', s[0]), el('dd', '', s[1])); dl.append(r); }); body.append(dl); }
    if (d.list && d.list.length) { var ul = el('ul', 'bt-list'); d.list.forEach(function (x) { var li = el('li'); li.append(K.icon('check'), el('span', '', x)); ul.append(li); }); body.append(ul); }
    if (t.kind === 'countdown' && t.until) body.append(K.countdown(t.until, ctx.offset || 0, function (w) { var x = w.closest('.bt'); if (x && !ctx.edit) x.remove(); }));
    if (t.button) { var b = K.button(t.button, ctx); if (b) { var p = el('p', 'cta'); p.append(b); body.append(p); } }
    else if (link) { var go = el('span', 'bt-go'); go.setAttribute('aria-hidden', 'true'); go.append(K.icon('next')); body.append(go); }
    tile.append(body);
    if (t.mobileOrder > 0) tile.style.setProperty('--mo', String(num(t.mobileOrder, 1, 12, 0)));
    var tg = mediaBox && mediaBox.querySelector('.amb-toggle'); if (tg) tile.append(tg);
    return tile;
  }
  var BENTO_TPL = ['main-sides', 'main-three', 'grid-2x2', 'grid-3x2', 'two-h', 'main-top', 'three-v', 'asym', 'editorial'];
  function bento(c, ctx) {
    // Destaque principal: a célula escolhida ocupa o primeiro lugar do modelo; as demais seguem na ordem da lista.
    var list = c.tiles.slice();
    if (c.main) { var mi = list.map(function (t) { return t.id; }).indexOf(c.main); if (mi > 0) list.unshift(list.splice(mi, 1)[0]); }
    var ph = c.photo || null;
    var tiles = list.map(function (t) { var n = bentoTile(t, ctx, c.productId, ph); if (n && t.id === (c.main || list[0].id)) n.classList.add('bt-main'); return n; }).filter(Boolean);
    if (!tiles.length) return null;
    var tpl = BENTO_TPL.indexOf(c.template) > -1 ? c.template : 'auto';
    var mob = ['stack', 'two', 'carousel'].indexOf(c.mobile) > -1 ? c.mobile : 'auto';
    var root = el('div', 'bento h-' + c.height + ' gap-' + c.gap), hd = head(c); if (hd) root.append(hd);
    var grid = el('div', 'bento-grid tpl-' + tpl + (c.invert ? ' inv' : '') + ' m-' + mob); tiles.forEach(function (t) { grid.append(t); }); root.append(grid);
    if (mob === 'carousel') { grid.setAttribute('role', 'list'); tiles.forEach(function (t) { t.setAttribute('role', 'listitem'); }); grid.tabIndex = 0; grid.setAttribute('aria-label', (c.title || 'Destaques') + ' (deslize para o lado)'); }
    // Fundo e tratamento das fotos de produto (os mesmos das prateleiras); a página do produto herda daqui.
    if (c.photoBg || ph) { if (S.applyStage) S.applyStage(grid, c.photoBg || null); if (S.photoClass) S.photoClass(grid, ph); grid.classList.add('bento-stage'); }
    grid.dataset.origin = 'c:' + c.id;
    // Ordem no celular: blocos sem posição própria ficam na posição que têm no computador (empate = ordem original).
    if (tiles.some(function (t) { return t.style.getPropertyValue('--mo'); })) { grid.classList.add('has-mo'); tiles.forEach(function (t, i) { if (!t.style.getPropertyValue('--mo')) t.style.setProperty('--mo', String(i + 1)); }); }
    return root;
  }

  /* ---------------- Atendimento ---------------- */
  function concierge(c, ctx) {
    var root = el('div', 'conc tone-' + c.tone), txt = el('div', 'conc-txt');
    if (c.eyebrow) txt.append(el('p', 'chip-tag', c.eyebrow));
    txt.append(el('h3', 'conc-title', c.title)); if (c.text) txt.append(el('p', 'conc-text', c.text));
    if (c.topics.length) {
      var ul = el('ul', 'conc-topics'); ul.setAttribute('aria-label', 'Assuntos');
      c.topics.forEach(function (tp) { var li = el('li'), a = el('a', 'chip', tp.label); a.href = ctx.wa(tp.message); a.target = '_blank'; a.rel = 'noopener'; li.append(a); ul.append(li); });
      txt.append(ul);
    }
    var a = el('a', 'btn wa conc-btn'); a.href = ctx.wa(c.message); a.target = '_blank'; a.rel = 'noopener';
    if (ctx.waIcon) { var i = el('span', 'wa-ico'); i.innerHTML = ctx.waIcon; a.append(i); } // ícone estático do próprio código
    a.append(document.createTextNode(c.buttonLabel));
    root.append(txt, a); return root;
  }

  /* ---------------- Título Editorial ---------------- */
  function headline(c, ctx) {
    var al = ['start', 'center', 'end'].indexOf(c.align) > -1 ? c.align : 'start';
    var root = el('div', 'hl al-' + al + (c.alignMobile === 'start' || c.alignMobile === 'center' ? ' alm-' + c.alignMobile : ''));
    root.style.setProperty('--hl-m', String(num(c.scaleMobile, 50, 100, 70) / 100));
    var h2 = null, k = 0, anim = false;
    c.lines.forEach(function (ln) {
      var st = ln.style || {}, role = ln.role, line;
      if (role === 'title' || role === 'title2') {
        if (!h2) { h2 = el('h2', 'hl-h'); root.append(h2); }
        if (h2.childNodes.length) h2.append(document.createTextNode(' ')); // leitores de tela e Google leem as palavras separadas
        line = el('span', 'hl-line hl-' + role, ln.text); h2.append(line);
      } else { h2 = null; line = el('p', 'hl-line hl-' + role, ln.text); root.append(line); }
      typeApply(line, st);
      if (st.anim && st.anim !== 'none' && !K.reduced && !window.ACANTO_PREVIEW) { line.classList.add('hl-a', 'hl-a-' + st.anim); line.style.setProperty('--li', k++); anim = true; }
    });
    if (c.button) { var b = K.button(c.button, ctx); if (b) { var pb = el('p', 'cta hl-cta'); pb.append(b); root.append(pb); } }
    if (anim && 'IntersectionObserver' in window) { var io = K.observe(new IntersectionObserver(function (en) { if (en[0].isIntersecting) { root.classList.add('in'); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px' })); io.observe(root); }
    else root.classList.add('in');
    return root;
  }

  /* ---------- Holograma 3D ----------
     Palco com altura definida pelo próprio componente (sem deslocar o layout ao carregar) e a imagem original do
     emblema como reserva estática: é o que aparece antes do 3D, sem WebGL, com o contexto perdido ou para robôs.
     O motor (holo.js) e a geometria (holo-emblem.js) só são baixados quando o componente chega perto da tela. */
  var holoLoad = null;
  function loadHolo() {
    if (window.AcantoHolo && (window.AcantoHoloModels || {}).emblem) return Promise.resolve();
    if (holoLoad) return holoLoad;
    function js(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    holoLoad = Promise.all([js('/js/holo-emblem.js'), js('/js/holo.js')]).catch(function (e) { holoLoad = null; throw e; });
    return holoLoad;
  }
  var HOLO_NUM = { intensity: [20, 150, 100], opacity: [20, 100, 100], size: [40, 100, 78], sizeMobile: [40, 100, 86], height: [240, 900, 460], heightMobile: [200, 700, 340], particles: [0, 100, 35], speed: [0, 100, 30], tilt: [-30, 30, 8], float: [0, 100, 40], beams: [0, 100, 45], pulse: [0, 100, 35] };
  function holoOpts(c) {
    var o = { model: c.model === 'emblem' ? 'emblem' : 'emblem', direction: c.direction === 'ccw' ? 'ccw' : 'cw', play: c.play === 'always' ? 'always' : 'inview', interactive: c.interactive !== false, animate: c.animate !== false };
    Object.keys(HOLO_NUM).forEach(function (k) { var r = HOLO_NUM[k], v = +c[k]; o[k] = isFinite(v) ? Math.max(r[0], Math.min(r[1], Math.round(v))) : r[2]; });
    // Cor vazia = herda da identidade visual (amarelo da marca e dourado do emblema).
    var css = getComputedStyle(document.documentElement), pick = function (v, fb) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : fb; };
    o.color1 = pick(c.color1, pick((css.getPropertyValue('--accent') || '').trim(), '#f5c518'));
    o.color2 = pick(c.color2, '#b7a179');
    return o;
  }
  function hologram(c, ctx) {
    var hasText = !!(c.eyebrow || c.title || c.text || (c.buttons && c.buttons.length));
    var place = ['center', 'left', 'right'].indexOf(c.place) > -1 ? c.place : 'center';
    var root = el('div', 'holo place-' + place + (hasText ? ' has-text' : ' solo') + (c.mobileOrder === 'content' ? ' mo-content' : ' mo-holo'));
    var o = holoOpts(c);
    root.style.setProperty('--holo-h', o.height + 'px'); root.style.setProperty('--holo-hm', o.heightMobile + 'px');
    var stage = el('div', 'holo-stage'); stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', c.alt || 'Emblema da Acanto Tech em holograma');
    var glow = el('span', 'holo-glow'); glow.setAttribute('aria-hidden', 'true');
    glow.style.setProperty('--holo-c1', o.color1); glow.style.setProperty('--holo-c2', o.color2);
    var fb = el('img', 'holo-fallback'); fb.src = '/img/acanto-emblem.svg'; fb.alt = ''; fb.decoding = 'async'; fb.setAttribute('aria-hidden', 'true');
    fb.style.setProperty('--holo-fs', o.size + '%'); fb.style.setProperty('--holo-fsm', o.sizeMobile + '%');
    stage.append(glow, fb);
    var tog = null;
    if (o.animate) {
      tog = el('button', 'holo-toggle'); tog.type = 'button';
      tog.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true" class="ico ico-pause"><path d="M7 4.5v11M13 4.5v11"/></svg><svg viewBox="0 0 20 20" aria-hidden="true" class="ico ico-play"><path d="M7 4.5l9 5.5-9 5.5z"/></svg>';
      tog.hidden = true; stage.append(tog);
    }
    root.append(stage);
    if (hasText) {
      var body = el('div', 'holo-body');
      if (c.eyebrow) body.append(el('p', 'eyebrow', c.eyebrow));
      if (c.title) { var ttl = K.titleLine('h2', c.title, c.accent, 'holo-title'); if (c.typo && c.typo.title) { ttl.classList.add('typo-own'); typeApply(ttl, c.typo.title); } body.append(ttl); }
      if (c.text) body.append(el('p', 'holo-text', c.text));
      var btns = (c.buttons || []).map(function (b) { return K.button(b, ctx); }).filter(Boolean);
      if (btns.length) { var cta = el('p', 'cta'); btns.forEach(function (b) { cta.append(b); }); body.append(cta); }
      root.append(body);
    }
    // No celular, lugar do holograma entre os outros itens da seção (a célula recebe a classe ao ser montada).
    if (c.mobileSlot === 'first' || c.mobileSlot === 'last') requestAnimationFrame(function () { var cell = root.closest('.bc'); if (cell) cell.classList.add('holo-m-' + c.mobileSlot); });

    var inst = null, dead = false;
    function setTog() { if (!tog || !inst) return; var on = inst.isPlaying(); tog.hidden = false; tog.classList.toggle('is-paused', !on); tog.setAttribute('aria-label', on ? 'Pausar animação do holograma' : 'Reproduzir animação do holograma'); tog.setAttribute('aria-pressed', String(!on)); }
    if (tog) tog.addEventListener('click', function () { if (!inst) return; if (inst.isPlaying()) inst.pause(); else inst.play(); setTog(); });
    function start() {
      if (dead || inst) return;
      loadHolo().then(function () {
        if (dead || inst || !window.AcantoHolo) return;
        inst = window.AcantoHolo.mount(stage, Object.assign({}, o, {
          onReady: function () { root.classList.add('holo-on'); },
          onFail: function () { root.classList.remove('holo-on'); root.classList.add('holo-static'); if (tog) tog.hidden = true; }
        }));
        if (!inst) { root.classList.add('holo-static'); return; }
        setTog();
      }).catch(function () { root.classList.add('holo-static'); });
    }
    if ('IntersectionObserver' in window) {
      var near = K.observe(new IntersectionObserver(function (en) { if (en[0].isIntersecting) { near.disconnect(); start(); } }, { rootMargin: '400px 0px' }));
      near.observe(stage);
    } else start();
    // Ao redesenhar a página (editor, troca de rota), o holograma é desmontado e o WebGL liberado.
    K.observe({ disconnect: function () { dead = true; if (inst) { inst.dispose(); inst = null; } } });
    return root;
  }

  S.register('headline', headline);
  S.register('hologram', hologram);
  S.register('cinema', cinema);
  S.register('finishes', finishes);
  S.register('bento', bento);
  S.register('concierge', concierge);
})();
