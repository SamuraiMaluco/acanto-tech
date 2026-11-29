(function () {
  'use strict';
  var S = window.STORE, CATS = window.CATEGORIES, PRODUCTS = window.PRODUCTS;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SHOW = S.showPrices !== false; // false = cliente consulta o preço no WhatsApp

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function brl(n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function brl0(n) { return 'R$ ' + Math.round(n).toLocaleString('pt-BR'); }
  function parcela(n) { return brl(n * S.cardFactor / S.installments); }
  function byId(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function inCat(c) { return PRODUCTS.filter(function (p) { return p.cat === c; }); }
  function catOf(p) { return CATS.filter(function (c) { return c.id === p.cat; })[0]; }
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
  function wa(text) {
    return 'https://wa.me/' + String(S.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
  }
  function joinOu(list) {
    if (list.length < 2) return list.join('');
    return list.slice(0, -1).join(', ') + ' ou ' + list[list.length - 1];
  }
  var WA_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.800 2 6.800L3 29l6.700-2c1.900 1 4 1.600 6.300 1.600 7.200 0 13-5.700 13-12.800S23.200 3 16 3zm0 23.300c-2 0-3.900-.6-5.500-1.600l-.4-.2-4 1.200 1.200-3.800-.3-.4a10.300 10.300 0 0 1-1.700-5.700C5.300 10 10.100 5.300 16 5.300S26.700 10 26.700 15.800 21.900 26.300 16 26.300zm5.900-7.800c-.3-.2-1.900-.9-2.200-1-.3-.1-.5-.2-.7.2-.2.300-.8 1-1 1.200-.2.2-.4.2-.7.1-1.900-.9-3.200-1.700-4.400-3.800-.3-.6.3-.5.900-1.700.1-.2 0-.4 0-.5l-1-2.400c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.300-1.100 1-1.100 2.500s1.100 2.900 1.200 3.100c.2.2 2.200 3.300 5.300 4.600 2 .8 2.700.9 3.700.8.600-.1 1.900-.8 2.100-1.500.300-.7.300-1.400.2-1.500z"/></svg>';

  /* ---------- ilustrações (usadas quando o produto não tem foto) ---------- */
  var uid = 0;
  function art(p, colorIdx) {
    var col = p.colors[colorIdx || 0] || p.colors[0];
    if (col[2]) return '<img src="' + esc(col[2]) + '" alt="' + esc(p.name + ' ' + col[0]) + '" loading="lazy">';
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

  function catIcon(cat) {
    var p = inCat(cat.id)[0];
    return p ? art(p, 0) : '';
  }

  /* ---------- cabeçalho, menu e busca ---------- */
  function renderHeader() {
    var links = CATS.map(function (c) {
      return '<a href="#c-' + c.id + '" data-cat="' + c.id + '">' + esc(c.short || c.name) + '</a>';
    }).join('') + '<a href="#s-sobre">Sobre</a>';
    $('#header').innerHTML =
      '<div class="nav wrap">' +
        '<a class="logo" href="#inicio" aria-label="' + esc(S.name) + ' — início">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></a>' +
        '<label class="search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.500" cy="8.500" r="5.500" fill="none" stroke="currentColor" stroke-width="1.600"/><path d="M13 13l4.500 4.500" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/></svg>' +
          '<input id="q" type="search" placeholder="Buscar" autocomplete="off" aria-label="Buscar produtos"><div id="results" class="results" hidden></div></label>' +
        '<button type="button" class="account-link" id="account-link">Minha conta</button>' +
        '<nav class="links" aria-label="Categorias">' + links + '</nav>' +
        '<button class="burger" id="burger" aria-label="Abrir menu" aria-expanded="false"><span></span><span></span></button>' +
      '</div>' +
      '<div class="mega" id="mega" hidden></div>';

    var header = $('#header'), mega = $('#mega');
    function openMega(catId) {
      var c = CATS.filter(function (x) { return x.id === catId; })[0];
      if (!c || window.innerWidth < 900) return;
      mega.innerHTML = '<div class="wrap mega-in"><div><p class="eyebrow">Comprar ' + esc(c.name) + '</p>' +
        inCat(c.id).map(function (p) {
          return '<a class="mega-item" href="#p-' + p.id + '">' + esc(p.name) + (SHOW ? ' <small>' + brl0(p.price) + '</small>' : '') + '</a>';
        }).join('') + '</div><div class="mega-more"><p class="eyebrow">Mais</p>' +
        '<a href="#c-' + c.id + '">Ver todos os modelos</a><a href="#s-catalogo">Todas as categorias</a>' +
        '<a target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e tenho uma dúvida sobre ' + c.name + '.') + '">Tirar dúvida no WhatsApp</a></div></div>';
      mega.hidden = false; document.body.classList.add('mega-open');
    }
    function closeMega() { mega.hidden = true; document.body.classList.remove('mega-open'); }
    $$('.links a[data-cat]', header).forEach(function (a) {
      a.addEventListener('mouseenter', function () { openMega(a.dataset.cat); });
      a.addEventListener('focus', function () { openMega(a.dataset.cat); });
    });
    $$('.links a:not([data-cat]), .logo, .search', header).forEach(function (a) { a.addEventListener('mouseenter', closeMega); });
    header.addEventListener('mouseleave', closeMega);
    header.addEventListener('click', function (e) {
      if (e.target.closest('a')) { closeMega(); header.classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false'); hideResults(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMega(); hideResults(); } });

    $('#burger').addEventListener('click', function () {
      var o = header.classList.toggle('open');
      this.setAttribute('aria-expanded', o ? 'true' : 'false');
    });

    var q = $('#q'), results = $('#results');
    function hideResults() { results.hidden = true; }
    function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    q.addEventListener('input', function () {
      var term = norm(q.value.trim());
      if (!term) return hideResults();
      var found = PRODUCTS.filter(function (p) { return norm(p.name + ' ' + catOf(p).name + ' ' + p.cond).indexOf(term) > -1; }).slice(0, 6);
      results.innerHTML = found.length ? found.map(function (p) {
        return '<a href="#p-' + p.id + '"><span class="r-img">' + art(p, 0) + '</span><span>' + esc(p.name) + '<small>' + esc(p.cond) + ' · ' + (SHOW ? brl0(p.price) + ' no Pix' : 'consultar preço') + '</small></span></a>';
      }).join('') : '<p>Nada encontrado. <a target="_blank" rel="noopener" href="' + wa('Olá! Procuro por: ' + q.value.trim()) + '">Perguntar no WhatsApp</a></p>';
      results.hidden = false;
    });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var first = $('a[href^="#p-"]', results); if (first) { location.hash = first.getAttribute('href'); q.value = ''; hideResults(); q.blur(); } }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.search')) hideResults(); });
  }

  /* ---------- página inicial ---------- */
  function card(p) {
    var first = p.options[0] ? p.options[0].values[0][0].split(' · ')[0] + ' · ' : '';
    var n = p.colors.length;
    return '<a class="card" href="#p-' + p.id + '" data-cond="' + esc(p.cond) + '">' +
      '<div class="card-img">' + art(p, 0) + '</div>' +
      '<div class="card-body"><h4>' + esc(p.name) + '</h4>' +
      '<p class="muted small">' + esc(first) + n + (n > 1 ? ' cores' : ' cor') + '</p>' +
      '<span class="badge">' + esc(p.cond) + '</span>' +
      (SHOW ? '<p class="muted small from">A partir de</p><p class="price">' + brl(p.price) + '</p>' +
        '<p class="muted small">ou ' + S.installments + 'x de <b>' + parcela(p.price) + '</b></p>'
        : '<p class="price">Consultar preço</p><p class="muted small">Valor do dia pelo WhatsApp</p>') +
      '<div class="dots">' + p.colors.map(function (c) { return '<i style="background:' + hex(c[1]) + '" title="' + esc(c[0]) + '"></i>'; }).join('') + '</div>' +
      '<span class="btn ghost full">Ver detalhes</span></div></a>';
  }

  function renderHome() {
    var slides = PRODUCTS.filter(function(p){return p.featured;}); if (!slides.length) slides = PRODUCTS.slice(0,4);
    var show = byId(S.showcaseId) || PRODUCTS[0];
    if (!show) { $('#home').textContent = "Nosso catálogo está sendo atualizado. Fale com a loja para saber mais."; return; }
    var sc = hex(show.colors[0][1]);

    var hero = '<section class="hero wrap">' +
      '<h1><b>' + esc(S.name) + '.</b> ' + esc(S.headline) + ' ' + esc(S.region) + '.</h1>' +
      '<div class="carousel" id="carousel" aria-roledescription="carrossel">' +
      slides.map(function (p, i) {
        var opt = p.options[0] ? ' ' + esc(p.options[0].values[0][0].split(' · ')[0]) + '.' : '';
        return '<article class="slide' + (i ? '' : ' on') + '" style="--glow:' + hex(p.colors[0][1]) + '">' +
          '<div class="slide-txt"><p class="eyebrow">' + esc(catOf(p).name) + '</p><h2>' + esc(p.name) + '</h2>' +
          '<p class="lead">' + esc(joinOu(p.colors.map(function (c) { return c[0]; }))) + '.' + opt + '</p>' +
          '<p class="small"><b>' + (SHOW ? 'A partir de ' + brl0(p.price) + ' no Pix' : 'Pronta entrega · preço do dia no WhatsApp') + '</b></p>' +
          '<p class="cta"><a class="btn" href="#p-' + p.id + '">Comprar</a><a class="btn ghost" href="#c-' + p.cat + '">Ver modelos</a></p></div>' +
          '<div class="slide-art">' + art(p, 0) + '</div></article>';
      }).join('') +
      '<div class="car-ctl">' + slides.map(function (p, i) {
        return '<button class="dot' + (i ? '' : ' on') + '" data-i="' + i + '" aria-label="Destaque ' + (i + 1) + ': ' + esc(p.name) + '"></button>';
      }).join('') + '<button class="pause" id="pause" aria-label="Pausar carrossel">❚❚</button></div></div>' +
      '<div class="cats">' + CATS.map(function (c) {
        return '<a href="#c-' + c.id + '"><span>' + catIcon(c) + '</span>' + esc(c.short || c.name) + '</a>';
      }).join('') + '</div></section>';

    var showcase = '<section class="show" id="show" style="--c:' + sc + ';--c1:' + light(sc, .25) + ';--c2:' + dark(sc, .35) + '">' +
      '<div class="show-pin"><canvas id="sparks" aria-hidden="true"></canvas>' +
      '<div class="scene"><div class="phone3d" id="phone3d"><div class="plateau"><i class="lens l1"></i><i class="lens l2"></i><i class="lens l3"></i><i class="flash"></i></div><div class="shine"></div></div></div>' +
      '<div class="show-txt t1" id="t1"><p class="eyebrow">— Lançamento</p><h2>Vai de ' + esc(show.name) + '.<br>Você escolhe a cor, a gente confirma na hora.</h2></div>' +
      '<div class="show-txt t2" id="t2">' + (SHOW
        ? '<p class="eyebrow">— A partir de</p><p class="big">' + brl0(show.price) + '</p><p class="muted">no Pix, ou ' + S.installments + 'x de ' + parcela(show.price) + '</p>'
        : '<p class="eyebrow">— Pronta entrega</p><p class="big">Preço na hora.</p><p class="muted">Escolha a cor e receba o valor de hoje pelo WhatsApp.</p>') +
      '<a class="btn" href="#p-' + show.id + '">Escolher o meu</a></div>' +
      '</div></section>';

    var catalog = '<section class="wrap catalog" id="catalogo"><h2 class="title"><b>Todos os modelos.</b> Escolha o seu.</h2>' +
      CATS.map(function (c) {
        var list = inCat(c.id); if (!list.length) return '';
        var conds = list.map(function (p) { return p.cond; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        return '<div class="row" id="cat-' + c.id + '"><div class="row-head"><h3>' + esc(c.name) + '</h3><span class="muted small">' + list.length + (list.length > 1 ? ' modelos' : ' modelo') + '</span>' +
          (conds.length > 1 ? '<div class="chips" role="group" aria-label="Filtrar ' + esc(c.name) + '"><button class="chip on" data-f="">Todos</button>' +
            conds.map(function (k) { return '<button class="chip" data-f="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') + '</div>' : '') +
          '</div><div class="track">' + list.map(card).join('') + '</div></div>';
      }).join('') + '</section>';

    var how = '<section class="wrap steps"><h2 class="title"><b>Simples assim.</b> Do site ao seu bolso.</h2><ol>' +
      '<li><b>1</b><h3>Escolha</h3><p>Modelo, cor e configuração, direto no site.</p></li>' +
      '<li><b>2</b><h3>Chame no WhatsApp</h3><p>Sua escolha chega pronta e nosso time responde com o preço do dia e a disponibilidade.</p></li>' +
      '<li><b>3</b><h3>Receba</h3><p>Entrega combinada para ' + esc(S.region) + '.</p></li></ol></section>';
    var where = [S.address, S.hours].filter(Boolean).join(' · ');

    var trust = '<section class="wrap trust" id="sobre"><h2 class="title"><b>Sobre a ' + esc(S.name) + '.</b> Compre com tranquilidade.</h2><div class="grid4">' +
      S.trust.map(function (t) { return '<div class="tile"><span class="check">✓</span><h3>' + esc(t[0]) + '</h3><p>' + esc(t[1]) + '</p></div>'; }).join('') +
      '</div>' + (where ? '<p class="muted small where">' + esc(where) + '</p>' : '') + '</section>';

    var faq = '<section class="wrap faq"><h2 class="title"><b>Dúvidas.</b> As mais comuns.</h2>' +
      S.faq.map(function (f) { return '<details><summary>' + esc(f[0]) + '</summary><p>' + esc(f[1]) + '</p></details>'; }).join('') +
      '<p class="cta center"><a class="btn wa" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de tirar uma dúvida.') + '">' + WA_ICON + 'Falar com a loja</a></p></section>';

    $('#home').innerHTML = hero + '<div id=custom-content></div>' + showcase + catalog + how + trust + faq;
    window.AcantoBlocks.render(document.querySelector('#custom-content'), PRODUCTS, card);
    initCarousel(); initShowcase(); initChips();
  }

  function initCarousel() {
    var slides = $$('.slide'), dots = $$('.dot'), i = 0, timer = null, paused = reduced;
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
    }
    function play() { clearInterval(timer); if (!paused && slides.length > 1) timer = setInterval(function () { go(i + 1); }, 6000); }
    dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.dataset.i); play(); }); });
    var pause = $('#pause');
    function label() { pause.textContent = paused ? '▶' : '❚❚'; pause.setAttribute('aria-label', paused ? 'Reproduzir carrossel' : 'Pausar carrossel'); }
    pause.addEventListener('click', function () { paused = !paused; label(); play(); });
    label(); play();
  }

  function initChips() {
    $$('.row').forEach(function (row) {
      $$('.chip', row).forEach(function (chip) {
        chip.addEventListener('click', function () {
          $$('.chip', row).forEach(function (c) { c.classList.toggle('on', c === chip); });
          $$('.card', row).forEach(function (c) { c.hidden = !!chip.dataset.f && c.dataset.cond !== chip.dataset.f; });
          $('.track', row).scrollLeft = 0;
        });
      });
    });
  }

  function initShowcase() {
    var sec = $('#show'), phone = $('#phone3d'), t1 = $('#t1'), t2 = $('#t2'), cv = $('#sparks');
    if (reduced) { sec.classList.add('static'); return; }
    function clamp(v) { return Math.max(0, Math.min(1, v)); }
    function frame() {
      var r = sec.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
      phone.style.transform = 'rotateY(' + (-42 + 62 * p) + 'deg) rotateX(' + (14 - 14 * p) + 'deg) rotateZ(' + (-14 + 14 * p) + 'deg) scale(' + (0.86 + 0.24 * p) + ')';
      t1.style.opacity = clamp(Math.min((p - 0.08) / 0.12, (0.5 - p) / 0.1));
      var o2 = clamp((p - 0.58) / 0.14);
      t2.style.opacity = o2; t2.style.pointerEvents = o2 > 0.5 ? 'auto' : 'none';
    }
    window.addEventListener('scroll', frame, { passive: true });
    window.addEventListener('resize', frame);
    frame();

    var ctx = cv.getContext('2d'), dots = [], running = false, w, h;
    function size() { w = cv.width = cv.offsetWidth; h = cv.height = cv.offsetHeight; }
    for (var k = 0; k < 70; k++) dots.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.800 + 0.400, s: Math.random() * 0.000600 + 0.000150, a: Math.random() * 0.700 + 0.200 });
    function draw() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      dots.forEach(function (d) {
        d.y -= d.s; if (d.y < 0) { d.y = 1; d.x = Math.random(); }
        ctx.globalAlpha = d.a; ctx.fillStyle = '#f7d27a';
        ctx.beginPath(); ctx.arc(d.x * w, d.y * h, d.r, 0, 6.283); ctx.fill();
      });
      requestAnimationFrame(draw);
    }
    size(); window.addEventListener('resize', size);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        var vis = en[0].isIntersecting;
        if (vis && !running) { running = true; size(); draw(); } else if (!vis) running = false;
      }).observe(sec);
    }
  }

  /* ---------- página do produto ---------- */
  var state = { id: null, color: 0, opts: [] };

  function total(p) {
    return p.options.reduce(function (sum, o, i) { return sum + (o.values[state.opts[i] || 0][1] || 0); }, p.price);
  }
  function productUrl(p) { return location.origin + location.pathname + '#p-' + p.id; }
  function waProduct(p) {
    var price = total(p), lines = [
      'Olá! Vim pelo site da ' + S.name + (SHOW ? ' e tenho interesse neste produto:' : ' e gostaria de saber o preço deste produto:'), '',
      '*' + p.name + '* (' + p.cond + ')',
      '• Cor: ' + p.colors[state.color][0]
    ];
    p.options.forEach(function (o, i) { lines.push('• ' + o.label + ': ' + o.values[state.opts[i] || 0][0]); });
    if (SHOW) lines.push('• Valor: ' + brl(price) + ' no Pix (ou ' + S.installments + 'x de ' + parcela(price) + ')');
    lines.push('', 'Link: ' + productUrl(p), '', SHOW ? 'Ainda está disponível?' : 'Qual o valor e a disponibilidade?');
    return wa(lines.join('\n'));
  }

  function renderProduct(p) {
    var cat = catOf(p), sibs = inCat(p.cat), at = sibs.indexOf(p);
    var start = Math.max(0, Math.min(at - 1, sibs.length - 4));
    var near = sibs.slice(start, start + 4);
    var price = total(p), col = p.colors[state.color];

    var models = sibs.length > 1 ? '<section><h2><b>Modelo.</b> Qual é o ideal para você?</h2>' + near.map(function (m) {
      return '<a class="opt' + (m === p ? ' on' : '') + '" href="#p-' + m.id + '"' + (m === p ? ' aria-current="true"' : '') + '><span><b>' + esc(m.name) + '</b><small>' + esc(m.cond) +
        (m.options[0] && m.options[0].label !== 'Condição' ? ' · ' + esc(m.options[0].values[0][0].split(' · ')[0]) : '') + '</small></span>' + (SHOW ? '<em>' + brl0(m.price) + '</em>' : '') + '</a>';
    }).join('') + '</section>' : '';

    var colors = '<section><h2><b>Cor.</b> Escolha a sua favorita.</h2><p class="small">Cor – <b>' + esc(col[0]) + '</b></p><div class="swatches">' +
      p.colors.map(function (c, i) {
        return '<button class="sw' + (i === state.color ? ' on' : '') + '" data-color="' + i + '" style="--sw:' + hex(c[1]) + '" aria-label="' + esc(c[0]) + '" aria-pressed="' + (i === state.color) + '"></button>';
      }).join('') + '</div></section>';

    var options = p.options.map(function (o, oi) {
      return '<section><h2><b>' + esc(o.label) + '.</b> ' + esc(o.ask) + '</h2>' + o.values.map(function (v, vi) {
        var on = (state.opts[oi] || 0) === vi;
        return '<button class="opt' + (on ? ' on' : '') + '" data-opt="' + oi + '" data-val="' + vi + '" aria-pressed="' + on + '"><span><b>' + esc(v[0]) + '</b></span>' +
          (SHOW ? '<em>' + (v[1] ? '+ ' + brl0(v[1]) : 'Incluso') + '</em>' : '') + '</button>';
      }).join('') + '</section>';
    }).join('');

    var resumo = [p.name, col[0]].concat(p.options.map(function (o, i) { return o.values[state.opts[i] || 0][0].split(' · ')[0]; })).join(' · ');
    var buy = '<section class="buy" id="buy"><p class="muted small">Sua escolha</p><p class="resumo">' + esc(resumo) + '</p>' +
      (SHOW ? '<p class="big">' + brl(price) + ' <small>no Pix</small></p><p class="muted">ou ' + S.installments + 'x de ' + parcela(price) + ' no cartão</p>'
            : '<p class="muted">Receba o preço de hoje e a disponibilidade em poucos minutos.</p>') +
      '<a class="btn wa full" target="_blank" rel="noopener" href="#" data-purchase="true">' + WA_ICON + (SHOW ? 'Comprar pelo WhatsApp' : 'Consultar preço no WhatsApp') + '</a>' +
      '<p class="muted small center">Você será levado ao WhatsApp com a mensagem já preenchida. Nenhum pagamento é feito no site.</p>' +
      '<ul class="mini"><li>✓ Nota fiscal</li><li>✓ Garantia</li><li>✓ Entrega em ' + esc(S.region) + '</li></ul></section>';

    var specs = '<section><h2><b>Ficha do produto.</b> O que vem com ele.</h2><dl class="specs">' +
      p.specs.concat([['Cor', col[0]]]).map(function (s) { return '<div><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd></div>'; }).join('') + '</dl></section>';

    var others = sibs.filter(function (m) { return m !== p; }).slice(0, 8);
    $('#product').innerHTML = '<div class="wrap pdp">' +
      '<nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a> › <a href="#c-' + cat.id + '">' + esc(cat.name) + '</a> › <span>' + esc(p.name) + '</span></nav>' +
      '<p class="eyebrow">' + esc(p.cond) + '</p><h1>Comprar ' + esc(p.name) + '</h1>' +
      '<p class="muted">' + (SHOW ? 'A partir de ' + brl0(p.price) + ' no Pix ou em até ' + S.installments + 'x no cartão'
        : 'Escolha a configuração e consulte o preço de hoje pelo WhatsApp') + '</p>' +
      '<div class="pgrid"><div class="gallery"><div class="stage">' + art(p, state.color) + '</div>' +
      (p.colors.length > 1 ? '<div class="thumbs">' + p.colors.map(function (c, i) {
        return '<button class="thumb' + (i === state.color ? ' on' : '') + '" data-color="' + i + '" aria-label="Ver na cor ' + esc(c[0]) + '">' + art(p, i) + '</button>';
      }).join('') + '</div>' : '') + '</div>' +
      '<div class="config">' + models + colors + options + buy + specs + '</div></div>' +
      (others.length ? '<div class="row related"><div class="row-head"><h3>Veja também</h3></div><div class="track">' + others.map(card).join('') + '</div></div>' : '') +
      '</div>' +
      '<div class="buybar"><div><b>' + (SHOW ? brl(price) : esc(p.name)) + '</b><small>' + (SHOW ? 'no Pix · ' : '') + esc(col[0]) + '</small></div>' +
      '<a class="btn wa" target="_blank" rel="noopener" href="#" data-purchase="true">' + WA_ICON + (SHOW ? 'Comprar' : 'Consultar preço') + '</a></div>';
    document.title = p.name + ' — ' + S.name;
  }

  $('#product').addEventListener('click', function (e) {
    if(e.target.closest('[data-purchase]')) {e.preventDefault(); if(!byId(state.id).available){alert('Produto indisponível no momento.');return;} window.AcantoAuth.purchase({id:state.id,color:state.color,opts:Array.from(state.opts, v=>v??0)}); return;}
    var b = e.target.closest('button'); if (!b) return;
    var p = byId(state.id);
    if (b.dataset.color !== undefined) state.color = +b.dataset.color;
    else if (b.dataset.opt !== undefined) state.opts[+b.dataset.opt] = +b.dataset.val;
    else return;
    renderProduct(p);
  });

  /* ---------- rodapé e botão flutuante ---------- */
  function renderFooter() {
    $('#footer').innerHTML = '<div class="wrap foot">' +
      '<div><a class="logo" href="#inicio">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></a><p>' +
      [S.address || S.city, S.hours, 'Entrega em ' + S.region].filter(Boolean).map(esc).join('<br>') + '</p></div>' +
      '<div><h4>Comprar</h4>' + CATS.map(function (c) { return '<a href="#c-' + c.id + '">' + esc(c.name) + '</a>'; }).join('') + '</div>' +
      '<div><h4>Atendimento</h4><a target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + '.') + '">WhatsApp</a>' +
      (S.instagram ? '<a target="_blank" rel="noopener" href="' + esc(S.instagram) + '">Instagram</a>' : '') +
      (S.email ? '<a href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a>' : '') +
      '<a href="privacidade.html">Política de privacidade</a><a href="trocas.html">Trocas e garantia</a></div></div>' +
      '<div class="wrap legal"><p>' + [S.razaoSocial || S.name, 'CNPJ ' + S.cnpj, S.city].filter(Boolean).map(esc).join(' · ') + '</p>' +
      '<p>Loja independente. Apple, iPhone, iPad, Mac, AirPods e Apple Watch são marcas da Apple Inc., usadas apenas para identificar os produtos vendidos. Preços e estoque sujeitos a confirmação no atendimento.</p>' +
      '<p>© ' + new Date().getFullYear() + ' ' + esc(S.name) + '</p></div>';
    var f = $('#wa-float');
    f.href = wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de atendimento.');
    f.innerHTML = WA_ICON;
  }

  /* ---------- rotas (#/ , #p-id , #c-categoria , #s-secao) ---------- */
  var HOME_TITLE = document.title;
  function route() {
    var h = location.hash || '#inicio', m = h.match(/^#p-([\w-]+)/), p = m && byId(m[1]);
    var home = $('#home'), prod = $('#product');
    if (p) {
      if (state.id !== p.id) state = { id: p.id, color: 0, opts: [] };
      renderProduct(p);
      home.hidden = true; prod.hidden = false; document.body.classList.add('on-product');
      window.scrollTo(0, 0);
      return;
    }
    state.id = null; prod.hidden = true; home.hidden = false; document.body.classList.remove('on-product');
    document.title = HOME_TITLE;
    var c = h.match(/^#c-([\w-]+)/), s = h.match(/^#s-([\w-]+)/);
    var target = c ? document.getElementById('cat-' + c[1]) : s ? document.getElementById(s[1]) : null;
    if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    else window.scrollTo(0, 0);
  }

  renderHeader(); renderHome(); renderFooter();
  $('#account-link').addEventListener('click',()=>window.AcantoAuth.open());
  window.addEventListener('hashchange', route);
  route();
  window.restoreAcantoSelection = function(p){if(byId(p.id)){location.hash="p-"+p.id;route();var product=byId(p.id);state.color=product.colors[p.color]?p.color:0;state.opts=product.options.map((o,i)=>o.values[p.opts[i]]?p.opts[i]:0);renderProduct(product);}};
  window.AcantoAuth.resume();
})();
