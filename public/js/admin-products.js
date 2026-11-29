/* Painel inicial orientado a tarefas, boas-vindas, produtos (cadastro em etapas), preços e estoque,
   fotos e vídeos. Linguagem do dono da loja; nada da arquitetura interna aparece aqui. */
(function () {
  'use strict';
  var A = window.AcantoAdmin, h = A.h, svg = A.svg, toast = A.toast, api = A.api, data = A.data;
  var ICON = {
    box: 'M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5zM3.5 6.5L10 10l6.5-3.5M10 10v7',
    pencil: 'M13.5 3.5l3 3L7 16H4v-3zM11.5 5.5l3 3',
    tag: 'M3 3h7l7 7-7 7-7-7zM7 7h.01',
    calendar: 'M4 5h12v11H4zM4 8.5h12M7.5 3v3.5M12.5 3v3.5',
    layout: 'M3 4h14v12H3zM3 8h14M8 8v8',
    image: 'M3 4.5h14v11H3zM3 13l4-4 3 3 2-2 5 5M13 7.5h.01',
    price: 'M10 3v14M13.5 6c-.5-1.2-1.8-2-3.5-2-2 0-3.5 1.1-3.5 2.7 0 3.8 7.5 2 7.5 5.9 0 1.6-1.6 2.9-4 2.9-1.8 0-3.2-.8-3.8-2.2',
    stock: 'M3 7h14M3 7l1.5 9h11L17 7M7 7V5a3 3 0 0 1 6 0v2',
    store: 'M3 8l1.5-4h11L17 8M3 8v8h14V8M3 8c0 1.4 1.1 2.5 2.5 2.5S8 9.4 8 8c0 1.4 1.1 2.5 2.5 2.5S13 9.4 13 8c0 1.4 1.1 2.5 2.5 2.5S17 9.4 17 8',
    upload: 'M10 13V3.5M6 7.5l4-4 4 4M3.5 13v3.5h13V13',
    check: 'M4 10.5l4 4 8-9'
  };
  function ico(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON[name]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.6'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p); return s;
  }
  function seen(key) { try { return localStorage.getItem('acanto-admin:' + key) === '1'; } catch (e) { return false; } }
  function markSeen(key) { try { localStorage.setItem('acanto-admin:' + key, '1'); } catch (e) { /* ignore */ } }

  /* ---------- área de soltar arquivos (arrastar e soltar ou clicar) ---------- */
  function dropzone(opt) {
    // opt: { kind: 'image' | 'video' | 'both', multiple, label, hint, onDone(urls, kind) }
    var accept = opt.kind === 'video' ? 'video/mp4,video/webm' : opt.kind === 'image' ? 'image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp,video/mp4,video/webm';
    var input = h('input', { type: 'file', accept: accept, multiple: opt.multiple ? true : undefined, class: 'sr-only', tabindex: '-1' });
    var status = h('span', { class: 'dz-status', role: 'status' });
    var zone = h('div', { class: 'dropzone', role: 'button', tabindex: '0', 'aria-label': opt.label }, [ico('upload'), h('b', { text: opt.label }), h('small', { text: opt.hint || 'Arraste os arquivos para cá ou clique para escolher.' }), status, input]);
    async function handle(files) {
      files = Array.prototype.slice.call(files || []); if (!files.length) return;
      var imgs = files.filter(function (f) { return /^image\//.test(f.type); }), vids = files.filter(function (f) { return /^video\//.test(f.type); });
      if (opt.kind === 'image') vids = []; if (opt.kind === 'video') imgs = [];
      if (!imgs.length && !vids.length) { toast('Esse tipo de arquivo não é aceito aqui. Use fotos JPG, PNG ou WebP' + (opt.kind !== 'image' ? ' ou vídeos MP4/WebM.' : '.'), 'warn'); return; }
      zone.classList.add('busy'); status.textContent = 'Enviando ' + (imgs.length + vids.length) + (imgs.length + vids.length > 1 ? ' arquivos…' : ' arquivo…');
      try {
        var urls = [];
        if (imgs.length) urls = urls.concat(await A.uploadFiles(opt.multiple ? imgs : imgs.slice(0, 1), 'image'));
        if (vids.length) urls = urls.concat(await A.uploadFiles(vids.slice(0, 1), 'video'));
        status.textContent = ''; toast(urls.length > 1 ? urls.length + ' arquivos enviados.' : 'Arquivo enviado.');
        opt.onDone(urls, vids.length && !imgs.length ? 'video' : 'image');
      } catch (e) { status.textContent = ''; toast(e.message, 'error'); }
      finally { zone.classList.remove('busy'); input.value = ''; }
    }
    zone.addEventListener('click', function (e) { if (e.target !== input) input.click(); });
    zone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', function () { handle(input.files); });
    ['dragenter', 'dragover'].forEach(function (t) { zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.remove('over'); }); });
    zone.addEventListener('drop', function (e) { handle(e.dataTransfer.files); });
    return zone;
  }
  A.dropzone = dropzone;

  /* ---------- painel inicial ---------- */
  function dashboard(main) {
    var P = data.products, published = P.filter(function (p) { return p.published; });
    var name = (data.me.user.name || '').split(' ')[0];
    var tiles = [
      ['box', 'Cadastrar produto', 'Novo aparelho ou acessório na loja', '#/produtos/novo'],
      ['pencil', 'Editar produto', 'Fotos, cores, descrição e opções', '#/produtos'],
      ['tag', 'Criar promoção', 'Desconto com nome, selo e prazo', '#/promocoes/nova'],
      ['calendar', 'Criar evento', 'Black Friday, Natal, lançamento…', '#/promocoes/nova?modelo=escolher'],
      ['layout', 'Personalizar meu site', 'Edite a página inicial vendo como fica', '#/site'],
      ['image', 'Adicionar fotos e vídeos', 'Envie arquivos para usar no site', '#/midia'],
      ['price', 'Atualizar preços', 'Todos os preços numa só tela', '#/precos'],
      ['stock', 'Atualizar estoque', 'Marque o que está disponível', '#/precos?estoque'],
      ['store', 'Ver minha loja', 'Abre o site como o cliente vê', '/']
    ];
    main.append(h('header', { class: 'dash-head' }, [h('h1', { text: name ? 'Olá, ' + name + '. O que vamos fazer hoje?' : 'O que vamos fazer hoje?' })]));
    // boas-vindas: curtas, dispensáveis e com progresso real
    if (!seen('welcome')) {
      var steps = [
        [published.length > 0, 'Cadastre e publique um produto', '#/produtos/novo'],
        [(data.promotions || []).some(function (r) { return r.live; }), 'Crie sua primeira promoção', '#/promocoes/nova'],
        [(data.sections || []).some(function (r) { return r.live; }), 'Deixe a página inicial com a sua cara', '#/site']
      ];
      var done = steps.filter(function (s) { return s[0]; }).length;
      if (done === steps.length) { markSeen('welcome'); toast('Primeiros passos concluídos. A loja está do seu jeito.'); }
      else {
      var box = h('section', { class: 'welcome', 'aria-label': 'Primeiros passos' }, [
        h('div', {}, [h('h2', { text: 'Primeiros passos' }), h('p', { class: 'muted', text: 'Três tarefas para colocar a loja do seu jeito. ' + done + ' de 3 feitas.' })]),
        h('ol', { class: 'welcome-steps' }, steps.map(function (s) { return h('li', { class: s[0] ? 'done' : '' }, [h('span', { class: 'ws-mark' }, s[0] ? [ico('check')] : []), s[0] ? h('span', { text: s[1] }) : h('a', { href: s[2], text: s[1] })]); })),
        h('button', { type: 'button', class: 'link-btn', text: 'Dispensar', onclick: function () { markSeen('welcome'); box.remove(); } })]);
      main.append(box);
      }
    }
    main.append(h('nav', { class: 'tasks', 'aria-label': 'Tarefas' }, tiles.map(function (t) {
      return h('a', { class: 'task', href: t[3], target: t[3] === '/' ? '_blank' : undefined, rel: t[3] === '/' ? 'noopener' : undefined }, [h('span', { class: 'task-ico' }, [ico(t[0])]), h('b', { text: t[1] }), h('small', { text: t[2] })]);
    })));
    // precisa de atenção: só o que pede uma ação
    var attention = [], drafts = P.filter(function (p) { return !p.published; }), out = published.filter(function (p) { return !p.available; });
    if (drafts.length) attention.push([drafts.length + (drafts.length === 1 ? ' produto em rascunho, fora da loja' : ' produtos em rascunho, fora da loja'), 'Revisar', '#/produtos?rascunhos']);
    if (out.length) attention.push([out.length + (out.length === 1 ? ' produto marcado como indisponível' : ' produtos marcados como indisponíveis'), 'Atualizar estoque', '#/precos?estoque']);
    (data.promotions || []).forEach(function (r) { var l = r.live; if (l && l.endsAt) { var left = Date.parse(l.endsAt) - Date.now(); if (left > 0 && left < 3 * 864e5) attention.push(['A promoção “' + l.name + '” termina em ' + A.when(l.endsAt), 'Ver promoção', '#/promocoes/' + r.id]); } });
    if (data.siteChanged) attention.push(['Há mudanças no seu site que ainda não foram publicadas', 'Abrir editor', '#/site']);
    if (attention.length) main.append(h('section', { class: 'attention' }, [h('h2', { text: 'Precisa da sua atenção' }), h('ul', {}, attention.map(function (a) { return h('li', {}, [h('span', { text: a[0] }), h('a', { href: a[2], text: a[1] })]); }))]));
    if (data.audit.length) main.append(h('section', { class: 'recent' }, [h('h2', { text: 'Últimas alterações' }), h('ol', { class: 'timeline' }, data.audit.slice(0, 5).map(function (a) { return h('li', {}, [h('b', { text: A.actionLabel(a.action) }), h('span', { text: '' }), h('time', { text: A.when(a.createdAt) })]); })), h('a', { class: 'more', href: '#/historico', text: 'Ver tudo' })]));
  }

  /* ---------- lista de produtos ---------- */
  function productsList(main) {
    var filter = (location.hash.split('?')[1] || '');
    var q = h('input', { type: 'search', placeholder: 'Buscar produto', 'aria-label': 'Buscar produto', class: 'adm-search' });
    var cat = 'todas', chips = h('div', { class: 'chips-row', role: 'group', 'aria-label': 'Categoria' });
    var list = h('div', { class: 'list' });
    function drawChips() {
      chips.replaceChildren.apply(chips, [['todas', 'Todas']].concat(data.categories.map(function (c) { return [c.id, c.name]; })).concat([['rascunhos', 'Rascunhos']]).map(function (c) {
        return h('button', { type: 'button', class: 'chip-a' + (cat === c[0] ? ' on' : ''), 'aria-pressed': String(cat === c[0]), text: c[1], onclick: function () { cat = c[0]; drawChips(); draw(); } });
      }));
    }
    if (filter === 'rascunhos') cat = 'rascunhos';
    function draw() {
      var t = A.slug(q.value);
      var rows = data.products.filter(function (p) { return (!t || A.slug(p.name).indexOf(t) > -1) && (cat === 'todas' || (cat === 'rascunhos' ? !p.published : p.cat === cat)); });
      list.replaceChildren.apply(list, rows.length ? rows.map(function (p) {
        return h('div', { class: 'list-row prod-row' }, [h('a', { class: 'row-link', href: '#/produtos/' + p.id, 'aria-label': 'Editar ' + p.name }), h('span', { class: 'lthumb' }, [A.thumbOf(p)]),
          h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: [p.cond, p.colors.length + (p.colors.length === 1 ? ' cor' : ' cores')].join(' · ') })]),
          h('span', { class: 'lprice', text: A.money(p.priceCents) }),
          h('span', { class: 'lstatus' }, [p.published ? A.pill('Na loja', 'live') : A.pill('Rascunho', 'draft'), !p.available ? A.pill('Indisponível', 'ended') : null]),
          h('a', { class: 'btn ghost small', href: '#/produtos/novo?copia=' + p.id, text: 'Duplicar', title: 'Criar um produto novo a partir deste' })]);
      }) : [h('div', { class: 'empty-list' }, data.products.length ? [h('b', { text: 'Nenhum produto com esse filtro.' })] : [h('b', { text: 'Sua loja ainda não tem produtos. ' }), h('a', { href: '#/produtos/novo', text: 'Cadastre o primeiro' })])]);
    }
    q.addEventListener('input', draw); drawChips();
    main.append(A.head('Produtos', null, [h('a', { class: 'btn ghost', href: '#/categorias', text: 'Categorias' }), h('a', { class: 'btn ghost', href: '#/precos', text: 'Preços e estoque' }), h('a', { class: 'btn', href: '#/produtos/novo', text: 'Cadastrar produto' })]), h('div', { class: 'toolbar' }, [q]), chips, list);
    draw();
  }

  /* ---------- cadastro e edição em etapas ---------- */
  var COLORS = [['Preto', '#2a2a2f'], ['Branco', '#f4f4f2'], ['Prata', '#dcdce1'], ['Grafite', '#4a4a4f'], ['Titânio natural', '#b9b2a6'], ['Titânio deserto', '#c9b08f'], ['Azul', '#3c4a6e'], ['Azul-claro', '#a9c1e4'], ['Verde', '#b9d8a0'], ['Rosa', '#f3c1cf'], ['Amarelo', '#f6e27a'], ['Laranja', '#f28a2e'], ['Roxo', '#9b8bc4'], ['Vermelho', '#c8323c'], ['Dourado', '#e6cf9e']];
  var SIZES = ['64GB', '128GB', '256GB', '512GB', '1TB', '2TB'];
  var STEPS = ['O produto', 'Fotos e vídeo', 'Cores e capacidades', 'Preço e estoque', 'Revisar e publicar'];

  function productWizard(main, id) {
    var params = new URLSearchParams(location.hash.split('?')[1] || ''), copyOf = params.get('copia');
    var isNew = id === 'novo', src = isNew ? null : data.products.filter(function (p) { return p.id === id; })[0];
    var base = copyOf ? data.products.filter(function (p) { return p.id === copyOf; })[0] : null;
    if (!isNew && !src) { main.append(A.head('Produto não encontrado', 'Ele pode ter sido apagado.'), h('a', { class: 'btn ghost', href: '#/produtos', text: 'Voltar aos produtos' })); return; }
    if (!data.categories.length) { main.append(A.head('Antes, crie uma categoria'), h('p', { class: 'muted', text: 'Todo produto fica numa categoria, como iPhone ou Mac.' }), h('a', { class: 'btn', href: '#/categorias', text: 'Criar categoria' })); return; }
    var p = JSON.parse(JSON.stringify(src || base || { id: '', cat: data.categories[0].id, name: '', cond: '', priceCents: 0, colors: [], options: [], specs: [], lenses: 2, published: false, available: true, featured: false, position: data.products.length, badge: '', gallery: [], videoId: '' }));
    if (base) { p.name = base.name + ' (cópia)'; p.id = ''; p.published = false; p.position = data.products.length; }
    p.gallery = p.gallery || []; p.badge = p.badge || ''; p.videoId = p.videoId || '';
    var step = isNew ? 0 : 0, slugTouched = !isNew;
    var body = h('div', { class: 'wiz-body' }), stepper = h('ol', { class: 'stepper' }), nav = h('div', { class: 'savebar wiz-bar' });
    var ch = function () { A.setDirty(true); };
    function storage() { return p.options.filter(function (o) { return /armazenamento|capacidade/i.test(o.label); })[0]; }

    function drawStepper() {
      stepper.replaceChildren.apply(stepper, STEPS.map(function (s, i) {
        return h('li', {}, [h('button', { type: 'button', class: 'step' + (i === step ? ' on' : '') + (i < step ? ' past' : ''), 'aria-current': i === step ? 'step' : undefined, onclick: function () { go(i); } }, [h('span', { class: 'step-n', text: String(i + 1) }), h('span', { text: s })])]);
      }));
    }
    function problems(upTo) {
      var list = [];
      if (upTo >= 0 && !p.name.trim()) list.push([0, 'Dê um nome ao produto.']);
      if (upTo >= 0 && !p.cond.trim()) list.push([0, 'Escreva a condição (ex.: Lacrado, Seminovo).']);
      if (upTo >= 2 && !p.colors.length) list.push([2, 'Escolha pelo menos uma cor.']);
      if (upTo >= 2 && p.colors.some(function (c) { return !String(c[0]).trim(); })) list.push([2, 'Toda cor precisa de um nome.']);
      if (upTo >= 3 && !(p.priceCents > 0)) list.push([3, 'Informe o preço no Pix.']);
      return list;
    }
    function go(i) { step = Math.max(0, Math.min(STEPS.length - 1, i)); drawStepper(); draw(); window.scrollTo(0, 0); var f = body.querySelector('input, select, textarea, button'); if (f) f.focus({ preventScroll: true }); }

    function stepInfo() {
      var name = h('input', { value: p.name, maxlength: '160', placeholder: 'Ex.: iPhone 16 Pro Max', class: 'big-input' });
      name.addEventListener('input', function () { p.name = name.value; if (!slugTouched) p.id = A.slug(name.value); ch(); });
      var cats = h('div', { class: 'chips-row', role: 'radiogroup', 'aria-label': 'Categoria' }, data.categories.map(function (c) {
        return h('button', { type: 'button', role: 'radio', 'aria-checked': String(p.cat === c.id), class: 'chip-a' + (p.cat === c.id ? ' on' : ''), text: c.name, onclick: function () { p.cat = c.id; ch(); draw(); } });
      }));
      var cond = h('input', { value: p.cond, maxlength: '40', placeholder: 'Ex.: Lacrado, Seminovo, Vitrine' });
      cond.addEventListener('input', function () { p.cond = cond.value; ch(); });
      return [h('h2', { text: 'Qual é o produto?' }), A.field('Nome', name), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Categoria' }), cats, h('a', { class: 'hint-link', href: '#/categorias', text: 'Criar outra categoria' })]),
        A.field('Condição', cond, 'Escreva como quiser que apareça para o cliente. Também vira filtro no catálogo.')];
    }
    function stepMedia() {
      var grid = h('div', { class: 'gallery-edit' });
      function drawGrid() {
        grid.replaceChildren.apply(grid, p.gallery.map(function (u, i) {
          return h('figure', {}, [h('img', { src: u, alt: 'Foto ' + (i + 1) }), i === 0 ? h('span', { class: 'cover-tag', text: 'Capa' }) : null, h('div', { class: 'gal-ctl' }, [
            i ? h('button', { type: 'button', 'aria-label': 'Usar como capa', title: 'Usar como capa', onclick: function () { p.gallery.unshift(p.gallery.splice(i, 1)[0]); ch(); drawGrid(); } }, [svg('up')]) : null,
            h('button', { type: 'button', 'aria-label': 'Remover foto ' + (i + 1), onclick: function () { p.gallery.splice(i, 1); ch(); drawGrid(); } }, [svg('close')])])]);
        }));
      }
      drawGrid();
      var dz = dropzone({ kind: 'image', multiple: true, label: 'Adicionar fotos', hint: 'Arraste as fotos para cá ou clique para escolher. A primeira vira a capa.', onDone: function (urls) { p.gallery = p.gallery.concat(urls).slice(0, 12); ch(); drawGrid(); } });
      var lib = h('button', { type: 'button', class: 'link-btn', text: 'Ou escolher fotos já enviadas', onclick: async function () { var u = await A.pickMedia(true, 'image'); if (u.length) { p.gallery = p.gallery.concat(u).slice(0, 12); ch(); drawGrid(); } } });
      var video = h('input', { value: p.videoId ? 'https://youtu.be/' + p.videoId : '', placeholder: 'Cole o link do YouTube (opcional)' });
      video.addEventListener('input', function () { var v = A.ytId(video.value); p.videoId = v || ''; vnote.textContent = video.value.trim() && !v ? 'Esse link não parece ser do YouTube.' : ''; ch(); });
      var vnote = h('small', { class: 'hint warn-text' });
      return [h('h2', { text: 'Fotos e vídeo' }), dz, lib, grid, A.field('Vídeo do produto', video), vnote];
    }
    function stepColors() {
      var chosen = h('div', { class: 'colors-chosen' }), presets = h('div', { class: 'swatch-grid', role: 'group', 'aria-label': 'Cores comuns' });
      function drawPresets() {
        presets.replaceChildren.apply(presets, COLORS.map(function (c) {
          var on = p.colors.some(function (x) { return x[0].toLowerCase() === c[0].toLowerCase(); });
          return h('button', { type: 'button', class: 'swatch-pick' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: function () {
            if (on) p.colors = p.colors.filter(function (x) { return x[0].toLowerCase() !== c[0].toLowerCase(); }); else p.colors.push([c[0], c[1]]);
            ch(); drawPresets(); drawChosen();
          } }, [h('i', { style: 'background:' + c[1] }), h('span', { text: c[0] })]);
        }));
      }
      function drawChosen() {
        chosen.replaceChildren();
        if (!p.colors.length) { chosen.append(h('p', { class: 'muted', text: 'Toque nas cores acima. Se a cor não estiver na lista, use “Outra cor”.' })); return; }
        p.colors.forEach(function (c, i) {
          var nameIn = h('input', { value: c[0], maxlength: '60', 'aria-label': 'Nome da cor ' + (i + 1) });
          nameIn.addEventListener('input', function () { c[0] = nameIn.value; ch(); });
          var picker = h('input', { type: 'color', value: A.hex(c[1]), 'aria-label': 'Tom da cor ' + (c[0] || i + 1) });
          picker.addEventListener('input', function () { c[1] = picker.value; ch(); });
          var photos = h('div', { class: 'photo-assign', role: 'group', 'aria-label': 'Foto da cor ' + (c[0] || i + 1) }, p.gallery.length ? p.gallery.map(function (u) {
            var on = c[2] === u;
            return h('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), 'aria-label': on ? 'Foto escolhida' : 'Usar esta foto', onclick: function () { if (on) c.length = 2; else c[2] = u; ch(); drawChosen(); } }, [h('img', { src: u, alt: '' })]);
          }) : [h('small', { class: 'muted', text: 'Envie fotos na etapa anterior para escolher a foto desta cor.' })]);
          chosen.append(h('div', { class: 'color-card' }, [picker, h('div', { class: 'stack' }, [nameIn, h('span', { class: 'flabel', text: 'Foto desta cor (opcional)' }), photos]),
            A.iconBtn('close', 'Remover cor ' + (c[0] || i + 1), function () { p.colors.splice(i, 1); ch(); drawPresets(); drawChosen(); }, 'icon-x')]));
        });
      }
      drawPresets(); drawChosen();
      var other = h('button', { type: 'button', class: 'btn ghost small', text: 'Outra cor', onclick: function () { p.colors.push(['', '#888888']); ch(); drawChosen(); var l = chosen.querySelectorAll('input:not([type=color])'); if (l.length) l[l.length - 1].focus(); } });
      // capacidades: chips; o acréscimo de preço aparece ao lado de cada uma
      var st = storage(), sizesBox = h('div', { class: 'sizes' });
      function drawSizes() {
        st = storage(); var vals = st ? st.values : [];
        sizesBox.replaceChildren(h('div', { class: 'chips-row', role: 'group', 'aria-label': 'Capacidades' }, SIZES.concat(vals.map(function (v) { return v[0]; }).filter(function (v) { return SIZES.indexOf(v) < 0; })).map(function (sz) {
          var on = vals.some(function (v) { return v[0] === sz; });
          return h('button', { type: 'button', class: 'chip-a' + (on ? ' on' : ''), 'aria-pressed': String(on), text: sz, onclick: function () {
            if (!st) { st = { label: 'Armazenamento', ask: 'Quanto espaço você precisa?', values: [] }; p.options.unshift(st); }
            if (on) st.values = st.values.filter(function (v) { return v[0] !== sz; }); else { st.values.push([sz, 0]); st.values.sort(function (a, b) { return SIZES.indexOf(a[0]) - SIZES.indexOf(b[0]); }); }
            if (!st.values.length) p.options.splice(p.options.indexOf(st), 1);
            ch(); drawSizes();
          } });
        })));
        if (st && st.values.length) sizesBox.append(h('div', { class: 'size-prices' }, st.values.map(function (v, i) {
          if (i === 0) { v[1] = 0; return h('div', { class: 'size-line' }, [h('b', { text: v[0] }), h('span', { class: 'muted', text: 'Preço base (incluso)' })]); }
          var inp = h('input', { class: 'money', inputmode: 'decimal', value: A.reais(v[1]), 'aria-label': 'Quanto ' + v[0] + ' acrescenta' });
          inp.addEventListener('input', function () { var c = A.centsFrom(inp.value); v[1] = isNaN(c) ? 0 : c; ch(); });
          return h('div', { class: 'size-line' }, [h('b', { text: v[0] }), h('span', { class: 'muted', text: 'acrescenta R$' }), inp]);
        })));
      }
      drawSizes();
      // outras opções (tamanho da caixa, condição da bateria…) para quem precisar
      var others = h('details', { class: 'opt-more' }, [h('summary', { text: 'Outras opções de compra (tamanho, tipo, versão…)' })]);
      var optBox = h('div', {});
      function drawOthers() {
        optBox.replaceChildren();
        p.options.forEach(function (o, oi) {
          if (o === storage()) return;
          var lab = h('input', { value: o.label, maxlength: '160', placeholder: 'Ex.: Tamanho', 'aria-label': 'Nome da opção' }), ask = h('input', { value: o.ask, maxlength: '160', placeholder: 'Ex.: Qual tamanho você prefere?', 'aria-label': 'Pergunta ao cliente' });
          lab.addEventListener('input', function () { o.label = lab.value; ch(); }); ask.addEventListener('input', function () { o.ask = ask.value; ch(); });
          var vals = A.rowsEditor('', o.values, [A.txt(0, 'Opção', 'Ex.: 42 mm'), A.brlCol(1, 'Acréscimo em reais')], '+ Opção');
          optBox.append(h('fieldset', { class: 'opt-group' }, [h('legend', { text: o.label || 'Nova opção' }), h('div', { class: 'grid2' }, [A.field('Nome', lab), A.field('Pergunta ao cliente', ask)]), vals.el,
            h('button', { type: 'button', class: 'link-btn danger-link', text: 'Remover esta opção', onclick: function () { p.options.splice(oi, 1); ch(); drawOthers(); } })]));
        });
        optBox.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Outra opção', onclick: function () { p.options.push({ label: '', ask: '', values: [['', 0]] }); ch(); drawOthers(); } }));
      }
      drawOthers(); others.append(optBox);
      if (p.options.some(function (o) { return o !== storage(); })) others.open = true;
      return [h('h2', { text: 'Cores e capacidades' }), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Cores disponíveis' }), presets]), chosen, other,
        h('div', { class: 'afield sizes-field' }, [h('span', { class: 'flabel', text: 'Capacidades (se tiver)' }), sizesBox]), others];
    }
    function stepPrice() {
      var price = h('input', { class: 'money big-input', inputmode: 'decimal', value: p.priceCents ? A.reais(p.priceCents) : '', placeholder: '0,00', 'aria-describedby': 'price-hint' });
      var hint = h('small', { class: 'hint', id: 'price-hint' });
      function drawHint() { var st = storage(); hint.textContent = st && st.values.length > 1 ? st.values.map(function (v) { return v[0] + ': ' + A.money(p.priceCents + v[1]); }).join(' · ') : 'Preço da versão mais barata.'; }
      price.addEventListener('input', function () { var c = A.centsFrom(price.value); p.priceCents = isNaN(c) ? 0 : c; ch(); drawHint(); });
      drawHint();
      var avail = A.toggle('Disponível para venda', p.available, 'Desligado: o produto aparece como “Indisponível” e o cliente pode perguntar quando chega.');
      avail.input.addEventListener('change', function () { p.available = avail.input.checked; ch(); });
      var feat = A.toggle('Mostrar no carrossel de destaques', p.featured, 'O carrossel grande do topo da página inicial.');
      feat.input.addEventListener('change', function () { p.featured = feat.input.checked; ch(); });
      var badge = h('input', { value: p.badge, maxlength: '40', placeholder: 'Ex.: Lançamento, Últimas unidades' }); badge.addEventListener('input', function () { p.badge = badge.value; ch(); });
      var specs = A.rowsEditor('', p.specs, [A.txt(0, 'Campo', 'Ex.: Tela'), A.txt(1, 'Valor', 'Ex.: 6,9 polegadas')], '+ Linha');
      var idIn = h('input', { value: p.id, maxlength: '80', readonly: isNew ? undefined : true }); idIn.addEventListener('input', function () { slugTouched = true; p.id = A.slug(idIn.value); ch(); });
      var pos = h('input', { type: 'number', value: String(p.position), min: '0' }); pos.addEventListener('input', function () { p.position = Math.max(0, +pos.value || 0); ch(); });
      var lenses = h('select', {}, [1, 2, 3].map(function (n) { return h('option', { value: String(n), text: n + (n > 1 ? ' câmeras' : ' câmera') }); })); lenses.value = String(p.lenses); lenses.addEventListener('change', function () { p.lenses = +lenses.value; ch(); });
      var more = h('details', { class: 'opt-more' }, [h('summary', { text: 'Mais opções (selo, ficha técnica, ordem)' }), A.field('Selo no produto (opcional)', badge), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Ficha técnica (opcional)' }), specs.el]),
        h('div', { class: 'grid2' }, [A.field('Ordem na lista', pos, 'Número menor aparece primeiro.'), A.field('Endereço da página', idIn, isNew ? 'Criado a partir do nome.' : 'Não muda, para não quebrar links já enviados.')]), A.field('Ilustração sem foto', lenses, 'Só para celulares sem foto.')]);
      return [h('h2', { text: 'Preço e estoque' }), A.field('Preço no Pix (R$)', price), hint, avail.el, feat.el, more];
    }
    function stepReview() {
      var issues = problems(4);
      var card = h('div', { class: 'review-card' }, [h('div', { class: 'pv-img' + (p.available ? '' : ' out') }, [A.thumbOf(p)]), h('p', { class: 'tags' }, [h('span', { class: 'cond', text: p.cond || 'Condição' }), p.badge ? h('span', { class: 'badge', text: p.badge }) : null]),
        h('b', { text: p.name || 'Nome do produto' }), h('span', { class: 'review-price', text: p.priceCents ? A.money(p.priceCents) : 'Sem preço' })]);
      var cat = data.categories.filter(function (c) { return c.id === p.cat; })[0], st = storage();
      var rows = [[0, 'Produto', p.name + ' · ' + (cat ? cat.name : '') + ' · ' + p.cond], [1, 'Fotos', p.gallery.length ? p.gallery.length + (p.gallery.length === 1 ? ' foto' : ' fotos') + (p.videoId ? ' e vídeo' : '') : 'Nenhuma (a loja usa uma ilustração)'],
        [2, 'Cores', p.colors.map(function (c) { return c[0]; }).join(', ') || 'Nenhuma'], [2, 'Capacidades', st ? st.values.map(function (v) { return v[0]; }).join(', ') : 'Não se aplica'],
        [3, 'Preço', p.priceCents ? A.money(p.priceCents) + ' no Pix' : 'Não informado'], [3, 'Estoque', p.available ? 'Disponível' : 'Indisponível']];
      return [h('h2', { text: 'Tudo certo?' }), h('div', { class: 'review' }, [card, h('dl', { class: 'review-list' }, rows.map(function (r) { return h('div', {}, [h('dt', { text: r[1] }), h('dd', { text: r[2] }), h('button', { type: 'button', class: 'link-btn', text: 'Alterar', onclick: function () { go(r[0]); } })]); }))]),
        issues.length ? h('div', { class: 'note warn-note', role: 'alert' }, [h('b', { text: 'Falta pouco: ' }), issues.map(function (x) { return x[1]; }).join(' ')]) : h('p', { class: 'muted', text: p.published ? 'As alterações vão para a loja ao salvar.' : 'Ao publicar, o produto aparece na loja na hora.' })];
    }
    function draw() { body.replaceChildren.apply(body, [stepInfo, stepMedia, stepColors, stepPrice, stepReview][step]()); drawNav(); }

    async function save(btn, publish) {
      var issues = problems(4);
      if (publish && issues.length) { toast(issues[0][1], 'warn'); go(issues[0][0]); return; }
      if (!publish && !p.name.trim()) { toast('Dê um nome antes de salvar.', 'warn'); go(0); return; }
      if (!p.id) p.id = A.slug(p.name);
      if ((isNew || copyOf) && data.products.some(function (x) { return x.id === p.id; })) p.id = (p.id + '-' + Math.random().toString(36).slice(2, 5)).slice(0, 80);
      var body = { id: p.id, cat: p.cat, name: p.name.trim(), cond: p.cond.trim() || 'Lacrado', priceCents: p.priceCents, colors: p.colors.length ? p.colors : [['Padrão', '#2a2a2f']], options: p.options.filter(function (o) { return o.values.length && o.label.trim(); }), specs: p.specs.filter(function (s) { return String(s[0]).trim(); }), lenses: p.lenses, published: publish, available: p.available, featured: p.featured, position: p.position, badge: p.badge.trim(), gallery: p.gallery, videoId: p.videoId || '' };
      await A.run(btn, publish ? 'Publicando…' : 'Salvando…', async function () {
        await api('/api/admin/products', body); A.setDirty(false); await A.loadAll();
        toast(publish ? (src && src.published ? 'Alterações salvas. Já estão na loja.' : 'Produto publicado. Já aparece na loja.') : 'Rascunho salvo. O produto ainda não aparece na loja.', null, publish ? { label: 'Ver na loja', run: function () { window.open('/#p-' + body.id, '_blank', 'noopener'); } } : null);
        location.hash = '#/produtos/' + body.id;
      }).catch(function () {});
    }
    function drawNav() {
      var last = step === STEPS.length - 1, b = [];
      if (src && src.published) b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Tirar da loja', onclick: async function () {
        if (!await A.confirmDialog('Tirar “' + src.name + '” da loja?', 'Ele some do site na hora, mas continua guardado aqui como rascunho.', 'Tirar da loja')) return;
        var x = this; await A.run(x, 'Tirando…', async function () { await api('/api/admin/archive', { id: src.id }); A.setDirty(false); await A.loadAll(); toast('Produto fora da loja. Continua salvo como rascunho.'); A.route(); }).catch(function () {});
      } }));
      b.push(h('span', { class: 'bar-gap' }));
      if (step > 0) b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Voltar', onclick: function () { go(step - 1); } }));
      if (!(src && src.published)) b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho', onclick: function () { save(this, false); } }));
      if (!last) b.push(h('button', { type: 'button', class: 'btn', text: 'Continuar', onclick: function () { var bad = problems(step).filter(function (x) { return x[0] === step; }); if (bad.length) { toast(bad[0][1], 'warn'); return; } go(step + 1); } }));
      else b.push(h('button', { type: 'button', class: 'btn', text: src && src.published ? 'Salvar alterações' : 'Publicar na loja', onclick: function () { save(this, true); } }));
      if (!last && src && src.published) b.push(h('button', { type: 'button', class: 'btn', text: 'Salvar alterações', onclick: function () { save(this, true); } }));
      nav.replaceChildren.apply(nav, b);
    }
    main.append(h('div', { class: 'wizard' }, [h('a', { class: 'back-link', href: '#/produtos' }, [svg('left'), 'Produtos']),
      h('h1', { class: 'wiz-title', text: isNew ? (base ? 'Novo produto a partir de ' + base.name : 'Cadastrar produto') : p.name }),
      src ? h('div', { class: 'status-line' }, [src.published ? A.pill('Na loja', 'live') : A.pill('Rascunho', 'draft'), src.published ? h('a', { href: '/#p-' + src.id, target: '_blank', rel: 'noopener', text: 'Ver na loja' }) : null]) : null,
      stepper, body]), nav);
    drawStepper(); draw();
  }

  /* ---------- preços e estoque numa só tela ---------- */
  function quickPrices(main) {
    var focusStock = (location.hash.split('?')[1] || '') === 'estoque';
    var edits = {}, q = h('input', { type: 'search', placeholder: 'Buscar produto', 'aria-label': 'Buscar produto', class: 'adm-search' });
    var cat = 'todas', chips = h('div', { class: 'chips-row', role: 'group', 'aria-label': 'Categoria' });
    var table = h('div', { class: 'quick-table', role: 'table', 'aria-label': 'Preços e estoque' }), saveBtn = h('button', { type: 'button', class: 'btn', disabled: true, text: 'Salvar alterações' }), discard = h('button', { type: 'button', class: 'btn ghost', disabled: true, text: 'Descartar' });
    function count() { return Object.keys(edits).length; }
    function sync() { var n = count(); saveBtn.disabled = discard.disabled = !n; saveBtn.textContent = n ? 'Salvar ' + n + (n === 1 ? ' alteração' : ' alterações') : 'Salvar alterações'; A.setDirty(n > 0); }
    function drawChips() { chips.replaceChildren.apply(chips, [['todas', 'Todas']].concat(data.categories.map(function (c) { return [c.id, c.name]; })).map(function (c) { return h('button', { type: 'button', class: 'chip-a' + (cat === c[0] ? ' on' : ''), 'aria-pressed': String(cat === c[0]), text: c[1], onclick: function () { cat = c[0]; drawChips(); draw(); } }); })); }
    function draw() {
      var t = A.slug(q.value);
      var rows = data.products.filter(function (p) { return (!t || A.slug(p.name).indexOf(t) > -1) && (cat === 'todas' || p.cat === cat); });
      table.replaceChildren(h('div', { class: 'qt-row qt-head', role: 'row' }, [h('span', { role: 'columnheader', text: 'Produto' }), h('span', { role: 'columnheader', text: 'Preço no Pix (R$)' }), h('span', { role: 'columnheader', text: 'Disponível' })]));
      rows.forEach(function (p) {
        var e = edits[p.id] || {}, price = h('input', { class: 'money', inputmode: 'decimal', value: A.reais(e.priceCents !== undefined ? e.priceCents : p.priceCents), 'aria-label': 'Preço de ' + p.name });
        var sw = A.toggle('', e.available !== undefined ? e.available : p.available); sw.input.setAttribute('aria-label', p.name + ' disponível');
        var row = h('div', { class: 'qt-row' + (edits[p.id] ? ' changed' : ''), role: 'row' }, [h('span', { class: 'qt-name', role: 'cell' }, [h('span', { class: 'lthumb' }, [A.thumbOf(p)]), h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: p.cond + (p.published ? '' : ' · rascunho') })])]), h('span', { role: 'cell' }, [price]), h('span', { role: 'cell' }, [sw.el])]);
        function mark() { var x = edits[p.id] = edits[p.id] || {}; var c = A.centsFrom(price.value); if (!isNaN(c) && c !== p.priceCents) x.priceCents = c; else delete x.priceCents; if (sw.input.checked !== p.available) x.available = sw.input.checked; else delete x.available; if (!Object.keys(x).length) delete edits[p.id]; row.classList.toggle('changed', !!edits[p.id]); sync(); }
        price.addEventListener('input', mark); sw.input.addEventListener('change', mark);
        table.append(row);
      });
      if (!rows.length) table.append(h('p', { class: 'empty-list', text: data.products.length ? 'Nenhum produto com esse filtro.' : 'Nenhum produto cadastrado ainda.' }));
    }
    saveBtn.addEventListener('click', function () {
      var items = Object.keys(edits).map(function (id) { return Object.assign({ id: id }, edits[id]); });
      if (items.some(function (i) { return i.priceCents !== undefined && !(i.priceCents > 0); })) { toast('Há um preço vazio ou zerado. Confira antes de salvar.', 'warn'); return; }
      A.run(saveBtn, 'Salvando…', async function () { await api('/api/admin/products/quick', { items: items }); edits = {}; A.setDirty(false); await A.loadAll(); toast(items.length + (items.length === 1 ? ' produto atualizado' : ' produtos atualizados') + ' na loja.'); sync(); draw(); }).catch(function () {});
    });
    discard.addEventListener('click', function () { edits = {}; sync(); draw(); });
    q.addEventListener('input', draw); drawChips();
    main.append(A.head(focusStock ? 'Estoque' : 'Preços e estoque', focusStock ? 'Desligue o que acabou. O produto continua na loja como “Indisponível”.' : 'Altere quantos preços quiser e salve tudo de uma vez. As promoções continuam valendo por cima destes preços.'), h('div', { class: 'toolbar' }, [q]), chips, table, h('div', { class: 'savebar' }, [h('span', { class: 'bar-gap' }), discard, saveBtn]));
    draw(); sync();
  }

  /* ---------- fotos e vídeos ---------- */
  function media(main) {
    var grid = h('div', { class: 'media-grid big' });
    function draw() {
      grid.replaceChildren.apply(grid, data.media.length ? data.media.map(function (m) {
        var v = m.kind === 'video';
        return h('figure', { class: 'media-item' }, [v ? h('video', { src: m.url, preload: 'metadata', muted: true, controls: true }) : h('img', { src: m.url, alt: '', loading: 'lazy' }), h('figcaption', { class: 'muted small', text: (v ? 'Vídeo · ' : '') + A.when(m.createdAt) })]);
      }) : [h('p', { class: 'muted', text: 'Nada enviado ainda.' })]);
    }
    main.append(A.head('Fotos e vídeos', 'Tudo o que você enviar aqui pode ser usado nos produtos, no site e nas promoções.'),
      dropzone({ kind: 'both', multiple: true, label: 'Enviar fotos ou vídeos', hint: 'Arraste para cá ou clique. Fotos JPG, PNG ou WebP até 8 MB; vídeos MP4 ou WebM até 60 MB.', onDone: draw }), grid);
    draw();
  }

  window.AcantoAdminPages = { dashboard: dashboard, products: function (main, id) { if (id) productWizard(main, id); else productsList(main); }, prices: quickPrices, media: media };
})();
