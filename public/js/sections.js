/* Renderizador dos espaços do "Personalizar site" e das promoções.
   O mesmo código desenha a página pública e a pré-visualização do painel.
   Segurança: todo conteúdo vindo do painel entra como texto (textContent/atributos validados).
   Não há HTML, CSS ou URL livre: links são destinos internos resolvidos aqui. */
window.AcantoSections = (function () {
  'use strict';
  var timers = [], observers = [];
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var ICONS = {
    check: 'M4 10.5l4 4 8-9',
    play: 'M7 4.5v11l9-5.5z',
    close: 'M5 5l10 10M15 5L5 15',
    prev: 'M12.5 4.5L7 10l5.5 5.5',
    next: 'M7.5 4.5L13 10l-5.5 5.5',
    pause: 'M6.5 4.5h2.5v11H6.5zM11 4.5h2.5v11H11z'
  };
  function icon(name, cls) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico ' + (cls || ''));
    var p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', ICONS[name]);
    if (name === 'play' || name === 'pause') p.setAttribute('fill', 'currentColor'); else { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); }
    s.append(p); return s;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null && text !== '') e.textContent = text; return e; }
  function media(v) { return typeof v === 'string' && /^\/api\/media\/[a-f0-9-]{36}(\?v=\d{1,6})?$/.test(v) ? v : ''; }
  function inWindow(x, now) { return (!x.startsAt || Date.parse(x.startsAt) <= now) && (!x.endsAt || Date.parse(x.endsAt) > now); }

  /* Marcação mínima: parágrafos (linha em branco), listas ("- " ou "1. "), **negrito** e *itálico*. */
  function inline(parent, text) {
    var re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.append(document.createTextNode(text.slice(last, m.index)));
      var t = m[0]; parent.append(t.slice(0, 2) === '**' ? el('strong', '', t.slice(2, -2)) : el('em', '', t.slice(1, -1)));
      last = m.index + t.length;
    }
    if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
  }
  function rich(text, cls) {
    var box = el('div', 'rich ' + (cls || ''));
    String(text || '').split(/\n\s*\n/).forEach(function (block) {
      var lines = block.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      if (lines.every(function (l) { return /^- /.test(l); })) { var ul = el('ul'); lines.forEach(function (l) { var li = el('li'); inline(li, l.slice(2)); ul.append(li); }); box.append(ul); }
      else if (lines.every(function (l) { return /^\d+[.)] /.test(l); })) { var ol = el('ol'); lines.forEach(function (l) { var li = el('li'); inline(li, l.replace(/^\d+[.)] /, '')); ol.append(li); }); box.append(ol); }
      else { var p = el('p'); lines.forEach(function (l, i) { if (i) p.append(el('br')); inline(p, l); }); box.append(p); }
    });
    return box;
  }

  function linkHref(link, ctx) {
    if (!link) return null;
    switch (link.kind) {
      case 'product': return { href: window.AcantoProductHref ? window.AcantoProductHref(link.id) : '#p-' + link.id };
      case 'category': return { href: '#explorar?cat=' + encodeURIComponent(link.id) };
      case 'explore': return { href: ctx.linkHref ? ctx.linkHref(link) : '#explorar' };
      case 'section': return { href: '#s-sec-' + link.id };
      case 'promotion': return { href: '#s-promo-' + link.id };
      case 'page': return { href: { catalogo: '#s-catalogo', sobre: '#s-sobre', comprar: '#s-como-comprar', duvidas: '#s-duvidas', privacidade: '/privacidade', trocas: '/trocas.html', favoritos: '#favoritos' }[link.page] || '#inicio' };
      case 'whatsapp': return { href: ctx.wa(link.text), external: true };
      // Endereço externo (só no rodapé): o servidor aceita apenas https://.
      case 'url': return /^https:\/\//i.test(link.url || '') ? { href: link.url, external: true } : null;
    }
    return null;
  }
  function anchor(link, ctx, cls) {
    var r = linkHref(link, ctx), a = el('a', cls || '');
    if (!r) return null;
    a.href = r.href; if (r.external) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }
  function button(b, ctx) {
    if (!b) return null;
    var a = anchor(b.link, ctx, 'btn' + (b.style === 'ghost' ? ' ghost' : b.style === 'whatsapp' ? ' wa' : ''));
    if (!a) return null;
    if (b.style === 'whatsapp' && ctx.waIcon) { var i = document.createElement('span'); i.className = 'wa-ico'; i.innerHTML = ctx.waIcon; a.append(i); } // ícone estático do próprio código
    a.append(document.createTextNode(b.label));
    return a;
  }
  function heading(text, level, cls) { return text ? el(level || 'h3', cls || 'bc-title', text) : null; }
  /** Título em duas partes: a primeira cheia, a segunda ('accent') só no contorno. Texto puro nas duas. */
  function titleLine(level, title, accent, cls) {
    var h = el(level || 'h2', cls || '');
    if (title) h.append(el('span', 't-solid', title));
    if (title && accent) h.append(document.createTextNode(' '));
    if (accent) h.append(el('span', 't-outline', accent));
    return h;
  }

  function countdown(until, offset, onEnd) {
    var wrap = el('p', 'campaign-timer'), d = new Date(until);
    wrap.append(el('span', 'sr-only', 'Termina em ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })));
    var live = el('span', 'timer-digits'); live.setAttribute('aria-hidden', 'true');
    var parts = ['d', 'h', 'min', 's'].map(function (u) { var s = el('span', 'seg'), n = el('b'); s.append(n, el('small', '', u)); live.append(s); return n; });
    wrap.append(live);
    function tick() {
      var ms = Date.parse(until) - Date.now() - offset;
      if (ms <= 0) { onEnd(wrap); return false; }
      var s = Math.floor(ms / 1000);
      [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach(function (v, i) { parts[i].textContent = i ? String(v).padStart(2, '0') : String(v); });
      return true;
    }
    if (tick()) timers.push(setInterval(tick, 1000));
    return wrap;
  }

  function scroller(items, label, cls) {
    var wrap = el('div', 'track-wrap'), t = el('div', 'track ' + (cls || ''));
    t.tabIndex = 0; t.setAttribute('role', 'region'); t.setAttribute('aria-label', label || 'Itens');
    items.forEach(function (i) { t.append(i); });
    var prev = el('button', 'track-btn prev'), next = el('button', 'track-btn next');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Anteriores'); next.setAttribute('aria-label', 'Próximos');
    prev.append(icon('prev')); next.append(icon('next')); prev.hidden = next.hidden = true;
    wrap.append(t, prev, next);
    return wrap;
  }
  /* Fundo das fotos de produto: transforma a escolha do editor em variáveis CSS (--shelf e companhia).
     Aplicado na página (configuração da loja) ou só numa prateleira. Cores chegam validadas (#rrggbb). */
  var STAGE_PROPS = ['--shelf', '--shelf-edge', '--cutout-shadow', '--shelf-hover'];
  function stageVars(cfg) {
    if (!cfg || !cfg.style || cfg.style === 'graphite') return null; // padrão do CSS
    var hex = /^#[0-9a-f]{6}$/i, c1 = hex.test(cfg.c1) ? cfg.c1 : '#2a2a30', c2 = hex.test(cfg.c2) ? cfg.c2 : c1;
    var lum = function (c) { var n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    var light = cfg.style === 'light' || ((cfg.style === 'color' || cfg.style === 'gradient') && (lum(c1) + lum(cfg.style === 'gradient' ? c2 : c1)) / 2 > 0.6);
    var v = {
      _light: light,
      '--shelf-edge': light ? 'inset 0 0 0 1px rgba(0, 0, 0, .06)' : 'inset 0 0 0 1px rgba(255, 255, 255, .055)',
      '--cutout-shadow': light ? 'drop-shadow(0 14px 14px rgba(0, 0, 0, .18))' : 'drop-shadow(0 16px 16px rgba(0, 0, 0, .5))'
    };
    if (cfg.style === 'glow') v['--shelf'] = 'radial-gradient(58% 52% at 50% 38%, rgba(255, 255, 255, .17), transparent 72%), radial-gradient(80% 50% at 50% 100%, rgba(247, 208, 70, .07), transparent 70%), #0c0c0e';
    else if (cfg.style === 'transparent') { v['--shelf'] = 'transparent'; v['--shelf-edge'] = 'none'; v['--shelf-hover'] = 'none'; }
    else if (cfg.style === 'light') v['--shelf'] = 'radial-gradient(70% 60% at 50% 34%, #ffffff, transparent 75%), linear-gradient(180deg, #f5f5f7, #e6e6ea)';
    else if (cfg.style === 'gradient') v['--shelf'] = 'linear-gradient(160deg, ' + c1 + ', ' + c2 + ')';
    else if (cfg.style === 'color') v['--shelf'] = c1;
    return v;
  }
  function applyStage(node, cfg) {
    var v = stageVars(cfg);
    STAGE_PROPS.forEach(function (k) { node.style.removeProperty(k); });
    if (v) Object.keys(v).forEach(function (k) { if (k.charAt(0) === '-') node.style.setProperty(k, v[k]); });
    node.classList.toggle('stage-light', !!(v && v._light));
  }

  /** Corpo de uma prateleira de produtos nos formatos existentes: 'grid' (grade), 'carousel' (um produto grande
   *  por vez) ou 'shelf' (cards em rolagem lateral). Usado pelas prateleiras convencionais e pelas do catálogo. */
  function shelfBody(list, layout, ctx, mode, label, photo) {
    if (layout === 'grid') { var grid = el('div', 'custom-grid'); cardsInto(grid, list, ctx, mode, photo); return grid; }
    if (layout === 'carousel') return scroller(list.map(function (p) { return spotlight(p, ctx, 'left', '', '', mode, photo); }), label, 'spot-track');
    var w = scroller([], label); cardsInto(w.querySelector('.track'), list, ctx, mode, photo); return w;
  }
  /** Como as fotos assentam no fundo (escolha da prateleira): classe ph-integrate / ph-original; padrão = nenhuma. */
  function photoClass(node, photo) {
    node.classList.remove('ph-integrate', 'ph-original', 'ph-scaled', 'ph-pos-top', 'ph-pos-bottom');
    node.style.removeProperty('--ph-scale');
    if (photo && (photo.blend === 'integrate' || photo.blend === 'original')) node.classList.add('ph-' + photo.blend);
    // Enquadramento (escala e posição) da foto dentro da área, igual em toda prateleira e na página do produto.
    var sc = photo ? Number(photo.scale) : 100;
    if (isFinite(sc) && sc !== 100 && sc >= 60 && sc <= 130) { node.style.setProperty('--ph-scale', String(sc / 100)); node.classList.add('ph-scaled'); }
    if (photo && (photo.pos === 'top' || photo.pos === 'bottom')) node.classList.add('ph-pos-' + photo.pos);
  }
  function productsHTML(ids, ctx) { return ids.map(ctx.byId).filter(Boolean); }
  function cardsInto(container, list, ctx, mode, photo) { container.innerHTML = list.map(function (p) { return ctx.card(p, mode, photo || null); }).join(''); } // card() escapa todo o conteúdo
  /** Produtos de uma prateleira. Na loja o servidor já manda a lista pronta; na prévia (rascunho) a seleção automática é feita aqui. */
  function shelfList(c, ctx) {
    var ids = c.feed && window.AcantoPricing && window.AcantoPricing.resolveShelf ? window.AcantoPricing.resolveShelf(c, ctx.products || [], ctx.cats || [], ctx.now) : c.productIds || [];
    return ids.filter(function (id) { return (c.hidden || []).indexOf(id) < 0; }).map(ctx.byId).filter(Boolean);
  }

  /* ---------- vídeo ----------
     Players externos (YouTube em modo de privacidade aprimorada, Vimeo sem rastreamento) só carregam quando a
     pessoa clica. Antes disso: miniatura e botão. Um vídeo com som por vez; carrosséis pausam ao reproduzir. */
  var PLAYERS = { youtube: 'https://www.youtube-nocookie.com', vimeo: 'https://player.vimeo.com' };
  var Media = window.AcantoMedia = window.AcantoMedia || {
    /** Pausa tudo o que toca com som, menos `except` (um <video> ou o <iframe> que acabou de começar). */
    pauseAll: function (except, scope) {
      (scope || document).querySelectorAll('video').forEach(function (v) { if (v !== except && !v.paused && !(v.muted && v.loop)) v.pause(); });
      (scope || document).querySelectorAll('iframe[data-player]').forEach(function (f) {
        if (f === except || !f.contentWindow) return;
        var p = f.dataset.player, msg = p === 'youtube' ? { event: 'command', func: 'pauseVideo', args: [] } : { method: 'pause' };
        try { f.contentWindow.postMessage(JSON.stringify(msg), PLAYERS[p]); } catch (e) { /* player ainda carregando */ }
      });
    }
  };
  function ytId(v) { return /^[A-Za-z0-9_-]{11}$/.test(v || '') ? v : ''; }
  function vimeoId(v) { return /^\d{6,12}$/.test(v || '') ? v : ''; }
  function playing(node) { node.dispatchEvent(new CustomEvent('acanto:video-play', { bubbles: true })); }
  function videoBlock(source, src, videoId, title, poster, autoplay) {
    var label = title || 'Vídeo';
    var box = el('div', 'video-poster');
    if (source === 'upload' && media(src)) {
      var v = document.createElement('video');
      v.src = src; v.playsInline = true; v.preload = 'metadata'; v.setAttribute('aria-label', label);
      if (media(poster)) v.poster = poster;
      v.addEventListener('play', function () { if (!v.muted) { Media.pauseAll(v); playing(v); } });
      v.addEventListener('ended', function () { v.dispatchEvent(new CustomEvent('acanto:video-end', { bubbles: true })); });
      if (autoplay && !reduced) {
        v.muted = true; v.loop = true; v.preload = 'none';
        if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) v.play().catch(function () {}); else v.pause(); }, { threshold: 0.3 }); io.observe(v); observers.push(io); }
        var tog = el('button', 'video-toggle', 'Pausar'); tog.type = 'button';
        tog.addEventListener('click', function () { if (v.paused) { v.play(); tog.textContent = 'Pausar'; } else { v.pause(); tog.textContent = 'Reproduzir'; } });
        box.append(v, tog);
      } else { v.controls = true; box.append(v); }
      box.classList.add('own');
      return box;
    }
    var yt = source !== 'vimeo' ? ytId(videoId) : '', vm = source === 'vimeo' ? vimeoId(videoId) : '';
    if (!yt && !vm) return null;
    var player = yt ? 'youtube' : 'vimeo';
    var url = yt ? PLAYERS.youtube + '/embed/' + yt + '?rel=0&autoplay=1&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin)
      : PLAYERS.vimeo + '/video/' + vm + '?dnt=1&autoplay=1';
    var watch = yt ? 'https://www.youtube.com/watch?v=' + yt : 'https://vimeo.com/' + vm;
    // Miniatura: a capa escolhida; sem ela, a do próprio YouTube (Vimeo não tem endereço público fixo de miniatura).
    var cover = media(poster) || (yt ? 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg' : '');
    if (cover) { var img = el('img', 'video-cover'); img.src = cover; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.addEventListener('error', function () { img.remove(); }); box.append(img); }
    var play = el('button', 'video-play'); play.type = 'button'; play.setAttribute('aria-label', 'Reproduzir vídeo' + (title ? ': ' + title : ''));
    var ic = el('span', 'video-icon'); ic.append(icon('play')); play.append(ic, el('span', '', title || 'Assistir'));
    var wrap = el('div', 'video-wrap'), alt = el('p', 'video-alt');
    // Quem decide se o vídeo pode ser incorporado é o dono do vídeo no YouTube/Vimeo; se o player recusar
    // (privado, removido, incorporação desativada, conteúdo externo bloqueado), o link abre na plataforma.
    var out = el('a', '', yt ? 'Assistir no YouTube' : 'Assistir no Vimeo'); out.href = watch; out.target = '_blank'; out.rel = 'noopener';
    alt.append(el('span', '', 'O vídeo não abriu? '), out); alt.hidden = true;
    play.addEventListener('click', function () {
      var f = document.createElement('iframe'); f.src = url; f.title = 'Vídeo' + (title ? ': ' + title : ''); f.dataset.player = player;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
      Media.pauseAll(f); box.replaceChildren(f); box.classList.add('playing'); alt.hidden = false; playing(box);
    });
    box.append(play);
    wrap.append(box, alt);
    return wrap;
  }

  /* ---------- carrossel multimídia (fotos e vídeos no mesmo componente) ---------- */
  function mediaSlide(item, ctx, eager) {
    var fig = el('figure', 'ms-item fit-' + (item.fit || 'cover')), hasText = item.title || item.text || item.button;
    if ((item.kind || 'image') === 'video') { var v = videoBlock(item.source, item.src, item.videoId, item.title, item.poster, false); if (!v) return null; fig.classList.add('is-video'); fig.append(v); }
    else { if (!media(item.src)) return null; var img = el('img'); img.src = item.src; img.alt = item.alt || ''; img.decoding = 'async'; img.loading = eager ? 'eager' : 'lazy'; fig.append(img); }
    if (hasText && (item.kind || 'image') !== 'video') {
      var cap = el('figcaption', 'ms-cap'); if (item.title) cap.append(el('h3', '', item.title)); if (item.text) cap.append(el('p', '', item.text));
      var b = item.button ? button(item.button, ctx) : null; if (b) { var p = el('p', 'cta'); p.append(b); cap.append(p); }
      fig.append(cap); fig.classList.add('has-cap');
    } else if ((item.kind || 'image') === 'video' && (item.text || item.button)) {
      var cap2 = el('figcaption', 'ms-note'); if (item.text) cap2.append(el('p', '', item.text)); var b2 = item.button ? button(item.button, ctx) : null; if (b2) cap2.append(b2); fig.append(cap2);
    }
    return fig;
  }
  /** Um item por vez: setas, pontos, toque, teclado, avanço automático opcional que pausa com vídeo, foco, mouse e fora da tela. */
  function slideshow(nodes, c, label) {
    var root = el('div', 'mslider ratio-' + String(c.ratio || '16:9').replace(':', '-')), track = el('div', 'ms-track'), n = nodes.length, i = 0;
    root.setAttribute('role', 'region'); root.setAttribute('aria-roledescription', 'carrossel'); root.setAttribute('aria-label', label); root.tabIndex = 0;
    nodes.forEach(function (x, k) { var s = el('div', 'ms-slide'); s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', (k + 1) + ' de ' + n); s.append(x); track.append(s); });
    root.append(track);
    if (n < 2) return root;
    var prev = el('button', 'ms-btn prev'), next = el('button', 'ms-btn next'), dots = el('div', 'ms-dots'), pause = null;
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Anterior'); next.setAttribute('aria-label', 'Próximo'); prev.append(icon('prev')); next.append(icon('next'));
    var dotEls = nodes.map(function (_, k) { var d = el('button', 'ms-dot'); d.type = 'button'; d.setAttribute('aria-label', 'Ir para o item ' + (k + 1)); d.addEventListener('click', function () { go(k, true); }); dots.append(d); return d; });
    root.append(prev, next, dots);
    var auto = !!c.autoplay, userPaused = reduced, hold = false, off = false, video = false, timer = 0;
    if (auto) { pause = el('button', 'ms-pause'); pause.type = 'button'; dots.append(pause); pause.addEventListener('click', function () { userPaused = !userPaused; sync(); }); }
    function go(k, user) {
      i = (k + n) % n; track.style.transform = 'translateX(' + (-100 * i) + '%)';
      Array.prototype.forEach.call(track.children, function (s, j) { var on = j === i; s.setAttribute('aria-hidden', on ? 'false' : 'true'); s.inert = !on; });
      dotEls.forEach(function (d, j) { d.classList.toggle('on', j === i); if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      if (user) { Media.pauseAll(null, root); video = false; }
      sync();
    }
    function sync() {
      clearTimeout(timer);
      if (pause) { pause.textContent = ''; pause.append(icon(userPaused ? 'play' : 'pause')); pause.setAttribute('aria-label', userPaused ? 'Retomar avanço automático' : 'Pausar avanço automático'); }
      if (auto && !userPaused && !hold && !off && !video && !document.hidden) timer = setTimeout(function () { go(i + 1, false); }, (c.interval || 6) * 1000);
    }
    prev.addEventListener('click', function () { go(i - 1, true); }); next.addEventListener('click', function () { go(i + 1, true); });
    root.addEventListener('keydown', function (e) { if (e.target !== root) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1, true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1, true); } });
    root.addEventListener('mouseenter', function () { hold = true; sync(); }); root.addEventListener('mouseleave', function () { hold = false; sync(); });
    root.addEventListener('focusin', function () { hold = true; sync(); }); root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { hold = false; sync(); } });
    // Vídeo tocando: o carrossel não troca de slide sozinho. Vídeo próprio que termina libera o avanço.
    root.addEventListener('acanto:video-play', function () { video = true; sync(); });
    root.addEventListener('acanto:video-end', function () { video = false; sync(); });
    document.addEventListener('visibilitychange', sync);
    var x0 = null, y0 = 0;
    root.addEventListener('pointerdown', function (e) { if (e.target.closest('button, a, iframe, video')) return; x0 = e.clientX; y0 = e.clientY; });
    root.addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(i + (dx < 0 ? 1 : -1), true); });
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { off = !en[0].isIntersecting; sync(); }); io.observe(root); observers.push(io); }
    timers.push({ clear: function () { clearTimeout(timer); document.removeEventListener('visibilitychange', sync); } });
    go(0, false);
    return root;
  }

  /* Largura e espaçamento do "Título e subtítulo" (lib/site-schema.ts headingLayoutSchema). Só classes conhecidas e
     números conferidos aqui de novo; a largura do fundo (contêiner) e a do texto (conteúdo) são independentes. */
  function headingLayout(cell, L, sec) {
    var C = ['site', 'row', 'bleed', 'custom'], T = ['auto', 'narrow', 'wide', 'full'];
    var n = function (v, max) { return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : null; };
    var cont = C.indexOf(L.container) > -1 ? L.container : 'site', text = T.indexOf(L.content) > -1 ? L.content : 'auto';
    if (cont !== 'site') cell.classList.add('hd-' + cont);
    if (cont === 'bleed' || cont === 'custom') sec.classList.add('hd-cq'); // a seção vira referência de largura (sem a barra de rolagem)
    if (cont === 'custom') cell.style.setProperty('--hd-cw', (n(L.customWidth, 1920) || 960) + 'px');
    if (text !== 'auto') cell.classList.add('hd-c-' + text);
    function vars(o, pre, cls) {
      if (!o) return;
      [['marginTop', 'mt', 200], ['marginBottom', 'mb', 200], ['padY', 'py', 160], ['padX', 'px', 120], ['gap', 'gap', 80]].forEach(function (k) {
        var v = n(o[k[0]], k[2]); if (v === null) return;
        cell.style.setProperty('--hd-' + pre + k[1], v + 'px'); cell.classList.add(cls + k[1]);
      });
    }
    vars(L, '', 'hd-'); vars(L.mobile, 'm', 'hd-m-');
  }

  /* ---------- componentes ---------- */
  var R = {
    heading: function (c) {
      var g = el('div', 'bc-heading size-' + c.size + (c.outline ? ' outline' : ''));
      if (c.eyebrow) g.append(el('p', 'eyebrow-line', c.eyebrow));
      g.append(titleLine(c.size === 'md' ? 'h3' : 'h2', c.title, c.accent));
      if (c.subtitle) g.append(el('p', 'bc-sub', c.subtitle));
      return g;
    },
    text: function (c) { return rich(c.body); },
    description: function (c, ctx) {
      var g = el('div', 'bc-desc'); g.append(el('h3', 'bc-title', c.title), rich(c.body));
      var b = button(c.button, ctx); if (b) { var p = el('p', 'cta'); p.append(b); g.append(p); }
      return g;
    },
    list: function (c) {
      var g = el('div', 'bc-list'), h = heading(c.title); if (h) g.append(h);
      var l = el(c.style === 'numbered' ? 'ol' : 'ul', 'list-' + c.style);
      c.items.forEach(function (t) { var li = el('li'); if (c.style === 'checks') li.append(icon('check')); var s = el('span'); inline(s, t); li.append(s); l.append(li); });
      g.append(l); return g;
    },
    specs: function (c) {
      var g = el('div', 'bc-specs'), h = heading(c.title); if (h) g.append(h);
      var dl = el('dl', 'specs'); c.rows.forEach(function (r) { var d = el('div'); d.append(el('dt', '', r[0]), el('dd', '', r[1])); dl.append(d); });
      g.append(dl); return g;
    },
    benefits: function (c, ctx) {
      var g = el('div', 'bc-benefits'), h = heading(c.title); if (h) g.append(h);
      var grid = el('div', 'benefits n' + Math.min(c.items.length, 4) + ' lay-' + (c.layout || 'grid'));
      var I = window.AcantoInstitutional;
      c.items.forEach(function (it) {
        var a = it.link ? anchor(it.link, ctx, 'benefit is-link') : null, d = a || el('div', 'benefit');
        var ic = it.icon && I ? el('span', 'benefit-ico') : null;
        if (ic) { ic.innerHTML = I.icon(it.icon); } // desenho fixo do próprio código (lista fechada no servidor)
        d.append(ic || icon('check', 'accent'), el('h4', '', it.title)); if (it.text) d.append(el('p', '', it.text)); grid.append(d);
      });
      g.append(grid); return g;
    },
    products: function (c, ctx) {
      var list = shelfList(c, ctx); if (!list.length) return null;
      var mode = c.priceDisplay || 'auto';
      var g = el('div', 'bc-products'), head = el('div', 'shelf-head'), h = heading(c.title, 'h3', 'bc-title row-title'); if (h) head.append(h);
      if (c.subtitle) head.append(el('p', 'shelf-sub', c.subtitle));
      // Desconto coletivo da prateleira: selo e (se o dono quiser) contagem regressiva, com a condição sempre visível.
      var offer = ctx.offerById ? ctx.offerById(c.offerId || ('prateleira-' + (ctx.section ? ctx.section.id : '') + '-' + c.id)) : null;
      if (offer && mode !== 'hide') {
        var strip = el('p', 'shelf-offer'), it = offer.items[0];
        strip.append(el('span', 'badge promo-badge', offer.badge || (it && it.mode === 'percent' && it.value ? it.value + '% OFF' : 'Oferta')));
        strip.append(el('span', '', [offer.conditionLabel ? 'Desconto ' + offer.conditionLabel : 'Desconto aplicado nos preços abaixo'].join('')));
        if (offer.show && offer.show.countdown && offer.endsAt) strip.append(countdown(offer.endsAt, ctx.offset, function (w) { w.remove(); }));
        head.append(strip);
      }
      if (head.children.length) g.append(head);
      if (c.photoBg) applyStage(g, c.photoBg);
      photoClass(g, c.photo); g.dataset.origin = 'c:' + c.id; // a página do produto procura esta prateleira no publicado
      g.append(shelfBody(list, c.layout, ctx, mode, c.title || 'Produtos', c.photo));
      return g;
    },
    quicknav: function (c, ctx) {
      var now = ctx.now, items = c.items.filter(function (i) { return inWindow(i, now); });
      if (!items.length || !ctx.navHTML) return null;
      var nav = el('nav', 'bc-quicknav quicknav style-' + c.style); nav.setAttribute('aria-label', c.title || 'Navegação rápida');
      if (c.title) nav.append(el('h3', 'bc-title row-title', c.title));
      var wrap = scroller([], c.title || 'Navegação rápida', 'qn-track');
      wrap.classList.add('qn-wrap'); wrap.querySelector('.track').innerHTML = ctx.navHTML(items); // navHTML escapa todo o conteúdo
      nav.append(wrap); return nav;
    },
    recent: function (c, ctx) {
      var ids = ctx.recentIds ? ctx.recentIds() : [], list = ids.map(ctx.byId).filter(Boolean);
      if (!list.length) return ctx.edit ? placeholder('Aparece aqui para quem já viu produtos. Fica vazio (e escondido) para quem chega pela primeira vez.') : null;
      var g = el('div', 'bc-products bc-recent'), h = heading(c.title || 'Vistos recentemente', 'h3', 'bc-title row-title'); if (h) g.append(h);
      var w = scroller([], c.title || 'Vistos recentemente'); cardsInto(w.querySelector('.track'), list, ctx); g.append(w);
      return g;
    },
    featured: function (c, ctx) { var p = ctx.byId(c.productId); if (!p) return null; var s = spotlight(p, ctx, c.side, c.title, c.text, undefined, c.photo); photoClass(s, c.photo); s.dataset.origin = 'c:' + c.id; return s; },
    image: function (c, ctx) {
      if (!media(c.src)) return null;
      var f = el('figure', 'bc-image ratio-' + c.ratio.replace(':', '-')), img = el('img'); img.src = c.src; img.alt = c.alt; img.loading = 'lazy'; img.decoding = 'async';
      var a = anchor(c.link, ctx); if (a) { a.append(img); f.append(a); } else f.append(img);
      if (c.caption) f.append(el('figcaption', '', c.caption));
      return f;
    },
    gallery: function (c, ctx) {
      var items = (c.images || []).filter(function (x) { return !x.hidden; });
      var nodes = items.map(function (x, k) { return mediaSlide(x, ctx, k === 0); }).filter(Boolean);
      if (!nodes.length) return null;
      if (c.layout === 'carousel' && c.perView === 'one') return slideshow(nodes, c, 'Galeria');
      if (c.layout === 'carousel') { nodes.forEach(function (x) { x.classList.add('gal-item'); }); return scroller(nodes, 'Galeria', 'gal-track' + (c.ratio && c.ratio !== 'auto' ? ' ratio-' + c.ratio.replace(':', '-') : '')); }
      var g = el('div', 'bc-gallery'); nodes.forEach(function (x) { x.classList.add('gal-item'); g.append(x); }); return g;
    },
    mosaic: function (c, ctx) {
      var g = el('div', 'bc-mosaic n' + c.tiles.length);
      c.tiles.forEach(function (t) {
        if (!media(t.src)) return;
        var a = anchor(t.link, ctx, 'tile') || el('div', 'tile'), img = el('img'); img.src = t.src; img.alt = t.alt; img.loading = 'lazy'; img.decoding = 'async';
        a.append(img); if (t.label) a.append(el('span', 'tile-label', t.label)); g.append(a);
      });
      return g;
    },
    video: function (c) { return videoBlock(c.source, c.src, c.videoId, c.title, c.poster, c.autoplay); },
    banner: function (c, ctx) {
      var b = el('div', 'bc-banner tone-' + c.tone + ' h-' + c.height);
      if (media(c.image)) { var img = el('img', 'banner-img'); img.src = c.image; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; b.append(img); }
      var body = el('div', 'banner-body'); body.append(el('h2', '', c.title)); if (c.text) body.append(el('p', '', c.text));
      var btn = button(c.button, ctx); if (btn) { var p = el('p', 'cta'); p.append(btn); body.append(p); }
      b.append(body); return b;
    },
    countdown: function (c, ctx) {
      var g = el('div', 'bc-countdown'); g.append(el('h3', 'bc-title', c.title));
      g.append(countdown(c.until, ctx.offset, function (w) { if (c.doneText) w.replaceWith(el('p', 'bc-sub', c.doneText)); else g.remove(); }));
      return g;
    },
    compare: function (c) {
      var g = el('div', 'bc-compare'), h = heading(c.title); if (h) g.append(h);
      var scroll = el('div', 'compare-scroll'); scroll.tabIndex = 0; scroll.setAttribute('role', 'region'); scroll.setAttribute('aria-label', c.title || 'Comparativo');
      var t = el('table'), thead = el('thead'), tr = el('tr'); tr.append(el('th', '', ''));
      c.columns.forEach(function (col) { var th = el('th', '', col); th.scope = 'col'; tr.append(th); }); thead.append(tr); t.append(thead);
      var tb = el('tbody'); c.rows.forEach(function (r) { var row = el('tr'), th = el('th', '', r.label); th.scope = 'row'; row.append(th); c.columns.forEach(function (_, i) { row.append(el('td', '', r.values[i] || '—')); }); tb.append(row); });
      t.append(tb); scroll.append(t); g.append(scroll); return g;
    },
    testimonials: function (c) {
      var g = el('div', 'bc-testimonials'), h = heading(c.title); if (h) g.append(h);
      var grid = el('div', 'quotes');
      c.items.forEach(function (q) { var f = el('figure', 'quote'), bq = el('blockquote'); bq.append(el('p', '', q.quote)); var cap = el('figcaption'); cap.append(el('b', '', q.author)); if (q.detail) cap.append(el('span', '', q.detail)); f.append(bq, cap); grid.append(f); });
      g.append(grid); return g;
    },
    faq: function (c) {
      var g = el('div', 'bc-faq faq'), h = heading(c.title); if (h) g.append(h);
      c.items.forEach(function (it) { var d = el('details'), s = el('summary', '', it.q); d.append(s, el('p', '', it.a)); g.append(d); });
      return g;
    },
    button: function (c, ctx) { var b = button(c.button, ctx); if (!b) return null; var p = el('p', 'cta bc-button'); p.append(b); return p; },
    divider: function (c) { return el(c.style === 'line' ? 'hr' : 'div', 'bc-divider ' + c.style); }
  };

  function spotlight(p, ctx, side, title, text, mode, photo) {
    var s = el('article', 'spotlight side-' + (side || 'left')); s.dataset.id = p.id;
    var stage = el('a', 'spot-stage'); stage.href = window.AcantoProductHref ? window.AcantoProductHref(p.id) : '#p-' + p.id; stage.innerHTML = ctx.art(p, 0, false, false, photo && ctx.photoSrc ? ctx.photoSrc(p, photo) : ''); stage.setAttribute('aria-label', p.name); // art() escapa todo o conteúdo
    var body = el('div', 'spot-body');
    var price = ctx.priceInfo(p);
    var tags = el('p', 'tags'); if (p.brand) tags.append(el('span', 'brand', p.brand)); if (p.cond) tags.append(el('span', 'cond', p.cond)); if (price.badge) { var pb = el('span', 'badge', price.badge); if (price.accent) { pb.style.background = price.accent; pb.style.color = '#111'; } tags.append(pb); } if (p.badge) tags.append(el('span', 'badge', p.badge));
    body.append(tags, el('h3', '', title || p.name));
    if (text) body.append(el('p', 'spot-text', text));
    if (ctx.priceLine) { var pl = el('div', 'spot-price'); pl.innerHTML = ctx.priceLine(p, price, mode); body.append(pl); } // priceLine escapa todo o conteúdo
    else body.append(el('p', 'spot-price', price.label));
    var cta = el('p', 'cta'), a = el('a', 'btn', 'Ver opções'); a.href = window.AcantoProductHref ? window.AcantoProductHref(p.id) : '#p-' + p.id; cta.append(a); body.append(cta);
    s.append(stage, body); return s;
  }

  /* Animação ao aparecer: só transform/opacity, sem segurar a rolagem. A intensidade muda a distância/escala, a
     velocidade a duração; 'stagger' e 'fan' animam os itens de dentro em sequência; 'parallax' acompanha a rolagem
     (só onde o navegador tem animação por rolagem nativa). Menos movimento no sistema = nada se mexe. */
  var A_DUR = { slow: 1100, normal: 700, fast: 420 }, A_DIST = { soft: 12, normal: 26, strong: 48 };
  var LIST_SEL = '.track > *, .custom-grid > *, .benefits > *, .bento-grid > *, .fin-fan > *, .quotes > *, .gal-grid > *, .bc-list li, .specs > div, .cin-specs > *';
  function animate(node, kind, motion) {
    if (!kind || kind === 'none' || reduced || !('IntersectionObserver' in window) || window.ACANTO_PREVIEW) return;
    var m = motion || {}, dist = A_DIST[m.intensity] || A_DIST.normal, dir = m.direction || 'up';
    node.classList.add('anim', 'anim-' + kind);
    node.style.setProperty('--a-dur', (A_DUR[m.speed] || A_DUR.normal) + 'ms');
    node.style.setProperty('--a-delay', (m.delay || 0) + 'ms');
    node.style.setProperty('--a-dx', (dir === 'left' ? dist : dir === 'right' ? -dist : 0) + 'px');
    node.style.setProperty('--a-dy', (dir === 'up' ? dist : dir === 'down' ? -dist : 0) + 'px');
    node.style.setProperty('--a-scale', String(1 - dist / 400));
    if (kind === 'stagger' || kind === 'fan') {
      var kids = node.querySelectorAll(LIST_SEL), n = kids.length;
      Array.prototype.forEach.call(kids, function (k, i) { k.style.setProperty('--ai', Math.min(i, 12)); if (kind === 'fan') k.style.setProperty('--af', (i - (n - 1) / 2).toFixed(2)); });
    }
    if (kind === 'parallax') return; // CSS: animation-timeline: view() (sem JavaScript na rolagem)
    var io = new IntersectionObserver(function (en) {
      var on = en[0].isIntersecting;
      if (on) node.classList.add('in'); else if (m.repeat && en[0].boundingClientRect.top > 0) node.classList.remove('in');
      if (on && !m.repeat) io.disconnect();
    }, { rootMargin: '0px 0px -10% 0px' });
    io.observe(node); observers.push(io);
  }

  function placeholder(text) { var d = el('div', 've-placeholder'); d.append(el('p', '', text)); return d; }
  /* Catálogo completo: o espaço só marca ONDE ele fica e com qual fundo; o catálogo em si (busca, filtros,
     categorias, cards) é o mesmo da loja e é encaixado aqui pelo app.js. Sem .wrap extra: visual idêntico. */
  function catalogSection(s, c) {
    var sec = el('section', ['bsec', 'bsec-catalog', 'bg-' + s.background, 'sp-' + s.spacing].join(' '));
    sec.id = 'sec-' + s.id; sec.dataset.section = s.id; sec.dataset.catalog = '1';
    if (c.photoBg) applyStage(sec, c.photoBg);
    sec.dataset.origin = 'c:' + c.id;
    var anchor = el('div', 'catalog-anchor'); anchor.dataset.catalogAnchor = '1'; sec.append(anchor);
    sec.setAttribute('aria-label', 'Todos os produtos');
    return sec;
  }
  /* "Como comprar" e "Sobre a loja": o espaço dá lugar, fundo, espaçamento e largura; o conteúdo é desenhado pela
     loja (app.js) dentro do mesmo elemento de sempre (#como-comprar, #sobre), que mantém âncoras e links. */
  function instSection(s, c) {
    var sec = el('section', ['bsec', 'bsec-inst', 'bsec-' + c.type, 'bg-' + s.background, 'sp-' + s.spacing, 'w-' + s.width].join(' '));
    sec.id = 'sec-' + s.id; sec.dataset.section = s.id; sec.dataset.inst = c.type;
    var anchor = el('div', 'inst-anchor'); anchor.dataset.instAnchor = c.type; sec.append(anchor);
    return sec;
  }
  function renderSection(s, ctx) {
    var cat = s.components.filter(function (c) { return c.type === 'catalog'; })[0];
    if (cat) return catalogSection(s, cat);
    var inst = s.components.filter(function (c) { return c.type === 'howto' || c.type === 'about'; })[0];
    if (inst) return instSection(s, inst);
    var sec = el('section', ['bsec', 'bg-' + s.background, 'sp-' + s.spacing, 'w-' + s.width, 'vis-' + s.visibility].join(' '));
    sec.id = 'sec-' + s.id; sec.dataset.section = s.id;
    var grid = el('div', (s.width === 'wide' ? 'wrap wide' : 'wrap') + ' bgrid');
    var firstHeading = null;
    s.components.forEach(function (c) {
      if (!ctx.preview && !inWindow(c, ctx.now)) return;
      if (c.type === 'announcement' || c.type === 'popup') { ctx.extras.push({ c: c, section: s }); return; }
      var fn = R[c.type]; if (!fn) return;
      var node; ctx.section = s; try { node = fn(c, ctx); } catch (e) { node = null; }
      if (ctx.edit && node && c.type !== 'divider' && !node.textContent.trim() && !node.querySelector('img, video, iframe, hr, .track > *')) node = null;
      if (!node && ctx.edit) node = placeholder('Item ainda incompleto. Clique para preencher.');
      if (!node) return;
      var cell = el('div', ['bc', 'bt-' + c.type, 'span-' + c.span, 'align-' + c.align, 'vis-' + c.visibility].join(' '));
      cell.dataset.component = c.id; cell.append(node); grid.append(cell);
      if (c.look && window.AcantoLook) window.AcantoLook.apply(cell, c.look, function (io) { observers.push(io); });
      if (c.type === 'heading' && c.layout) headingLayout(cell, c.layout, sec);
      if (!firstHeading) firstHeading = cell.querySelector('h2, h3');
      animate(cell, c.animation, c.motion);
    });
    if (!grid.children.length && ctx.edit) { var ph = el('div', 'bc span-full'); ph.append(placeholder(s.components.length ? 'Nada visível agora neste espaço.' : 'Espaço vazio. Clique para adicionar conteúdo.')); grid.append(ph); }
    if (!grid.children.length) return null;
    if (s.__hidden) sec.classList.add('ve-hidden');
    if (firstHeading) { firstHeading.id = firstHeading.id || 'h-' + s.id; sec.setAttribute('aria-labelledby', firstHeading.id); } else sec.setAttribute('aria-label', s.name);
    sec.append(grid); return sec;
  }

  function renderPromotion(pr, ctx) {
    var list = pr.items.map(function (i) { return ctx.byId(i.productId); }).filter(Boolean);
    if (!pr.shelf.enabled || (!list.length && !media(pr.banner))) return null;
    var sec = el('section', 'bsec promo sp-normal');
    sec.id = 'promo-' + pr.id; sec.style.setProperty('--campaign-accent', pr.accent);
    var w = el('div', 'wrap'), head = el('div', 'promo-head'), h = el('h2', '', pr.name);
    h.id = 'ph-' + pr.id; sec.setAttribute('aria-labelledby', h.id); head.append(h);
    if (pr.badge) { var b = el('span', 'badge', pr.badge); head.prepend(b); }
    if (pr.description) head.append(el('p', 'block-text', pr.description));
    if (pr.countdown && pr.endsAt) head.append(countdown(pr.endsAt, ctx.offset, function () { if (!ctx.preview) window.dispatchEvent(new Event('acanto:refresh')); }));
    if (media(pr.banner)) { var m = el('div', 'block-media'), img = el('img'); img.src = pr.banner; img.alt = ''; img.loading = 'lazy'; m.append(img); w.append(m); }
    w.prepend(head);
    var v = pr.videoSource !== 'none' ? videoBlock(pr.videoSource, pr.video, pr.videoId, pr.name, '', false) : null; if (v) w.append(v);
    if (list.length) {
      if (pr.shelf.layout === 'grid') { var grid = el('div', 'custom-grid'); cardsInto(grid, list, ctx); w.append(grid); }
      else { var sc = scroller([], pr.name); cardsInto(sc.querySelector('.track'), list, ctx); w.append(sc); }
    }
    sec.append(w); return sec;
  }

  /* pop-ups: no máximo um por visita à página; respeita a frequência escolhida */
  function seen(key, freq) {
    try {
      if (freq === 'day') { var t = +localStorage.getItem(key) || 0; return Date.now() - t < 86400000; }
      return !!sessionStorage.getItem(key);
    } catch (e) { return false; }
  }
  function mark(key, freq) { try { if (freq === 'day') localStorage.setItem(key, String(Date.now())); else sessionStorage.setItem(key, '1'); } catch (e) { /* ignore */ } }
  function popupNode(p, ctx, inline) {
    var d = el(inline ? 'div' : 'dialog', inline ? 'popup-preview' : 'acanto-dialog popup');
    if (inline) d.append(el('p', 'popup-tag', 'Pop-up · aparece em janela, ' + (p.frequency === 'day' ? 'uma vez por dia' : 'uma vez por visita')));
    else {
      var close = el('button', 'dialog-close'); close.type = 'button'; close.setAttribute('aria-label', 'Fechar'); close.append(icon('close'));
      close.addEventListener('click', function () { d.close(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      d.addEventListener('close', function () { d.remove(); });
      d.append(close);
    }
    var h = el('h2', '', p.title); h.id = 'pp-' + (p.id || 'x'); d.setAttribute('aria-labelledby', h.id); d.append(h);
    if (p.text) d.append(el('p', 'muted', p.text));
    var v = p.videoSource && p.videoSource !== 'none' ? videoBlock(p.videoSource, p.src, p.videoId, p.title, p.image, false) : null;
    if (v) d.append(v); else if (media(p.image)) { var img = el('img'); img.src = p.image; img.alt = p.title; d.append(img); }
    var b = button(p.button, ctx); if (b) { var cta = el('p', 'cta'); cta.append(b); d.append(cta); }
    return d;
  }

  /* Aparência universal da seção (fundo externo e tipografia), e dos componentes obrigatórios (catálogo,
     institucionais), que são desenhados inteiros pela seção. Ver public/js/look.js. */
  function lookSection(node, s) {
    var L = window.AcantoLook; if (!L) return;
    var obs = function (io) { observers.push(io); };
    if (s.look) { L.background(node, s.look.bg, obs); L.typo(node, s.look.typo); }
    var sys = (s.components || []).filter(function (c) { return c.type === 'catalog' || c.type === 'howto' || c.type === 'about'; })[0];
    if (sys && sys.look) L.apply(node, sys.look, obs);
  }
  function render(o) {
    timers.forEach(function (t) { if (t && t.clear) t.clear(); else clearInterval(t); }); timers = []; observers.forEach(function (x) { x.disconnect(); }); observers = [];
    var ctx = Object.assign({ now: Date.now() + (o.offset || 0), extras: [] }, o);
    Object.keys(o.slots).forEach(function (k) { o.slots[k].replaceChildren(); });
    if (o.announce) o.announce.querySelectorAll('.builder-bar').forEach(function (n) { n.remove(); });
    (o.promotions || []).forEach(function (pr) {
      var slot = o.slots[pr.shelf && pr.shelf.slot] || o.slots.topo, node = renderPromotion(pr, ctx);
      if (node && slot) slot.append(node);
      if (pr.popup && pr.popup.enabled) ctx.extras.push({ c: { type: 'popup', id: 'promo-' + pr.id, title: pr.name, text: pr.description, image: pr.banner, videoSource: pr.videoSource, src: pr.video, videoId: pr.videoId, frequency: pr.popup.frequency, button: { label: 'Ver ofertas', link: { kind: 'promotion', id: pr.id }, style: 'primary' } }, promo: pr });
    });
    (o.sections || []).forEach(function (s) {
      if (s.__hidden && !o.edit) return;
      var slot = o.slots[s.slot] || o.slots.topo; if (!slot) return;
      var node = renderSection(s, ctx); if (node) { lookSection(node, s); slot.append(node); }
    });
    // barras de anúncio e pop-ups
    var popupShown = false;
    ctx.extras.forEach(function (x) {
      var c = x.c;
      if (c.type === 'announcement' && o.announce) {
        var bar = el('div', 'announce-bar builder-bar'), inner = el('p', 'wrap'), a = anchor(c.link, ctx);
        if (a) { a.textContent = c.text; inner.append(a); } else inner.append(el('span', '', c.text));
        bar.append(inner); o.announce.append(bar);
      }
      if (c.type === 'popup') {
        if (o.preview) { var slot = o.slots[(x.section && x.section.slot) || (x.promo && x.promo.shelf.slot) || 'topo']; if (slot) { var w = el('div', 'wrap'); w.append(popupNode(c, ctx, true)); slot.append(w); } return; }
        var key = 'acanto-popup:' + (x.section ? x.section.id + ':' : '') + c.id;
        if (popupShown || seen(key, c.frequency)) return;
        popupShown = true; mark(key, c.frequency);
        var d = popupNode(c, ctx, false); document.body.append(d);
        setTimeout(function () { if (document.body.contains(d) && !document.querySelector('dialog[open]')) d.showModal(); }, 1600);
      }
    });
    if (o.init) Object.keys(o.slots).forEach(function (k) { o.init(o.slots[k]); });
  }
  /* Componentes extras (sections-premium.js) registram aqui; usam os mesmos utilitários seguros. */
  function register(type, fn) { if (!R[type]) R[type] = fn; }
  var kit = { el: el, icon: icon, media: media, anchor: anchor, button: button, linkHref: linkHref, titleLine: titleLine, rich: rich, countdown: countdown, scroller: scroller, videoBlock: videoBlock, animate: animate,
    observe: function (io) { observers.push(io); return io; }, timer: function (t) { timers.push(t); return t; }, reduced: reduced, Media: Media, playing: playing };
  return { render: render, rich: rich, videoBlock: videoBlock, slideshow: slideshow, button: button, linkHref: linkHref, stageVars: stageVars, applyStage: applyStage, shelfBody: shelfBody, photoClass: photoClass, register: register, kit: kit, animate: animate, titleLine: titleLine };
})();
