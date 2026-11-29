(function () {
  'use strict';
  /* Acanto Tech — vitrine. A estrutura institucional (hero, animação 3D, seções, rodapé)
     é desenhada imediatamente; só o que depende de produtos espera o catálogo. */
  var S = window.STORE;
  var CATS = [], PRODUCTS = [], SHOW = false, STATE = 'loading';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = mqReduced.matches;
  var conn = navigator.connection || {};
  var lowPower = (navigator.hardwareConcurrency || 8) <= 4 || conn.saveData === true;

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function brl(n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function brl0(n) { return 'R$ ' + Math.round(n).toLocaleString('pt-BR'); }
  function parcela(n) { return brl(n * S.cardFactor / S.installments); }
  function byId(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function inCat(c) { return PRODUCTS.filter(function (p) { return p.cat === c; }); }
  function catOf(p) { return CATS.filter(function (c) { return c.id === p.cat; })[0] || { id: p.cat, name: '', type: 'phone' }; }
  function liveCats() { return CATS.filter(function (c) { return inCat(c.id).length; }); }
  function hex(c) { return /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'; }
  function mix(c, t, a) {
    c = hex(c); var out = '#';
    for (var i = 0; i < 3; i++) {
      var v = parseInt(c.substr(1 + i * 2, 2), 16), w = parseInt(t.substr(1 + i * 2, 2), 16);
      out += ('0' + Math.round(v + (w - v) * a).toString(16)).slice(-2);
    }
    return out;
  }
  function dark(c, a) { return mix(c, '#000000', a); }
  function light(c, a) { return mix(c, '#ffffff', a); }
  function wa(text) { return 'https://wa.me/' + String(S.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(text); }
  function joinOu(list) {
    if (list.length < 2) return list.join('');
    return list.slice(0, -1).join(', ') + ' ou ' + list[list.length - 1];
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function toast(msg, kind) {
    var box = $('#toasts'); if (!box) return;
    var t = document.createElement('p'); t.className = 'toast' + (kind ? ' ' + kind : ''); t.textContent = msg;
    box.append(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 4200);
  }
  window.AcantoToast = toast;
  var WA_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.8 2 6.8L3 29l6.7-2c1.9 1 4 1.6 6.3 1.6 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.3c-2 0-3.9-.6-5.5-1.6l-.4-.2-4 1.2 1.2-3.8-.3-.4a10.3 10.3 0 0 1-1.7-5.7C5.3 10 10.1 5.3 16 5.3S26.7 10 26.7 15.8 21.9 26.3 16 26.3zm5.9-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-1.9-.9-3.2-1.7-4.4-3.8-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1.1 1-1.1 2.5s1.1 2.9 1.2 3.1c.2.2 2.2 3.3 5.3 4.6 2 .8 2.7.9 3.7.8.6-.1 1.9-.8 2.1-1.5.3-.7.3-1.4.2-1.5z"/></svg>';
  function svgIcon(d, fill) { return '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="' + d + '"' + (fill ? ' fill="currentColor"' : ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"') + '/></svg>'; }
  var ICON = { check: svgIcon('M4 10.5l4 4 8-9'), prev: svgIcon('M12.5 4.5L7 10l5.5 5.5'), next: svgIcon('M7.5 4.5L13 10l-5.5 5.5'), play: svgIcon('M7 4.5v11l9-5.5z', true), pause: svgIcon('M6.5 4.5h2.5v11H6.5zM11 4.5h2.5v11H11z', true) };
  var SEARCH_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* ---------- fotos reais, com ilustração de reserva ---------- */
  function photoFor(p, i) {
    var col = p.colors[i] || p.colors[0] || [];
    if (col[2]) return col[2];
    if (i === 0 && p.gallery && p.gallery[0]) return p.gallery[0];
    return '';
  }
  function photoTag(src, p, i, eager) {
    var col = p.colors[i] || p.colors[0] || [''];
    return '<img src="' + esc(src) + '" alt="' + esc(p.name + (col[0] ? ' ' + col[0] : '')) + '" decoding="async"' +
      (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' data-fallback="' + esc(p.id) + ':' + i + '">';
  }
  // Imagem indisponível: troca pela ilustração original do produto, sem quebrar o layout.
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
    var parts = img.dataset.fallback.split(':'), p = byId(parts[0]);
    if (!p) { img.remove(); return; }
    var span = document.createElement('span'); span.className = 'art-fallback';
    span.innerHTML = art(p, +parts[1] || 0, false, true);
    img.replaceWith(span);
  }, true);

  /* ---------- ilustrações (usadas quando o produto não tem foto) ---------- */
  var uid = 0;
  function art(p, colorIdx, eager, noPhoto) {
    var col = p.colors[colorIdx || 0] || p.colors[0];
    var photo = noPhoto ? '' : photoFor(p, colorIdx || 0);
    if (photo) return photoTag(photo, p, colorIdx || 0, eager);
    var c = hex(col[1]), id = 'g' + (++uid), t = catOf(p).type;
    var grad = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + light(c, .35) +
      '"/><stop offset=".55" stop-color="' + c + '"/><stop offset="1" stop-color="' + dark(c, .35) + '"/></linearGradient></defs>';
    var edge = dark(c, .3), body = '';
    if (t === 'phone') {
      var n = p.lenses || 2, lens = '', pos = n === 1 ? [[52, 44]] : n === 2 ? [[52, 42], [52, 62]] : [[50, 40], [50, 62], [70, 51]];
      pos.forEach(function (q) {
        lens += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="8.500" fill="' + dark(c, .55) + '"/><circle cx="' + q[0] + '" cy="' + q[1] +
          '" r="5.500" fill="#0c0c14"/><circle cx="' + (q[0] - 1.500) + '" cy="' + (q[1] - 1.500) + '" r="1.600" fill="#5b6c93"/>';
      });
      var pw = n === 1 ? 22 : n === 2 ? 22 : 42, ph = n === 1 ? 22 : 42, py = n === 1 ? 33 : 30;
      body = '<rect x="34" y="22" width="78" height="160" rx="15" fill="' + c + '" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="' + (n === 3 ? 39 : 41) + '" y="' + py + '" width="' + pw + '" height="' + ph + '" rx="10" fill="' + dark(c, .12) + '"/>' + lens +
        '<rect x="92" y="22" width="78" height="160" rx="15" fill="#101014" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="96" y="26" width="70" height="152" rx="11" fill="url(#' + id + ')"/>' +
        '<path d="M96 120 Q130 80 166 110 L166 140 Q130 110 96 150Z" fill="#fff" opacity=".18"/>' +
        '<rect x="119" y="32" width="24" height="7" rx="3.500" fill="#07070a"/>';
    } else if (t === 'tablet') {
      body = '<rect x="38" y="22" width="124" height="160" rx="12" fill="' + c + '" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="45" y="29" width="110" height="146" rx="6" fill="url(#' + id + ')"/>' +
        '<circle cx="100" cy="102" r="34" fill="#fff" opacity=".2"/><circle cx="100" cy="102" r="18" fill="#fff" opacity=".25"/>';
    } else if (t === 'laptop') {
      body = '<rect x="36" y="46" width="128" height="88" rx="7" fill="#15151a" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="41" y="51" width="118" height="78" rx="3" fill="url(#' + id + ')"/>' +
        '<path d="M41 105 Q80 70 159 95 L159 129 L41 129Z" fill="#fff" opacity=".2"/>' +
        '<path d="M22 136 H178 L170 148 Q168 151 164 151 H36 Q32 151 30 148Z" fill="' + c + '" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="86" y="136" width="28" height="4" rx="2" fill="' + dark(c, .2) + '"/>';
    } else if (t === 'buds') {
      body = '<rect x="50" y="52" width="100" height="104" rx="30" fill="' + c + '" stroke="' + dark(c, .18) + '" stroke-width="1.500"/>' +
        '<path d="M50 92 H150" stroke="' + dark(c, .18) + '" stroke-width="1.500"/><circle cx="100" cy="108" r="3" fill="#7bd46b"/>' +
        '<ellipse cx="100" cy="72" rx="26" ry="5" fill="#fff" opacity=".5"/>';
    } else if (t === 'watch') {
      body = '<rect x="78" y="14" width="44" height="46" rx="8" fill="' + dark(c, .12) + '"/><rect x="78" y="140" width="44" height="46" rx="8" fill="' + dark(c, .12) + '"/>' +
        '<rect x="62" y="52" width="76" height="96" rx="22" fill="' + c + '" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="69" y="59" width="62" height="82" rx="16" fill="#0d0d12"/>' +
        '<circle cx="100" cy="100" r="22" fill="none" stroke="url(#' + id + ')" stroke-width="7" stroke-dasharray="100 40" stroke-linecap="round"/>' +
        '<rect x="138" y="84" width="6" height="16" rx="3" fill="' + edge + '"/>';
    } else { /* moto */
      body = '<circle cx="48" cy="146" r="25" fill="#17171b"/><circle cx="48" cy="146" r="12" fill="#cfcfd4"/><circle cx="48" cy="146" r="4" fill="#17171b"/>' +
        '<circle cx="156" cy="146" r="25" fill="#17171b"/><circle cx="156" cy="146" r="12" fill="#cfcfd4"/><circle cx="156" cy="146" r="4" fill="#17171b"/>' +
        '<path d="M140 58 L156 146" stroke="#3a3a40" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M124 52 H150" stroke="#17171b" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M132 70 Q150 78 150 100 L138 138 H84 Q70 138 66 124 L60 104 H22 Q22 126 34 136 L74 150 H128 Q146 150 150 132 L158 96 Q158 70 138 60Z" fill="url(#' + id + ')" stroke="' + edge + '" stroke-width="1.500" stroke-linejoin="round"/>' +
        '<path d="M22 92 H82 Q90 92 90 100 V104 H22Z" fill="#1c1c21"/>' +
        '<circle cx="150" cy="74" r="6" fill="#fff6c9" stroke="' + edge + '"/>' +
        '<rect x="92" y="118" width="32" height="12" rx="4" fill="' + dark(c, .4) + '"/><path d="M106 119 l-5 6 h5 l-2 5 6-7 h-5z" fill="#f7d046"/>';
    }
    return '<svg viewBox="0 0 200 200" role="img" aria-label="' + esc(p.name + ' ' + col[0]) + '">' + grad + body + '</svg>';
  }

  function artOf(color, lenses) { return art({ id: '', name: '', cat: '', colors: [['', color]], lenses: lenses || 3 }, 0, true, true); }

  /* ---------- preço ---------- */
  // Mesmas regras do servidor (public/js/pricing.js ↔ lib/pricing.ts). O servidor recalcula ao gerar o WhatsApp.
  var PROMOS = [], SECTIONS = [], SERVER_OFFSET = 0;
  function centsOf(p) {
    return { id: p.id, priceCents: Math.round((p.basePrice || p.price || 0) * 100), options: p.options.map(function (o) { return { values: o.values.map(function (v) { return [v[0], Math.round((v[1] || 0) * 100)]; }) }; }) };
  }
  function promosFor(p) { return PROMOS.filter(function (x) { return x.items.some(function (i) { return i.productId === p.id; }); }); }
  function priceInfo(p, opts) {
    opts = opts || p.options.map(function () { return 0; });
    var any = promosFor(p)[0];
    if (!SHOW) {
      var hit = PROMOS.filter(function (x) { return x.items.some(function (i) { return i.productId === p.id && window.AcantoPricing.variantMatches(i.variants, opts); }); })[0] || any;
      return { total: 0, regular: 0, promo: hit ? { id: hit.id, name: hit.name, badge: hit.badge } : null, badge: hit ? (hit.badge || hit.name) : '', accent: hit ? hit.accent : '', label: 'Consultar preço' };
    }
    var legacy = p.basePrice && p.price < p.basePrice ? Math.round(p.price * 100) : undefined;
    var r = window.AcantoPricing.finalPrice(centsOf(p), opts, PROMOS, legacy), total = r.total / 100, regular = r.regular / 100;
    var off = total < regular ? '−' + Math.round((1 - total / regular) * 100) + '%' : '';
    var win = r.promo ? PROMOS.filter(function (x) { return x.id === r.promo.id; })[0] : (!off && any) ? any : null;
    return { total: total, regular: regular, promo: r.promo, badge: r.promo ? (r.promo.badge || off) : (off || (any ? any.badge || any.name : '')), accent: win && /^#[0-9a-f]{6}$/i.test(win.accent) ? win.accent : '', off: off, label: brl(total) };
  }
  function promoBadge(info) {
    return info.badge ? '<span class="badge promo-badge"' + (info.accent ? ' style="background:' + info.accent + ';color:#111"' : '') + '>' + esc(info.badge) + '</span>' : '';
  }
  function priceLine(p, info) {
    if (!SHOW) return '<p class="price ask">Consultar preço</p>';
    return '<p class="price">' + (info.total < info.regular ? '<s>' + brl0(info.regular) + '</s> ' : '') + brl(info.total) + '</p>' +
      '<p class="muted small">ou ' + S.installments + 'x de ' + parcela(info.total) + '</p>';
  }

  /* ---------- cabeçalho, menu e busca ---------- */
  var header;
  function renderHeader() {
    header = $('#header');
    header.innerHTML =
      '<div class="nav wrap">' +
        '<a class="logo" href="#inicio" aria-label="' + esc(S.name) + ', início">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></a>' +
        '<nav class="links" id="links" aria-label="Categorias"></nav>' +
        '<div class="tools">' +
          '<div class="search" id="search" role="search">' + SEARCH_ICON +
            '<input id="q" type="search" placeholder="Buscar produtos" autocomplete="off" aria-label="Buscar produtos" aria-controls="results" aria-expanded="false">' +
            '<div id="results" class="results" hidden></div></div>' +
          '<button type="button" class="icon-btn search-toggle" id="search-toggle" aria-label="Buscar produtos" aria-expanded="false" aria-controls="search">' + SEARCH_ICON + '</button>' +
          '<button type="button" class="account-link" id="account-link">Minha conta</button>' +
          '<button type="button" class="icon-btn burger" id="burger" aria-label="Abrir menu" aria-expanded="false" aria-controls="links"><span></span><span></span></button>' +
        '</div>' +
      '</div>' +
      '<div class="mega" id="mega" hidden></div>';

    var mega = $('#mega'), burger = $('#burger'), q = $('#q'), results = $('#results');
    function openMega(catId) {
      var c = CATS.filter(function (x) { return x.id === catId; })[0];
      if (!c || window.innerWidth < 900 || !inCat(c.id).length) return closeMega();
      mega.innerHTML = '<div class="wrap mega-in"><div><p class="eyebrow">Comprar ' + esc(c.name) + '</p>' +
        inCat(c.id).map(function (p) {
          return '<a class="mega-item" href="#p-' + esc(p.id) + '">' + esc(p.name) + (SHOW ? ' <small>' + brl0(p.price) + '</small>' : '') + '</a>';
        }).join('') + '</div><div class="mega-more"><p class="eyebrow">Mais</p>' +
        '<a href="#c-' + esc(c.id) + '">Ver todos os modelos</a><a href="#s-catalogo">Todas as categorias</a>' +
        '<a target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e tenho uma dúvida sobre ' + c.name + '.') + '">Tirar dúvida no WhatsApp</a></div></div>';
      mega.hidden = false; document.body.classList.add('mega-open');
    }
    function closeMega() { mega.hidden = true; document.body.classList.remove('mega-open'); }
    function closeMenu() { header.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Abrir menu'); }
    function closeSearch() { header.classList.remove('searching'); $('#search-toggle').setAttribute('aria-expanded', 'false'); }
    header.addEventListener('mouseover', function (e) {
      var a = e.target.closest('.links a');
      if (a && a.dataset.cat) openMega(a.dataset.cat);
      else if (e.target.closest('.logo, .tools, .links a:not([data-cat])')) closeMega();
    });
    header.addEventListener('focusin', function (e) { var a = e.target.closest('.links a[data-cat]'); if (a) openMega(a.dataset.cat); else if (!e.target.closest('.mega')) closeMega(); });
    header.addEventListener('mouseleave', closeMega);
    header.addEventListener('click', function (e) {
      if (e.target.closest('a')) { closeMega(); closeMenu(); closeSearch(); hideResults(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (header.classList.contains('open')) { closeMenu(); burger.focus(); }
      if (header.classList.contains('searching')) { closeSearch(); $('#search-toggle').focus(); }
      closeMega(); hideResults();
    });
    burger.addEventListener('click', function () {
      var o = header.classList.toggle('open'); closeSearch();
      burger.setAttribute('aria-expanded', String(o)); burger.setAttribute('aria-label', o ? 'Fechar menu' : 'Abrir menu');
    });
    $('#search-toggle').addEventListener('click', function () {
      var o = header.classList.toggle('searching'); closeMenu();
      this.setAttribute('aria-expanded', String(o));
      if (o) q.focus(); else hideResults();
    });
    $('#account-link').addEventListener('click', function () { window.AcantoAuth.open({ opener: this }); });

    function hideResults() { results.hidden = true; q.setAttribute('aria-expanded', 'false'); }
    function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    q.addEventListener('input', function () {
      var raw = q.value.trim(), term = norm(raw);
      if (!term) return hideResults();
      var ask = '<a class="r-ask" target="_blank" rel="noopener" href="' + wa('Olá! Procuro por: ' + raw) + '">Perguntar no WhatsApp</a>';
      if (STATE === 'loading') results.innerHTML = '<p>Carregando o catálogo…</p>';
      else if (!PRODUCTS.length) results.innerHTML = '<p>Catálogo em atualização. ' + ask + '</p>';
      else {
        var found = PRODUCTS.filter(function (p) { return norm(p.name + ' ' + catOf(p).name + ' ' + p.cond).indexOf(term) > -1; }).slice(0, 6);
        results.innerHTML = found.length ? found.map(function (p) {
          return '<a href="#p-' + esc(p.id) + '"><span class="r-img">' + art(p, 0) + '</span><span>' + esc(p.name) +
            '<small>' + esc(p.cond) + ' · ' + (SHOW ? brl0(p.price) + ' no Pix' : 'consultar preço') + (p.available === false ? ' · indisponível' : '') + '</small></span></a>';
        }).join('') : '<p>Nada encontrado para “' + esc(raw) + '”. ' + ask + '</p>';
      }
      results.hidden = false; q.setAttribute('aria-expanded', 'true');
    });
    q.addEventListener('keydown', function (e) {
      var items = $$('a', results);
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); items[0].focus(); }
      if (e.key === 'Enter') { var first = $('a[href^="#p-"]', results); if (first) { location.hash = first.getAttribute('href'); q.value = ''; hideResults(); closeSearch(); q.blur(); } }
    });
    results.addEventListener('keydown', function (e) {
      var items = $$('a', results), i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) q.focus(); else items[i - 1].focus(); }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.search') && !e.target.closest('#search-toggle')) hideResults(); });
    renderLinks();
  }
  function renderLinks() {
    $('#links').innerHTML = liveCats().map(function (c) {
      return '<a href="#c-' + esc(c.id) + '" data-cat="' + esc(c.id) + '">' + esc(c.short || c.name) + '</a>';
    }).join('') + (STATE === 'ok' && !PRODUCTS.length ? '<a href="#s-catalogo">Catálogo</a>' : '') + '<a href="#s-sobre">Sobre</a><a href="#s-duvidas">Dúvidas</a>';
  }

  /* ---------- cartão de produto ---------- */
  function card(p) {
    var first = p.options[0] ? p.options[0].values[0][0].split(' · ')[0] + ' · ' : '';
    var n = p.colors.length, out = p.available === false, info = priceInfo(p);
    return '<a class="card' + (out ? ' is-out' : '') + '" href="#p-' + esc(p.id) + '" data-cond="' + esc(p.cond) + '">' +
      '<div class="card-img">' + art(p, 0) + (out ? '<span class="out-label">Indisponível</span>' : '') + '</div>' +
      '<div class="card-body">' +
        '<p class="tags"><span class="cond">' + esc(p.cond) + '</span>' +
          promoBadge(info) + (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') + '</p>' +
        '<h4>' + esc(p.name) + '</h4>' +
        '<p class="muted small">' + esc(first) + plural(n, 'cor', 'cores') + '</p>' +
        priceLine(p, info) +
        '<div class="dots" aria-hidden="true">' + p.colors.map(function (c) { return '<i style="background:' + hex(c[1]) + '"></i>'; }).join('') + '</div>' +
      '</div></a>';
  }
  function track(list, label) {
    return '<div class="track-wrap"><div class="track" tabindex="0" role="region" aria-label="' + esc(label) + '">' + list.map(card).join('') + '</div>' +
      '<button type="button" class="track-btn prev" aria-label="Anteriores" hidden>' + ICON.prev + '</button><button type="button" class="track-btn next" aria-label="Próximos" hidden>' + ICON.next + '</button></div>';
  }
  // Setas de prateleira (desktop): só aparecem quando há conteúdo escondido.
  function initTracks(root) {
    $$('.track-wrap', root).forEach(function (w) {
      if (w.dataset.ready) return; w.dataset.ready = '1';
      var t = $('.track', w), prev = $('.prev', w), next = $('.next', w), raf = 0;
      function update() { raf = 0; var max = t.scrollWidth - t.clientWidth - 2; prev.hidden = t.scrollLeft <= 2; next.hidden = t.scrollLeft >= max; }
      t.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
      prev.addEventListener('click', function () { t.scrollBy({ left: -t.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' }); });
      next.addEventListener('click', function () { t.scrollBy({ left: t.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' }); });
      if ('ResizeObserver' in window) new ResizeObserver(update).observe(t); else update();
    });
  }

  /* ---------- página inicial ---------- */
  function renderHome() {
    var fb = S.showcaseFallback || { color: '#7b2f36', title: '' }, sc = hex(fb.color);
    // O topo já vem no HTML (primeira pintura rápida, sem salto de layout); aqui só sincroniza com config.js.
    $('#hero-title').innerHTML = '<b>' + esc(S.name) + '.</b> ' + esc(S.headline) + ' ' + esc(S.region) + '.';

    var showcase = '<section class="show" id="show" aria-labelledby="t1-title" style="--c:' + sc + ';--c1:' + light(sc, .25) + ';--c2:' + dark(sc, .35) + '">' +
      '<div class="show-pin"><canvas id="sparks" aria-hidden="true"></canvas><i class="halo" aria-hidden="true"></i>' +
      '<div class="scene" aria-hidden="true"><div class="phone3d" id="phone3d">' +
        '<div class="face back"><div class="plateau"><i class="lens l1"></i><i class="lens l2"></i><i class="lens l3"></i><i class="flash"></i></div><i class="sheen"></i><i class="shade"></i></div>' +
        '<div class="face front"><div class="screen"><i class="island"></i><span class="screen-logo">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></span></div><i class="sheen"></i><i class="shade"></i></div>' +
        '<i class="side side-l"></i><i class="side side-r"></i><i class="side side-t"></i><i class="side side-b"></i>' +
      '</div><i class="floor"></i></div>' +
      '<div class="show-txt t1" id="t1"><p class="eyebrow">Lançamento</p><h2 id="t1-title">' + esc(fb.title) + '</h2></div>' +
      '<div class="show-txt t2" id="t2"></div>' +
      '</div></section>';

    var catalog = '<section class="wrap catalog" id="catalogo"><h2 class="title"><b>Todos os modelos.</b> Escolha o seu.</h2>' +
      '<div id="catalog-rows" aria-busy="true"><div class="row skeleton" aria-hidden="true"><div class="track">' + '<i class="card ghost"></i>'.repeat(4) + '</div></div></div></section>';

    var how = '<section class="wrap steps"><h2 class="title"><b>Simples assim.</b> Do site ao seu bolso.</h2><ol>' +
      '<li><b>1</b><h3>Escolha</h3><p>Modelo, cor e configuração, direto no site.</p></li>' +
      '<li><b>2</b><h3>Chame no WhatsApp</h3><p>Sua escolha chega pronta e nosso time responde com o preço do dia e a disponibilidade.</p></li>' +
      '<li><b>3</b><h3>Receba</h3><p>Entrega combinada para ' + esc(S.region) + '.</p></li></ol></section>';
    var where = [S.address, S.hours].filter(Boolean).join(' · ');
    var trust = '<section class="wrap trust" id="sobre"><h2 class="title"><b>Sobre a ' + esc(S.name) + '.</b> Compre com tranquilidade.</h2><div class="grid4">' +
      S.trust.map(function (t) { return '<div class="tile"><span class="check">' + ICON.check + '</span><h3>' + esc(t[0]) + '</h3><p>' + esc(t[1]) + '</p></div>'; }).join('') +
      '</div>' + (where ? '<p class="muted small where">' + esc(where) + '</p>' : '') + '</section>';
    var faq = '<section class="wrap faq" id="duvidas"><h2 class="title"><b>Dúvidas.</b> As mais comuns.</h2>' +
      S.faq.map(function (f) { return '<details><summary>' + esc(f[0]) + '</summary><p>' + esc(f[1]) + '</p></details>'; }).join('') +
      '<p class="cta center"><a class="btn wa" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de tirar uma dúvida.') + '">' + WA_ICON + 'Falar com a loja</a></p></section>';

    // Espaços do "Personalizar site" entram só nestes encaixes; a estrutura original fica protegida.
    $('#inicio').insertAdjacentHTML('afterend', '<div id="custom-content"></div><div class="slot" id="slot-topo"></div>' + showcase + '<div class="slot" id="slot-meio"></div>' + catalog +
      '<div class="slot" id="slot-catalogo"></div>' + how + trust + '<div class="slot" id="slot-final"></div>' + faq);
    renderShowcaseText(null);
    initShowcase();
  }

  /* ----- partes que dependem do catálogo ----- */
  var carouselCtl = null;
  function renderCarousel() {
    var box = $('#carousel'), slides = PRODUCTS.filter(function (p) { return p.featured; });
    if (!slides.length) slides = PRODUCTS.slice(0, 4);
    var html;
    if (slides.length) {
      html = slides.map(function (p, i) {
        var opt = p.options[0] ? ' ' + esc(p.options[0].values[0][0].split(' · ')[0]) + '.' : '';
        return '<article class="slide' + (i ? '' : ' on') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' + slides.length + '" style="--glow:' + hex(p.colors[0][1]) + '"' + (i ? ' aria-hidden="true"' : '') + '>' +
          '<div class="slide-txt"><p class="eyebrow">' + esc(catOf(p).name) + (p.badge ? ' · <span class="hl">' + esc(p.badge) + '</span>' : '') + '</p><h2>' + esc(p.name) + '</h2>' +
          '<p class="lead">' + esc(joinOu(p.colors.map(function (c) { return c[0]; }))) + '.' + opt + '</p>' +
          '<p class="small slide-price"><b>' + (SHOW ? 'A partir de ' + brl0(p.price) + ' no Pix' : 'Pronta entrega · preço do dia no WhatsApp') + '</b></p>' +
          '<p class="cta"><a class="btn" href="#p-' + esc(p.id) + '"' + (i ? ' tabindex="-1"' : '') + '>Comprar</a><a class="btn ghost" href="#c-' + esc(p.cat) + '"' + (i ? ' tabindex="-1"' : '') + '>Ver modelos</a></p></div>' +
          '<div class="slide-art">' + art(p, 0, i === 0) + '</div></article>';
      }).join('');
    } else {
      // Sem produtos publicados: destaques institucionais (não são produtos).
      slides = S.brandSlides || [];
      html = slides.map(function (b, i) {
        return '<article class="slide brand' + (i ? '' : ' on') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' + slides.length + '" style="--glow:' + hex(b[3]) + '"' + (i ? ' aria-hidden="true"' : '') + '>' +
          '<div class="slide-txt"><p class="eyebrow">' + esc(b[0]) + '</p><h2>' + esc(b[1]) + '</h2><p class="lead">' + esc(b[2]) + '</p>' +
          '<p class="cta"><a class="btn" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de saber os modelos disponíveis.') + '"' + (i ? ' tabindex="-1"' : '') + '>Ver disponibilidade</a></p></div>' +
          '<div class="slide-art">' + artOf(b[3], 3) + '</div></article>';
      }).join('');
    }
    var n = slides.length;
    box.innerHTML = html + (n > 1 ? '<div class="car-ctl">' + slides.map(function (p, i) {
      return '<button type="button" class="dot' + (i ? '' : ' on') + '" data-i="' + i + '" aria-label="Mostrar destaque ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '><i></i></button>';
    }).join('') + '<button type="button" class="pause" id="pause"></button></div>' : '');
    box.classList.remove('is-loading');
    initCarousel(box, n);
  }

  function initCarousel(box, n) {
    if (carouselCtl) carouselCtl.destroy();
    if (n < 2) { carouselCtl = null; return; }
    var slides = $$('.slide', box), dots = $$('.dot', box), pause = $('#pause', box), i = 0;
    var userPaused = reduced, hover = false, offscreen = false, ac = new AbortController(), sig = { signal: ac.signal };
    function go(k) {
      i = (k + n) % n;
      slides.forEach(function (s, j) {
        var on = j === i; s.classList.toggle('on', on);
        if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        $$('a', s).forEach(function (a) { if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); });
      });
      dots.forEach(function (d, j) { d.classList.toggle('on', j === i); if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    }
    var timer = 0;
    function sync() {
      var stop = userPaused || hover || offscreen || document.hidden;
      box.classList.toggle('paused', stop);
      // Movimento reduzido: sem barra animada; troca simples a cada 6 s só se a pessoa der play.
      if (reduced) { clearInterval(timer); timer = stop ? 0 : setInterval(function () { go(i + 1); }, 6000); }
      pause.innerHTML = userPaused ? ICON.play : ICON.pause;
      pause.setAttribute('aria-label', userPaused ? 'Reproduzir carrossel' : 'Pausar carrossel');
    }
    // O avanço automático acompanha a barra de progresso do ponto ativo (CSS), que pausa junto.
    box.addEventListener('animationend', function (e) { if (e.target.parentNode && e.target.parentNode.classList.contains('dot')) go(i + 1); }, sig);
    dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.dataset.i); }, sig); });
    pause.addEventListener('click', function () { userPaused = !userPaused; sync(); }, sig);
    box.addEventListener('mouseenter', function () { hover = true; sync(); }, sig);
    box.addEventListener('mouseleave', function () { hover = false; sync(); }, sig);
    box.addEventListener('focusin', function () { hover = true; sync(); }, sig);
    box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) { hover = false; sync(); } }, sig);
    document.addEventListener('visibilitychange', sync, sig);
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(i + 1); } else if (e.key === 'ArrowLeft') { go(i - 1); }
    }, sig);
    // Gesto de arrastar (toque e mouse), sem bloquear a rolagem vertical.
    var x0 = null, y0 = 0;
    box.addEventListener('pointerdown', function (e) { if (e.target.closest('.car-ctl')) return; x0 = e.clientX; y0 = e.clientY; }, sig);
    box.addEventListener('pointerup', function (e) {
      if (x0 === null) return; var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(i + (dx < 0 ? 1 : -1));
    }, sig);
    box.addEventListener('pointercancel', function () { x0 = null; }, sig);
    // Fora da tela o carrossel pausa (sem animação nem recálculo de estilo enquanto a pessoa rola a página).
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (en) { offscreen = !en[0].isIntersecting; sync(); }) : null;
    if (io) io.observe(box);
    if (!reduced) box.classList.add('auto');
    sync();
    carouselCtl = { destroy: function () { ac.abort(); clearInterval(timer); if (io) io.disconnect(); } };
  }

  function renderCats() {
    var list = liveCats();
    $('#cats').innerHTML = list.map(function (c) {
      return '<a href="#c-' + esc(c.id) + '"><span>' + art(inCat(c.id)[0], 0) + '</span>' + esc(c.short || c.name) + '</a>';
    }).join('');
  }

  function showcaseProduct() {
    return byId(S.showcaseId) || PRODUCTS.filter(function (p) { return p.featured && catOf(p).type === 'phone'; })[0] ||
      PRODUCTS.filter(function (p) { return catOf(p).type === 'phone'; })[0] || null;
  }
  function renderShowcaseText(show) {
    var sec = $('#show'), t2 = $('#t2');
    if (show) {
      var sc = hex(show.colors[0][1]);
      sec.style.setProperty('--c', sc); sec.style.setProperty('--c1', light(sc, .25)); sec.style.setProperty('--c2', dark(sc, .35));
      $('#t1-title').innerHTML = 'Vai de ' + esc(show.name) + '.<br>Você escolhe a cor, a gente confirma na hora.';
    }
    var cta = show ? '<a class="btn" href="#p-' + esc(show.id) + '">Escolher o meu</a>'
      : '<a class="btn" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e quero saber o preço de hoje.') + '">Pedir o preço de hoje</a>';
    t2.innerHTML = (SHOW && show
      ? '<p class="eyebrow">A partir de</p><p class="big">' + brl0(show.price) + '</p><p class="muted">no Pix, ou ' + S.installments + 'x de ' + parcela(show.price) + '</p>'
      : '<p class="eyebrow">Pronta entrega</p><p class="big">Preço na hora.</p><p class="muted">Escolha a cor e receba o valor de hoje pelo WhatsApp.</p>') + cta;
    if (showcase) showcase.refresh();
  }

  function renderCatalog() {
    var box = $('#catalog-rows');
    box.removeAttribute('aria-busy');
    if (STATE === 'error') {
      box.innerHTML = '<div class="empty"><h3>Não foi possível carregar os produtos.</h3><p>Verifique sua conexão e tente de novo, ou fale direto com a loja.</p>' +
        '<p class="cta"><button type="button" class="btn" id="retry">Tentar novamente</button><a class="btn ghost" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de ver os modelos disponíveis.') + '">Falar no WhatsApp</a></p></div>';
      $('#retry').addEventListener('click', function () {
        this.disabled = true; this.textContent = 'Carregando…';
        window.AcantoCatalog.load().then(applyData);
      });
      return;
    }
    if (!PRODUCTS.length) {
      box.innerHTML = '<div class="empty"><h3>Catálogo em atualização.</h3><p>Estamos revisando os modelos disponíveis. Diga qual aparelho você procura e respondemos com disponibilidade e preço do dia.</p>' +
        '<p class="cta"><a class="btn wa" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + '. Procuro um aparelho, quais modelos vocês têm hoje?') + '">' + WA_ICON + 'Perguntar no WhatsApp</a></p></div>';
      return;
    }
    box.innerHTML = liveCats().map(function (c) {
      var list = inCat(c.id);
      var conds = list.map(function (p) { return p.cond; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      return '<div class="row" id="cat-' + esc(c.id) + '"><div class="row-head"><h3>' + esc(c.name) + '</h3><span class="muted small">' + plural(list.length, 'modelo', 'modelos') + '</span>' +
        (conds.length > 1 ? '<div class="chips" role="group" aria-label="Filtrar ' + esc(c.name) + ' por condição"><button type="button" class="chip on" data-f="" aria-pressed="true">Todos</button>' +
          conds.map(function (k) { return '<button type="button" class="chip" data-f="' + esc(k) + '" aria-pressed="false">' + esc(k) + '</button>'; }).join('') + '</div>' : '') +
        '</div>' + track(list, c.name) + '</div>';
    }).join('');
    initTracks(box);
    $$('.row', box).forEach(function (row) {
      $$('.chip', row).forEach(function (chip) {
        chip.addEventListener('click', function () {
          $$('.chip', row).forEach(function (c) { var on = c === chip; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
          $$('.card', row).forEach(function (c) { c.hidden = !!chip.dataset.f && c.dataset.cond !== chip.dataset.f; if (!c.hidden) c.classList.add('enter'); });
          var t = $('.track', row); t.scrollLeft = 0; t.dispatchEvent(new Event('scroll'));
          setTimeout(function () { $$('.card.enter', row).forEach(function (c) { c.classList.remove('enter'); }); }, 400);
        });
      });
    });
  }

  /* ---------- animação 3D controlada pela rolagem ---------- */
  var showcase = null;
  function initShowcase() {
    var sec = $('#show'), pin = $('.show-pin', sec), phone = $('#phone3d'), t1 = $('#t1'), t2 = $('#t2'), cv = $('#sparks');
    if (reduced) { sec.classList.add('static'); showcase = { refresh: function () {} }; return; }
    var sheens = $$('.sheen', phone), shades = $$('.shade', phone), floor = $('.floor', sec), halo = $('.halo', sec);
    var mqNarrow = window.matchMedia('(max-width: 899px)'), narrow = mqNarrow.matches;
    var top = 0, travel = 1, active = false, queued = 0, last = -1;
    // Medidas ficam em cache: o quadro de animação só lê scrollY (sem forçar layout).
    function measure() {
      var r = sec.getBoundingClientRect();
      top = r.top + window.scrollY;
      travel = Math.max(1, sec.offsetHeight - pin.offsetHeight);
      narrow = mqNarrow.matches;
      last = -1; frame();
    }
    function textAt(el, o, y) {
      el.style.opacity = o;
      el.style.transform = narrow ? 'translate(-50%,' + y.toFixed(1) + 'px)' : 'translateY(calc(-50% + ' + y.toFixed(1) + 'px))';
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    }
    // Cada quadro escreve apenas transform/opacity em elementos específicos (camadas compostas pela GPU).
    function frame() {
      queued = 0;
      var p = clamp((window.scrollY - top) / travel);
      if (p === last) return; last = p;
      // Ato 1 (0–0,62): o giro original, de três quartos para frente.
      // Ato 2 (0,62–0,88): o aparelho vira e revela a tela.  Ato 3: assentamento.
      var a = smooth(clamp(p / 0.62)), b = smooth(clamp((p - 0.62) / 0.26)), c = clamp((p - 0.88) / 0.12);
      var ry = -42 + 58 * a + 164 * b + 8 * c;
      var rx = 14 - 14 * a - 7 * Math.sin(b * Math.PI);
      var rz = -14 + 14 * a;
      var s = 0.86 + 0.18 * a + 0.06 * b;
      var rad = ry * Math.PI / 180, facing = Math.abs(Math.cos(rad));
      phone.style.transform = 'rotateY(' + ry.toFixed(2) + 'deg) rotateX(' + rx.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')';
      // Luz: o reflexo atravessa a superfície conforme o ângulo; a face escurece de perfil; a sombra no chão acompanha a largura aparente.
      var sheenT = 'translateX(' + (Math.sin(rad) * -70).toFixed(1) + '%)', shadeO = ((1 - facing) * 0.45).toFixed(3);
      for (var i = 0; i < sheens.length; i++) { sheens[i].style.transform = sheenT; shades[i].style.opacity = shadeO; }
      floor.style.transform = 'translateX(-50%) scaleX(' + (0.35 + 0.65 * facing).toFixed(3) + ')';
      halo.style.opacity = (0.35 + 0.65 * b).toFixed(3);
      var o1 = clamp(Math.min((p - 0.08) / 0.12, (0.5 - p) / 0.1));
      var o2 = clamp((p - 0.74) / 0.12);
      textAt(t1, o1, (1 - o1) * (p < 0.3 ? 16 : -16));
      textAt(t2, o2, (1 - o2) * 16);
    }
    function request() { if (active && !queued) queued = requestAnimationFrame(frame); }
    window.addEventListener('scroll', request, { passive: true });
    var rz = 0; window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(measure); });
    // Conteúdo acima (campanhas, catálogo) pode mudar de altura depois de carregar.
    if ('ResizeObserver' in window) new ResizeObserver(function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(measure); }).observe($('#home'));

    // Partículas: só desenham com a seção visível e a aba ativa; menos partículas em aparelhos modestos.
    var ctx = cv.getContext('2d'), dots = [], running = false, w = 0, h = 0, dpr = 1;
    var count = lowPower ? 24 : (window.innerWidth < 700 ? 36 : 70);
    for (var k = 0; k < count; k++) dots.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + 0.4, s: Math.random() * 0.0006 + 0.00015, a: Math.random() * 0.7 + 0.2 });
    // Pontos pequenos e desfocados: resolução 1x basta e custa 4x menos que 2x em telas retina.
    function size() { dpr = 1; w = cv.offsetWidth; h = cv.offsetHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function draw() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#f7d27a';
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i]; d.y -= d.s; if (d.y < 0) { d.y = 1; d.x = Math.random(); }
        ctx.globalAlpha = d.a; ctx.beginPath(); ctx.arc(d.x * w, d.y * h, d.r, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(draw);
    }
    function setRunning(v) { if (v && !running) { running = true; size(); draw(); } else if (!v) running = false; }
    window.addEventListener('resize', function () { if (running) size(); });
    document.addEventListener('visibilitychange', function () { setRunning(active && !document.hidden); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        active = en[0].isIntersecting;
        if (active) { measure(); }
        setRunning(active && !document.hidden);
      }, { rootMargin: '200px 0px' }).observe(sec);
    } else { active = true; setRunning(true); }
    measure();
    showcase = { refresh: measure };
  }

  /* ---------- página do produto ---------- */
  var state = { id: null, color: 0, opts: [], view: -1 };

  function total(p, base) {
    return p.options.reduce(function (sum, o, i) { return sum + (o.values[state.opts[i] || 0][1] || 0); }, base == null ? p.price : base);
  }
  function promoUntil(id) {
    var pr = PROMOS.filter(function (x) { return x.id === id; })[0];
    if (!pr || !pr.endsAt) return '';
    var d = new Date(pr.endsAt); return ' · até ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function stageMedia(p) {
    if (state.view >= 0 && p.gallery && p.gallery[state.view]) return photoTag(p.gallery[state.view], p, 0, true);
    if (state.view === -2 && p.videoId) return '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(p.videoId) + '?autoplay=1&rel=0" title="Vídeo: ' + esc(p.name) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    return art(p, state.color, true);
  }

  function renderProduct(p, animate) {
    var cat = catOf(p), sibs = inCat(p.cat), at = sibs.indexOf(p);
    var start = Math.max(0, Math.min(at - 1, sibs.length - 4));
    var near = sibs.slice(start, start + 4);
    var info = priceInfo(p, p.options.map(function (o, i) { return state.opts[i] || 0; })), price = info.total, full = info.total < info.regular ? info.regular : 0, col = p.colors[state.color];
    var promoLine = info.promo ? '<p class="promo-line">' + (info.promo.badge ? promoBadge({ badge: info.promo.badge, accent: info.accent }) : '') + '<span>' + esc(info.promo.name) + promoUntil(info.promo.id) + '</span></p>' : '';
    var out = p.available === false;

    var models = sibs.length > 1 ? '<section><h2><b>Modelo.</b> Qual é o ideal para você?</h2>' + near.map(function (m) {
      return '<a class="opt' + (m === p ? ' on' : '') + '" href="#p-' + esc(m.id) + '"' + (m === p ? ' aria-current="page"' : '') + '><span><b>' + esc(m.name) + '</b><small>' + esc(m.cond) +
        (m.options[0] && m.options[0].label !== 'Condição' ? ' · ' + esc(m.options[0].values[0][0].split(' · ')[0]) : '') + (m.available === false ? ' · indisponível' : '') + '</small></span>' + (SHOW ? '<em>' + brl0(m.price) + '</em>' : '') + '</a>';
    }).join('') + '</section>' : '';

    var colors = '<section><h2><b>Cor.</b> Escolha a sua favorita.</h2><p class="small">Cor: <b>' + esc(col[0]) + '</b></p><div class="swatches" role="group" aria-label="Cores">' +
      p.colors.map(function (c, i) {
        return '<button type="button" class="sw' + (i === state.color ? ' on' : '') + '" data-color="' + i + '" style="--sw:' + hex(c[1]) + '" aria-label="' + esc(c[0]) + '" aria-pressed="' + (i === state.color) + '"></button>';
      }).join('') + '</div></section>';

    var options = p.options.map(function (o, oi) {
      return '<section><h2><b>' + esc(o.label) + '.</b> ' + esc(o.ask) + '</h2><div role="group" aria-label="' + esc(o.label) + '">' + o.values.map(function (v, vi) {
        var on = (state.opts[oi] || 0) === vi;
        return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-opt="' + oi + '" data-val="' + vi + '" aria-pressed="' + on + '"><span><b>' + esc(v[0]) + '</b></span>' +
          (SHOW ? '<em>' + (v[1] ? '+ ' + brl0(v[1]) : 'Incluso') + '</em>' : '') + '</button>';
      }).join('') + '</div></section>';
    }).join('');

    var resumo = [p.name, col[0]].concat(p.options.map(function (o, i) { return o.values[state.opts[i] || 0][0].split(' · ')[0]; })).join(' · ');
    var cta = out
      ? '<button type="button" class="btn full" disabled>Indisponível no momento</button>' +
        '<a class="btn ghost full" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + '. Quando o ' + p.name + ' (' + p.cond + ') volta ao estoque?') + '">Perguntar sobre reposição</a>'
      : '<a class="btn wa full" target="_blank" rel="noopener" href="#" data-purchase="true">' + WA_ICON + (SHOW ? 'Comprar pelo WhatsApp' : 'Consultar preço no WhatsApp') + '</a>' +
        '<p class="muted small center">Você será levado ao WhatsApp com a mensagem já preenchida. Nenhum pagamento é feito no site.</p>';
    var buy = '<section class="buy" id="buy"><p class="muted small">Sua escolha</p><p class="resumo">' + esc(resumo) + '</p>' + promoLine +
      (SHOW ? '<p class="big">' + (full ? '<s>' + brl(full) + '</s>' : '') + brl(price) + ' <small>no Pix</small></p><p class="muted">ou ' + S.installments + 'x de ' + parcela(price) + ' no cartão</p>'
            : '<p class="muted">Receba o preço de hoje e a disponibilidade em poucos minutos.</p>') +
      cta + '<ul class="mini"><li>' + ICON.check + 'Nota fiscal</li><li>' + ICON.check + 'Garantia</li><li>' + ICON.check + 'Entrega em ' + esc(S.region) + '</li></ul></section>';

    var specs = '<section><h2><b>Ficha do produto.</b> O que vem com ele.</h2><dl class="specs">' +
      p.specs.concat([['Cor', col[0]]]).map(function (s) { return '<div><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd></div>'; }).join('') + '</dl></section>';

    var thumbs = p.colors.map(function (c, i) {
      var on = state.view === -1 && i === state.color;
      return '<button type="button" class="thumb' + (on ? ' on' : '') + '" data-color="' + i + '" aria-label="Ver na cor ' + esc(c[0]) + '" aria-pressed="' + on + '">' + art(p, i) + '</button>';
    }).concat((p.gallery || []).map(function (src, i) {
      var on = state.view === i;
      return '<button type="button" class="thumb' + (on ? ' on' : '') + '" data-view="' + i + '" aria-label="Foto ' + (i + 1) + '" aria-pressed="' + on + '"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async"></button>';
    })).concat(p.videoId ? ['<button type="button" class="thumb video' + (state.view === -2 ? ' on' : '') + '" data-view="-2" aria-label="Assistir ao vídeo" aria-pressed="' + (state.view === -2) + '">' + ICON.play + '</button>'] : []);

    var others = sibs.filter(function (m) { return m !== p; }).slice(0, 8);
    $('#product').innerHTML = '<div class="wrap pdp">' +
      '<nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a> › <a href="#c-' + esc(cat.id) + '">' + esc(cat.name) + '</a> › <span aria-current="page">' + esc(p.name) + '</span></nav>' +
      '<p class="tags"><span class="cond">' + esc(p.cond) + '</span>' + promoBadge(info) + (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') + '</p>' +
      '<h1 id="pdp-title" tabindex="-1">Comprar ' + esc(p.name) + '</h1>' +
      '<p class="muted">' + (out ? 'Indisponível no momento. Pergunte pelo WhatsApp quando chega a reposição.' : SHOW ? 'A partir de ' + brl0(p.price) + ' no Pix ou em até ' + S.installments + 'x no cartão'
        : 'Escolha a configuração e consulte o preço de hoje pelo WhatsApp') + '</p>' +
      '<div class="pgrid"><div class="gallery"><div class="stage' + (animate ? ' swap' : '') + (state.view === -2 ? ' is-video' : '') + '">' + stageMedia(p) + '</div>' +
      (thumbs.length > 1 ? '<div class="thumbs">' + thumbs.join('') + '</div>' : '') + '</div>' +
      '<div class="config">' + models + colors + options + buy + specs + '</div></div>' +
      (others.length ? '<div class="row related"><div class="row-head"><h3>Veja também</h3></div>' + track(others, 'Veja também') + '</div>' : '') +
      '</div>' +
      '<div class="buybar"><div><b>' + (SHOW ? brl(price) : esc(p.name)) + '</b><small>' + (SHOW ? 'no Pix · ' : '') + esc(col[0]) + '</small></div>' +
      (out ? '<span class="muted small">Indisponível</span>' : '<a class="btn wa" target="_blank" rel="noopener" href="#" data-purchase="true">' + WA_ICON + (SHOW ? 'Comprar' : 'Consultar preço') + '</a>') + '</div>';
    initTracks($('#product'));
    document.title = p.name + ' — ' + S.name;
  }

  function renderMissing() {
    $('#product').innerHTML = '<div class="wrap pdp missing"><h1 id="pdp-title" tabindex="-1">Este produto não está disponível.</h1>' +
      '<p class="muted">Ele pode ter saído do catálogo. Veja os modelos atuais ou pergunte pelo WhatsApp.</p>' +
      '<p class="cta"><a class="btn" href="#s-catalogo">Ver catálogo</a><a class="btn ghost" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e procuro um produto que não encontrei.') + '">Falar no WhatsApp</a></p></div>';
    document.title = 'Produto indisponível — ' + S.name;
  }

  $('#product').addEventListener('click', function (e) {
    var p = byId(state.id);
    if (e.target.closest('[data-purchase]')) {
      e.preventDefault();
      if (!p || p.available === false) { toast('Este produto está indisponível no momento.', 'warn'); return; }
      window.AcantoAuth.purchase({ id: state.id, color: state.color, opts: p.options.map(function (o, i) { return state.opts[i] || 0; }) },
        { title: p.name, detail: [p.colors[state.color][0]].concat(p.options.map(function (o, i) { return o.values[state.opts[i] || 0][0]; })).join(' · ') });
      return;
    }
    var b = e.target.closest('button'); if (!b || !p) return;
    var focusSel, animate = false;
    if (b.dataset.color !== undefined) { animate = state.color !== +b.dataset.color || state.view !== -1; state.color = +b.dataset.color; state.view = -1; focusSel = (b.classList.contains('thumb') ? '.thumb' : '.sw') + '[data-color="' + b.dataset.color + '"]'; }
    else if (b.dataset.view !== undefined) { animate = true; state.view = +b.dataset.view; focusSel = '.thumb[data-view="' + b.dataset.view + '"]'; }
    else if (b.dataset.opt !== undefined) { state.opts[+b.dataset.opt] = +b.dataset.val; focusSel = '[data-opt="' + b.dataset.opt + '"][data-val="' + b.dataset.val + '"]'; }
    else return;
    renderProduct(p, animate);
    var f = $(focusSel, $('#product')); if (f) f.focus({ preventScroll: true });
  });

  /* ---------- rodapé e botão flutuante ---------- */
  function renderFooter() {
    var cats = liveCats();
    $('#footer').innerHTML = '<div class="wrap foot">' +
      '<div><a class="logo" href="#inicio">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></a><p>' +
      [S.address || S.city, S.hours, 'Entrega em ' + S.region].filter(Boolean).map(esc).join('<br>') + '</p></div>' +
      '<div><h4>Comprar</h4>' + (cats.length ? cats.map(function (c) { return '<a href="#c-' + esc(c.id) + '">' + esc(c.name) + '</a>'; }).join('') : '<a href="#s-catalogo">Catálogo</a>') + '</div>' +
      '<div><h4>Atendimento</h4><a target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + '.') + '">WhatsApp</a>' +
      (S.instagram ? '<a target="_blank" rel="noopener" href="' + esc(S.instagram) + '">Instagram</a>' : '') +
      (S.email ? '<a href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a>' : '') +
      '<a href="/privacidade.html">Política de privacidade</a><a href="/trocas.html">Trocas e garantia</a></div></div>' +
      '<div class="wrap legal"><p>' + [S.razaoSocial || S.name, 'CNPJ ' + S.cnpj, S.city].filter(Boolean).map(esc).join(' · ') + '</p>' +
      '<p>Loja independente. Apple, iPhone, iPad, Mac, AirPods e Apple Watch são marcas da Apple Inc., usadas apenas para identificar os produtos vendidos. Preços e estoque sujeitos a confirmação no atendimento.</p>' +
      '<p>© ' + new Date().getFullYear() + ' ' + esc(S.name) + '</p></div>';
    var f = $('#wa-float');
    f.href = wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de atendimento.');
    f.innerHTML = WA_ICON;
  }

  /* ---------- rotas (#inicio, #p-id, #c-categoria, #s-secao) ---------- */
  var HOME_TITLE = document.title, lastRoute = '';
  function route() {
    var h = location.hash || '#inicio', m = h.match(/^#p-([\w-]+)/), home = $('#home'), prod = $('#product');
    if (m) {
      if (STATE === 'loading') return; // o catálogo chama route() de novo ao chegar
      var p = byId(m[1]);
      if (p) { if (state.id !== p.id) state = { id: p.id, color: 0, opts: [], view: -1 }; renderProduct(p); }
      else { state.id = null; renderMissing(); }
      home.hidden = true; prod.hidden = false; document.body.classList.add('on-product');
      if (lastRoute !== h) { window.scrollTo(0, 0); var t = $('#pdp-title'); if (t) t.focus({ preventScroll: true }); }
      lastRoute = h;
      return;
    }
    var wasProduct = !prod.hidden;
    state.id = null; prod.hidden = true; home.hidden = false; document.body.classList.remove('on-product');
    document.title = HOME_TITLE; lastRoute = h;
    if (wasProduct && showcase) showcase.refresh();
    var c = h.match(/^#c-([\w-]+)/), s = h.match(/^#s-([\w-]+)/);
    var target = c ? (document.getElementById('cat-' + c[1]) || document.getElementById('catalogo')) : s ? document.getElementById(s[1]) : h === '#inicio' ? null : document.getElementById(h.slice(1));
    if (target) target.scrollIntoView({ behavior: reduced || wasProduct ? 'auto' : 'smooth', block: 'start' });
    else if (h === '#inicio' || wasProduct) window.scrollTo(0, 0);
  }

  /* ---------- chegada do catálogo ---------- */
  function applyData(d) {
    STATE = d.ok ? 'ok' : 'error';
    CATS = d.categories; PRODUCTS = d.products; SHOW = d.showPrices === true; S.showPrices = SHOW;
    PROMOS = Array.isArray(d.promotions) ? d.promotions : []; SECTIONS = Array.isArray(d.sections) ? d.sections : []; SERVER_OFFSET = (d.serverTime || Date.now()) - Date.now();
    window.CATEGORIES = CATS; window.PRODUCTS = PRODUCTS;
    window.AcantoContent = d.blocks; window.AcantoServerTime = d.serverTime;
    renderLinks(); renderCarousel(); renderCats(); renderShowcaseText(showcaseProduct()); renderCatalog(); renderFooter();
    var custom = $('#custom-content'); custom.replaceChildren(); $('#announce').replaceChildren();
    window.AcantoBlocks.render(custom, PRODUCTS, card, { show: SHOW, announce: $('#announce'), init: initTracks, art: art, byId: byId });
    renderBuilder(); scheduleRefresh(d);
    route();
    window.AcantoAuth.resume();
  }

  function renderBuilder() {
    if (!window.AcantoSections) return;
    window.AcantoSections.render({ slots: { topo: $('#slot-topo'), meio: $('#slot-meio'), catalogo: $('#slot-catalogo'), final: $('#slot-final') }, announce: $('#announce'),
      sections: SECTIONS, promotions: PROMOS, card: card, art: art, byId: byId, wa: wa, waIcon: WA_ICON, priceInfo: priceInfo, offset: SERVER_OFFSET, preview: !!window.ACANTO_PREVIEW, edit: !!window.ACANTO_EDIT, init: initTracks });
    if (window.ACANTO_PREVIEW) window.dispatchEvent(new Event('acanto:rendered'));
  }
  // Quando uma promoção, espaço ou componente termina, o catálogo é recarregado e os preços normais voltam sozinhos.
  var refreshTimer = 0;
  function scheduleRefresh() {
    clearTimeout(refreshTimer); if (window.ACANTO_PREVIEW) return;
    var now = Date.now() + SERVER_OFFSET, next = Infinity;
    function consider(iso) { var t = iso ? Date.parse(iso) : NaN; if (t > now && t < next) next = t; }
    PROMOS.forEach(function (p) { consider(p.endsAt); });
    SECTIONS.forEach(function (s) { consider(s.endsAt); s.components.forEach(function (c) { consider(c.endsAt); consider(c.startsAt); }); });
    if (next - now < 2147483000) refreshTimer = setTimeout(function () { window.dispatchEvent(new Event('acanto:refresh')); }, next - now + 1000);
  }
  // Pré-visualização do painel: recebe o rascunho e redesenha com os mesmos componentes da página pública.
  window.addEventListener('acanto:preview', function (e) {
    var d = e.detail || {};
    if (Array.isArray(d.sections)) SECTIONS = d.sections;
    if (Array.isArray(d.promotions)) PROMOS = d.promotions;
    renderBuilder(); renderCatalog();
    if (d.focus) { var t = document.getElementById(d.focus); if (t) t.scrollIntoView({ block: 'start' }); }
  });

  renderHeader(); renderHome(); renderFooter();
  window.addEventListener('hashchange', route);
  window.addEventListener('acanto:refresh', function () { window.AcantoCatalog.load().then(applyData); });
  route();
  window.restoreAcantoSelection = function (sel) {
    var product = byId(sel.id); if (!product) return;
    state = { id: product.id, color: product.colors[sel.color] ? sel.color : 0, opts: product.options.map(function (o, i) { return o.values[sel.opts[i]] ? sel.opts[i] : 0; }), view: -1 };
    if (location.hash !== '#p-' + product.id) { history.replaceState(null, '', '#p-' + product.id); }
    route();
  };
  window.AcantoCatalog.ready.then(applyData);
})();
