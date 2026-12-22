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
  function byId(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  /* Endereços públicos rastreáveis (/produtos, /categorias, /marcas). Na pré-visualização do painel continuam com # (não muda o endereço do quadro). */
  var PREVIEW = !!window.ACANTO_PREVIEW;
  function slugify(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80); }
  function productHref(id) { return PREVIEW ? '#p-' + id : '/produtos/' + id; }
  function categoryHref(id) { return PREVIEW ? '#explorar?cat=' + encodeURIComponent(id) : '/categorias/' + id; }
  function brandHref(b) { var s = slugify(b); return PREVIEW || !s ? '#explorar?marca=' + encodeURIComponent(b) : '/marcas/' + s; }
  window.AcantoProductHref = productHref;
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
  var NAV_PATHS = {
    grid: 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z', phone: 'M6.5 2.5h7a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9 15h2',
    laptop: 'M4.5 5h11v8h-11zM2.5 15.5h15', tablet: 'M4.5 2.5h11a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9.5 15h1',
    console: 'M6 7h8a4 4 0 0 1 4 4v1a3 3 0 0 1-5.2 2L12 13H8l-.8 1A3 3 0 0 1 2 12v-1a4 4 0 0 1 4-4zM6 9.5v2.5M4.8 10.8h2.5M13.5 10.5h.01M15 12h.01',
    watch: 'M7 2.5h6l.5 3M7 17.5h6l.5-3M6.5 5.5h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z', audio: 'M4 13v-3a6 6 0 0 1 12 0v3M4 13a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2zM16 13a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z',
    monitor: 'M3 3.5h14v10H3zM10 13.5v3M6.5 16.5h7', tv: 'M2.5 5h15v10h-15zM7 2.5l3 2.5 3-2.5M6 17.5h8', accessory: 'M10 3v4M7 7h6v4a3 3 0 0 1-6 0zM10 14v3',
    tag: 'M10.5 3H17v6.5l-8 8L3 11.5zM13.5 6.5h.01', bolt: 'M11 2.5L4.5 11H10l-1 6.5L15.5 9H10z', star: 'M10 3l2.2 4.5 4.8.7-3.5 3.4.8 4.8L10 14.1 5.7 16.4l.8-4.8L3 8.2l4.8-.7z',
    box: 'M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5zM3.5 6.5L10 10l6.5-3.5M10 10v7', refresh: 'M15.5 8A6 6 0 0 0 4.6 6.5M4.5 3v3.5H8M4.5 12a6 6 0 0 0 10.9 1.5M15.5 17v-3.5H12',
    clock: 'M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM10 6.5V10l2.5 2', moto: 'M5 15a2.5 2.5 0 1 0 0-.01zM15 15a2.5 2.5 0 1 0 0-.01zM7.5 14.5h5l2-5h-4l-2 3M13 6.5h2.5l1 3',
    heart: 'M10 16.5s-6.5-3.8-6.5-8.3A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 6.5 2.2c0 4.5-6.5 8.3-6.5 8.3z'
  };
  function navIcon(name) { return svgIcon(NAV_PATHS[name] || NAV_PATHS.grid); }
  var SEARCH_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* ---------- fotos reais, com ilustração de reserva ---------- */
  function photoFor(p, i) {
    var col = p.colors[i] || p.colors[0] || [];
    if (col[2]) return col[2];
    if (i === 0 && p.gallery && p.gallery[0]) return p.gallery[0];
    return '';
  }
  /* Foto de uma cor na página do produto e nos seletores de cor. A cor é identificada pela posição dela no cadastro
     (o mesmo número que vai para o WhatsApp e é conferido pelo servidor), nunca pelo nome. Quando a cor não tem foto
     própria, a foto de outra cor não é mostrada como se fosse ela:
       own     → foto cadastrada para esta cor;
       general → nenhuma cor tem foto própria: foto geral do produto, identificada como ilustrativa;
       none    → outras cores têm foto e esta não: ilustração desenhada na cor, identificada como tal.
     Produto de uma cor só (ou sem nomes de cor) segue como sempre: a primeira foto é a foto do produto. */
  function namedColors(p) { return p.colors.filter(function (c) { return c[0]; }).length; }
  function colorPhoto(p, i) {
    var col = p.colors[i] || [];
    if (col[2]) return { src: col[2], kind: 'own' };
    if (namedColors(p) < 2) { var one = photoFor(p, i); return { src: one, kind: one ? 'own' : 'none' }; }
    if (p.colors.some(function (c) { return c[2]; })) return { src: '', kind: 'none' };
    var g = (p.gallery || [])[0] || '';
    return { src: g, kind: g ? 'general' : 'none' };
  }
  function colorNote(p, i, kind) {
    var name = (p.colors[i] || [])[0] || '';
    if (kind === 'general') return 'Foto ilustrativa. A cor ' + name + ' pode ter outro acabamento.';
    if (kind === 'none' && namedColors(p) > 1) return 'Foto da cor ' + name + ' indisponível. Mostramos uma ilustração.';
    return '';
  }
  function noteTag(text) { return text ? '<p class="ph-note" role="note">' + svgIcon('M10 6.5v4.2M10 13.6v.1M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4z') + '<span>' + esc(text) + '</span></p>' : ''; }
  // Chave da cor no endereço (?cor=2-prata): posição + nome. Se a posição não bate mais com o nome (cores
  // reordenadas), procura pelo nome; se nenhum bate, a escolha é ignorada.
  function colorKey(p, i) { var c = p.colors[i]; return c ? i + (c[0] ? '-' + slugify(c[0]) : '') : ''; }
  function colorFromKey(p, key) {
    var m = /^(\d{1,2})(?:-([a-z0-9-]{1,60}))?$/.exec(String(key || '')); if (!m) return -1;
    var i = +m[1], c = p.colors[i];
    if (c && (!m[2] || slugify(c[0]) === m[2])) return i;
    if (m[2]) for (var k = 0; k < p.colors.length; k++) if (slugify(p.colors[k][0]) === m[2]) return k;
    return -1;
  }
  /* Foto do produto numa prateleira/componente (photo = escolha do editor para aquele lugar; null = como sempre).
     Ordem: foto escolhida à mão para o produto → versão sem fundo da foto principal (se pedida e existir) →
     foto principal. Nunca muda o produto: a página dele e as outras prateleiras seguem com as fotos de sempre. */
  var MEDIA_SRC = /^\/api\/media\/[a-f0-9-]{36}(\?v=\d{1,6})?$/; // ?v=revisão: versão atual após substituir/restaurar
  function shelfPhoto(p, photo) {
    var base = photoFor(p, 0);
    if (!photo) return base;
    var pick = (photo.picks || []).filter(function (x) { return x.id === p.id; })[0];
    if (pick && MEDIA_SRC.test(pick.src)) return pick.src;
    if (photo.source === 'cutout' && base && p.cutouts && MEDIA_SRC.test(p.cutouts[base] || '')) return p.cutouts[base];
    return base;
  }
  function photoTag(src, p, i, eager, alt) {
    var col = p.colors[i] || p.colors[0] || [''];
    return '<img src="' + esc(src) + '" alt="' + esc(alt || p.name + (col[0] ? ' na cor ' + col[0] : '')) + '" decoding="async"' +
      (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' data-fallback="' + esc(p.id) + ':' + i + '"' + probeAttr(src) + '>';
  }

  /* ---------- enquadramento das fotos: recorte transparente × fundo embutido ----------
     Ao carregar, a foto é lida numa miniatura de 24 × 24 e marcada em data-fit:
       cutout → a borda tem transparência (PNG/WebP recortado): produto flutua sobre o palco grafite, com sombra;
       flat   → borda de uma cor só (fundo bege, branco…): o palco assume essa cor, a foto inteira aparece sem corte;
       photo  → foto comum: preenche o espaço, como antes.
     Só lê imagens da própria loja (/api/media); de outro domínio o canvas ficaria bloqueado, então vira "photo".
     Até classificar, a foto fica invisível (no máximo ~1,5 s; ver .img[data-probe] no CSS), para não piscar. */
  var fitCache = {};
  function probeAttr(src) { return /^\/api\/media\//.test(src || '') || (src || '').indexOf(location.origin + '/api/media/') === 0 ? ' data-probe=""' : ''; }
  function classify(img) {
    var src = img.currentSrc || img.src, r = fitCache[src];
    if (!r) {
      r = { fit: 'photo' };
      try {
        var n = 24, c = document.createElement('canvas'); c.width = c.height = n;
        var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
        var d = x.getImageData(0, 0, n, n).data, edge = [], see = 0;
        for (var k = 0; k < n * n; k++) {
          var px = k % n, py = (k / n) | 0;
          if (px && py && px < n - 1 && py < n - 1) continue;
          var o = k * 4; if (d[o + 3] < 235) see++; edge.push([d[o], d[o + 1], d[o + 2]]);
        }
        if (see >= 3) r = { fit: 'cutout' };
        else {
          var med = [0, 1, 2].map(function (ch) { var v = edge.map(function (e) { return e[ch]; }).sort(function (a, b) { return a - b; }); return v[v.length >> 1]; });
          var near = edge.filter(function (e) { return Math.abs(e[0] - med[0]) + Math.abs(e[1] - med[1]) + Math.abs(e[2] - med[2]) < 30; }).length;
          if (near >= edge.length * 0.8) r = { fit: 'flat', edge: 'rgb(' + med.join(',') + ')' };
        }
      } catch (e) { /* canvas indisponível ou imagem de outra origem: segue como foto comum */ }
      fitCache[src] = r;
    }
    if (r.edge && img.parentElement) img.parentElement.style.setProperty('--edge', r.edge);
    img.setAttribute('data-fit', r.fit);
  }
  document.addEventListener('load', function (e) { var img = e.target; if (img instanceof HTMLImageElement && img.hasAttribute('data-probe')) classify(img); }, true);
  // Se a foto falhar, a ilustração substitui; se só a leitura falhar, a foto aparece como "photo".
  document.addEventListener('error', function (e) { var img = e.target; if (img instanceof HTMLImageElement && img.hasAttribute('data-probe') && !img.dataset.fallback) img.setAttribute('data-fit', 'photo'); }, true);
  // Imagem indisponível: troca pela ilustração original do produto, sem quebrar o layout.
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
    var parts = img.dataset.fallback.split(':'), p = byId(parts[0]);
    if (!p) { img.remove(); return; }
    var span = document.createElement('span'); span.className = 'art-fallback';
    span.innerHTML = art(p, +parts[1] || 0, false, true);
    var box = img.parentElement;
    img.replaceWith(span);
    // No palco do produto, a troca é avisada: a foto existe no cadastro, mas o arquivo não carregou.
    if (box && box.classList.contains('stage') && !box.querySelector('.ph-note')) box.insertAdjacentHTML('beforeend', noteTag('Foto indisponível no momento. Mostramos uma ilustração.'));
  }, true);

  /* ---------- ilustrações (usadas quando o produto não tem foto) ---------- */
  var uid = 0;
  function art(p, colorIdx, eager, noPhoto, src) {
    var col = p.colors[colorIdx || 0] || p.colors[0];
    var photo = noPhoto ? '' : (src || photoFor(p, colorIdx || 0));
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
    } else if (t === 'monitor' || t === 'computer' || t === 'tv') {
      var wide = t === 'tv';
      body = '<rect x="' + (wide ? 22 : 30) + '" y="' + (wide ? 44 : 36) + '" width="' + (wide ? 156 : 140) + '" height="' + (wide ? 92 : 96) + '" rx="8" fill="#15151a" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<rect x="' + (wide ? 27 : 35) + '" y="' + (wide ? 49 : 41) + '" width="' + (wide ? 146 : 130) + '" height="' + (wide ? 82 : 86) + '" rx="4" fill="url(#' + id + ')"/>' +
        '<path d="M' + (wide ? 27 : 35) + ' 110 Q90 70 ' + (wide ? 173 : 165) + ' 96 L' + (wide ? 173 : 165) + ' ' + (wide ? 131 : 127) + ' L' + (wide ? 27 : 35) + ' ' + (wide ? 131 : 127) + 'Z" fill="#fff" opacity=".16"/>' +
        (wide ? '<path d="M70 136 L62 156 M130 136 L138 156" stroke="' + edge + '" stroke-width="5" stroke-linecap="round"/><rect x="52" y="154" width="96" height="6" rx="3" fill="' + dark(c, .3) + '"/>'
          : '<path d="M92 132 L88 158 H112 L108 132Z" fill="' + c + '" stroke="' + edge + '" stroke-width="1.500"/><rect x="70" y="156" width="60" height="8" rx="4" fill="' + c + '" stroke="' + edge + '" stroke-width="1.500"/>') +
        (t === 'computer' ? '<rect x="150" y="120" width="30" height="48" rx="5" fill="' + dark(c, .15) + '" stroke="' + edge + '" stroke-width="1.500"/><circle cx="165" cy="132" r="3" fill="#7bd46b"/>' : '');
    } else if (t === 'console') {
      body = '<path d="M58 70 H142 Q176 70 182 112 L186 140 Q188 160 170 160 Q158 160 150 146 L140 130 H60 L50 146 Q42 160 30 160 Q12 160 14 140 L18 112 Q24 70 58 70Z" fill="url(#' + id + ')" stroke="' + edge + '" stroke-width="1.500" stroke-linejoin="round"/>' +
        '<path d="M52 96 V120 M40 108 H64" stroke="' + dark(c, .55) + '" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="142" cy="98" r="6" fill="' + dark(c, .5) + '"/><circle cx="156" cy="110" r="6" fill="' + dark(c, .5) + '"/><circle cx="128" cy="110" r="6" fill="' + dark(c, .5) + '"/><circle cx="142" cy="122" r="6" fill="' + dark(c, .5) + '"/>' +
        '<circle cx="82" cy="128" r="10" fill="' + dark(c, .35) + '"/><circle cx="118" cy="128" r="10" fill="' + dark(c, .35) + '"/><rect x="88" y="84" width="24" height="6" rx="3" fill="#fff" opacity=".35"/>';
    } else if (t === 'audio') {
      body = '<rect x="58" y="28" width="84" height="146" rx="22" fill="url(#' + id + ')" stroke="' + edge + '" stroke-width="1.500"/>' +
        '<circle cx="100" cy="120" r="30" fill="' + dark(c, .45) + '"/><circle cx="100" cy="120" r="18" fill="' + dark(c, .65) + '"/><circle cx="100" cy="120" r="6" fill="' + dark(c, .3) + '"/>' +
        '<circle cx="100" cy="60" r="12" fill="' + dark(c, .45) + '"/><circle cx="100" cy="60" r="5" fill="' + dark(c, .3) + '"/>';
    } else if (t === 'accessory' || t === 'other') {
      body = t === 'accessory'
        ? '<rect x="62" y="40" width="76" height="84" rx="16" fill="url(#' + id + ')" stroke="' + edge + '" stroke-width="1.500"/><rect x="88" y="22" width="8" height="20" rx="2" fill="#cfcfd4"/><rect x="104" y="22" width="8" height="20" rx="2" fill="#cfcfd4"/>' +
          '<path d="M100 124 V140 Q100 168 70 168 H40" fill="none" stroke="' + dark(c, .2) + '" stroke-width="8" stroke-linecap="round"/><rect x="24" y="160" width="22" height="16" rx="4" fill="' + dark(c, .35) + '"/>'
        : '<rect x="40" y="50" width="120" height="100" rx="20" fill="url(#' + id + ')" stroke="' + edge + '" stroke-width="1.500"/><rect x="58" y="68" width="84" height="44" rx="8" fill="' + dark(c, .45) + '"/><circle cx="100" cy="130" r="7" fill="' + dark(c, .4) + '"/>';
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
  // OFFERS = desconto do produto + desconto de prateleira + promoções, já resolvidos pelo servidor; nunca se somam.
  var PROMOS = [], SECTIONS = [], OFFERS = [], SERVER_OFFERS = [], SET = {}, SERVER_OFFSET = 0;
  // Identidade tipográfica global (fontes, tamanho base, pesos): public/js/look.js.
  function applyIdentity() { if (window.AcantoLook) window.AcantoLook.identity(SET.identity || null); }
  function payments() { return (SET.payments || []); }
  function payLabel(id) { var p = payments().filter(function (x) { return x.id === id; })[0]; return p ? p.label : ''; }
  function centsOf(p) {
    return { id: p.id, priceCents: Math.round((p.basePrice || p.price || 0) * 100), options: p.options.map(function (o) { return { values: o.values.map(function (v) { return [v[0], Math.round((v[1] || 0) * 100)]; }) }; }) };
  }
  function offerById(id) { return OFFERS.filter(function (o) { return o.id === id; })[0] || null; }
  function offersFor(p) { return OFFERS.filter(function (x) { return x.items.some(function (i) { return i.productId === p.id; }); }); }
  function pct(regular, total) { return regular > 0 && total < regular ? Math.round((1 - total / regular) * 100) : 0; }
  function badgeOf(o, percent) { return !o ? '' : o.badge || (o.show && o.show.badge === false ? '' : percent ? percent + '% OFF' + (o.conditionLabel ? ' ' + o.conditionLabel : '') : o.name); }
  function priced(p) { return SHOW && !p.priceHidden && (p.basePrice || p.price) > 0; }
  /** Preço exibido. Sem forma de pagamento escolhida, o preço principal só considera ofertas sem condição; as condicionais vêm em "conditional". */
  function priceInfo(p, opts, payment) {
    opts = opts || p.options.map(function () { return 0; });
    var list = offersFor(p);
    if (!priced(p)) {
      // Sem valores: no máximo o selo (percentual não revela preço).
      var o = list.filter(function (x) { return !x.condition; })[0] || list[0] || null, it = o && o.items.filter(function (i) { return i.productId === p.id; })[0];
      var b = o ? (o.badge || (it && it.mode === 'percent' && it.value && (!o.show || o.show.badge !== false) ? it.value + '% OFF' + (o.conditionLabel ? ' ' + o.conditionLabel : '') : o.kind === 'promo' ? o.name : '')) : '';
      return { hidden: true, total: 0, regular: 0, offer: o, promo: o ? { id: o.id, name: o.name, badge: o.badge } : null, badge: b, accent: o && /^#[0-9a-f]{6}$/i.test(o.accent || '') ? o.accent : '', conditional: [], label: 'Consultar preço' };
    }
    var legacy = p.basePrice && p.price < p.basePrice ? Math.round(p.price * 100) : undefined, c = centsOf(p);
    var r = payment ? window.AcantoPricing.finalPrice(c, opts, OFFERS, legacy, payment) : window.AcantoPricing.priceOptions(c, opts, OFFERS, legacy);
    var total = r.total / 100, regular = r.regular / 100, offer = r.promo ? offerById(r.promo.id) : null, off = pct(regular, total);
    var conditional = (r.conditional || []).map(function (x) { var o = offerById(x.promo.id); return { total: x.total / 100, condition: x.condition, label: (o && o.conditionLabel) || ('no ' + payLabel(x.condition)), offer: o, pct: pct(regular, x.total / 100) }; });
    var shown = offer || (conditional[0] && conditional[0].offer) || null, shownPct = offer ? off : conditional[0] ? conditional[0].pct : off;
    return { hidden: false, total: total, regular: regular, offer: offer, promo: r.promo, conditional: conditional, off: off ? '−' + off + '%' : '', pct: off,
      badge: shown ? badgeOf(shown, shownPct) : off ? off + '% OFF' : '', accent: shown && /^#[0-9a-f]{6}$/i.test(shown.accent || '') && shown.kind === 'promo' ? shown.accent : '', label: brl(total) };
  }
  function parcelaTxt(total) {
    var inst = SET.installments || { count: 0 };
    return inst.count > 1 ? 'ou ' + inst.count + 'x de ' + brl(total * (inst.factor || 1) / inst.count) + ' no cartão' : '';
  }
  function minTotal(p) { return p.options.reduce(function (sum, o) { return sum + Math.min.apply(null, o.values.map(function (v) { return v[1] || 0; })); }, p.price); }
  function promoBadge(info) {
    return info.badge ? '<span class="badge promo-badge"' + (info.accent ? ' style="background:' + info.accent + ';color:#111"' : '') + '>' + esc(info.badge) + '</span>' : '';
  }
  /** Linha de preço dos cartões. mode = forma de exibição escolhida na prateleira (auto, current, from, consult, hide). */
  function priceLine(p, info, mode) {
    mode = mode || 'auto';
    if (mode === 'hide') return '';
    if (info.hidden || mode === 'consult') return '<p class="price ask">Consultar preço</p>';
    if (mode === 'from') return '<p class="price"><small class="from">A partir de</small> ' + brl(Math.min(minTotal(p), info.total)) + '</p>';
    var o = info.offer, strike = mode !== 'current' && info.total < info.regular && (!o || !o.show || o.show.strike !== false);
    var cond = info.conditional[0], baseLabel = cond ? 'nas demais formas' : (SET.priceLabel || '');
    var html = '';
    if (cond && mode !== 'current') {
      var co = cond.offer, cstrike = !co || !co.show || co.show.strike !== false;
      html = '<p class="price">' + (cstrike ? '<s>' + brl0(info.regular) + '</s> ' : '') + brl(cond.total) + ' <small>' + esc(cond.label) + '</small></p>' +
        '<p class="muted small">' + brl(info.total) + ' ' + esc(baseLabel) + '</p>';
    } else {
      html = '<p class="price">' + (strike ? '<s>' + brl0(info.regular) + '</s> ' : '') + brl(info.total) + (baseLabel ? ' <small>' + esc(baseLabel) + '</small>' : '') + '</p>';
      var inst = parcelaTxt(info.total); if (inst) html += '<p class="muted small">' + inst + '</p>';
    }
    if (o && o.show && o.show.saved && info.total < info.regular) html += '<p class="saved small">Economize ' + brl(info.regular - info.total) + '</p>';
    return html;
  }
  function offerUntil(o) {
    if (!o || !o.endsAt) return '';
    var d = new Date(o.endsAt); return 'até ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- favoritos e vistos recentemente (só ids públicos, no próprio navegador) ---------- */
  var FAV_KEY = 'acanto:favoritos', RECENT_KEY = 'acanto:vistos', LOGGED = false;
  function readIds(k) { try { var v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && /^[a-z0-9-]{1,80}$/.test(x); }) : []; } catch (e) { return []; } }
  function writeIds(k, ids) { try { localStorage.setItem(k, JSON.stringify(ids)); } catch (e) { /* sem armazenamento: vale só nesta visita */ } }
  var FAVS = readIds(FAV_KEY);
  function isFav(id) { return FAVS.indexOf(id) > -1; }
  function syncFav(body) { if (LOGGED) window.AcantoAuth.api('/api/favorites', body).then(function (d) { if (d && Array.isArray(d.ids)) { FAVS = d.ids; writeIds(FAV_KEY, FAVS); paintFavs(); } }).catch(function () {}); }
  function toggleFav(id) {
    var on = !isFav(id);
    FAVS = on ? [id].concat(FAVS.filter(function (x) { return x !== id; })).slice(0, 200) : FAVS.filter(function (x) { return x !== id; });
    writeIds(FAV_KEY, FAVS); paintFavs(); syncFav(on ? { add: [id] } : { remove: [id] });
    toast(on ? 'Salvo nos favoritos.' : 'Removido dos favoritos.');
    if (location.hash === '#favoritos') route();
  }
  function paintFavs() {
    var n = FAVS.filter(byId).length, b = $('#fav-link');
    if (b) { b.querySelector('.count').textContent = n ? String(n) : ''; b.setAttribute('aria-label', n ? 'Favoritos, ' + plural(n, 'produto', 'produtos') : 'Favoritos'); }
    $$('.fav[data-fav]').forEach(function (x) { var on = isFav(x.dataset.fav); x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  }
  function favBtn(p, cls) { var on = isFav(p.id); return '<button type="button" class="fav ' + (cls || '') + (on ? ' on' : '') + '" data-fav="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="Salvar ' + esc(p.name) + ' nos favoritos">' + navIcon('heart') + '</button>'; }
  document.addEventListener('click', function (e) { var b = e.target.closest('.fav[data-fav]'); if (!b) return; e.preventDefault(); e.stopPropagation(); toggleFav(b.dataset.fav); });
  function remember(id) { var r = [id].concat(readIds(RECENT_KEY).filter(function (x) { return x !== id; })).slice(0, 12); writeIds(RECENT_KEY, r); }
  function recentIds() { return readIds(RECENT_KEY).filter(function (id) { return !!byId(id); }); }

  /* ---------- cabeçalho, menu e busca ---------- */
  var header;
  /* Logo oficial no topo: leva ao início da loja ("/"). Arquivo leve para telas comuns e o original para telas
     de alta densidade; o texto alternativo dá o nome do link para leitores de tela. Mesmo HTML de index.html. */
  var LOGO_LINK = '<a class="logo logo-mark" href="/" title="' + esc(S.name) + ' · página inicial">' +
    '<img src="/img/acanto-logo-sm.png" srcset="/img/acanto-logo-sm.png 1x, /img/acanto-logo.png 2x" width="34" height="36" alt="' + esc(S.name) + '" decoding="async"></a>';
  function renderHeader() {
    header = $('#header');
    header.innerHTML =
      '<div class="nav wrap">' +
        LOGO_LINK +
        '<nav class="links" id="links" aria-label="Categorias"></nav>' +
        '<div class="tools">' +
          '<div class="search" id="search" role="search">' + SEARCH_ICON +
            '<input id="q" type="search" placeholder="Buscar produtos, marcas…" autocomplete="off" aria-label="Buscar produtos" aria-controls="results" aria-expanded="false">' +
            '<div id="results" class="results" hidden></div></div>' +
          '<button type="button" class="icon-btn search-toggle" id="search-toggle" aria-label="Buscar produtos" aria-expanded="false" aria-controls="search">' + SEARCH_ICON + '</button>' +
          '<a class="icon-btn fav-link" id="fav-link" href="#favoritos" aria-label="Favoritos">' + navIcon('heart') + '<span class="count" aria-hidden="true"></span></a>' +
          '<button type="button" class="account-link" id="account-link">Minha conta</button>' +
          '<button type="button" class="icon-btn burger" id="burger" aria-label="Abrir menu" aria-expanded="false" aria-controls="links"><span></span><span></span></button>' +
        '</div>' +
      '</div>' +
      '<div class="mega" id="mega" hidden></div>';

    var mega = $('#mega'), burger = $('#burger'), q = $('#q'), results = $('#results');
    function openMega(catId) {
      var c = CATS.filter(function (x) { return x.id === catId; })[0];
      if (!c || window.innerWidth < 900 || !inCat(c.id).length) return closeMega();
      mega.innerHTML = '<div class="wrap mega-in"><div><p class="mega-h">' + esc(c.name) + '</p>' +
        inCat(c.id).map(function (p) {
          return '<a class="mega-item" href="' + esc(productHref(p.id)) + '">' + esc(p.name) + (priced(p) ? ' <small>' + brl0(priceInfo(p).total) + '</small>' : '') + '</a>';
        }).join('') + '</div><div class="mega-more"><p class="mega-h">Mais</p>' +
        '<a href="#explorar?cat=' + esc(c.id) + '">Ver todos</a><a href="#s-catalogo">Todas as categorias</a>' +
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
    // Logo: volta ao estado inicial da loja sem recarregar (sem repetir a abertura): fecha menu, busca e
    // resultados, limpa a busca e os filtros de condição das prateleiras, sai de produto/explorar/favoritos e
    // sobe ao topo. Ctrl/Cmd/Shift/clique do meio seguem o link normal ("/", abre em outra aba).
    header.querySelector('.logo-mark').addEventListener('click', function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); goHome();
    });
    function goHome() {
      closeMega(); closeMenu(); closeSearch(); hideResults(); q.value = '';
      $$('#home .chips').forEach(function (g) { var all = g.querySelector('.chip[data-f=""]'); if (all && !all.classList.contains('on')) all.click(); });
      var onPage = !$('#product').hidden;
      if (PREVIEW) { if (location.hash && location.hash !== '#inicio') { location.hash = '#inicio'; return; } }
      else if (location.pathname !== '/' || location.hash) { history.pushState(null, '', '/'); route(); if (onPage) return; }
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }

    function hideResults() { results.hidden = true; q.setAttribute('aria-expanded', 'false'); }
    attachSearch(q, results, function () { closeSearch(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.search') && !e.target.closest('#search-toggle')) hideResults(); });
    renderLinks();
  }
  /* ---------- busca: acentos, marcas, categorias, condição, capacidades e "até 3000" (este último só com preços públicos) ---------- */
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  var SYN = { celular: 'phone', celulares: 'phone', smartphone: 'phone', smartphones: 'phone', iphone: 'phone', notebook: 'laptop', notebooks: 'laptop', note: 'laptop', laptop: 'laptop', macbook: 'laptop',
    tablet: 'tablet', tablets: 'tablet', ipad: 'tablet', console: 'console', consoles: 'console', videogame: 'console', videogames: 'console', game: 'console', relogio: 'watch', smartwatch: 'watch', watch: 'watch',
    fone: 'buds|audio', fones: 'buds|audio', headphone: 'buds|audio', airpods: 'buds', caixa: 'audio', som: 'audio', monitor: 'monitor', monitores: 'monitor', tv: 'tv', televisao: 'tv', televisor: 'tv',
    acessorio: 'accessory', acessorios: 'accessory', capa: 'accessory', carregador: 'accessory', cabo: 'accessory', pc: 'computer', computador: 'computer', desktop: 'computer', moto: 'moto', motos: 'moto', scooter: 'moto' };
  var STOP = { de: 1, do: 1, da: 1, com: 1, para: 1, e: 1, o: 1, a: 1, um: 1, uma: 1, em: 1, os: 1, as: 1 };
  function parseQuery(raw) {
    var t = norm(raw).replace(/r\$\s*/g, '').replace(/(\d)\.(\d{3})/g, '$1$2').replace(/(\d)\s+(gb|tb|hz|mah|pol|polegadas|w)\b/g, '$1$2');
    var max = 0, m = t.match(/\b(?:ate|abaixo de|menos de|max(?:imo)?)\s*(\d{2,7})\b/);
    if (m) { max = +m[1]; t = t.replace(m[0], ' '); }
    return { max: max, words: t.split(/[^a-z0-9]+/).filter(function (w) { return w && !STOP[w]; }) };
  }
  function haystack(p) {
    var c = catOf(p);
    return norm([p.name, p.brand, p.model, c.name, c.short, p.cond, p.available === false ? '' : 'disponivel pronta entrega'].concat(p.colors.map(function (x) { return x[0]; }))
      .concat(p.options.reduce(function (a, o) { return a.concat([o.label]).concat(o.values.map(function (v) { return v[0]; })); }, []))
      .concat(p.specs.reduce(function (a, s) { return a.concat(s); }, [])).join(' ')).replace(/(\d)\s+(gb|tb|hz|mah|w)\b/g, '$1$2');
  }
  function searchProducts(raw) {
    var q = parseQuery(raw); if (!q.words.length && !q.max) return [];
    return PRODUCTS.map(function (p) {
      var hay = haystack(p), type = catOf(p).type, score = 0;
      for (var i = 0; i < q.words.length; i++) {
        var w = q.words[i], syn = SYN[w], hit = hay.indexOf(w) > -1 || (w.length > 3 && hay.indexOf(w.replace(/s$/, '')) > -1) || (syn && syn.split('|').indexOf(type) > -1);
        if (!hit) return null;
        score += norm(p.name).indexOf(w) > -1 ? 3 : norm(p.brand) === w ? 3 : 1;
      }
      if (q.max) { if (!priced(p)) return null; if (priceInfo(p).total > q.max) return null; }
      return { p: p, score: score + (p.available === false ? -5 : 0) };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).map(function (x) { return x.p; });
  }
  function attachSearch(q, results, onGo) {
    function hide() { results.hidden = true; q.setAttribute('aria-expanded', 'false'); }
    function go(hash) { location.hash = hash; q.value = ''; hide(); if (onGo) onGo(); q.blur(); }
    q.addEventListener('input', function () {
      var raw = q.value.trim();
      if (!raw) return hide();
      var ask = '<a class="r-ask" target="_blank" rel="noopener" href="' + wa('Olá! Procuro por: ' + raw) + '">Perguntar no WhatsApp</a>';
      if (STATE === 'loading') results.innerHTML = '<p>Carregando o catálogo…</p>';
      else if (!PRODUCTS.length) results.innerHTML = '<p>Catálogo em atualização. ' + ask + '</p>';
      else {
        var found = searchProducts(raw), max = parseQuery(raw).max;
        results.innerHTML = (found.length ? found.slice(0, 6).map(function (p) {
          var info = priceInfo(p);
          return '<a href="' + esc(productHref(p.id)) + '"><span class="r-img">' + art(p, 0) + '</span><span>' + esc(p.name) +
            '<small>' + [p.brand, p.cond].filter(Boolean).map(esc).join(' · ') + (p.brand || p.cond ? ' · ' : '') + (info.hidden ? 'consultar preço' : brl0(info.total)) + (p.available === false ? ' · indisponível' : '') + '</small></span></a>';
        }).join('') + '<a class="r-all" href="#explorar?q=' + encodeURIComponent(raw) + '">Ver ' + (found.length > 1 ? 'os ' + found.length + ' resultados' : 'resultado') + '</a>'
          : '<p>Nada encontrado para “' + esc(raw) + '”. ' + ask + '</p>') + (max && !SHOW ? '<p class="small muted">Os preços são informados no atendimento; a busca por valor não está disponível.</p>' : '');
      }
      results.hidden = false; q.setAttribute('aria-expanded', 'true');
    });
    q.addEventListener('keydown', function (e) {
      var items = $$('a', results);
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); items[0].focus(); }
      if (e.key === 'Enter' && q.value.trim()) { e.preventDefault(); go('#explorar?q=' + encodeURIComponent(q.value.trim())); }
      if (e.key === 'Escape') hide();
    });
    results.addEventListener('keydown', function (e) {
      var items = $$('a', results), i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) q.focus(); else items[i - 1].focus(); }
    });
    results.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) { q.value = ''; hide(); if (onGo) onGo(); } });
    document.addEventListener('click', function (e) { if (!results.contains(e.target) && e.target !== q) hide(); });
  }

  function renderLinks() {
    $('#links').innerHTML = liveCats().map(function (c) {
      return '<a href="#c-' + esc(c.id) + '" data-cat="' + esc(c.id) + '">' + esc(c.short || c.name) + '</a>';
    }).join('') + (STATE === 'ok' && !PRODUCTS.length ? '<a href="#s-catalogo">Catálogo</a>' : '') + '<a href="#s-sobre">Sobre</a><a href="#s-duvidas">Dúvidas</a>';
  }

  /* ---------- cartão de produto ---------- */
  function card(p, mode, photo) {
    var first = p.options[0] ? p.options[0].values[0][0].split(' · ')[0] : '';
    var named = p.colors.filter(function (c) { return c[0]; }).length, out = p.available === false, info = priceInfo(p);
    var meta = [p.brand, first, named > 1 ? plural(named, 'cor', 'cores') : ''].filter(Boolean).join(' · ');
    return '<article class="card' + (out ? ' is-out' : '') + '" data-cond="' + esc(p.cond) + '" data-id="' + esc(p.id) + '">' +
      '<div class="card-img">' + art(p, 0, false, false, photo && typeof photo === 'object' && !Array.isArray(photo) ? shelfPhoto(p, photo) : '') + (out ? '<span class="out-label">Indisponível</span>' : '') + '</div>' + favBtn(p) +
      '<div class="card-body">' +
        '<p class="tags">' + (p.cond ? '<span class="cond">' + esc(p.cond) + '</span>' : '') +
          promoBadge(info) + (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') + '</p>' +
        '<h4><a class="card-a" href="' + esc(productHref(p.id)) + '">' + esc(p.name) + '</a></h4>' +
        (meta ? '<p class="muted small">' + esc(meta) + '</p>' : '') +
        priceLine(p, info, mode) +
        (named > 1 ? '<div class="dots" aria-hidden="true">' + p.colors.map(function (c) { return '<i style="background:' + hex(c[1]) + '"></i>'; }).join('') + '</div>' : '') +
      '</div></article>';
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
    // O topo já vem no HTML (primeira pintura rápida, sem salto de layout); aqui só sincroniza com as configurações da loja.
    renderHero();
    var catalog = '<section class="wrap catalog" id="catalogo"><h2 class="title"><b>Todos os produtos.</b> Escolha o seu.</h2>' +
      '<div id="catalog-rows" aria-busy="true"><div class="row skeleton" aria-hidden="true"><div class="track">' + '<i class="card ghost"></i>'.repeat(4) + '</div></div></div></section>';
    // "Como comprar" e "Sobre a loja": elementos fixos (âncoras #como-comprar e #sobre); o conteúdo vem do editor.
    var how = '<section class="wrap steps" id="como-comprar"></section>';
    var trust = '<section class="wrap trust" id="sobre"></section>';
    var faq = '<section class="wrap faq" id="duvidas"><h2 class="title"><b>Dúvidas.</b> As mais comuns.</h2><div id="faq-list"></div>' +
      '<p class="cta center"><a class="btn wa" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de tirar uma dúvida.') + '">' + WA_ICON + 'Falar com a loja</a></p></section>';
    // Espaços do "Meu site" entram só nestes encaixes; a estrutura fixa fica protegida.
    // A animação 3D que ficava entre o topo e o catálogo virou a abertura curta (js/intro.js) e não controla mais a rolagem.
    // A lista de links que o servidor entrega (para quem não roda JavaScript e para os buscadores) dá lugar à vitrine,
    // com os mesmos produtos e os mesmos links. Sai antes de a vitrine entrar, para nada visível ser empurrado.
    var ssr = $('#ssr-catalogo'); if (ssr) ssr.remove();
    $('#inicio').insertAdjacentHTML('afterend', '<div id="custom-content"></div><div class="slot" id="slot-topo"></div><div class="slot" id="slot-meio"></div>' + catalog +
      '<div class="slot" id="slot-catalogo"></div>' + how + trust + '<div class="slot" id="slot-final"></div>' + faq);
    renderInstitutional();
  }
  function renderHero() {
    // Antes das configurações chegarem, o topo fica como veio no HTML (o servidor já manda o título e a descrição
    // atuais). Trocar pelo texto reserva e depois voltar empurrava a página para cima e para baixo.
    if (!Object.keys(SET).length) return;
    var title = SET.headline || S.headline || '';
    $('#hero-title').innerHTML = '<b>' + esc(S.name) + '.</b> ' + esc(title);
    var sub = $('#hero-sub'); if (sub) { sub.textContent = SET.description || ''; sub.hidden = !SET.description; }
  }
  /** Componente institucional publicado (ou do rascunho, na prévia); null = padrão. */
  function instCfg(type) {
    for (var i = 0; i < SECTIONS.length; i++) { var c = (SECTIONS[i].components || []).filter(function (x) { return x.type === type; })[0]; if (c) return c; }
    return null;
  }
  function instTitle(c) {
    return '<h2 class="title"><b>' + esc(c.title) + '</b>' + (c.subtitle ? ' ' + esc(c.subtitle) : '') + '</h2>' + (c.description ? '<p class="inst-desc">' + esc(c.description) + '</p>' : '');
  }
  function instButton(el, b) {
    if (!b || !window.AcantoSections) return;
    var a = window.AcantoSections.button(b, { wa: wa, waIcon: WA_ICON, linkHref: exploreHref });
    if (a) { var p = document.createElement('p'); p.className = 'cta inst-cta'; p.append(a); el.append(p); }
  }
  function instCols(c, n) { return c.columns === 'auto' ? Math.max(1, Math.min(n, 4)) : +c.columns; }
  function renderInstitutional() {
    var I = window.AcantoInstitutional;
    var hc = instCfg('howto') || I.howDefault(), ac = instCfg('about') || I.aboutDefault(SET.terms);
    var how = $('#como-comprar');
    if (how) {
      how.className = 'wrap steps' + (hc.align === 'center' ? ' align-center' : '');
      how.innerHTML = instTitle(hc) + '<ol class="cols-' + instCols(hc, hc.steps.length) + ' mk-' + hc.marker + '">' + hc.steps.map(function (st, i) {
        var mark = hc.marker === 'number' ? '<b>' + (i + 1) + '</b>' : hc.marker === 'icon' ? '<span class="inst-ico">' + I.icon(st.icon) + '</span>' : '';
        return '<li>' + mark + '<h3>' + esc(st.title) + '</h3>' + (st.text ? '<p>' + esc(st.text) + '</p>' : '') + '</li>';
      }).join('') + '</ol>';
      instButton(how, hc.button);
    }
    var about = $('#sobre');
    if (about) {
      about.className = 'wrap trust' + (ac.align === 'center' ? ' align-center' : '') + (ac.image ? ' has-image' : '');
      var media = ac.image ? '<figure class="about-media"><img src="' + esc(ac.image) + '" alt="' + esc(ac.imageAlt || '') + '" loading="lazy" decoding="async"></figure>' : '';
      var where = ac.showContact ? [S.address, S.hours].filter(Boolean).join(' · ') : '';
      about.innerHTML = instTitle(ac) + media + (ac.items.length ? '<div class="grid4 cols-' + instCols(ac, ac.items.length) + '" id="trust-grid">' + ac.items.map(function (t) {
        return '<div class="tile">' + (ac.marker === 'icon' ? '<span class="check">' + I.icon(t.icon) + '</span>' : '') + '<h3>' + esc(t.title) + '</h3>' + (t.text ? '<p>' + esc(t.text) + '</p>' : '') + '</div>';
      }).join('') + '</div>' : '') + (where ? '<p class="muted small where" id="where">' + esc(where) + '</p>' : '');
      instButton(about, ac.button);
    }
    // "Por que o preço não aparece" só faz sentido quando os preços estão fechados.
    $('#faq-list').innerHTML = S.faq.filter(function (f) { return !(SHOW && /pre[cç]o n[aã]o aparece/i.test(f[0])); })
      .map(function (f) { return '<details><summary>' + esc(f[0]) + '</summary><p>' + esc(f[1]) + '</p></details>'; }).join('');
  }

  /* ---------- navegação rápida (barra horizontal sob o título) ---------- */
  function exploreHref(l) {
    var q = [];
    if (l.q) q.push('q=' + encodeURIComponent(l.q)); if (l.cat) q.push('cat=' + encodeURIComponent(l.cat)); if (l.brand) q.push('marca=' + encodeURIComponent(l.brand));
    if (l.cond) q.push('cond=' + encodeURIComponent(l.cond)); if (l.offers) q.push('oferta=1'); if (l.recent) q.push('novos=1'); if (l.max && SHOW) q.push('ate=' + l.max);
    return '#explorar' + (q.length ? '?' + q.join('&') : '');
  }
  function linkHref(l) {
    if (!l) return '#inicio';
    switch (l.kind) {
      case 'product': return productHref(l.id);
      case 'category': return categoryHref(l.id);
      case 'section': return '#s-sec-' + l.id;
      case 'promotion': return '#s-promo-' + l.id;
      case 'explore': return exploreHref(l);
      case 'page': return { catalogo: '#s-catalogo', sobre: '#s-sobre', comprar: '#s-como-comprar', duvidas: '#s-duvidas', privacidade: '/privacidade', trocas: '/trocas.html', favoritos: '#favoritos' }[l.page] || '#inicio';
      case 'whatsapp': return wa(l.text);
    }
    return '#inicio';
  }
  function autoNav() {
    var out = [{ label: 'Todos', icon: 'grid', link: { kind: 'explore' } }];
    liveCats().filter(function (c) { return !c.parentId; }).forEach(function (c) { out.push({ label: c.short || c.name, product: inCat(c.id)[0], link: { kind: 'category', id: c.id } }); });
    if (OFFERS.length) out.push({ label: 'Ofertas', icon: 'tag', link: { kind: 'explore', offers: true } });
    var conds = PRODUCTS.map(function (p) { return p.cond; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    if (conds.length > 1) conds.slice(0, 3).forEach(function (k) { out.push({ label: k, icon: /semi|usad|revis/i.test(k) ? 'refresh' : 'box', link: { kind: 'explore', cond: k } }); });
    return out;
  }
  function navHTML(items, style) {
    return items.map(function (it) {
      var href = linkHref(it.link), ext = it.link && it.link.kind === 'whatsapp';
      var pic = it.image ? '<img src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async">' : it.product ? art(it.product, 0) : navIcon(it.icon || 'grid');
      return '<a href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + ' class="qn-item' + (it.image || it.product ? ' has-pic' : '') + '"><span class="qn-pic">' + pic + '</span><span class="qn-label">' + esc(it.label) + '</span></a>';
    }).join('');
  }
  function renderCats() {
    var box = $('#cats'), qn = SET.quickNav || { enabled: true, items: [] };
    if (qn.enabled === false || (STATE === 'ok' && !PRODUCTS.length && !(qn.items || []).length)) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    var now = Date.now() + SERVER_OFFSET, items = (qn.items || []).filter(function (i) { return (!i.startsAt || Date.parse(i.startsAt) <= now) && (!i.endsAt || Date.parse(i.endsAt) > now); });
    box.innerHTML = '<div class="track-wrap qn-wrap"><div class="track qn-track" role="list">' + navHTML(items.length ? items : autoNav()) + '</div>' +
      '<button type="button" class="track-btn prev" aria-label="Anteriores" hidden>' + ICON.prev + '</button><button type="button" class="track-btn next" aria-label="Próximos" hidden>' + ICON.next + '</button></div>';
    $$('.qn-item', box).forEach(function (a) { a.setAttribute('role', 'listitem'); });
    initTracks(box);
  }

  /* ----- partes que dependem do catálogo ----- */
  var carouselCtl = null;
  /* Topo: slides configurados no "Meu site" (produto, prateleira, promoção, categoria, marca, foto, vídeo,
     composição livre) e, se o dono quiser, os produtos em destaque. Sem configuração = como sempre foi. */
  function heroCfg() { var h = SET.hero || {}; return { autoFill: h.autoFill !== false, slides: Array.isArray(h.slides) ? h.slides : [], autoplay: h.autoplay !== false, interval: Math.min(15, Math.max(4, +h.interval || 6)), height: h.height || 'normal', dots: h.dots !== false }; }
  function mediaOk(v) { return typeof v === 'string' && MEDIA_SRC.test(v) ? v : ''; }
  function brandName(ref) { var k = slugify(ref); return (PRODUCTS.filter(function (p) { return p.brand && slugify(p.brand) === k; })[0] || {}).brand || ''; }
  function inCat(id) { return PRODUCTS.filter(function (p) { return p.cat === id || (CATS.filter(function (c) { return c.id === p.cat; })[0] || {}).parentId === id; }); }
  /** Mesmas regras do servidor (lib/commerce.ts › liveHeroSlides): visível, no período e com o destino ainda público. */
  function liveHero(list) {
    var now = Date.now() + SERVER_OFFSET;
    return list.filter(function (x) {
      if (!x || x.hidden) return false;
      if (x.startsAt && Date.parse(x.startsAt) > now) return false; if (x.endsAt && Date.parse(x.endsAt) <= now) return false;
      switch (x.kind) {
        case 'product': return !!byId(x.ref);
        case 'shelf': return SECTIONS.some(function (s) { return s.id === x.ref && !s.__hidden; });
        case 'promotion': return PROMOS.some(function (p) { return p.id === x.ref; });
        case 'category': return inCat(x.ref).length > 0;
        case 'brand': return !!brandName(x.ref);
        case 'image': return !!mediaOk(x.image);
        case 'video': return !!x.video && (x.video.source === 'upload' ? !!mediaOk(x.video.src) : /^[A-Za-z0-9_-]{6,12}$/.test(x.video.videoId || ''));
        default: return !!(x.title || mediaOk(x.image));
      }
    });
  }
  function slideHead(i, n, cls, glow, x) {
    var L = slideLook(x);
    return '<article class="slide' + (cls ? ' ' + cls : '') + L.cls + (i ? '' : ' on') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' + n + '" style="--glow:' + hex(L.glow || glow) + ';' + L.style + '"' + (L.glow ? ' data-glow-fixed="1"' : '') + (i ? ' aria-hidden="true"' : '') + '>';
  }
  /* Composição do slide escolhida no editor (layout, tipografia, iluminação, fundo). Sem escolha = clássico. */
  function slideLook(x) {
    if (!x || !x.layout) return { cls: '', style: '', glow: '' };
    var bd = x.backdrop && x.backdrop !== 'default' ? x.backdrop : '';
    return { cls: ' lay-' + x.layout + ' ts-' + (x.typeStyle || 'solid') + ' tx-' + (x.textSize || 'lg') + (bd ? ' bd-' + bd : ''),
      style: '--glow-a:' + (Math.max(0, Math.min(100, x.glow == null ? 50 : +x.glow)) / 100).toFixed(2) + ';' + (bd === 'solid' || bd === 'gradient' ? '--bd1:' + hex(x.c1) + ';--bd2:' + hex(x.c2) + ';' : ''),
      glow: /^#[0-9a-f]{6}$/i.test(x.glowColor || '') ? x.glowColor : '' };
  }
  function bgText(x, fallback) {
    var t = x && x.layout && x.layout !== 'classic' ? (x.bgText || (x.layout === 'monument' ? fallback : '')) : '';
    return t ? '<p class="slide-bgtext" aria-hidden="true">' + esc(t) + '</p>' : '';
  }
  /* Seleção de cor no slide de produto: só cores cadastradas e disponíveis; a foto é a da própria cor
     (cadastro), e o botão leva a escolha para a página do produto. */
  function heroSwatches(p, x, i) {
    if (!x || !x.layout || x.layout === 'classic' || x.swatches === false || mediaOk(x.image)) return '';
    var free = p.colors.map(function (c, k) { return k; }).filter(function (k) { return (p.colorsOut || []).indexOf(k) < 0; });
    if (free.length < 2) return '';
    var c0 = p.colors[free[0]];
    return '<div class="hero-sw" role="group" aria-label="Cores de ' + esc(p.name) + '"><span class="hero-sw-name">' + esc(p.name) + (c0[0] ? ' · <b>' + esc(c0[0]) + '</b>' : '') + '</span>' +
      free.map(function (k, j) { var c = p.colors[k]; return '<button type="button" class="sw' + (j ? '' : ' on') + '" data-hero-color="' + k + '" style="--sw:' + hex(c[1]) + '" aria-label="' + esc(c[0] || 'Cor ' + (k + 1)) + '" aria-pressed="' + !j + '"' + tabi(i) + '></button>'; }).join('') + '</div>';
  }
  function tabi(i) { return i ? ' tabindex="-1"' : ''; }
  function btnHTML(b, i, fallback) {
    if (!b || !b.link) return fallback || '';
    var href = linkHref(b.link), ext = /^https?:/.test(href);
    return '<a class="btn' + (b.style === 'ghost' ? ' ghost' : b.style === 'whatsapp' ? ' wa' : '') + '" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + tabi(i) + '>' + esc(b.label) + '</a>';
  }
  function pictureHTML(x, i, alt) {
    var src = mediaOk(x.image), mob = mediaOk(x.imageMobile); if (!src && !mob) return '';
    return '<picture>' + (mob && src ? '<source media="(max-width: 700px)" srcset="' + esc(mob) + '">' : '') + '<img src="' + esc(src || mob) + '" alt="' + esc(alt) + '" decoding="async"' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + '></picture>';
  }
  function productSlide(p, i, n, x) {
    x = x || {};
    var opt = p.options[0] ? ' ' + esc(p.options[0].values[0][0].split(' · ')[0]) + '.' : '';
    var lead = x.text ? esc(x.text) : esc(joinOu(p.colors.map(function (c) { return c[0]; }).filter(Boolean))) + (p.colors.some(function (c) { return c[0]; }) ? '.' : '') + opt;
    var pic = pictureHTML(x, i, x.alt || p.name), lay = x.layout && x.layout !== 'classic';
    var first = lay ? p.colors.map(function (c, k) { return k; }).filter(function (k) { return (p.colorsOut || []).indexOf(k) < 0; })[0] || 0 : 0;
    var buy = '<a class="btn" href="' + esc(productHref(p.id)) + '" data-pick-color="' + esc(p.id) + ':' + first + '"' + tabi(i) + '>Comprar</a>';
    if (lay) return slideHead(i, n, 'custom-slide al-' + (x.align || 'start'), p.colors[first][1], x) + bgText(x, p.brand || S.name) +
      '<div class="slide-art' + (pic ? ' fit-' + (x.fit || 'contain') : '') + '" data-hero-art="' + esc(p.id) + '">' + (pic || art(p, first, i === 0)) + '</div>' + heroSwatches(p, x, i) +
      '<div class="slide-txt">' + (x.layout === 'minimal' ? '' : '<p class="eyebrow">' + esc([p.brand, catOf(p).name].filter(Boolean).join(' · ')) + (p.badge ? ' · <span class="hl">' + esc(p.badge) + '</span>' : '') + '</p>') +
      '<h2>' + esc(x.title || p.name) + '</h2>' + (x.layout === 'minimal' && !x.text ? '' : '<p class="lead">' + lead + '</p>') +
      (x.layout === 'minimal' ? '' : '<p class="small slide-price"><b>' + (priced(p) ? 'A partir de ' + brl0(Math.min(minTotal(p), priceInfo(p).total)) : p.available === false ? 'Indisponível no momento' : 'Pronta entrega · preço no WhatsApp') + '</b></p>') +
      '<p class="cta">' + btnHTML(x.button, i, buy) + (x.layout === 'minimal' ? '' : '<a class="btn ghost" href="' + esc(categoryHref(p.cat)) + '"' + tabi(i) + '>Ver modelos</a>') + '</p></div></article>';
    return slideHead(i, n, x.id ? 'custom-slide al-' + (x.align || 'start') : '', p.colors[0][1]) +
      '<div class="slide-txt"><p class="eyebrow">' + esc([p.brand, catOf(p).name].filter(Boolean).join(' · ')) + (p.badge ? ' · <span class="hl">' + esc(p.badge) + '</span>' : '') + '</p><h2>' + esc(x.title || p.name) + '</h2>' +
      '<p class="lead">' + lead + '</p>' +
      '<p class="small slide-price"><b>' + (priced(p) ? 'A partir de ' + brl0(Math.min(minTotal(p), priceInfo(p).total)) : p.available === false ? 'Indisponível no momento' : 'Pronta entrega · preço no WhatsApp') + '</b></p>' +
      '<p class="cta">' + btnHTML(x.button, i, '<a class="btn" href="' + esc(productHref(p.id)) + '"' + tabi(i) + '>Comprar</a>') + '<a class="btn ghost" href="' + esc(categoryHref(p.cat)) + '"' + tabi(i) + '>Ver modelos</a></p></div>' +
      '<div class="slide-art' + (pic ? ' fit-' + (x.fit || 'contain') : '') + '">' + (pic || art(p, 0, i === 0)) + '</div></article>';
  }
  /** Slides que não são de um produto só. O texto vem do que está cadastrado (nome da promoção, da categoria…), e o dono pode trocar. */
  function customSlide(x, i, n) {
    var title = x.title, lead = x.text, href = '', label = '', p0 = null, eyebrow = '', glow = '#f5c518', ref;
    switch (x.kind) {
      case 'shelf':
        ref = SECTIONS.filter(function (s) { return s.id === x.ref; })[0]; var comp = (ref.components || []).filter(function (c) { return c.type === 'products'; })[0] || {};
        var ids = comp.feed && window.AcantoPricing && window.AcantoPricing.resolveShelf ? window.AcantoPricing.resolveShelf(comp, PRODUCTS, CATS, Date.now() + SERVER_OFFSET) : comp.productIds || [];
        var list = ids.map(byId).filter(Boolean); p0 = list[0];
        title = title || comp.title || ref.name; lead = lead || comp.subtitle || (list.length ? list.length + (list.length === 1 ? ' produto selecionado.' : ' produtos selecionados.') : '');
        href = '#s-sec-' + ref.id; label = 'Ver seleção'; break;
      case 'promotion':
        ref = PROMOS.filter(function (pr) { return pr.id === x.ref; })[0]; p0 = byId(((ref.items || [])[0] || {}).productId);
        title = title || ref.name; lead = lead || ref.description; eyebrow = ref.badge || ''; href = '#s-promo-' + ref.id; label = 'Ver ofertas';
        if (!mediaOk(x.image) && mediaOk(ref.banner)) x = Object.assign({}, x, { image: ref.banner }); break;
      case 'category':
        ref = CATS.filter(function (c) { return c.id === x.ref; })[0] || { name: '' }; var inC = inCat(x.ref); p0 = inC[0];
        title = title || ref.name; lead = lead || joinOu(uniq(inC.map(function (p) { return p.brand; }).filter(Boolean)).slice(0, 4)); href = categoryHref(x.ref); label = 'Ver ' + (ref.name || 'categoria'); break;
      case 'brand':
        var b = brandName(x.ref), ofB = PRODUCTS.filter(function (p) { return p.brand === b; }); p0 = ofB[0];
        title = title || b; lead = lead || joinOu(uniq(ofB.map(function (p) { return catOf(p).name; }).filter(Boolean)).slice(0, 4)); href = brandHref(b); label = 'Ver produtos ' + b; break;
    }
    if (p0) glow = p0.colors[0][1];
    var pic = pictureHTML(x, i, x.alt || title || ''), full = (x.kind === 'image' || x.kind === 'custom') && pic;
    var cls = 'custom-slide k-' + x.kind + ' al-' + (x.align || 'start') + ' ov-' + (x.overlay || 'soft') + (full ? ' full fit-' + (x.fit || 'cover') : '') + (x.showText === false ? ' media-only' : '');
    var cta = btnHTML(x.button, i, href ? '<a class="btn" href="' + esc(href) + '"' + tabi(i) + '>' + esc(label) + '</a>' : '');
    var txt = x.showText === false || (!title && !lead && !cta) ? '' : '<div class="slide-txt">' + (eyebrow ? '<p class="eyebrow"><span class="hl">' + esc(eyebrow) + '</span></p>' : '') + (title ? '<h2>' + esc(title) + '</h2>' : '') + (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + (cta ? '<p class="cta">' + cta + '</p>' : '') + '</div>';
    if (!txt) cls += ' no-text';
    var artHTML = x.kind === 'video' ? '<div class="slide-art slide-video" data-video="' + esc(x.id) + '"></div>'
      : full ? '<div class="slide-bg">' + pic + '</div>' : '<div class="slide-art' + (pic ? ' fit-' + (x.fit || 'contain') : '') + '">' + (pic || (p0 ? art(p0, 0, i === 0) : '')) + '</div>';
    return slideHead(i, n, cls, glow, x) + bgText(x, title) + (full ? artHTML + txt : txt + artHTML) + '</article>';
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function renderCarousel() {
    var box = $('#carousel'), H = heroCfg(), custom = liveHero(H.slides);
    var used = custom.filter(function (x) { return x.kind === 'product'; }).map(function (x) { return x.ref; });
    var auto = PRODUCTS.filter(function (p) { return p.featured; }); if (!auto.length) auto = PRODUCTS.slice(0, 4);
    auto = H.autoFill || !custom.length ? auto.filter(function (p) { return used.indexOf(p.id) < 0; }) : [];
    var slides = custom.map(function (x) { return { x: x }; }).concat(auto.map(function (p) { return { p: p }; }));
    var html, n = slides.length;
    if (n) {
      html = slides.map(function (s, i) { return s.p ? productSlide(s.p, i, n) : s.x.kind === 'product' ? productSlide(byId(s.x.ref), i, n, s.x) : customSlide(s.x, i, n); }).join('');
    } else {
      // Sem produtos publicados: destaques institucionais (não são produtos).
      slides = S.brandSlides || []; n = slides.length;
      html = slides.map(function (b, i) {
        return '<article class="slide brand' + (i ? '' : ' on') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' + slides.length + '" style="--glow:' + hex(b[3]) + '"' + (i ? ' aria-hidden="true"' : '') + '>' +
          '<div class="slide-txt"><p class="eyebrow">' + esc(b[0]) + '</p><h2>' + esc(b[1]) + '</h2><p class="lead">' + esc(b[2]) + '</p>' +
          '<p class="cta"><a class="btn" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de saber os modelos disponíveis.') + '"' + (i ? ' tabindex="-1"' : '') + '>Ver disponibilidade</a></p></div>' +
          '<div class="slide-art">' + artOf(b[3], 3) + '</div></article>';
      }).join('');
    }
    box.className = 'carousel h-' + H.height + (H.dots ? '' : ' no-dots') + (H.autoplay ? '' : ' manual') + (SET.photoStage && SET.photoStage.hero ? ' hero-stage' : '');
    box.style.setProperty('--car-int', H.interval + 's');
    box.innerHTML = html + (n > 1 ? '<div class="car-ctl">' + slides.map(function (p, i) {
      return '<button type="button" class="dot' + (i ? '' : ' on') + '" data-i="' + i + '" aria-label="Mostrar destaque ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '><i></i></button>';
    }).join('') + (H.autoplay ? '<button type="button" class="pause" id="pause"></button>' : '') + '</div>' +
      '<button type="button" class="car-arrow prev" aria-label="Destaque anterior">' + ICON.prev + '</button><button type="button" class="car-arrow next" aria-label="Próximo destaque">' + ICON.next + '</button>' : '');
    // Vídeos dos slides: o player externo só carrega no clique (sections.js › videoBlock).
    $$('[data-video]', box).forEach(function (slot) {
      var x = custom.filter(function (y) { return y.id === slot.dataset.video; })[0], v = x && x.video;
      var node = v && window.AcantoSections ? window.AcantoSections.videoBlock(v.source, v.src, v.videoId, x.title, v.poster, false) : null;
      if (node) slot.append(node); else slot.closest('.slide').classList.add('media-missing');
    });
    initHeroSwatches(box);
    initCarousel(box, n, H);
  }
  function initHeroSwatches(box) {
    $$('.hero-sw', box).forEach(function (g) {
      var slide = g.closest('.slide'), artBox = $('[data-hero-art]', slide), p = artBox && byId(artBox.dataset.heroArt); if (!p) return;
      g.addEventListener('click', function (e) {
        var b = e.target.closest('[data-hero-color]'); if (!b) return;
        var k = +b.dataset.heroColor, c = p.colors[k]; if (!c) return;
        $$('[data-hero-color]', g).forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
        var nm = $('.hero-sw-name', g); if (nm) nm.innerHTML = esc(p.name) + (c[0] ? ' · <b>' + esc(c[0]) + '</b>' : '');
        artBox.innerHTML = art(p, k, true); artBox.classList.remove('swap'); void artBox.offsetWidth; artBox.classList.add('swap');
        if (!slide.dataset.glowFixed) slide.style.setProperty('--glow', hex(c[1]));
        $$('[data-pick-color^="' + p.id + ':"]', slide).forEach(function (a) { a.dataset.pickColor = p.id + ':' + k; });
      });
    });
  }

  function initCarousel(box, n, H) {
    if (carouselCtl) carouselCtl.destroy();
    if (n < 2) { carouselCtl = null; return; }
    H = H || heroCfg();
    var slides = $$('.slide', box), dots = $$('.dot', box), pause = $('#pause', box), i = 0;
    var userPaused = reduced || !H.autoplay, hover = false, offscreen = false, video = false, ac = new AbortController(), sig = { signal: ac.signal };
    function go(k, user) {
      // Troca voluntária: pausa o vídeo do slide que sai. Troca automática nunca acontece com vídeo tocando.
      if (user !== false) { if (window.AcantoMedia) window.AcantoMedia.pauseAll(null, box); video = false; }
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
      var stop = userPaused || hover || offscreen || video || document.hidden;
      box.classList.toggle('paused', stop);
      // Movimento reduzido: sem barra animada; troca simples a cada 6 s só se a pessoa der play.
      if (reduced) { clearInterval(timer); timer = stop ? 0 : setInterval(function () { go(i + 1, false); }, H.interval * 1000); }
      if (pause) { pause.innerHTML = userPaused ? ICON.play : ICON.pause; pause.setAttribute('aria-label', userPaused ? 'Reproduzir carrossel' : 'Pausar carrossel'); }
    }
    // O avanço automático acompanha a barra de progresso do ponto ativo (CSS), que pausa junto.
    box.addEventListener('animationend', function (e) { if (e.target.parentNode && e.target.parentNode.classList.contains('dot')) go(i + 1, false); }, sig);
    dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.dataset.i); }, sig); });
    $$('.car-arrow', box).forEach(function (b) { b.addEventListener('click', function () { go(i + (b.classList.contains('next') ? 1 : -1)); }, sig); });
    if (pause) pause.addEventListener('click', function () { userPaused = !userPaused; sync(); }, sig);
    box.addEventListener('acanto:video-play', function () { video = true; sync(); }, sig);
    box.addEventListener('acanto:video-end', function () { video = false; sync(); }, sig);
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
    box.addEventListener('pointerdown', function (e) { if (e.target.closest('.car-ctl, .car-arrow, iframe, video, .video-play')) return; x0 = e.clientX; y0 = e.clientY; }, sig);
    box.addEventListener('pointerup', function (e) {
      if (x0 === null) return; var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(i + (dx < 0 ? 1 : -1));
    }, sig);
    box.addEventListener('pointercancel', function () { x0 = null; }, sig);
    // Fora da tela o carrossel pausa (sem animação nem recálculo de estilo enquanto a pessoa rola a página).
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (en) { offscreen = !en[0].isIntersecting; sync(); }) : null;
    if (io) io.observe(box);
    if (!reduced && H.autoplay) box.classList.add('auto');
    sync();
    carouselCtl = { destroy: function () { ac.abort(); clearInterval(timer); if (io) io.disconnect(); } };
  }

  /* Ordem do catálogo completo escolhida no editor (componente "catalog" de um espaço). Sem escolha, tudo
     segue como antes: categorias e produtos na ordem do cadastro. Nada aqui muda id, URL ou slug. */
  function catalogCfg() {
    for (var i = 0; i < SECTIONS.length; i++) { var c = (SECTIONS[i].components || []).filter(function (x) { return x.type === 'catalog'; })[0]; if (c) return c; }
    return null;
  }
  function byList(list, ids, key) {
    var at = {}; (ids || []).forEach(function (id, i) { if (at[id] === undefined) at[id] = i; });
    // Estável: quem está na lista vem na ordem dela; quem não está (novo) vem depois, na ordem original.
    return list.map(function (x, i) { var k = at[key(x)]; return { x: x, a: k === undefined ? Infinity : k, i: i }; })
      .sort(function (p, q) { return p.a - q.a || p.i - q.i; }).map(function (o) { return o.x; });
  }
  function orderCats(cats, cfg) { return cfg && cfg.catOrder && cfg.catOrder.length ? byList(cats, cfg.catOrder, function (c) { return c.id; }) : cats; }
  /** Preço público mostrado no card; produto sem preço público fica sem valor (nunca usa preço privado). */
  function publicTotal(p) { var info = priceInfo(p); return info.hidden || !(info.total > 0) ? null : info.total; }
  function orderProducts(list, cfg, cat) {
    var sort = cfg && (cfg.sorts || []).filter(function (s) { return s.cat === cat; })[0];
    if (!sort) return list;
    var base = list.map(function (p, i) { return { p: p, i: i }; }), t = function (p) { return Date.parse(p.publishedAt || '') || 0; };
    var cmp = {
      recent: function (a, b) { return t(b.p) - t(a.p) || a.i - b.i; },
      oldest: function (a, b) { return t(a.p) - t(b.p) || a.i - b.i; },
      alpha: function (a, b) { return a.p.name.localeCompare(b.p.name, 'pt-BR', { numeric: true, sensitivity: 'base' }) || a.i - b.i; },
      'price-asc': null, 'price-desc': null
    };
    if (sort.mode === 'manual') return byList(list, sort.ids, function (p) { return p.id; });
    if (sort.mode === 'price-asc' || sort.mode === 'price-desc') {
      var dir = sort.mode === 'price-asc' ? 1 : -1;
      base.forEach(function (o) { o.v = publicTotal(o.p); });
      // Sem preço público (consultar): no fim, na ordem original.
      return base.sort(function (a, b) { return (a.v === null) - (b.v === null) || (a.v !== null && b.v !== null ? (a.v - b.v) * dir : 0) || a.i - b.i; }).map(function (o) { return o.p; });
    }
    return cmp[sort.mode] ? base.sort(cmp[sort.mode]).map(function (o) { return o.p; }) : list;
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
    var cfg = catalogCfg();
    catalogObservers.forEach(function (o) { o.disconnect(); }); catalogObservers = [];
    box.replaceChildren();
    orderCats(liveCats(), cfg).forEach(function (c) {
      var list = orderProducts(inCat(c.id), cfg, c.id), look = lookOf(cfg, c.id);
      var conds = list.map(function (p) { return p.cond; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      var head = '<div class="row-head"><h3>' + esc(c.name) + '</h3><span class="muted small">' + plural(list.length, 'modelo', 'modelos') + '</span>' +
        (conds.length > 1 ? '<div class="chips" role="group" aria-label="Filtrar ' + esc(c.name) + ' por condição"><button type="button" class="chip on" data-f="" aria-pressed="true">Todos</button>' +
          conds.map(function (k) { return '<button type="button" class="chip" data-f="' + esc(k) + '" aria-pressed="false">' + esc(k) + '</button>'; }).join('') + '</div>' : '') + '</div>';
      var tmp = document.createElement('div');
      // Sem aparência própria: exatamente a prateleira de sempre.
      if (!look) { tmp.innerHTML = '<div class="row" id="cat-' + esc(c.id) + '">' + head + track(list, c.name) + '</div>'; var row0 = tmp.firstChild; row0.dataset.cat = c.id; box.append(row0); return; }
      // Com aparência própria: mesmo renderizador e mesmas opções das prateleiras convencionais.
      var row = document.createElement('div');
      row.className = ['row', 'cat-look', 'lay-' + look.layout, 'bg-' + look.background, 'sp-' + look.spacing, 'w-' + look.width, 'align-' + look.align].join(' ');
      row.id = 'cat-' + c.id; row.dataset.cat = c.id;
      tmp.innerHTML = head; row.append(tmp.firstChild);
      if (look.subtitle) { var sub = document.createElement('p'); sub.className = 'shelf-sub'; sub.textContent = look.subtitle; row.querySelector('.row-head').after(sub); }
      var ctx = { card: card, art: art, byId: byId, priceInfo: priceInfo, priceLine: priceLine, photoSrc: shelfPhoto };
      row.append(window.AcantoSections.shelfBody(list, look.layout, ctx, look.priceDisplay || 'auto', c.name, look.photo));
      window.AcantoSections.photoClass(row, look.photo); row.dataset.origin = 'l:' + c.id;
      if (look.photoBg) window.AcantoSections.applyStage(row, look.photoBg);
      box.append(row); animateRow(row, look.animation);
    });
    initTracks(box);
    $$('.row', box).forEach(function (row) {
      $$('.chip', row).forEach(function (chip) {
        chip.addEventListener('click', function () {
          $$('.chip', row).forEach(function (c) { var on = c === chip; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
          // Cards (prateleira e grade) e destaques (carrossel): a condição vem do próprio produto.
          $$('.card[data-id], .spotlight[data-id]', row).forEach(function (c) { var p = byId(c.dataset.id); c.hidden = !!chip.dataset.f && !!p && p.cond !== chip.dataset.f; if (!c.hidden) c.classList.add('enter'); });
          var t = $('.track', row); if (t) { t.scrollLeft = 0; t.dispatchEvent(new Event('scroll')); }
          setTimeout(function () { $$('.enter', row).forEach(function (c) { c.classList.remove('enter'); }); }, 400);
        });
      });
    });
  }
  /** Aparência própria da prateleira da categoria (ou null = padrão). */
  function lookOf(cfg, cat) {
    var l = cfg && (cfg.looks || []).filter(function (x) { return x.cat === cat; })[0];
    if (!l) return null;
    return { layout: l.layout || 'shelf', subtitle: l.subtitle || '', priceDisplay: l.priceDisplay || 'auto', photoBg: l.photoBg || null, photo: l.photo || null, background: l.background || 'none', spacing: l.spacing || 'normal', width: l.width || 'contained', align: l.align || 'start', animation: l.animation || 'none' };
  }
  // Animação ao aparecer: as mesmas classes dos componentes; observadores próprios (o catálogo é desenhado à parte).
  var catalogObservers = [];
  function animateRow(node, kind) {
    if (!kind || kind === 'none' || reduced || !('IntersectionObserver' in window) || window.ACANTO_PREVIEW) return;
    node.classList.add('anim', 'anim-' + kind);
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { node.classList.add('in'); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px' });
    io.observe(node); catalogObservers.push(io);
  }

  /* ---------- página do produto ---------- */
  var state = { id: null, color: 0, opts: [], view: -1, media: null, qty: 1, pay: '' };
  var UNIT = /^(estado|conserva|sa[uú]de da bateria|bateria|acess[oó]rios|garantia|observa)/i;

  /* Galeria do produto: cada foto distinta aparece uma vez. A foto de uma cor é escolhida entre as
     fotos da galeria, então as duas listas se cruzam; a chave é o id estável da mídia (ou a URL normalizada),
     nunca a posição. A ordem é a da galeria configurada; fotos de cor fora dela (dados antigos) vêm depois. */
  function mediaKey(src) {
    var s = String(src || '').trim(), m = s.match(/\/api\/media\/([a-f0-9-]{36})(?:[?#]|$)/i);
    if (m) return 'm:' + m[1].toLowerCase();
    try { var u = new URL(s, location.href); return 'u:' + (u.origin === location.origin ? '' : u.origin) + u.pathname; } catch (e) { return 'u:' + s.split(/[?#]/)[0]; }
  }
  /* Como as fotos aparecem na página do produto. Ordem: fundo individual marcado como "sempre" → prateleira de
     origem (se a regra geral for herdar) → fundo individual → fundo da página de produtos → fundo das fotos do site. */
  var HEX6 = /^#[0-9a-f]{6}$/i, STAGE_STYLES = ['graphite', 'glow', 'transparent', 'light', 'gradient', 'color'];
  function okStage(v) { return v && STAGE_STYLES.indexOf(v.style) > -1 ? { style: v.style, c1: HEX6.test(v.c1) ? v.c1 : '#2a2a30', c2: HEX6.test(v.c2) ? v.c2 : '#0d0d10' } : null; }
  function okPhoto(v) {
    if (!v || typeof v !== 'object') return null;
    return { source: v.source === 'cutout' ? 'cutout' : 'default', blend: ['integrate', 'original'].indexOf(v.blend) > -1 ? v.blend : 'auto',
      picks: (Array.isArray(v.picks) ? v.picks : []).filter(function (x) { return x && typeof x.id === 'string' && MEDIA_SRC.test(x.src); }) };
  }
  function productLook(p) {
    var cfg = SET.productPage || {}, own = (cfg.items || []).filter(function (x) { return x.id === p.id; })[0];
    var o = readOrigin(), origin = o && o.id === p.id ? resolveOrigin(o.ref) : null;
    if (own && own.always) return { stage: okStage(own.stage), photo: null, from: 'own' };
    if (cfg.mode !== 'global' && origin) {
      var st = okStage(origin.stage), ph = okPhoto(origin.photo);
      if (st || ph) return { stage: st || okStage(cfg.stage), photo: ph, from: 'shelf' };
    }
    if (own) return { stage: okStage(own.stage), photo: null, from: 'own' };
    return { stage: okStage(cfg.stage), photo: null, from: cfg.stage ? 'page' : 'site' };
  }
  /* Foto mostrada para uma imagem do produto, segundo a prateleira de origem: a escolhida à mão vale para a foto
     principal (ou para a variante de que ela é versão); "sem fundo" troca cada foto pela versão sem fundo dela.
     As chaves da galeria continuam as das fotos originais: nada duplica e a troca de cor segue igual. */
  function viewSrc(p, src, look) {
    var ph = look && look.photo; if (!ph || !src) return src;
    var cut = p.cutouts || {}, pick = ph.picks.filter(function (x) { return x.id === p.id; })[0];
    if (pick && (src === photoFor(p, 0) || (cut[src] && mediaKey(cut[src]) === mediaKey(pick.src)))) return pick.src;
    if (ph.source === 'cutout' && MEDIA_SRC.test(cut[src] || '')) return cut[src];
    return src;
  }
  function galleryItems(p) {
    var items = [], at = {};
    function add(src, color) {
      if (!src) return;
      var k = mediaKey(src), it = at[k];
      if (!it) { it = at[k] = { key: k, src: src, colors: [] }; items.push(it); }
      if (color !== undefined && it.colors.indexOf(color) < 0) it.colors.push(color);
    }
    (p.gallery || []).forEach(function (src) { add(src); });
    p.colors.forEach(function (c, i) { add(c[2], i); });
    // Cores sem foto própria continuam com a ilustração quando há mais de uma cor para escolher.
    if (p.colors.length > 1) p.colors.forEach(function (c, i) { if (!colorPhoto(p, i).src) items.push({ key: 'c:' + i, art: i, colors: [i] }); });
    return items;
  }
  function stageKey(p) {
    if (state.view === -2 && p.videoId) return 'video';
    if (state.media && galleryItems(p).some(function (x) { return x.key === state.media; })) return state.media;
    var src = colorPhoto(p, state.color).src;
    return src ? mediaKey(src) : 'c:' + state.color;
  }
  function stageMedia(p, look) {
    if (state.media) { var it = galleryItems(p).filter(function (x) { return x.key === state.media && x.src; })[0]; if (it) { var all = galleryItems(p).filter(function (x) { return x.src; }), n = all.indexOf(it) + 1; return photoTag(viewSrc(p, it.src, look), p, it.colors.length === 1 ? it.colors[0] : state.color, true, it.colors.length === 1 ? '' : p.name + ', foto ' + n + ' de ' + all.length); } }
    if (state.view === -2 && p.videoId) return '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(p.videoId) + '?autoplay=1&rel=0" title="Vídeo: ' + esc(p.name) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    var cp = colorPhoto(p, state.color);
    return art(p, state.color, true, !cp.src, cp.src ? viewSrc(p, cp.src, look) : '') + noteTag(colorNote(p, state.color, cp.kind));
  }
  function curOpts(p) { return p.options.map(function (o, i) { return state.opts[i] || 0; }); }
  function firstFree(list, out) { for (var i = 0; i < list.length; i++) if ((out || []).indexOf(i) < 0) return i; return 0; }

  /** Escolha atual em palavras (cor e opções), a mesma no resumo, na barra fixa e na mensagem do WhatsApp. */
  function selection(p, opts) {
    var col = p.colors[state.color] || p.colors[0] || [];
    return [namedColors(p) ? col[0] : ''].concat(p.options.map(function (op, i) { var v = op.values[opts[i]]; return v ? v[0].split(' · ')[0] : ''; })).filter(Boolean);
  }
  /* Barra fixa: escondida enquanto o bloco "Sua escolha" (com o mesmo botão) ou o rodapé aparece na tela, para não
     duplicar a ação nem cobrir o rodapé. O estado sobrevive ao redesenho (trocar cor não faz a barra piscar). */
  var bbIO = null, bbHidden = false, bbSeen = {};
  function watchBuybar() {
    if (bbIO) bbIO.disconnect(); bbSeen = {};
    var bar = $('#product .buybar'); if (!bar || !('IntersectionObserver' in window)) return;
    var targets = [$('#product #buy'), $('#footer') || document.querySelector('footer')].filter(Boolean);
    bbIO = new IntersectionObserver(function (en) {
      en.forEach(function (x) { bbSeen[x.target.id || 'foot'] = x.isIntersecting; });
      bbHidden = Object.keys(bbSeen).some(function (k) { return bbSeen[k]; });
      var b = $('#product .buybar'); if (b) b.classList.toggle('bb-off', bbHidden);
    }, { rootMargin: '0px 0px -12% 0px' });
    targets.forEach(function (t) { bbIO.observe(t); });
  }
  function renderProduct(p, animate) {
    var cat = catOf(p), sibs = inCat(p.cat), at = sibs.indexOf(p);
    var start = Math.max(0, Math.min(at - 1, sibs.length - 4)), near = sibs.slice(start, start + 4);
    var opts = curOpts(p), pay = state.pay, info = priceInfo(p, opts, pay || undefined), col = p.colors[state.color] || p.colors[0];
    var out = p.available === false, colorOut = (p.colorsOut || []).indexOf(state.color) > -1;
    var optOut = p.options.some(function (o, i) { return (o.soldOut || []).indexOf(opts[i]) > -1; });
    var o = info.offer, until = o && o.show && o.show.countdown ? offerUntil(o) : '';
    var promoLine = o ? '<p class="promo-line">' + promoBadge(info) + '<span>' + esc(o.kind === 'product' && o.name === 'Oferta' ? 'Oferta deste produto' : o.name) + (o.conditionLabel ? ' · ' + esc(o.conditionLabel) : '') + (o.endsAt ? ' · ' + esc(offerUntil(o)) : '') + '</span></p>' : '';

    var models = sibs.length > 1 ? '<section class="models"><h2><b>Modelo.</b> Qual é o ideal para você?</h2>' + near.map(function (m) {
      var mi = priceInfo(m);
      return '<a class="opt' + (m === p ? ' on' : '') + '" href="' + esc(productHref(m.id)) + '"' + (m === p ? ' aria-current="page"' : '') + '><span><b>' + esc(m.name) + '</b><small>' + esc([m.brand, m.cond].filter(Boolean).join(' · ')) +
        (m.available === false ? ' · indisponível' : '') + '</small></span>' + (!mi.hidden ? '<em>' + brl0(mi.total) + '</em>' : '') + '</a>';
    }).join('') + '</section>' : '';

    var named = p.colors.some(function (c) { return c[0]; });
    // Seletor de cor: bolinha + nome + marca de seleção (não depende só da cor). No celular vem logo abaixo da foto.
    var colors = p.colors.length > 1 || named ? '<section class="colors"><h2><b>Cor.</b> Escolha a sua favorita.</h2><p class="small sw-now" aria-live="polite">Cor: <b>' + esc(col[0] || '—') + '</b>' + (colorOut ? ' · <span class="sold">esgotada</span>' : '') + '</p><div class="swatches" role="group" aria-label="Cores">' +
      p.colors.map(function (c, i) {
        var so = (p.colorsOut || []).indexOf(i) > -1, on = i === state.color, nophoto = named && namedColors(p) > 1 && !colorPhoto(p, i).src;
        return '<button type="button" class="sw' + (on ? ' on' : '') + (so ? ' sold-out' : '') + '" data-color="' + i + '" style="--sw:' + hex(c[1]) + '" aria-label="' + esc((c[0] || 'Cor ' + (i + 1)) + (so ? ', esgotada' : '') + (nophoto ? ', sem foto própria' : '')) + '" aria-pressed="' + on + '"' + (so ? ' aria-disabled="true"' : '') + '>' +
          '<span class="sw-dot" aria-hidden="true">' + (on ? svgIcon('M5 10.5l3.2 3.2L15 7') : '') + '</span><span class="sw-name" aria-hidden="true">' + esc(c[0] || 'Cor ' + (i + 1)) + '</span></button>';
      }).join('') + '</div></section>' : '';

    var options = p.options.map(function (op, oi) {
      return '<section><h2><b>' + esc(op.label) + '.</b> ' + esc(op.ask) + '</h2><div role="group" aria-label="' + esc(op.label) + '">' + op.values.map(function (v, vi) {
        var on = opts[oi] === vi, so = (op.soldOut || []).indexOf(vi) > -1;
        return '<button type="button" class="opt' + (on ? ' on' : '') + (so ? ' sold-out' : '') + '" data-opt="' + oi + '" data-val="' + vi + '" aria-pressed="' + on + '"' + (so ? ' aria-disabled="true"' : '') + '><span><b>' + esc(v[0]) + '</b>' + (so ? '<small class="so-label">Esgotado</small>' : '') + '</span>' +
          (priced(p) ? '<em>' + (v[1] ? (v[1] > 0 ? '+ ' : '− ') + brl0(Math.abs(v[1])) : 'Incluso') + '</em>' : '') + '</button>';
      }).join('') + '</div></section>';
    }).join('');

    // Preferência de pagamento: não é compromisso, só organiza o atendimento e mostra a oferta certa.
    var pays = payments();
    var payBox = pays.length ? '<section class="pay"><h2><b>Pagamento.</b> Como prefere pagar?</h2><div class="pay-opts" role="radiogroup" aria-label="Preferência de pagamento">' +
      pays.concat([{ id: '', label: 'A definir' }]).map(function (x) {
        var on = pay === x.id, ci = !info.hidden && x.id ? priceInfo(p, opts, x.id) : null;
        return '<button type="button" role="radio" class="chip' + (on ? ' on' : '') + '" data-pay="' + esc(x.id) + '" aria-checked="' + on + '">' + esc(x.label) + (ci && ci.total < info.regular && ci.total < priceInfo(p, opts).total ? ' <small>' + brl0(ci.total) + '</small>' : '') + '</button>';
      }).join('') + '</div><p class="muted small">É só uma preferência para o atendimento. Nenhum pagamento é feito no site.</p></section>' : '';

    var cfg = selection(p, opts), resumo = [p.name].concat(cfg).join(' · ');
    var blocked = out || colorOut || optOut;
    var cta = blocked
      ? '<button type="button" class="btn full" disabled>' + (out ? 'Indisponível no momento' : 'Esta opção esgotou') + '</button>' +
        '<a class="btn ghost full" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + '. Tenho interesse no ' + p.name + (p.cond ? ' (' + p.cond + ')' : '') + '. Quando volta ao estoque?') + '">Perguntar sobre reposição</a>'
      : '<a class="btn wa full" target="_blank" rel="noopener" href="#" data-purchase="true">' + WA_ICON + 'Tenho interesse</a>' +
        '<p class="muted small center">Abrimos o WhatsApp com a sua escolha já escrita. Você revisa e envia; o vendedor confirma tudo.</p>';
    var priceBlock;
    if (info.hidden) priceBlock = '<p class="big ask">Consultar preço</p><p class="muted">Receba o preço de hoje e a disponibilidade em poucos minutos.</p>';
    else {
      var lbl = pay ? 'no ' + payLabel(pay) : info.conditional.length ? 'nas demais formas' : (SET.priceLabel || '');
      var strike = info.total < info.regular && (!o || !o.show || o.show.strike !== false);
      priceBlock = '<p class="big">' + (strike ? '<s>' + brl(info.regular) + '</s>' : '') + brl(info.total) + (lbl ? ' <small>' + esc(lbl) + '</small>' : '') + '</p>' +
        info.conditional.map(function (c) { return '<p class="cond-price">ou <b>' + brl(c.total) + '</b> ' + esc(c.label) + (c.pct ? ' <span class="pct">' + c.pct + '% OFF</span>' : '') + '</p>'; }).join('') +
        (o && o.show && o.show.saved && strike ? '<p class="saved">Você economiza ' + brl(info.regular - info.total) + '</p>' : '') +
        (!pay || pay === 'cartao' ? (parcelaTxt(info.total) ? '<p class="muted">' + parcelaTxt(info.total) + '</p>' : '') : '') +
        (state.qty > 1 ? '<p class="muted">Total de ' + state.qty + ' unidades: <b>' + brl(info.total * state.qty) + '</b></p>' : '');
    }
    var qty = '<div class="qty" role="group" aria-label="Quantidade"><span class="small muted">Quantidade</span><button type="button" class="icon-btn" data-qty="-1" aria-label="Diminuir"' + (state.qty <= 1 ? ' disabled' : '') + '>−</button><output aria-live="polite">' + state.qty + '</output><button type="button" class="icon-btn" data-qty="1" aria-label="Aumentar"' + (state.qty >= 10 ? ' disabled' : '') + '>+</button></div>';
    var terms = (SET.terms || []).filter(function (t) { return (p.terms || []).indexOf(t.id) > -1; });
    var buy = '<section class="buy" id="buy"><p class="muted small">Sua escolha</p><p class="resumo">' + esc(resumo) + '</p>' + promoLine + priceBlock +
      (until ? '<p class="until small">' + esc('Oferta ' + until) + '</p>' : '') + (blocked ? '' : qty) + cta +
      (terms.length ? '<ul class="mini">' + terms.map(function (t) { return '<li>' + ICON.check + esc(t.label) + '</li>'; }).join('') + '</ul>' : '') + '</section>';

    var unit = p.specs.filter(function (x) { return UNIT.test(x[0]); }), general = p.specs.filter(function (x) { return !UNIT.test(x[0]); });
    var unitBox = unit.length ? '<section class="unit"><h2><b>Sobre esta unidade.</b> ' + esc(p.cond || '') + '</h2><dl class="specs">' + unit.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' : '';
    var facts = [['Marca', p.brand], ['Modelo', p.model]].filter(function (x) { return x[1] && p.name.toLowerCase().indexOf(String(x[1]).toLowerCase()) < 0 && !p.specs.some(function (sp) { return norm(sp[0]) === norm(x[0]); }); });
    var specRows = facts.concat(general).concat(col[0] ? [['Cor', col[0]]] : []);
    var specs = specRows.length ? '<section><h2><b>Ficha do produto.</b> Os detalhes.</h2><dl class="specs">' + specRows.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl></section>' : '';

    var current = stageKey(p), look = productLook(p);
    var thumbs = galleryItems(p).map(function (it) {
      var on = it.key === current, named = it.colors.length === 1 ? p.colors[it.colors[0]][0] : '';
      return '<button type="button" class="thumb' + (on ? ' on' : '') + '" data-media="' + esc(it.key) + '" aria-label="' + esc(it.src ? 'Foto' + (named ? ' na cor ' + named : '') : 'Ver na cor ' + (p.colors[it.art][0] || String(it.art + 1))) + '" aria-pressed="' + on + '">' +
        (it.src ? '<img src="' + esc(viewSrc(p, it.src, look)) + '" alt="" loading="lazy" decoding="async"' + probeAttr(viewSrc(p, it.src, look)) + '>' : art(p, it.art)) + '</button>';
    }).concat(p.videoId ? ['<button type="button" class="thumb video' + (current === 'video' ? ' on' : '') + '" data-view="-2" aria-label="Assistir ao vídeo" aria-pressed="' + (current === 'video') + '">' + ICON.play + '</button>'] : []);

    var others = sibs.filter(function (m) { return m !== p; }).slice(0, 8);
    var sub = out ? 'Indisponível no momento. Pergunte pelo WhatsApp quando chega a reposição.' : info.hidden ? 'Escolha a configuração e consulte o preço de hoje pelo WhatsApp.'
      : 'A partir de ' + brl0(Math.min(minTotal(p), priceInfo(p).total)) + (info.conditional[0] ? ' · ' + brl0(info.conditional[0].total) + ' ' + info.conditional[0].label : '');
    $('#product').innerHTML = '<div class="wrap pdp">' +
      '<nav class="crumbs" aria-label="Você está em"><a href="' + (PREVIEW ? '#inicio' : '/') + '">Início</a> › <a href="' + esc(categoryHref(cat.id)) + '">' + esc(cat.name) + '</a> › <span aria-current="page">' + esc(p.name) + '</span></nav>' +
      '<p class="tags">' + (p.brand ? '<a class="brand" href="' + esc(brandHref(p.brand)) + '">' + esc(p.brand) + '</a>' : '') + (p.cond ? '<span class="cond">' + esc(p.cond) + '</span>' : '') + promoBadge(info) + (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') + '</p>' +
      '<div class="pdp-head"><h1 id="pdp-title" tabindex="-1">' + esc(p.name) + '</h1>' + favBtn(p, 'big') + '</div>' +
      '<p class="muted">' + esc(sub) + '</p>' +
      '<div class="pgrid"><div class="gallery" data-look="' + look.from + '"><div class="stage' + (animate ? ' swap' : '') + (state.view === -2 ? ' is-video' : '') + '">' + stageMedia(p, look) + '</div>' +
      (thumbs.length > 1 ? '<div class="thumbs">' + thumbs.join('') + '</div>' : '') + '</div>' +
      '<div class="config">' + models + colors + options + payBox + buy + unitBox + specs + '</div></div>' +
      (others.length ? '<div class="row related"><div class="row-head"><h3>Veja também</h3></div>' + track(others, 'Veja também') + '</div>' : '') +
      '</div>' +
      // Barra fixa do celular: produto, escolha e preço legíveis + um só chamado comercial (o botão flutuante do
      // WhatsApp some nesta página). Some quando o bloco de negociação ou o rodapé está na tela (ver watchBuybar).
      '<div class="buybar' + (bbHidden ? ' bb-off' : '') + '" role="region" aria-label="Resumo da sua escolha">' +
      '<button type="button" class="bb-info" data-bb="toggle" aria-expanded="false" aria-label="Ver a escolha completa"><b class="bb-name">' + esc(p.name) + '</b>' + (cfg.length ? '<span class="bb-cfg">' + esc(cfg.join(' · ')) + '</span>' : '') +
      '<span class="bb-price">' + (info.hidden ? 'Consultar preço' : brl(info.total * state.qty) + ((pay ? ' no ' + payLabel(pay) : SET.priceLabel ? ' ' + SET.priceLabel : '') ? '<small>' + esc(pay ? 'no ' + payLabel(pay) : SET.priceLabel || '') + '</small>' : '')) + '</span></button>' +
      (blocked ? '<span class="bb-off-label">' + (out ? 'Indisponível' : 'Opção esgotada') + '</span>' : '<a class="btn wa" target="_blank" rel="noopener" href="#" data-purchase="true">' + WA_ICON + 'Tenho interesse</a>') + '</div>';
    initTracks($('#product')); watchBuybar();
    // Só os espaços das fotos (palco e miniaturas) mudam; o resto da página segue a identidade da loja.
    var gal = $('#product .gallery');
    if (gal && window.AcantoSections) { if (look.stage) window.AcantoSections.applyStage(gal, look.stage); if (look.stage && look.stage.style === 'graphite') { gal.style.setProperty('--shelf', 'radial-gradient(70% 58% at 50% 36%, rgba(255, 255, 255, .075), transparent 72%), linear-gradient(180deg, var(--shelf-1), var(--shelf-2))'); gal.style.setProperty('--shelf-edge', 'inset 0 0 0 1px rgba(255, 255, 255, .055)'); gal.style.setProperty('--cutout-shadow', 'drop-shadow(0 16px 16px rgba(0, 0, 0, .5))'); } if (look.photo) window.AcantoSections.photoClass(gal, look.photo); delete gal.dataset.stage; delete gal.dataset.photo; }
    document.title = p.seoTitle || p.name + ' — ' + S.name;
  }

  function renderMissing() {
    $('#product').innerHTML = '<div class="wrap pdp missing"><h1 id="pdp-title" tabindex="-1">Este produto não está disponível.</h1>' +
      '<p class="muted">Ele pode ter saído do catálogo. Veja os produtos atuais ou pergunte pelo WhatsApp.</p>' +
      '<p class="cta"><a class="btn" href="#explorar">Ver produtos</a><a class="btn ghost" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e procuro um produto que não encontrei.') + '">Falar no WhatsApp</a></p></div>';
    document.title = 'Produto indisponível — ' + S.name;
  }

  /* Pré-venda: o servidor revalida tudo; se o preço ou a oferta mudou, o cliente confirma antes de abrir o WhatsApp. */
  function startPurchase(p, seenOverride) {
    var opts = curOpts(p), info = priceInfo(p, opts, state.pay || undefined), col = p.colors[state.color] || p.colors[0];
    var detail = [col[0]].concat(p.options.map(function (o, i) { return o.values[opts[i]][0]; })).concat([state.pay ? 'Pagamento: ' + payLabel(state.pay) : 'Pagamento a definir']).concat(state.qty > 1 ? [state.qty + ' unidades'] : []).filter(Boolean).join(' · ');
    var seen = seenOverride || { total: info.hidden ? null : Math.round(info.total * 100) * state.qty, offer: info.offer ? info.offer.id : null };
    window.AcantoAuth.purchase({ id: p.id, color: state.color, opts: opts, qty: state.qty, payment: state.pay || 'definir', seen: seen },
      { title: p.name, detail: detail, price: info.hidden ? '' : brl(info.total * state.qty) + (state.pay ? ' no ' + payLabel(state.pay) : '') });
  }
  window.addEventListener('acanto:purchase-issue', function (e) {
    var d = e.detail || {}, p = byId(state.id);
    if (d.code === 'changed') {
      var msg = (d.error || 'O preço mudou.') + (d.previous && d.total ? ' Antes: ' + brl(d.previous / 100) + '. Agora: ' + brl(d.total / 100) + '.' : d.total ? ' Valor atual: ' + brl(d.total / 100) + '.' : '');
      window.AcantoCatalog.load().then(function (data) { applyData(data); confirmBox(msg + (d.offerName ? ' Oferta válida agora: ' + d.offerName + '.' : ''), 'Continuar com o valor atual', function () { var q = byId(state.id); if (q) startPurchase(q, { total: d.total, offer: d.offer || null }); }); });
    } else if (d.code === 'unavailable') {
      window.AcantoCatalog.load().then(applyData);
      var alt = (d.alternatives || []).map(function (a) { return '<a href="' + esc(productHref(a.id)) + '">' + esc(a.name) + '</a>'; }).join(', ');
      confirmBox((d.error || 'Indisponível.') + (alt ? ' Veja também: ' : ''), '', null, alt);
    } else if (d.code === 'missing') { window.AcantoCatalog.load().then(applyData); toast(d.error || 'Este produto saiu do catálogo.', 'warn'); }
    else if (p) toast(d.error || 'Não foi possível continuar.', 'warn');
  });
  function confirmBox(text, okLabel, onOk, extraHTML) {
    var dlg = document.createElement('dialog'); dlg.className = 'acanto-dialog confirm-box';
    dlg.innerHTML = '<p>' + esc(text) + (extraHTML || '') + '</p><p class="cta">' + (onOk ? '<button type="button" class="btn" data-ok>' + esc(okLabel) + '</button>' : '') + '<button type="button" class="btn ghost" data-no>' + (onOk ? 'Revisar escolha' : 'Fechar') + '</button></p>';
    document.body.append(dlg); dlg.showModal();
    dlg.addEventListener('click', function (e) { if (e.target.closest('[data-ok]')) { dlg.close(); onOk(); } else if (e.target.closest('[data-no]') || e.target.closest('a')) dlg.close(); });
    dlg.addEventListener('close', function () { dlg.remove(); });
  }

  $('#product').addEventListener('click', function (e) {
    var p = byId(state.id);
    if (e.target.closest('[data-purchase]')) {
      e.preventDefault();
      if (!p || p.available === false) { toast('Este produto está indisponível no momento.', 'warn'); return; }
      startPurchase(p);
      return;
    }
    var b = e.target.closest('button'); if (!b || !p || b.classList.contains('fav')) return;
    if (b.dataset.bb === 'toggle') { var bar = b.closest('.buybar'), open = !bar.classList.contains('bb-open'); bar.classList.toggle('bb-open', open); b.setAttribute('aria-expanded', String(open)); return; }
    var focusSel, animate = false;
    if (b.dataset.color !== undefined) {
      if ((p.colorsOut || []).indexOf(+b.dataset.color) > -1 && b.classList.contains('sw')) toast('Esta cor está esgotada no momento.', 'warn');
      animate = state.color !== +b.dataset.color || state.view !== -1 || !!state.media; state.color = +b.dataset.color; state.view = -1; state.media = null; focusSel = '.sw[data-color="' + b.dataset.color + '"]';
    }
    else if (b.dataset.media !== undefined) {
      var it = galleryItems(p).filter(function (x) { return x.key === b.dataset.media; })[0]; if (!it) return;
      var before = stageKey(p);
      state.view = -1;
      // Foto de uma única cor seleciona essa cor; foto geral (ou de várias cores) só troca a imagem.
      if (it.colors.length === 1 && (it.src ? mediaKey(colorPhoto(p, it.colors[0]).src) === it.key : true)) { state.color = it.colors[0]; state.media = null; }
      else state.media = it.key;
      animate = stageKey(p) !== before;
      focusSel = '.thumb[data-media="' + b.dataset.media + '"]';
    }
    else if (b.dataset.view !== undefined) { animate = state.view !== -2; state.view = -2; state.media = null; focusSel = '.thumb[data-view="-2"]'; }
    else if (b.dataset.opt !== undefined) {
      if (b.classList.contains('sold-out')) toast('Esta opção está esgotada no momento.', 'warn');
      state.opts[+b.dataset.opt] = +b.dataset.val; focusSel = '[data-opt="' + b.dataset.opt + '"][data-val="' + b.dataset.val + '"]';
    }
    else if (b.dataset.pay !== undefined) { state.pay = b.dataset.pay; focusSel = '[data-pay="' + b.dataset.pay + '"]'; }
    else if (b.dataset.qty !== undefined) { state.qty = Math.max(1, Math.min(10, state.qty + +b.dataset.qty)); focusSel = '[data-qty="' + b.dataset.qty + '"]'; }
    else return;
    // Redesenho sem salto: a posição da página e o foco ficam onde estavam.
    var y = window.scrollY;
    renderProduct(p, animate);
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    var f = $(focusSel, $('#product')); if (f && !f.disabled) f.focus({ preventScroll: true });
    // A cor escolhida fica no endereço (recarregar ou compartilhar abre na mesma cor).
    if (!PREVIEW && b.dataset.color !== undefined) syncColorUrl(p);
  });
  function syncColorUrl(p) {
    var named = namedColors(p) > 1, url = '/produtos/' + p.id + (named && state.color !== firstFree(p.colors, p.colorsOut) ? '?cor=' + encodeURIComponent(colorKey(p, state.color)) : '');
    if (location.pathname + location.search !== url) history.replaceState(history.state, '', url);
  }

  /* ---------- vitrine filtrada: busca, categoria, marca, condição, ofertas, favoritos ---------- */
  function params(h) { var o = {}; (h.split('?')[1] || '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); try { o[decodeURIComponent(kv.slice(0, i < 0 ? kv.length : i))] = i < 0 ? '1' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* ignora parâmetro malformado */ } }); return o; }
  function toHash(f) { var q = []; ['q', 'cat', 'marca', 'cond', 'oferta', 'disp', 'novos', 'ate', 'ordem'].forEach(function (k) { if (f[k]) q.push(k + '=' + encodeURIComponent(f[k])); }); return '#explorar' + (q.length ? '?' + q.join('&') : ''); }
  function hasOffer(p) { return offersFor(p).length > 0; }
  function renderExplore(f, favorites) {
    var base = favorites ? FAVS.map(byId).filter(Boolean) : f.q ? searchProducts(f.q) : PRODUCTS.slice();
    var cat = f.cat ? CATS.filter(function (c) { return c.id === f.cat; })[0] : null;
    var list = base.filter(function (p) {
      return (!f.cat || p.cat === f.cat || catOf(p).parentId === f.cat) && (!f.marca || norm(p.brand) === norm(f.marca)) && (!f.cond || norm(p.cond).indexOf(norm(f.cond)) > -1) &&
        (!f.oferta || hasOffer(p)) && (!f.disp || p.available !== false) && (!f.novos || (p.publishedAt && Date.now() - Date.parse(p.publishedAt) < 30 * 864e5)) &&
        (!f.ate || !SHOW || (priced(p) && priceInfo(p).total <= +f.ate));
    });
    // Ordenar por preço só quando os preços são públicos; produtos em "consultar" vão para o fim, sem revelar nada.
    if (f.ordem === 'menor' || f.ordem === 'maior') list.sort(function (a, b) { var x = priced(a) ? priceInfo(a).total : Infinity, y = priced(b) ? priceInfo(b).total : Infinity; if (x === y) return 0; if (x === Infinity) return 1; if (y === Infinity) return -1; return f.ordem === 'menor' ? x - y : y - x; });
    else if (f.ordem === 'novos') list.sort(function (a, b) { return Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0); });
    else list.sort(function (a, b) { return (a.available === false) - (b.available === false); });
    var title = favorites ? 'Seus favoritos' : f.q ? 'Resultados para “' + f.q + '”' : cat ? cat.name : f.oferta ? 'Ofertas' : f.marca ? f.marca : f.cond ? f.cond : 'Todos os produtos';
    var pool = favorites ? base : PRODUCTS;
    var uniq = function (arr) { return arr.filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }); };
    var brands = uniq(pool.map(function (p) { return p.brand; })), conds = uniq(pool.map(function (p) { return p.cond; }));
    var catsUsed = CATS.filter(function (c) { return pool.some(function (p) { return p.cat === c.id || catOf(p).parentId === c.id; }); });
    function sel(name, label, opts, value) { return opts.length > 1 || value ? '<label class="flt"><span>' + label + '</span><select data-f="' + name + '"><option value="">Todas</option>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === value ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' : ''; }
    function tog(name, label) { return '<button type="button" class="chip' + (f[name] ? ' on' : '') + '" data-t="' + name + '" aria-pressed="' + !!f[name] + '">' + label + '</button>'; }
    var applied = [['q', f.q ? '“' + f.q + '”' : ''], ['cat', cat ? cat.name : ''], ['marca', f.marca], ['cond', f.cond], ['oferta', f.oferta ? 'Em oferta' : ''], ['disp', f.disp ? 'Disponíveis' : ''], ['novos', f.novos ? 'Novidades' : ''], ['ate', f.ate && SHOW ? 'Até ' + brl0(+f.ate) : '']].filter(function (x) { return x[1]; });
    $('#product').innerHTML = '<div class="wrap explore">' +
      '<nav class="crumbs" aria-label="Você está em"><a href="#inicio">Início</a> › <span aria-current="page">' + esc(favorites ? 'Favoritos' : 'Produtos') + '</span></nav>' +
      '<h1 id="pdp-title" tabindex="-1" class="ex-title">' + esc(title) + '</h1>' +
      '<p class="muted ex-count" aria-live="polite">' + plural(list.length, 'produto', 'produtos') + '</p>' +
      (favorites ? '' : '<div class="ex-tools" role="group" aria-label="Filtros">' +
        sel('cat', 'Categoria', catsUsed.map(function (c) { return [c.id, c.name]; }), f.cat) + sel('marca', 'Marca', brands.map(function (b) { return [b, b]; }), f.marca) + sel('cond', 'Condição', conds.map(function (c) { return [c, c]; }), f.cond) +
        (SHOW ? '<label class="flt"><span>Até</span><select data-f="ate"><option value="">Qualquer valor</option>' + [1000, 2000, 3000, 5000, 8000, 12000].map(function (v) { return '<option value="' + v + '"' + (+f.ate === v ? ' selected' : '') + '>' + brl0(v) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="flt"><span>Ordenar</span><select data-f="ordem"><option value="">Relevância</option><option value="novos"' + (f.ordem === 'novos' ? ' selected' : '') + '>Novidades</option>' +
          (SHOW ? '<option value="menor"' + (f.ordem === 'menor' ? ' selected' : '') + '>Menor preço</option><option value="maior"' + (f.ordem === 'maior' ? ' selected' : '') + '>Maior preço</option>' : '') + '</select></label>' +
        '<div class="ex-toggles">' + (OFFERS.length ? tog('oferta', 'Em oferta') : '') + tog('disp', 'Disponíveis') + tog('novos', 'Novidades') + '</div></div>') +
      (applied.length && !favorites ? '<div class="applied" aria-label="Filtros aplicados">' + applied.map(function (x) { return '<button type="button" class="chip on" data-rm="' + x[0] + '" aria-label="Remover filtro ' + esc(x[1]) + '">' + esc(x[1]) + ' <span aria-hidden="true">×</span></button>'; }).join('') + '<a class="link" href="#explorar">Limpar tudo</a></div>' : '') +
      (list.length ? '<div class="custom-grid ex-grid">' + list.map(function (p) { return card(p); }).join('') + '</div>'
        : '<div class="empty"><h3>' + (favorites ? 'Nenhum favorito ainda.' : 'Nada encontrado com esses filtros.') + '</h3><p>' + (favorites ? 'Toque no coração de um produto para guardar aqui. Fica salvo neste aparelho' + (LOGGED ? ' e na sua conta' : '') + '.' : 'Tente tirar um filtro ou diga o que procura que respondemos com disponibilidade.') + '</p>' +
          '<p class="cta"><a class="btn" href="#explorar">Ver todos os produtos</a><a class="btn ghost" target="_blank" rel="noopener" href="' + wa('Olá! Vim pelo site da ' + S.name + ' e procuro: ' + (f.q || title)) + '">Perguntar no WhatsApp</a></p></div>') +
      '</div>';
    document.title = title + ' — ' + S.name;
    var root = $('#product');
    $$('select[data-f]', root).forEach(function (x) { x.addEventListener('change', function () { var g = Object.assign({}, f); g[x.dataset.f] = x.value; location.hash = toHash(g); }); });
    $$('[data-t]', root).forEach(function (x) { x.addEventListener('click', function () { var g = Object.assign({}, f); g[x.dataset.t] = g[x.dataset.t] ? '' : '1'; location.hash = toHash(g); }); });
    $$('[data-rm]', root).forEach(function (x) { x.addEventListener('click', function () { var g = Object.assign({}, f); g[x.dataset.rm] = ''; location.hash = toHash(g); }); });
  }

  /* ---------- rodapé e botão flutuante ---------- */
  function renderFooter() {
    // Conteúdo e aparência vêm do editor (Meu site › Rodapé); sem personalização, o rodapé de sempre.
    // Fixos: política de privacidade, trocas e garantia, dados legais e a assinatura de quem fez o site.
    var I = window.AcantoInstitutional, f = SET.footer || I.footerDefault(), cats = liveCats(), name = f.name || S.name;
    var link = function (href, label, ext, cls) { return href ? '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + label + '</a>' : ''; };
    function footHref(l) {
      if (!l) return null;
      if (l.kind === 'url') return /^https:\/\//i.test(l.url || '') ? [l.url, true] : null;
      if (l.kind === 'category' && !cats.some(function (c) { return c.id === l.id; })) return null;
      if (l.kind === 'product' && !byId(l.id)) return null;
      return [linkHref(l), l.kind === 'whatsapp'];
    }
    var info = [f.location, f.address, f.hours, f.delivery, f.warranty].filter(Boolean);
    var cols = ['<div class="foot-brand">' + (f.showLogo ? '<a class="logo" href="#inicio" aria-label="' + esc(S.name) + ', início">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></a>' : '<p class="foot-name">' + esc(name) + '</p>') +
      (f.description ? '<p class="foot-desc">' + esc(f.description) + '</p>' : '') + (info.length ? '<p>' + info.map(esc).join('<br>') + '</p>' : '') + '</div>'];
    if (f.showCategories) cols.push('<div><h4>' + esc(f.shopTitle || 'Comprar') + '</h4>' + (cats.length ? cats.filter(function (c) { return !c.parentId; }).map(function (c) { return link(categoryHref(c.id), esc(c.name)); }).join('') : link('#s-catalogo', 'Catálogo')) + link('#favoritos', 'Favoritos') + '</div>');
    (f.columns || []).forEach(function (c) {
      var items = c.links.map(function (x) { var r = footHref(x.link); return r ? link(r[0], esc(x.label), r[1]) : ''; }).join('');
      if (items) cols.push('<div><h4>' + esc(c.title) + '</h4>' + items + '</div>');
    });
    var socials = (f.socials || []).filter(function (x) { return I.SOCIAL[x.network] && /^https:\/\//i.test(x.url); }).map(function (x) { return link(x.url, I.svg(I.SOCIAL[x.network][1]) + '<span>' + I.SOCIAL[x.network][0] + '</span>', true, 'foot-social'); }).join('');
    cols.push('<div><h4>' + esc(f.contactTitle || 'Atendimento') + '</h4>' + (f.whatsapp ? link(wa('Olá! Vim pelo site da ' + S.name + '.'), 'WhatsApp', true) : '') + socials +
      (f.email ? link('mailto:' + f.email, esc(f.email)) : '') + link('/privacidade', 'Política de privacidade') + link('/trocas.html', 'Trocas e garantia') + '</div>');
    var n = f.columnsLayout === 'auto' ? cols.length : +f.columnsLayout;
    var foot = $('#footer');
    foot.className = 'foot-bg-' + (f.background || 'none') + (f.align === 'center' ? ' foot-center' : '') + (f.divider === false ? ' no-divider' : '');
    foot.innerHTML = '<div class="wrap foot cols-' + Math.max(2, Math.min(n, 5)) + '">' + cols.join('') + '</div>' +
      '<div class="wrap legal"><p>' + [S.razaoSocial || name, S.cnpj ? 'CNPJ ' + S.cnpj : '', S.city].filter(Boolean).map(esc).join(' · ') + '</p>' +
      (f.legal ? '<p>' + esc(f.legal) + '</p>' : '') +
      '<p>' + esc(f.copyright || ('© ' + new Date().getFullYear() + ' ' + name)) + '</p>' +
      '<p class="dev-sign">Design &amp; Development by <b>thiaguinbe</b></p></div>';
    var f = $('#wa-float');
    f.href = wa('Olá! Vim pelo site da ' + S.name + ' e gostaria de atendimento.');
    f.innerHTML = WA_ICON;
  }

  /* ---------- rotas (#inicio, #p-id, #c-categoria, #s-secao) ---------- */
  var HOME_TITLE = (document.querySelector('meta[name="acanto-home-title"]') || {}).content || document.title, lastRoute = '';
  var PATH_RE = /^\/(produtos|categorias|marcas)\/([a-z0-9-]{1,80})\/?$/;
  // Endereço real → rota interna. /produtos/x = #p-x; /categorias/x e /marcas/x = vitrine filtrada.
  function pathRoute() {
    var m = location.pathname.match(PATH_RE); if (!m) return '';
    if (m[1] === 'produtos') return '#p-' + m[2];
    if (m[1] === 'categorias') return '#explorar?cat=' + m[2];
    var b = PRODUCTS.map(function (p) { return p.brand; }).filter(function (x) { return x && slugify(x) === m[2]; })[0];
    return '#explorar?marca=' + encodeURIComponent(b || m[2]);
  }
  function route() {
    var raw = location.hash;
    if (raw === '#main') return; // "Pular para o conteúdo": o navegador cuida do foco
    // Navegação por # a partir de uma página com endereço próprio volta para a raiz (endereço coerente para compartilhar).
    if (!PREVIEW && raw && !/^#p-/.test(raw) && location.pathname !== '/') history.replaceState(null, '', '/' + raw);
    var h = raw || pathRoute() || '#inicio', m = h.match(/^#p-([\w-]+)/), ex = /^#explorar(\?|$)/.test(h), fav = h === '#favoritos', home = $('#home'), prod = $('#product');
    if (m || ex || fav) {
      if (STATE === 'loading') return; // o catálogo chama route() de novo ao chegar
      if (m) {
        var p = byId(m[1]);
        if (p) {
          if (state.id !== p.id) {
            state = { id: p.id, color: firstFree(p.colors, p.colorsOut), opts: p.options.map(function (o) { return firstFree(o.values, o.soldOut); }), view: -1, media: null, qty: 1, pay: '' };
            // Troca de modelo: leva só o que existe no novo produto (cor e opções com o mesmo nome, pagamento, quantidade).
            if (carry && carry.from !== p.id) {
              var ci = p.colors.map(function (c) { return norm(c[0]); }).indexOf(norm(carry.color));
              if (carry.color && ci > -1 && (p.colorsOut || []).indexOf(ci) < 0) state.color = ci;
              p.options.forEach(function (o, oi) { var want = carry.opts[norm(o.label)]; if (!want) return; var vi = o.values.map(function (v) { return norm(v[0]); }).indexOf(want); if (vi > -1 && (o.soldOut || []).indexOf(vi) < 0) state.opts[oi] = vi; });
              if (payments().some(function (x) { return x.id === carry.pay; })) state.pay = carry.pay;
              state.qty = carry.qty;
            }
            // Cor escolhida na origem (carrossel do topo, acabamentos, Bento, endereço ?cor=): a página abre nela, se existir e não estiver esgotada.
            var fromUrl = PREVIEW ? -1 : colorFromKey(p, new URLSearchParams(location.search).get('cor'));
            var want = pickedColor && pickedColor.id === p.id ? pickedColor.color : fromUrl;
            if (want > -1 && p.colors[want] && (p.colorsOut || []).indexOf(want) < 0) state.color = want;
          }
          pickedColor = null; carry = null;
          renderProduct(p); remember(p.id);
          if (!PREVIEW) syncColorUrl(p);
        } else { state.id = null; renderMissing(); }
      } else { state.id = null; renderExplore(params(h), fav); }
      home.hidden = true; prod.hidden = false; document.body.classList.toggle('on-product', !!m); document.body.classList.toggle('on-page', !m);
      if (lastRoute !== h) { window.scrollTo(0, 0); var t = $('#pdp-title'); if (t && lastRoute.split('?')[0] !== h.split('?')[0]) t.focus({ preventScroll: true }); }
      lastRoute = h; reveal(prod);
      return;
    }
    var wasPage = !prod.hidden;
    if (!PREVIEW && !raw && location.pathname !== '/' && !PATH_RE.test(location.pathname)) history.replaceState(null, '', '/');
    state.id = null; prod.hidden = true; home.hidden = false; document.body.classList.remove('on-product'); document.body.classList.remove('on-page');
    document.title = HOME_TITLE; lastRoute = h;
    var c = h.match(/^#c-([\w-]+)/), s = h.match(/^#s-([\w-]+)/);
    var target = c ? (document.getElementById('cat-' + c[1]) || document.getElementById('catalogo')) : s ? document.getElementById(s[1]) : h === '#inicio' ? null : document.getElementById(h.slice(1));
    if (target) target.scrollIntoView({ behavior: reduced || wasPage ? 'auto' : 'smooth', block: 'start' });
    else if (h === '#inicio' || wasPage) window.scrollTo(0, 0);
  }

  /* ---------- movimento: revelar imagens ao rolar (texto, preço e botões ficam parados) ---------- */
  var revealIO = null;
  function motionPreset() { return reduced ? 'off' : (SET.motion || 'fluid'); }
  /** Fundo das fotos de produto escolhido no editor (vale na loja toda; prateleiras podem ter o seu). */
  function applyStage() {
    var S = window.AcantoSections, cfg = SET.photoStage || null;
    if (S && S.applyStage) S.applyStage(document.documentElement, cfg);
  }
  function applyMotion() {
    applyStage();
    var m = motionPreset(), root = document.documentElement;
    ['off', 'subtle', 'fluid', 'cinematic'].forEach(function (k) { root.classList.toggle('motion-' + k, k === m); });
    if (m === 'off' || !('IntersectionObserver' in window)) { if (revealIO) revealIO.disconnect(); revealIO = null; $$('.rv').forEach(function (e) { e.classList.add('in'); }); return; }
    if (!revealIO) revealIO = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); revealIO.unobserve(x.target); } }); }, { rootMargin: '0px 0px 8% 0px' }); // começa um pouco antes de entrar na tela: ninguém espera o efeito para ver o produto
  }
  function reveal(root) {
    var vh = window.innerHeight;
    $$('.card-img, .bc-image, .gal-item, .spot-stage, .bc-banner, .tile, .quote', root).forEach(function (e) {
      if (e.classList.contains('rv')) return;
      // Já visível ao chegar: aparece na hora, sem esperar animação.
      if (!revealIO || e.getBoundingClientRect().top < vh) { e.classList.add('rv', 'in'); return; }
      e.classList.add('rv'); revealIO.observe(e);
    });
  }

  /* ---------- chegada do catálogo ---------- */
  function applyData(d) {
    STATE = d.ok ? 'ok' : 'error';
    CATS = d.categories; PRODUCTS = d.products; SHOW = d.showPrices === true; S.showPrices = SHOW;
    PROMOS = Array.isArray(d.promotions) ? d.promotions : []; SECTIONS = Array.isArray(d.sections) ? d.sections : []; SERVER_OFFSET = (d.serverTime || Date.now()) - Date.now();
    SERVER_OFFERS = OFFERS = Array.isArray(d.offers) ? d.offers : [];
    if (d.settings) SET = d.settings;
    previewOffers();
    window.CATEGORIES = CATS; window.PRODUCTS = PRODUCTS;
    window.AcantoContent = d.blocks; window.AcantoServerTime = d.serverTime;
    applyMotion(); applyIdentity(); renderHero(); renderInstitutional();
    renderLinks(); renderCarousel(); renderCats(); renderCatalog(); renderFooter(); paintFavs();
    var custom = $('#custom-content'); custom.replaceChildren(); $('#announce').replaceChildren();
    window.AcantoBlocks.render(custom, PRODUCTS, card, { show: SHOW, announce: $('#announce'), init: initTracks, art: art, byId: byId });
    renderBuilder(); scheduleRefresh(d);
    route(); reveal(document);
    window.AcantoAuth.resume();
    window.dispatchEvent(new CustomEvent('acanto:settings', { detail: SET }));
  }
  // Rascunho das prateleiras (pré-visualização do painel): desconto calculado aqui com as mesmas regras do servidor.
  function previewOffers() {
    if (!window.ACANTO_PREVIEW || !window.AcantoPricing.shelfOffers) return;
    var pub = PRODUCTS.map(function (p) { var c = centsOf(p); return { id: p.id, priceCents: priced(p) ? c.priceCents : 0, options: c.options, cat: p.cat, brand: p.brand, cond: p.cond, available: p.available, publishedAt: p.publishedAt }; });
    OFFERS = SERVER_OFFERS.filter(function (o) { return o.kind !== 'shelf'; }).concat(window.AcantoPricing.shelfOffers(SECTIONS, pub, CATS, payments(), Date.now() + SERVER_OFFSET).map(function (o) { if (o.condition !== 'custom') o.conditionLabel = o.condition ? 'no ' + payLabel(o.condition) : ''; return o; }));
  }
  // Favoritos da conta: junta os deste aparelho com os da conta assim que a pessoa está logada.
  if (!window.ACANTO_PREVIEW) window.AcantoCatalog.ready.then(function () {
    return fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (me) { if (me && me.user) { LOGGED = true; syncFav({ add: FAVS }); } });
  }).catch(function () {});

  /** "Como comprar" e "Sobre": no espaço escolhido no editor ou, sem espaço, no lugar de sempre (antes de "Antes das dúvidas"). */
  function placeInstitutional(els) {
    var home = $('#slot-final');
    [['howto', els.howto], ['about', els.about]].forEach(function (x) {
      var node = x[1]; if (!node) return;
      var anchor = document.querySelector('[data-inst-anchor="' + x[0] + '"]'), sec = anchor && anchor.closest('section');
      if (anchor) { if (node.parentNode !== anchor) anchor.append(node); node.classList.toggle('wide', !!sec && sec.classList.contains('w-wide')); }
      else if (home) { home.before(node); node.classList.remove('wide'); }
    });
  }
  function placeCatalog(cat) {
    if (!cat) return;
    var anchor = document.querySelector('[data-catalog-anchor]'), home = $('#slot-catalogo');
    if (anchor) { if (cat.parentNode !== anchor) anchor.append(cat); }
    else if (home && cat.nextElementSibling !== home) home.before(cat);
  }
  function renderBuilder() {
    if (!window.AcantoSections) return;
    // O catálogo completo é um só elemento (#catalogo): guardado antes de os espaços serem refeitos e encaixado
    // depois no espaço escolhido no editor; sem esse espaço, volta ao lugar de sempre (antes de "depois do catálogo").
    var catalogEl = $('#catalogo'), instEls = { howto: $('#como-comprar'), about: $('#sobre') };
    window.AcantoSections.render({ slots: { topo: $('#slot-topo'), meio: $('#slot-meio'), catalogo: $('#slot-catalogo'), final: $('#slot-final') }, announce: $('#announce'),
      sections: SECTIONS, promotions: PROMOS, card: card, art: art, photoSrc: shelfPhoto, colorPhoto: photoFor, colorShot: function (p, i) { var c = colorPhoto(p, i); return { src: c.src, note: colorNote(p, i, c.kind) }; }, byId: byId, wa: wa, waIcon: WA_ICON, priceInfo: priceInfo, priceLine: priceLine, offerById: offerById, offset: SERVER_OFFSET, preview: !!window.ACANTO_PREVIEW, edit: !!window.ACANTO_EDIT, init: initTracks,
      products: PRODUCTS, cats: CATS, recentIds: recentIds, navHTML: navHTML, linkHref: linkHref });
    placeCatalog(catalogEl);
    placeInstitutional(instEls); renderInstitutional();
    reveal(document);
    if (window.ACANTO_PREVIEW) window.dispatchEvent(new Event('acanto:rendered'));
  }
  // Quando uma promoção, espaço ou componente termina, o catálogo é recarregado e os preços normais voltam sozinhos.
  var refreshTimer = 0;
  function scheduleRefresh() {
    clearTimeout(refreshTimer); if (window.ACANTO_PREVIEW) return;
    var now = Date.now() + SERVER_OFFSET, next = Infinity;
    function consider(iso) { var t = iso ? Date.parse(iso) : NaN; if (t > now && t < next) next = t; }
    PROMOS.forEach(function (p) { consider(p.endsAt); }); OFFERS.forEach(function (o) { consider(o.endsAt); consider(o.startsAt); });
    SECTIONS.forEach(function (s) { consider(s.endsAt); s.components.forEach(function (c) { consider(c.endsAt); consider(c.startsAt); }); });
    if (next - now < 2147483000) refreshTimer = setTimeout(function () { window.dispatchEvent(new Event('acanto:refresh')); }, next - now + 1000);
  }
  // Pré-visualização do painel: recebe o rascunho e redesenha com os mesmos componentes da página pública.
  window.addEventListener('acanto:preview', function (e) {
    var d = e.detail || {};
    if (Array.isArray(d.sections)) SECTIONS = d.sections;
    if (Array.isArray(d.promotions)) PROMOS = d.promotions;
    if (d.settings) { SET = Object.assign({}, SET, d.settings); applyMotion(); applyIdentity(); renderHero(); renderCats(); renderInstitutional(); renderCarousel(); renderFooter(); }
    if (d.product && /^[a-z0-9-]{1,80}$/.test(d.product.id || '')) { PRODUCTS = PRODUCTS.filter(function (x) { return x.id !== d.product.id; }).concat([d.product]); window.PRODUCTS = PRODUCTS; state.id = null; if (location.hash !== '#p-' + d.product.id) history.replaceState(null, '', '#p-' + d.product.id); }
    if (Array.isArray(d.offers)) SERVER_OFFERS = SERVER_OFFERS.filter(function (o) { return !d.offers.some(function (x) { return x.id === o.id; }); }).concat(d.offers);
    if (Array.isArray(d.sections) || Array.isArray(d.offers)) previewOffers();
    renderBuilder(); renderCatalog(); if (d.product || (d.settings && !$('#product').hidden)) route(); // página aberta na prévia acompanha as mudanças
    if (d.focus) { var t = document.getElementById(d.focus); if (t) t.scrollIntoView({ block: 'start' }); }
  });

  renderHeader(); renderHome(); renderFooter();
  attachSearch($('#hero-q'), $('#hero-results'));
  // Pesquisa do topo: no celular o texto de exemplo longo não cabe; usa uma frase curta (a busca é a mesma).
  (function () {
    var q = $('#hero-q'); if (!q || !window.matchMedia) return;
    var full = q.getAttribute('placeholder'), mq = window.matchMedia('(max-width: 560px)');
    function fit() { q.setAttribute('placeholder', mq.matches ? 'Qual produto você procura?' : full); }
    fit(); if (mq.addEventListener) mq.addEventListener('change', fit); else if (mq.addListener) mq.addListener(fit);
  })();
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);
  // Cor escolhida antes de abrir o produto (data-pick-color="id:índice"), lida pela rota do produto.
  var pickedColor = null;
  /* Origem da visita ao produto: ao abrir um produto a partir de uma prateleira com fundo ou fotos próprios, a
     página dele mostra as fotos do mesmo jeito (fundo, tratamento, versão escolhida). Fica só nesta aba
     (sessionStorage), sobrevive ao recarregar e some ao chegar pelo Google, link compartilhado, favoritos ou
     qualquer outro link sem prateleira. Nada é gravado no produto nem nas outras prateleiras. */
  var ORIGIN_KEY = 'acanto:origem', PRODUCT_LINK = /(?:^|\/)produtos\/([a-z0-9-]{1,80})\/?$|^#p-([a-z0-9-]{1,80})$/;
  function readOrigin() { try { var o = JSON.parse(sessionStorage.getItem(ORIGIN_KEY) || 'null'); return o && typeof o.id === 'string' ? o : null; } catch (e) { return null; } }
  function writeOrigin(o) { try { if (o) sessionStorage.setItem(ORIGIN_KEY, JSON.stringify(o)); else sessionStorage.removeItem(ORIGIN_KEY); } catch (e) { /* armazenamento indisponível */ } }
  var ORIGIN_REF = /^(c|l):[A-Za-z0-9_-]{1,80}$/;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('#product .gallery')) return;
    var href = a.getAttribute('href') || '', m = PRODUCT_LINK.exec(href.replace(location.origin, '')); if (!m) return;
    // Guarda só QUAL prateleira (referência); o fundo é sempre lido do que está publicado (resolveOrigin).
    var o = a.closest('[data-origin]'), ref = o && ORIGIN_REF.test(o.dataset.origin) ? o.dataset.origin : '';
    writeOrigin(ref ? { id: m[1] || m[2], ref: ref } : null);
  }, true);
  /* Prateleira de origem → fundo e fotos dela, procurados na configuração publicada (ou na prévia do editor).
     Referência que não existe mais, ou sem nada próprio, = sem herança. */
  function resolveOrigin(ref) {
    if (!ORIGIN_REF.test(ref || '')) return null;
    var kind = ref.charAt(0), key = ref.slice(2), found = null;
    (SECTIONS || []).forEach(function (sec) { (sec.components || []).forEach(function (c) {
      if (found) return;
      if (kind === 'c' && c.id === key && (c.type === 'products' || c.type === 'featured' || c.type === 'catalog' || c.type === 'bento')) found = { stage: c.photoBg || null, photo: c.photo || null };
      if (kind === 'l' && c.type === 'catalog') { var l = (c.looks || []).filter(function (x) { return x.cat === key; })[0]; if (l) found = { stage: l.photoBg || null, photo: l.photo || null }; }
    }); });
    return found;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-pick-color]'); if (!a) return;
    var m = /^([a-z0-9-]{1,80}):(\d{1,2})$/.exec(a.dataset.pickColor || ''); pickedColor = m ? { id: m[1], color: +m[2] } : null;
    // O endereço leva a cor também (abrir em nova aba, recarregar ou compartilhar mantém a escolha).
    var p = m && byId(m[1]);
    if (p && !PREVIEW && p.colors[+m[2]] && /^\/produtos\/[a-z0-9-]+$/.test(a.getAttribute('href') || '')) a.setAttribute('href', '/produtos/' + p.id + '?cor=' + encodeURIComponent(colorKey(p, +m[2])));
  }, true);
  // Troca de modelo pela página do produto: guarda a escolha atual para levar o que for compatível.
  var carry = null;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#product .models a.opt'), p = a && byId(state.id); if (!p) return;
    var o = {}; p.options.forEach(function (op, i) { var v = op.values[state.opts[i] || 0]; if (v) o[norm(op.label)] = norm(v[0]); });
    carry = { from: p.id, color: (p.colors[state.color] || [])[0] || '', opts: o, pay: state.pay, qty: state.qty };
  }, true);
  // Links internos com endereço real abrem sem recarregar a página; links com # a partir de /produtos voltam à raiz.
  if (!PREVIEW) document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var href = a.getAttribute('href'), u; try { u = new URL(href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    if (href.charAt(0) === '#') { if (location.pathname === '/' || href === '#main') return; e.preventDefault(); history.pushState(null, '', '/' + href); route(); return; }
    if (!PATH_RE.test(u.pathname) && u.pathname !== '/') return;
    e.preventDefault();
    if (u.pathname + u.search + u.hash !== location.pathname + location.search + location.hash) history.pushState(null, '', u.pathname + u.search + u.hash);
    route();
  });
  window.addEventListener('acanto:refresh', function () { window.AcantoCatalog.load().then(applyData); });
  route();
  window.restoreAcantoSelection = function (sel) {
    var product = byId(sel.id); if (!product) return;
    state = { id: product.id, color: product.colors[sel.color] ? sel.color : 0, opts: product.options.map(function (o, i) { return o.values[sel.opts[i]] ? sel.opts[i] : 0; }), view: -1, media: null,
      qty: sel.qty >= 1 && sel.qty <= 10 ? sel.qty : 1, pay: payments().some(function (x) { return x.id === sel.payment; }) ? sel.payment : '' };
    if (location.hash !== '#p-' + product.id) { history.replaceState(null, '', '#p-' + product.id); }
    route();
  };
  window.AcantoCatalog.ready.then(applyData);
})();
