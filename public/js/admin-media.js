/* Biblioteca de mídias do painel, em um componente só, usado no seletor de imagens (prateleiras, produtos,
   heros, vitrines, carrossel) e na tela Fotos e vídeos.
   - grade ou lista, miniaturas inteiras (object-fit: contain) sobre fundo de teste para transparência;
   - busca por nome, produto e cor; filtros por produto, categoria, variante e tipo (original, sem fundo,
     refinada); versões da mesma foto agrupadas; uso de cada imagem antes de trocar ou excluir;
   - seleção múltipla que sobrevive a filtros, páginas e troca de visualização;
   - refinamento de bordas retroativo (uma, várias ou em lote), comparação antes e depois e restauração
     de versões. Quem decide e grava é sempre o servidor; aqui só se mostra e pede confirmação.
   Nada de HTML montado como texto: tudo é criado com elementos e textContent. */
(function () {
  'use strict';
  var A = function () { return window.AcantoAdmin; };
  function h(tag, attrs, kids) { return A().h(tag, attrs, kids); }
  /** replaceChildren sem nós vazios (null viraria o texto "null"). */
  function fill(el) { el.replaceChildren.apply(el, [].slice.call(arguments, 1).filter(function (x) { return x !== null && x !== undefined && x !== false && x !== ''; })); }
  function toast(m, k) { return A().toast(m, k); }
  function api(u, b) { return A().api(u, b); }

  var ICONS = {
    search: 'M8.5 3.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12.2 12.2L16.5 16.5',
    zoom: 'M8.5 3.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12.2 12.2L16.5 16.5M8.5 6.5v4M6.5 8.5h4',
    check: 'M4.5 10.5l3.5 3.5 7.5-8',
    left: 'M12.5 4.5L7 10l5.5 5.5', right: 'M7.5 4.5L13 10l-5.5 5.5',
    layers: 'M10 3l7 3.5-7 3.5-7-3.5zM3 10l7 3.5 7-3.5M3 13.5L10 17l7-3.5',
    close: 'M5 5l10 10M15 5L5 15', trash: 'M4 6h12M8 6V4h4v2M5.5 6l1 10.5h7l1-10.5',
    star: 'M10 3l2.1 4.4 4.8.6-3.5 3.3.9 4.7L10 13.8 5.7 16l.9-4.7L3.1 8l4.8-.6z'
  };
  function ico(name, label) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'ico');
    if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[name]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.7'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.append(p); return s;
  }

  /* ---------- preferências de visualização (só neste navegador) ---------- */
  var PREF_KEY = 'acanto:biblioteca';
  function prefs() { try { var v = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function savePref(k, v) { try { var p = prefs(); p[k] = v; localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (e) { /* armazenamento indisponível */ } }
  var BACKS = [['light', 'Xadrez claro'], ['dark', 'Xadrez escuro'], ['white', 'Branco'], ['shelf', 'Grafite']];

  /* ---------- dados de cada mídia ---------- */
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function bytes(n) { return n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB'; }
  function when(d) { return A().when(d); }
  function typeOf(m) { return m.kind === 'video' ? 'video' : m.refined ? 'refined' : m.edited ? 'cut' : 'orig'; }
  var TYPE_LABEL = { orig: 'Original', cut: 'Sem fundo', refined: 'Refinada', video: 'Vídeo' };
  function titleOf(m) {
    if (m.name) return m.name;
    var p = (m.products || [])[0];
    if (p && p.name) return p.name + (m.edited ? ' · sem fundo' : '');
    return (m.kind === 'video' ? 'Vídeo' : 'Foto') + ' de ' + when(m.createdAt);
  }
  /** Endereço da miniatura: a revisão atual (o navegador nunca mostra uma versão antiga do cache). */
  function srcOf(m) { return m.url + (m.updatedAt ? '?v=' + Date.parse(m.updatedAt) : ''); }
  function blockRefs(m) { return (m.refs || []).filter(function (r) { return r.block; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function hay(m) { return norm([titleOf(m), m.name, (m.products || []).map(function (p) { return p.name; }).join(' '), (m.colors || []).join(' '), (m.refs || []).map(function (r) { return r.label; }).join(' '), TYPE_LABEL[typeOf(m)]].join(' ')); }
  function catName(id) { var c = (A().data.categories || []).filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }

  /* ---------- uso (onde a imagem aparece) ---------- */
  function usage(m, cls) {
    var block = blockRefs(m), info = (m.refs || []).filter(function (r) { return !r.block; });
    var label = block.length ? 'Em uso · ' + plural(block.length, 'lugar', 'lugares') : m.auto ? 'Automática em prateleiras' : info.length ? 'Só no histórico' : 'Sem uso';
    if (!(m.refs || []).length) return h('span', { class: 'mb-use none ' + (cls || ''), text: label });
    return h('details', { class: 'mb-use ' + (block.length ? 'used ' : m.auto ? 'auto ' : '') + (cls || '') }, [h('summary', { text: label }),
      h('ul', {}, block.concat(info).map(function (r) { return h('li', { class: r.block ? '' : 'muted', text: r.label }); }))]);
  }
  function badges(m, current) {
    var t = typeOf(m), out = [h('span', { class: 'mb-badge t-' + t, text: TYPE_LABEL[t] })];
    if (m.rev) out.push(h('span', { class: 'mb-badge', title: 'Revisão em uso; as anteriores ficam guardadas', text: 'v' + (m.rev + 1) }));
    if (m.approved) out.push(h('span', { class: 'mb-badge t-ok', title: 'Aprovada: o refinamento em lote não mexe nela' }, [ico('star'), 'Aprovada']));
    if (m.independent) out.push(h('span', { class: 'mb-badge', title: 'Imagem independente: só aparece onde for escolhida', text: 'Independente' }));
    if (current) out.push(h('span', { class: 'mb-badge t-cur', text: 'Na composição' }));
    return h('span', { class: 'mb-badges' }, out);
  }

  /* ================================================================ navegador da biblioteca */
  var TYPES = [['all', 'Todas'], ['orig', 'Originais'], ['cut', 'Sem fundo'], ['refined', 'Refinadas'], ['used', 'Em uso'], ['unused', 'Sem uso'], ['approved', 'Aprovadas']];
  var SORTS = [['new', 'Mais recentes'], ['old', 'Mais antigas'], ['name', 'Nome (A–Z)'], ['used', 'Mais usadas'], ['big', 'Maiores primeiro'], ['small', 'Menores primeiro']];
  var PAGE = 48;
  /**
   * o.items(): lista atual · o.kind: 'image' | 'video' | 'both' · o.mode: 'pick' | 'manage' · o.multiple
   * o.selected: { url: true } (persistente) · o.order: urls na ordem da escolha · o.current: urls já na composição
   * o.onActivate(m) (escolha única) · o.onChange() · o.actions(m): botões do cartão · o.extraTypes: filtros a mais
   * o.preset: { product, type } · o.groupHead(key, list): cabeçalho de grupo de duplicidade
   */
  function browser(o) {
    var P = prefs();
    var st = { q: '', type: (o.preset && o.preset.type) || 'all', product: (o.preset && o.preset.product) || '', cat: '', color: '', sort: P.sort || 'new', view: P.view === 'list' ? 'list' : 'grid',
      size: Math.min(240, Math.max(96, +P.size || 176)), bg: BACKS.some(function (b) { return b[0] === P.bg; }) ? P.bg : 'light', group: P.group !== false, onlySel: false, shown: PAGE };
    var sel = o.selected || {}, order = o.order || [], current = o.current || [];
    var manage = o.mode === 'manage', multi = manage || !!o.multiple;
    var types = TYPES.concat(o.extraTypes || []).filter(function (t) { return o.kind === 'both' || t[0] !== 'video' || o.kind === 'video'; });
    if (o.kind === 'video') types = [['all', 'Todos'], ['used', 'Em uso'], ['unused', 'Sem uso']];

    var root = h('div', { class: 'mb' });
    var search = h('input', { type: 'search', class: 'mb-search', placeholder: 'Buscar por nome, produto ou cor', 'aria-label': 'Buscar na biblioteca', autocomplete: 'off' });
    var sortSel = h('select', { 'aria-label': 'Ordenar' }, SORTS.map(function (s) { return h('option', { value: s[0], text: s[1], selected: s[0] === st.sort }); }));
    var viewSeg = h('div', { class: 'segment mb-view', role: 'radiogroup', 'aria-label': 'Visualização' });
    var uid = 'mb' + Math.random().toString(36).slice(2, 7);
    [['grid', 'Grade'], ['list', 'Lista']].forEach(function (v) {
      var id = uid + v[0], r = h('input', { type: 'radio', name: uid + 'view', id: id, class: 'sr-only', checked: st.view === v[0] });
      r.addEventListener('change', function () { st.view = v[0]; savePref('view', v[0]); draw(); });
      viewSeg.append(r, h('label', { for: id, text: v[1] }));
    });
    var size = h('input', { type: 'range', min: '96', max: '240', step: '8', value: String(st.size), 'aria-label': 'Tamanho das miniaturas' });
    var sizeBox = h('label', { class: 'mb-size' }, [h('span', { text: 'Tamanho' }), size]);
    var bgSel = h('select', { 'aria-label': 'Fundo das miniaturas' }, BACKS.map(function (b) { return h('option', { value: b[0], text: 'Fundo: ' + b[1], selected: b[0] === st.bg }); }));
    var chips = h('div', { class: 'chips-row mb-types', role: 'group', 'aria-label': 'Tipo' });
    var prodSel = h('select', { 'aria-label': 'Filtrar por produto' }), catSel = h('select', { 'aria-label': 'Filtrar por categoria' }), colorSel = h('select', { 'aria-label': 'Filtrar por variante' });
    var groupT = A().toggle('Agrupar versões', st.group, null);
    var clearF = h('button', { type: 'button', class: 'link-btn', text: 'Limpar filtros', onclick: function () { st.q = ''; search.value = ''; st.type = 'all'; st.product = st.cat = st.color = ''; st.onlySel = false; st.shown = PAGE; draw(); } });
    var selInfo = h('span', { class: 'mb-sel-n', 'aria-live': 'polite' });
    var selAll = h('button', { type: 'button', class: 'link-btn' }), selNone = h('button', { type: 'button', class: 'link-btn', text: 'Desmarcar todas' });
    var onlySelT = h('button', { type: 'button', class: 'chip-a small', 'aria-pressed': 'false', text: 'Só selecionadas' });
    var count = h('p', { class: 'mb-count muted small', 'aria-live': 'polite' });
    var list = h('div', { class: 'mb-items', role: 'list' });
    var more = h('button', { type: 'button', class: 'btn ghost mb-more-btn', text: 'Carregar mais' });
    var sentinel = h('div', { class: 'mb-sentinel', 'aria-hidden': 'true' });

    search.addEventListener('input', function () { st.q = search.value; st.shown = PAGE; draw(); });
    sortSel.addEventListener('change', function () { st.sort = sortSel.value; savePref('sort', st.sort); draw(); });
    size.addEventListener('input', function () { st.size = +size.value; list.style.setProperty('--mb-size', st.size + 'px'); });
    size.addEventListener('change', function () { savePref('size', st.size); draw(); });
    bgSel.addEventListener('change', function () { st.bg = bgSel.value; savePref('bg', st.bg); list.dataset.bg = st.bg; });
    [[prodSel, 'product'], [catSel, 'cat'], [colorSel, 'color']].forEach(function (x) { x[0].addEventListener('change', function () { st[x[1]] = x[0].value; st.shown = PAGE; draw(); }); });
    groupT.input.addEventListener('change', function () { st.group = groupT.input.checked; savePref('group', st.group); draw(); });
    selAll.addEventListener('click', function () { units().forEach(function (u) { u.members.forEach(function (m) { if (!sel[m.url]) { sel[m.url] = true; order.push(m.url); } }); }); changed(); });
    selNone.addEventListener('click', function () { Object.keys(sel).forEach(function (k) { delete sel[k]; }); order.length = 0; st.onlySel = false; changed(); });
    onlySelT.addEventListener('click', function () { st.onlySel = !st.onlySel; st.shown = PAGE; draw(); });
    more.addEventListener('click', function () { st.shown += PAGE; draw(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting && !more.hidden && root.isConnected) { st.shown += PAGE; draw(); } }, { rootMargin: '400px' }).observe(sentinel);

    function all() { return (o.items() || []).filter(function (m) { var k = m.kind || 'image'; return o.kind === 'both' || k === (o.kind || 'image'); }); }
    function match(m, skip) {
      var t = st.type;
      if (skip !== 'type' && t !== 'all' && !((t === 'orig' && m.kind !== 'video' && !m.edited) || (t === 'cut' && m.edited && !m.refined) || (t === 'refined' && m.refined) || (t === 'video' && m.kind === 'video') ||
        (t === 'used' && m.used) || (t === 'unused' && !m.used) || (t === 'approved' && m.approved) || (t === 'dup' && m.dupKey))) return false;
      if (st.product && !(m.products || []).some(function (p) { return p.id === st.product; })) return false;
      if (st.cat && !(m.products || []).some(function (p) { return p.cat === st.cat; })) return false;
      if (st.color && (m.colors || []).indexOf(st.color) < 0) return false;
      if (st.onlySel && !sel[m.url]) return false;
      if (st.q) { var s = hay(m); if (!norm(st.q).split(/\s+/).filter(Boolean).every(function (w) { return s.indexOf(w) > -1; })) return false; }
      return true;
    }
    function cmp(a, b) {
      var t = function (m) { return Date.parse(m.updatedAt || m.createdAt) || 0; };
      switch (st.sort) {
        case 'old': return t(a) - t(b);
        case 'name': return titleOf(a).localeCompare(titleOf(b), 'pt-BR');
        case 'used': return blockRefs(b).length - blockRefs(a).length || t(b) - t(a);
        case 'big': return (b.size || 0) - (a.size || 0);
        case 'small': return (a.size || 0) - (b.size || 0);
        default: return t(b) - t(a);
      }
    }
    /** Unidades exibidas: cada mídia sozinha ou um grupo (versões da mesma original / arquivos idênticos). */
    function units() {
      var l = all().filter(function (m) { return match(m); }).sort(cmp);
      if (st.type === 'dup') {
        var g = {}, out = [];
        l.forEach(function (m) { if (!g[m.dupKey]) { g[m.dupKey] = { key: m.dupKey, dup: true, members: [] }; out.push(g[m.dupKey]); } g[m.dupKey].members.push(m); });
        return out;
      }
      if (!st.group || o.kind === 'video') return l.map(function (m) { return { key: m.url, members: [m] }; });
      var by = {}, res = [];
      l.forEach(function (m) {
        var k = m.source || m.url;
        if (!by[k]) { by[k] = { key: k, members: [] }; res.push(by[k]); }
        by[k].members.push(m);
      });
      // Dentro do grupo: a original primeiro, depois as versões mais recentes.
      res.forEach(function (u) { u.members.sort(function (a, b) { return (a.url === u.key ? -1 : 0) - (b.url === u.key ? -1 : 0) || cmp(a, b); }); });
      return res;
    }
    function toggleSel(m) {
      if (sel[m.url]) { delete sel[m.url]; var i = order.indexOf(m.url); if (i > -1) order.splice(i, 1); }
      else { sel[m.url] = true; order.push(m.url); }
      changed();
    }
    function changed() { draw(); if (o.onChange) o.onChange(); }

    function thumb(m, big) {
      var v = m.kind === 'video';
      return h('span', { class: 'mb-pic' + (big ? ' big' : '') }, [v ? h('video', { src: m.url, preload: 'metadata', muted: true, playsinline: true }) : h('img', { src: srcOf(m), alt: '', loading: 'lazy', decoding: 'async' })]);
    }
    function card(m, inGroup) {
      var on = !!sel[m.url], cur = current.indexOf(m.url) > -1, title = titleOf(m);
      var pickBtn = h('button', { type: 'button', class: 'mb-hit', 'aria-pressed': multi ? String(on) : null, 'aria-label': (multi ? (on ? 'Desmarcar ' : 'Selecionar ') : 'Usar ') + title, onclick: function () { if (multi) toggleSel(m); else if (o.onActivate) o.onActivate(m); } },
        [thumb(m), h('span', { class: 'mb-tick', 'aria-hidden': 'true' }, [ico('check')])]);
      var zoom = h('button', { type: 'button', class: 'mb-zoom', 'aria-label': 'Ampliar ' + title, title: 'Ampliar', onclick: function () { lightbox(flat(), m, { mode: o.mode, multiple: multi, selected: sel, order: order, current: current, onActivate: !multi ? o.onActivate : null, onChange: changed, onVersions: o.onVersions }); } }, [ico('zoom')]);
      var meta = h('div', { class: 'mb-meta' }, [badges(m, cur), h('b', { class: 'mb-name', title: title, text: title }),
        h('small', { class: 'muted', text: [m.size ? bytes(m.size) : '', when(m.createdAt)].filter(Boolean).join(' · ') }), usage(m)]);
      var acts = manage && o.actions ? h('div', { class: 'mb-acts' }, o.actions(m)) : null;
      return h('div', { class: 'mb-card' + (on ? ' on' : '') + (cur ? ' cur' : '') + (inGroup ? ' in-group' : ''), role: 'listitem', 'data-url': m.url }, [pickBtn, zoom, meta, acts]);
    }
    var lastUnits = [];
    /** Quantas colunas cabem na grade agora (um grupo ocupa só as colunas das suas versões). */
    function cols() { var w = list.clientWidth || (root.clientWidth || 900); if (w < 560) return 2; return Math.max(1, Math.floor((w + 12) / (st.size + 12))); }
    var lastCols = 0;
    if ('ResizeObserver' in window) new ResizeObserver(function () { var c = cols(); if (c !== lastCols && lastCols) draw(); lastCols = c; }).observe(list);
    function flat() { var out = []; lastUnits.forEach(function (u) { u.members.forEach(function (m) { out.push(m); }); }); return out; }
    function options(sel_, list_, value, empty) {
      sel_.replaceChildren(h('option', { value: '', text: empty }));
      list_.forEach(function (x) { sel_.append(h('option', { value: x[0], text: x[1], selected: x[0] === value })); });
      sel_.hidden = !list_.length; sel_.value = value;
    }
    function draw() {
      var items = all(), us = units();
      lastUnits = us;
      // Contagens por tipo, considerando os demais filtros.
      chips.replaceChildren.apply(chips, types.map(function (t) {
        var n = items.filter(function (m) { var keep = st.type; st.type = t[0]; var r = match(m); st.type = keep; return r; }).length;
        return h('button', { type: 'button', class: 'chip-a' + (st.type === t[0] ? ' on' : ''), 'aria-pressed': String(st.type === t[0]), onclick: function () { st.type = t[0]; st.shown = PAGE; draw(); } }, [t[1], h('span', { class: 'chip-n', text: String(n) })]);
      }));
      var prods = {}, cats = {}, colors = {};
      items.forEach(function (m) { (m.products || []).forEach(function (p) { prods[p.id] = p.name || p.id; if (p.cat) cats[p.cat] = catName(p.cat); }); (m.colors || []).forEach(function (c) { colors[c] = c; }); });
      var byName = function (obj) { return Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'pt-BR'); }); };
      options(prodSel, byName(prods), st.product, 'Todos os produtos'); options(catSel, byName(cats), st.cat, 'Todas as categorias'); options(colorSel, byName(colors), st.color, 'Todas as variantes');
      var filtering = st.q || st.type !== 'all' || st.product || st.cat || st.color || st.onlySel;
      clearF.hidden = !filtering;
      var nf = (st.type !== 'all') + !!st.product + !!st.cat + !!st.color;
      fBox.querySelector('.mb-fcount').textContent = nf ? ' · ' + plural(nf, 'filtro ativo', 'filtros ativos') : '';
      sizeBox.hidden = st.view === 'list';
      groupT.el.hidden = o.kind === 'video' || st.type === 'dup';
      // Seleção
      var nSel = Object.keys(sel).length, nShown = 0; us.forEach(function (u) { nShown += u.members.length; });
      selInfo.textContent = plural(nSel, 'selecionada', 'selecionadas');
      selAll.textContent = filtering ? 'Selecionar as ' + nShown + ' do filtro' : 'Selecionar todas (' + nShown + ')';
      selAll.hidden = !multi || !nShown; selNone.hidden = !multi || !nSel; onlySelT.hidden = !multi || !nSel;
      onlySelT.setAttribute('aria-pressed', String(st.onlySel)); onlySelT.classList.toggle('on', st.onlySel);
      selRow.hidden = !multi;
      // Itens
      list.className = 'mb-items mb-' + st.view; list.dataset.bg = st.bg; list.style.setProperty('--mb-size', st.size + 'px');
      list.replaceChildren();
      var visible = us.slice(0, st.shown), shownItems = 0;
      visible.forEach(function (u) {
        shownItems += u.members.length;
        if (u.members.length === 1 && !u.dup) { list.append(card(u.members[0], false)); return; }
        var head = u.dup ? (o.groupHead ? o.groupHead(u.key, u.members) : h('b', { text: plural(u.members.length, 'arquivo idêntico', 'arquivos idênticos') }))
          : h('span', { class: 'mb-group-t' }, [ico('layers'), h('b', { text: titleOf(u.members[0]) }), h('small', { class: 'muted', text: plural(u.members.length, 'versão', 'versões') + ' da mesma foto' })]);
        var span = st.view === 'grid' ? Math.max(1, Math.min(u.members.length, cols())) : 1;
        list.append(h('section', { class: 'mb-group', style: '--span:' + span, role: 'listitem', 'aria-label': u.dup ? 'Arquivos idênticos' : 'Versões de ' + titleOf(u.members[0]) }, [h('div', { class: 'mb-group-head' }, [head]),
          h('div', { class: 'mb-group-items', role: 'list' }, u.members.map(function (m) { return card(m, true); }))]));
      });
      if (!us.length) list.append(h('p', { class: 'empty-list', text: items.length ? (st.onlySel ? 'Nenhuma selecionada com estes filtros.' : 'Nada com estes filtros. Ajuste a busca ou limpe os filtros.') : (o.kind === 'video' ? 'Nenhum vídeo ainda. Envie o primeiro.' : 'Nenhuma imagem ainda. Envie a primeira.') }));
      var total = nShown;
      count.textContent = us.length ? 'Mostrando ' + shownItems + ' de ' + plural(total, 'arquivo', 'arquivos') + (st.group && us.length !== total ? ' (' + plural(us.length, 'grupo', 'grupos') + ')' : '') : '';
      more.hidden = st.shown >= us.length;
    }
    var selRow = h('div', { class: 'mb-selrow' }, [selInfo, selAll, selNone, onlySelT]);
    // Filtros recolhíveis: abertos em telas largas; no celular começam fechados para as imagens aparecerem logo.
    var fSum = h('summary', {}, [h('span', { text: 'Filtros e visualização' }), h('span', { class: 'mb-fcount' })]);
    var fBox = h('details', { class: 'mb-fbox' }, [fSum, h('div', { class: 'mb-fbody' }, [h('div', { class: 'mb-bar mb-bar2' }, [sortSel, viewSeg, sizeBox, bgSel]), chips,
      h('div', { class: 'mb-filters' }, [prodSel, catSel, colorSel, groupT.el, clearF])])]);
    fBox.open = !window.matchMedia || window.matchMedia('(min-width: 700px)').matches;
    root.append(
      h('div', { class: 'mb-bar' }, [h('div', { class: 'mb-search-box' }, [ico('search'), search])]),
      fBox, selRow, count, list, more, sentinel);
    draw();
    return { el: root, draw: draw, search: search, selected: function () { return order.filter(function (u) { return sel[u]; }); },
      visible: flat, setType: function (t) { st.type = t; st.shown = PAGE; draw(); }, clear: function () { selNone.click(); } };
  }

  /* ================================================================ ampliar */
  function lightbox(list, m, o) {
    o = o || {};
    var i = Math.max(0, list.indexOf(m));
    var d = h('dialog', { class: 'acanto-dialog mb-lightbox', 'aria-labelledby': 'mbl-t' });
    var stage = h('div', { class: 'mb-lb-stage' }), title = h('h2', { id: 'mbl-t' }), info = h('div', { class: 'mb-lb-info' });
    var prev = h('button', { type: 'button', class: 'icon-btn-a mb-lb-nav', 'aria-label': 'Anterior', onclick: function () { go(-1); } }, [ico('left')]);
    var next = h('button', { type: 'button', class: 'icon-btn-a mb-lb-nav', 'aria-label': 'Próxima', onclick: function () { go(1); } }, [ico('right')]);
    var bg = prefs().bg || 'light';
    function go(n) { i = (i + n + list.length) % list.length; draw(); }
    function draw() {
      var x = list[i]; title.textContent = titleOf(x);
      stage.dataset.bg = bg;
      stage.replaceChildren(x.kind === 'video' ? h('video', { src: x.url, controls: true, playsinline: true, muted: true }) : h('img', { src: srcOf(x), alt: titleOf(x) }));
      var acts = h('div', { class: 'cf-actions' });
      if (o.onActivate) acts.append(h('button', { type: 'button', class: 'btn', text: 'Usar esta', onclick: function () { d.close(); o.onActivate(x); } }));
      else if (o.multiple) acts.append(h('button', { type: 'button', class: 'btn ghost', text: (o.selected || {})[x.url] ? 'Desmarcar' : 'Selecionar', onclick: function () { var s = o.selected; if (s[x.url]) { delete s[x.url]; o.order.splice(o.order.indexOf(x.url), 1); } else { s[x.url] = true; o.order.push(x.url); } if (o.onChange) o.onChange(); draw(); } }));
      if (x.kind !== 'video' && (x.revs || x.rev)) acts.append(h('button', { type: 'button', class: 'btn ghost', text: 'Versões', onclick: function () { versions(x.url, o.onVersions); } }));
      info.replaceChildren(badges(x, (o.current || []).indexOf(x.url) > -1),
        h('dl', { class: 'mb-lb-dl' }, [h('dt', { text: 'Enviada' }), h('dd', { text: when(x.createdAt) + (x.updatedAt ? ' · atualizada ' + when(x.updatedAt) : '') }),
          h('dt', { text: 'Tamanho' }), h('dd', { text: x.size ? bytes(x.size) : '—' }),
          (x.products || []).length ? h('dt', { text: 'Produtos' }) : null, (x.products || []).length ? h('dd', { text: x.products.map(function (p) { return p.name; }).join(', ') }) : null,
          (x.colors || []).length ? h('dt', { text: 'Variantes' }) : null, (x.colors || []).length ? h('dd', { text: x.colors.join(', ') }) : null]),
        usage(x, 'open'), acts);
      var u = info.querySelector('details'); if (u) u.open = true;
      prev.hidden = next.hidden = list.length < 2;
    }
    var bgSeg = h('div', { class: 'segment', role: 'radiogroup', 'aria-label': 'Fundo de teste' });
    BACKS.forEach(function (b) {
      var id = 'mblb' + b[0], r = h('input', { type: 'radio', name: 'mblb', id: id, class: 'sr-only', checked: b[0] === bg });
      r.addEventListener('change', function () { bg = b[0]; stage.dataset.bg = bg; }); bgSeg.append(r, h('label', { for: id, text: b[1] }));
    });
    d.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); });
    d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [ico('close')]), title,
      h('div', { class: 'mb-lb-body' }, [h('div', { class: 'mb-lb-view' }, [prev, stage, next]), h('div', { class: 'mb-lb-side' }, [bgSeg, info])]));
    d.addEventListener('close', function () { d.remove(); });
    document.body.append(d); draw(); d.showModal();
  }

  /* ================================================================ antes × depois */
  function compare(before, after, labels) {
    labels = labels || ['Antes', 'Depois'];
    var bg = prefs().bg || 'light';
    var b = h('img', { src: before, alt: labels[0], class: 'mb-cmp-b' }), a = h('img', { src: after, alt: labels[1], class: 'mb-cmp-a' });
    var stage = h('div', { class: 'mb-cmp-stage' }, [b, a, h('span', { class: 'mb-cmp-line', 'aria-hidden': 'true' })]);
    stage.dataset.bg = bg;
    var range = h('input', { type: 'range', min: '0', max: '100', value: '50', 'aria-label': 'Arraste para comparar ' + labels[0].toLowerCase() + ' e ' + labels[1].toLowerCase() });
    var wrap = h('div', { class: 'mb-cmp mode-slide' }, [stage, range, h('div', { class: 'mb-cmp-labels' }, [h('span', { text: labels[0] }), h('span', { text: labels[1] })])]);
    function pos(v) { wrap.style.setProperty('--pos', v + '%'); }
    range.addEventListener('input', function () { pos(range.value); }); pos(50);
    var modes = h('div', { class: 'segment', role: 'radiogroup', 'aria-label': 'Modo de comparação' }), bgs = h('div', { class: 'segment', role: 'radiogroup', 'aria-label': 'Fundo de teste' });
    var id = 'cmp' + Math.random().toString(36).slice(2, 6);
    [['slide', 'Deslizar'], ['side', 'Lado a lado']].forEach(function (m, i) {
      var r = h('input', { type: 'radio', name: id + 'm', id: id + m[0], class: 'sr-only', checked: i === 0 });
      r.addEventListener('change', function () { wrap.className = 'mb-cmp mode-' + m[0]; }); modes.append(r, h('label', { for: id + m[0], text: m[1] }));
    });
    BACKS.forEach(function (x) {
      var r = h('input', { type: 'radio', name: id + 'b', id: id + x[0], class: 'sr-only', checked: x[0] === bg });
      r.addEventListener('change', function () { stage.dataset.bg = x[0]; }); bgs.append(r, h('label', { for: id + x[0], text: x[1] }));
    });
    wrap.prepend(h('div', { class: 'mb-cmp-tools' }, [modes, bgs]));
    return wrap;
  }
  function compareDialog(title, before, after, labels) {
    var d = h('dialog', { class: 'acanto-dialog mb-cmp-dialog', 'aria-labelledby': 'mbc-t' });
    d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [ico('close')]), h('h2', { id: 'mbc-t', text: title }), compare(before, after, labels));
    d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal();
  }

  /* ================================================================ versões e restauração */
  var revSrc = function (url, rev) { return '/api/admin/media/revision?media=' + encodeURIComponent(url) + '&rev=' + rev; };
  function settingsText(s) {
    if (!s) return '';
    var p = [];
    if (s.shrink) p.push('contorno ' + String(s.shrink).replace('.', ',') + ' px');
    if (s.smooth) p.push('suavizar ' + String(s.smooth).replace('.', ','));
    if (s.decontam) p.push('resíduos de cor ' + s.decontam + '%');
    if (s.specks) p.push('pontinhos ' + s.specks);
    return p.length ? 'Refinamento: ' + p.join(' · ') : (s.tool === 'recuperada' ? 'Recuperada do armazenamento' : 'Sem refinamento');
  }
  function usageList(refs) {
    var used = (refs || []).filter(function (r) { return r.block || r.kind === 'site'; });
    return used.length ? h('ul', { class: 'lib-reasons' }, used.map(function (r) { return h('li', { text: r.label }); })) : h('p', { class: 'hint', text: 'Esta imagem ainda não está em uso.' });
  }
  function versions(url, onChange) {
    var d = h('dialog', { class: 'acanto-dialog mb-versions', 'aria-labelledby': 'mbv-t' }), body = h('div', { class: 'mb-v-body' }, [h('p', { class: 'muted', text: 'Carregando versões…' })]);
    d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [ico('close')]), h('h2', { id: 'mbv-t', text: 'Versões desta imagem' }),
      h('p', { class: 'muted', text: 'O endereço da imagem nunca muda: restaurar uma versão vale na hora em todos os lugares que já a usam, sem refazer seleções. Nenhuma versão é apagada ao restaurar.' }), body);
    d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal();
    async function load() {
      var v; try { v = await api('/api/admin/media/versions?media=' + encodeURIComponent(url)); } catch (e) { body.replaceChildren(h('p', { class: 'hint', text: e.message })); return; }
      var cur = v.current;
      function row(x, kind) {
        var isCur = kind === 'current', rec = kind === 'recover';
        var pic = rec ? h('span', { class: 'mb-pic' }, [h('span', { class: 'muted small', text: 'Arquivo antigo' })]) : h('span', { class: 'mb-pic' }, [h('img', { src: x.src, alt: '', loading: 'lazy' })]);
        var acts = h('div', { class: 'mb-acts' });
        if (!isCur && !rec) acts.append(h('button', { type: 'button', class: 'btn ghost small', text: 'Comparar com a atual', onclick: function () { compareDialog('Versão ' + (x.rev + 1) + ' × em uso', x.src, cur.src, ['Esta versão', 'Em uso']); } }));
        if (!isCur) acts.append(h('button', { type: 'button', class: 'btn small', text: rec ? 'Recuperar e restaurar' : 'Restaurar esta versão', onclick: function (e) { restore(x.rev, rec, e.currentTarget); } }));
        return h('div', { class: 'mb-v-row' + (isCur ? ' cur' : '') }, [h('div', { class: 'mb-items mb-grid', 'data-bg': prefs().bg || 'light' }, [h('div', { class: 'mb-card' }, [pic])]),
          h('div', { class: 'mb-v-txt' }, [h('b', { text: isCur ? 'Em uso agora · versão ' + (x.rev + 1) : rec ? 'Versão anterior encontrada no armazenamento' : 'Versão ' + (x.rev + 1) + (x.label ? ' · ' + x.label : '') }),
            h('small', { class: 'muted', text: [x.at ? when(x.at) : '', x.size ? bytes(x.size) : ''].filter(Boolean).join(' · ') }),
            rec ? h('small', { class: 'hint', text: 'Substituída antes do histórico existir; ainda não foi limpa. Pode voltar a ser usada.' }) : h('small', { class: 'muted', text: settingsText(x.settings) }), acts])]);
      }
      body.replaceChildren(row(cur, 'current'));
      if (v.history.length) body.append(h('h3', { class: 'co-h3', text: plural(v.history.length, 'versão anterior guardada', 'versões anteriores guardadas') }));
      v.history.forEach(function (x) { body.append(row(x, 'old')); });
      v.recoverable.forEach(function (x) { body.append(row(x, 'recover')); });
      if (!v.history.length && !v.recoverable.length) body.append(h('p', { class: 'hint', text: 'Ainda não há versões anteriores. Ao refinar ou ajustar esta imagem substituindo a versão em uso, a atual fica guardada aqui.' }));
      body.append(h('h3', { class: 'co-h3', text: 'Onde esta imagem aparece' }), usageList(v.usage));
      async function restore(rev, recover, btn) {
        var d2 = await A().confirmDialog('Restaurar a versão ' + (rev + 1) + '?', 'Ela passa a aparecer em todos os lugares que usam esta imagem. A versão atual fica guardada e pode voltar depois.', 'Restaurar');
        if (!d2) return;
        try { await A().run(btn, 'Restaurando…', function () { return api('/api/admin/media/restore', { media: url, rev: rev, recover: !!recover }); }); toast('Versão restaurada. Já vale na loja.'); load(); if (onChange) onChange(); }
        catch (e) { /* toast já exibido */ }
      }
    }
    load();
  }

  /* ================================================================ refinamento em lote */
  var PRESETS = [['suave', 'Suave', 'Tira um contorno leve e a franja do fundo.'], ['equilibrado', 'Equilibrado', 'Recomendado para a maioria das fotos de estúdio.'], ['forte', 'Forte', 'Para halos claros ou serrilhados visíveis.'], ['custom', 'Personalizado', 'Você define cada ajuste.']];
  /**
   * items: mídias (imagens) a refinar. opts.auto: refinamento automático (texto explica o escopo).
   * Cada imagem é uma chamada independente ao servidor: falhas não afetam as outras; cancelar para depois
   * da imagem atual e nada fica pela metade.
   */
  function batch(items, opts) {
    opts = opts || {};
    items = items.filter(function (m) { return m.kind !== 'video'; });
    // Fotos com fundo (sem transparência) não têm borda de recorte para refinar: ficam de fora, com aviso.
    var opaque = items.filter(function (m) { return !m.edited && m.transparent === false; });
    items = items.filter(function (m) { return opaque.indexOf(m) < 0; });
    if (!items.length) { toast(opaque.length ? 'Essas fotos ainda têm fundo. Use “Remover fundo” nelas antes de refinar.' : 'Escolha pelo menos uma foto.', 'warn'); return; }
    var approved = items.filter(function (m) { return m.approved; }).length, usedN = items.filter(function (m) { return m.used || m.auto; }).length;
    var st = { preset: 'equilibrado', mode: 'replace', inclApproved: false, values: { shrink: 1, smooth: 1.5, decontam: 60, specks: 2 }, cancel: false, running: false };
    var d = h('dialog', { class: 'acanto-dialog mb-batch', 'aria-labelledby': 'mbb-t' });
    var step = h('div', { class: 'mb-b-step' });
    d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { if (st.running) { st.cancel = true; return; } d.close(); } }, [ico('close')]),
      h('h2', { id: 'mbb-t', text: opts.auto ? 'Refinamento automático em lote' : items.length === 1 ? 'Refinar bordas' : 'Refinar ' + items.length + ' imagens' }), step);
    d.addEventListener('cancel', function (e) { if (st.running) { e.preventDefault(); st.cancel = true; } });
    d.addEventListener('close', function () { d.remove(); if (opts.onDone && st.touched) opts.onDone(); });
    document.body.append(d); d.showModal();
    config();

    function radio(name, val, label, hint, checked, on) {
      var id = 'mbb' + name + val, r = h('input', { type: 'radio', name: 'mbb' + name, id: id, checked: checked });
      r.addEventListener('change', function () { if (r.checked) on(val); });
      return h('label', { class: 'co-mode-opt', for: id }, [r, h('span', {}, [h('b', { text: label }), hint ? h('small', { text: hint }) : null])]);
    }
    function config() {
      var strip = h('div', { class: 'mb-b-strip', 'data-bg': prefs().bg || 'light' }, items.slice(0, 14).map(function (m) { return h('span', { class: 'mb-pic', title: titleOf(m) }, [h('img', { src: srcOf(m), alt: '', loading: 'lazy' })]); }));
      if (items.length > 14) strip.append(h('span', { class: 'mb-b-more', text: '+' + (items.length - 14) }));
      var sliders = h('div', { class: 'co-adv-grid mb-b-custom', hidden: true });
      [['shrink', 'Remover contorno', 0, 5, 0.5, function (v) { return +v ? String(v).replace('.', ',') + ' px' : 'desligado'; }],
        ['smooth', 'Suavizar bordas', 0, 5, 0.5, function (v) { return +v ? String(v).replace('.', ',') : 'desligado'; }],
        ['decontam', 'Remover resíduos de cor', 0, 100, 5, function (v) { return +v ? v + '%' : 'desligado'; }],
        ['specks', 'Limpar resíduos isolados', 0, 5, 1, function (v) { return +v ? String(v) : 'desligado'; }]].forEach(function (x) {
        var id = 'mbbs' + x[0], input = h('input', { type: 'range', id: id, min: String(x[2]), max: String(x[3]), step: String(x[4]), value: String(st.values[x[0]]) }), out = h('output', { for: id, text: x[5](st.values[x[0]]) });
        input.addEventListener('input', function () { st.values[x[0]] = +input.value; out.textContent = x[5](input.value); });
        sliders.append(h('div', { class: 'afield' }, [h('label', { for: id }, [x[1] + ' ', out]), input]));
      });
      var presetBox = h('div', { class: 'co-mode mb-b-presets', role: 'radiogroup', 'aria-label': 'Ajuste' }, PRESETS.map(function (p) {
        return radio('p', p[0], p[1], p[2], p[0] === st.preset, function (v) { st.preset = v; sliders.hidden = v !== 'custom'; });
      }));
      var modeBox = h('div', { class: 'co-mode', role: 'radiogroup', 'aria-label': 'Onde salvar' }, [
        radio('m', 'replace', 'Substituir a versão em uso', 'Mesmo endereço: produtos, cores, prateleiras, heros, vitrines e carrosséis passam a mostrar a refinada sem refazer nenhuma seleção. A versão atual fica guardada e pode ser restaurada.', true, function (v) { st.mode = v; }),
        radio('m', 'new', 'Salvar como novas imagens independentes', 'Nada do que está em uso muda. As refinadas entram na biblioteca, agrupadas com a original, para você escolher onde usar.', false, function (v) { st.mode = v; })]);
      var incl = approved ? A().toggle('Incluir ' + plural(approved, 'imagem aprovada', 'imagens aprovadas'), false, 'Imagens marcadas como aprovadas ficam de fora, a menos que você ligue aqui.') : null;
      if (incl) incl.input.addEventListener('change', function () { st.inclApproved = incl.input.checked; });
      var go = h('button', { type: 'button', class: 'btn', text: items.length === 1 ? 'Refinar esta imagem' : 'Refinar ' + items.length + ' imagens', onclick: function () { run(items); } });
      fill(step, 
        h('p', { class: 'muted', text: opts.auto ? 'Selecionamos ' + plural(items.length, 'imagem sem fundo ainda não refinada', 'imagens sem fundo ainda não refinadas') + ' (aprovadas ficam de fora). Nada é processado até você confirmar.' :
          'O recorte é refeito a partir da foto original com os mesmos ajustes de antes (tolerância e pinceladas), mais o refinamento escolhido. Fotos importadas já recortadas são refinadas sobre a transparência delas.' }),
        strip,
        opaque.length ? h('p', { class: 'hint', text: plural(opaque.length, 'foto selecionada ainda tem fundo e ficou de fora', 'fotos selecionadas ainda têm fundo e ficaram de fora') + ': use “Remover fundo” nelas primeiro.' }) : null,
        usedN ? h('p', { class: 'hint', text: plural(usedN, 'imagem está em uso', 'imagens estão em uso') + ' na loja. Com “Substituir”, a troca vale na hora nesses lugares; você confere o antes e depois e pode restaurar qualquer uma.' }) : null,
        h('h3', { class: 'co-h3', text: 'Ajuste' }), presetBox, sliders,
        h('h3', { class: 'co-h3', text: 'Onde salvar' }), modeBox, incl ? incl.el : null,
        h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { d.close(); } }), go]));
    }
    function body(m) {
      var b = { media: m.url, mode: st.mode, includeApproved: st.inclApproved };
      if (st.preset === 'custom') b.values = st.values; else b.preset = st.preset;
      return b;
    }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function one(m) {
      for (var attempt = 0; attempt < 6; attempt++) {
        if (st.cancel) return { status: 'cancelled' };
        var r = await fetch('/api/admin/media/refine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body(m)) }).catch(function () { return null; });
        if (!r) return { status: 'error', error: 'Sem conexão com o servidor.' };
        var j = {}; try { j = await r.json(); } catch (e) { /* vazio */ }
        if (r.status === 429) { await wait(2500 * (attempt + 1)); continue; }
        if (!r.ok) return { status: 'error', error: j.error || 'Não foi possível refinar.' };
        return j;
      }
      return { status: 'error', error: 'O servidor está ocupado. Tente de novo em instantes.' };
    }
    async function run(list) {
      st.running = true; st.cancel = false;
      var bar = h('progress', { max: String(list.length), value: '0', 'aria-label': 'Progresso do refinamento' });
      var now = h('p', { class: 'mb-b-now', 'aria-live': 'polite' }), tally = h('p', { class: 'muted small' });
      var stop = h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { st.cancel = true; stop.disabled = true; stop.textContent = 'Cancelando após a imagem atual…'; } });
      var rows = h('div', { class: 'mb-b-rows' });
      fill(step, bar, now, tally, rows, h('div', { class: 'cf-actions' }, [stop]));
      var results = [];
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (st.cancel) { results.push({ m: m, r: { status: 'cancelled' } }); continue; }
        now.textContent = 'Refinando ' + (i + 1) + ' de ' + list.length + ': ' + titleOf(m);
        var r = await one(m);
        results.push({ m: m, r: r }); if (r.status === 'done') st.touched = true;
        bar.value = i + 1;
        var c = counts(results); tally.textContent = c.done + ' refinadas · ' + c.skipped + ' sem alteração · ' + c.error + ' com falha';
        rows.prepend(resultRow(m, r));
      }
      st.running = false;
      report(results);
    }
    function counts(res) {
      var c = { done: 0, skipped: 0, error: 0, cancelled: 0 };
      res.forEach(function (x) { var s = x.r.status; if (s === 'done') c.done++; else if (s === 'error') c.error++; else if (s === 'cancelled') c.cancelled++; else c.skipped++; });
      return c;
    }
    function resultRow(m, r) {
      var before = r.mode === 'replace' && r.status === 'done' ? revSrc(m.url, r.previous) : srcOf(m);
      var after = r.status === 'done' ? (r.mode === 'replace' ? m.url + '?v=' + r.rev : r.url) : null;
      var acts = h('div', { class: 'mb-acts' });
      if (after) acts.append(h('button', { type: 'button', class: 'btn ghost small', text: 'Comparar', onclick: function () { compareDialog(titleOf(m), before, after); } }));
      if (r.status === 'done' && r.mode === 'replace') {
        var undo = h('button', { type: 'button', class: 'btn ghost small', text: 'Restaurar a anterior', onclick: async function () {
          try { await A().run(undo, 'Restaurando…', function () { return api('/api/admin/media/restore', { media: m.url, rev: r.previous }); }); undo.replaceWith(h('span', { class: 'pill draft', text: 'Anterior restaurada' })); st.touched = true; }
          catch (e) { /* toast já exibido */ }
        } });
        acts.append(undo);
      }
      var label = { done: r.mode === 'new' ? 'Nova imagem criada' : 'Refinada', unchanged: 'Sem alteração', skipped: 'Não alterada', error: 'Falhou', cancelled: 'Cancelada' }[r.status] || r.status;
      return h('div', { class: 'mb-b-row s-' + r.status }, [
        h('div', { class: 'mb-b-pair', 'data-bg': prefs().bg || 'light' }, [h('span', { class: 'mb-pic' }, [h('img', { src: before, alt: 'Antes', loading: 'lazy' })]), after ? h('span', { class: 'mb-pic' }, [h('img', { src: after, alt: 'Depois', loading: 'lazy' })]) : null]),
        h('div', { class: 'mb-v-txt' }, [h('b', { text: titleOf(m) }), h('span', { class: 'pill ' + (r.status === 'done' ? 'live' : r.status === 'error' ? 'ended' : 'draft'), text: label }),
          r.error || r.note ? h('small', { class: r.error ? 'mb-err' : 'muted', text: r.error || r.note }) : null, acts])]);
    }
    function report(results) {
      var c = counts(results), failed = results.filter(function (x) { return x.r.status === 'error'; }).map(function (x) { return x.m; });
      var rows = h('div', { class: 'mb-b-rows' }, results.map(function (x) { return resultRow(x.m, x.r); }));
      var acts = h('div', { class: 'cf-actions' });
      if (failed.length) acts.append(h('button', { type: 'button', class: 'btn ghost', text: 'Tentar de novo as ' + failed.length + ' com falha', onclick: function () { run(failed); } }));
      acts.append(h('button', { type: 'button', class: 'btn', text: 'Concluir', onclick: function () { d.close(); } }));
      fill(step, h('div', { class: 'mb-b-sum', role: 'status' }, [h('b', { text: c.cancelled ? 'Refinamento cancelado' : 'Refinamento concluído' }),
        h('span', { text: [plural(c.done, 'refinada', 'refinadas'), c.skipped ? plural(c.skipped, 'sem alteração', 'sem alteração') : '', c.error ? plural(c.error, 'com falha', 'com falha') : '', c.cancelled ? plural(c.cancelled, 'não processada', 'não processadas') : ''].filter(Boolean).join(' · ') })]),
        c.error ? h('p', { class: 'hint', text: 'As imagens com falha ficaram exatamente como estavam. Nenhuma outra foi afetada.' }) : null,
        st.mode === 'replace' && c.done ? h('p', { class: 'hint', text: 'As anteriores estão guardadas em “Versões” de cada imagem. Confira o antes e depois abaixo.' }) : null,
        rows, acts);
    }
  }

  /* ================================================================ seletor (diálogo) */
  function pick(multiple, kind, opts) {
    kind = kind || 'image'; opts = opts || {}; var video = kind === 'video';
    return new Promise(function (resolve) {
      var sel = {}, order = [], settled = false;
      function finish(v) { if (settled) return; settled = true; resolve(v); }
      var d = h('dialog', { class: 'acanto-dialog mb-dialog', 'aria-labelledby': 'mbp-t' });
      var file = h('input', { type: 'file', accept: video ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp', multiple: multiple ? true : undefined, class: 'sr-only', id: 'mbp-file' });
      var upl = h('label', { for: 'mbp-file', class: 'btn ghost small', text: 'Enviar do computador' });
      var done = h('button', { type: 'button', class: 'btn', text: 'Usar selecionadas', disabled: true, onclick: function () { finish(order.slice()); d.close(); } });
      var tray = h('div', { class: 'mb-tray', 'aria-live': 'polite' });
      var b = browser({ items: function () { return A().data.media; }, kind: kind, mode: 'pick', multiple: multiple, selected: sel, order: order, current: opts.current || [], preset: { product: opts.product || '' },
        onActivate: function (m) { finish([m.url]); d.close(); }, onChange: drawTray });
      function drawTray() {
        done.disabled = !order.length; done.textContent = order.length ? 'Usar ' + plural(order.length, 'selecionada', 'selecionadas') : 'Usar selecionadas';
        tray.replaceChildren();
        if (!multiple) return;
        if (!order.length) { tray.append(h('span', { class: 'muted small', text: 'Nenhuma selecionada ainda. Toque nas imagens para escolher; a ordem da escolha é a ordem de uso.' })); return; }
        tray.append(h('span', { class: 'small', text: 'Selecionadas para esta composição:' }));
        order.forEach(function (u, i) {
          var m = A().data.media.filter(function (x) { return x.url === u; })[0];
          tray.append(h('span', { class: 'mb-tray-item' }, [h('span', { class: 'mb-tray-n', text: String(i + 1) }), m && m.kind !== 'video' ? h('img', { src: srcOf(m), alt: '' }) : h('span', { text: 'Vídeo' }),
            h('button', { type: 'button', class: 'mb-tray-x', 'aria-label': 'Remover da seleção', onclick: function () { delete sel[u]; order.splice(order.indexOf(u), 1); b.draw(); drawTray(); } }, [ico('close')])]));
        });
      }
      file.addEventListener('change', async function () {
        if (!file.files.length) return; upl.textContent = 'Enviando…';
        try {
          var urls = await A().uploadFiles(file.files, kind);
          toast(video ? 'Vídeo enviado.' : urls.length > 1 ? urls.length + ' imagens enviadas.' : 'Imagem enviada.');
          if (!multiple) { finish(urls); d.close(); return; }
          urls.forEach(function (u) { if (!sel[u]) { sel[u] = true; order.push(u); } }); b.draw(); drawTray();
        } catch (e) { toast(e.message, 'error'); } finally { upl.textContent = 'Enviar do computador'; file.value = ''; }
      });
      d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [ico('close')]),
        h('div', { class: 'mb-dlg-head' }, [h('div', {}, [h('h2', { id: 'mbp-t', text: video ? 'Escolha um vídeo' : multiple ? 'Escolha as fotos' : 'Escolha uma imagem' }),
          h('p', { class: 'muted small', text: video ? 'MP4 (H.264) ou WebM de até 60 MB.' : 'As imagens aparecem inteiras. Use a lupa para ampliar e conferir antes de escolher.' })]), h('div', { class: 'mb-dlg-up' }, [file, upl])]),
        h('div', { class: 'mb-dlg-body' }, [b.el]), multiple ? h('div', { class: 'mb-dlg-foot' }, [tray, h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { d.close(); } }), done])]) : null);
      d.addEventListener('close', function () { finish([]); d.remove(); });
      document.body.append(d); drawTray(); d.showModal();
      setTimeout(function () { try { b.search.focus({ preventScroll: true }); } catch (e) { /* foco opcional */ } }, 30);
    });
  }

  window.AcantoMedia = { browser: browser, pick: pick, lightbox: lightbox, compare: compare, compareDialog: compareDialog, versions: versions, batch: batch, titleOf: titleOf, srcOf: srcOf, usage: usage, ico: ico };
})();
