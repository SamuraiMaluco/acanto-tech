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
      ['box', 'Cadastrar produto', 'Qualquer marca ou categoria, em poucos passos', '#/produtos/novo'],
      ['pencil', 'Editar produto', 'Fotos, opções, ficha e condições', '#/produtos'],
      ['price', 'Atualizar preço', 'Todos os preços numa só tela', '#/precos'],
      ['stock', 'Atualizar disponibilidade', 'Marque o que está disponível', '#/precos?estoque'],
      ['tag', 'Aplicar descontos', 'Em um ou vários produtos, com prévia', '#/produtos?descontos'],
      ['calendar', 'Criar promoção', 'Campanha com nome, selo e prazo', '#/promocoes/nova?modelo=escolher'],
      ['layout', 'Organizar prateleiras', 'Escolha produtos, ordem e desconto da prateleira', '#/site'],
      ['store', 'Personalizar a loja', 'Título, abertura e navegação rápida', '#/site?topo'],
      ['image', 'Fotos e vídeos', 'Envie arquivos para usar no site', '#/midia'],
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
    var q = h('input', { type: 'search', placeholder: 'Buscar por nome, marca ou código', 'aria-label': 'Buscar produto', class: 'adm-search' });
    var cat = 'todas', chips = h('div', { class: 'chips-row', role: 'group', 'aria-label': 'Filtro' });
    var list = h('div', { class: 'list' }), picked = {}, bar = h('div', { class: 'bulk-bar', role: 'region', 'aria-label': 'Ações em vários produtos', hidden: true });
    function drawChips() {
      chips.replaceChildren.apply(chips, [['todas', 'Todas']].concat(data.categories.map(function (c) { return [c.id, c.name]; })).concat([['rascunhos', 'Rascunhos'], ['ocultos', 'Ocultos'], ['ofertas', 'Com desconto'], ['arquivados', 'Arquivados' + (archivedCount() ? ' (' + archivedCount() + ')' : '')]]).map(function (c) {
        return h('button', { type: 'button', class: 'chip-a' + (cat === c[0] ? ' on' : ''), 'aria-pressed': String(cat === c[0]), text: c[1], onclick: function () { cat = c[0]; drawChips(); draw(); } });
      }));
    }
    if (filter === 'rascunhos') cat = 'rascunhos';
    if (filter === 'arquivados') cat = 'arquivados';
    function archivedCount() { return data.products.filter(function (p) { return p.archivedAt; }).length; }
    // Estados: na loja / rascunho (nunca publicado) / oculto (já esteve na loja) / arquivado (fora da lista principal).
    function stateOf(p) { return p.archivedAt ? 'archived' : p.published ? 'live' : p.publishedAt ? 'hidden' : 'draft'; }
    if (filter === 'ofertas' || filter === 'descontos') cat = 'ofertas';
    var bulkHint = filter === 'descontos';
    function hasDisc(p) { return !!(p.extra && p.extra.discount && p.extra.discount.enabled); }
    function visible() {
      var t = A.slug(q.value);
      return data.products.filter(function (p) { return (!t || A.slug([p.name, p.brand, p.sku].join(' ')).indexOf(t) > -1) && (cat === 'arquivados' ? !!p.archivedAt : !p.archivedAt && (cat === 'todas' || (cat === 'rascunhos' ? stateOf(p) === 'draft' : cat === 'ocultos' ? stateOf(p) === 'hidden' : cat === 'ofertas' ? hasDisc(p) : p.cat === cat || (data.categories.filter(function (c) { return c.id === p.cat; })[0] || {}).parentId === cat))); });
    }
    function ids() { return Object.keys(picked).filter(function (k) { return picked[k]; }); }
    function draw() {
      var rows = visible(), allOn = rows.length && rows.every(function (p) { return picked[p.id]; });
      var all = h('label', { class: 'check-line pick-all' }, [h('input', { type: 'checkbox', checked: allOn, 'aria-label': 'Selecionar todos os ' + rows.length + ' produtos visíveis' }), h('span', { text: 'Selecionar todos (' + rows.length + ')' })]);
      all.firstChild.addEventListener('change', function () { rows.forEach(function (p) { picked[p.id] = all.firstChild.checked; }); draw(); });
      list.replaceChildren.apply(list, rows.length ? [all].concat(rows.map(function (p) {
        var cb = h('input', { type: 'checkbox', checked: !!picked[p.id], class: 'row-pick', 'aria-label': 'Selecionar ' + p.name });
        cb.addEventListener('change', function () { picked[p.id] = cb.checked; drawBar(); });
        var d = hasDisc(p) ? p.extra.discount : null;
        return h('div', { class: 'list-row prod-row' + (picked[p.id] ? ' picked' : '') }, [cb, h('a', { class: 'row-link', href: '#/produtos/' + p.id, 'aria-label': 'Editar ' + p.name }), h('span', { class: 'lthumb' }, [A.thumbOf(p)]),
          h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: [p.brand, p.cond, p.sku].filter(Boolean).join(' · ') || ' ' }), missingPhotos(p) ? h('small', { class: 'nophoto-tag', title: 'Na loja, essas cores aparecem com ilustração e um aviso de foto indisponível.', text: missingPhotos(p) === 1 ? '1 cor sem foto' : missingPhotos(p) + ' cores sem foto' }) : null]),
          h('span', { class: 'lprice' }, [h('span', { text: p.priceCents ? A.money(p.priceCents) : 'Sem preço' }), d ? h('small', { class: 'disc-tag', text: (d.mode === 'percent' ? '−' + d.value + '%' : 'desconto') }) : null, p.priceVisibility === 'consult' ? h('small', { class: 'muted', text: 'consultar' }) : null]),
          h('span', { class: 'lstatus' }, [{ live: A.pill('Na loja', 'live'), draft: A.pill('Rascunho', 'draft'), hidden: A.pill('Oculto', 'draft'), archived: A.pill('Arquivado', 'ended') }[stateOf(p)], !p.available && !p.archivedAt ? A.pill('Indisponível', 'ended') : null]),
          rowMenu(p)]);
      })) : [h('div', { class: 'empty-list' }, data.products.length ? [h('b', { text: 'Nenhum produto com esse filtro.' })] : [h('b', { text: 'Sua loja ainda não tem produtos. ' }), h('a', { href: '#/produtos/novo', text: 'Cadastre o primeiro' })])]);
      drawBar();
    }
    /* Menu discreto por produto: as ações mudam com o estado. Arquivar é o caminho para quem parou de vender. */
    function rowMenu(p) {
      var st = stateOf(p), menu = h('div', { class: 'menu', role: 'menu' });
      var det = h('details', { class: 'row-menu' }, [h('summary', { 'aria-label': 'Mais ações para ' + p.name, title: 'Mais ações' }, [svg('more')]), menu]);
      function item(label, fn, cls) { return h('button', { type: 'button', role: 'menuitem', class: cls || '', text: label, onclick: function () { det.open = false; fn(); } }); }
      if (st !== 'archived') menu.append(item('Editar', function () { location.hash = '#/produtos/' + p.id; }), item('Duplicar', function () { location.hash = '#/produtos/novo?copia=' + p.id; }),
        st === 'live' ? item('Ocultar da loja', function () { lifecycle([p.id], 'hide'); }) : item(st === 'draft' ? 'Publicar na loja' : 'Tornar visível', function () { lifecycle([p.id], 'show'); }),
        item('Arquivar', function () { lifecycle([p.id], 'archive'); }));
      else menu.append(item('Editar', function () { location.hash = '#/produtos/' + p.id; }), item('Restaurar', function () { lifecycle([p.id], 'restore'); }), item('Excluir definitivamente…', function () { deleteFlow([p.id]); }, 'danger'));
      det.addEventListener('toggle', function () { if (det.open) document.querySelectorAll('details.row-menu[open]').forEach(function (x) { if (x !== det) x.open = false; }); });
      return det;
    }
    var LIFE = {
      hide: ['Ocultar', 'Some da loja, da busca, das prateleiras e do Google. Fotos, preços, variantes e condições ficam guardados; dá para mostrar de novo quando quiser.', ' ocultado(s).'],
      show: ['Mostrar na loja', 'Volta para a loja com o cadastro como está agora.', ' na loja de novo.'],
      archive: ['Arquivar', 'Para produtos que você não vende mais. Saem da loja, das prateleiras, das ofertas e desta lista (ficam no filtro “Arquivados”). Nada é apagado: dá para restaurar depois.', ' arquivado(s).'],
      restore: ['Restaurar', 'O produto volta para a lista principal como “Oculto”. Revise preço e fotos e torne visível quando quiser. Descontos vencidos continuam vencidos.', ' restaurado(s). Estão ocultos até você mostrar na loja.']
    };
    async function lifecycle(list, action) {
      var L = LIFE[action], n = list.length;
      if (!await A.confirmDialog(L[0] + ' ' + (n === 1 ? (data.products.filter(function (x) { return x.id === list[0]; })[0] || {}).name : n + ' produtos') + '?', L[1], L[0])) return;
      try { var r = await api('/api/admin/products/lifecycle', { ids: list, action: action }); await A.loadAll(); picked = {}; toast(r.count + (r.count === 1 ? ' produto' : ' produtos') + L[2]); drawChips(); draw(); }
      catch (e) { toast(e.message, 'error'); }
    }
    /* Exclusão definitiva: só de arquivados, com as dependências à vista e confirmação digitada. */
    async function deleteFlow(list) {
      var n = list.length, deps;
      try { deps = (await api('/api/admin/products/dependencies', { ids: list })).dependencies; } catch (e) { return toast(e.message, 'error'); }
      var name = function (id) { return (data.products.filter(function (x) { return x.id === id; })[0] || {}).name || id; };
      var blocking = list.filter(function (id) { return deps[id].some(function (x) { return x.blocking; }); });
      var d = h('dialog', { class: 'acanto-dialog wide', 'aria-labelledby': 'del-t' }), close = function () { d.close(); };
      d.append(h('h2', { id: 'del-t', text: 'Excluir definitivamente ' + (n === 1 ? name(list[0]) : n + ' produtos') + '?' }));
      if (blocking.length) {
        d.append(h('p', { text: (blocking.length === 1 ? 'Este produto ainda aparece' : 'Estes produtos ainda aparecem') + ' em outros lugares. Tire-os de lá antes, ou mantenha arquivados (já estão fora da loja).' }),
          h('ul', { class: 'dep-list' }, blocking.map(function (id) { return h('li', {}, [h('b', { text: name(id) }), h('ul', {}, deps[id].filter(function (x) { return x.blocking; }).map(function (x) { return h('li', { text: x.where + ': ' + x.what }); }))]); })),
          h('p', { class: 'cta' }, [h('button', { type: 'button', class: 'btn', text: 'Manter arquivado', onclick: close })]));
        main.append(d); d.showModal(); d.addEventListener('close', function () { d.remove(); }); return;
      }
      var notes = []; list.forEach(function (id) { deps[id].forEach(function (x) { notes.push(name(id) + ': ' + x.what + '.'); }); });
      var conf = h('input', { autocomplete: 'off', 'aria-describedby': 'del-h', placeholder: 'EXCLUIR' });
      var to = h('select', { 'aria-label': 'Substituto' }, [h('option', { value: '', text: 'Nenhum: a página antiga informa que o produto saiu' })].concat(data.products.filter(function (x) { return x.published && !x.archivedAt && list.indexOf(x.id) < 0; }).map(function (x) { return h('option', { value: x.id, text: x.name }); })));
      var go = h('button', { type: 'button', class: 'btn danger', text: 'Excluir ' + (n === 1 ? 'produto' : n + ' produtos'), disabled: true });
      conf.addEventListener('input', function () { go.disabled = conf.value.trim().toUpperCase() !== 'EXCLUIR'; });
      go.addEventListener('click', function () {
        A.run(go, 'Excluindo…', async function () { var r = await api('/api/admin/products/delete', { ids: list, confirm: 'EXCLUIR', replacement: to.value }); d.close(); await A.loadAll(); picked = {}; toast(r.count + (r.count === 1 ? ' produto excluído.' : ' produtos excluídos.')); drawChips(); draw(); }).catch(function () {});
      });
      d.append(h('ul', { class: 'dep-list' }, [h('li', { text: 'O cadastro some de vez: nome, preços, variantes, especificações e condições. Não dá para desfazer.' }),
          h('li', { text: 'Fotos e vídeos continuam na biblioteca de mídias (podem estar em outros produtos ou espaços).' }),
          h('li', { text: 'O histórico de alterações do painel fica guardado.' })].concat(notes.map(function (t) { return h('li', { text: t }); }))),
        A.field('Quem acessar o endereço antigo vai para', to, 'Escolha um substituto só se for o mesmo produto ou um equivalente direto. Sem substituto, o Google entende que a página saiu.'),
        A.field('Para confirmar, digite EXCLUIR', conf), h('p', { class: 'cta' }, [h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: close }), go]));
      main.append(d); d.showModal(); d.addEventListener('close', function () { d.remove(); });
    }
    function drawBar() {
      var n = ids().length; bar.hidden = !n; if (!n) return;
      if (cat === 'arquivados') {
        bar.replaceChildren(h('b', { text: n + (n === 1 ? ' selecionado' : ' selecionados') }), h('div', { class: 'bulk-actions' }, [h('button', { type: 'button', class: 'btn ghost small', text: 'Restaurar', onclick: function () { lifecycle(ids(), 'restore'); } }),
          h('button', { type: 'button', class: 'btn ghost small danger-text', text: 'Excluir definitivamente…', onclick: function () { deleteFlow(ids()); } })]), h('button', { type: 'button', class: 'link-btn', text: 'Limpar seleção', onclick: function () { picked = {}; draw(); } }));
        return;
      }
      var actions = [['Aplicar desconto', discountFlow], ['Tirar desconto', function () { simple('discountOff', null, 'Tirar o desconto de ' + n + ' produto(s)?', 'Os preços normais voltam na hora.'); }],
        ['Disponível', function () { simple('available', true, 'Marcar ' + n + ' produto(s) como disponíveis?', ''); }], ['Indisponível', function () { simple('available', false, 'Marcar ' + n + ' produto(s) como indisponíveis?', 'Continuam na loja, com o aviso “Indisponível”.'); }],
        ['Ocultar', function () { lifecycle(ids(), 'hide'); }], ['Arquivar', function () { lifecycle(ids(), 'archive'); }], ['Publicar', function () { simple('publish', true, 'Publicar ' + n + ' produto(s)?', 'Aparecem na loja na hora.'); }],
        ['Preço: consultar', function () { simple('priceVisibility', 'consult', 'Esconder o preço de ' + n + ' produto(s)?', 'O cliente vê “Consultar preço”. O valor fica guardado aqui.'); }], ['Preço: mostrar', function () { simple('priceVisibility', 'inherit', 'Mostrar o preço de ' + n + ' produto(s)?', 'Só aparece se os preços da loja estiverem abertos.'); }],
        ['Mudar categoria', categoryFlow], ['Pôr numa prateleira', shelfFlow]];
      bar.replaceChildren(h('b', { text: n + (n === 1 ? ' selecionado' : ' selecionados') }), h('div', { class: 'bulk-actions' }, actions.map(function (a) { return h('button', { type: 'button', class: 'btn ghost small', text: a[0], onclick: a[1] }); })),
        h('button', { type: 'button', class: 'link-btn', text: 'Limpar seleção', onclick: function () { picked = {}; draw(); } }));
    }
    async function simple(action, value, title, text) {
      if (!await A.confirmDialog(title, text, 'Confirmar')) return;
      try { var r = await api('/api/admin/products/bulk', { ids: ids(), action: action, value: value }); await A.loadAll(); picked = {}; toast(r.count + (r.count === 1 ? ' produto atualizado.' : ' produtos atualizados.') + (r.skipped ? ' ' + r.skipped + ' não precisaram de mudança.' : '')); draw(); }
      catch (e) { toast(e.message, 'error'); }
    }
    // Desconto em vários produtos: mostra os preços resultantes antes de aplicar.
    function discountFlow() {
      var d = h('dialog', { class: 'acanto-dialog wide', 'aria-labelledby': 'bd-t' }), v = { mode: 'percent', value: 10, condition: '' };
      var val = h('input', { class: 'money', inputmode: 'decimal', value: '10', 'aria-label': 'Valor do desconto' });
      var mode = h('select', { 'aria-label': 'Tipo' }, [h('option', { value: 'percent', text: '% de desconto' }), h('option', { value: 'amount', text: 'reais a menos' })]);
      var cond = h('select', { 'aria-label': 'Condição' }, [h('option', { value: '', text: 'Qualquer forma de pagamento' })].concat(payments().map(function (x) { return h('option', { value: x.id, text: 'Só no ' + x.label }); })));
      var until = h('input', { type: 'datetime-local', 'aria-label': 'Termina em (opcional)' });
      var table = h('div', { class: 'disc-table' }), ok = h('button', { type: 'button', class: 'btn', text: 'Aplicar' }), no = h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { d.close(); } });
      var timer = 0;
      function read() { v.mode = mode.value; v.value = v.mode === 'percent' ? Math.round(+val.value.replace(',', '.')) : A.centsFrom(val.value); v.condition = cond.value; v.endsAt = until.value ? A.fromLocalInput(until.value) : null; }
      function preview() {
        clearTimeout(timer); timer = setTimeout(async function () {
          read(); if (!(v.value >= 1)) { table.replaceChildren(h('p', { class: 'hint', text: 'Informe o valor.' })); return; }
          try {
            var r = await api('/api/admin/products/bulk', { ids: ids(), action: 'discount', value: v, preview: true });
            table.replaceChildren(h('div', { class: 'dt-row dt-head', 'aria-hidden': 'true' }, [h('span', { text: 'Produto' }), h('span', { text: 'Hoje' }), h('span', { text: 'Com desconto' }), h('span')]));
            r.rows.forEach(function (x) { table.append(h('div', { class: 'dt-row' + (x.skip ? ' off' : '') }, [h('span', { class: 'dt-name' }, [h('b', { text: x.name }), x.skip ? h('small', { text: 'Fica de fora: ' + x.skip }) : null]), h('span', { text: x.before ? A.money(x.before) : '—' }), h('span', { class: 'dt-after', text: x.skip ? '—' : A.money(x.after) }), h('span')])); });
            ok.textContent = 'Aplicar em ' + r.count + (r.count === 1 ? ' produto' : ' produtos'); ok.disabled = !r.count;
          } catch (e) { table.replaceChildren(h('p', { class: 'warn-text', text: e.message })); ok.disabled = true; }
        }, 250);
      }
      [val, mode, cond, until].forEach(function (x) { x.addEventListener('input', preview); x.addEventListener('change', preview); });
      ok.addEventListener('click', function () {
        read(); A.run(ok, 'Aplicando…', async function () { var r = await api('/api/admin/products/bulk', { ids: ids(), action: 'discount', value: v }); d.close(); await A.loadAll(); picked = {}; toast('Desconto aplicado em ' + r.count + (r.count === 1 ? ' produto.' : ' produtos.') + ' O preço original continua guardado.'); draw(); }).catch(function () {});
      });
      d.append(h('h2', { id: 'bd-t', text: 'Aplicar desconto em ' + ids().length + (ids().length === 1 ? ' produto' : ' produtos') }), h('p', { class: 'muted', text: 'Substitui o desconto próprio de cada produto. Não soma com promoções: vale o melhor preço.' }),
        h('div', { class: 'inline-new' }, [val, mode, cond]), A.field('Termina em (opcional)', until), table, h('div', { class: 'cf-actions' }, [no, ok]));
      d.addEventListener('close', function () { d.remove(); });
      document.body.append(d); d.showModal(); val.focus(); preview();
    }
    function pickDialog(title, options, label, onPick) {
      var d = h('dialog', { class: 'acanto-dialog', 'aria-labelledby': 'pk-t' }), sel = h('select', { 'aria-label': label }, options.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
      var ok = h('button', { type: 'button', class: 'btn', text: 'Confirmar' }), no = h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { d.close(); } });
      ok.addEventListener('click', function () { A.run(ok, 'Salvando…', async function () { await onPick(sel.value); d.close(); }).catch(function () {}); });
      d.append(h('h2', { id: 'pk-t', text: title }), A.field(label, sel), h('div', { class: 'cf-actions' }, [no, ok])); d.addEventListener('close', function () { d.remove(); });
      document.body.append(d); d.showModal(); sel.focus();
    }
    function categoryFlow() {
      pickDialog('Mudar a categoria de ' + ids().length + ' produto(s)', data.categories.map(function (c) { return [c.id, c.name]; }), 'Nova categoria', async function (v) { var r = await api('/api/admin/products/bulk', { ids: ids(), action: 'category', value: v }); await A.loadAll(); picked = {}; toast(r.count + ' produto(s) mudaram de categoria.'); draw(); });
    }
    function shelfFlow() {
      if (!(data.shelves || []).length) return toast('Ainda não há prateleiras publicadas. Crie uma em Meu site.', 'warn');
      pickDialog('Colocar ' + ids().length + ' produto(s) numa prateleira', data.shelves.map(function (s) { return [s.sectionId + '|' + s.componentId, s.title + (s.auto ? ' (automática)' : '')]; }), 'Prateleira', async function (v) { var a = v.split('|'); await api('/api/admin/shelves/add', { sectionId: a[0], componentId: a[1], productIds: ids().slice(0, 40) }); await A.loadAll(); picked = {}; toast('Produtos colocados na prateleira. Já valem na loja.'); draw(); });
    }
    q.addEventListener('input', draw); drawChips();
    main.append(A.head('Produtos', bulkHint ? 'Marque os produtos e toque em “Aplicar desconto”. Você vê os novos preços antes de confirmar.' : null, [h('a', { class: 'btn ghost', href: '#/categorias', text: 'Categorias' }), h('a', { class: 'btn ghost', href: '#/precos', text: 'Preços e estoque' }), h('a', { class: 'btn', href: '#/produtos/novo', text: 'Cadastrar produto' })]), h('div', { class: 'toolbar' }, [q]), chips, bar, list);
    draw();
  }

  /* ---------- cadastro e edição em etapas (qualquer marca e categoria) ---------- */
  var COLORS = [['Preto', '#2a2a2f'], ['Branco', '#f4f4f2'], ['Prata', '#dcdce1'], ['Cinza', '#8e8e93'], ['Grafite', '#4a4a4f'], ['Titânio natural', '#b9b2a6'], ['Azul', '#3c4a6e'], ['Azul-claro', '#a9c1e4'], ['Verde', '#b9d8a0'], ['Rosa', '#f3c1cf'], ['Amarelo', '#f6e27a'], ['Laranja', '#f28a2e'], ['Roxo', '#9b8bc4'], ['Vermelho', '#c8323c'], ['Dourado', '#e6cf9e']];
  // Sugestões por tipo de categoria: só atalhos. O dono pode criar qualquer opção ou campo.
  var OPT_PRESETS = {
    storage: ['Armazenamento', 'Quanto espaço você precisa?', ['64GB', '128GB', '256GB', '512GB', '1TB', '2TB']],
    ram: ['Memória RAM', 'Quanto de memória?', ['8 GB', '16 GB', '32 GB', '64 GB']],
    ssd: ['Armazenamento', 'Quanto espaço você precisa?', ['256 GB SSD', '512 GB SSD', '1 TB SSD', '2 TB SSD']],
    cpu: ['Processador', 'Qual processador?', []],
    edition: ['Edição', 'Qual edição?', ['Standard', 'Digital', 'Pro']],
    size: ['Tamanho', 'Qual tamanho?', []],
    connect: ['Conectividade', 'Qual conectividade?', ['Wi-Fi', 'Wi-Fi + Celular', 'Bluetooth', 'Com fio']],
    compat: ['Compatibilidade', 'Para qual aparelho?', []],
    voltage: ['Voltagem', 'Qual voltagem?', ['110 V', '220 V', 'Bivolt']]
  };
  var BY_TYPE = {
    phone: { opts: ['storage'], specs: ['Tela', 'Câmera', 'Bateria', 'Chip'] }, tablet: { opts: ['storage', 'connect'], specs: ['Tela', 'Chip', 'Câmera'] },
    laptop: { opts: ['ram', 'ssd', 'cpu'], specs: ['Processador', 'Memória RAM', 'Armazenamento', 'Tela', 'Placa de vídeo'] }, computer: { opts: ['ram', 'ssd', 'cpu'], specs: ['Processador', 'Memória RAM', 'Armazenamento', 'Placa de vídeo'] },
    console: { opts: ['edition', 'storage'], specs: ['Armazenamento', 'Resolução máxima', 'Edição', 'O que vem na caixa'] }, monitor: { opts: ['size'], specs: ['Tamanho', 'Resolução', 'Frequência', 'Tipo de painel', 'Conexões'] },
    tv: { opts: ['size'], specs: ['Tamanho', 'Resolução', 'Tipo de painel', 'Sistema'] }, watch: { opts: ['size', 'connect'], specs: ['Tela', 'Bateria', 'Resistência à água'] },
    buds: { opts: [], specs: ['Conectividade', 'Bateria', 'Cancelamento de ruído'] }, audio: { opts: ['connect'], specs: ['Potência', 'Conectividade', 'Bateria'] },
    accessory: { opts: ['compat'], specs: ['Compatibilidade', 'Material', 'Conectividade'] }, moto: { opts: ['voltage'], specs: ['Potência', 'Autonomia', 'Velocidade máxima', 'Bateria'] }, other: { opts: [], specs: [] }
  };
  var UNIT_SPECS = ['Estado de conservação', 'Saúde da bateria', 'Acessórios inclusos', 'Garantia'];
  var STEPS = ['O produto', 'Fotos e vídeo', 'Opções e ficha', 'Preço e condições', 'Revisar e publicar'];
  /** Cores com nome que não têm foto própria (só conta quando o cliente escolhe entre duas ou mais cores). */
  function missingPhotos(p) { var named = (p.colors || []).filter(function (c) { return c[0]; }); return named.length > 1 ? named.filter(function (c) { return !c[2]; }).length : 0; }
  function catType(id) { var c = data.categories.filter(function (x) { return x.id === id; })[0]; return c && BY_TYPE[c.type] ? c.type : 'other'; }
  function brands() { return data.products.map(function (p) { return (p.brand || '').trim(); }).filter(function (b, i, a) { return b && a.indexOf(b) === i; }).sort(); }
  function payments() { return (data.settings && data.settings.payments) || []; }
  function terms() { return (data.settings && data.settings.terms) || []; }
  function defaultDiscount() { return { enabled: false, mode: 'percent', value: 10, variants: [], condition: '', conditionLabel: '', name: '', startsAt: null, endsAt: null, show: { badge: true, strike: true, saved: false, countdown: false } }; }
  function toPublic(p) {
    // Mesmo formato do catálogo público, para a pré-visualização desenhar com o código da loja.
    var priced = !!data.pricesPublic && p.priceVisibility !== 'consult' && p.priceCents > 0;
    return { id: p.id || 'previa', cat: p.cat, name: p.name || 'Nome do produto', cond: p.cond, brand: p.brand, model: p.model, price: priced ? p.priceCents / 100 : 0, basePrice: priced ? p.priceCents / 100 : 0, originalPrice: priced ? p.priceCents / 100 : 0, priceHidden: !priced,
      colors: p.colors.length ? p.colors : [['', '#2a2a2f']], colorsOut: p.extra.colorsOut, options: p.options.map(function (o) { return { label: o.label, ask: o.ask, soldOut: o.soldOut || [], values: o.values.map(function (v) { return [v[0], priced ? v[1] / 100 : 0]; }) }; }),
      specs: p.specs, terms: p.extra.terms, lenses: p.lenses, available: p.available, featured: p.featured, badge: p.badge, gallery: p.gallery, videoId: p.videoId, publishedAt: new Date().toISOString() };
  }
  /** Prévia do desconto sobre o preço base: o que o cliente vai ver. */
  function discountPreview(p, d) {
    if (!p.priceCents) return 'Cadastre o preço para ver o resultado.';
    var t = d.mode === 'percent' ? Math.round(p.priceCents * (100 - d.value) / 100) : d.mode === 'amount' ? p.priceCents - d.value : d.value;
    if (!(d.value > 0) || t < 1 || t >= p.priceCents) return d.mode === 'percent' ? 'Informe o percentual (até 90%).' : 'O desconto precisa deixar o preço menor que ' + A.money(p.priceCents) + '.';
    var pct = Math.round((1 - t / p.priceCents) * 100), pay = payments().filter(function (x) { return x.id === d.condition; })[0];
    return A.money(p.priceCents) + ' → ' + A.money(t) + ' · ' + pct + '% OFF · economia de ' + A.money(p.priceCents - t) + (pay ? ' · só no ' + pay.label : d.condition === 'custom' ? ' · ' + (d.conditionLabel || 'condição a descrever') : '');
  }

  function productWizard(main, id) {
    var params = new URLSearchParams(location.hash.split('?')[1] || ''), copyOf = params.get('copia');
    var isNew = id === 'novo', src = isNew ? null : data.products.filter(function (p) { return p.id === id; })[0];
    var base = copyOf ? data.products.filter(function (p) { return p.id === copyOf; })[0] : null;
    if (!isNew && !src) { main.append(A.head('Produto não encontrado', 'Ele pode ter sido apagado.'), h('a', { class: 'btn ghost', href: '#/produtos', text: 'Voltar aos produtos' })); return; }
    if (!data.categories.length) { main.append(A.head('Antes, crie uma categoria'), h('p', { class: 'muted', text: 'Todo produto fica numa categoria, como Smartphones, Notebooks ou Consoles.' }), h('a', { class: 'btn', href: '#/categorias', text: 'Criar categoria' })); return; }
    var blank = { id: '', cat: data.categories[0].id, name: '', cond: '', priceCents: 0, colors: [], options: [], specs: [], lenses: 2, published: false, available: true, featured: false, position: data.products.length, badge: '', gallery: [], videoId: '',
      brand: '', model: '', sku: '', priceVisibility: 'inherit', extra: { terms: terms().map(function (t) { return t.id; }), discount: null, colorsOut: [], seo: { title: '', description: '' } } };
    var p = JSON.parse(JSON.stringify(src || base || blank));
    p.extra = p.extra || { terms: [], discount: null, colorsOut: [] }; p.extra.colorsOut = p.extra.colorsOut || []; p.extra.terms = p.extra.terms || []; p.extra.seo = p.extra.seo || { title: '', description: '' };
    if (base) {
      // Cópia: sem código (SKU) repetido, sem endereço repetido, fora da loja e sem descontos herdados.
      p.name = base.name + ' (cópia)'; p.id = ''; p.sku = ''; p.published = false; p.position = data.products.length;
      if (p.extra.discount) p.extra.discount.enabled = false;
      p.extra.seo = { title: '', description: '' };
    }
    ['brand', 'model', 'sku', 'badge', 'videoId', 'cond'].forEach(function (k) { p[k] = p[k] || ''; }); p.gallery = p.gallery || []; p.priceVisibility = p.priceVisibility || 'inherit';
    var disc = p.extra.discount ? Object.assign(defaultDiscount(), p.extra.discount) : defaultDiscount();
    disc.show = Object.assign(defaultDiscount().show, disc.show || {});
    // Prateleiras onde o produto está (o dono marca ou desmarca aqui; vale para a prateleira publicada).
    var shelvesNow = (data.shelves || []).filter(function (s) { return p.id && s.productIds.indexOf(p.id) > -1; }).map(function (s) { return s.sectionId + '|' + s.componentId; });
    var shelvesWant = shelvesNow.slice(), shelfDiscount = {};
    var step = 0, slugTouched = !isNew;
    var body = h('div', { class: 'wiz-body' }), stepper = h('ol', { class: 'stepper' }), nav = h('div', { class: 'savebar wiz-bar' });
    var ch = function () { A.setDirty(true); };

    function drawStepper() {
      stepper.replaceChildren.apply(stepper, STEPS.map(function (s, i) {
        return h('li', {}, [h('button', { type: 'button', class: 'step' + (i === step ? ' on' : '') + (i < step ? ' past' : ''), 'aria-current': i === step ? 'step' : undefined, onclick: function () { go(i); } }, [h('span', { class: 'step-n', text: String(i + 1) }), h('span', { text: s })])]);
      }));
    }
    function problems(upTo) {
      var list = [];
      if (upTo >= 0 && !p.name.trim()) list.push([0, 'Dê um nome ao produto.']);
      if (upTo >= 2 && p.colors.some(function (c) { return !String(c[0]).trim(); }) && p.colors.length > 1) list.push([2, 'Quando há mais de uma cor, toda cor precisa de um nome.']);
      if (upTo >= 2 && p.options.some(function (o) { return o.label.trim() && !o.values.some(function (v) { return String(v[0]).trim(); }); })) list.push([2, 'Toda opção precisa de pelo menos um valor.']);
      if (upTo >= 3 && disc.enabled) {
        if (!p.priceCents) list.push([3, 'Cadastre o preço antes de aplicar desconto.']);
        else if (/Informe|precisa/.test(discountPreview(p, disc))) list.push([3, 'Confira o desconto: ' + discountPreview(p, disc)]);
        if (disc.condition === 'custom' && !disc.conditionLabel.trim()) list.push([3, 'Descreva a condição do desconto.']);
        if (disc.show.countdown && !disc.endsAt) list.push([3, 'Para mostrar a contagem regressiva, escolha quando o desconto termina.']);
      }
      if (upTo >= 3 && p.extra.colorsOut.length && p.extra.colorsOut.length >= p.colors.length) list.push([3, 'Deixe pelo menos uma cor disponível.']);
      return list;
    }
    function go(i) { step = Math.max(0, Math.min(STEPS.length - 1, i)); drawStepper(); draw(); window.scrollTo(0, 0); var f = body.querySelector('input, select, textarea, button'); if (f) f.focus({ preventScroll: true }); }

    function stepInfo() {
      var name = h('input', { value: p.name, maxlength: '160', placeholder: 'Ex.: PlayStation 5 Slim, Galaxy S25, MacBook Air M4', class: 'big-input' });
      name.addEventListener('input', function () { p.name = name.value; if (!slugTouched) p.id = A.slug(name.value); ch(); });
      var dl = h('datalist', { id: 'brand-list' }, brands().map(function (b) { return h('option', { value: b }); }));
      var brand = h('input', { value: p.brand, maxlength: '60', placeholder: 'Ex.: Samsung, Sony, Lenovo, Apple', list: 'brand-list' }); brand.addEventListener('input', function () { p.brand = brand.value; ch(); });
      var model = h('input', { value: p.model, maxlength: '80', placeholder: 'Ex.: CFI-2014 (opcional)' }); model.addEventListener('input', function () { p.model = model.value; ch(); });
      var cats = h('div', { class: 'chips-row', role: 'radiogroup', 'aria-label': 'Categoria' });
      function drawCats() {
        cats.replaceChildren.apply(cats, data.categories.map(function (c) {
          var parent = c.parentId ? data.categories.filter(function (x) { return x.id === c.parentId; })[0] : null;
          return h('button', { type: 'button', role: 'radio', 'aria-checked': String(p.cat === c.id), class: 'chip-a' + (p.cat === c.id ? ' on' : ''), text: (parent ? parent.name + ' › ' : '') + c.name, onclick: function () { p.cat = c.id; ch(); drawCats(); } });
        }).concat([newCat]));
      }
      // Categoria nova sem sair do cadastro.
      var newCat = h('button', { type: 'button', class: 'chip-a add', text: '+ Nova categoria', onclick: function () {
        var box = h('span', { class: 'inline-new' }), inp = h('input', { maxlength: '60', placeholder: 'Ex.: Consoles', 'aria-label': 'Nome da nova categoria' });
        var t = h('select', { 'aria-label': 'Ilustração sem foto' }, Object.keys(BY_TYPE).map(function (k) { return h('option', { value: k, text: { phone: 'Celular', tablet: 'Tablet', laptop: 'Notebook', computer: 'Computador', console: 'Console', monitor: 'Monitor', tv: 'Televisor', watch: 'Relógio', buds: 'Fones', audio: 'Áudio', accessory: 'Acessório', moto: 'Moto elétrica', other: 'Outro' }[k] }); })); t.value = 'other';
        var ok = h('button', { type: 'button', class: 'btn small', text: 'Criar' });
        ok.addEventListener('click', function () {
          var nm = inp.value.trim(); if (!nm) { inp.focus(); return; }
          var cid = A.slug(nm); if (data.categories.some(function (x) { return x.id === cid; })) { p.cat = cid; drawCats(); return; }
          A.run(ok, 'Criando…', async function () { await api('/api/admin/categories', { id: cid, name: nm, type: t.value, parentId: null, position: data.categories.length }); data.categories.push({ id: cid, name: nm, type: t.value, parentId: null }); p.cat = cid; ch(); toast('Categoria “' + nm + '” criada.'); drawCats(); }).catch(function () {});
        });
        box.append(inp, t, ok); newCat.replaceWith(box); inp.focus();
      } });
      drawCats();
      var cond = h('input', { value: p.cond, maxlength: '60', placeholder: 'Ex.: Lacrado, Seminovo, Vitrine, Recondicionado' });
      cond.addEventListener('input', function () { p.cond = cond.value; ch(); });
      return [h('h2', { text: 'Qual é o produto?' }), A.field('Nome', name), h('div', { class: 'grid2' }, [A.field('Marca', brand, brands().length ? 'Escolha uma já usada ou digite uma nova.' : 'Digite a marca. Ela vira filtro e atalho na loja.'), A.field('Modelo (opcional)', model)]), dl,
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Categoria' }), cats]),
        A.field('Condição (se fizer sentido)', cond, 'Escreva como quiser que apareça para o cliente. Também vira filtro na loja.')];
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
      var dz = dropzone({ kind: 'image', multiple: true, label: 'Adicionar fotos', hint: 'Arraste as fotos para cá ou clique para escolher. A primeira vira a capa. Em seminovos, prefira fotos da própria unidade.', onDone: function (urls) { p.gallery = p.gallery.concat(urls).slice(0, 12); ch(); drawGrid(); } });
      var lib = h('button', { type: 'button', class: 'link-btn', text: 'Ou escolher fotos já enviadas', onclick: async function () { var u = await A.pickMedia(true, 'image', { product: p.id, current: p.gallery }); if (u.length) { p.gallery = p.gallery.concat(u).slice(0, 12); ch(); drawGrid(); } } });
      var video = h('input', { value: p.videoId ? 'https://youtu.be/' + p.videoId : '', placeholder: 'Cole o link do YouTube (opcional)' });
      video.addEventListener('input', function () { var v = A.ytId(video.value); p.videoId = v || ''; vnote.textContent = video.value.trim() && !v ? 'Esse link não parece ser do YouTube.' : ''; ch(); });
      var vnote = h('small', { class: 'hint warn-text' });
      return [h('h2', { text: 'Fotos e vídeo' }), dz, lib, grid, A.field('Vídeo do produto', video), vnote];
    }
    function optionEditor(o, oi, redraw) {
      var preset = Object.keys(OPT_PRESETS).map(function (k) { return OPT_PRESETS[k]; }).filter(function (x) { return x[0] === o.label; })[0];
      var sugg = preset ? preset[2] : [];
      o.soldOut = o.soldOut || [];
      var box = h('fieldset', { class: 'opt-group' }), chips = h('div', { class: 'chips-row', role: 'group', 'aria-label': 'Valores de ' + (o.label || 'opção') });
      var lab = h('input', { value: o.label, maxlength: '160', placeholder: 'Ex.: Memória RAM', 'aria-label': 'Nome da opção' }), ask = h('input', { value: o.ask, maxlength: '160', placeholder: 'Ex.: Quanto de memória?', 'aria-label': 'Pergunta ao cliente' });
      lab.addEventListener('input', function () { o.label = lab.value; ch(); }); ask.addEventListener('input', function () { o.ask = ask.value; ch(); });
      var lines = h('div', { class: 'size-prices' });
      function drawVals() {
        chips.replaceChildren.apply(chips, sugg.concat(o.values.map(function (v) { return v[0]; }).filter(function (v) { return v && sugg.indexOf(v) < 0; })).map(function (val) {
          var on = o.values.some(function (v) { return v[0] === val; });
          return h('button', { type: 'button', class: 'chip-a' + (on ? ' on' : ''), 'aria-pressed': String(on), text: val, onclick: function () {
            if (on) { var i = o.values.findIndex(function (v) { return v[0] === val; }); o.values.splice(i, 1); o.soldOut = o.soldOut.filter(function (x) { return x !== i; }).map(function (x) { return x > i ? x - 1 : x; }); }
            else { o.values.push([val, 0]); if (sugg.length) o.values.sort(function (a, b) { return (sugg.indexOf(a[0]) + 99) % 99 - (sugg.indexOf(b[0]) + 99) % 99; }); }
            ch(); drawVals();
          } });
        }));
        var add = h('input', { maxlength: '80', placeholder: 'Outro valor…', 'aria-label': 'Adicionar valor' });
        add.addEventListener('keydown', function (e) { if (e.key === 'Enter' && add.value.trim()) { e.preventDefault(); o.values.push([add.value.trim(), 0]); ch(); drawVals(); chips.querySelector('input').focus(); } });
        chips.append(add);
        lines.replaceChildren.apply(lines, o.values.map(function (v, i) {
          var inp = h('input', { class: 'money', inputmode: 'decimal', value: A.reais(v[1]), 'aria-label': 'Quanto ' + v[0] + ' acrescenta' });
          inp.addEventListener('input', function () { var c = A.centsFrom(inp.value); v[1] = isNaN(c) ? 0 : c; ch(); });
          var so = h('label', { class: 'check-line small' }, [h('input', { type: 'checkbox', checked: o.soldOut.indexOf(i) > -1 }), h('span', { text: 'Esgotado' })]);
          so.firstChild.addEventListener('change', function () { if (so.firstChild.checked) o.soldOut.push(i); else o.soldOut = o.soldOut.filter(function (x) { return x !== i; }); ch(); });
          return h('div', { class: 'size-line' }, [h('b', { text: v[0] }), i === 0 ? h('span', { class: 'muted', text: 'base' }) : h('span', { class: 'muted', text: '+ R$' }), i === 0 ? h('span') : inp, so]);
        }));
      }
      drawVals();
      box.append(h('legend', { text: o.label || 'Nova opção' }), h('div', { class: 'grid2' }, [A.field('Nome', lab), A.field('Pergunta ao cliente', ask)]), chips, lines,
        h('button', { type: 'button', class: 'link-btn danger-link', text: 'Remover esta opção', onclick: function () { p.options.splice(oi, 1); ch(); redraw(); } }));
      return box;
    }
    function stepOptions() {
      var type = catType(p.cat), cfg = BY_TYPE[type];
      // Cores
      var noColor = !p.colors.length || (p.colors.length === 1 && !p.colors[0][0]);
      var chosen = h('div', { class: 'colors-chosen' }), presets = h('div', { class: 'swatch-grid', role: 'group', 'aria-label': 'Cores comuns' });
      function drawPresets() {
        presets.replaceChildren.apply(presets, COLORS.map(function (c) {
          var on = p.colors.some(function (x) { return x[0].toLowerCase() === c[0].toLowerCase(); });
          return h('button', { type: 'button', class: 'swatch-pick' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: function () {
            p.colors = p.colors.filter(function (x) { return x[0]; });
            if (on) p.colors = p.colors.filter(function (x) { return x[0].toLowerCase() !== c[0].toLowerCase(); }); else p.colors.push([c[0], c[1]]);
            p.extra.colorsOut = p.extra.colorsOut.filter(function (i) { return i < p.colors.length; });
            ch(); drawPresets(); drawChosen();
          } }, [h('i', { style: 'background:' + c[1] }), h('span', { text: c[0] })]);
        }));
      }
      function drawChosen() {
        chosen.replaceChildren();
        var named = p.colors.filter(function (c) { return c[0]; });
        if (!named.length) { chosen.append(h('p', { class: 'muted', text: 'Sem cor para escolher. Toque nas cores acima se o cliente puder escolher.' })); return; }
        p.colors.forEach(function (c, i) {
          var nameIn = h('input', { value: c[0], maxlength: '60', 'aria-label': 'Nome da cor ' + (i + 1) });
          nameIn.addEventListener('input', function () { c[0] = nameIn.value; ch(); });
          var picker = h('input', { type: 'color', value: A.hex(c[1]), 'aria-label': 'Tom da cor ' + (c[0] || i + 1) });
          picker.addEventListener('input', function () { c[1] = picker.value; ch(); });
          var photos = h('div', { class: 'photo-assign', role: 'group', 'aria-label': 'Foto da cor ' + (c[0] || i + 1) }, p.gallery.length ? p.gallery.map(function (u) {
            var on = c[2] === u;
            return h('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), 'aria-label': on ? 'Foto escolhida' : 'Usar esta foto', onclick: function () { if (on) c.length = 2; else c[2] = u; ch(); drawChosen(); } }, [h('img', { src: u, alt: '' })]);
          }) : [h('small', { class: 'muted', text: 'Envie fotos na etapa anterior para escolher a foto desta cor.' })]);
          var noPhoto = named.length > 1 && c[0] && !c[2] ? h('small', { class: 'warn-text nophoto-note', text: 'Sem foto desta cor: a loja mostra uma ilustração e avisa o cliente que a foto não está disponível.' }) : null;
          chosen.append(h('div', { class: 'color-card' + (noPhoto ? ' no-photo' : '') }, [picker, h('div', { class: 'stack' }, [nameIn, h('span', { class: 'flabel', text: 'Foto desta cor (opcional)' }), photos, noPhoto]),
            A.iconBtn('close', 'Remover cor ' + (c[0] || i + 1), function () { p.colors.splice(i, 1); p.extra.colorsOut = p.extra.colorsOut.filter(function (x) { return x !== i; }).map(function (x) { return x > i ? x - 1 : x; }); ch(); drawPresets(); drawChosen(); }, 'icon-x')]));
        });
      }
      drawPresets(); drawChosen();
      var other = h('button', { type: 'button', class: 'btn ghost small', text: 'Outra cor', onclick: function () { p.colors = p.colors.filter(function (x) { return x[0]; }); p.colors.push(['', '#888888']); ch(); drawChosen(); var l = chosen.querySelectorAll('input:not([type=color])'); if (l.length) l[l.length - 1].focus(); } });
      // Opções que mudam o preço ou a disponibilidade
      var optBox = h('div', { class: 'stack' });
      function drawOpts() {
        optBox.replaceChildren();
        p.options.forEach(function (o, oi) { optBox.append(optionEditor(o, oi, drawOpts)); });
        var quick = cfg.opts.map(function (k) { return OPT_PRESETS[k]; }).filter(function (pr) { return !p.options.some(function (o) { return o.label === pr[0]; }); });
        optBox.append(h('div', { class: 'chips-row' }, quick.map(function (pr) {
          return h('button', { type: 'button', class: 'chip-a add', text: '+ ' + pr[0], onclick: function () { p.options.push({ label: pr[0], ask: pr[1], values: [], soldOut: [] }); ch(); drawOpts(); } });
        }).concat([h('button', { type: 'button', class: 'chip-a add', text: '+ Outra opção', onclick: function () { p.options.push({ label: '', ask: '', values: [], soldOut: [] }); ch(); drawOpts(); var l = optBox.querySelectorAll('fieldset input'); if (l.length) l[0].focus(); } })])));
      }
      drawOpts();
      // Ficha técnica (só informa; não muda preço)
      var semi = /semi|usad|recond|vitrine|open box/i.test(p.cond);
      var specKeys = (semi ? UNIT_SPECS : []).concat(cfg.specs).filter(function (k, i, a) { return a.indexOf(k) === i && !p.specs.some(function (s) { return s[0] === k; }); });
      var specs = A.rowsEditor('', p.specs, [A.txt(0, 'Campo', 'Ex.: Tela'), A.txt(1, 'Valor', 'Ex.: 6,9 polegadas')], '+ Linha');
      var suggest = h('div', { class: 'chips-row' }, specKeys.map(function (k) {
        return h('button', { type: 'button', class: 'chip-a add', text: '+ ' + k, onclick: function () { p.specs.push([k, '']); ch(); draw(); } });
      }));
      return [h('h2', { text: 'Opções e ficha' }),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Cores que o cliente escolhe' }), presets, chosen, other]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Opções que o cliente escolhe' }), h('p', { class: 'hint', text: 'Escolhas que podem mudar o preço ou a disponibilidade (ex.: memória, armazenamento, edição). O primeiro valor é o preço base.' }), optBox]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Ficha técnica' }), h('p', { class: 'hint', text: semi ? 'Só informa. Em seminovos, conte o estado da unidade: conservação, bateria, o que vem junto.' : 'Só informa; não muda o preço. Use os atalhos ou crie os seus campos.' }), suggest, specs.el])];
    }
    function stepPrice() {
      var price = h('input', { class: 'money big-input', inputmode: 'decimal', value: p.priceCents ? A.reais(p.priceCents) : '', placeholder: '0,00', 'aria-describedby': 'price-hint' });
      var hint = h('small', { class: 'hint', id: 'price-hint' });
      function drawHint() { var o = p.options[0]; hint.textContent = o && o.values.length > 1 ? o.values.map(function (v) { return v[0] + ': ' + A.money(p.priceCents + v[1]); }).join(' · ') : 'Preço da versão mais barata. Deixe em branco se preferir informar só no atendimento.'; }
      price.addEventListener('input', function () { var c = A.centsFrom(price.value); p.priceCents = isNaN(c) ? 0 : c; ch(); drawHint(); dprev.textContent = discountPreview(p, disc); });
      drawHint();
      var vis = { v: p.priceVisibility };
      var visField = fSeg(vis, 'v', 'Preço na loja', [['inherit', 'Mostrar preço'], ['consult', 'Consultar preço']], function () { p.priceVisibility = vis.v; ch(); });
      var visNote = h('small', { class: 'hint', text: data.pricesPublic ? 'Com “Consultar preço”, o valor fica só aqui no painel e o cliente pergunta no WhatsApp.' : 'Os preços da loja estão fechados agora (Preços e estoque). O valor fica guardado e só aparece se você abrir.' });
      var avail = A.toggle('Disponível para venda', p.available, 'Desligado: aparece como “Indisponível” e o cliente pode perguntar quando chega.');
      avail.input.addEventListener('change', function () { p.available = avail.input.checked; ch(); });
      // Cores esgotadas
      var named = p.colors.filter(function (c) { return c[0]; });
      var colorsOut = named.length > 1 ? h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Cores esgotadas (opcional)' }), h('div', { class: 'chips-row' }, p.colors.map(function (c, i) {
        var on = p.extra.colorsOut.indexOf(i) > -1;
        return h('button', { type: 'button', class: 'chip-a' + (on ? ' on' : ''), 'aria-pressed': String(on), text: c[0], onclick: function () { if (on) p.extra.colorsOut = p.extra.colorsOut.filter(function (x) { return x !== i; }); else p.extra.colorsOut.push(i); ch(); draw(); } });
      }))]) : null;
      // Condições comerciais: as que a loja pratica já vêm marcadas; é só desmarcar o que não vale para este produto.
      var termBox = h('div', { class: 'terms-box' });
      function drawTerms() {
        termBox.replaceChildren.apply(termBox, terms().map(function (t) {
          var cb = h('input', { type: 'checkbox', checked: p.extra.terms.indexOf(t.id) > -1 });
          cb.addEventListener('change', function () { if (cb.checked) p.extra.terms.push(t.id); else p.extra.terms = p.extra.terms.filter(function (x) { return x !== t.id; }); ch(); });
          return h('label', { class: 'check-line term' }, [cb, h('span', {}, [h('b', { text: t.label }), t.text ? h('small', { class: 'muted', text: t.text }) : null])]);
        }).concat([addTerm]));
      }
      var addTerm = h('button', { type: 'button', class: 'link-btn', text: '+ Outra condição que a loja oferece', onclick: function () {
        var inp = h('input', { maxlength: '60', placeholder: 'Ex.: Troca em 7 dias', 'aria-label': 'Nova condição' }), txt = h('input', { maxlength: '240', placeholder: 'Explique em uma frase (opcional)', 'aria-label': 'Explicação' });
        var ok = h('button', { type: 'button', class: 'btn small', text: 'Adicionar' });
        ok.addEventListener('click', function () {
          var label = inp.value.trim(); if (!label) { inp.focus(); return; }
          var tid = A.slug(label); if (terms().some(function (x) { return x.id === tid; })) { toast('Essa condição já existe.', 'warn'); return; }
          var next = JSON.parse(JSON.stringify(data.settings)); next.terms.push({ id: tid, label: label, text: txt.value.trim() });
          A.run(ok, 'Adicionando…', async function () { var r = await api('/api/admin/settings', { settings: next }); data.settings = r.settings; p.extra.terms.push(tid); ch(); toast('Condição adicionada. Ela aparece marcada nos próximos cadastros.'); drawTerms(); }).catch(function () {});
        });
        addTerm.replaceWith(h('div', { class: 'inline-new col' }, [inp, txt, ok])); inp.focus();
      } });
      drawTerms();
      // Aplicar desconto
      var dprev = h('p', { class: 'disc-preview', role: 'status', text: discountPreview(p, disc) });
      var dBox = h('div', { class: 'stack' });
      function drawDisc() {
        dBox.replaceChildren();
        var tog = A.toggle('Aplicar desconto neste produto', disc.enabled, 'Não precisa criar promoção. O preço original continua guardado e volta sozinho quando o desconto acaba.');
        tog.input.addEventListener('change', function () { disc.enabled = tog.input.checked; ch(); drawDisc(); });
        dBox.append(tog.el);
        if (!disc.enabled) return;
        var mode = { m: disc.mode };
        var val = h('input', { class: 'money', inputmode: 'decimal', value: disc.mode === 'percent' ? String(disc.value) : A.reais(disc.value), 'aria-label': 'Valor do desconto' });
        val.addEventListener('input', function () { var v = disc.mode === 'percent' ? Math.round(+val.value.replace(',', '.')) : A.centsFrom(val.value); disc.value = isNaN(v) ? 0 : v; ch(); dprev.textContent = discountPreview(p, disc); });
        var seg = fSeg(mode, 'm', 'Tipo', [['percent', 'Porcentagem'], ['amount', 'Valor em R$'], ['price', 'Preço promocional']], function () { disc.mode = mode.m; disc.value = disc.mode === 'percent' ? 10 : disc.mode === 'amount' ? Math.round(p.priceCents * 0.1) : Math.round(p.priceCents * 0.9); ch(); drawDisc(); });
        var cond = h('select', { 'aria-label': 'Condição do desconto' }, [h('option', { value: '', text: 'Vale para qualquer forma de pagamento' })].concat(payments().map(function (x) { return h('option', { value: x.id, text: 'Só no ' + x.label }); })).concat([h('option', { value: 'custom', text: 'Outra condição (o vendedor confirma)' })]));
        cond.value = disc.condition; var cl = h('input', { value: disc.conditionLabel, maxlength: '60', placeholder: 'Ex.: na troca do seu aparelho usado' });
        cond.addEventListener('change', function () { disc.condition = cond.value; ch(); drawDisc(); }); cl.addEventListener('input', function () { disc.conditionLabel = cl.value; ch(); dprev.textContent = discountPreview(p, disc); });
        var nm = h('input', { value: disc.name, maxlength: '60', placeholder: 'Ex.: Oferta da semana (opcional)' }); nm.addEventListener('input', function () { disc.name = nm.value; ch(); });
        var period = { v: !disc.startsAt && !disc.endsAt ? 'sempre' : disc.startsAt ? 'agendar' : 'ate' };
        var per = fSeg(period, 'v', 'Por quanto tempo', [['sempre', 'Sem prazo'], ['ate', 'Até uma data'], ['agendar', 'Agendar']], function () { if (period.v === 'sempre') { disc.startsAt = null; disc.endsAt = null; disc.show.countdown = false; } if (period.v === 'ate') disc.startsAt = null; ch(); drawDisc(); });
        var dates = h('div', { class: 'grid2' });
        if (period.v === 'agendar') dates.append(dateField(disc, 'startsAt', 'Começa em'));
        if (period.v !== 'sempre') dates.append(dateField(disc, 'endsAt', 'Termina em'));
        var variants = null;
        if (p.options.some(function (o) { return o.values.length > 1; })) {
          variants = h('details', { class: 'opt-more' }, [h('summary', { text: disc.variants.length ? 'Só em algumas opções' : 'Em todas as opções' })]);
          p.options.forEach(function (o, g) {
            if (o.values.length < 2) return;
            var fs = h('fieldset', {}, [h('legend', { text: o.label })]);
            o.values.forEach(function (v, k) {
              var key = g + ':' + k, inG = function () { return disc.variants.filter(function (q) { return q.split(':')[0] === String(g); }); };
              var cb = h('input', { type: 'checkbox', checked: !inG().length || inG().indexOf(key) > -1 });
              cb.addEventListener('change', function () {
                var all = o.values.map(function (_, i) { return g + ':' + i; }), cur = inG().length ? inG() : all.slice();
                if (cb.checked) { if (cur.indexOf(key) < 0) cur.push(key); } else cur = cur.filter(function (q) { return q !== key; });
                if (!cur.length) { cb.checked = true; return toast('Pelo menos uma opção precisa ter desconto.', 'warn'); }
                disc.variants = disc.variants.filter(function (q) { return q.split(':')[0] !== String(g); }).concat(cur.length === all.length ? [] : cur); ch();
              });
              fs.append(h('label', { class: 'check-line' }, [cb, h('span', { text: v[0] })]));
            });
            variants.append(fs);
          });
        }
        var shows = h('div', { class: 'chips-row' }, [['badge', 'Selo com %'], ['strike', 'Preço antigo riscado'], ['saved', 'Valor economizado'], ['countdown', 'Contagem regressiva']].map(function (x) {
          var on = disc.show[x[0]];
          return h('button', { type: 'button', class: 'chip-a' + (on ? ' on' : ''), 'aria-pressed': String(on), text: x[1], onclick: function () { disc.show[x[0]] = !on; ch(); drawDisc(); } });
        }));
        dBox.append.apply(dBox, [h('div', { class: 'disc-row' }, [seg, h('div', { class: 'disc-val' }, [val, h('span', { class: 'unit', text: disc.mode === 'percent' ? '%' : disc.mode === 'amount' ? 'reais a menos' : 'preço final' })])]), dprev,
          A.field('Condição', cond), disc.condition === 'custom' ? A.field('Qual condição?', cl, 'Aparece junto da oferta. Não entra no preço calculado; o vendedor confirma na conversa.') : null,
          per, dates, variants, h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Como aparece na loja' }), shows]), A.field('Nome da oferta (opcional)', nm)].filter(Boolean));
      }
      drawDisc();
      // Prateleiras desejadas
      var shelfBox = null;
      if ((data.shelves || []).length) {
        shelfBox = h('div', { class: 'terms-box' }, data.shelves.map(function (s) {
          var key = s.sectionId + '|' + s.componentId, on = shelvesWant.indexOf(key) > -1;
          var cb = h('input', { type: 'checkbox', checked: on });
          var dcb = s.discount && s.applyTo === 'listed' ? h('label', { class: 'check-line small' }, [h('input', { type: 'checkbox', checked: !!shelfDiscount[key] }), h('span', { text: 'Incluir no desconto desta prateleira' })]) : null;
          if (dcb) dcb.firstChild.addEventListener('change', function () { shelfDiscount[key] = dcb.firstChild.checked; ch(); });
          cb.addEventListener('change', function () { if (cb.checked) shelvesWant.push(key); else shelvesWant = shelvesWant.filter(function (x) { return x !== key; }); ch(); });
          return h('div', {}, [h('label', { class: 'check-line term' }, [cb, h('span', {}, [h('b', { text: s.title }), h('small', { class: 'muted', text: (s.auto ? 'Automática · ' : '') + (s.discount ? 'com desconto · ' : '') + s.sectionName })])]), dcb]);
        }));
      }
      var feat = A.toggle('Mostrar no carrossel de destaques', p.featured, 'O carrossel grande do topo da página inicial.');
      feat.input.addEventListener('change', function () { p.featured = feat.input.checked; ch(); });
      var badge = h('input', { value: p.badge, maxlength: '40', placeholder: 'Ex.: Lançamento, Últimas unidades' }); badge.addEventListener('input', function () { p.badge = badge.value; ch(); });
      var sku = h('input', { value: p.sku, maxlength: '40', placeholder: 'Ex.: PS5-SLIM-1TB' }); sku.addEventListener('input', function () { p.sku = sku.value.trim(); ch(); });
      var idIn = h('input', { value: p.id, maxlength: '80', readonly: isNew ? undefined : true }); idIn.addEventListener('input', function () { slugTouched = true; p.id = A.slug(idIn.value); ch(); });
      var pos = h('input', { type: 'number', value: String(p.position), min: '0' }); pos.addEventListener('input', function () { p.position = Math.max(0, +pos.value || 0); ch(); });
      var lenses = h('select', {}, [1, 2, 3].map(function (n) { return h('option', { value: String(n), text: n + (n > 1 ? ' câmeras' : ' câmera') }); })); lenses.value = String(p.lenses); lenses.addEventListener('change', function () { p.lenses = +lenses.value; ch(); });
      var more = h('details', { class: 'opt-more' }, [h('summary', { text: 'Mais opções (selo, código, ordem)' }), A.field('Selo no produto (opcional)', badge), A.field('Código interno / SKU (opcional)', sku, 'Vai na mensagem do WhatsApp para o vendedor achar rápido. Não aparece na loja.'),
        h('div', { class: 'grid2' }, [A.field('Ordem na lista', pos, 'Número menor aparece primeiro.'), A.field('Endereço da página', idIn, isNew ? 'Criado a partir do nome.' : 'Não muda, para não quebrar links já enviados.')]), catType(p.cat) === 'phone' ? A.field('Ilustração sem foto', lenses, 'Só para celulares sem foto.') : null, feat.el]);
      return [h('h2', { text: 'Preço e condições' }), A.field('Preço (R$)', price), hint, visField, visNote, avail.el, colorsOut,
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Condições comerciais' }), h('p', { class: 'hint', text: 'As que a loja já pratica vêm marcadas. Desmarque o que não vale para este produto.' }), termBox]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Desconto' }), dBox]),
        shelfBox ? h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Em quais prateleiras ele aparece?' }), h('p', { class: 'hint', text: 'Vale para as prateleiras publicadas. Prateleiras automáticas já incluem o produto se ele combinar com a seleção.' }), shelfBox]) : null,
        more];
    }
    function stepReview() {
      var issues = problems(4);
      var cat = data.categories.filter(function (c) { return c.id === p.cat; })[0];
      var dtxt = disc.enabled ? discountPreview(p, disc) : 'Sem desconto';
      var rows = [[0, 'Produto', [p.name, p.brand, cat ? cat.name : '', p.cond].filter(Boolean).join(' · ')], [1, 'Fotos', p.gallery.length ? p.gallery.length + (p.gallery.length === 1 ? ' foto' : ' fotos') + (p.videoId ? ' e vídeo' : '') : 'Nenhuma (a loja usa uma ilustração)'],
        [2, 'Cores', p.colors.filter(function (c) { return c[0]; }).map(function (c) { return c[0]; }).join(', ') || 'Sem escolha de cor'], [2, 'Opções', p.options.filter(function (o) { return o.label; }).map(function (o) { return o.label + ': ' + o.values.map(function (v) { return v[0]; }).join(', '); }).join(' · ') || 'Nenhuma'],
        [3, 'Preço', (p.priceCents ? A.money(p.priceCents) : 'Não informado') + (p.priceVisibility === 'consult' ? ' · cliente consulta' : '')], [3, 'Desconto', dtxt], [3, 'Condições', terms().filter(function (t) { return p.extra.terms.indexOf(t.id) > -1; }).map(function (t) { return t.label; }).join(', ') || 'Nenhuma'],
        [3, 'Estoque', p.available ? 'Disponível' : 'Indisponível']];
      var pv = A.previewPane ? A.previewPane() : null;
      if (pv) pv.update({ product: toPublic(p), offers: disc.enabled ? [{ id: 'produto-' + (p.id || 'previa'), kind: 'product', name: disc.name || 'Oferta', badge: '', accent: '#f7d046', startsAt: disc.startsAt, endsAt: disc.endsAt, condition: disc.condition, conditionLabel: disc.condition === 'custom' ? disc.conditionLabel : (payments().filter(function (x) { return x.id === disc.condition; })[0] ? 'no ' + payments().filter(function (x) { return x.id === disc.condition; })[0].label : ''), show: disc.show, items: [{ productId: p.id || 'previa', mode: disc.mode, value: disc.value, variants: disc.variants }] }] : [] });
      return [h('h2', { text: 'Tudo certo?' }), h('dl', { class: 'review-list' }, rows.map(function (r) { return h('div', {}, [h('dt', { text: r[1] }), h('dd', { text: r[2] }), h('button', { type: 'button', class: 'link-btn', text: 'Alterar', onclick: function () { go(r[0]); } })]); })),
        issues.length ? h('div', { class: 'note warn-note', role: 'alert' }, [h('b', { text: 'Falta pouco: ' }), issues.map(function (x) { return x[1]; }).join(' ')]) : h('p', { class: 'muted', text: p.published ? 'As alterações vão para a loja ao salvar.' : 'Ao publicar, o produto aparece na loja na hora.' }),
        pv ? h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Assim fica a página do produto' }), h('div', { class: 'wiz-preview' }, [pv.el])]) : null, seoBox()];
    }
    /* "Visibilidade no Google": tudo automático; personalizar é opcional e dá para voltar ao automático. */
    var seoOpen = false;
    function seoBox() {
      var seo = p.extra.seo, timer = 0;
      var box = h('details', { class: 'opt-more seo-box' }, [h('summary', { text: 'Visibilidade no Google' })]); if (seoOpen) box.open = true;
      var tIn = h('input', { maxlength: '70', value: seo.title }), dIn = h('textarea', { rows: '3', maxlength: '170' }); dIn.value = seo.description;
      var snip = h('div', { class: 'serp', 'aria-live': 'polite' }), site = h('p', { class: 'note', hidden: true });
      var restore = h('button', { type: 'button', class: 'btn ghost small', text: 'Voltar ao automático', hidden: !seo.title && !seo.description, onclick: function () { seo.title = ''; seo.description = ''; tIn.value = ''; dIn.value = ''; ch(); refresh(); } });
      function refresh() {
        clearTimeout(timer);
        timer = setTimeout(async function () {
          try {
            var r = await api('/api/admin/seo/preview', { product: { id: p.id, cat: p.cat, name: p.name, brand: p.brand, cond: p.cond, available: p.available, options: p.options, colors: p.colors, specs: p.specs, seoTitle: seo.title, seoDescription: seo.description } });
            tIn.placeholder = r.autoTitle; dIn.placeholder = r.autoDescription;
            snip.replaceChildren(h('small', { text: r.url || 'O endereço aparece depois de salvar.' }), h('b', { text: r.title }), h('span', { text: r.description }));
            restore.hidden = !seo.title && !seo.description;
            site.hidden = !!r.siteConfigured; site.textContent = 'O domínio da loja ainda não foi liberado para buscadores (configuração SITE_URL). A página do produto já existe, mas fica fora das buscas até essa liberação.';
          } catch (e) { snip.replaceChildren(h('span', { text: 'Não foi possível gerar a prévia agora. O produto pode ser salvo normalmente.' })); }
        }, 250);
      }
      tIn.addEventListener('input', function () { seo.title = tIn.value; ch(); refresh(); });
      dIn.addEventListener('input', function () { seo.description = dIn.value; ch(); refresh(); });
      box.addEventListener('toggle', function () { seoOpen = box.open; if (box.open) refresh(); });
      if (seoOpen) refresh();
      box.append(h('p', { class: 'muted small', text: 'Título, descrição e endereço são gerados sozinhos a partir do cadastro. Não precisa mexer aqui.' }),
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Prévia ilustrativa' }), snip]),
        h('p', { class: 'muted small', text: 'O Google decide como mostrar cada página e pode usar outro título ou descrição. Esta prévia não indica que o produto já aparece nas buscas.' }), site,
        A.field('Título na busca (opcional)', tIn, 'Vazio = título automático. Até 70 caracteres.'), A.field('Descrição na busca (opcional)', dIn, 'Vazio = descrição automática. Até 170 caracteres; descreva o produto sem prometer o que a loja não oferece.'), restore);
      return box;
    }
    function draw() { body.replaceChildren.apply(body, [stepInfo, stepMedia, stepOptions, stepPrice, stepReview][step]().filter(Boolean)); drawNav(); }

    async function save(btn, publish) {
      var issues = problems(4);
      if (issues.length && (publish || disc.enabled)) { toast(issues[0][1], 'warn'); go(issues[0][0]); return; }
      if (!p.name.trim()) { toast('Dê um nome antes de salvar.', 'warn'); go(0); return; }
      if (!p.id) p.id = A.slug(p.name);
      if ((isNew || copyOf) && data.products.some(function (x) { return x.id === p.id; })) p.id = (p.id + '-' + Math.random().toString(36).slice(2, 5)).slice(0, 80);
      var colors = p.colors.filter(function (c) { return c[0] || p.colors.length === 1; });
      var body = { id: p.id, cat: p.cat, name: p.name.trim(), cond: p.cond.trim(), priceCents: p.priceCents, colors: colors.length ? colors : [['', '#2a2a2f']],
        options: p.options.filter(function (o) { return o.values.length && o.label.trim(); }).map(function (o) { var r = { label: o.label.trim(), ask: o.ask.trim() || o.label.trim(), values: o.values }; if (o.soldOut && o.soldOut.length) r.soldOut = o.soldOut.filter(function (i) { return i < o.values.length; }); return r; }),
        specs: p.specs.filter(function (s) { return String(s[0]).trim() && String(s[1]).trim(); }), lenses: p.lenses, published: publish, available: p.available, featured: p.featured, position: p.position, badge: p.badge.trim(), gallery: p.gallery, videoId: p.videoId || '',
        brand: p.brand.trim(), model: p.model.trim(), sku: p.sku.trim(), priceVisibility: p.priceVisibility,
        extra: { terms: p.extra.terms.filter(function (t) { return terms().some(function (x) { return x.id === t; }); }), discount: disc.enabled || p.extra.discount ? disc : null, colorsOut: p.extra.colorsOut.filter(function (i) { return i < colors.length; }), seo: { title: (p.extra.seo.title || '').trim(), description: (p.extra.seo.description || '').trim() } } };
      await A.run(btn, publish ? 'Publicando…' : 'Salvando…', async function () {
        await api('/api/admin/products', body);
        // Prateleiras marcadas ou desmarcadas
        var add = shelvesWant.filter(function (k) { return shelvesNow.indexOf(k) < 0; }), rem = shelvesNow.filter(function (k) { return shelvesWant.indexOf(k) < 0; });
        for (var i = 0; i < add.length; i++) { var a = add[i].split('|'); await api('/api/admin/shelves/add', { sectionId: a[0], componentId: a[1], productIds: [body.id], withDiscount: !!shelfDiscount[add[i]] }); }
        for (var j = 0; j < rem.length; j++) { var r = rem[j].split('|'); await api('/api/admin/shelves/remove', { sectionId: r[0], componentId: r[1], productIds: [body.id] }); }
        A.setDirty(false); await A.loadAll();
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
      src ? h('div', { class: 'status-line' }, [src.published ? A.pill('Na loja', 'live') : A.pill('Rascunho', 'draft'), src.published ? h('a', { href: '/produtos/' + src.id, target: '_blank', rel: 'noopener', text: 'Ver na loja' }) : null]) : null,
      stepper, body]), nav);
    drawStepper(); draw();
  }
  /* Campos pequenos reutilizados (segmento e data) no estilo do painel. */
  function fSeg(obj, key, label, opts, onChange) {
    var name = 'seg-' + Math.random().toString(36).slice(2, 8), box = h('div', { class: 'segment', role: 'radiogroup', 'aria-label': label });
    opts.forEach(function (o) {
      var rid = name + '-' + o[0], r = h('input', { type: 'radio', name: name, id: rid, checked: obj[key] === o[0], class: 'sr-only' });
      r.addEventListener('change', function () { obj[key] = o[0]; onChange(); });
      box.append(r, h('label', { for: rid, text: o[1] }));
    });
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: label }), box]);
  }
  function dateField(obj, key, label) {
    var inp = h('input', { type: 'datetime-local', value: obj[key] ? A.toLocalInput(obj[key]) : '' });
    inp.addEventListener('change', function () { obj[key] = inp.value ? A.fromLocalInput(inp.value) : null; A.setDirty(true); });
    return A.field(label, inp);
  }

  /* ---------- preços e estoque numa só tela ---------- */
  /* Como os preços aparecem na loja e quais formas de pagamento a loja oferece. */
  function priceSettings() {
    var st = JSON.parse(JSON.stringify(data.settings || {})), dirty = false;
    var box = h('details', { class: 'adm-card price-settings' }), save = h('button', { type: 'button', class: 'btn small', text: 'Salvar', disabled: true });
    function touch() { dirty = true; save.disabled = false; A.setDirty(true); }
    var envTxt = data.envShowPrices ? 'abertos' : 'fechados';
    var pv = { v: st.prices || 'env' };
    var vis = fSeg(pv, 'v', 'Preços na loja', [['public', 'Mostrar preços'], ['private', 'Fechar preços (consultar no WhatsApp)'], ['env', 'Seguir o servidor (hoje: ' + envTxt + ')']], function () { st.prices = pv.v; touch(); });
    var label = h('input', { value: st.priceLabel || '', maxlength: '30', placeholder: 'Ex.: no Pix, à vista' }); label.addEventListener('input', function () { st.priceLabel = label.value; touch(); });
    var pays = h('div', { class: 'stack' });
    function drawPays() {
      pays.replaceChildren.apply(pays, (st.payments || []).map(function (p, i) {
        var inp = h('input', { value: p.label, maxlength: '40', 'aria-label': 'Forma de pagamento ' + (i + 1) }); inp.addEventListener('input', function () { p.label = inp.value; touch(); });
        return h('div', { class: 'inline-new' }, [inp, A.iconBtn('close', 'Remover ' + p.label, function () { st.payments.splice(i, 1); touch(); drawPays(); }, 'icon-x')]);
      }).concat([(st.payments || []).length < 8 ? h('button', { type: 'button', class: 'link-btn', text: '+ Forma de pagamento que a loja aceita', onclick: function () {
        var name = prompt('Nome da forma de pagamento (ex.: Dinheiro, Cartão de débito):'); if (!name || !name.trim()) return;
        var id = A.slug(name).slice(0, 30); if (!id || id === 'custom' || id === 'definir' || st.payments.some(function (x) { return x.id === id; })) return toast('Essa forma já existe ou o nome não serve.', 'warn');
        st.payments.push({ id: id, label: name.trim() }); touch(); drawPays();
      } }) : null]));
    }
    drawPays();
    var inst = st.installments || { count: 0, factor: 1 };
    var count = h('input', { type: 'number', min: '0', max: '24', value: String(inst.count), 'aria-label': 'Parcelas' }); count.addEventListener('input', function () { inst.count = Math.max(0, Math.min(24, +count.value || 0)); st.installments = inst; touch(); });
    var factor = h('input', { inputmode: 'decimal', value: String(inst.factor).replace('.', ','), 'aria-label': 'Multiplicador do cartão' }); factor.addEventListener('input', function () { var f = +factor.value.replace(',', '.'); if (f >= 1 && f <= 3) { inst.factor = f; st.installments = inst; touch(); } });
    save.addEventListener('click', function () {
      A.run(save, 'Salvando…', async function () { var r = await api('/api/admin/settings', { settings: st }); data.settings = r.settings; data.pricesPublic = r.pricesPublic; dirty = false; save.disabled = true; A.setDirty(false); toast(r.pricesPublic ? 'Salvo. Os preços aparecem na loja.' : 'Salvo. Os preços ficam fechados; o cliente consulta no WhatsApp.'); }).catch(function () {});
    });
    box.append(h('summary', {}, [h('b', { text: 'Como os preços aparecem' }), h('span', { class: 'muted small', text: (data.pricesPublic ? 'Preços abertos' : 'Preços fechados') + ' · ' + (st.payments || []).map(function (p) { return p.label; }).join(', ') })]),
      h('div', { class: 'stack' }, [vis, h('p', { class: 'hint', text: 'Fechados: nenhum valor sai do servidor, nem em busca, filtro ou WhatsApp. Um produto pode ficar em “Consultar preço” mesmo com a loja aberta.' }),
        A.field('Texto ao lado do preço', label, 'Ex.: “no Pix”. Quando há desconto só para uma forma de pagamento, a loja mostra as duas linhas. Com texto aqui, o preço não é enviado ao Google, porque não valeria para todas as formas de pagamento.'),
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Formas de pagamento que a loja aceita' }), pays, h('small', { class: 'hint', text: 'Aparecem como “Preferência de pagamento” na página do produto e podem ser condição de desconto.' })]),
        h('div', { class: 'grid2' }, [A.field('Parcelas no cartão (0 = não mostrar)', count), A.field('Multiplicador do cartão', factor, 'Total no cartão = preço × este número (ex.: 1,187). Use 1 para sem acréscimo.')]), save]));
    return box;
  }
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
      table.replaceChildren(h('div', { class: 'qt-row qt-head', role: 'row' }, [h('span', { role: 'columnheader', text: 'Produto' }), h('span', { role: 'columnheader', text: 'Preço (R$)' }), h('span', { role: 'columnheader', text: 'Disponível' })]));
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
      var zero = items.filter(function (i) { return i.priceCents === 0; }).length;
      if (items.some(function (i) { return i.priceCents !== undefined && (isNaN(i.priceCents) || i.priceCents < 0); })) { toast('Há um preço inválido. Confira antes de salvar.', 'warn'); return; }
      if (zero && !confirm(zero + ' produto(s) ficarão sem preço e aparecerão como “Consultar preço”. Continuar?')) return;
      A.run(saveBtn, 'Salvando…', async function () { await api('/api/admin/products/quick', { items: items }); edits = {}; A.setDirty(false); await A.loadAll(); toast(items.length + (items.length === 1 ? ' produto atualizado' : ' produtos atualizados') + ' na loja.'); sync(); draw(); }).catch(function () {});
    });
    discard.addEventListener('click', function () { edits = {}; sync(); draw(); });
    q.addEventListener('input', draw); drawChips();
    if (!focusStock) main.append(priceSettings());
    main.append(A.head(focusStock ? 'Estoque' : 'Preços e estoque', focusStock ? 'Desligue o que acabou. O produto continua na loja como “Indisponível”.' : 'Altere quantos preços quiser e salve tudo de uma vez. As promoções continuam valendo por cima destes preços.'), h('div', { class: 'toolbar' }, [q]), chips, table, h('div', { class: 'savebar' }, [h('span', { class: 'bar-gap' }), discard, saveBtn]));
    draw(); sync();
  }

  /* ---------- fotos e vídeos ---------- */
  // Biblioteca: filtros, ordenação, seleção múltipla e exclusão segura. Quem decide o que pode sair é o
  // servidor (confere todos os usos de novo); o painel só mostra e pede confirmação.
  function bytes(n) { return n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  // Biblioteca (public/js/admin-media.js) em modo de gerenciamento: busca, filtros, grade/lista, versões,
  // refinamento retroativo (uma, várias ou em lote), aprovação e exclusão segura.
  function media(main) {
    var lib = { items: [], summary: null }, picked = {}, order = [], loading = true, M = window.AcantoMedia;
    var summary = h('p', { class: 'lib-summary muted small', 'aria-live': 'polite' });
    var count = h('span', { class: 'lib-count', 'aria-live': 'polite' });
    var delSel = h('button', { type: 'button', class: 'btn danger', text: 'Excluir selecionadas' });
    var refSel = h('button', { type: 'button', class: 'btn ghost', text: 'Refinar bordas', onclick: function () { M.batch(sel(), { onDone: load }); } });
    var apSel = h('button', { type: 'button', class: 'btn ghost', text: 'Aprovar', onclick: function () { approve(sel(), true, apSel); } });
    var unSel = h('button', { type: 'button', class: 'btn ghost', text: 'Remover aprovação', onclick: function () { approve(sel(), false, unSel); } });
    var clearSel = h('button', { type: 'button', class: 'btn ghost', text: 'Limpar seleção', onclick: function () { b.clear(); } });
    var bar = h('div', { class: 'savebar lib-bar', hidden: true }, [count, h('span', { class: 'bar-gap' }), clearSel, apSel, unSel, refSel, delSel]);
    var autoBtn = h('button', { type: 'button', class: 'btn ghost small', text: 'Refinamento automático em lote', onclick: function () {
      var list = lib.items.filter(function (m) { return m.kind === 'image' && m.edited && !m.refined && !m.approved && !m.independent; });
      if (!list.length) { toast('Todas as imagens sem fundo já foram refinadas ou estão aprovadas.'); return; }
      M.batch(list, { auto: true, onDone: load });
    } });
    function sel() { return lib.items.filter(function (m) { return picked[m.url]; }); }
    function onSel() {
      var items = sel(), n = items.length, imgs = items.filter(function (m) { return m.kind !== 'video'; });
      count.textContent = plural(n, 'selecionada', 'selecionadas');
      bar.hidden = !n; refSel.hidden = !imgs.length;
      apSel.hidden = !imgs.some(function (m) { return !m.approved; }); unSel.hidden = !imgs.some(function (m) { return m.approved; });
    }
    function actions(m) {
      var v = m.kind === 'video', out = [], extra = [];
      // Foto que já chegou sem fundo (PNG/WebP transparente) não passa por “Remover fundo”: vai direto para “Refinar”.
      if (!v && !m.edited && m.transparent !== true) out.push(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { var last = latestVersion(m.url); cutoutEditor(m.url, load, { target: last }); } }, [m.versions ? 'Ajustar fundo' : 'Remover fundo']));
      if (m.edited && m.source && m.options) out.push(h('button', { type: 'button', class: 'btn ghost small', title: 'Abre o editor do recorte com os ajustes desta versão', onclick: function () { cutoutEditor(m.source, load, { target: m.url }); } }, ['Ajustar']));
      // Refinar: em versões sem fundo e fotos já transparentes; nas originais de transparência desconhecida (enviadas
      // antes desta versão), fica no menu; foto opaca não tem o que refinar.
      var refine = function () { M.batch([m], { onDone: load }); };
      if (!v && (m.edited || m.transparent === true)) out.push(h('button', { type: 'button', class: 'btn ghost small', title: 'Refinar as bordas desta imagem (contorno, franja, pontinhos)', onclick: refine }, ['Refinar']));
      else if (!v && m.transparent !== false) extra.push(h('button', { type: 'button', class: 'link-btn', text: 'Refinar bordas', onclick: refine }));
      if (!v && (m.revs || m.rev)) extra.push(h('button', { type: 'button', class: 'link-btn', text: 'Versões (' + (m.revs + 1) + ')', onclick: function () { M.versions(m.url, load); } }));
      if (!v) extra.push(h('button', { type: 'button', class: 'link-btn', text: m.approved ? 'Remover aprovação' : 'Marcar como aprovada', title: 'Aprovadas ficam de fora do refinamento em lote', onclick: function (e) { approve([m], !m.approved, e.currentTarget); } }));
      if (m.edited && m.source) extra.push(h('button', { type: 'button', class: 'link-btn', title: 'Os produtos que usam esta versão voltam a usar a foto original', text: 'Voltar para a original', onclick: function () { restoreOriginal(m.url, m.source, load); } }));
      extra.push(h('button', { type: 'button', class: 'link-btn danger-link', text: 'Excluir', onclick: function () { deleteOne(m); } }));
      out.push(h('details', { class: 'mb-menu' }, [h('summary', { 'aria-label': 'Mais ações para ' + M.titleOf(m), title: 'Mais ações' }, [svg('more')]), h('div', { class: 'mb-menu-list' }, extra)]));
      return out;
    }
    function dupHead(key, g) {
      var unused = g.filter(function (m) { return !m.used; });
      var keep = g.filter(function (m) { return m.used; })[0] || g.slice().sort(function (a, c) { return Date.parse(a.createdAt) - Date.parse(c.createdAt); })[0];
      var extra = unused.filter(function (m) { return m !== keep; });
      return h('div', { class: 'lib-group-head' }, [h('h3', { text: plural(g.length, 'arquivo idêntico', 'arquivos idênticos') }),
        h('p', { class: 'hint', text: 'Mesmo conteúdo, byte a byte (SHA-256). ' + (extra.length ? 'Fica uma; as cópias sem uso podem sair.' : 'Todas estão em uso: troque nos produtos antes de excluir.') }),
        extra.length ? h('button', { type: 'button', class: 'link-btn', text: 'Selecionar ' + plural(extra.length, 'cópia sem uso', 'cópias sem uso'), onclick: function () { extra.forEach(function (m) { if (!picked[m.url]) { picked[m.url] = true; order.push(m.url); } }); b.draw(); onSel(); } }) : '']);
    }
    var b = M.browser({ items: function () { return lib.items; }, kind: 'both', mode: 'manage', selected: picked, order: order, onChange: onSel, actions: actions, onVersions: function () { load(); },
      extraTypes: [['video', 'Vídeos'], ['dup', 'Duplicidades']], groupHead: dupHead });

    async function load() {
      try { lib = await api('/api/admin/media/library'); }
      catch (e) { toast(e.message, 'error'); }
      loading = false;
      // Mantém a lista dos seletores do painel em sincronia com a biblioteca.
      data.media.length = 0; lib.items.forEach(function (m) { data.media.push(m); });
      Object.keys(picked).forEach(function (u) { if (!lib.items.some(function (m) { return m.url === u; })) { delete picked[u]; order.splice(order.indexOf(u), 1); } });
      draw();
    }
    function drawSummary() {
      var s = lib.summary; if (!s) { summary.replaceChildren(loading ? 'Carregando a biblioteca…' : ''); return; }
      var parts = [plural(s.count, 'arquivo', 'arquivos') + ' · ' + bytes(s.bytes), plural(s.unused, 'sem uso', 'sem uso')];
      var dupTxt = s.hashed ? plural(s.dupGroups, 'grupo de duplicidade', 'grupos de duplicidade') + (s.hashed < s.count ? ' entre ' + s.hashed + ' verificados' : '') : null;
      summary.replaceChildren(parts.join(' · ') + (dupTxt ? ' · ' + dupTxt : ''));
      if (s.hashed < s.count) summary.append(' · ', h('button', { type: 'button', class: 'link-btn', text: 'Verificar duplicidades (' + (s.count - s.hashed) + ' sem verificação)', onclick: function (e) { verify(e.currentTarget); } }));
      if (s.pendingCleanup) summary.append(h('br'), h('span', { class: 'lib-pending', text: plural(s.pendingCleanup, 'arquivo aguarda', 'arquivos aguardam') + ' limpeza no armazenamento (sem mídia na biblioteca). ' }),
        h('button', { type: 'button', class: 'link-btn', text: 'Limpar armazenamento', onclick: function (e) { cleanup(e.currentTarget); } }));
    }
    function latestVersion(url) {
      var v = lib.items.filter(function (m) { return m.source === url && !m.independent; }).sort(function (a, c) { return Date.parse(c.updatedAt || c.createdAt) - Date.parse(a.updatedAt || a.createdAt); })[0];
      return v ? v.url : null;
    }
    function draw() { drawSummary(); b.draw(); onSel(); }
    async function approve(items, on, btn) {
      var imgs = items.filter(function (m) { return m.kind !== 'video'; }); if (!imgs.length) return;
      try {
        await A.run(btn, on ? 'Aprovando…' : 'Removendo…', function () { return api('/api/admin/media/approve', { media: imgs.map(function (m) { return m.url; }), approved: on }); });
        toast(on ? plural(imgs.length, 'imagem aprovada', 'imagens aprovadas') + '. O refinamento em lote não mexe nelas.' : 'Aprovação removida.');
        await load();
      } catch (e) { /* toast já exibido */ }
    }
    function deleteOne(m) {
      var block = m.refs.filter(function (r) { return r.block; });
      if (block.length) { usedDialog(m, block); return; }
      var hist = m.refs.filter(function (r) { return !r.block; });
      A.confirmDialog('Excluir ' + (m.kind === 'video' ? 'este vídeo' : 'esta foto') + '?', 'Sai da biblioteca e do armazenamento de vez, com todas as versões guardadas. Não dá para desfazer.' + (hist.length ? ' ' + hist[0].label + '.' : ''), 'Excluir', true).then(function (go) { if (go) remove([m.url]); });
    }
    function usedDialog(m, block) {
      var d = h('dialog', { class: 'acanto-dialog wide', 'aria-labelledby': 'mu-t' });
      d.append(h('h2', { id: 'mu-t', text: 'Esta mídia está em uso' }), h('p', { class: 'muted', text: 'Para excluir, troque ou remova a mídia nestes lugares. Assim a loja nunca mostra imagem quebrada.' }),
        h('ul', { class: 'lib-reasons' }, block.map(function (r) { return h('li', { text: r.label }); })),
        h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn', text: 'Entendi', onclick: function () { d.close(); } })]));
      d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal();
    }
    delSel.addEventListener('click', function () {
      var items = sel(), used = items.filter(function (m) { return m.used; });
      var d = h('dialog', { class: 'acanto-dialog wide', 'aria-labelledby': 'md-t' });
      var ok = h('button', { type: 'button', class: 'btn danger', text: 'Excluir ' + plural(items.length - used.length, 'mídia', 'mídias') + ' sem uso', disabled: items.length === used.length, onclick: function () { d.close(); remove(items.map(function (m) { return m.url; }), delSel); } });
      d.append(h('h2', { id: 'md-t', text: 'Excluir ' + plural(items.length, 'mídia', 'mídias') + '?' }),
        h('p', { class: 'muted', text: 'As mídias sem uso saem da biblioteca e do armazenamento de vez, com todas as versões guardadas. Não dá para desfazer.' }),
        used.length ? h('div', {}, [h('h3', { class: 'co-h3', text: plural(used.length, 'está em uso e será preservada', 'estão em uso e serão preservadas') }),
          h('ul', { class: 'lib-reasons' }, used.map(function (m) { return h('li', {}, [m.kind === 'image' ? h('img', { src: M.srcOf(m), alt: '' }) : '', h('span', { text: M.titleOf(m) + ': ' + m.refs.filter(function (r) { return r.block; }).map(function (r) { return r.label; }).join(' · ') })]); }))]) : null,
        h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { d.close(); } }), ok]));
      d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal();
    });
    async function remove(urls, btn) {
      var run = btn ? function (fn) { return A.run(btn, 'Excluindo…', fn); } : function (fn) { return fn(); };
      try {
        var r = await run(function () { return api('/api/admin/media/delete', { media: urls }); });
        r.deleted.forEach(function (u) { delete picked[u]; var i = order.indexOf(u); if (i > -1) order.splice(i, 1); });
        await load();
        if (!r.kept.length && !r.storagePending.length) { toast(r.deleted.length === 1 ? 'Excluída.' : plural(r.deleted.length, 'mídia excluída', 'mídias excluídas') + '.'); return; }
        resultDialog(r);
      } catch (e) { if (!btn) toast(e.message, 'error'); }
    }
    function resultDialog(r) {
      var d = h('dialog', { class: 'acanto-dialog wide', 'aria-labelledby': 'mr-t' });
      d.append(h('h2', { id: 'mr-t', text: r.deleted.length ? plural(r.deleted.length, 'mídia excluída', 'mídias excluídas') : 'Nada foi excluído' }));
      if (r.kept.length) d.append(h('h3', { class: 'co-h3', text: plural(r.kept.length, 'preservada por estar em uso', 'preservadas por estarem em uso') }),
        h('ul', { class: 'lib-reasons' }, r.kept.map(function (k) {
          var m = lib.items.filter(function (x) { return x.url === k.url; })[0];
          return h('li', {}, [m && m.kind === 'image' ? h('img', { src: k.url, alt: '' }) : '', h('span', { text: k.reasons.join(' · ') })]);
        })));
      if (r.storagePending.length) d.append(h('p', { class: 'hint', text: 'O armazenamento não respondeu para ' + plural(r.storagePending.length, 'arquivo', 'arquivos') + '. Já saíram da biblioteca e ficaram listados para “Limpar armazenamento”; nada se perde de vista.' }));
      d.append(h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn', text: 'Entendi', onclick: function () { d.close(); } })]));
      d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal();
    }
    async function verify(btn) {
      try {
        var total = 0, r;
        do { r = await A.run(btn, 'Verificando…', function () { return api('/api/admin/media/hash', {}); }); total += r.done; } while (r.done > 0 && r.remaining > 0);
        await load();
        toast(r.failed ? total + ' verificados; ' + plural(r.failed, 'arquivo não pôde', 'arquivos não puderam') + ' ser lido(s) agora. Tente de novo mais tarde.' : 'Verificação concluída: ' + plural(lib.summary.dupGroups, 'grupo de duplicidade', 'grupos de duplicidade') + '.');
        if (lib.summary.dupGroups) b.setType('dup');
      } catch (e) { /* toast já exibido */ }
    }
    async function cleanup(btn) {
      if (!await A.confirmDialog('Limpar o armazenamento?', 'Apaga do armazenamento os arquivos que já não têm mídia na biblioteca (exclusões e envios interrompidos). Nenhuma mídia da biblioteca nem versão guardada é afetada.', 'Limpar')) return;
      try {
        var r = await A.run(btn, 'Limpando…', function () { return api('/api/admin/media/cleanup', {}); });
        await load();
        toast(r.removed + ' removido(s).' + (r.failed ? ' ' + r.failed + ' não respondeu(ram); tente de novo depois.' : '') + (r.remaining ? ' ' + r.remaining + ' ainda na fila.' : ''));
      } catch (e) { /* toast já exibido */ }
    }
    main.append(A.head('Fotos e vídeos', 'Tudo o que você enviar aqui pode ser usado nos produtos, no site e nas promoções. Em fotos com fundo liso, use “Remover fundo”; em fotos já sem fundo, “Refinar” limpa contorno, franja e pontinhos. A original e as versões anteriores continuam guardadas.', [autoBtn]),
      dropzone({ kind: 'both', multiple: true, label: 'Enviar fotos ou vídeos', hint: 'Arraste para cá ou clique. Fotos JPG, PNG ou WebP até 8 MB (PNG/WebP com fundo transparente ficam recortados na loja); vídeos MP4 ou WebM até 60 MB. Arquivo idêntico a um já enviado não é duplicado.', onDone: load }),
      summary, b.el, bar);
    draw(); load();
  }

  /* ----- remover fundo uniforme: prévia antes/depois, ajustes, salvar como nova foto, trocar nos produtos -----
     O servidor calcula a base do recorte (só quando muda tolerância ou "vãos internos"); suavização,
     refinamento avançado e pincel são aplicados aqui no navegador, na hora. Só "Salvar" grava. */
  function cutoutEditor(url, done, eo) {
    eo = eo || {};
    // "Ajustar": parte dos ajustes da versão tratada e, por padrão, SUBSTITUI essa versão (sem nova cópia).
    var cur = eo.target ? data.media.filter(function (m) { return m.url === eo.target; })[0] : null, prev = cur && cur.options;
    var mode = { v: eo.target ? 'replace' : 'new' };
    var num = function (v, d) { return typeof v === 'number' ? v : d; };
    var opts = { tolerance: prev && typeof prev.tolerance === 'number' ? prev.tolerance : null, feather: num(prev && prev.feather, 1), holes: !!(prev && prev.holes),
      shrink: num(prev && prev.shrink, 0), smooth: num(prev && prev.smooth, 0), decontam: num(prev && prev.decontam, 0), specks: num(prev && prev.specks, 0) };
    var suggested = null, seq = 0, timer = 0, last = null, strokes = [], nStrokes = 0, ready = false;
    var d = h('dialog', { class: 'acanto-dialog cutout', 'aria-labelledby': 'co-t' });
    var close = h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [svg('close')]);
    var view = window.AcantoCutoutView.create({ onStroke: onStroke, onSpecks: onSpecks });
    var status = h('div', { class: 'co-status', role: 'status', 'aria-live': 'polite' });
    var tol = h('input', { type: 'range', min: '2', max: '80', step: '1', value: String(opts.tolerance || 18) }), tolOut = h('output', { text: opts.tolerance ? String(opts.tolerance) : 'automática' });
    var fea = h('input', { type: 'range', min: '0', max: '4', step: '0.5', value: String(opts.feather) }), feaOut = h('output', { text: opts.feather + ' px' });
    var holes = A.toggle('Remover também vãos internos', opts.holes, 'Áreas fechadas com a cor do fundo, como o vão de uma alça ou de um aro. Deixe desligado se o produto tem partes dessa cor.');
    var auto = h('button', { type: 'button', class: 'link-btn', text: 'Usar a sugerida', onclick: function () { opts.tolerance = null; if (suggested) tol.value = suggested; tolOut.textContent = 'automática'; schedule(); } });
    var save = h('button', { type: 'button', class: 'btn', text: eo.target ? 'Substituir versão sem fundo' : 'Salvar como nova foto', disabled: true });
    var scope = h('div', { class: 'co-scope', 'aria-live': 'polite' }), modeBox = h('div', { class: 'co-mode' });
    if (eo.target) {
      [['replace', 'Substituir a versão sem fundo', 'Mesmo arquivo, atualizado em todos os lugares que já usam esta versão. A original continua guardada.'], ['new', 'Salvar como nova cópia', 'A versão atual fica como está; a nova entra na biblioteca.']].forEach(function (x, i) {
        var id = 'comode' + x[0], r = h('input', { type: 'radio', name: 'comode', id: id, checked: i === 0 });
        r.addEventListener('change', function () { mode.v = x[0]; save.textContent = x[0] === 'replace' ? 'Substituir versão sem fundo' : 'Salvar como nova cópia'; scope.hidden = x[0] !== 'replace'; });
        modeBox.append(h('label', { class: 'co-mode-opt', for: id }, [r, h('span', {}, [h('b', { text: x[1] }), h('small', { text: x[2] })])]));
        if (i === 0) modeBox.append(scope);
      });
      A.api('/api/admin/media/usage?media=' + encodeURIComponent(eo.target)).then(function (u) {
        var used = u.refs.filter(function (r) { return r.block; });
        scope.replaceChildren(used.length ? h('p', { class: 'hint' }, ['A substituição vale na hora em: ', h('b', { text: used.map(function (r) { return r.label; }).join(' · ') })]) : h('p', { class: 'hint', text: 'Esta versão ainda não está em uso em nenhum lugar.' }));
      }).catch(function () {});
    }
    var keep = h('button', { type: 'button', class: 'btn ghost', text: 'Manter a original', onclick: function () { d.close(); } });
    var pick = h('input', { type: 'file', accept: 'image/png,image/webp', class: 'sr-only', id: 'co-up' });
    var upl = h('label', { for: 'co-up', class: 'link-btn', text: 'Enviar uma versão já recortada (PNG/WebP)' });

    /* ---- Refinamento avançado (recolhido): só para fotos difíceis ---- */
    function slider(id, label, min, max, step, value, fmt, hint) {
      var input = h('input', { type: 'range', id: id, min: String(min), max: String(max), step: String(step), value: String(value) }), out = h('output', { for: id, text: fmt(value) });
      var wrap = h('div', { class: 'afield' }, [h('label', { for: id }, [label + ' ', out]), input, hint ? h('small', { class: 'hint', text: hint }) : null]);
      return { el: wrap, input: input, out: out, set: function (v) { input.value = String(v); out.textContent = fmt(v); } };
    }
    var px = function (v) { return +v ? String(v).replace('.', ',') + ' px' : 'desligado'; };
    var adv = {
      shrink: slider('co-shrink', 'Remover contorno', 0, 5, 0.5, opts.shrink, px, 'Recua a borda externa para tirar contorno claro ou halo. Cabos, hastes e pontas finas não são tocados.'),
      smooth: slider('co-smooth', 'Suavizar bordas', 0, 5, 0.5, opts.smooth, function (v) { return +v ? String(v).replace('.', ',') : 'desligado'; }, 'Arredonda serrilhados do contorno. Age só na transparência: o produto não fica desfocado.'),
      decontam: slider('co-decontam', 'Remover resíduos de cor', 0, 100, 5, opts.decontam, function (v) { return +v ? v + '%' : 'desligado'; }, 'Tira o tom do fundo que ficou grudado na borda (franja branca ou cinza). Cores do próprio produto ficam.'),
      specks: slider('co-specks', 'Limpar resíduos isolados', 0, 5, 1, opts.specks, function (v) { return +v ? ['', 'só pontinhos', 'pequenos', 'médios', 'maiores', 'bem maiores'][v] : 'desligado'; }, null)
    };
    var speckInfo = h('p', { class: 'hint co-speck-info', 'aria-live': 'polite' });
    var showMarks = A.toggle('Marcar no resultado', true, 'Círculos vermelhos mostram o que vai sair. Confira antes de salvar.');
    showMarks.input.addEventListener('change', function () { view.showSpecks(showMarks.input.checked); });
    var tools = h('div', { class: 'segment co-tools', role: 'radiogroup', 'aria-label': 'Ferramenta' });
    [['move', 'Mover'], ['e', 'Borracha'], ['r', 'Restaurar']].forEach(function (x, i) {
      var id = 'cot' + x[0], r = h('input', { type: 'radio', name: 'cot', id: id, class: 'sr-only', checked: i === 0 });
      r.addEventListener('change', function () { view.setTool(x[0]); toolHint.textContent = TOOL_HINT[x[0]]; });
      tools.append(r, h('label', { for: id, text: x[1] }));
    });
    var TOOL_HINT = { move: 'Arraste para mover a imagem ampliada. Dois cliques ampliam.', e: 'Pinte sobre o que sobrou do fundo: some só da transparência.', r: 'Pinte onde sumiu parte do produto: volta exatamente a foto original.' };
    var toolHint = h('small', { class: 'hint', text: TOOL_HINT.move });
    var bSize = slider('co-bsize', 'Tamanho do pincel', 2, 160, 1, 24, function (v) { return v + ' px'; }, null);
    var bSoft = slider('co-bsoft', 'Suavidade do pincel', 0, 100, 5, 50, function (v) { return v + '%'; }, null);
    function brush() { view.setBrush(+bSize.input.value, 1 - (+bSoft.input.value) / 100); }
    [bSize, bSoft].forEach(function (s) { s.input.addEventListener('input', function () { s.out.textContent = s.input.id === 'co-bsize' ? s.input.value + ' px' : s.input.value + '%'; brush(); }); });
    brush();
    var undoB = h('button', { type: 'button', class: 'btn ghost small', text: 'Desfazer', disabled: true }), redoB = h('button', { type: 'button', class: 'btn ghost small', text: 'Refazer', disabled: true });
    var resetB = h('button', { type: 'button', class: 'btn ghost small', text: 'Restaurar ajustes' });
    var advBox = h('details', { class: 'co-adv' }, [
      h('summary', {}, [h('b', { text: 'Refinamento avançado' }), h('small', { text: 'Só se sobrar contorno, halo ou pontinhos. Tudo aparece na hora; nada é gravado até salvar.' })]),
      h('div', { class: 'co-adv-grid' }, [adv.shrink.el, adv.smooth.el, adv.decontam.el,
        h('div', { class: 'afield co-specks' }, [adv.specks.el, speckInfo, showMarks.el])]),
      h('div', { class: 'co-manual' }, [h('h3', { class: 'co-h4', text: 'Ajuste manual' }), tools, toolHint,
        h('div', { class: 'co-adv-grid' }, [bSize.el, bSoft.el]),
        h('div', { class: 'co-history' }, [undoB, redoB, h('span', { class: 'bar-gap' }), resetB])])
    ]);
    advBox.addEventListener('toggle', function () { d.classList.toggle('co-wide', advBox.open); });

    // Com o refinamento aberto (telas largas), a imagem fica fixa à esquerda e os controles rolam à direita.
    var body = h('div', { class: 'co-body' }, [
      h('div', { class: 'co-visual' }, [
        h('div', { class: 'co-panes' }, [h('figure', { class: 'co-fig co-before' }, [h('div', { class: 'co-pane' }, [h('img', { src: url, alt: 'Foto original' })]), h('figcaption', { text: 'Antes' })]),
          h('figure', { class: 'co-fig co-after' }, [view.el, h('figcaption', {}, ['Depois', view.backs])])]),
        view.bar]),
      h('div', { class: 'co-side' }, [status,
      h('div', { class: 'co-controls' }, [
        h('div', { class: 'afield' }, [h('label', { for: 'co-tol' }, ['Tolerância ', tolOut]), tol, h('small', { class: 'hint' }, ['Aumente se sobrou fundo; diminua se partes claras do produto sumiram. ', auto])]),
        h('div', { class: 'afield' }, [h('label', { for: 'co-fea' }, ['Suavização da borda ', feaOut]), fea]),
        holes.el]),
      advBox])]);
    tol.id = 'co-tol'; fea.id = 'co-fea';
    d.append(close, h('h2', { id: 'co-t', text: 'Remover fundo' }),
      h('p', { class: 'muted', text: 'Só sai a cor das bordas que estiver ligada a elas: partes do produto da mesma cor, no meio da foto, ficam. Nada muda na loja até você salvar e escolher onde usar.' }),
      body, modeBox, h('div', { class: 'cf-actions co-actions' }, [pick, upl, h('span', { class: 'bar-gap' }), keep, save]));

    /* ---- histórico do refinamento (desfazer/refazer): ajustes avançados + pinceladas ---- */
    var KEYS = ['shrink', 'smooth', 'decontam', 'specks'];
    function snap() { var o = { n: nStrokes }; KEYS.forEach(function (k) { o[k] = opts[k]; }); return o; }
    var hist = [], hi = -1;
    function commit() {
      var s = snap(), top = hist[hi];
      if (top && KEYS.every(function (k) { return top[k] === s[k]; }) && top.n === s.n) return;
      hist = hist.slice(0, hi + 1); hist.push(s); hi = hist.length - 1; syncHist();
    }
    function syncHist() { undoB.disabled = hi <= 0; redoB.disabled = hi >= hist.length - 1; resetB.disabled = !nStrokes && KEYS.every(function (k) { return !opts[k]; }); }
    function apply(s) {
      KEYS.forEach(function (k) { opts[k] = s[k]; adv[k].set(s[k]); });
      if (s.n !== nStrokes) { nStrokes = s.n; view.setStrokes(strokes.slice(0, nStrokes)); }
      view.setAuto(opts); syncHist();
    }
    undoB.addEventListener('click', function () { if (hi > 0) { hi--; apply(hist[hi]); } });
    redoB.addEventListener('click', function () { if (hi < hist.length - 1) { hi++; apply(hist[hi]); } });
    resetB.addEventListener('click', function () { var z = { n: 0 }; KEYS.forEach(function (k) { z[k] = 0; }); apply(z); commit(); toast('Refinamento zerado. Use “Desfazer” para voltar.'); });
    function onStroke(s) { strokes = strokes.slice(0, nStrokes); strokes.push(s); nStrokes = strokes.length; commit(); }
    function onSpecks(info) {
      speckInfo.textContent = !opts.specks ? 'Desligado: nada é removido.' : info.count ? info.count + (info.count === 1 ? ' grupo pequeno solto vai sair.' : ' grupos pequenos soltos vão sair.') + ' Objetos grandes, acessórios e outras vistas ficam.' : 'Nenhum grupo solto desse tamanho.';
      showMarks.el.hidden = !opts.specks || !info.count;
    }
    KEYS.forEach(function (k) {
      adv[k].input.addEventListener('input', function () { opts[k] = +adv[k].input.value; adv[k].set(opts[k]); view.setAuto(opts); syncHist(); });
      adv[k].input.addEventListener('change', commit);
    });
    d.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return;
      e.preventDefault(); (e.shiftKey ? redoB : undoB).click();
    });

    function quality(st) {
      var label = { boa: 'Recorte limpo', atencao: 'Confira antes de usar', ruim: 'Recorte de baixa qualidade' }[st.quality];
      status.className = 'co-status q-' + st.quality;
      status.replaceChildren(h('b', { text: label }), h('span', { text: ' · fundo ' + st.background + ', ' + Math.round(st.removed * 100) + '% da foto removida.' }),
        st.notes.length ? h('ul', {}, st.notes.map(function (n) { return h('li', { text: n }); })) : '',
        st.quality === 'ruim' ? h('p', { class: 'hint', text: 'Você pode manter a foto original ou enviar uma versão já recortada.' }) : '');
    }
    /** Base do recorte: só tolerância e vãos internos vão ao servidor; o resto é calculado aqui. */
    async function preview() {
      var my = ++seq; view.busy(true); save.disabled = true;
      try {
        var r = await A.api('/api/admin/media/cutout/base', { media: url, options: { tolerance: opts.tolerance, holes: opts.holes } });
        if (my !== seq || !d.open) return;
        view.setAuto(opts); await view.load(r);
        if (my !== seq || !d.open) return;
        last = r; suggested = r.stats.suggested; ready = true;
        if (opts.tolerance === null) { tol.value = r.stats.tolerance; tolOut.textContent = r.stats.tolerance + ' (automática)'; }
        quality(r.stats); save.disabled = false;
      } catch (e) {
        if (my !== seq) return;
        status.className = 'co-status q-ruim'; status.replaceChildren(h('b', { text: e.message }));
        if (/transparente/.test(e.message)) save.disabled = true; else save.disabled = !ready;
      } finally { if (my === seq) view.busy(false); }
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(preview, 320); }
    tol.addEventListener('input', function () { opts.tolerance = +tol.value; tolOut.textContent = tol.value; schedule(); });
    fea.addEventListener('input', function () { opts.feather = +fea.value; feaOut.textContent = fea.value + ' px'; view.setAuto(opts); });
    holes.input.addEventListener('change', function () { opts.holes = holes.input.checked; schedule(); });
    function payload() {
      var o = {}; Object.keys(opts).forEach(function (k) { o[k] = opts[k]; });
      var sz = view.size(); o.paint = nStrokes ? { w: sz.w, h: sz.h, strokes: strokes.slice(0, nStrokes) } : null;
      return o;
    }
    save.addEventListener('click', function () {
      var warn = last && last.stats.quality === 'ruim';
      (warn ? A.confirmDialog('Salvar mesmo assim?', 'O recorte foi avaliado como de baixa qualidade. A original continua na biblioteca.', 'Salvar') : Promise.resolve(true)).then(function (go) {
        if (!go) return;
        A.run(save, 'Salvando…', async function () {
          var body = { media: url, options: payload(), mode: mode.v }; if (mode.v === 'replace') body.target = eo.target;
          var r = await A.api('/api/admin/media/cutout/save', body);
          if (r.mode === 'replace') {
            var n = r.usage.refs.filter(function (x) { return x.block; }).length;
            toast(r.unchanged ? 'Nenhuma diferença para a versão atual: nada foi gravado.' : 'Versão sem fundo atualizada' + (n ? ' em ' + n + (n === 1 ? ' lugar' : ' lugares') : '') + '. Nenhuma cópia nova foi criada.');
            d.close(); done(); return;
          }
          if (r.reused) toast('Essa versão já existia na biblioteca: nada foi duplicado.');
          done(); useVersion(d, url, r.url, r.usage);
        }).catch(function () {});
      });
    });
    pick.addEventListener('change', function () {
      if (!pick.files.length) return;
      A.run(save, 'Enviando…', async function () {
        var u = (await A.uploadFiles(pick.files, 'image', url))[0];
        var usage = await A.api('/api/admin/media/usage?media=' + encodeURIComponent(url));
        done(); useVersion(d, url, u, usage);
      }).catch(function () {});
    });
    d.addEventListener('close', function () { seq++; clearTimeout(timer); d.remove(); });
    document.body.append(d); d.showModal();
    // Versão já ajustada com o pincel: busca as pinceladas salvas para continuar de onde parou.
    (prev && prev.painted ? A.api('/api/admin/media/cutout/edit?media=' + encodeURIComponent(eo.target)).then(function (r) {
      var p = r.options && r.options.paint; if (p && p.strokes) { strokes = p.strokes.slice(); nStrokes = strokes.length; view.setStrokes(strokes); }
    }).catch(function () { toast('Não deu para carregar o ajuste manual anterior; os demais ajustes foram mantidos.', 'warn'); }) : Promise.resolve()).then(function () {
      commit(); if (Object.keys(opts).some(function (k) { return KEYS.indexOf(k) >= 0 && opts[k]; }) || nStrokes) advBox.open = true;
      onSpecks({ count: 0 }); preview();
    });
  }

  /** Depois de salvar: escolher em quais produtos a nova versão entra (nada muda sem confirmação). */
  function useVersion(d, from, to, usage) {
    d.replaceChildren(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [svg('close')]), h('h2', { id: 'co-t', text: 'Foto salva na biblioteca' }));
    var preview = h('div', { class: 'co-saved' }, [h('div', { class: 'co-pane bg-dark' }, [h('img', { src: to, alt: 'Nova versão sem fundo' })]),
      h('p', { class: 'muted', text: 'A original continua guardada. Para voltar atrás depois, use “Voltar para a original” na biblioteca.' })]);
    d.append(preview);
    if (!usage.products.length) {
      d.append(h('p', { text: 'Nenhum produto usa a foto original. Escolha a nova versão ao editar um produto.' }),
        usage.elsewhere ? h('p', { class: 'hint', text: 'A original aparece em ' + usage.elsewhere + ' lugar(es) do site; troque lá pelo editor do site, se quiser.' }) : '',
        h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn', text: 'Concluir', onclick: function () { d.close(); } })]));
      return;
    }
    var checks = usage.products.map(function (p) { var t = A.toggle(p.name, true, p.where.join(' · ') + (p.published ? '' : ' · rascunho')); t.id = p.id; return t; });
    var go = h('button', { type: 'button', class: 'btn', text: 'Trocar nos produtos marcados' });
    go.addEventListener('click', function () {
      var ids = checks.filter(function (c) { return c.input.checked; }).map(function (c) { return c.id; });
      if (!ids.length) { A.toast('Marque pelo menos um produto, ou escolha “Agora não”.', 'warn'); return; }
      A.run(go, 'Trocando…', async function () {
        var r = await A.api('/api/admin/media/replace', { from: from, to: to, productIds: ids });
        await A.loadAll(); d.close();
        A.toast(r.count + (r.count === 1 ? ' produto passou' : ' produtos passaram') + ' a usar a foto sem fundo.', null, { label: 'Desfazer', run: function () { A.api('/api/admin/media/replace', { from: to, to: from, productIds: ids }).then(function () { A.loadAll(); A.toast('Foto original de volta.'); }); } });
      }).catch(function () {});
    });
    d.append(h('h3', { class: 'co-h3', text: 'Usar nos produtos?' }), h('p', { class: 'muted', text: 'Estes produtos usam a foto original. A troca vale na loja assim que você confirmar.' }),
      h('div', { class: 'co-list' }, checks.map(function (c) { return c.el; })),
      usage.elsewhere ? h('p', { class: 'hint', text: 'A original também aparece em ' + usage.elsewhere + ' lugar(es) do site; troque lá pelo editor do site, se quiser.' }) : '',
      h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn ghost', text: 'Agora não', onclick: function () { d.close(); } }), go]));
  }

  /** Volta a foto original nos produtos que usam esta versão tratada. A versão continua na biblioteca. */
  async function restoreOriginal(version, original, done) {
    var usage = await A.api('/api/admin/media/usage?media=' + encodeURIComponent(version)).catch(function (e) { A.toast(e.message, 'error'); return null; });
    if (!usage) return;
    if (!usage.products.length) { A.toast('Nenhum produto usa esta versão. A original continua na biblioteca, pronta para usar.'); return; }
    var names = usage.products.map(function (p) { return p.name; }).join(', ');
    if (!await A.confirmDialog('Voltar para a foto original?', 'Os produtos a seguir voltam a usar a foto com o fundo original: ' + names + '. A versão sem fundo continua na biblioteca.', 'Voltar para a original')) return;
    try {
      var r = await A.api('/api/admin/media/replace', { from: version, to: original, productIds: usage.products.map(function (p) { return p.id; }) });
      await A.loadAll(); done(); A.toast(r.count + (r.count === 1 ? ' produto voltou' : ' produtos voltaram') + ' para a foto original.');
    } catch (e) { A.toast(e.message, 'error'); }
  }

  window.AcantoAdminPages = { dashboard: dashboard, products: function (main, id) { if (id) productWizard(main, id); else productsList(main); }, prices: quickPrices, media: media };
})();
