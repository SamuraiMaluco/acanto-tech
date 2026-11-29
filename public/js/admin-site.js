/* "Personalizar site" (construtor modular) e "Promoções" do painel administrativo.
   Tudo é montado com nós de DOM e valores de campo; nada digitado vira HTML.
   O servidor valida cada componente com um schema próprio e só aceita mídias da biblioteca
   e links internos. A pré-visualização é a vitrine real (preview.html) recebendo o rascunho. */
(function () {
  'use strict';
  var A = window.AcantoAdmin, h = A.h, svg = A.svg, iconBtn = A.iconBtn, toast = A.toast, api = A.api, data = A.data;
  var uid = function () { return 'c' + Math.random().toString(36).slice(2, 10); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var SLOTS = [['topo', 'Depois do topo', 'Logo abaixo da manchete e do carrossel de destaques'], ['meio', 'Depois da animação 3D', 'Entre o celular 3D e o catálogo'], ['catalogo', 'Depois do catálogo', 'Abaixo de todas as prateleiras de produtos'], ['final', 'Antes das dúvidas', 'Depois de "Sobre a loja", antes das perguntas frequentes']];
  var FIXED = ['Manchete e carrossel de destaques', 'Animação 3D do celular', 'Catálogo completo com filtros', 'Como comprar e Sobre a loja', 'Dúvidas frequentes e rodapé'];
  var PALETTE = [['#f7d046', 'Amarelo da marca'], ['#ff5a36', 'Vermelho de urgência'], ['#2fbf71', 'Verde'], ['#5b8def', 'Azul'], ['#f5f5f7', 'Branco']];
  var ACTIONS = { draft: 'Rascunho salvo', publish: 'Publicado', unpublish: 'Despublicado', delete: 'Excluído', restore: 'Versão restaurada', duplicate: 'Criado como cópia' };

  /* ---------- catálogo de componentes ---------- */
  var T = {
    heading: { label: 'Título e subtítulo', group: 'Texto', hint: 'Abre um espaço ou separa assuntos.', make: function () { return { title: '', subtitle: '', size: 'lg' }; } },
    text: { label: 'Texto formatado', group: 'Texto', hint: 'Parágrafos com negrito, itálico e listas.', make: function () { return { body: '' }; } },
    description: { label: 'Descrição profissional', group: 'Texto', hint: 'Título, texto e botão opcional.', make: function () { return { title: '', body: '', button: null }; } },
    list: { label: 'Lista', group: 'Texto', hint: 'Itens com marcador, número ou visto.', make: function () { return { title: '', items: [''], style: 'checks' }; } },
    specs: { label: 'Especificações técnicas', group: 'Texto', hint: 'Tabela de campo e valor.', make: function () { return { title: '', rows: [['', '']] }; } },
    benefits: { label: 'Benefícios', group: 'Texto', hint: 'Até 8 vantagens com título curto.', make: function () { return { title: '', items: [{ title: '', text: '' }] }; } },
    compare: { label: 'Comparativo', group: 'Texto', hint: 'Compare até 4 modelos lado a lado.', make: function () { return { title: '', columns: ['', ''], rows: [{ label: '', values: ['', ''] }] }; } },
    testimonials: { label: 'Depoimentos', group: 'Texto', hint: 'Depoimentos reais de clientes.', make: function () { return { title: '', items: [{ quote: '', author: '', detail: '' }] }; } },
    faq: { label: 'Perguntas frequentes', group: 'Texto', hint: 'Perguntas que abrem e fecham.', make: function () { return { title: '', items: [{ q: '', a: '' }] }; } },
    shelf: { type: 'products', label: 'Prateleira de produtos', group: 'Produtos', hint: 'Cartões em rolagem lateral.', make: function () { return { title: '', productIds: [], layout: 'shelf' }; } },
    carousel: { type: 'products', label: 'Carrossel de produtos', group: 'Produtos', hint: 'Um produto grande por vez.', make: function () { return { title: '', productIds: [], layout: 'carousel' }; } },
    grid: { type: 'products', label: 'Grade de produtos', group: 'Produtos', hint: 'Cartões em linhas e colunas.', make: function () { return { title: '', productIds: [], layout: 'grid' }; } },
    featured: { label: 'Produto em destaque', group: 'Produtos', hint: 'Um produto com foto grande e texto.', make: function () { return { productId: '', title: '', text: '', side: 'left' }; } },
    image: { label: 'Fotografia', group: 'Mídia', hint: 'Uma foto com legenda e link opcionais.', make: function () { return { src: '', alt: '', ratio: 'auto', caption: '', link: null }; } },
    gallery: { label: 'Galeria de fotos', group: 'Mídia', hint: 'Várias fotos em grade ou rolagem.', make: function () { return { images: [], layout: 'grid' }; } },
    mosaic: { label: 'Mosaico', group: 'Mídia', hint: '3 a 5 fotos em composição.', make: function () { return { tiles: [] }; } },
    video: { label: 'Vídeo', group: 'Mídia', hint: 'Vídeo próprio, YouTube ou Vimeo.', make: function () { return { source: 'youtube', src: '', videoId: '', title: '', poster: '', autoplay: false }; } },
    banner: { label: 'Banner', group: 'Mídia', hint: 'Imagem larga com título e botão.', make: function () { return { image: '', title: '', text: '', button: null, tone: 'dark', height: 'md' }; } },
    button: { label: 'Botão de ação', group: 'Ação', hint: 'Leva a um produto, categoria ou WhatsApp.', make: function () { return { button: { label: '', link: { kind: 'whatsapp', text: '' }, style: 'primary' } }; } },
    countdown: { label: 'Temporizador', group: 'Ação', hint: 'Contagem regressiva até uma data.', make: function () { return { title: '', until: new Date(Date.now() + 7 * 864e5).toISOString(), doneText: '' }; } },
    divider: { label: 'Divisor', group: 'Ação', hint: 'Linha ou espaço entre blocos.', make: function () { return { style: 'line' }; } },
    announcement: { label: 'Barra de anúncio', group: 'Página inteira', hint: 'Faixa no topo de todas as páginas.', make: function () { return { text: '', link: null }; } },
    popup: { label: 'Pop-up', group: 'Página inteira', hint: 'Janela com imagem ou vídeo.', make: function () { return { title: '', text: '', image: '', videoSource: 'none', src: '', videoId: '', button: null, frequency: 'session' }; } }
  };
  function typeKey(c) { return c.type === 'products' ? ({ shelf: 'shelf', carousel: 'carousel', grid: 'grid' }[c.layout] || 'shelf') : c.type; }
  function newComponent(key) { var t = T[key]; return Object.assign({ type: t.type || key, id: uid(), span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null }, t.make()); }
  function productName(id) { var p = data.products.filter(function (x) { return x.id === id; })[0]; return p ? p.name : id; }
  function summary(c) {
    switch (c.type) {
      case 'heading': case 'description': case 'banner': case 'countdown': case 'popup': case 'video': return c.title || 'Sem título';
      case 'text': return (c.body || 'Sem texto').slice(0, 80);
      case 'list': return c.items.filter(Boolean).length + ' itens' + (c.title ? ' · ' + c.title : '');
      case 'specs': return c.rows.length + ' linhas' + (c.title ? ' · ' + c.title : '');
      case 'benefits': case 'testimonials': case 'faq': return c.items.length + ' itens' + (c.title ? ' · ' + c.title : '');
      case 'compare': return c.columns.filter(Boolean).join(' × ') || 'Comparativo';
      case 'products': return c.productIds.length + (c.productIds.length === 1 ? ' produto' : ' produtos') + (c.title ? ' · ' + c.title : '');
      case 'featured': return c.productId ? productName(c.productId) : 'Escolha o produto';
      case 'image': return c.alt || (c.src ? 'Foto escolhida' : 'Escolha a foto');
      case 'gallery': return c.images.length + ' fotos';
      case 'mosaic': return c.tiles.length + ' fotos';
      case 'button': return c.button.label || 'Botão sem texto';
      case 'divider': return c.style === 'line' ? 'Linha' : 'Espaço';
      case 'announcement': return c.text || 'Sem texto';
    }
    return '';
  }

  /* ---------- validação amigável (o servidor revalida tudo) ---------- */
  function need(v) { return typeof v === 'string' ? v.trim().length > 0 : !!v; }
  function linkOk(l) { if (!l) return true; return l.kind === 'whatsapp' ? need(l.text) : l.kind === 'page' ? need(l.page) : need(l.id); }
  function btnOk(b) { return !b || (need(b.label) && linkOk(b.link)); }
  function checkComponent(c) {
    var m = null;
    switch (c.type) {
      case 'heading': if (!need(c.title)) m = 'escreva o título'; break;
      case 'text': if (!need(c.body)) m = 'escreva o texto'; break;
      case 'description': if (!need(c.title) || !need(c.body)) m = 'preencha título e texto'; else if (!btnOk(c.button)) m = 'complete o botão (texto e destino)'; break;
      case 'list': if (!c.items.length || c.items.some(function (x) { return !need(x); })) m = 'preencha todos os itens (ou remova os vazios)'; break;
      case 'specs': if (c.rows.some(function (r) { return !need(r[0]) || !need(r[1]); })) m = 'preencha campo e valor de cada linha'; break;
      case 'benefits': if (c.items.some(function (x) { return !need(x.title); })) m = 'todo benefício precisa de título'; break;
      case 'compare': if (c.columns.some(function (x) { return !need(x); })) m = 'dê nome a todas as colunas'; else if (c.rows.some(function (r) { return !need(r.label); })) m = 'dê nome a todas as linhas'; break;
      case 'testimonials': if (c.items.some(function (x) { return !need(x.quote) || !need(x.author); })) m = 'todo depoimento precisa de texto e autor'; break;
      case 'faq': if (c.items.some(function (x) { return !need(x.q) || !need(x.a); })) m = 'preencha pergunta e resposta'; break;
      case 'products': if (!c.productIds.length) m = 'escolha pelo menos um produto'; break;
      case 'featured': if (!c.productId) m = 'escolha o produto'; break;
      case 'image': if (!c.src) m = 'escolha a foto'; else if (!need(c.alt)) m = 'descreva a foto (texto alternativo)'; else if (!linkOk(c.link)) m = 'complete o destino do link'; break;
      case 'gallery': if (c.images.length < 2) m = 'escolha pelo menos 2 fotos'; else if (c.images.some(function (i) { return !need(i.alt); })) m = 'descreva todas as fotos'; break;
      case 'mosaic': if (c.tiles.length < 3) m = 'escolha de 3 a 5 fotos'; else if (c.tiles.some(function (i) { return !need(i.alt); })) m = 'descreva todas as fotos'; break;
      case 'video': if (!need(c.title)) m = 'dê um título ao vídeo'; else if (c.source === 'upload' ? !c.src : !c.videoId) m = c.source === 'upload' ? 'envie o vídeo' : 'cole o link do vídeo'; break;
      case 'banner': if (!need(c.title)) m = 'escreva o título'; else if (!btnOk(c.button)) m = 'complete o botão (texto e destino)'; break;
      case 'button': if (!btnOk(c.button)) m = 'complete o texto e o destino do botão'; break;
      case 'countdown': if (!need(c.title) || !c.until) m = 'preencha título e data final'; break;
      case 'announcement': if (!need(c.text)) m = 'escreva o anúncio'; else if (!linkOk(c.link)) m = 'complete o destino do link'; break;
      case 'popup': if (!need(c.title)) m = 'escreva o título'; else if (c.videoSource === 'none' && !c.image) m = 'escolha uma imagem ou um vídeo'; else if (c.videoSource === 'youtube' && !c.videoId) m = 'cole o link do YouTube'; else if (c.videoSource === 'upload' && !c.src) m = 'envie o vídeo'; else if (!btnOk(c.button)) m = 'complete o botão'; break;
    }
    if (!m && c.startsAt && c.endsAt && c.startsAt >= c.endsAt) m = 'o término precisa ser depois do início';
    return m;
  }

  /* ---------- campos ---------- */
  function onChangeFactory(changed) { return function () { A.setDirty(true); changed(); }; }
  function fld(label, input, hint) { return A.field(label, input, hint); }
  function fText(o, k, label, opt, ch) {
    opt = opt || {};
    var i = opt.multiline ? h('textarea', { rows: String(opt.rows || 3), maxlength: String(opt.max || 300), placeholder: opt.placeholder || '' }) : h('input', { maxlength: String(opt.max || 160), placeholder: opt.placeholder || '' });
    i.value = o[k] || ''; i.addEventListener('input', function () { o[k] = i.value; ch(); });
    return fld(label, i, opt.hint);
  }
  function fSelect(o, k, label, options, ch, hint) {
    var s = h('select', {}, options.map(function (x) { return h('option', { value: x[0], text: x[1] }); })); s.value = o[k];
    s.addEventListener('change', function () { o[k] = s.value; ch(); });
    return fld(label, s, hint);
  }
  function fSegment(o, k, label, options, ch) {
    var name = 'seg' + uid(), g = h('div', { class: 'segment', role: 'radiogroup', 'aria-label': label });
    options.forEach(function (x) {
      var id = name + x[0], r = h('input', { type: 'radio', name: name, id: id, value: x[0], checked: o[k] === x[0], class: 'sr-only' });
      r.addEventListener('change', function () { o[k] = x[0]; ch(); });
      g.append(r, h('label', { for: id, text: x[1] }));
    });
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: label }), g]);
  }
  function fDate(o, k, label, ch, hint, required) {
    var i = h('input', { type: 'datetime-local', value: A.toLocalInput(o[k]) });
    i.addEventListener('change', function () { o[k] = A.fromLocalInput(i.value) || (required ? o[k] : null); ch(); });
    return fld(label, i, hint);
  }
  function fToggle(o, k, label, ch, hint) { var t = A.toggle(label, !!o[k], hint); t.input.addEventListener('change', function () { o[k] = t.input.checked; ch(); }); return t.el; }
  function fMedia(o, k, label, kind, ch, hint) {
    var box = h('div', { class: 'img-pick' });
    function draw() {
      box.replaceChildren(o[k] ? (kind === 'video' ? h('video', { src: o[k], preload: 'metadata', muted: true }) : h('img', { src: o[k], alt: '' })) : h('span', { class: 'muted small', text: kind === 'video' ? 'Nenhum vídeo' : 'Nenhuma imagem' }),
        h('button', { type: 'button', class: 'btn ghost small', text: o[k] ? 'Trocar' : (kind === 'video' ? 'Escolher vídeo' : 'Escolher imagem'), onclick: async function () { var u = await A.pickMedia(false, kind); if (u[0]) { o[k] = u[0]; ch(); draw(); } } }),
        o[k] ? h('button', { type: 'button', class: 'link-btn', text: 'Remover', onclick: function () { o[k] = ''; ch(); draw(); } }) : null);
    }
    draw();
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: label }), box, hint ? h('small', { class: 'hint', text: hint }) : null]);
  }
  function fVideoLink(o, srcKey, idKey, label, sources, ch) {
    var wrap = h('div', { class: 'stack' }), segO = { s: o[srcKey] };
    function draw() {
      wrap.replaceChildren();
      wrap.append(fSegment(segO, 's', label, sources, function () { o[srcKey] = segO.s; ch(); draw(); }));
      if (o[srcKey] === 'upload') wrap.append(fMedia(o, idKey === 'videoId' ? 'src' : idKey, 'Arquivo de vídeo', 'video', ch, 'MP4 (H.264) ou WebM, até 60 MB.'));
      else if (o[srcKey] === 'youtube' || o[srcKey] === 'vimeo') {
        var i = h('input', { placeholder: o[srcKey] === 'vimeo' ? 'https://vimeo.com/123456789' : 'https://youtu.be/…', value: o.videoId ? (o[srcKey] === 'vimeo' ? 'https://vimeo.com/' + o.videoId : 'https://youtu.be/' + o.videoId) : '' });
        var note = h('small', { class: 'hint' });
        i.addEventListener('input', function () {
          var v = i.value.trim(), id = o[srcKey] === 'vimeo' ? ((v.match(/(?:vimeo\.com\/(?:video\/)?)?(\d{6,12})/) || [])[1] || '') : (A.ytId(v) || '');
          o.videoId = id; note.textContent = v && !id ? 'Link não reconhecido.' : ''; ch();
        });
        wrap.append(fld('Link do vídeo', i), note);
      }
    }
    draw(); return wrap;
  }
  function linkTargets(kind) {
    if (kind === 'product') return data.products.map(function (p) { return [p.id, p.name + (p.published ? '' : ' (rascunho)')]; });
    if (kind === 'category') return data.categories.map(function (c) { return [c.id, c.name]; });
    if (kind === 'section') return data.sections.map(function (s) { return [s.id, s.draft.name]; });
    if (kind === 'promotion') return data.promotions.map(function (s) { return [s.id, s.draft.name]; });
    if (kind === 'page') return [['catalogo', 'Catálogo'], ['sobre', 'Sobre a loja'], ['duvidas', 'Dúvidas'], ['privacidade', 'Política de privacidade'], ['trocas', 'Trocas e garantia']];
    return [];
  }
  function fLink(o, k, label, ch, optional) {
    var box = h('div', { class: 'link-edit' });
    function draw() {
      box.replaceChildren();
      var kinds = [['product', 'Produto'], ['category', 'Categoria'], ['section', 'Outro espaço'], ['promotion', 'Promoção'], ['whatsapp', 'WhatsApp'], ['page', 'Página da loja']];
      var sel = h('select', { 'aria-label': label + ': tipo de destino' }, (optional ? [h('option', { value: '', text: 'Sem link' })] : []).concat(kinds.map(function (x) { return h('option', { value: x[0], text: x[1] }); })));
      sel.value = o[k] ? o[k].kind : '';
      sel.addEventListener('change', function () {
        var v = sel.value; o[k] = !v ? null : v === 'whatsapp' ? { kind: 'whatsapp', text: '' } : v === 'page' ? { kind: 'page', page: 'catalogo' } : { kind: v, id: (linkTargets(v)[0] || [''])[0] };
        ch(); draw();
      });
      box.append(sel);
      if (o[k] && o[k].kind === 'whatsapp') { var t = h('input', { maxlength: '300', placeholder: 'Mensagem que chega pronta no WhatsApp', value: o[k].text, 'aria-label': 'Mensagem do WhatsApp' }); t.addEventListener('input', function () { o[k].text = t.value; ch(); }); box.append(t); }
      else if (o[k]) {
        var opts = linkTargets(o[k].kind), s2 = h('select', { 'aria-label': label + ': destino' }, opts.map(function (x) { return h('option', { value: x[0], text: x[1] }); }));
        var key = o[k].kind === 'page' ? 'page' : 'id'; s2.value = o[k][key];
        if (!opts.length) box.append(h('small', { class: 'hint', text: 'Nada cadastrado deste tipo ainda.' }));
        s2.addEventListener('change', function () { o[k][key] = s2.value; ch(); }); box.append(s2);
      }
    }
    draw();
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: label }), box]);
  }
  function fButton(o, k, label, ch, optional) {
    var wrap = h('div', { class: 'stack' });
    function draw() {
      wrap.replaceChildren();
      if (optional) { var t = A.toggle(label, !!o[k]); t.input.addEventListener('change', function () { o[k] = t.input.checked ? { label: '', link: { kind: 'whatsapp', text: '' }, style: 'primary' } : null; ch(); draw(); }); wrap.append(t.el); }
      if (!o[k]) return;
      var b = o[k];
      wrap.append(h('div', { class: 'grid2' }, [fText(b, 'label', 'Texto do botão', { max: 40, placeholder: 'Ex.: Ver ofertas' }, ch), fSelect(b, 'style', 'Estilo', [['primary', 'Amarelo (principal)'], ['ghost', 'Contorno'], ['whatsapp', 'WhatsApp (verde)']], ch)]), fLink(b, 'link', 'Destino do botão', ch, false));
    }
    draw(); return wrap;
  }
  function fProducts(o, k, ch) {
    var q = h('input', { type: 'search', placeholder: 'Filtrar produtos', 'aria-label': 'Filtrar produtos' }), list = h('div', { class: 'prod-pick' }), chosen = h('ol', { class: 'chosen' });
    function draw() {
      chosen.replaceChildren.apply(chosen, o[k].map(function (id, i) {
        return h('li', {}, [h('span', { text: productName(id) }), i ? iconBtn('up', 'Subir ' + productName(id), function () { o[k].splice(i - 1, 0, o[k].splice(i, 1)[0]); ch(); draw(); }) : h('span', { class: 'icon-spacer' }), iconBtn('close', 'Tirar ' + productName(id), function () { o[k].splice(i, 1); ch(); draw(); })]);
      }));
      var t = A.slug(q.value); list.replaceChildren();
      data.products.filter(function (p) { return o[k].indexOf(p.id) < 0 && (!t || A.slug(p.name).indexOf(t) > -1); }).slice(0, 60).forEach(function (p) {
        list.append(h('button', { type: 'button', class: 'pp-add' + (p.published ? '' : ' draft'), onclick: function () { if (o[k].length >= 40) return toast('Máximo de 40 produtos por bloco.', 'warn'); o[k].push(p.id); ch(); draw(); } }, [svg('plus'), h('span', { text: p.name }), h('small', { text: p.published ? A.money(p.priceCents) : 'rascunho: não aparece na loja' })]));
      });
      if (!data.products.length) list.append(h('p', { class: 'muted', text: 'Cadastre produtos primeiro.' }));
    }
    q.addEventListener('input', draw); draw();
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Produtos (na ordem em que aparecem)' }), chosen, q, list]);
  }
  function fProduct(o, k, ch) { return fSelect(o, k, 'Produto', [['', 'Escolha…']].concat(data.products.map(function (p) { return [p.id, p.name + (p.published ? '' : ' (rascunho)')]; })), ch); }
  function fStrings(arr, label, addLabel, max, ch) {
    var box = h('div', { class: 'rows' });
    function draw() {
      box.replaceChildren();
      arr.forEach(function (v, i) {
        var inp = h('input', { value: v, maxlength: String(max), 'aria-label': label + ' ' + (i + 1) });
        inp.addEventListener('input', function () { arr[i] = inp.value; ch(); });
        box.append(h('div', { class: 'row-line' }, [inp, iconBtn('close', 'Remover item ' + (i + 1), function () { arr.splice(i, 1); ch(); draw(); }, 'icon-x')]));
      });
      box.append(h('button', { type: 'button', class: 'btn ghost small', text: addLabel, onclick: function () { arr.push(''); ch(); draw(); var l = box.querySelectorAll('input'); if (l.length) l[l.length - 1].focus(); } }));
    }
    draw(); return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: label }), box]);
  }
  function fItems(arr, label, fields, addLabel, maxItems, make, ch) {
    var box = h('div', { class: 'items' });
    function draw() {
      box.replaceChildren();
      arr.forEach(function (it, i) {
        var card = h('fieldset', { class: 'item' }, [h('legend', { text: label + ' ' + (i + 1) })]);
        fields.forEach(function (f) { card.append(fText(it, f[0], f[1], { max: f[2], multiline: f[3], rows: 3 }, ch)); });
        card.append(h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir', function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); ch(); draw(); }) : null, iconBtn('close', 'Remover ' + label.toLowerCase() + ' ' + (i + 1), function () { arr.splice(i, 1); ch(); draw(); }, 'icon-x')]));
        box.append(card);
      });
      if (arr.length < maxItems) box.append(h('button', { type: 'button', class: 'btn ghost small', text: addLabel, onclick: function () { arr.push(make()); ch(); draw(); } }));
    }
    draw(); return box;
  }
  function fPhotos(arr, withExtra, max, ch) {
    var box = h('div', { class: 'photos-edit' });
    function draw() {
      box.replaceChildren();
      arr.forEach(function (it, i) {
        var alt = h('input', { value: it.alt, maxlength: '160', placeholder: 'Descreva a foto', 'aria-label': 'Descrição da foto ' + (i + 1) });
        alt.addEventListener('input', function () { it.alt = alt.value; ch(); });
        var row = h('div', { class: 'photo-row' }, [h('img', { src: it.src, alt: '' }), h('div', { class: 'stack' }, [alt])]);
        if (withExtra) {
          var lab = h('input', { value: it.label || '', maxlength: '60', placeholder: 'Legenda sobre a foto (opcional)', 'aria-label': 'Legenda da foto ' + (i + 1) });
          lab.addEventListener('input', function () { it.label = lab.value; ch(); });
          row.lastChild.append(lab, fLink(it, 'link', 'Link da foto', ch, true));
        }
        row.append(h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir foto', function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); ch(); draw(); }) : null, iconBtn('close', 'Remover foto ' + (i + 1), function () { arr.splice(i, 1); ch(); draw(); }, 'icon-x')]));
        box.append(row);
      });
      if (arr.length < max) box.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Fotos', onclick: async function () { var u = await A.pickMedia(true, 'image'); u.slice(0, max - arr.length).forEach(function (src) { arr.push(withExtra ? { src: src, alt: '', label: '', link: null } : { src: src, alt: '' }); }); if (u.length) { ch(); draw(); } } }));
    }
    draw(); return box;
  }

  function componentForm(c, ch) {
    var f = [];
    switch (c.type) {
      case 'heading': f.push(fText(c, 'title', 'Título', { max: 160 }, ch), fText(c, 'subtitle', 'Subtítulo (opcional)', { max: 300, multiline: true, rows: 2 }, ch), fSegment(c, 'size', 'Tamanho', [['md', 'Médio'], ['lg', 'Grande'], ['xl', 'Muito grande']], ch)); break;
      case 'text': f.push(fText(c, 'body', 'Texto', { max: 4000, multiline: true, rows: 8, hint: 'Linha em branco separa parágrafos. **negrito**, *itálico*. Comece linhas com "- " para lista.' }, ch)); break;
      case 'description': f.push(fText(c, 'title', 'Título', { max: 160 }, ch), fText(c, 'body', 'Descrição', { max: 2000, multiline: true, rows: 6, hint: '**negrito**, *itálico* e listas com "- ".' }, ch), fButton(c, 'button', 'Mostrar botão', ch, true)); break;
      case 'list': f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fSegment(c, 'style', 'Marcador', [['checks', 'Visto'], ['bullets', 'Ponto'], ['numbered', 'Número']], ch), fStrings(c.items, 'Itens', '+ Item', 200, ch)); break;
      case 'specs':
        f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch));
        var rows = h('div', { class: 'rows' }), drawRows = function () {
          rows.replaceChildren();
          c.rows.forEach(function (r, i) {
            var a = h('input', { value: r[0], maxlength: '80', placeholder: 'Campo (ex.: Tela)', 'aria-label': 'Campo ' + (i + 1) }), b = h('input', { value: r[1], maxlength: '300', placeholder: 'Valor', 'aria-label': 'Valor ' + (i + 1) });
            a.addEventListener('input', function () { r[0] = a.value; ch(); }); b.addEventListener('input', function () { r[1] = b.value; ch(); });
            rows.append(h('div', { class: 'row-line' }, [a, b, iconBtn('close', 'Remover linha ' + (i + 1), function () { c.rows.splice(i, 1); ch(); drawRows(); }, 'icon-x')]));
          });
          if (c.rows.length < 40) rows.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Linha', onclick: function () { c.rows.push(['', '']); ch(); drawRows(); } }));
        };
        drawRows(); f.push(rows); break;
      case 'benefits': f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fItems(c.items, 'Benefício', [['title', 'Título', 80], ['text', 'Texto curto', 240, true]], '+ Benefício', 8, function () { return { title: '', text: '' }; }, ch)); break;
      case 'testimonials': f.push(h('p', { class: 'note small-note', text: 'Use apenas depoimentos reais, com autorização do cliente.' }), fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fItems(c.items, 'Depoimento', [['quote', 'Depoimento', 400, true], ['author', 'Nome', 80], ['detail', 'Detalhe (ex.: comprou um iPhone 17)', 80]], '+ Depoimento', 12, function () { return { quote: '', author: '', detail: '' }; }, ch)); break;
      case 'faq': f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fItems(c.items, 'Pergunta', [['q', 'Pergunta', 200], ['a', 'Resposta', 1200, true]], '+ Pergunta', 30, function () { return { q: '', a: '' }; }, ch)); break;
      case 'compare':
        f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch));
        var tbl = h('div', { class: 'compare-edit' }), drawTbl = function () {
          tbl.replaceChildren();
          var head = h('div', { class: 'ce-row ce-head' }, [h('span', { class: 'flabel', text: 'Colunas' })]);
          c.columns.forEach(function (col, j) {
            var i = h('input', { value: col, maxlength: '60', placeholder: 'Ex.: iPhone 17', 'aria-label': 'Coluna ' + (j + 1) }); i.addEventListener('input', function () { c.columns[j] = i.value; ch(); });
            head.append(h('div', { class: 'ce-cell' }, [i, c.columns.length > 2 ? iconBtn('close', 'Remover coluna ' + (j + 1), function () { c.columns.splice(j, 1); c.rows.forEach(function (r) { r.values.splice(j, 1); }); ch(); drawTbl(); }, 'icon-x') : null]));
          });
          tbl.append(head);
          c.rows.forEach(function (r, ri) {
            var lab = h('input', { value: r.label, maxlength: '80', placeholder: 'Linha (ex.: Câmera)', 'aria-label': 'Linha ' + (ri + 1) }); lab.addEventListener('input', function () { r.label = lab.value; ch(); });
            var row = h('div', { class: 'ce-row' }, [h('div', { class: 'ce-cell' }, [lab, iconBtn('close', 'Remover linha ' + (ri + 1), function () { c.rows.splice(ri, 1); ch(); drawTbl(); }, 'icon-x')])]);
            c.columns.forEach(function (_, j) { var v = h('input', { value: r.values[j] || '', maxlength: '120', 'aria-label': (r.label || 'Linha ' + (ri + 1)) + ' em ' + (c.columns[j] || 'coluna ' + (j + 1)) }); v.addEventListener('input', function () { r.values[j] = v.value; ch(); }); row.append(h('div', { class: 'ce-cell' }, [v])); });
            tbl.append(row);
          });
          tbl.append(h('div', { class: 'ce-actions' }, [c.columns.length < 4 ? h('button', { type: 'button', class: 'btn ghost small', text: '+ Coluna', onclick: function () { c.columns.push(''); c.rows.forEach(function (r) { r.values.push(''); }); ch(); drawTbl(); } }) : null,
            c.rows.length < 30 ? h('button', { type: 'button', class: 'btn ghost small', text: '+ Linha', onclick: function () { c.rows.push({ label: '', values: c.columns.map(function () { return ''; }) }); ch(); drawTbl(); } }) : null]));
        };
        drawTbl(); f.push(tbl); break;
      case 'products': f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fSegment(c, 'layout', 'Formato', [['shelf', 'Prateleira'], ['carousel', 'Carrossel'], ['grid', 'Grade']], ch), fProducts(c, 'productIds', ch)); break;
      case 'featured': f.push(fProduct(c, 'productId', ch), fText(c, 'title', 'Título (opcional; padrão: nome do produto)', { max: 160 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 600, multiline: true }, ch), fSegment(c, 'side', 'Foto', [['left', 'À esquerda'], ['right', 'À direita']], ch)); break;
      case 'image': f.push(fMedia(c, 'src', 'Foto', 'image', ch), fText(c, 'alt', 'Descrição da foto', { max: 160, hint: 'Lida por leitores de tela. Ex.: "iPhone 17 Pro laranja visto de trás".' }, ch), fSegment(c, 'ratio', 'Proporção', [['auto', 'Original'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', 'Quadrada'], ['3:4', 'Retrato'], ['21:9', 'Panorâmica']], ch), fText(c, 'caption', 'Legenda (opcional)', { max: 200 }, ch), fLink(c, 'link', 'Link da foto', ch, true)); break;
      case 'gallery': f.push(fSegment(c, 'layout', 'Formato', [['grid', 'Grade'], ['carousel', 'Rolagem lateral']], ch), fPhotos(c.images, false, 24, ch)); break;
      case 'mosaic': f.push(h('p', { class: 'hint', text: 'A primeira foto ganha destaque. Use de 3 a 5 fotos.' }), fPhotos(c.tiles, true, 5, ch)); break;
      case 'video': f.push(fText(c, 'title', 'Título do vídeo', { max: 120, hint: 'Lido por leitores de tela e mostrado no botão de reprodução.' }, ch), fVideoLink(c, 'source', 'videoId', 'Origem', [['youtube', 'YouTube'], ['vimeo', 'Vimeo'], ['upload', 'Vídeo próprio']], ch), fMedia(c, 'poster', 'Capa (opcional)', 'image', ch, 'Aparece antes de o vídeo tocar.'), fToggle(c, 'autoplay', 'Tocar sem som ao aparecer na tela', ch, 'Só para vídeo próprio. Respeita quem desativa animações no aparelho.')); break;
      case 'banner': f.push(fMedia(c, 'image', 'Imagem de fundo (opcional)', 'image', ch, 'Larga, de preferência 2400 × 1000 px.'), fText(c, 'title', 'Título', { max: 120 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 300, multiline: true, rows: 2 }, ch), fSegment(c, 'tone', 'Tom', [['dark', 'Escuro'], ['light', 'Claro'], ['brand', 'Amarelo da marca']], ch), fSegment(c, 'height', 'Altura', [['sm', 'Baixa'], ['md', 'Média'], ['lg', 'Alta']], ch), fButton(c, 'button', 'Mostrar botão', ch, true)); break;
      case 'button': f.push(fButton(c, 'button', 'Botão', ch, false)); break;
      case 'countdown': f.push(fText(c, 'title', 'Título', { max: 120, placeholder: 'Ex.: A oferta termina em' }, ch), fDate(c, 'until', 'Termina em', ch, 'Horário do seu computador.', true), fText(c, 'doneText', 'Texto depois que terminar (opcional)', { max: 120, hint: 'Vazio: o temporizador some.' }, ch)); break;
      case 'divider': f.push(fSegment(c, 'style', 'Tipo', [['line', 'Linha'], ['space', 'Espaço']], ch)); break;
      case 'announcement': f.push(h('p', { class: 'hint', text: 'Aparece numa faixa amarela acima do menu, em toda a página inicial.' }), fText(c, 'text', 'Anúncio', { max: 160, placeholder: 'Ex.: Frete grátis para todo o Rio nesta semana' }, ch), fLink(c, 'link', 'Link (opcional)', ch, true)); break;
      case 'popup': f.push(h('p', { class: 'hint', text: 'Abre em janela depois de alguns segundos. No máximo um pop-up por visita.' }), fText(c, 'title', 'Título', { max: 120 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 300, multiline: true, rows: 2 }, ch), fMedia(c, 'image', 'Imagem', 'image', ch),
        fVideoLink(c, 'videoSource', 'videoId', 'Vídeo (substitui a imagem)', [['none', 'Sem vídeo'], ['youtube', 'YouTube'], ['upload', 'Vídeo próprio']], ch), fSegment(c, 'frequency', 'Frequência', [['session', 'Uma vez por visita'], ['day', 'Uma vez por dia']], ch), fButton(c, 'button', 'Mostrar botão', ch, true)); break;
    }
    return f;
  }
  function commonForm(c, ch, isPage) {
    var f = [];
    if (!isPage) f.push(h('div', { class: 'grid2' }, [fSelect(c, 'span', 'Largura', [['full', 'Linha inteira'], ['two-thirds', '2/3 da linha'], ['half', 'Metade'], ['third', '1/3 da linha']], ch, 'No celular, tudo ocupa a linha inteira.'), fSegment(c, 'align', 'Alinhamento', [['start', 'Esquerda'], ['center', 'Centro']], ch)]),
      h('div', { class: 'grid2' }, [fSelect(c, 'animation', 'Animação ao aparecer', [['none', 'Nenhuma'], ['fade', 'Surgir'], ['rise', 'Subir suavemente']], ch), fSelect(c, 'visibility', 'Mostrar em', [['all', 'Computador e celular'], ['desktop', 'Só computador'], ['mobile', 'Só celular']], ch)]));
    else f.push(fSelect(c, 'visibility', 'Mostrar em', [['all', 'Computador e celular'], ['desktop', 'Só computador'], ['mobile', 'Só celular']], ch));
    f.push(h('div', { class: 'grid2' }, [fDate(c, 'startsAt', 'Aparece a partir de (opcional)', ch), fDate(c, 'endsAt', 'Some em (opcional)', ch)]));
    return f;
  }

  /* ---------- pré-visualização (vitrine real com o rascunho) ---------- */
  function previewPane() {
    var device = window.innerWidth < 700 ? 'mobile' : 'desktop', frame = h('iframe', { src: '/preview.html', title: 'Pré-visualização da página inicial', class: 'pv-frame' });
    var stage = h('div', { class: 'pv-stage' }, [frame]), last = null, ready = false, timer = 0;
    var bD = h('button', { type: 'button', 'aria-pressed': String(device === 'desktop'), onclick: function () { setDevice('desktop'); } }, [svg('desktop'), 'Computador']);
    var bM = h('button', { type: 'button', 'aria-pressed': String(device === 'mobile'), onclick: function () { setDevice('mobile'); } }, [svg('mobile'), 'Celular']);
    var el = h('div', { class: 'pv-pane' }, [h('div', { class: 'pv-bar' }, [h('span', { class: 'pv-label', text: 'Pré-visualização' }), h('div', { class: 'pv-devices', role: 'group', 'aria-label': 'Tamanho da pré-visualização' }, [bD, bM])]), stage]);
    function fit() {
      var w = stage.clientWidth, H = stage.clientHeight, logical = device === 'desktop' ? 1280 : 390, scale = Math.min(1, w / logical);
      frame.style.width = logical + 'px'; frame.style.height = Math.round(H / scale) + 'px'; frame.style.transform = 'scale(' + scale + ')';
      frame.style.left = Math.max(0, Math.round((w - logical * scale) / 2)) + 'px';
      stage.classList.toggle('is-mobile', device === 'mobile');
    }
    function setDevice(d) { device = d; bD.setAttribute('aria-pressed', String(d === 'desktop')); bM.setAttribute('aria-pressed', String(d === 'mobile')); fit(); if (last) post(last); }
    function post(msg) { last = msg; if (ready && frame.contentWindow) frame.contentWindow.postMessage(Object.assign({ type: 'acanto-preview' }, msg), location.origin); }
    function onMsg(e) { if (e.origin === location.origin && e.source === frame.contentWindow && e.data && e.data.type === 'acanto-preview-ready') { ready = true; if (last) post(last); } }
    window.addEventListener('message', onMsg);
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
    setTimeout(fit);
    return { el: el, update: function (msg) { clearTimeout(timer); timer = setTimeout(function () { post(msg); }, 250); }, destroy: function () { window.removeEventListener('message', onMsg); } };
  }
  function liveSections(currentId, current) {
    var list = data.sections.slice().sort(function (a, b) { return a.position - b.position; }).map(function (r) {
      if (r.id === currentId) return Object.assign({ id: r.id }, current);
      return r.live && !r.hidden ? Object.assign({ id: r.id }, r.live) : null;
    }).filter(Boolean);
    if (currentId === 'novo') list.push(Object.assign({ id: 'novo' }, current));
    return list;
  }
  function inWindow(x) { var n = Date.now(); return (!x.startsAt || Date.parse(x.startsAt) <= n) && (!x.endsAt || Date.parse(x.endsAt) > n); }
  function livePromos(currentId, current) {
    var list = data.promotions.map(function (r) {
      if (r.id === currentId) return Object.assign({ id: r.id }, current);
      return r.live && inWindow(r.live) ? Object.assign({ id: r.id }, r.live) : null;
    }).filter(Boolean);
    if (currentId === 'nova') list.push(Object.assign({ id: 'nova' }, current));
    return list;
  }

  /* ---------- estado e ações comuns (espaços e promoções) ---------- */
  function statusOf(r, kind) {
    var out = [];
    if (!r || !r.live) out.push(['Rascunho', 'draft']);
    else {
      var l = r.live, n = Date.now();
      if (r.hidden) out.push(['Oculto', 'ended']);
      else if (l.startsAt && Date.parse(l.startsAt) > n) out.push([kind === 'promotion' ? 'Agendada' : 'Agendado', 'scheduled']);
      else if (l.endsAt && Date.parse(l.endsAt) <= n) out.push([kind === 'promotion' ? 'Encerrada' : 'Encerrado', 'ended']);
      else out.push(['No ar', 'live']);
      if (r.changed) out.push(['Alterações não publicadas', 'scheduled']);
    }
    return out.map(function (s) { return A.pill(s[0], s[1]); });
  }
  async function showHistory(kind, id, onRestored) {
    var route = kind === 'section' ? 'sections' : 'promotions';
    var d = h('dialog', { class: 'acanto-dialog picker history', 'aria-labelledby': 'hs-t' });
    var list = h('ol', { class: 'versions' }, [h('li', { class: 'muted', text: 'Carregando…' })]);
    d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [svg('close')]), h('h2', { id: 'hs-t', text: 'Histórico de versões' }),
      h('p', { class: 'muted small', text: 'Restaurar coloca a versão escolhida como rascunho. Nada vai para a loja até você publicar.' }), list);
    d.addEventListener('close', function () { d.remove(); });
    document.body.append(d); d.showModal();
    try {
      var v = await api('/api/admin/' + route + '/versions' + (id ? '?id=' + encodeURIComponent(id) : ''));
      if (!id) v = v.filter(function (x) { return x.action === 'delete' && !(kind === 'section' ? data.sections : data.promotions).some(function (r) { return r.id === x.refId; }); });
      list.replaceChildren.apply(list, v.length ? v.map(function (x) {
        var b = h('button', { type: 'button', class: 'btn ghost small', text: 'Restaurar como rascunho' });
        b.addEventListener('click', function () { A.run(b, 'Restaurando…', async function () { var r = await api('/api/admin/' + route + '/restore', { versionId: x.id }); await A.loadAll(); d.close(); toast('Versão restaurada como rascunho.'); onRestored(r.id); }); });
        return h('li', {}, [h('div', {}, [h('b', { text: ACTIONS[x.action] || x.action }), h('span', { class: 'muted small', text: ' ' + A.when(x.createdAt) + (id ? '' : ' · ' + x.name) })]), b]);
      }) : [h('li', { class: 'muted', text: id ? 'Sem versões ainda.' : 'Nenhum item excluído para restaurar.' })]);
    } catch (e) { list.replaceChildren(h('li', { text: e.message })); }
  }
  function serverError(e, comps, open) {
    var m = /components\.(\d+)/.exec(e.field || '');
    if (m && comps) { open(+m[1]); toast('Componente ' + (+m[1] + 1) + ': ' + e.message, 'error'); }
    else toast(e.message, 'error');
  }
  async function apiField(url, body) {
    var r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    var d = {}; try { d = await r.json(); } catch (x) { /* vazio */ }
    if (!r.ok) { var err = new Error(d.error || 'Não foi possível salvar.'); err.field = d.field; throw err; }
    return d;
  }

  /* ---------- lista de espaços: mapa da página ---------- */
  function sectionsView(main, id) {
    if (id) return sectionEditor(main, id);
    var live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
    var map = h('div', { class: 'page-map' });
    function ordered(slot) { return data.sections.filter(function (r) { return r.draft.slot === slot; }).sort(function (a, b) { return a.position - b.position; }); }
    async function persist(msg) {
      var ids = []; SLOTS.forEach(function (s) { ordered(s[0]).forEach(function (r) { ids.push(r.id); }); });
      ids.forEach(function (x, i) { data.sections.filter(function (r) { return r.id === x; })[0].position = i; });
      try { await api('/api/admin/sections/reorder', { ids: ids }); live.textContent = msg || 'Ordem salva.'; toast('Nova ordem salva. Já vale na loja.'); } catch (e) { toast(e.message, 'error'); await A.loadAll(); }
      draw();
    }
    function move(r, slot, dir) {
      var list = ordered(slot), i = list.indexOf(r), j = i + dir; if (j < 0 || j >= list.length) return;
      var a = list[i].position; list[i].position = list[j].position; list[j].position = a;
      persist('“' + r.draft.name + '” agora é o ' + (j + 1) + 'º neste encaixe.').then(function () { var row = map.querySelector('[data-id="' + r.id + '"]'); if (row) row.focus(); });
    }
    var dragId = null;
    function row(r, slot) {
      var name = r.draft.name, n = r.draft.components.length;
      var el = h('div', { class: 'map-row', tabindex: '0', draggable: 'true', 'data-id': r.id, 'aria-label': name + '. Use Alt + seta para cima ou para baixo para mover.' }, [
        h('span', { class: 'grip', title: 'Arraste para reordenar' }, [svg('grip')]),
        h('a', { class: 'map-main', href: '#/site/' + r.id }, [h('b', { text: name }), h('small', { text: n + (n === 1 ? ' componente' : ' componentes') + (r.draft.endsAt ? ' · até ' + A.when(r.draft.endsAt) : '') })]),
        h('span', { class: 'map-status' }, statusOf(r, 'section')),
        h('span', { class: 'map-actions' }, [
          iconBtn('up', 'Subir ' + name, function () { move(r, slot, -1); }), iconBtn('down', 'Descer ' + name, function () { move(r, slot, 1); }),
          iconBtn(r.hidden ? 'eye' : 'eyeOff', r.hidden ? 'Mostrar ' + name + ' na loja' : 'Ocultar ' + name + ' da loja', async function () {
            try { var x = await api('/api/admin/sections/hide', { id: r.id, hidden: !r.hidden }); r.hidden = x.hidden; toast(x.hidden ? 'Espaço oculto. Não aparece na loja.' : 'Espaço visível novamente.'); draw(); } catch (e) { toast(e.message, 'error'); }
          }),
          iconBtn('copy', 'Duplicar ' + name, async function () { try { var x = await api('/api/admin/sections/duplicate', { id: r.id }); await A.loadAll(); toast('Cópia criada como rascunho.'); location.hash = '#/site/' + x.id; } catch (e) { toast(e.message, 'error'); } })
        ])]);
      el.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(r, slot, e.key === 'ArrowUp' ? -1 : 1); } });
      el.addEventListener('dragstart', function (e) { dragId = r.id; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', r.id); });
      el.addEventListener('dragend', function () { el.classList.remove('dragging'); dragId = null; map.querySelectorAll('.drop-before').forEach(function (x) { x.classList.remove('drop-before'); }); });
      el.addEventListener('dragover', function (e) { var d = data.sections.filter(function (x) { return x.id === dragId; })[0]; if (!d || d.draft.slot !== slot || d === r) return; e.preventDefault(); el.classList.add('drop-before'); });
      el.addEventListener('dragleave', function () { el.classList.remove('drop-before'); });
      el.addEventListener('drop', function (e) {
        e.preventDefault(); el.classList.remove('drop-before');
        var list = ordered(slot), d = data.sections.filter(function (x) { return x.id === dragId; })[0]; if (!d || d === r) return;
        list.splice(list.indexOf(d), 1); list.splice(list.indexOf(r), 0, d);
        list.forEach(function (x, i) { x.position = i - 1000 + SLOTS.map(function (s) { return s[0]; }).indexOf(slot) * 300; });
        persist('“' + d.draft.name + '” movido.');
      });
      return el;
    }
    function draw() {
      map.replaceChildren();
      FIXED.forEach(function (label, i) {
        map.append(h('div', { class: 'map-fixed' }, [svg('lock'), h('span', { text: label }), h('small', { text: 'Estrutura original, protegida' })]));
        var slot = SLOTS[i]; if (!slot) return;
        var promos = data.promotions.filter(function (p) { return p.live && p.live.shelf && p.live.shelf.enabled && p.live.shelf.slot === slot[0]; });
        var rows = ordered(slot[0]);
        map.append(h('section', { class: 'map-slot', 'aria-label': 'Encaixe: ' + slot[1] }, [
          h('header', {}, [h('b', { text: slot[1] }), h('small', { text: slot[2] })]),
          h('div', { class: 'map-list' }, promos.map(function (p) { return h('a', { class: 'map-row promo-row', href: '#/promocoes/' + p.id }, [h('span', { class: 'swatch-dot', style: 'background:' + A.hex(p.live.accent) }), h('span', { class: 'map-main' }, [h('b', { text: p.live.name }), h('small', { text: 'Prateleira da promoção' })]), h('span', { class: 'map-status' }, statusOf(p, 'promotion'))]); })
            .concat(rows.map(function (r) { return row(r, slot[0]); }))
            .concat(rows.length || promos.length ? [] : [h('p', { class: 'map-empty', text: 'Vazio. ' }, [h('a', { href: '#/site/novo?' + slot[0], text: 'Criar um espaço aqui' })])]))
        ]));
      });
    }
    draw();
    main.append(A.head('Personalizar site', 'Crie espaços com textos, fotos, vídeos, produtos e botões. Eles entram nos encaixes entre as partes fixas da página. Arraste para reordenar (ou use os botões e Alt + setas).', [
      h('button', { type: 'button', class: 'btn ghost', onclick: function () { showHistory('section', '', function (rid) { location.hash = '#/site/' + rid; }); } }, ['Restaurar excluídos']),
      h('a', { class: 'btn', href: '#/site/novo', text: 'Novo espaço' })]), live, map);
  }

  /* ---------- editor de espaço ---------- */
  function sectionEditor(main, id) {
    var preset = (location.hash.split('?')[1] || '');
    var isNew = id === 'novo', src = isNew ? null : data.sections.filter(function (r) { return r.id === id; })[0];
    if (!isNew && !src) { main.append(A.head('Espaço não encontrado', 'Ele pode ter sido excluído. Use "Restaurar excluídos" na lista.'), h('a', { class: 'btn ghost', href: '#/site', text: 'Voltar' })); return; }
    var s = clone(src ? src.draft : { name: '', slot: SLOTS.some(function (x) { return x[0] === preset; }) ? preset : 'topo', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: [] });
    var openIdx = -1, pv = previewPane(), listEl = h('div', { class: 'comp-list' }), pickerEl = h('div', { class: 'comp-picker', hidden: true });
    var changed = function () { A.setDirty(true); refresh(); };
    function refresh() { pv.update({ sections: liveSections(isNew ? 'novo' : id, s), focus: 'sec-' + (isNew ? 'novo' : id) }); syncPublishLabel(); }
    var nameIn = h('input', { value: s.name, maxlength: '80', placeholder: 'Ex.: Lançamento iPhone 18', class: 'name-input', 'aria-label': 'Nome do espaço' });
    nameIn.addEventListener('input', function () { s.name = nameIn.value; A.setDirty(true); });

    var bgOpts = [['none', 'Sem fundo'], ['panel', 'Grafite'], ['deep', 'Escuro com brilho'], ['stage', 'Claro'], ['brand', 'Amarelo da marca']];
    var bgBox = h('div', { class: 'bg-swatches', role: 'radiogroup', 'aria-label': 'Fundo' });
    bgOpts.forEach(function (o) {
      var rid = 'bg-' + o[0], r = h('input', { type: 'radio', name: 'bg', id: rid, value: o[0], checked: s.background === o[0], class: 'sr-only' });
      r.addEventListener('change', function () { s.background = o[0]; changed(); });
      bgBox.append(r, h('label', { for: rid, class: 'bgs bgs-' + o[0] }, [h('i'), h('span', { text: o[1] })]));
    });
    function applyLayout(kind) {
      var spans = { stack: ['full'], split: ['half', 'half'], 'split-wide': ['two-thirds', 'third'], thirds: ['third', 'third', 'third'] }[kind], i = 0;
      s.layout = kind;
      s.components.forEach(function (c) { if (c.type === 'announcement' || c.type === 'popup') return; c.span = spans[i % spans.length]; i++; });
      changed(); drawList(); toast('Layout aplicado aos componentes.');
    }
    var settings = h('section', { class: 'adm-card' }, [
      h('h2', { text: 'Ajustes do espaço' }),
      fSelect(s, 'slot', 'Onde aparece', SLOTS.map(function (x) { return [x[0], x[1] + ' (' + x[2].toLowerCase() + ')']; }), changed),
      h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo' }), bgBox]),
      h('div', { class: 'grid2' }, [fSegment(s, 'spacing', 'Espaçamento', [['compact', 'Compacto'], ['normal', 'Normal'], ['airy', 'Amplo']], changed), fSegment(s, 'width', 'Largura', [['contained', 'Padrão'], ['wide', 'Larga']], changed)]),
      h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Layout rápido (ajusta a largura dos componentes)' }), h('div', { class: 'layout-presets' }, [['stack', 'Uma coluna'], ['split', 'Duas colunas'], ['split-wide', 'Texto + mídia'], ['thirds', 'Três colunas']].map(function (x) {
        return h('button', { type: 'button', class: 'lp lp-' + x[0] + (s.layout === x[0] ? ' on' : ''), onclick: function () { applyLayout(x[0]); this.parentNode.querySelectorAll('.lp').forEach(function (b) { b.classList.remove('on'); }); this.classList.add('on'); } }, [h('i'), h('span', { text: x[1] })]);
      }))]),
      fSelect(s, 'visibility', 'Mostrar em', [['all', 'Computador e celular'], ['desktop', 'Só computador'], ['mobile', 'Só celular']], changed),
      h('div', { class: 'grid2' }, [fDate(s, 'startsAt', 'Aparece a partir de (opcional)', changed, 'Vazio: assim que publicar.'), fDate(s, 'endsAt', 'Some em (opcional)', changed, 'Vazio: fica até você despublicar.')])
    ]);

    function moveComp(i, dir) { var j = i + dir; if (j < 0 || j >= s.components.length) return; s.components.splice(j, 0, s.components.splice(i, 1)[0]); if (openIdx === i) openIdx = j; changed(); drawList(); var b = listEl.querySelectorAll('.comp-head')[j]; if (b) b.focus(); }
    var dragIdx = -1;
    function drawList() {
      listEl.replaceChildren();
      if (!s.components.length) listEl.append(h('div', { class: 'comp-empty' }, [h('b', { text: 'Este espaço ainda está vazio.' }), h('p', { class: 'muted', text: 'Adicione um título, um texto, fotos, produtos ou um vídeo. Você pode combinar quantos quiser, lado a lado ou um abaixo do outro.' })]));
      s.components.forEach(function (c, i) {
        var key = typeKey(c), open = openIdx === i, err = checkComponent(c);
        var headBtn = h('button', { type: 'button', class: 'comp-head', 'aria-expanded': String(open), onclick: function () { openIdx = open ? -1 : i; drawList(); } }, [
          h('span', { class: 'comp-type', text: T[key].label }), h('span', { class: 'comp-sum', text: summary(c) }), err ? h('span', { class: 'comp-warn', text: 'Incompleto' }) : null]);
        var card = h('div', { class: 'comp' + (open ? ' open' : '') + (err ? ' has-error' : ''), 'data-index': String(i), draggable: 'true' }, [
          h('div', { class: 'comp-bar' }, [h('span', { class: 'grip', title: 'Arraste para reordenar' }, [svg('grip')]), headBtn,
            h('span', { class: 'comp-actions' }, [iconBtn('up', 'Subir', function () { moveComp(i, -1); }), iconBtn('down', 'Descer', function () { moveComp(i, 1); }),
              iconBtn('copy', 'Duplicar componente', function () { var cp = clone(c); cp.id = uid(); s.components.splice(i + 1, 0, cp); openIdx = i + 1; changed(); drawList(); }),
              iconBtn('close', 'Remover componente', async function () { if (!await A.confirmDialog('Remover este componente?', T[key].label + ': ' + summary(c) + '. Você pode desfazer descartando as alterações (sem salvar) ou restaurando uma versão.', 'Remover', true)) return; s.components.splice(i, 1); openIdx = -1; changed(); drawList(); }, 'icon-x')])])]);
        headBtn.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveComp(i, e.key === 'ArrowUp' ? -1 : 1); } });
        card.addEventListener('dragstart', function (e) { if (e.target !== card) return; dragIdx = i; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
        card.addEventListener('dragend', function () { card.classList.remove('dragging'); });
        card.addEventListener('dragover', function (e) { if (dragIdx < 0 || dragIdx === i) return; e.preventDefault(); card.classList.add('drop-before'); });
        card.addEventListener('dragleave', function () { card.classList.remove('drop-before'); });
        card.addEventListener('drop', function (e) { e.preventDefault(); card.classList.remove('drop-before'); if (dragIdx < 0 || dragIdx === i) return; var it = s.components.splice(dragIdx, 1)[0]; s.components.splice(i, 0, it); openIdx = -1; dragIdx = -1; changed(); drawList(); });
        if (open) {
          var isPage = c.type === 'announcement' || c.type === 'popup';
          var body = h('div', { class: 'comp-body' }, componentForm(c, function () { A.setDirty(true); refresh(); var sm = card.querySelector('.comp-sum'); if (sm) sm.textContent = summary(c); }));
          var adv = h('details', { class: 'comp-adv' }, [h('summary', { text: 'Largura, alinhamento, animação e período' })].concat(commonForm(c, changed, isPage)));
          body.append(adv); if (err) body.prepend(h('p', { class: 'comp-err', role: 'alert', text: 'Falta: ' + err + '.' }));
          card.append(body);
          card.querySelectorAll('[draggable]').forEach(function () {}); card.draggable = false; // campos abertos: sem arrastar acidentalmente
        }
        listEl.append(card);
      });
    }
    function drawPicker() {
      pickerEl.replaceChildren(h('div', { class: 'picker-head' }, [h('b', { text: 'Adicionar componente' }), iconBtn('close', 'Fechar lista de componentes', function () { pickerEl.hidden = true; addBtn.focus(); })]));
      ['Texto', 'Produtos', 'Mídia', 'Ação', 'Página inteira'].forEach(function (g) {
        pickerEl.append(h('h3', { text: g }), h('div', { class: 'picker-grid' }, Object.keys(T).filter(function (k) { return T[k].group === g; }).map(function (k) {
          return h('button', { type: 'button', class: 'pick', onclick: function () {
            if (s.components.length >= 40) return toast('Um espaço comporta até 40 componentes. Crie outro espaço.', 'warn');
            s.components.push(newComponent(k)); openIdx = s.components.length - 1; pickerEl.hidden = true; changed(); drawList();
            var first = listEl.querySelector('.comp.open input, .comp.open textarea, .comp.open select'); if (first) first.focus();
          } }, [h('b', { text: T[k].label }), h('small', { text: T[k].hint })]);
        })));
      });
    }
    var addBtn = h('button', { type: 'button', class: 'btn add-comp', onclick: function () { pickerEl.hidden = !pickerEl.hidden; if (!pickerEl.hidden) { drawPicker(); pickerEl.querySelector('.pick').focus(); } } }, [svg('plus'), 'Adicionar componente']);

    function validate() {
      if (!s.name.trim()) { toast('Dê um nome ao espaço (só você vê esse nome).', 'warn'); nameIn.focus(); return false; }
      if (s.startsAt && s.endsAt && s.startsAt >= s.endsAt) { toast('O término do espaço precisa ser depois do início.', 'warn'); return false; }
      for (var i = 0; i < s.components.length; i++) { var e = checkComponent(s.components[i]); if (e) { openIdx = i; drawList(); toast('Componente ' + (i + 1) + ' (' + T[typeKey(s.components[i])].label + '): ' + e + '.', 'warn'); return false; } }
      return true;
    }
    var publishBtn = h('button', { type: 'button', class: 'btn' });
    function syncPublishLabel() {
      var future = s.startsAt && Date.parse(s.startsAt) > Date.now();
      publishBtn.textContent = future ? 'Agendar publicação' : src && src.live ? 'Publicar alterações' : 'Publicar';
    }
    async function save(btn, publish) {
      if (!validate()) return;
      await A.run(btn, publish ? 'Publicando…' : 'Salvando…', async function () {
        try {
          var r = await apiField('/api/admin/sections/' + (publish ? 'publish' : 'save'), { id: isNew ? undefined : id, payload: s });
          A.setDirty(false); await A.loadAll();
          toast(publish ? (s.startsAt && Date.parse(s.startsAt) > Date.now() ? 'Agendado para ' + A.when(s.startsAt) + '.' : 'Publicado. Já está na loja.') : 'Rascunho salvo. A loja não muda até você publicar.');
          if (isNew) location.hash = '#/site/' + r.id; else A.route();
        } catch (e) { serverError(e, s.components, function (i) { openIdx = i; drawList(); }); throw e; }
      }).catch(function () {});
    }
    publishBtn.addEventListener('click', function () { save(publishBtn, true); });
    var actions = [];
    if (src) {
      actions.push(h('button', { type: 'button', class: 'btn ghost danger', text: 'Excluir', onclick: async function () {
        if (!await A.confirmDialog('Excluir “' + s.name + '”?', 'O espaço sai da loja e do painel. Você pode desfazer agora ou restaurar depois em "Restaurar excluídos".', 'Excluir', true)) return;
        var b = this; await A.run(b, 'Excluindo…', async function () {
          await api('/api/admin/sections/delete', { id: id }); A.setDirty(false); await A.loadAll(); location.hash = '#/site';
          toast('Espaço excluído.', null, { label: 'Desfazer', run: async function () { try { var v = await api('/api/admin/sections/versions?id=' + encodeURIComponent(id)); var r = await api('/api/admin/sections/restore', { versionId: v[0].id }); await A.loadAll(); location.hash = '#/site/' + r.id; toast('Restaurado como rascunho.'); } catch (e) { toast(e.message, 'error'); } } });
        }).catch(function () {});
      } }));
      actions.push(h('button', { type: 'button', class: 'btn ghost', onclick: function () { showHistory('section', id, function (rid) { A.setDirty(false); location.hash = '#/site/' + rid; A.route(); }); } }, ['Histórico']));
      actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Duplicar', onclick: async function () { if (A.isDirty() && !await A.confirmDialog('Duplicar sem as alterações?', 'A cópia é feita a partir do último rascunho salvo.', 'Duplicar')) return; try { var x = await api('/api/admin/sections/duplicate', { id: id }); A.setDirty(false); await A.loadAll(); toast('Cópia criada como rascunho.'); location.hash = '#/site/' + x.id; } catch (e) { toast(e.message, 'error'); } } }));
      if (src.live) actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Despublicar', onclick: async function () {
        if (!await A.confirmDialog('Despublicar “' + s.name + '”?', 'Ele sai da loja na hora e continua salvo aqui como rascunho.', 'Despublicar')) return;
        var b = this; await A.run(b, 'Despublicando…', async function () { await api('/api/admin/sections/unpublish', { id: id }); await A.loadAll(); toast('Despublicado.'); A.route(); }).catch(function () {});
      } }));
    }
    var draftBtn = h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho', onclick: function () { save(draftBtn, false); } });
    actions.push(draftBtn, publishBtn);

    main.append(h('div', { class: 'builder' }, [
      h('div', { class: 'builder-main' }, [
        h('div', { class: 'builder-top' }, [h('a', { class: 'back-link', href: '#/site' }, [svg('left'), 'Espaços']), nameIn, h('div', { class: 'status-line' }, statusOf(src, 'section'))]),
        settings,
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Componentes' }), h('p', { class: 'hint', text: 'A ordem aqui é a ordem na página. Componentes com largura menor ficam lado a lado no computador.' }), listEl, addBtn, pickerEl])
      ]),
      h('aside', { class: 'builder-preview' }, [pv.el])
    ]), h('div', { class: 'savebar' }, actions));
    drawList(); syncPublishLabel(); refresh();
    window.addEventListener('hashchange', function once() { pv.destroy(); window.removeEventListener('hashchange', once); });
  }

  /* ---------- promoções ---------- */
  function promotionsView(main, id) {
    if (id) return promotionEditor(main, id);
    var rows = data.promotions.slice().sort(function (a, b) { return a.position - b.position; });
    main.append(A.head('Promoções', 'Crie promoções com nome, selo, cores e período próprios: datas comemorativas ou qualquer ação da loja. Ao terminar, os preços normais voltam sozinhos.', [
      h('button', { type: 'button', class: 'btn ghost', onclick: function () { showHistory('promotion', '', function (rid) { location.hash = '#/promocoes/' + rid; }); } }, ['Restaurar excluídas']),
      h('a', { class: 'btn', href: '#/promocoes/nova', text: 'Nova promoção' })]),
      h('div', { class: 'note' }, [h('b', { text: 'Como as promoções se combinam: ' }), 'elas não se somam. Para cada produto e configuração vale o menor preço entre o normal e as promoções no ar; o selo mostrado é o da promoção vencedora. Em empate, vale a que começou por último.']),
      h('div', { class: 'list' }, rows.length ? rows.map(function (r) {
        var p = r.draft, sw = h('span', { class: 'lthumb swatch' }); sw.style.background = A.hex(p.accent);
        var period = p.startsAt || p.endsAt ? (p.startsAt ? A.when(p.startsAt) : 'agora') + ' até ' + (p.endsAt ? A.when(p.endsAt) : 'sem prazo') : 'Sem prazo definido';
        return h('a', { class: 'list-row', href: '#/promocoes/' + r.id }, [sw, h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: p.items.length + (p.items.length === 1 ? ' produto · ' : ' produtos · ') + period })]), h('span', { class: 'lprice' }, p.badge ? [h('span', { class: 'badge-chip', style: 'background:' + A.hex(p.accent), text: p.badge })] : []), h('span', { class: 'lstatus' }, statusOf(r, 'promotion'))]);
      }) : [h('div', { class: 'empty-list' }, [h('b', { text: 'Nenhuma promoção ainda. ' }), 'Crie a primeira: escolha produtos, o desconto e o período. Você pode deixar sem prazo e encerrar quando quiser.'])]));
  }

  function promotionEditor(main, id) {
    var isNew = id === 'nova', src = isNew ? null : data.promotions.filter(function (r) { return r.id === id; })[0];
    if (!isNew && !src) { main.append(A.head('Promoção não encontrada'), h('a', { class: 'btn ghost', href: '#/promocoes', text: 'Voltar' })); return; }
    var p = clone(src ? src.draft : { name: '', description: '', badge: '', accent: '#f7d046', banner: '', videoSource: 'none', video: '', videoId: '', countdown: false, startsAt: null, endsAt: null, items: [], shelf: { enabled: true, slot: 'topo', layout: 'shelf' }, popup: { enabled: false, frequency: 'session' } });
    var pv = previewPane(), pid = isNew ? 'nova' : id;
    var changed = function () { A.setDirty(true); refresh(); };
    function refresh() { pv.update({ promotions: livePromos(pid, p), focus: 'promo-' + pid }); syncPublishLabel(); drawRules(); }
    var nameIn = h('input', { value: p.name, maxlength: '80', placeholder: 'Ex.: Semana do Consumidor, Queima de estoque, Lançamento…', class: 'name-input', 'aria-label': 'Nome da promoção' });
    nameIn.addEventListener('input', function () { p.name = nameIn.value; changed(); });

    var pal = h('div', { class: 'palette', role: 'radiogroup', 'aria-label': 'Cor da promoção' });
    PALETTE.forEach(function (c) { var rid = 'pal' + c[0].slice(1), r = h('input', { type: 'radio', name: 'pal', id: rid, checked: p.accent === c[0], class: 'sr-only' }); r.addEventListener('change', function () { p.accent = c[0]; changed(); }); pal.append(r, h('label', { for: rid, title: c[1] }, [h('i', { style: 'background:' + c[0] }), h('span', { text: c[1] })])); });

    // produtos e descontos
    var itemsBox = h('div', { class: 'promo-items' }), q = h('input', { type: 'search', placeholder: 'Buscar produto para adicionar', 'aria-label': 'Buscar produto' }), addList = h('div', { class: 'prod-pick' });
    function productOf(i) { return data.products.filter(function (x) { return x.id === i.productId; })[0]; }
    function preview(prod, it) {
      var opts = prod.options.map(function () { return 0; });
      if (it.variants.length) { var g = {}; it.variants.forEach(function (v) { var a = v.split(':').map(Number); if (g[a[0]] === undefined) g[a[0]] = a[1]; }); Object.keys(g).forEach(function (k) { opts[+k] = g[k]; }); }
      var r = window.AcantoPricing.finalPrice(prod, opts, [{ id: 'x', name: '', badge: '', startsAt: null, items: [it] }]);
      return A.money(r.regular) + ' → ' + A.money(r.total) + (r.total >= r.regular ? ' (sem desconto: confira o valor)' : '');
    }
    function drawItems() {
      itemsBox.replaceChildren();
      if (!p.items.length) itemsBox.append(h('p', { class: 'muted', text: 'Nenhum produto ainda. Busque abaixo para adicionar.' }));
      p.items.forEach(function (it, idx) {
        var prod = productOf(it); if (!prod) return;
        var res = h('span', { class: 'promo-result' });
        var upd = function () { res.textContent = preview(prod, it); };
        var mode = h('select', { 'aria-label': 'Tipo de desconto de ' + prod.name }, [h('option', { value: 'percent', text: 'Percentual (%)' }), h('option', { value: 'amount', text: 'Desconto em R$' }), h('option', { value: 'price', text: 'Preço promocional (R$)' })]); mode.value = it.mode;
        var val = h('input', { inputmode: 'decimal', class: 'money', 'aria-label': 'Valor do desconto de ' + prod.name, value: it.mode === 'percent' ? String(it.value) : A.reais(it.value) });
        mode.addEventListener('change', function () { it.mode = mode.value; it.value = it.mode === 'percent' ? 10 : it.mode === 'price' ? Math.round(prod.priceCents * 0.9) : 10000; val.value = it.mode === 'percent' ? '10' : A.reais(it.value); upd(); changed(); });
        val.addEventListener('input', function () { var v = it.mode === 'percent' ? Math.round(+val.value.replace(',', '.')) : A.centsFrom(val.value); it.value = isNaN(v) ? 0 : v; upd(); changed(); });
        var variants = h('details', { class: 'variants' }, [h('summary', { text: it.variants.length ? 'Só algumas opções participam' : 'Todas as opções participam' })]);
        prod.options.forEach(function (o, g) {
          var fs = h('fieldset', {}, [h('legend', { text: o.label })]);
          o.values.forEach(function (v, x) {
            var key = g + ':' + x, inGroup = it.variants.filter(function (k) { return k.split(':')[0] === String(g); });
            var cb = h('input', { type: 'checkbox', checked: !inGroup.length || inGroup.indexOf(key) > -1 });
            cb.addEventListener('change', function () {
              var all = o.values.map(function (_, i) { return g + ':' + i; });
              var current = inGroup.length ? inGroup.slice() : all.slice();
              if (cb.checked) { if (current.indexOf(key) < 0) current.push(key); } else current = current.filter(function (k) { return k !== key; });
              if (!current.length) { cb.checked = true; return toast('Pelo menos uma opção de cada grupo precisa participar.', 'warn'); }
              it.variants = it.variants.filter(function (k) { return k.split(':')[0] !== String(g); }).concat(current.length === all.length ? [] : current);
              inGroup = it.variants.filter(function (k) { return k.split(':')[0] === String(g); });
              variants.firstChild.textContent = it.variants.length ? 'Só algumas opções participam' : 'Todas as opções participam'; upd(); changed();
            });
            fs.append(h('label', { class: 'check-line' }, [cb, h('span', { text: v[0] })]));
          });
          variants.append(fs);
        });
        if (!prod.options.length) variants.append(h('p', { class: 'muted small', text: 'Este produto não tem opções.' }));
        itemsBox.append(h('div', { class: 'promo-item' }, [h('div', { class: 'pi-head' }, [h('b', { text: prod.name }), h('small', { text: 'Preço normal ' + A.money(prod.priceCents) + (prod.published ? '' : ' · rascunho: não aparece na loja') }), iconBtn('close', 'Tirar ' + prod.name + ' da promoção', function () { p.items.splice(idx, 1); changed(); drawItems(); drawAdd(); }, 'icon-x')]),
          h('div', { class: 'pi-row' }, [mode, val, res]), variants]));
        upd();
      });
    }
    function drawAdd() {
      var t = A.slug(q.value); addList.replaceChildren();
      data.products.filter(function (x) { return !p.items.some(function (i) { return i.productId === x.id; }) && (!t || A.slug(x.name).indexOf(t) > -1); }).slice(0, 40).forEach(function (x) {
        addList.append(h('button', { type: 'button', class: 'pp-add' + (x.published ? '' : ' draft'), onclick: function () { p.items.push({ productId: x.id, mode: 'percent', value: 10, variants: [] }); changed(); drawItems(); drawAdd(); } }, [svg('plus'), h('span', { text: x.name }), h('small', { text: A.money(x.priceCents) })]));
      });
    }
    q.addEventListener('input', drawAdd);
    var rules = h('p', { class: 'hint' });
    function drawRules() {
      var others = data.promotions.filter(function (r) { return r.id !== pid && r.live && inWindow(r.live) && r.live.items.some(function (i) { return p.items.some(function (j) { return j.productId === i.productId; }); }); });
      rules.textContent = others.length ? 'Atenção: ' + others.map(function (r) { return '“' + r.live.name + '”'; }).join(', ') + ' também está no ar com produtos desta promoção. Para cada produto vale o menor preço.' : '';
    }

    var vis = h('div', { class: 'stack' });
    function drawVis() {
      vis.replaceChildren(fToggle(p.shelf, 'enabled', 'Mostrar prateleira da promoção na página inicial', function () { changed(); drawVis(); }, 'Com título, descrição, temporizador, banner e os produtos.'));
      if (p.shelf.enabled) vis.append(h('div', { class: 'grid2' }, [fSelect(p.shelf, 'slot', 'Onde aparece', SLOTS.map(function (x) { return [x[0], x[1]]; }), changed), fSegment(p.shelf, 'layout', 'Formato', [['shelf', 'Prateleira'], ['grid', 'Grade']], changed)]));
      vis.append(fMedia(p, 'banner', 'Banner (opcional)', 'image', changed, 'Usado na prateleira e no pop-up.'), fVideoLink(p, 'videoSource', 'video', 'Vídeo (opcional)', [['none', 'Sem vídeo'], ['youtube', 'YouTube'], ['upload', 'Vídeo próprio']], changed),
        fToggle(p.popup, 'enabled', 'Abrir pop-up da promoção', function () { changed(); drawVis(); }, 'Mostra o banner (ou o vídeo) em janela, no máximo uma vez por visita.'));
      if (p.popup.enabled) vis.append(fSegment(p.popup, 'frequency', 'Frequência do pop-up', [['session', 'Uma vez por visita'], ['day', 'Uma vez por dia']], changed));
    }
    drawVis();

    function validate() {
      if (!p.name.trim()) { toast('Dê um nome à promoção.', 'warn'); nameIn.focus(); return false; }
      if (p.startsAt && p.endsAt && p.startsAt >= p.endsAt) { toast('O término precisa ser depois do início.', 'warn'); return false; }
      if (p.countdown && !p.endsAt) { toast('Para mostrar o temporizador, defina quando a promoção termina.', 'warn'); return false; }
      for (var i = 0; i < p.items.length; i++) {
        var it = p.items[i], prod = productOf(it);
        if (!it.value || it.value < 1) { toast('Defina o desconto de ' + (prod ? prod.name : 'um produto') + '.', 'warn'); return false; }
        if (it.mode === 'percent' && it.value > 90) { toast('Desconto percentual de até 90% (' + prod.name + ').', 'warn'); return false; }
      }
      if (p.videoSource === 'youtube' && !p.videoId) { toast('Cole o link do vídeo do YouTube.', 'warn'); return false; }
      if (p.videoSource === 'upload' && !p.video) { toast('Envie o vídeo da promoção.', 'warn'); return false; }
      return true;
    }
    var publishBtn = h('button', { type: 'button', class: 'btn' });
    function syncPublishLabel() { var future = p.startsAt && Date.parse(p.startsAt) > Date.now(); publishBtn.textContent = future ? 'Agendar promoção' : src && src.live ? 'Publicar alterações' : 'Publicar agora'; }
    async function save(btn, publish) {
      if (!validate()) return;
      await A.run(btn, publish ? 'Publicando…' : 'Salvando…', async function () {
        try {
          var r = await apiField('/api/admin/promotions/' + (publish ? 'publish' : 'save'), { id: isNew ? undefined : id, payload: p });
          A.setDirty(false); await A.loadAll();
          toast(publish ? (p.startsAt && Date.parse(p.startsAt) > Date.now() ? 'Promoção agendada para ' + A.when(p.startsAt) + '.' : 'Promoção no ar.') : 'Rascunho salvo. A loja não muda até você publicar.');
          if (isNew) location.hash = '#/promocoes/' + r.id; else A.route();
        } catch (e) { toast(e.message, 'error'); throw e; }
      }).catch(function () {});
    }
    publishBtn.addEventListener('click', function () { save(publishBtn, true); });
    var actions = [];
    if (src) {
      actions.push(h('button', { type: 'button', class: 'btn ghost danger', text: 'Excluir', onclick: async function () {
        if (!await A.confirmDialog('Excluir “' + p.name + '”?', 'A promoção sai da loja e os preços normais voltam na hora. Você pode desfazer agora ou restaurar depois.', 'Excluir', true)) return;
        var b = this; await A.run(b, 'Excluindo…', async function () {
          await api('/api/admin/promotions/delete', { id: id }); A.setDirty(false); await A.loadAll(); location.hash = '#/promocoes';
          toast('Promoção excluída.', null, { label: 'Desfazer', run: async function () { try { var v = await api('/api/admin/promotions/versions?id=' + encodeURIComponent(id)); var r = await api('/api/admin/promotions/restore', { versionId: v[0].id }); await A.loadAll(); location.hash = '#/promocoes/' + r.id; toast('Restaurada como rascunho.'); } catch (e) { toast(e.message, 'error'); } } });
        }).catch(function () {});
      } }));
      actions.push(h('button', { type: 'button', class: 'btn ghost', onclick: function () { showHistory('promotion', id, function (rid) { A.setDirty(false); location.hash = '#/promocoes/' + rid; A.route(); }); } }, ['Histórico']));
      actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Duplicar', onclick: async function () { try { var x = await api('/api/admin/promotions/duplicate', { id: id }); A.setDirty(false); await A.loadAll(); toast('Cópia criada como rascunho.'); location.hash = '#/promocoes/' + x.id; } catch (e) { toast(e.message, 'error'); } } }));
      if (src.live) actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Encerrar agora', onclick: async function () {
        if (!await A.confirmDialog('Encerrar “' + p.name + '” agora?', 'A promoção sai da loja e os preços normais voltam na hora. Ela continua salva como rascunho.', 'Encerrar')) return;
        var b = this; await A.run(b, 'Encerrando…', async function () { await api('/api/admin/promotions/unpublish', { id: id }); await A.loadAll(); toast('Promoção encerrada. Preços normais de volta.'); A.route(); }).catch(function () {});
      } }));
    }
    var draftBtn = h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho', onclick: function () { save(draftBtn, false); } });
    actions.push(draftBtn, publishBtn);

    main.append(h('div', { class: 'builder' }, [
      h('div', { class: 'builder-main' }, [
        h('div', { class: 'builder-top' }, [h('a', { class: 'back-link', href: '#/promocoes' }, [svg('left'), 'Promoções']), nameIn, h('div', { class: 'status-line' }, statusOf(src, 'promotion'))]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Identidade' }), fText(p, 'description', 'Descrição (opcional)', { max: 400, multiline: true, rows: 2 }, changed), fText(p, 'badge', 'Selo nos produtos (opcional)', { max: 24, placeholder: 'Ex.: Black, −15%, Lançamento', hint: 'Vazio: mostra o percentual de desconto quando os preços estão visíveis.' }, changed), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Cor da promoção' }), pal, h('small', { class: 'hint', text: 'Usada só no selo, no título e no temporizador. O preto e amarelo da loja continuam.' })])]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Período' }), h('p', { class: 'hint', text: 'Deixe o início vazio para começar ao publicar e o término vazio para uma promoção sem prazo.' }), h('div', { class: 'grid2' }, [fDate(p, 'startsAt', 'Começa em', changed), fDate(p, 'endsAt', 'Termina em', changed)]), fToggle(p, 'countdown', 'Mostrar temporizador', changed, 'Precisa de data de término.')]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Produtos e descontos' }), rules, itemsBox, q, addList]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Na vitrine' }), vis])
      ]),
      h('aside', { class: 'builder-preview' }, [pv.el])
    ]), h('div', { class: 'savebar' }, actions));
    drawItems(); drawAdd(); syncPublishLabel(); refresh();
    window.addEventListener('hashchange', function once() { pv.destroy(); window.removeEventListener('hashchange', once); });
  }

  window.AcantoAdminSite = { sections: sectionsView, promotions: promotionsView };
})();
