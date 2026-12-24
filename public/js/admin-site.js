/* "Personalizar site" (construtor modular) e "Promoções" do painel administrativo.
   Tudo é montado com nós de DOM e valores de campo; nada digitado vira HTML.
   O servidor valida cada componente com um schema próprio e só aceita mídias da biblioteca
   e links internos. A pré-visualização é a vitrine real (preview.html) recebendo o rascunho. */
(function () {
  'use strict';
  var A = window.AcantoAdmin, h = A.h, svg = A.svg, iconBtn = A.iconBtn, toast = A.toast, api = A.api, data = A.data;
  var uid = function () { return 'c' + Math.random().toString(36).slice(2, 10); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var SLOTS = [['topo', 'Depois do topo', 'Logo abaixo do título, da busca, da navegação rápida e do carrossel'], ['meio', 'Antes do catálogo', 'Entre os espaços do topo e o catálogo completo'], ['catalogo', 'Depois do catálogo', 'Abaixo de todas as categorias de produtos'], ['final', 'Antes das dúvidas', 'Depois de "Sobre a loja", antes das perguntas frequentes']];
  var FIXED = ['Topo da loja (título, busca, navegação rápida, destaques)', '', 'Catálogo completo com filtros', 'Como comprar e Sobre a loja', 'Dúvidas frequentes e rodapé'];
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
    shelf: { type: 'products', label: 'Prateleira de produtos', group: 'Produtos', hint: 'Cartões em rolagem lateral.', make: function () { return shelfDefaults('shelf'); } },
    carousel: { type: 'products', label: 'Carrossel de produtos', group: 'Produtos', hint: 'Um produto grande por vez.', make: function () { return shelfDefaults('carousel'); } },
    grid: { type: 'products', label: 'Grade de produtos', group: 'Produtos', hint: 'Cartões em linhas e colunas.', make: function () { return shelfDefaults('grid'); } },
    recent: { label: 'Vistos recentemente', group: 'Produtos', hint: 'Os produtos que o próprio cliente abriu. Some quando não há nenhum.', make: function () { return { title: 'Vistos recentemente' }; } },
    quicknav: { label: 'Navegação rápida', group: 'Ação', hint: 'Atalhos horizontais para categorias, marcas, ofertas.', make: function () { return { title: '', items: [navItem('Ofertas', 'tag', { kind: 'explore', offers: true })], style: 'icons' }; } },
    featured: { label: 'Produto em destaque', group: 'Produtos', hint: 'Um produto com foto grande e texto.', make: function () { return { productId: '', title: '', text: '', side: 'left' }; } },
    image: { label: 'Fotografia', group: 'Mídia', hint: 'Uma foto com legenda e link opcionais.', make: function () { return { src: '', alt: '', ratio: 'auto', caption: '', link: null }; } },
    gallery: { label: 'Carrossel de fotos e vídeos', group: 'Mídia', hint: 'Fotos e vídeos juntos, um por vez, em faixa ou em grade.', make: function () { return { images: [], layout: 'carousel', perView: 'one', ratio: '16:9', autoplay: false, interval: 6 }; } },
    mosaic: { label: 'Mosaico', group: 'Mídia', hint: '3 a 5 fotos em composição.', make: function () { return { tiles: [] }; } },
    video: { label: 'Vídeo', group: 'Mídia', hint: 'Vídeo próprio, YouTube ou Vimeo.', make: function () { return { source: 'youtube', src: '', videoId: '', title: '', poster: '', autoplay: false }; } },
    banner: { label: 'Banner', group: 'Mídia', hint: 'Imagem larga com título e botão.', make: function () { return { image: '', title: '', text: '', button: null, tone: 'dark', height: 'md' }; } },
    button: { label: 'Botão de ação', group: 'Ação', hint: 'Leva a um produto, categoria ou WhatsApp.', make: function () { return { button: { label: '', link: { kind: 'whatsapp', text: '' }, style: 'primary' } }; } },
    countdown: { label: 'Temporizador', group: 'Ação', hint: 'Contagem regressiva até uma data.', make: function () { return { title: '', until: new Date(Date.now() + 7 * 864e5).toISOString(), doneText: '' }; } },
    divider: { label: 'Divisor', group: 'Ação', hint: 'Linha ou espaço entre blocos.', make: function () { return { style: 'line' }; } },
    headline: { label: 'Título Editorial', group: 'Texto', hint: 'Título em várias linhas, cada uma com fonte, tamanho, cor e contorno próprios.', make: function () { return applyTypoPreset({ lines: [hlLine('eyebrow', 'Imersão de estúdio'), hlLine('title', 'Experiência'), hlLine('title2', 'em movimento'), hlLine('text', '')].filter(function (l) { return l.text; }), align: 'start', alignMobile: 'inherit', scaleMobile: 70, button: null }, 'monument'); } },
    cinema: { label: 'Vitrine cinematográfica', group: 'Composição', hint: 'Vídeo ou foto de fundo, produto por cima, texto, ficha e botões.', make: function () { return { eyebrow: '', title: '', accent: '', text: '', media: 'upload', video: '', videoId: '', poster: '', image: '', imageMobile: '', alt: '', productId: '', productImage: '', productAlt: '', specs: [], features: [], buttons: [], layout: 'side', side: 'left', dim: 45, autoplay: true, loop: true, inView: true, height: 'lg', bgStyle: 'gradient', c1: '#17171b', c2: '#050506', badges: [], until: null, productCutout: true, layer: null, typo: null }; } },
    hologram: { label: 'Holograma 3D', group: 'Composição', hint: 'O emblema da Acanto Tech girando em 3D, com luz, sozinho ou com texto e botões.', make: function () { return { model: 'emblem', eyebrow: '', title: '', accent: '', text: '', buttons: [], typo: null, place: 'center', mobileOrder: 'holo', mobileSlot: 'keep', color1: '', color2: '', intensity: 100, opacity: 100, size: 78, sizeMobile: 86, height: 460, heightMobile: 340, particles: 35, speed: 30, direction: 'cw', tilt: 8, float: 40, beams: 45, pulse: 35, play: 'inview', interactive: true, animate: true, alt: 'Emblema da Acanto Tech em holograma' }; } },
    finishes: { label: 'Galeria de acabamentos', group: 'Composição', hint: 'As cores do produto abrindo em leque, com ficha e botão.', make: function () { return { eyebrow: '', title: '', accent: '', items: [], spread: 55, trigger: 'enter', specs: 3, buy: true, details: true, glow: 'product', gap: 'normal', display: 'fan', price: true, bg: null, cardBg: null }; } },
    bento: { label: 'Bento Grid', group: 'Composição', hint: 'Blocos de tamanhos diferentes: categorias, produtos, campanhas, diferenciais.', make: function () { return { eyebrow: '', title: '', accent: '', tiles: [bentoTile('category', 'large'), bentoTile('category', 'square'), bentoTile('contact', 'square')], height: 'md', gap: 'normal' }; } },
    concierge: { label: 'Atendimento', group: 'Ação', hint: 'Produto não encontrado, encomendas e trocas direto no WhatsApp.', make: function () { return { eyebrow: '', title: 'Procura outra configuração?', text: '', buttonLabel: 'Falar no WhatsApp', message: 'Olá! Vim pelo site e procuro um produto que não encontrei.', topics: [], tone: 'brand' }; } },
    // Catálogo completo: obrigatório e único; não aparece em "Adicionar" (grupo fora da biblioteca).
    catalog: { label: 'Catálogo completo', group: 'Sistema', hint: 'Todos os produtos publicados, por categoria.', make: function () { return { photoBg: null, catOrder: [], sorts: [] }; } },
    howto: { label: 'Como comprar', group: 'Sistema', hint: 'Etapas da compra.', make: function () { return window.AcantoInstitutional.howDefault(); } },
    about: { label: 'Sobre a loja', group: 'Sistema', hint: 'Diferenciais da loja.', make: function () { return window.AcantoInstitutional.aboutDefault((A.data.settings || {}).terms); } },
    announcement: { label: 'Barra de anúncio', group: 'Página inteira', hint: 'Faixa no topo de todas as páginas.', make: function () { return { text: '', link: null }; } },
    popup: { label: 'Pop-up', group: 'Página inteira', hint: 'Janela com imagem ou vídeo.', make: function () { return { title: '', text: '', image: '', videoSource: 'none', src: '', videoId: '', button: null, frequency: 'session' }; } }
  };
  function shelfDefaults(layout) {
    return { title: '', subtitle: '', productIds: [], layout: layout, feed: { mode: 'manual', cat: '', brand: '', cond: '', onlyAvailable: false, recentDays: 0, limit: 12 }, exclude: [], hidden: [], priceDisplay: 'auto', photoBg: null,
      discount: { enabled: false, mode: 'percent', value: 10, condition: '', conditionLabel: '', name: '', applyTo: 'listed', listed: [], excludeProducts: [], excludeVariants: [], startsAt: null, endsAt: null, show: { badge: true, strike: true, saved: false, countdown: false } } };
  }
  function navItem(label, icon, link) { return { id: uid(), label: label, icon: icon || 'grid', image: '', link: link || { kind: 'explore' }, startsAt: null, endsAt: null }; }
  /* Fundo das fotos de produto: escolha visual (amostras), cores próprias para degradê/cor. */
  var STAGE_OPTS = [['graphite', 'Grafite', 'Padrão: cinza-escuro com brilho suave no alto.'], ['glow', 'Escuro com brilho', 'Quase preto, com luz no centro e um reflexo amarelo discreto.'], ['transparent', 'Transparente', 'Sem caixa: o produto recortado fica direto sobre a página.'],
    ['light', 'Claro', 'Cinza bem claro, como foto de estúdio.'], ['gradient', 'Degradê', 'Duas cores à sua escolha, em diagonal.'], ['color', 'Cor própria', 'Uma cor só, à sua escolha.']];
  function stagePicker(cfg, onChange, opt) {
    opt = opt || {};
    var box = h('div', { class: 'stage-pick' });
    function sw(style) {
      var t = h('span', { class: 'stg-sw stg-' + style, 'aria-hidden': 'true' }, [h('i')]);
      if (style === 'gradient') t.style.background = 'linear-gradient(160deg, ' + A.hex(cfg ? cfg.c1 : '#2a2a30') + ', ' + A.hex(cfg ? cfg.c2 : '#0d0d10') + ')';
      if (style === 'color') t.style.background = A.hex(cfg ? cfg.c1 : '#2a2a30');
      return t;
    }
    function draw() {
      box.replaceChildren();
      var name = 'stg' + uid(), g = h('div', { class: 'stg-grid', role: 'radiogroup', 'aria-label': opt.label || 'Fundo das fotos' });
      var list = (opt.inherit ? [['', 'Igual ao da loja', 'Usa o fundo escolhido em “Fotos dos produtos”.']] : []).concat(STAGE_OPTS);
      list.forEach(function (x) {
        var on = x[0] === '' ? !cfg : !!cfg && cfg.style === x[0], id = name + (x[0] || 'loja');
        var r = h('input', { type: 'radio', name: name, id: id, class: 'sr-only', checked: on });
        r.addEventListener('change', function () {
          cfg = x[0] === '' ? null : Object.assign({ c1: '#2a2a30', c2: '#0d0d10' }, cfg || {}, { style: x[0] });
          if (cfg && x[0] === 'color' && (!cfg.c1 || cfg.c1 === '#2a2a30')) cfg.c1 = '#1b2233';
          if (cfg && x[0] === 'gradient' && cfg.c1 === '#2a2a30' && cfg.c2 === '#0d0d10') { cfg.c1 = '#3a3428'; cfg.c2 = '#0b0b0d'; }
          onChange(cfg); draw();
        });
        g.append(r, h('label', { for: id, class: 'stg-opt', title: x[2] }, [x[0] ? sw(x[0]) : h('span', { class: 'stg-sw stg-inherit', 'aria-hidden': 'true' }, [h('i')]), h('span', { text: x[1] })]));
      });
      box.append(g);
      var cur = list.filter(function (x) { return cfg ? x[0] === cfg.style : x[0] === ''; })[0];
      if (cur) box.append(h('p', { class: 'hint', text: cur[2] }));
      if (cfg && (cfg.style === 'gradient' || cfg.style === 'color')) {
        var row = h('div', { class: 'stg-colors' });
        [['c1', cfg.style === 'gradient' ? 'Cor de cima' : 'Cor'], ['c2', 'Cor de baixo']].forEach(function (k, i) {
          if (i === 1 && cfg.style !== 'gradient') return;
          var inp = h('input', { type: 'color', value: A.hex(cfg[k[0]]) });
          inp.addEventListener('input', function () { cfg[k[0]] = inp.value; onChange(cfg); var t = box.querySelector('.stg-opt input:checked + label .stg-sw, input:checked + .stg-opt .stg-sw'); if (t) t.replaceWith(sw(cfg.style)); });
          row.append(h('label', { class: 'stg-color' }, [inp, h('span', { text: k[1] })]));
        });
        box.append(row);
      }
    }
    draw(); return box;
  }
  /* ---------- fotos por prateleira: qual versão da foto aparece AQUI e como assenta no fundo ----------
     Mesmas regras da loja (app.js › shelfPhoto): escolhida à mão → sem fundo (se pedida e existir) → principal.
     "Sem fundo" = versão mais recente feita pela remoção de fundo (a mesma que o servidor manda à loja). */
  var MEDIA_SRC = /^\/api\/media\/[a-f0-9-]{36}$/;
  function libItem(url) { return (data.media || []).filter(function (m) { return m.url === url; })[0] || null; }
  function stamp(m) { return new Date(m.updatedAt || m.createdAt || 0).getTime(); }
  function cutoutOf(url) {
    var v = (data.media || []).filter(function (m) { return m.kind === 'image' && m.source === url && m.options; }).sort(function (a, b) { return stamp(b) - stamp(a); });
    return v.length ? v[0].url : '';
  }
  function mainPhoto(p) { var c = (p.colors || [])[0]; return c && c[2] ? c[2] : ((p.gallery || [])[0] || ''); }
  function shelfPhotoOf(p, ph) {
    var base = mainPhoto(p); if (!ph) return base;
    var pick = (ph.picks || []).filter(function (x) { return x.id === p.id; })[0];
    if (pick && MEDIA_SRC.test(pick.src)) return pick.src;
    if (ph.source === 'cutout' && base && cutoutOf(base)) return cutoutOf(base);
    return base;
  }
  /** Fotos que fazem sentido para o produto: as dele (cores e galeria), as versões delas (sem fundo, editadas) e,
   *  se a foto dele já for uma versão, a original e as irmãs. Nada é copiado: são as mídias da biblioteca. */
  function photoChoices(p) {
    var out = [], seen = {};
    function add(src, label) { if (!src || seen[src] || !MEDIA_SRC.test(src)) return; seen[src] = 1; out.push({ src: src, label: label }); }
    var own = [];
    (p.colors || []).forEach(function (c, i) { if (c[2]) own.push([c[2], i === 0 ? 'Principal' : 'Cor ' + (c[0] || i + 1)]); });
    (p.gallery || []).forEach(function (g, i) { own.push([g, own.length ? 'Galeria ' + (i + 1) : 'Principal']); });
    own.forEach(function (o) {
      var m = libItem(o[0]);
      add(o[0], o[1] + (m && m.options ? ' (sem fundo)' : ''));
      if (m && m.source) add(m.source, 'Original · ' + o[1]);
      (data.media || []).filter(function (v) { return v.kind === 'image' && v.url !== o[0] && (v.source === o[0] || (m && m.source && v.source === m.source)); })
        .sort(function (a, b) { return stamp(b) - stamp(a); })
        .forEach(function (v) { add(v.url, (v.options ? 'Sem fundo' : 'Editada') + ' · ' + o[1]); });
    });
    return out;
  }
  var BLEND_HINT = {
    auto: 'Como as outras prateleiras: a foto fica no palco das fotos (o fundo escolhido acima).',
    integrate: 'Sem caixa: a foto sem fundo fica direto sobre o fundo da prateleira. Foto com fundo vira um quadro que preenche o espaço, alinhado com as outras.',
    original: 'A foto aparece inteira, sem corte, com o fundo que ela tem. Bom para fotos de estúdio que você não quer recortar.'
  };
  /** Painel "Fotos nesta prateleira". holder.photo: null = como sempre. ids(): produtos que aparecem aqui. */
  function t2(v, k) { return { v: v[k] }; }
  function photoForm(holder, ids, ch, opt) {
    opt = opt || {};
    var box = h('div', { class: 'stack ph-form' }), openId = '';
    function cfg() { var v = holder.photo || {}; return { source: v.source || 'default', blend: v.blend || 'auto', picks: (v.picks || []).slice(), scale: +v.scale || 100, pos: v.pos || 'center' }; }
    function set(fn) {
      var v = cfg(); fn(v);
      var keep = ids(); v.picks = v.picks.filter(function (x) { return keep.indexOf(x.id) > -1 && MEDIA_SRC.test(x.src); });
      holder.photo = v.source === 'default' && v.blend === 'auto' && !v.picks.length && v.scale === 100 && v.pos === 'center' ? null : v;
      ch(); draw();
    }
    function draw() {
      var v = cfg(), t = { source: v.source, blend: v.blend };
      box.replaceChildren(
        fSegment(t, 'source', 'Foto usada', [['default', 'Foto principal'], ['cutout', 'Sem fundo, quando houver']], function () { set(function (o) { o.source = t.source; }); }),
        h('p', { class: 'hint', text: v.source === 'cutout' ? 'Usa a versão sem fundo da foto principal de cada produto. Quem não tem continua com a foto principal.' : 'A mesma foto que aparece no resto do site.' }),
        fSegment(t, 'blend', 'Como a foto assenta no fundo', [['auto', 'Padrão'], ['integrate', 'Integrar ao fundo'], ['original', 'Manter fundo original']], function () { set(function (o) { o.blend = t.blend; }); }),
        h('p', { class: 'hint', text: BLEND_HINT[v.blend] }),
        h('div', { class: 'grid2' }, [fRange(t2(v, 'scale'), 'v', 'Escala das fotos', 60, 130, 5, '%', function (x) { }), fSelect(t2(v, 'pos'), 'v', 'Posição das fotos', [['center', 'Centro'], ['top', 'Encostada em cima'], ['bottom', 'Encostada embaixo']], function () { })]));
      // Escala e posição: gravadas ao soltar (fRange/fSelect avisam por ch; aqui o set redesenha).
      box.querySelectorAll('.grid2 input[type=range], .grid2 select').forEach(function (inp) { inp.addEventListener('change', function () { var val = inp.tagName === 'SELECT' ? inp.value : +inp.value; set(function (o) { if (inp.tagName === 'SELECT') o.pos = val; else o.scale = val; }); }); });
      var list = ids().map(function (id) { return data.products.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
      if (!list.length) { box.append(h('p', { class: 'hint', text: opt.empty || 'Adicione produtos para escolher as fotos de cada um.' })); return; }
      var rows = h('div', { class: 'ph-list', role: 'list', 'aria-label': 'Foto de cada produto aqui' });
      list.forEach(function (p) {
        var pick = v.picks.filter(function (x) { return x.id === p.id; })[0], src = shelfPhotoOf(p, v), base = mainPhoto(p);
        var state = pick ? 'Escolhida para esta prateleira' : !base ? 'Sem foto: aparece a ilustração' : v.source === 'cutout' ? (cutoutOf(base) ? 'Versão sem fundo' : 'Sem versão sem fundo: usa a principal') : 'Foto principal';
        var warn = !pick && v.source === 'cutout' && base && !cutoutOf(base);
        var isOpen = openId === p.id;
        var tog = h('button', { type: 'button', class: 'btn ghost small', 'aria-expanded': String(isOpen), text: isOpen ? 'Fechar' : 'Trocar foto', onclick: function () { openId = isOpen ? '' : p.id; draw(); } });
        var row = h('div', { class: 'ph-row', role: 'listitem' }, [
          h('span', { class: 'ph-thumb' }, [src ? h('img', { src: src, alt: '', loading: 'lazy' }) : h('span', { class: 'muted small', text: 'sem foto' })]),
          h('span', { class: 'ph-main' }, [h('b', { text: p.name }), h('small', { class: warn ? 'ph-warn' : 'muted', text: state })]), tog]);
        rows.append(row);
        if (!isOpen) return;
        var choose = function (srcPick) { set(function (o) { o.picks = o.picks.filter(function (x) { return x.id !== p.id; }); if (srcPick) o.picks.push({ id: p.id, src: srcPick }); }); };
        var opts = [{ src: '', label: v.source === 'cutout' ? 'Automática (sem fundo, quando houver)' : 'Automática (foto principal)', show: shelfPhotoOf(p, { source: v.source, picks: [] }) }]
          .concat(photoChoices(p).map(function (x) { return { src: x.src, label: x.label, show: x.src }; }));
        var strip = h('div', { class: 'ph-choices', role: 'radiogroup', 'aria-label': 'Foto de ' + p.name + ' nesta prateleira' }, opts.map(function (o) {
          var on = o.src ? !!pick && pick.src === o.src : !pick;
          return h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: 'ph-choice' + (on ? ' on' : ''), title: o.label, onclick: function () { choose(o.src); } },
            [h('span', { class: 'ph-thumb' }, [o.show ? h('img', { src: o.show, alt: '', loading: 'lazy' }) : h('span', { class: 'muted small', text: '—' })]), h('small', { text: o.label })]);
        }));
        if (pick && !opts.some(function (o) { return o.src === pick.src; })) strip.append(h('button', { type: 'button', role: 'radio', 'aria-checked': 'true', class: 'ph-choice on', title: 'Da biblioteca' }, [h('span', { class: 'ph-thumb' }, [h('img', { src: pick.src, alt: '' })]), h('small', { text: 'Da biblioteca' })]));
        rows.append(h('div', { class: 'ph-pick' }, [strip, h('div', { class: 'ph-pick-acts' }, [
          h('button', { type: 'button', class: 'link-btn', text: 'Outra foto da biblioteca…', onclick: async function () { var u = await A.pickMedia(false, 'image', { product: p.id, current: pick ? [pick.src] : [] }); if (u[0]) choose(u[0]); } }),
          h('small', { class: 'hint', text: 'Vale só aqui. O produto e as outras prateleiras continuam com as fotos deles. Para criar uma versão sem fundo, use Fotos e vídeos › Remover fundo.' })])]));
      });
      box.append(rows);
    }
    draw();
    var ph = holder.photo;
    return h('details', { class: 'opt-more ph-details' + (ph ? ' has-value' : ''), open: !!ph || !!opt.open }, [h('summary', { text: (opt.title || 'Quais fotos aparecem nesta prateleira') + (ph ? ' (personalizado)' : '') }), box]);
  }
  function shelfFill(c) {
    // Prateleiras antigas (antes desta versão) ganham os campos novos com valores que não mudam nada.
    var d = shelfDefaults(c.layout); ['subtitle', 'feed', 'exclude', 'hidden', 'priceDisplay', 'discount', 'photoBg'].forEach(function (k) { if (c[k] === undefined) c[k] = d[k]; });
    c.discount.show = Object.assign({}, d.discount.show, c.discount.show || {}); return c;
  }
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
      case 'products': return (c.feed && c.feed.mode === 'auto' ? 'Automática' : c.productIds.length + (c.productIds.length === 1 ? ' produto' : ' produtos')) + (c.discount && c.discount.enabled ? ' · com desconto' : '') + (c.title ? ' · ' + c.title : '');
      case 'quicknav': return c.items.length + (c.items.length === 1 ? ' atalho' : ' atalhos');
      case 'recent': return c.title || 'Vistos recentemente';
      case 'featured': return c.productId ? productName(c.productId) : 'Escolha o produto';
      case 'image': return c.alt || (c.src ? 'Foto escolhida' : 'Escolha a foto');
      case 'gallery': var nv = c.images.filter(function (x) { return x.kind === 'video'; }).length, nf = c.images.length - nv; return [nf ? nf + (nf === 1 ? ' foto' : ' fotos') : '', nv ? nv + (nv === 1 ? ' vídeo' : ' vídeos') : ''].filter(Boolean).join(' e ') || 'Vazio';
      case 'mosaic': return c.tiles.length + ' fotos';
      case 'button': return c.button.label || 'Botão sem texto';
      case 'divider': return c.style === 'line' ? 'Linha' : 'Espaço';
      case 'announcement': return c.text || 'Sem texto';
      case 'cinema': case 'concierge': return c.title || 'Sem título';
      case 'hologram': return c.title ? 'Holograma · ' + c.title : 'Holograma do emblema';
      case 'headline': return c.lines.filter(function (l) { return l.role === 'title' || l.role === 'title2'; }).map(function (l) { return l.text; }).join(' ') || 'Sem título';
      case 'finishes': return c.items.length ? c.items.map(function (x) { return productName(x.productId); }).join(', ') : 'Escolha os produtos';
      case 'bento': return c.tiles.length + (c.tiles.length === 1 ? ' bloco' : ' blocos') + (c.title ? ' · ' + c.title : '');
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
      case 'products': if ((!c.feed || c.feed.mode === 'manual') && !c.productIds.length) m = 'escolha pelo menos um produto ou use a seleção automática';
        else if (c.discount && c.discount.enabled && !(c.discount.value >= 1)) m = 'informe o valor do desconto da prateleira';
        else if (c.discount && c.discount.enabled && c.discount.mode === 'percent' && c.discount.value > 90) m = 'o desconto vai até 90%';
        else if (c.discount && c.discount.enabled && c.discount.condition === 'custom' && !c.discount.conditionLabel.trim()) m = 'descreva a condição do desconto';
        else if (c.discount && c.discount.enabled && c.discount.show.countdown && !c.discount.endsAt) m = 'escolha quando o desconto termina (para a contagem)';
        break;
      case 'quicknav': if (!c.items.length || c.items.some(function (i) { return !i.label.trim(); })) m = 'dê um nome a cada atalho'; break;
      case 'featured': if (!c.productId) m = 'escolha o produto'; break;
      case 'image': if (!c.src) m = 'escolha a foto'; else if (!need(c.alt)) m = 'descreva a foto (texto alternativo)'; else if (!linkOk(c.link)) m = 'complete o destino do link'; break;
      case 'gallery': if (!c.images.length) m = 'adicione pelo menos uma foto ou um vídeo'; else { var bad = c.images.map(itemProblem).map(function (x, i) { return x ? 'item ' + (i + 1) + ': ' + x : ''; }).filter(Boolean)[0]; if (bad) m = bad; } break;
      case 'mosaic': if (c.tiles.length < 3) m = 'escolha de 3 a 5 fotos'; else if (c.tiles.some(function (i) { return !need(i.alt); })) m = 'descreva todas as fotos'; break;
      case 'video': if (c.source === 'upload' ? !c.src : !c.videoId) m = c.source === 'upload' ? 'envie o vídeo' : 'cole o link do vídeo'; break;
      case 'banner': if (!need(c.title)) m = 'escreva o título'; else if (!btnOk(c.button)) m = 'complete o botão (texto e destino)'; break;
      case 'button': if (!btnOk(c.button)) m = 'complete o texto e o destino do botão'; break;
      case 'countdown': if (!need(c.title) || !c.until) m = 'preencha título e data final'; break;
      case 'announcement': if (!need(c.text)) m = 'escreva o anúncio'; else if (!linkOk(c.link)) m = 'complete o destino do link'; break;
      case 'popup': if (!need(c.title)) m = 'escreva o título'; else if (c.videoSource === 'none' && !c.image) m = 'escolha uma imagem ou um vídeo'; else if (c.videoSource === 'youtube' && !c.videoId) m = 'cole o link do YouTube'; else if (c.videoSource === 'upload' && !c.src) m = 'envie o vídeo'; else if (!btnOk(c.button)) m = 'complete o botão'; break;
    }
    switch (c.type) {
      case 'cinema':
        if (!need(c.title)) m = 'escreva o título';
        else if (c.media === 'upload' && !c.video) m = 'envie o vídeo (ou troque para foto)';
        else if ((c.media === 'youtube' || c.media === 'vimeo') && !c.videoId) m = 'cole o link do vídeo';
        else if (c.media === 'image' && !c.image) m = 'escolha a foto de fundo';
        else if (c.image && !need(c.alt)) m = 'descreva a foto de fundo';
        else if (c.buttons.some(function (b) { return !btnOk(b); })) m = 'complete os botões (texto e destino)'; break;
      case 'finishes': if (!c.items.length) m = 'escolha pelo menos um produto'; break;
      case 'headline': if (!c.lines.some(function (l) { return l.role === 'title' && need(l.text); })) m = 'escreva a linha de título'; else if (c.lines.some(function (l) { return !need(l.text); })) m = 'complete ou remova as linhas vazias'; else if (c.lines.some(function (l) { return l.style.fill === 'none' && !l.style.stroke; })) m = 'linha sem preenchimento precisa de contorno'; else if (c.button && !btnOk(c.button)) m = 'complete o botão'; break;
      case 'bento': var tb = c.tiles.map(function (t) { return tileProblem(t, c); }).map(function (x, i) { return x ? 'bloco ' + (i + 1) + ': ' + x : ''; }).filter(Boolean)[0]; if (tb) m = tb; break;
      case 'concierge': if (!need(c.title)) m = 'escreva o título'; else if (!need(c.message)) m = 'escreva a mensagem do WhatsApp'; else if (c.topics.some(function (t) { return !need(t.label) || !need(t.message); })) m = 'complete os assuntos (nome e mensagem)'; break;
    }
    if (!m && c.startsAt && c.endsAt && c.startsAt >= c.endsAt) m = 'o término precisa ser depois do início';
    // Aparência universal: o mesmo que o servidor confere (fundo com mídia escolhida, contorno quando sem preenchimento).
    if (!m && c.look && c.look.bg && c.look.bg.kind === 'image' && !c.look.bg.image) m = 'escolha a foto do fundo (Aparência)';
    if (!m && c.look && c.look.bg && c.look.bg.kind === 'video' && !c.look.bg.video) m = 'envie o vídeo do fundo (Aparência)';
    if (!m && c.look && c.look.typo && ['title', 'text'].some(function (k) { var p = c.look.typo[k]; return p && p.fill === 'none' && !p.stroke; })) m = 'texto só com contorno precisa de espessura (Tipografia)';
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
  /* "Título e subtítulo": largura do fundo × largura do texto e espaçamentos (headingLayoutSchema). Campo vazio =
     padrão do site; o celular pode ter valores próprios. "Restaurar" volta exatamente ao comportamento anterior. */
  var HD_SPACING = [['marginTop', 'Margem superior', 200], ['marginBottom', 'Margem inferior', 200], ['padY', 'Espaço interno vertical', 160], ['padX', 'Espaço interno horizontal', 120], ['gap', 'Distância entre título e subtítulo', 80]];
  function headingLayoutForm(c, ch) {
    var box = h('details', { class: 'opt-more hd-layout', open: !!c.layout });
    function L() { if (!c.layout) c.layout = { container: 'site', customWidth: 960, content: 'auto', marginTop: null, marginBottom: null, padY: null, padX: null, gap: null, mobile: null }; return c.layout; }
    function pxField(o, k, label, max, onset) {
      var i = h('input', { type: 'number', min: '0', max: String(max), step: '1', inputmode: 'numeric', placeholder: 'Padrão', value: o && typeof o[k] === 'number' ? String(o[k]) : '', 'aria-label': label + ' (px)' });
      i.addEventListener('change', function () { var v = i.value.trim() === '' ? null : Math.max(0, Math.min(max, Math.round(+i.value) || 0)); if (v !== null) i.value = String(v); onset()[k] = v; ch(); });
      return fld(label + ' (px)', i);
    }
    function draw() {
      var o = c.layout || {};
      var kids = [h('summary', { text: 'Largura e espaçamento' })];
      var cont = h('select', { 'aria-label': 'Largura do fundo' }, [['site', 'Largura padrão do site'], ['row', 'Linha inteira da área de conteúdo'], ['bleed', 'Tela inteira, de ponta a ponta'], ['custom', 'Largura personalizada']].map(function (x) { return h('option', { value: x[0], text: x[1] }); }));
      cont.value = o.container || 'site'; cont.addEventListener('change', function () { L().container = cont.value; ch(); draw(); });
      kids.push(fld('Largura do fundo (contêiner)', cont, 'Até onde vai o fundo do componente. Em tela inteira o fundo encosta nas duas bordas, também no celular, e os cantos ficam retos.'));
      if (o.container === 'custom') { L(); kids.push(fRange(c.layout, 'customWidth', 'Largura personalizada', 320, 1920, 10, ' px', ch, 'Nunca passa da tela: no celular ocupa a largura disponível.')); }
      var seg = { content: o.content || 'auto' };
      kids.push(fSegment(seg, 'content', 'Largura do texto (conteúdo)', [['auto', 'Automática'], ['narrow', 'Restrita'], ['wide', 'Ampla'], ['full', 'Toda a largura']], function () { L().content = seg.content; ch(); }));
      kids.push(h('p', { class: 'hint', text: 'O texto tem margem própria dentro do fundo. Centralizar não estreita o texto.' }));
      kids.push(h('div', { class: 'grid2' }, HD_SPACING.map(function (x) { return pxField(o, x[0], x[1], x[2], L); })));
      var m = o.mobile || {};
      kids.push(h('p', { class: 'flabel', text: 'No celular (opcional)' }));
      kids.push(h('div', { class: 'grid2' }, HD_SPACING.map(function (x) { return pxField(m, x[0], x[1], x[2], function () { var l = L(); if (!l.mobile) l.mobile = { marginTop: null, marginBottom: null, padY: null, padX: null, gap: null }; return l.mobile; }); })));
      kids.push(h('p', { class: 'hint', text: 'Tamanho do título no celular: grupo "Celular", em "Tamanho dos títulos no celular".' }));
      if (c.layout) kids.push(h('button', { type: 'button', class: 'btn ghost sm', text: 'Restaurar largura e espaçamento originais', onclick: function () { c.layout = null; ch(); draw(); } }));
      box.replaceChildren.apply(box, kids);
    }
    draw(); return box;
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
        h('button', { type: 'button', class: 'btn ghost small', text: o[k] ? 'Trocar' : (kind === 'video' ? 'Escolher vídeo' : 'Escolher imagem'), onclick: async function () { var u = await A.pickMedia(false, kind, { current: o[k] ? [o[k]] : [] }); if (u[0]) { o[k] = u[0]; ch(); draw(); } } }),
        o[k] ? h('button', { type: 'button', class: 'link-btn', text: 'Remover', onclick: function () { o[k] = ''; ch(); draw(); } }) : '');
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
          var v = i.value.trim(), id = o[srcKey] === 'vimeo' ? (A.vimeoId(v) || '') : (A.ytId(v) || '');
          o.videoId = id; note.textContent = v && !id ? (o[srcKey] === 'vimeo' ? 'Link não reconhecido. Use o endereço do vídeo no Vimeo (vimeo.com/123456789).' : 'Link não reconhecido. Use o endereço do vídeo no YouTube: comum, compartilhado (youtu.be), Shorts ou ao vivo.') : ''; ch();
        });
        wrap.append(fld('Link do vídeo', i), note);
      }
    }
    draw(); return wrap;
  }
  function linkTargets(kind) {
    if (kind === 'product') return data.products.filter(function (p) { return !p.archivedAt; }).map(function (p) { return [p.id, p.name + (p.published ? '' : ' (oculto)')]; });
    if (kind === 'category') return data.categories.map(function (c) { return [c.id, c.name]; });
    if (kind === 'section') return data.sections.map(function (s) { return [s.id, s.draft.name]; });
    if (kind === 'promotion') return data.promotions.map(function (s) { return [s.id, s.draft.name]; });
    if (kind === 'page') return [['catalogo', 'Catálogo'], ['sobre', 'Sobre a loja'], ['comprar', 'Como comprar'], ['duvidas', 'Dúvidas'], ['privacidade', 'Política de privacidade'], ['trocas', 'Trocas e garantia']];
    return [];
  }
  function fLink(o, k, label, ch, optional, allowUrl) {
    var box = h('div', { class: 'link-edit' });
    function draw() {
      box.replaceChildren();
      var kinds = [['product', 'Produto'], ['category', 'Categoria'], ['section', 'Prateleira ou espaço'], ['promotion', 'Promoção'], ['whatsapp', 'WhatsApp'], ['page', 'Página da loja']].concat(allowUrl ? [['url', 'Endereço externo (https://)']] : []);
      var sel = h('select', { 'aria-label': label + ': tipo de destino' }, (optional ? [h('option', { value: '', text: 'Sem link' })] : []).concat(kinds.map(function (x) { return h('option', { value: x[0], text: x[1] }); })));
      sel.value = o[k] ? o[k].kind : '';
      sel.addEventListener('change', function () {
        var v = sel.value; o[k] = !v ? null : v === 'whatsapp' ? { kind: 'whatsapp', text: '' } : v === 'page' ? { kind: 'page', page: 'catalogo' } : v === 'url' ? { kind: 'url', url: 'https://' } : { kind: v, id: (linkTargets(v)[0] || [''])[0] };
        ch(); draw();
      });
      box.append(sel);
      if (o[k] && o[k].kind === 'url') {
        var u = h('input', { type: 'url', maxlength: '300', placeholder: 'https://', value: o[k].url, 'aria-label': label + ': endereço', inputmode: 'url' });
        u.addEventListener('input', function () { o[k].url = u.value.trim(); ch(); });
        box.append(u, h('small', { class: 'hint', text: 'Só endereços seguros (https://). Abre em outra aba.' }));
      } else if (o[k] && o[k].kind === 'whatsapp') { var t = h('input', { maxlength: '300', placeholder: 'Mensagem que chega pronta no WhatsApp', value: o[k].text, 'aria-label': 'Mensagem do WhatsApp' }); t.addEventListener('input', function () { o[k].text = t.value; ch(); }); box.append(t); }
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
      data.products.filter(function (p) { return !p.archivedAt && o[k].indexOf(p.id) < 0 && (!t || A.slug(p.name).indexOf(t) > -1); }).slice(0, 60).forEach(function (p) {
        list.append(h('button', { type: 'button', class: 'pp-add' + (p.published ? '' : ' draft'), onclick: function () { if (o[k].length >= 40) return toast('Máximo de 40 produtos por bloco.', 'warn'); o[k].push(p.id); ch(); draw(); } }, [svg('plus'), h('span', { text: p.name }), h('small', { text: p.published ? A.money(p.priceCents) : 'rascunho: não aparece na loja' })]));
      });
      if (!data.products.length) list.append(h('p', { class: 'muted', text: 'Cadastre produtos primeiro.' }));
    }
    q.addEventListener('input', draw); draw();
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Produtos (na ordem em que aparecem)' }), chosen, q, list]);
  }
  function fProduct(o, k, ch) { return fSelect(o, k, 'Produto', [['', 'Escolha…']].concat(data.products.filter(function (p) { return !p.archivedAt || p.id === o[k]; }).map(function (p) { return [p.id, p.name + (p.archivedAt ? ' (arquivado)' : p.published ? '' : ' (oculto)')]; })), ch); }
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
      if (arr.length < max) box.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Fotos', onclick: async function () { var u = await A.pickMedia(true, 'image', { current: arr.map(function (x) { return typeof x === 'string' ? x : x.src; }) }); u.slice(0, max - arr.length).forEach(function (src) { arr.push(withExtra ? { src: src, alt: '', label: '', link: null } : { src: src, alt: '' }); }); if (u.length) { ch(); draw(); } } }));
    }
    draw(); return box;
  }

  /* ---------- itens multimídia (galeria / carrossel): fotos e vídeos na mesma lista ---------- */
  function newMediaItem(kind, src) { return { kind: kind, src: src || '', alt: '', source: kind === 'video' ? 'youtube' : 'upload', videoId: '', poster: '', title: '', text: '', button: null, fit: 'cover', hidden: false }; }
  function itemProblem(it) {
    if ((it.kind || 'image') === 'image') return !it.src ? 'escolha a foto' : !need(it.alt) ? 'descreva a foto' : '';
    return it.source === 'upload' ? (it.src ? '' : 'envie o vídeo') : (it.videoId ? '' : 'cole o link do vídeo');
  }
  function fMediaItems(arr, max, ch) {
    var box = h('div', { class: 'media-items' }), open = {};
    function thumb(it) {
      if ((it.kind || 'image') === 'image') return it.src ? h('img', { src: it.src, alt: '' }) : h('span', { class: 'mi-empty' }, [svg('plus')]);
      var poster = it.poster || (it.source === 'youtube' && it.videoId ? 'https://i.ytimg.com/vi/' + it.videoId + '/default.jpg' : '');
      return h('span', { class: 'mi-video' }, [poster ? h('img', { src: poster, alt: '' }) : null, svg('play')].filter(Boolean));
    }
    function draw() {
      box.replaceChildren();
      arr.forEach(function (it, i) {
        it.kind = it.kind || 'image';
        var isV = it.kind === 'video', label = (isV ? 'Vídeo ' : 'Foto ') + (i + 1), prob = itemProblem(it);
        var det = h('details', { class: 'mi-more' }, [h('summary', { text: 'Editar ' + (isV ? 'vídeo' : 'foto') })]); if (open[i]) det.open = true;
        det.addEventListener('toggle', function () { open[i] = det.open; });
        if (isV) det.append(fVideoLink(it, 'source', 'videoId', 'Origem', [['youtube', 'YouTube'], ['vimeo', 'Vimeo'], ['upload', 'Vídeo próprio']], function () { ch(); draw(); }),
          fMedia(it, 'poster', 'Capa (opcional)', 'image', ch, it.source === 'youtube' ? 'Sem capa, usamos a miniatura do YouTube.' : 'Aparece antes de o vídeo tocar.'));
        else det.append(fMedia(it, 'src', 'Foto', 'image', function () { ch(); draw(); }), fText(it, 'alt', 'Descrição da foto', { max: 160, placeholder: 'Ex.: iPhone 15 preto, vista frontal', hint: 'Lida por leitores de tela e pelos buscadores.' }, function () { ch(); status(); }));
        det.append(fText(it, 'title', 'Título (opcional)', { max: 120 }, ch), fText(it, 'text', 'Texto (opcional)', { max: 300, multiline: true, rows: 2 }, ch),
          fButton(it, 'button', 'Botão (opcional)', ch, true), !isV ? fSegment(it, 'fit', 'Enquadramento', [['cover', 'Preencher'], ['contain', 'Foto inteira']], ch) : '');
        var pill = h('small', { class: 'mi-state' + (prob ? ' warn' : '') });
        function status() { prob = itemProblem(it); pill.className = 'mi-state' + (prob ? ' warn' : ''); pill.textContent = prob ? 'Falta: ' + prob : it.hidden ? 'Oculto' : ''; }
        status();
        var row = h('div', { class: 'mi-row' + (it.hidden ? ' is-hidden' : '') }, [h('div', { class: 'mi-thumb' }, [thumb(it)]),
          h('div', { class: 'mi-body' }, [h('b', { text: it.title || label }), pill, det]),
          h('div', { class: 'item-ctl' }, [
            i ? iconBtn('up', 'Subir ' + label, function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); ch(); draw(); }) : h('span', { class: 'icon-spacer' }),
            i < arr.length - 1 ? iconBtn('down', 'Descer ' + label, function () { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); ch(); draw(); }) : h('span', { class: 'icon-spacer' }),
            arr.length < max ? iconBtn('copy', 'Duplicar ' + label, function () { arr.splice(i + 1, 0, JSON.parse(JSON.stringify(it))); ch(); draw(); }) : null,
            iconBtn(it.hidden ? 'eyeOff' : 'eye', (it.hidden ? 'Mostrar ' : 'Ocultar ') + label, function () { it.hidden = !it.hidden; ch(); draw(); }),
            iconBtn('close', 'Remover ' + label, function () { arr.splice(i, 1); ch(); draw(); })].filter(Boolean))]);
        box.append(row);
      });
      if (!arr.length) box.append(h('p', { class: 'muted small', text: 'Adicione fotos e vídeos. Eles aparecem na ordem desta lista.' }));
      if (arr.length < max) box.append(h('div', { class: 'mi-add' }, [
        h('button', { type: 'button', class: 'btn ghost small', onclick: async function () { var u = await A.pickMedia(true, 'image', { current: arr.map(function (x) { return x && x.src; }) }); u.slice(0, max - arr.length).forEach(function (src) { arr.push(newMediaItem('image', src)); open[arr.length - 1] = true; }); if (u.length) { ch(); draw(); } } }, [svg('plus'), 'Fotos']),
        h('button', { type: 'button', class: 'btn ghost small', onclick: function () { arr.push(newMediaItem('video')); open[arr.length - 1] = true; ch(); draw(); } }, [svg('play'), 'Vídeo'])]));
    }
    draw(); return box;
  }

  /* ---------- prateleira: seleção manual ou automática, exibição de preço e desconto coletivo ---------- */
  function publicList() {
    return data.products.filter(function (p) { return p.published && !p.archivedAt; }).map(function (p) { return { id: p.id, cat: p.cat, brand: p.brand || '', cond: p.cond || '', available: p.available, publishedAt: p.publishedAt ? new Date(p.publishedAt).toISOString() : null, priceCents: p.priceCents, options: p.options }; });
  }
  function resolved(c) { return window.AcantoPricing ? window.AcantoPricing.resolveShelf(c, publicList(), data.categories, Date.now()) : c.productIds.slice(); }
  function payOpts() { return ((data.settings && data.settings.payments) || []); }
  function condText(d) { var p = payOpts().filter(function (x) { return x.id === d.condition; })[0]; return p ? 'no ' + p.label : d.condition === 'custom' ? d.conditionLabel : ''; }
  function shelfForm(c, ch) {
    var out = [fText(c, 'title', 'Título (opcional)', { max: 160, placeholder: 'Ex.: Ofertas da semana' }, ch), fText(c, 'subtitle', 'Linha de apoio (opcional)', { max: 240, placeholder: 'Ex.: Preços especiais até domingo' }, ch),
      fSegment(c, 'layout', 'Formato', [['shelf', 'Prateleira'], ['carousel', 'Carrossel'], ['grid', 'Grade']], ch)];
    var feedBox = h('div', { class: 'stack' }), fm = { m: c.feed.mode };
    function drawFeed() {
      feedBox.replaceChildren();
      if (c.feed.mode === 'manual') { feedBox.append(fProducts(c, 'productIds', ch)); return; }
      var brands = data.products.map(function (p) { return p.brand; }).filter(function (b, i, a) { return b && a.indexOf(b) === i; }).sort();
      var conds = data.products.map(function (p) { return p.cond; }).filter(function (b, i, a) { return b && a.indexOf(b) === i; });
      var upd = function () { ch(); drawCount(); };
      var count = h('p', { class: 'hint', role: 'status' });
      function drawCount() { var ids = resolved(c); count.textContent = ids.length ? ids.length + (ids.length === 1 ? ' produto entra agora: ' : ' produtos entram agora: ') + ids.slice(0, 6).map(productName).join(', ') + (ids.length > 6 ? '…' : '') : 'Nenhum produto publicado combina com essa seleção agora.'; }
      feedBox.append(h('div', { class: 'grid2' }, [fSelect(c.feed, 'cat', 'Categoria', [['', 'Todas']].concat(data.categories.map(function (x) { return [x.id, x.name]; })), upd), fSelect(c.feed, 'brand', 'Marca', [['', 'Todas']].concat(brands.map(function (b) { return [b, b]; })), upd)]),
        h('div', { class: 'grid2' }, [fSelect(c.feed, 'cond', 'Condição', [['', 'Qualquer']].concat(conds.map(function (b) { return [b, b]; })), upd), fSelect(c.feed, 'recentDays', 'Publicados', [[0, 'Qualquer data'], [7, 'Nos últimos 7 dias'], [15, 'Nos últimos 15 dias'], [30, 'Nos últimos 30 dias'], [60, 'Nos últimos 60 dias']].map(function (x) { return [String(x[0]), x[1]]; }), function () { c.feed.recentDays = +c.feed.recentDays || 0; upd(); })]),
        fToggle(c.feed, 'onlyAvailable', 'Só produtos disponíveis', upd), fSelect(c.feed, 'limit', 'Quantos no máximo', [4, 6, 8, 12, 16, 24, 40].map(function (n) { return [String(n), String(n)]; }), function () { c.feed.limit = +c.feed.limit || 12; upd(); }), count);
      if (c.exclude.length) feedBox.append(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Tirados desta prateleira' }), h('div', { class: 'chips-row' }, c.exclude.map(function (id) {
        return h('button', { type: 'button', class: 'chip-a', text: productName(id) + ' · trazer de volta', onclick: function () { c.exclude = c.exclude.filter(function (x) { return x !== id; }); ch(); drawFeed(); } });
      }))]));
      feedBox.append(h('details', { class: 'opt-more' }, [h('summary', { text: 'Fixar produtos no começo (opcional)' }), fProducts(c, 'productIds', ch)]));
      drawCount();
      if (c.feed.recentDays) c.feed.recentDays = +c.feed.recentDays;
    }
    out.push(h('div', { class: 'afield' }, [fSegment(fm, 'm', 'Quais produtos', [['manual', 'Escolher um a um'], ['auto', 'Seleção automática']], function () { c.feed.mode = fm.m; ch(); drawFeed(); }),
      h('p', { class: 'hint', text: 'Automática: a prateleira se atualiza sozinha com os produtos publicados que combinam (ex.: todos os consoles, todos os seminovos, novidades).' })]), feedBox);
    drawFeed();
    out.push(fSelect(c, 'priceDisplay', 'Preço nos cartões', [['auto', 'Preço e oferta (padrão)'], ['current', 'Só o preço atual'], ['from', '“A partir de”'], ['consult', '“Consultar preço”'], ['hide', 'Sem preço']], ch, 'Só muda a apresentação aqui. Preço que é privado continua privado.'));
    out.push(h('details', { class: 'opt-more' + (c.photoBg ? ' has-value' : ''), open: !!c.photoBg }, [h('summary', { text: 'Fundo das fotos nesta prateleira' + (c.photoBg ? ' (personalizado)' : '') }),
      stagePicker(c.photoBg || null, function (v) { c.photoBg = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; ch(); }, { inherit: true, label: 'Fundo das fotos nesta prateleira' })]));
    if (c.photo === undefined) c.photo = null;
    out.push(photoForm(c, function () { return resolved(c).filter(function (id) { return (c.hidden || []).indexOf(id) < 0; }); }, ch));
    // Desconto coletivo
    var d = c.discount, dBox = h('div', { class: 'stack' }), table = h('div', { class: 'disc-table' });
    function drawTable() {
      var ids = resolved(c).filter(function (id) { return c.hidden.indexOf(id) < 0; });
      if (!ids.length) { table.replaceChildren(h('p', { class: 'hint', text: 'Adicione produtos à prateleira para ver os preços com desconto.' })); return; }
      table.replaceChildren(h('div', { class: 'dt-row dt-head', 'aria-hidden': 'true' }, [h('span', { text: 'Produto' }), h('span', { text: 'Hoje' }), h('span', { text: 'Com desconto' }), h('span')]));
      ids.forEach(function (id) {
        var p = data.products.filter(function (x) { return x.id === id; })[0]; if (!p) return;
        var out = d.excludeProducts.indexOf(id) > -1, notListed = d.applyTo === 'listed' && d.listed.indexOf(id) < 0, noPrice = !(p.priceCents > 0), tooBig = d.mode === 'amount' && d.value >= p.priceCents;
        var after = noPrice ? 0 : d.mode === 'percent' ? Math.round(p.priceCents * (100 - d.value) / 100) : p.priceCents - d.value;
        var state = noPrice ? 'Sem preço cadastrado' : tooBig ? 'Desconto maior que o preço' : out ? 'Fora do desconto' : notListed ? 'Entrou depois · sem desconto' : '';
        var btn = noPrice ? h('span') : out ? h('button', { type: 'button', class: 'link-btn', text: 'Incluir', onclick: function () { d.excludeProducts = d.excludeProducts.filter(function (x) { return x !== id; }); if (d.applyTo === 'listed' && d.listed.indexOf(id) < 0) d.listed.push(id); ch(); drawTable(); } })
          : notListed ? h('button', { type: 'button', class: 'link-btn', text: 'Dar o desconto', onclick: function () { d.listed.push(id); ch(); drawTable(); } })
          : h('button', { type: 'button', class: 'link-btn', text: 'Tirar do desconto', onclick: function () { d.excludeProducts.push(id); ch(); drawTable(); } });
        var row = h('div', { class: 'dt-row' + (state ? ' off' : '') }, [h('span', { class: 'dt-name' }, [h('b', { text: p.name }), state ? h('small', { text: state }) : null]), h('span', { text: noPrice ? '—' : A.money(p.priceCents) }), h('span', { class: 'dt-after', text: state ? '—' : A.money(after) + ' ' + condText(d) }), btn]);
        table.append(row);
        // Variantes fora do desconto (ex.: só a versão de 1 TB fica de fora)
        if (!state && p.options.some(function (o) { return o.values.length > 1; })) {
          var vd = h('details', { class: 'dt-variants' }, [h('summary', { text: d.excludeVariants.some(function (x) { return x.indexOf(id + '|') === 0; }) ? 'Algumas opções fora do desconto' : 'Todas as opções com desconto' })]);
          p.options.forEach(function (o, g) {
            if (o.values.length < 2) return;
            o.values.forEach(function (v, k) {
              var key = id + '|' + g + ':' + k, cb = h('input', { type: 'checkbox', checked: d.excludeVariants.indexOf(key) < 0 });
              cb.addEventListener('change', function () { if (cb.checked) d.excludeVariants = d.excludeVariants.filter(function (x) { return x !== key; }); else d.excludeVariants.push(key); ch(); });
              vd.append(h('label', { class: 'check-line small' }, [cb, h('span', { text: o.label + ': ' + v[0] })]));
            });
          });
          table.append(vd);
        }
      });
    }
    function drawDisc() {
      dBox.replaceChildren();
      var tog = A.toggle('Aplicar desconto na prateleira', d.enabled);
      tog.input.addEventListener('change', function () {
        d.enabled = tog.input.checked;
        if (d.enabled && d.applyTo === 'listed' && !d.listed.length) d.listed = resolved(c);
        ch(); drawDisc();
      });
      dBox.append(tog.el, h('p', { class: 'hint', text: 'Desconto para todos os produtos desta prateleira, sem editar um por um. Não soma com outros descontos: vale o melhor preço.' }));
      if (!d.enabled) return;
      var val = h('input', { class: 'money', inputmode: 'decimal', value: d.mode === 'percent' ? String(d.value) : A.reais(d.value), 'aria-label': 'Valor do desconto' });
      val.addEventListener('input', function () { var v = d.mode === 'percent' ? Math.round(+val.value.replace(',', '.')) : A.centsFrom(val.value); d.value = isNaN(v) ? 0 : v; ch(); drawTable(); });
      var mode = { m: d.mode };
      var condSel = h('select', { 'aria-label': 'Condição' }, [h('option', { value: '', text: 'Vale para qualquer forma de pagamento' })].concat(payOpts().map(function (x) { return h('option', { value: x.id, text: 'Só no ' + x.label }); })).concat([h('option', { value: 'custom', text: 'Outra condição (o vendedor confirma)' })]));
      condSel.value = d.condition; condSel.addEventListener('change', function () { d.condition = condSel.value; ch(); drawDisc(); });
      var apply = { v: d.applyTo };
      var per = { v: !d.startsAt && !d.endsAt ? 'sempre' : d.startsAt ? 'agendar' : 'ate' };
      var dates = h('div', { class: 'grid2' });
      if (per.v === 'agendar') dates.append(fDate(d, 'startsAt', 'Começa em', ch));
      if (per.v !== 'sempre') dates.append(fDate(d, 'endsAt', 'Termina em', ch));
      var shows = h('div', { class: 'chips-row' }, [['badge', 'Selo com %'], ['strike', 'Preço antigo riscado'], ['saved', 'Valor economizado'], ['countdown', 'Contagem regressiva']].map(function (x) {
        var on = d.show[x[0]]; return h('button', { type: 'button', class: 'chip-a' + (on ? ' on' : ''), 'aria-pressed': String(on), text: x[1], onclick: function () { d.show[x[0]] = !on; ch(); drawDisc(); } });
      }));
      dBox.append.apply(dBox, [h('div', { class: 'disc-row' }, [fSegment(mode, 'm', 'Tipo', [['percent', 'Porcentagem'], ['amount', 'Valor em R$']], function () { d.mode = mode.m; d.value = d.mode === 'percent' ? 10 : 10000; ch(); drawDisc(); }),
        h('div', { class: 'disc-val' }, [val, h('span', { class: 'unit', text: d.mode === 'percent' ? '%' : 'reais a menos' })])]),
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Condição' }), condSel]),
        d.condition === 'custom' ? fText(d, 'conditionLabel', 'Qual condição?', { max: 60, placeholder: 'Ex.: na troca do seu usado', hint: 'Aparece junto da oferta. Não entra no preço calculado.' }, ch) : null,
        fSegment(apply, 'v', 'Produtos que entrarem depois', [['listed', 'Não recebem sozinhos'], ['all', 'Recebem o desconto']], function () { d.applyTo = apply.v; if (d.applyTo === 'listed') d.listed = resolved(c); ch(); drawTable(); }),
        fSegment(per, 'v', 'Por quanto tempo', [['sempre', 'Sem prazo'], ['ate', 'Até uma data'], ['agendar', 'Agendar']], function () { if (per.v === 'sempre') { d.startsAt = null; d.endsAt = null; d.show.countdown = false; } if (per.v === 'ate') d.startsAt = null; ch(); drawDisc(); }), dates,
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Como aparece' }), shows]), fText(d, 'name', 'Nome da oferta (opcional)', { max: 60, placeholder: 'Ex.: Semana do Pix' }, ch),
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Preços que vão aparecer' }), table])].filter(Boolean));
      drawTable();
    }
    drawDisc();
    out.push(h('details', { class: 'opt-more', open: d.enabled ? true : undefined }, [h('summary', { text: 'Desconto na prateleira' + (d.enabled ? ' · ligado' : '') }), dBox]));
    return out;
  }
  /* ---------- atalhos da navegação rápida ---------- */
  var NAV_ICON_LABEL = { grid: 'Tudo', phone: 'Celular', laptop: 'Notebook', tablet: 'Tablet', console: 'Console', watch: 'Relógio', audio: 'Áudio', monitor: 'Monitor', tv: 'TV', accessory: 'Acessório', tag: 'Etiqueta', bolt: 'Raio', star: 'Estrela', box: 'Caixa', refresh: 'Seminovo', clock: 'Relógio de tempo', moto: 'Moto' };
  function navTargetEditor(it, ch) {
    var l = it.link, kindOf = function () { return l.kind !== 'explore' ? l.kind : l.offers ? 'offers' : l.recent ? 'recent' : l.cat ? 'cat' : l.brand ? 'brand' : l.cond ? 'cond' : l.max ? 'max' : l.q ? 'q' : 'all'; };
    var k = { v: kindOf() }, box = h('div', { class: 'stack' });
    var opts = [['all', 'Todos os produtos'], ['cat', 'Uma categoria'], ['brand', 'Uma marca'], ['cond', 'Uma condição'], ['offers', 'Produtos em oferta'], ['recent', 'Novidades'], ['q', 'Uma busca'], ['section', 'Um espaço da página'], ['promotion', 'Uma promoção'], ['product', 'Um produto'], ['whatsapp', 'WhatsApp']];
    if (data.pricesPublic) opts.splice(7, 0, ['max', 'Faixa de preço (até)']);
    function setKind() {
      var v = k.v;
      if (v === 'section') it.link = { kind: 'section', id: (data.sections[0] || {}).id || 'secao' };
      else if (v === 'promotion') it.link = { kind: 'promotion', id: (data.promotions[0] || {}).id || 'promo' };
      else if (v === 'product') it.link = { kind: 'product', id: (data.products[0] || {}).id || '' };
      else if (v === 'whatsapp') it.link = { kind: 'whatsapp', text: 'Olá! Vim pelo site e gostaria de atendimento.' };
      else { it.link = { kind: 'explore', cat: '', brand: '', cond: '', offers: v === 'offers', recent: v === 'recent', max: 0, q: '' }; if (v === 'cat') it.link.cat = (data.categories[0] || {}).id || ''; if (v === 'max') it.link.max = 3000; }
      l = it.link; ch(); draw();
    }
    function draw() {
      box.replaceChildren(fSelect(k, 'v', 'Leva para', opts, setKind));
      if (k.v === 'cat') box.append(fSelect(l, 'cat', 'Categoria', data.categories.map(function (x) { return [x.id, x.name]; }), ch));
      if (k.v === 'brand') box.append(fText(l, 'brand', 'Marca', { max: 60, placeholder: 'Ex.: Samsung' }, ch));
      if (k.v === 'cond') box.append(fText(l, 'cond', 'Condição', { max: 60, placeholder: 'Ex.: Seminovo' }, ch));
      if (k.v === 'q') box.append(fText(l, 'q', 'Termo da busca', { max: 80, placeholder: 'Ex.: 144 Hz' }, ch));
      if (k.v === 'max') { var mx = h('input', { class: 'money', inputmode: 'decimal', value: String(l.max || ''), 'aria-label': 'Valor máximo em reais' }); mx.addEventListener('input', function () { l.max = Math.max(0, parseInt(mx.value.replace(/\D/g, ''), 10) || 0); ch(); }); box.append(A.field('Até (R$, sem centavos)', mx)); }
      if (k.v === 'section') box.append(fSelect(l, 'id', 'Espaço', data.sections.map(function (r) { return [r.id, (r.live || r.draft).name]; }), ch));
      if (k.v === 'promotion') box.append(fSelect(l, 'id', 'Promoção', data.promotions.map(function (r) { return [r.id, r.draft.name]; }), ch));
      if (k.v === 'product') box.append(fProduct(l, 'id', ch));
      if (k.v === 'whatsapp') box.append(fText(l, 'text', 'Mensagem inicial', { max: 300 }, ch));
    }
    draw(); return box;
  }
  function navItemsEditor(items, ch) {
    var box = h('div', { class: 'nav-items' });
    function draw() {
      box.replaceChildren();
      items.forEach(function (it, i) {
        var icons = h('div', { class: 'icon-pick', role: 'radiogroup', 'aria-label': 'Ícone' }, Object.keys(NAV_ICON_LABEL).map(function (name) {
          var on = it.icon === name;
          return h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: on ? 'on' : '', title: NAV_ICON_LABEL[name], 'aria-label': NAV_ICON_LABEL[name], onclick: function () { it.icon = name; ch(); draw(); } }, [navSvg(name)]);
        }));
        box.append(h('fieldset', { class: 'nav-item' }, [h('legend', { text: it.label || 'Atalho ' + (i + 1) }), fText(it, 'label', 'Nome do atalho', { max: 40, placeholder: 'Ex.: Consoles' }, ch), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Ícone' }), icons]),
          fMedia(it, 'image', 'Foto no lugar do ícone (opcional)', 'image', ch), navTargetEditor(it, ch),
          h('details', { class: 'opt-more' }, [h('summary', { text: 'Atalho temporário' }), h('div', { class: 'grid2' }, [fDate(it, 'startsAt', 'Aparece a partir de', ch), fDate(it, 'endsAt', 'Some em', ch)])]),
          h('div', { class: 'ce-actions' }, [i ? iconBtn('up', 'Subir', function () { items.splice(i - 1, 0, items.splice(i, 1)[0]); ch(); draw(); }) : null, i < items.length - 1 ? iconBtn('down', 'Descer', function () { items.splice(i + 1, 0, items.splice(i, 1)[0]); ch(); draw(); }) : null,
            h('button', { type: 'button', class: 'link-btn danger-link', text: 'Excluir atalho', onclick: function () { items.splice(i, 1); ch(); draw(); } })])]));
      });
      if (items.length < 16) box.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Atalho', onclick: function () { items.push(navItem('', 'grid', { kind: 'explore' })); ch(); draw(); } }));
    }
    draw(); return box;
  }
  var NAV_SVG = { grid: 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z', phone: 'M6.5 2.5h7a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9 15h2', laptop: 'M4.5 5h11v8h-11zM2.5 15.5h15', tablet: 'M4.5 2.5h11a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9.5 15h1',
    console: 'M6 7h8a4 4 0 0 1 4 4v1a3 3 0 0 1-5.2 2L12 13H8l-.8 1A3 3 0 0 1 2 12v-1a4 4 0 0 1 4-4zM6 9.5v2.5M4.8 10.8h2.5', watch: 'M7 2.5h6l.5 3M7 17.5h6l.5-3M6.5 5.5h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z', audio: 'M4 13v-3a6 6 0 0 1 12 0v3M4 13a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2zM16 13a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z',
    monitor: 'M3 3.5h14v10H3zM10 13.5v3M6.5 16.5h7', tv: 'M2.5 5h15v10h-15zM7 2.5l3 2.5 3-2.5M6 17.5h8', accessory: 'M10 3v4M7 7h6v4a3 3 0 0 1-6 0zM10 14v3', tag: 'M10.5 3H17v6.5l-8 8L3 11.5zM13.5 6.5h.01', bolt: 'M11 2.5L4.5 11H10l-1 6.5L15.5 9H10z',
    star: 'M10 3l2.2 4.5 4.8.7-3.5 3.4.8 4.8L10 14.1 5.7 16.4l.8-4.8L3 8.2l4.8-.7z', box: 'M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5zM3.5 6.5L10 10l6.5-3.5M10 10v7', refresh: 'M15.5 8A6 6 0 0 0 4.6 6.5M4.5 3v3.5H8M4.5 12a6 6 0 0 0 10.9 1.5M15.5 17v-3.5H12',
    clock: 'M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM10 6.5V10l2.5 2', moto: 'M5 15a2.5 2.5 0 1 0 0-.01zM15 15a2.5 2.5 0 1 0 0-.01zM7.5 14.5h5l2-5h-4l-2 3M13 6.5h2.5l1 3' };
  function navSvg(name) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico'); var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', NAV_SVG[name] || NAV_SVG.grid); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.6'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.append(p); return s; }

  function galleryForm(c, ch) {
    var box = h('div', { class: 'stack' });
    function draw() {
      var lay = { v: c.layout === 'grid' ? 'grid' : c.perView === 'one' ? 'one' : 'many' };
      box.replaceChildren(fSegment(lay, 'v', 'Formato', [['one', 'Um por vez'], ['many', 'Faixa lateral'], ['grid', 'Grade']], function () { c.layout = lay.v === 'grid' ? 'grid' : 'carousel'; c.perView = lay.v === 'one' ? 'one' : 'many'; ch(); draw(); }),
        fMediaItems(c.images, 24, ch));
      if (c.layout === 'carousel') box.append(h('details', { class: 'opt-more' }, [h('summary', { text: 'Apresentação' }),
        fSelect(c, 'ratio', 'Proporção', [['16:9', 'Larga (16:9)'], ['4:3', 'Clássica (4:3)'], ['1:1', 'Quadrada'], ['4:5', 'Vertical (4:5)'], ['21:9', 'Panorâmica'], ['auto', 'Automática']], ch),
        c.perView === 'one' ? fToggle(c, 'autoplay', 'Avançar sozinho', function () { ch(); draw(); }, 'Pausa quando a pessoa passa o mouse, toca um vídeo ou prefere menos movimento.') : '',
        c.perView === 'one' && c.autoplay ? fSelect(c, 'interval', 'Tempo em cada item', [3, 4, 5, 6, 8, 10, 12, 15, 20].map(function (n) { return [String(n), n + ' segundos']; }), function () { c.interval = +c.interval || 6; ch(); }) : '']));
    }
    draw(); return box;
  }
  /* ---------- tipografia: biblioteca de fontes, editor por linha e modelos prontos ---------- */
  // Biblioteca de fontes: lista única em public/js/fonts.js (a mesma da loja e do servidor).
  var FONT_LIB = window.AcantoFonts.list.map(function (f) { return [f[0], f[1], f[2]]; });
  var FONT_GROUPS = window.AcantoFonts.groups;
  function ts(o) { return Object.assign({ font: 'system', size: 'xl', weight: '700', color: '', opacity: 100, tracking: 0, leading: 100, case: 'none', fill: 'solid', c1: '#f7d046', c2: '#f5f5f7', stroke: 0, strokeColor: '#f5f5f7', shadow: 'none', anim: 'none', width: 'auto' }, o || {}); }
  function hlLine(role, text, st) { return { id: uid(), role: role, text: text || '', style: ts(st) }; }
  var ROLE_NAMES = { eyebrow: 'Antetítulo', title: 'Título principal', title2: 'Título secundário', subtitle: 'Subtítulo', text: 'Descrição' };
  var ROLE_BASE = { eyebrow: { size: 'xs', weight: '700', case: 'upper', tracking: 12, color: '#f7d046' }, title: { size: '2xl', weight: '800' }, title2: { size: '2xl', weight: '800' }, subtitle: { size: 'lg', weight: '500', color: '#d2d2d7' }, text: { size: 'md', weight: '400', color: '#a1a1a6', leading: 150, width: 'wide' } };
  var TYPO_PRESETS = [
    ['monument', 'Monumental contornado', { title: { font: 'unbounded', size: '3xl', weight: '800', case: 'upper', leading: 92, tracking: -2 }, title2: { font: 'unbounded', size: '3xl', weight: '800', case: 'upper', leading: 92, tracking: -2, fill: 'none', stroke: 2, strokeColor: '#f5f5f7', opacity: 70 } }],
    ['editorial', 'Editorial clássico', { title: { font: 'montserrat', size: '2xl', weight: '800', leading: 98, tracking: -3 }, title2: { font: 'montserrat', size: '2xl', weight: '400', leading: 98, tracking: -3, color: '#a1a1a6' }, subtitle: { font: 'manrope' }, text: { font: 'manrope' } }],
    ['future', 'Futurista', { eyebrow: { font: 'space-grotesk' }, title: { font: 'syncopate', size: '2xl', weight: '700', case: 'upper', tracking: 6 }, title2: { font: 'syncopate', size: 'xl', weight: '400', case: 'upper', tracking: 10, fill: 'gradient', c1: '#f7d046', c2: '#f5f5f7' } }],
    ['minimal', 'Minimalista', { eyebrow: { font: 'inter', color: '#a1a1a6' }, title: { font: 'inter', size: '2xl', weight: '300', tracking: -4 }, title2: { font: 'inter', size: '2xl', weight: '800', tracking: -4 } }],
    ['impact', 'Impacto comercial', { title: { font: 'bebas-neue', size: 'mega', weight: '400', case: 'upper', leading: 88, tracking: 1 }, title2: { font: 'bebas-neue', size: 'mega', weight: '400', case: 'upper', leading: 88, fill: 'gradient', c1: '#f7d046', c2: '#ffb020' } }],
    ['tech', 'Tecnológico', { title: { font: 'sora', size: '2xl', weight: '700', tracking: -3 }, title2: { font: 'sora', size: '2xl', weight: '300', tracking: -3, fill: 'none', stroke: 1, strokeColor: '#f7d046' }, text: { font: 'sora' } }]];
  function applyTypoPreset(c, key) {
    var pr = TYPO_PRESETS.filter(function (x) { return x[0] === key; })[0]; if (!pr) return c;
    c.lines.forEach(function (l) { var id = l.id, text = l.text; l.style = ts(Object.assign({}, ROLE_BASE[l.role] || {}, pr[2][l.role] || {})); l.id = id; l.text = text; });
    return c;
  }
  function fontPicker(st, ch) {
    var g = h('div', { class: 'font-pick', role: 'radiogroup', 'aria-label': 'Fonte' });
    function draw() {
      g.replaceChildren();
      FONT_GROUPS.forEach(function (grp) {
        var list = FONT_LIB.filter(function (f) { return f[2] === grp; }); if (!list.length) return;
        g.append(h('span', { class: 'font-grp', text: grp }));
        list.forEach(function (f) {
          var on = st.font === f[0];
          // Prévia real: o nome da fonte escrito nela mesma (mesmos arquivos que a loja usa).
          g.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: 'font-opt' + (on ? ' on' : '') + (f[0] === 'system' ? '' : ' ff-' + f[0]), onclick: function () { st.font = f[0]; ch(); draw(); } }, [h('b', { text: 'Ação ' + f[1] }), h('small', { text: f[1] })]));
        });
      });
    }
    draw(); return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fonte' }), g]);
  }
  function typoEditor(st, ch, opt) {
    opt = opt || {};
    var box = h('div', { class: 'stack typo-ed' });
    function draw() {
      var fill = { v: st.fill };
      box.replaceChildren(fontPicker(st, ch),
        h('div', { class: 'grid2' }, [fSelect(st, 'size', 'Tamanho', [['xs', 'Mínimo'], ['sm', 'Pequeno'], ['md', 'Médio'], ['lg', 'Grande'], ['xl', 'Muito grande'], ['2xl', 'Destaque'], ['3xl', 'Monumental'], ['mega', 'Gigante']], ch),
          fSelect(st, 'weight', 'Peso', [['300', 'Leve'], ['400', 'Regular'], ['500', 'Médio'], ['600', 'Seminegrito'], ['700', 'Negrito'], ['800', 'Extra negrito'], ['900', 'Black']], ch)]),
        fSegment(fill, 'v', 'Preenchimento', [['solid', 'Cor'], ['gradient', 'Degradê'], ['none', 'Só contorno']], function () { st.fill = fill.v; if (st.fill === 'none' && !st.stroke) st.stroke = 2; ch(); draw(); }),
        st.fill === 'solid' ? fColor(st, 'color', 'Cor do texto', ch, 'Cor padrão da loja') : '',
        st.fill === 'gradient' ? h('div', { class: 'grid2' }, [fColor(st, 'c1', 'Degradê: início', ch), fColor(st, 'c2', 'Degradê: fim', ch)]) : '',
        h('div', { class: 'grid2' }, [fRange(st, 'stroke', 'Contorno', st.fill === 'none' ? 1 : 0, 6, 1, ' px', ch), st.stroke || st.fill === 'none' ? fColor(st, 'strokeColor', 'Cor do contorno', ch) : h('span')]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Ajustes finos' }),
          h('div', { class: 'grid2' }, [fSelect(st, 'case', 'Letras', [['none', 'Como escrito'], ['upper', 'MAIÚSCULAS'], ['lower', 'minúsculas'], ['capitalize', 'Iniciais Maiúsculas']], ch), fSelect(st, 'width', 'Largura máxima', [['auto', 'Livre'], ['narrow', 'Estreita'], ['medium', 'Média'], ['wide', 'Ampla']], ch)]),
          fRange(st, 'tracking', 'Espaço entre letras', -10, 40, 1, '', ch), fRange(st, 'leading', 'Altura da linha', 80, 170, 5, '%', ch), fRange(st, 'opacity', 'Opacidade', 10, 100, 5, '%', ch),
          h('div', { class: 'grid2' }, [fSelect(st, 'shadow', 'Sombra', [['none', 'Sem'], ['soft', 'Suave'], ['deep', 'Profunda'], ['glow', 'Brilho dourado']], ch), opt.noAnim ? h('span') : fSelect(st, 'anim', 'Animação', [['none', 'Sem'], ['fade', 'Surgir'], ['rise', 'Subir'], ['slide', 'Deslizar'], ['reveal', 'Revelar']], ch)])]));
    }
    draw(); return box;
  }
  /* ---------- motor universal de aparência (public/js/look.js): editores compartilhados ----------
     Os mesmos editores servem a todo componente, à seção e a cada célula do Bento. "Herdar" = a propriedade não é
     gravada e vale o nível de cima (identidade global → componente → elemento). "Restaurar padrão" apaga só a
     aparência; o conteúdo cadastrado nunca é tocado. */
  var SIZE_OPTS = [['xs', 'Mínimo'], ['sm', 'Pequeno'], ['md', 'Médio'], ['lg', 'Grande'], ['xl', 'Muito grande'], ['2xl', 'Destaque'], ['3xl', 'Monumental'], ['mega', 'Gigante']];
  var WEIGHT_OPTS = [['300', 'Leve'], ['400', 'Regular'], ['500', 'Médio'], ['600', 'Seminegrito'], ['700', 'Negrito'], ['800', 'Extra negrito'], ['900', 'Black']];
  function inheritSel(o, k, label, options, ch, inheritLabel) {
    var s = h('select', {}, [h('option', { value: '', text: inheritLabel || 'Herdar' })].concat(options.map(function (x) { return h('option', { value: x[0], text: x[1] }); })));
    s.value = o[k] === undefined || o[k] === null ? '' : String(o[k]);
    s.addEventListener('change', function () { if (s.value === '') delete o[k]; else o[k] = s.value; ch(); });
    return fld(label, s);
  }
  function inheritRange(o, k, label, min, max, step, unit, def, ch) {
    var on = o[k] !== undefined, out = h('output', { text: (on ? o[k] : def) + unit });
    var inp = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(on ? o[k] : def), 'aria-label': label, disabled: !on });
    var t = A.toggle('Personalizar', on);
    t.input.addEventListener('change', function () { if (t.input.checked) { o[k] = +inp.value; inp.disabled = false; } else { delete o[k]; inp.disabled = true; } ch(); });
    inp.addEventListener('input', function () { o[k] = +inp.value; out.textContent = inp.value + unit; ch(); });
    return fld(label, h('div', { class: 'range-row inh' }, [inp, out, t.el]));
  }
  /** Ajuste tipográfico parcial (holder[key]): herdar, personalizar, restaurar. */
  function patchEditor(holder, key, ch, label, open) {
    var box = h('div', { class: 'stack patch-ed' });
    function set() { ch(); }
    function draw() {
      var p = holder[key];
      var mode = { v: p ? 'custom' : 'inherit' };
      box.replaceChildren(h('div', { class: 'patch-head' }, [h('b', { text: label }),
        fSegment(mode, 'v', label + ': origem', [['inherit', 'Herdar aparência'], ['custom', 'Personalizar']], function () { holder[key] = mode.v === 'custom' ? (holder[key] || {}) : null; set(); draw(); })]));
      if (!p) { box.append(h('p', { class: 'hint', text: 'Segue a identidade do site (Meu site → Identidade visual) e a aparência do nível de cima.' })); return; }
      var fontSt = { font: p.font || '' };
      var fp = fontPicker(fontSt, function () { if (fontSt.font) p.font = fontSt.font; else delete p.font; set(); });
      var fillO = { v: p.fill || '' };
      box.append(
        h('div', { class: 'grid2' }, [inheritSel(p, 'font', 'Fonte', FONT_LIB.map(function (f) { return [f[0], f[1]]; }), function () { set(); draw(); }, 'Herdar fonte')]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Ver as fontes' }), fp]),
        h('div', { class: 'grid2' }, [inheritSel(p, 'size', 'Tamanho', SIZE_OPTS, set), inheritSel(p, 'weight', 'Peso', WEIGHT_OPTS, set)]),
        h('div', { class: 'grid2' }, [inheritSel(p, 'align', 'Alinhamento', [['start', 'Esquerda'], ['center', 'Centro'], ['end', 'Direita']], set), inheritSel(p, 'case', 'Letras', [['none', 'Como escrito'], ['upper', 'MAIÚSCULAS'], ['lower', 'minúsculas'], ['capitalize', 'Iniciais Maiúsculas']], set)]),
        h('div', { class: 'grid2' }, [inheritSel(p, 'italic', 'Itálico', [['true', 'Itálico'], ['false', 'Normal']], function () { if (p.italic !== undefined) p.italic = p.italic === 'true' || p.italic === true; set(); }),
          inheritSel(p, 'underline', 'Sublinhado', [['true', 'Sublinhar']], function () { if (p.underline !== undefined) p.underline = true; set(); })]),
        fSegment(fillO, 'v', 'Preenchimento', [['', 'Herdar'], ['solid', 'Cor'], ['gradient', 'Degradê'], ['none', 'Só contorno']], function () {
          if (!fillO.v) delete p.fill; else p.fill = fillO.v;
          if (p.fill === 'gradient') { p.c1 = p.c1 || '#f7d046'; p.c2 = p.c2 || '#f5f5f7'; } else { delete p.c1; delete p.c2; }
          if (p.fill === 'none' && !p.stroke) { p.stroke = 2; p.strokeColor = p.strokeColor || '#f5f5f7'; }
          set(); draw(); }),
        !p.fill || p.fill === 'solid' ? fColorInherit(p, 'color', 'Cor do texto', set) : '',
        p.fill === 'gradient' ? h('div', { class: 'grid2' }, [fColor(p, 'c1', 'Degradê: início', set), fColor(p, 'c2', 'Degradê: fim', set)]) : '',
        h('div', { class: 'grid2' }, [fRange(Object.assign(p, { stroke: p.stroke || 0 }), 'stroke', 'Contorno', p.fill === 'none' ? 1 : 0, 6, 1, ' px', function () { if (!p.stroke && p.fill !== 'none') { delete p.stroke; delete p.strokeColor; } else p.strokeColor = p.strokeColor || '#f5f5f7'; set(); }),
          p.stroke ? fColor(p, 'strokeColor', 'Cor do contorno', set) : h('span')]),
        inheritRange(p, 'tracking', 'Espaço entre letras', -10, 40, 1, '', 0, set),
        inheritRange(p, 'leading', 'Altura da linha', 80, 200, 5, '%', 120, set),
        h('button', { type: 'button', class: 'link-btn', text: 'Restaurar padrão (herdar tudo)', onclick: function () { holder[key] = null; set(); draw(); } }));
      if (!p.stroke && p.fill !== 'none') { delete p.stroke; delete p.strokeColor; }
    }
    draw(); return box;
  }
  function fColorInherit(o, k, label, ch) {
    var on = !!o[k], inp = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(o[k] || '') ? o[k] : '#f5f5f7', 'aria-label': label, disabled: !on });
    var t = A.toggle('Herdar cor', !on);
    inp.addEventListener('input', function () { o[k] = inp.value; ch(); });
    t.input.addEventListener('change', function () { if (t.input.checked) delete o[k]; else o[k] = inp.value; inp.disabled = t.input.checked; ch(); });
    return fld(label, h('div', { class: 'color-row' }, [inp, t.el]));
  }
  var BG_DEFAULT = { kind: 'inherit', c1: '#1c1c21', c2: '#060608', angle: 160, image: '', imageMobile: '', video: '', poster: '', fit: 'cover', pos: { x: 50, y: 50 }, posMobile: null, zoom: 100, blur: 0, opacity: 100, overlay: 0, overlayColor: '#000000' };
  /** Fundo universal (holder[key]): herdado, transparente, cor, degradê, foto ou vídeo, com foco, zoom, véu e celular. */
  function bgEditor(holder, key, ch, label, hint) {
    var box = h('div', { class: 'stack bg-ed' });
    function draw() {
      var b = holder[key] ? Object.assign(clone(BG_DEFAULT), holder[key]) : clone(BG_DEFAULT);
      var save = function () { holder[key] = b.kind === 'inherit' ? null : b; ch(); };
      var re = function () { save(); draw(); };
      box.replaceChildren(fSelect(b, 'kind', label || 'Fundo', [['inherit', 'Herdado (como está hoje)'], ['transparent', 'Transparente'], ['color', 'Cor sólida'], ['gradient', 'Degradê'], ['image', 'Foto'], ['video', 'Vídeo de fundo']], re, hint));
      if (b.kind === 'color') box.append(fColor(b, 'c1', 'Cor', save));
      if (b.kind === 'gradient') box.append(h('div', { class: 'grid2' }, [fColor(b, 'c1', 'Cor inicial', save), fColor(b, 'c2', 'Cor final', save)]), fRange(b, 'angle', 'Direção', 0, 360, 15, '°', save));
      if (b.kind === 'image') box.append(fMedia(b, 'image', 'Foto', 'image', re), b.image ? fMedia(b, 'imageMobile', 'Foto para celular (opcional)', 'image', re, 'Sem ela, a mesma foto se adapta pelo ponto focal.') : '');
      if (b.kind === 'video') box.append(fMedia(b, 'video', 'Vídeo (mudo, em repetição, só enquanto está na tela)', 'video', re), fMedia(b, 'poster', 'Imagem de reserva (aparece antes de carregar e para quem prefere menos movimento)', 'image', re));
      if (b.kind === 'image' || b.kind === 'video') {
        var pm = { on: !!b.posMobile };
        box.append(fSegment(b, 'fit', 'Enquadramento', [['cover', 'Preencher'], ['contain', 'Mídia inteira (sem cortes)']], save),
          h('div', { class: 'grid2' }, [fRange(b.pos, 'x', 'Ponto focal: horizontal', 0, 100, 5, '%', save), fRange(b.pos, 'y', 'Ponto focal: vertical', 0, 100, 5, '%', save)]),
          fToggle(pm, 'on', 'Ponto focal diferente no celular', function () { b.posMobile = pm.on ? { x: b.pos.x, y: b.pos.y } : null; re(); }),
          b.posMobile ? h('div', { class: 'grid2' }, [fRange(b.posMobile, 'x', 'Celular: horizontal', 0, 100, 5, '%', save), fRange(b.posMobile, 'y', 'Celular: vertical', 0, 100, 5, '%', save)]) : '',
          h('details', { class: 'opt-more' }, [h('summary', { text: 'Zoom, desfoque e opacidade' }), fRange(b, 'zoom', 'Zoom', 100, 200, 5, '%', save), fRange(b, 'blur', 'Desfoque', 0, 20, 1, ' px', save), fRange(b, 'opacity', 'Opacidade', 10, 100, 5, '%', save)]));
      }
      if (b.kind !== 'inherit' && b.kind !== 'transparent') box.append(h('div', { class: 'grid2' }, [fRange(b, 'overlay', 'Véu para leitura (escurecimento)', 0, 90, 5, '%', save), b.overlay ? fColor(b, 'overlayColor', 'Cor do véu', save) : h('span')]));
      if (b.kind !== 'inherit') box.append(h('button', { type: 'button', class: 'link-btn', text: 'Restaurar fundo padrão', onclick: function () { holder[key] = null; ch(); draw(); } }));
    }
    draw(); return box;
  }
  function lookOf(c) { if (!c.look) c.look = { typo: null, bg: null, pad: 'inherit', radius: 'inherit', border: 'inherit', shadow: 'inherit', textColor: '', mobile: null }; return c.look; }
  /** Remove a aparência que ficou toda em "herdar" (o componente volta a ser idêntico ao antigo). */
  function tidyLook(c) {
    var l = c.look; if (!l) return;
    if (l.typo && !l.typo.title && !l.typo.text) l.typo = null;
    if (l.mobile && l.mobile.align === 'inherit' && l.mobile.pad === 'inherit' && (l.mobile.scale || 100) === 100) l.mobile = null;
    if (!l.typo && !l.bg && l.pad === 'inherit' && l.radius === 'inherit' && l.border === 'inherit' && l.shadow === 'inherit' && !l.textColor && !l.mobile) c.look = null;
  }
  /** Grupos universais de aparência para QUALQUER componente: Aparência, Tipografia, Celular. */
  function lookGroups(c, ch) {
    var L = lookOf(c), cc = function () { tidyLook(c); ch(); };
    if (!L.typo) L.typo = { title: null, text: null };
    var m = L.mobile || { align: 'inherit', pad: 'inherit', scale: 100 };
    var mc = function () { L.mobile = m; cc(); };
    var mark = function (on) { return on ? ' · personalizado' : ''; };
    var res = [
      ['Aparência' + mark(!!(L.bg || L.pad !== 'inherit' || L.radius !== 'inherit' || L.border !== 'inherit' || L.shadow !== 'inherit' || L.textColor)), [
        bgEditor(L, 'bg', cc, 'Fundo do contêiner', 'Separado do fundo do espaço (seção) e do fundo da área das fotos dos produtos.'),
        h('div', { class: 'grid2' }, [fSelect(L, 'pad', 'Espaçamento interno', [['inherit', 'Padrão'], ['none', 'Nenhum'], ['sm', 'Pequeno'], ['md', 'Médio'], ['lg', 'Amplo']], cc),
          fSelect(L, 'radius', 'Cantos', [['inherit', 'Padrão'], ['none', 'Retos'], ['sm', 'Suaves'], ['md', 'Arredondados'], ['lg', 'Bem arredondados'], ['xl', 'Máximo']], cc)]),
        h('div', { class: 'grid2' }, [fSelect(L, 'border', 'Borda', [['inherit', 'Padrão'], ['none', 'Sem borda'], ['line', 'Linha discreta'], ['accent', 'Cor da marca']], cc),
          fSelect(L, 'shadow', 'Sombra', [['inherit', 'Padrão'], ['none', 'Sem sombra'], ['soft', 'Suave'], ['deep', 'Profunda']], cc)]),
        fColor(L, 'textColor', 'Cor dos textos', cc, 'Cor padrão')]],
      ['Tipografia' + mark(!!(L.typo && (L.typo.title || L.typo.text))), [patchEditor(L.typo, 'title', cc, 'Títulos'), patchEditor(L.typo, 'text', cc, 'Textos')]],
      ['Celular' + mark(!!L.mobile), [h('div', { class: 'grid2' }, [fSelect(m, 'align', 'Alinhamento no celular', [['inherit', 'Igual ao computador'], ['start', 'Esquerda'], ['center', 'Centro']], mc),
        fSelect(m, 'pad', 'Espaçamento no celular', [['inherit', 'Igual ao computador'], ['none', 'Nenhum'], ['sm', 'Pequeno'], ['md', 'Médio']], mc)]),
        fRange(m, 'scale', 'Tamanho dos títulos no celular', 60, 100, 5, '%', mc, 'Só reduz; nunca fica ilegível.')]]];
    return res;
  }
  function headlineForm(c, ch) {
    var box = h('div', { class: 'stack' }), open = {};
    function draw() {
      var pre = h('div', { class: 'typo-presets', role: 'group', 'aria-label': 'Modelos tipográficos' }, TYPO_PRESETS.map(function (pr) {
        return h('button', { type: 'button', class: 'btn ghost small', text: pr[1], onclick: function () { applyTypoPreset(c, pr[0]); ch(); draw(); } });
      }));
      box.replaceChildren(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Modelos prontos (aplicam a tipografia, mantêm os textos)' }), pre]));
      var list = h('div', { class: 'items' });
      c.lines.forEach(function (l, i) {
        var det = h('details', { class: 'item hl-item' }); if (open[l.id]) det.open = true;
        det.addEventListener('toggle', function () { open[l.id] = det.open; });
        var sample = h('span', { class: 'hl-sample', text: l.text || ROLE_NAMES[l.role] });
        det.append(h('summary', {}, [h('small', { class: 'muted', text: ROLE_NAMES[l.role] + ' · ' }), sample]),
          h('div', { class: 'grid2' }, [fSelect(l, 'role', 'Papel da linha', Object.keys(ROLE_NAMES).map(function (k) { return [k, ROLE_NAMES[k]]; }), function () { ch(); draw(); }, l.role === 'title' || l.role === 'title2' ? 'Faz parte do título (h2) da página.' : ''), h('span')]),
          fText(l, 'text', 'Texto', { max: 240, multiline: l.role === 'text', rows: 2 }, function () { sample.textContent = l.text || ROLE_NAMES[l.role]; ch(); }),
          typoEditor(l.style, ch),
          h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir linha', function () { c.lines.splice(i - 1, 0, c.lines.splice(i, 1)[0]); ch(); draw(); }) : null, i < c.lines.length - 1 ? iconBtn('down', 'Descer linha', function () { c.lines.splice(i + 1, 0, c.lines.splice(i, 1)[0]); ch(); draw(); }) : null,
            c.lines.length < 6 ? iconBtn('copy', 'Duplicar linha', function () { var cp = clone(l); cp.id = uid(); c.lines.splice(i + 1, 0, cp); ch(); draw(); }) : null,
            c.lines.length > 1 ? iconBtn('close', 'Remover linha', function () { c.lines.splice(i, 1); ch(); draw(); }) : null]));
        list.append(det);
      });
      if (c.lines.length < 6) { var add = { r: '' }; list.append(fSelect(add, 'r', 'Adicionar linha', [['', 'Escolha o tipo…']].concat(Object.keys(ROLE_NAMES).map(function (k) { return [k, ROLE_NAMES[k]]; })), function () { if (!add.r) return; var nl = hlLine(add.r, '', ROLE_BASE[add.r]); c.lines.push(nl); open[nl.id] = true; ch(); draw(); })); }
      box.append(list,
        h('details', { class: 'opt-more', open: true }, [h('summary', { text: 'Composição e celular' }), fSegment(c, 'align', 'Alinhamento', [['start', 'Esquerda'], ['center', 'Centro'], ['end', 'Direita']], ch),
          h('div', { class: 'grid2' }, [fSelect(c, 'alignMobile', 'Alinhamento no celular', [['inherit', 'Igual ao computador'], ['start', 'Esquerda'], ['center', 'Centro']], ch), fRange(c, 'scaleMobile', 'Tamanho no celular', 50, 100, 5, '%', ch)]),
          h('p', { class: 'hint', text: 'No celular o texto nunca fica menor que um tamanho legível.' })]),
        fButton(c, 'button', 'Botão (opcional)', ch, true));
    }
    draw(); return [box];
  }
  /* ---------- composição premium: formulários ---------- */
  function fColor(o, k, label, ch, emptyLabel) {
    var inp = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(o[k] || '') ? o[k] : '#f7d046', 'aria-label': label });
    inp.addEventListener('input', function () { o[k] = inp.value; ch(); });
    var row = h('div', { class: 'color-row' }, [inp]);
    if (emptyLabel) { var t = A.toggle(emptyLabel, !o[k]); t.input.addEventListener('change', function () { o[k] = t.input.checked ? '' : inp.value; inp.disabled = t.input.checked; ch(); }); inp.disabled = !o[k]; row.append(t.el); }
    return fld(label, row);
  }
  function fRange(o, k, label, min, max, step, unit, ch, hint) {
    var out = h('output', { text: o[k] + unit }), inp = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(o[k]), 'aria-label': label });
    inp.addEventListener('input', function () { o[k] = +inp.value; out.textContent = inp.value + unit; ch(); });
    return fld(label, h('div', { class: 'range-row' }, [inp, out]), hint);
  }
  var ANIM_OPTS = [['none', 'Sem animação'], ['fade', 'Surgir'], ['rise', 'Subir suavemente'], ['slide', 'Deslizar'], ['reveal', 'Revelar'], ['zoom', 'Zoom suave'], ['stagger', 'Itens em sequência'], ['fan', 'Leque (itens abrem do centro)'], ['parallax', 'Parallax discreto (acompanha a rolagem)'], ['cinematic', 'Cinematográfica (lenta e ampla)']];
  function motionForm(c, ch) {
    var box = h('div', { class: 'stack' });
    function draw() {
      box.replaceChildren(fSelect(c, 'animation', 'Ao aparecer na tela', ANIM_OPTS, function () { if (c.animation !== 'none' && !c.motion) c.motion = { speed: 'normal', intensity: 'normal', direction: c.animation === 'slide' ? 'left' : 'up', delay: 0, repeat: false }; if (c.animation === 'none') c.motion = null; ch(); draw(); }));
      if (c.animation === 'none' || !c.motion) return;
      var m = c.motion;
      box.append(h('div', { class: 'grid2' }, [fSelect(m, 'speed', 'Velocidade', [['slow', 'Lenta'], ['normal', 'Normal'], ['fast', 'Rápida']], ch), fSelect(m, 'intensity', 'Intensidade', [['soft', 'Suave'], ['normal', 'Média'], ['strong', 'Forte']], ch)]),
        c.animation === 'fade' || c.animation === 'zoom' ? '' : fSelect(m, 'direction', 'Direção', [['up', 'De baixo para cima'], ['down', 'De cima para baixo'], ['left', 'Da direita para a esquerda'], ['right', 'Da esquerda para a direita']], ch),
        c.animation === 'parallax' ? '' : fSelect(m, 'delay', 'Atraso', [['0', 'Sem atraso'], ['150', '0,15 s'], ['300', '0,3 s'], ['600', '0,6 s'], ['1000', '1 s']].map(function (x) { return x; }), function () { m.delay = +m.delay || 0; ch(); }),
        c.animation === 'parallax' ? '' : fToggle(m, 'repeat', 'Animar de novo quando voltar à tela', ch),
        h('p', { class: 'hint', text: 'Quem pede menos movimento no celular ou computador vê tudo parado. A animação não segura a rolagem.' }));
    }
    if (c.motion && typeof c.motion.delay === 'number') c.motion.delay = c.motion.delay;
    draw(); return box;
  }
  function iconPicker(o, k, ch, allowNone) {
    var I = window.AcantoInstitutional, names = Object.keys(I.ICON_LABELS);
    var g = h('div', { class: 'icon-pick', role: 'radiogroup', 'aria-label': 'Ícone' });
    function draw() {
      g.replaceChildren();
      if (allowNone) g.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(!o[k]), class: !o[k] ? 'on' : '', title: 'Sem ícone', 'aria-label': 'Sem ícone', text: '—', onclick: function () { o[k] = null; ch(); draw(); } }));
      names.forEach(function (n) { var on = o[k] === n, b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: on ? 'on' : '', title: I.ICON_LABELS[n], 'aria-label': I.ICON_LABELS[n], onclick: function () { o[k] = n; ch(); draw(); } }); b.innerHTML = I.icon(n); g.append(b); }); // desenho fixo do código
    }
    draw(); return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Ícone' }), g]);
  }
  function benefitItems(arr, ch) {
    var box = h('div', { class: 'items' });
    function draw() {
      box.replaceChildren();
      arr.forEach(function (it, i) {
        if (it.icon === undefined) it.icon = null; if (it.link === undefined) it.link = null;
        box.append(h('fieldset', { class: 'item' }, [h('legend', { text: it.title || 'Benefício ' + (i + 1) }), fText(it, 'title', 'Título', { max: 80, placeholder: 'Ex.: Nota fiscal' }, ch), fText(it, 'text', 'Texto curto', { max: 240, multiline: true, rows: 2 }, ch),
          iconPicker(it, 'icon', ch, true), fLink(it, 'link', 'Link (opcional)', ch, true),
          h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir', function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); ch(); draw(); }) : null, iconBtn('close', 'Remover benefício ' + (i + 1), function () { arr.splice(i, 1); ch(); draw(); })])]));
      });
      if (arr.length < 8) box.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Benefício', onclick: function () { arr.push({ title: '', text: '', icon: 'check', link: null }); ch(); draw(); } }));
    }
    draw(); return box;
  }
  function fButtons(arr, max, ch) {
    var box = h('div', { class: 'items' });
    function draw() {
      box.replaceChildren();
      arr.forEach(function (b, i) {
        var o = { b: b };
        box.append(h('fieldset', { class: 'item' }, [h('legend', { text: b.label || 'Botão ' + (i + 1) }), fButton(o, 'b', 'Botão', function () { arr[i] = o.b; ch(); }, false),
          h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir', function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); ch(); draw(); }) : null, iconBtn('close', 'Remover botão ' + (i + 1), function () { arr.splice(i, 1); ch(); draw(); })])]));
      });
      if (arr.length < max) box.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Botão', onclick: function () { arr.push({ label: '', link: { kind: 'whatsapp', text: '' }, style: arr.length ? 'ghost' : 'primary' }); ch(); draw(); } }));
    }
    draw(); return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Botões' }), box]);
  }
  function layerForm(c, ch) {
    var box = h('div', { class: 'stack' });
    function draw() {
      var on = A.toggle('Ajustar a camada do produto', !!c.layer, 'Posição, tamanho, opacidade, sombra e se fica na frente ou atrás do texto.');
      on.input.addEventListener('change', function () { c.layer = on.input.checked ? { pos: 'auto', x: 72, y: 50, size: 80, opacity: 100, shadow: 'deep', z: 'front', radius: 0, float: false, rotate: 0 } : null; ch(); draw(); });
      box.replaceChildren(on.el);
      if (!c.layer) return;
      var L = c.layer;
      box.append(fSegment(L, 'pos', 'Posição', [['auto', 'Automática'], ['free', 'Livre']], function () { ch(); draw(); }),
        L.pos === 'free' ? h('div', { class: 'grid2' }, [fRange(L, 'x', 'Horizontal', 0, 100, 1, '%', ch), fRange(L, 'y', 'Vertical', 0, 100, 1, '%', ch)]) : '',
        h('div', { class: 'grid2' }, [fRange(L, 'size', 'Tamanho', 20, 120, 5, '%', ch), fRange(L, 'opacity', 'Opacidade', 10, 100, 5, '%', ch)]),
        h('div', { class: 'grid2' }, [fSelect(L, 'shadow', 'Sombra', [['none', 'Sem'], ['soft', 'Suave'], ['deep', 'Profunda'], ['glow', 'Iluminada']], ch), fSelect(L, 'z', 'Camada', [['front', 'Na frente do texto'], ['behind', 'Atrás do texto']], ch)]),
        h('div', { class: 'grid2' }, [fRange(L, 'rotate', 'Inclinação', -20, 20, 1, '°', ch), fRange(L, 'radius', 'Arredondamento', 0, 40, 2, ' px', ch)]),
        fToggle(L, 'float', 'Flutuar suavemente (parado para quem pede menos movimento)', ch));
    }
    draw(); return box;
  }
  /* Holograma 3D: o essencial à vista (texto, botões, posição) e o resto em grupos recolhíveis. Valores iniciais
     equilibrados; a prévia ao lado mostra cada ajuste na hora. */
  function hologramForm(c, ch) {
    var D = T.hologram.make(); Object.keys(D).forEach(function (k) { if (c[k] === undefined) c[k] = D[k]; });
    var grp = function (title, kids, open) { return h('details', { class: 'opt-more', open: !!open }, [h('summary', { text: title })].concat(kids)); };
    var px = function (k, label, min, max, step, hint) { return fRange(c, k, label, min, max, step, ' px', ch, hint); };
    var pc = function (k, label, min, max, hint) { return fRange(c, k, label, min, max, 1, '%', ch, hint); };
    var lv = function (k, label, hint) { return fRange(c, k, label, 0, 100, 1, '', ch, hint); };
    return [
      fText(c, 'eyebrow', 'Etiqueta (opcional)', { max: 60, placeholder: 'Ex.: Acanto Tech' }, ch),
      fText(c, 'title', 'Título (opcional)', { max: 120, placeholder: 'Ex.: O futuro' }, ch),
      fText(c, 'accent', 'Continuação contornada (opcional)', { max: 120, placeholder: 'Ex.: nas suas mãos' }, ch),
      fText(c, 'text', 'Texto (opcional)', { max: 600, multiline: true, rows: 3 }, ch),
      fButtons(c.buttons, 3, ch),
      fSegment(c, 'place', 'Posição do holograma', [['center', 'Centro'], ['left', 'À esquerda'], ['right', 'À direita']], ch),
      h('p', { class: 'hint', text: 'Sem texto, o holograma ocupa o espaço inteiro. Com texto, fica lado a lado no computador e empilhado no celular. Para combinar com prateleiras ou produtos, coloque-o na mesma seção e use "Largura" na Organização.' }),
      grp('Aparência do holograma', [
        h('div', { class: 'grid2' }, [fColor(c, 'color1', 'Cor principal (feixes)', ch, 'Usar a da identidade visual'), fColor(c, 'color2', 'Cor secundária (corpo)', ch, 'Usar o dourado do emblema')]),
        pc('intensity', 'Intensidade da luz', 20, 150), pc('opacity', 'Opacidade', 20, 100),
        pc('size', 'Tamanho do emblema', 40, 100), px('height', 'Altura do espaço', 240, 900, 10),
        lv('particles', 'Partículas', '0 desliga.'),
        h('p', { class: 'hint', text: 'Fundo (transparente, cor ou degradê), espaço interno e bordas ficam em "Aparência", logo abaixo.' })
      ], true),
      grp('Movimento', [
        fToggle(c, 'animate', 'Animar o holograma', ch, 'Desligado, fica parado numa pose com profundidade.'),
        lv('speed', 'Velocidade da rotação'), fSegment(c, 'direction', 'Sentido', [['cw', 'Horário'], ['ccw', 'Anti-horário']], ch),
        fRange(c, 'tilt', 'Inclinação', -30, 30, 1, '°', ch), lv('float', 'Flutuação'),
        lv('beams', 'Velocidade dos feixes'), lv('pulse', 'Pulsos de luz'),
        fSegment(c, 'play', 'Começar', [['inview', 'Ao aparecer na tela (materializa)'], ['always', 'Já pronto']], ch),
        fToggle(c, 'interactive', 'Reagir ao mouse e ao toque', ch, 'Mover o mouse ou arrastar para o lado inclina o emblema. A rolagem da página continua normal.'),
        h('p', { class: 'hint', text: 'Fora da tela, com a aba em segundo plano ou para quem prefere menos movimento, a animação para sozinha. O visitante sempre tem um botão de pausa.' })
      ]),
      grp('Celular', [
        px('heightMobile', 'Altura do espaço no celular', 200, 700, 10), pc('sizeMobile', 'Tamanho do emblema no celular', 40, 100),
        fSegment(c, 'mobileOrder', 'Com texto, no celular', [['holo', 'Holograma primeiro'], ['content', 'Texto primeiro']], ch),
        fSegment(c, 'mobileSlot', 'Lugar na seção, no celular', [['keep', 'Como no computador'], ['first', 'Primeiro'], ['last', 'Último']], ch),
        h('p', { class: 'hint', text: 'Para esconder em um tipo de aparelho, use "Mostrar em", no grupo Avançado.' })
      ]),
      h('details', { class: 'opt-more' + (c.typo ? ' has-value' : '') }, [h('summary', { text: 'Tipografia do título' }), (function () {
        var t = A.toggle('Tipografia própria', !!(c.typo && c.typo.title), 'Desligado, o título segue a tipografia do componente e da identidade visual.'), w = h('div');
        function d2() { w.replaceChildren(c.typo && c.typo.title ? typoEditor(c.typo.title, ch, { noAnim: true }) : ''); }
        t.input.addEventListener('change', function () { c.typo = t.input.checked ? { title: ts({ size: '2xl', weight: '800' }) } : null; ch(); d2(); });
        d2(); return h('div', { class: 'stack' }, [t.el, w]);
      })()]),
      fText(c, 'alt', 'Descrição para leitores de tela', { max: 160 }, ch)
    ];
  }
  function cinemaForm(c, ch) {
    var box = h('div', { class: 'stack' });
    function draw() {
      var src = { s: c.media };
      box.replaceChildren(
        fSegment(src, 's', 'Fundo', [['upload', 'Vídeo próprio'], ['youtube', 'YouTube'], ['vimeo', 'Vimeo'], ['image', 'Foto'], ['color', 'Cor']], function () { c.media = src.s; ch(); draw(); }));
      ['bgStyle', 'c1', 'c2', 'badges', 'until', 'productCutout', 'layer', 'typo'].forEach(function (k) { if (c[k] === undefined) c[k] = { bgStyle: 'gradient', c1: '#17171b', c2: '#050506', badges: [], until: null, productCutout: true, layer: null, typo: null }[k]; });
      if (c.media === 'color') box.append(fSegment(c, 'bgStyle', 'Tipo', [['gradient', 'Degradê'], ['solid', 'Cor sólida']], function () { ch(); draw(); }), h('div', { class: 'grid2' }, [fColor(c, 'c1', c.bgStyle === 'solid' ? 'Cor' : 'Cor de cima', ch), c.bgStyle === 'solid' ? h('span') : fColor(c, 'c2', 'Cor de baixo', ch)]));
      if (c.media === 'upload') box.append(fMedia(c, 'video', 'Vídeo', 'video', ch, 'MP4 (H.264) ou WebM, curto e sem áudio importante: ele toca mudo.'), fMedia(c, 'poster', 'Capa (aparece antes de tocar e para quem prefere menos movimento)', 'image', ch));
      else if (c.media === 'image') box.append(fMedia(c, 'image', 'Foto de fundo', 'image', function () { ch(); draw(); }), c.image ? fMedia(c, 'imageMobile', 'Foto para celular (opcional)', 'image', ch) : '', c.image ? fText(c, 'alt', 'Descrição da foto', { max: 160 }, ch) : '');
      else box.append(fVideoLink(c, 'media', 'videoId', 'Vídeo', [[c.media, c.media === 'youtube' ? 'YouTube' : 'Vimeo']], ch), fMedia(c, 'poster', 'Capa (opcional)', 'image', ch), h('p', { class: 'hint', text: 'Vídeos do YouTube e do Vimeo só carregam quando a pessoa clica (regra dos próprios players). Para fundo em movimento automático, use vídeo próprio.' }));
      box.append(fText(c, 'eyebrow', 'Etiqueta (opcional)', { max: 60, placeholder: 'Ex.: Linha áudio · lacrada' }, ch), fText(c, 'title', 'Título', { max: 120, placeholder: 'Ex.: AirPods' }, ch),
        fText(c, 'accent', 'Continuação contornada (opcional)', { max: 120, placeholder: 'Ex.: Spatial Audio' }, ch), fText(c, 'text', 'Descrição', { max: 600, multiline: true, rows: 3 }, ch),
        fStrings(c.features, 'Diferenciais (opcional)', '+ Diferencial', 140, ch), fStrings(c.specs, 'Especificações em destaque (opcional)', '+ Especificação', 60, ch),
        fStrings(c.badges, 'Selos comerciais (opcional)', '+ Selo', 30, ch), fDate(c, 'until', 'Temporizador até (opcional)', ch, 'A contagem some quando termina.', true),
        fButtons(c.buttons, 3, ch),
        h('details', { class: 'opt-more' + (c.typo ? ' has-value' : '') }, [h('summary', { text: 'Tipografia do título' }), (function () {
          var t = A.toggle('Tipografia própria', !!(c.typo && c.typo.title), 'Desligado, o título segue o estilo da loja.'), w = h('div');
          function d2() { w.replaceChildren(c.typo && c.typo.title ? typoEditor(c.typo.title, ch, { noAnim: true }) : ''); }
          t.input.addEventListener('change', function () { c.typo = t.input.checked ? { title: ts({ font: 'unbounded', size: '2xl', weight: '800', case: 'upper', leading: 95 }) } : null; ch(); d2(); });
          d2(); return h('div', { class: 'stack' }, [t.el, w]);
        })()]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Produto por cima' }), fSelect(c, 'productId', 'Produto (opcional)', [['', 'Nenhum']].concat(data.products.filter(function (p) { return !p.archivedAt || p.id === c.productId; }).map(function (p) { return [p.id, p.name]; })), ch, 'Usa a foto do produto; troque abaixo se quiser outra.'),
          fToggle(c, 'productCutout', 'Usar a versão sem fundo da foto do produto, se existir', ch),
          fMedia(c, 'productImage', 'Outra foto do produto (opcional)', 'image', ch), fText(c, 'productAlt', 'Descrição da foto do produto', { max: 160 }, ch),
          layerForm(c, ch)]),
        h('details', { class: 'opt-more', open: true }, [h('summary', { text: 'Composição' }), fSelect(c, 'layout', 'Composição', [['side', 'Lateral'], ['center', 'Centralizada'], ['split', 'Dividida'], ['asym', 'Assimétrica'], ['immersive', 'Imersiva (largura total)']], ch),
          fSegment(c, 'side', 'Texto', [['left', 'À esquerda'], ['right', 'À direita']], ch), fSegment(c, 'height', 'Altura', [['md', 'Média'], ['lg', 'Alta'], ['full', 'Tela cheia']], ch),
          fRange(c, 'dim', 'Escurecer o fundo', 0, 90, 5, '%', ch, 'Aumente se o texto ficar difícil de ler sobre o vídeo.')]),
        c.media === 'upload' ? h('details', { class: 'opt-more' }, [h('summary', { text: 'Reprodução' }), fToggle(c, 'autoplay', 'Tocar sozinho (sem som)', ch, 'Quem prefere menos movimento vê a capa e um botão para tocar.'), fToggle(c, 'loop', 'Repetir', ch), fToggle(c, 'inView', 'Tocar só enquanto estiver na tela', ch, 'Economiza bateria e dados.')]) : '');
    }
    draw(); return [box];
  }
  function finishesForm(c, ch) {
    var box = h('div', { class: 'stack' });
    ['display', 'price', 'bg', 'cardBg'].forEach(function (k) { if (c[k] === undefined) c[k] = { display: 'fan', price: true, bg: null, cardBg: null }[k]; });
    function draw() {
      box.replaceChildren(fText(c, 'eyebrow', 'Etiqueta (opcional)', { max: 60, placeholder: 'Ex.: Exposição multicores' }, ch), fText(c, 'title', 'Título (vazio: nome do produto)', { max: 160 }, ch), fText(c, 'accent', 'Continuação contornada (vazio: “N acabamentos”)', { max: 120 }, ch));
      var list = h('div', { class: 'items' });
      c.items.forEach(function (it, i) {
        var p = data.products.filter(function (x) { return x.id === it.productId; })[0];
        var fs = h('fieldset', { class: 'item' }, [h('legend', { text: p ? p.name : 'Produto ' + (i + 1) })]);
        if (p) {
          var out = p.colorsOut || [];
          fs.append(h('span', { class: 'flabel', text: 'Cores (desmarque para não mostrar)' }), h('div', { class: 'fin-colors' }, p.colors.map(function (col, ci) {
            var dis = out.indexOf(ci) > -1, on = !dis && (!it.colors.length || it.colors.indexOf(ci) > -1);
            var cb = h('input', { type: 'checkbox', checked: on, disabled: dis });
            cb.addEventListener('change', function () {
              var cur = it.colors.length ? it.colors.slice() : p.colors.map(function (_, j) { return j; }).filter(function (j) { return out.indexOf(j) < 0; });
              cur = cb.checked ? cur.concat([ci]) : cur.filter(function (j) { return j !== ci; });
              cur = cur.filter(function (j, k, a) { return a.indexOf(j) === k; }).sort(function (a, b) { return a - b; });
              var allFree = p.colors.map(function (_, j) { return j; }).filter(function (j) { return out.indexOf(j) < 0; });
              it.colors = cur.length === allFree.length ? [] : cur; ch();
            });
            var img = it.images.filter(function (x) { return x.color === ci; })[0];
            var pick = h('button', { type: 'button', class: 'link-btn', text: img ? 'Trocar foto' : 'Outra foto', onclick: async function () { var u = await A.pickMedia(false, 'image', { product: p.id, current: img ? [img.src] : [] }); if (!u[0]) return; it.images = it.images.filter(function (x) { return x.color !== ci; }).concat([{ color: ci, src: u[0] }]); ch(); draw(); } });
            var undo = img ? h('button', { type: 'button', class: 'link-btn', text: 'Usar a do cadastro', onclick: function () { it.images = it.images.filter(function (x) { return x.color !== ci; }); ch(); draw(); } }) : '';
            return h('label', { class: 'fin-color' + (dis ? ' off' : '') }, [cb, h('i', { style: 'background:' + A.hex(col[1]) }), h('span', { text: (col[0] || 'Cor ' + (ci + 1)) + (dis ? ' (esgotada)' : '') }), img ? h('img', { src: img.src, alt: '' }) : '', dis ? '' : pick, undo]);
          })));
        } else fs.append(h('p', { class: 'hint', text: 'Produto não encontrado.' }));
        fs.append(h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir', function () { c.items.splice(i - 1, 0, c.items.splice(i, 1)[0]); ch(); draw(); }) : null, iconBtn('close', 'Remover produto', function () { c.items.splice(i, 1); ch(); draw(); })]));
        list.append(fs);
      });
      var add = { id: '' }, avail = data.products.filter(function (p) { return !p.archivedAt && p.colors && p.colors.length > 1 && !c.items.some(function (x) { return x.productId === p.id; }); });
      if (c.items.length < 6) list.append(fSelect(add, 'id', 'Adicionar produto', [['', avail.length ? 'Escolha…' : 'Nenhum outro produto com mais de uma cor']].concat(avail.map(function (p) { return [p.id, p.name + ' (' + p.colors.length + ' cores)']; })), function () { if (!add.id) return; c.items.push({ productId: add.id, colors: [], images: [] }); ch(); draw(); }));
      box.append(list, h('p', { class: 'hint', text: 'Só aparecem cores cadastradas e disponíveis. Cor esgotada e produto indisponível somem sozinhos.' }),
        h('details', { class: 'opt-more', open: true }, [h('summary', { text: 'Aparência e movimento' }),
          fSelect(c, 'display', 'Formato', [['fan', 'Galeria em leque'], ['grid', 'Grade de acabamentos'], ['carousel', 'Carrossel horizontal'], ['cards', 'Cartões individuais'], ['center', 'Produto central com seleção de cores']], function () { ch(); draw(); }),
          fToggle(c, 'price', 'Mostrar preço (quando público) e disponibilidade', ch),
          h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo do contêiner' }), stagePicker(c.bg || null, function (v) { c.bg = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; ch(); }, { inherit: true, label: 'Fundo do contêiner' })]),
          h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo dos cartões' }), stagePicker(c.cardBg || null, function (v) { c.cardBg = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; ch(); }, { inherit: true, label: 'Fundo dos cartões' })]),
          (c.display || 'fan') === 'fan' ? fRange(c, 'spread', 'Abertura do leque', 0, 100, 5, '%', ch) : '',
          (c.display || 'fan') !== 'fan' ? '' : fSelect(c, 'trigger', 'Quando o leque abre', [['enter', 'Ao aparecer na tela'], ['hover', 'Ao passar o mouse'], ['scroll', 'Acompanhando a rolagem'], ['none', 'Sempre aberto']], ch),
          h('div', { class: 'grid2' }, [fSelect(c, 'glow', 'Iluminação', [['product', 'Da cor escolhida'], ['brand', 'Dourada'], ['none', 'Sem']], ch), fSelect(c, 'gap', 'Espaçamento', [['tight', 'Justo'], ['normal', 'Normal'], ['airy', 'Amplo']], ch)]),
          fSelect(c, 'specs', 'Características da ficha', [0, 1, 2, 3, 4, 5, 6].map(function (n) { return [String(n), n ? n + ' primeiras' : 'Não mostrar']; }), function () { c.specs = +c.specs || 0; ch(); }),
          fToggle(c, 'details', 'Botão “Ver ficha técnica”', ch), fToggle(c, 'buy', 'Botão “Escolher esta cor” (abre o produto já na cor)', ch)]));
    }
    draw(); return [box];
  }
  var TILE_KINDS = [['category', 'Categoria'], ['product', 'Produto'], ['specs', 'Ficha técnica do produto'], ['list', 'Lista de benefícios'], ['brand', 'Marca'], ['shelf', 'Prateleira'], ['promotion', 'Promoção'], ['image', 'Foto'], ['video', 'Vídeo'], ['text', 'Texto editorial'], ['highlight', 'Destaque comercial'], ['benefit', 'Benefício'], ['contact', 'Atendimento (WhatsApp)'], ['countdown', 'Temporizador']];
  var MOSAIC = [['auto', 'Personalizada (encaixe livre)', '<rect x="4" y="4" width="20" height="20" rx="3"/><rect x="28" y="4" width="20" height="20" rx="3"/><rect x="52" y="4" width="20" height="20" rx="3"/><rect x="4" y="28" width="44" height="16" rx="3"/><rect x="52" y="28" width="20" height="16" rx="3"/>'],
    ['main-sides', 'Principal + 2 laterais', '<rect x="4" y="4" width="44" height="40" rx="3" class="ac"/><rect x="52" y="4" width="20" height="18" rx="3"/><rect x="52" y="26" width="20" height="18" rx="3"/>'],
    ['main-three', 'Principal + 3', '<rect x="4" y="4" width="68" height="22" rx="3" class="ac"/><rect x="4" y="30" width="20" height="14" rx="3"/><rect x="28" y="30" width="20" height="14" rx="3"/><rect x="52" y="30" width="20" height="14" rx="3"/>'],
    ['grid-2x2', 'Grade 2x2', '<rect x="4" y="4" width="32" height="18" rx="3" class="ac"/><rect x="40" y="4" width="32" height="18" rx="3"/><rect x="4" y="26" width="32" height="18" rx="3"/><rect x="40" y="26" width="32" height="18" rx="3"/>'],
    ['grid-3x2', 'Grade 3x2', '<rect x="4" y="4" width="20" height="18" rx="3" class="ac"/><rect x="28" y="4" width="20" height="18" rx="3"/><rect x="52" y="4" width="20" height="18" rx="3"/><rect x="4" y="26" width="20" height="18" rx="3"/><rect x="28" y="26" width="20" height="18" rx="3"/><rect x="52" y="26" width="20" height="18" rx="3"/>'],
    ['two-h', 'Dois blocos', '<rect x="4" y="4" width="32" height="40" rx="3" class="ac"/><rect x="40" y="4" width="32" height="40" rx="3"/>'],
    ['main-top', 'Principal em cima + 2', '<rect x="4" y="4" width="68" height="22" rx="3" class="ac"/><rect x="4" y="30" width="32" height="14" rx="3"/><rect x="40" y="30" width="32" height="14" rx="3"/>'],
    ['three-v', 'Três verticais', '<rect x="4" y="4" width="20" height="40" rx="3" class="ac"/><rect x="28" y="4" width="20" height="40" rx="3"/><rect x="52" y="4" width="20" height="40" rx="3"/>'],
    ['asym', 'Grade assimétrica', '<rect x="4" y="4" width="28" height="40" rx="3" class="ac"/><rect x="36" y="4" width="36" height="18" rx="3"/><rect x="36" y="26" width="16" height="18" rx="3"/><rect x="56" y="26" width="16" height="18" rx="3"/>'],
    ['editorial', 'Editorial ampla', '<rect x="4" y="4" width="68" height="18" rx="3" class="ac"/><rect x="4" y="26" width="32" height="8" rx="2"/><rect x="40" y="26" width="32" height="8" rx="2"/><rect x="4" y="37" width="20" height="7" rx="2"/><rect x="28" y="37" width="20" height="7" rx="2"/><rect x="52" y="37" width="20" height="7" rx="2"/>']];
  function mosaicPicker(c, ch, redraw) {
    var g = h('div', { class: 'mosaic-pick', role: 'radiogroup', 'aria-label': 'Modelo do mosaico' });
    MOSAIC.forEach(function (m) {
      var on = (c.template || 'auto') === m[0], b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: on ? 'on' : '', onclick: function () { c.template = m[0]; ch(); redraw(); } });
      b.innerHTML = '<svg viewBox="0 0 76 48" aria-hidden="true">' + m[2] + '</svg>'; // desenho fixo do código
      b.append(h('small', { text: m[1] })); g.append(b);
    });
    return h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Composição' }), g]);
  }
  function bentoTile(kind, size) { return { id: uid(), kind: kind || 'text', productId: '', ref: '', size: size || 'square', items: [], specs: 4, mobileOrder: 0, eyebrow: '', title: '', text: '', image: '', imageMobile: '', alt: '', fit: 'cover', video: '', poster: '', icon: kind === 'contact' ? 'chat' : null, until: null, button: null, link: null, tone: kind === 'contact' ? 'brand' : kind === 'highlight' ? 'brand' : 'panel', valign: 'end', align: 'start', subtitle: '', badge: '', showPrice: false, showDiscount: false, bg: null, overlay: 0, textColor: '', imgPos: 'center', imgScale: 100, anim: 'none', typo: null, hideMobile: false }; }
  function tileProblem(t, comp) {
    if ((t.kind === 'product' || t.kind === 'specs') && !t.productId && !(comp && comp.productId)) return 'escolha o produto';
    if (t.kind === 'list' && !(t.items || []).length) return 'escreva os itens';
    if (['category', 'brand', 'shelf', 'promotion'].indexOf(t.kind) > -1 && !t.ref) return 'escolha o que ele mostra';
    if (t.kind === 'image' && !t.image) return 'escolha a foto';
    if (t.kind === 'video' && !t.video) return 'envie o vídeo';
    if (t.kind === 'countdown' && !t.until) return 'escolha quando termina';
    if ((t.kind === 'text' || t.kind === 'benefit' || t.kind === 'highlight') && !(t.title || '').trim()) return 'escreva o título';
    if (t.link && t.link.kind === 'url' && !/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(t.link.url || '')) return 'use um endereço que comece com https://';
    if (t.bg && t.bg.kind === 'image' && !t.bg.image) return 'escolha a foto do fundo';
    if (t.bg && t.bg.kind === 'video' && !t.bg.video) return 'envie o vídeo do fundo';
    if ((t.image || t.imageMobile) && !(t.alt || '').trim() && !(t.title || '').trim()) return 'descreva a foto';
    if (t.button && t.link) return 'use botão ou bloco clicável, não os dois';
    if (t.button && !(t.button.label || '').trim()) return 'escreva o texto do botão';
    return '';
  }
  function tileRefOptions(kind) {
    if (kind === 'category') return (data.categories || []).map(function (c) { return [c.id, c.name]; });
    if (kind === 'brand') return data.products.map(function (p) { return p.brand; }).filter(function (b, i, a) { return b && a.indexOf(b) === i; }).sort().map(function (b) { return [b, b]; });
    if (kind === 'shelf') return linkTargets('section');
    if (kind === 'promotion') return linkTargets('promotion');
    return [];
  }
  function bentoForm(c, ch) {
    var box = h('div', { class: 'stack' }), open = {};
    ['template', 'invert', 'productId', 'main', 'mobile', 'photo', 'photoBg'].forEach(function (k) { if (c[k] === undefined) c[k] = { template: 'auto', invert: false, productId: '', main: '', mobile: 'auto', photo: null, photoBg: null }[k]; });
    var tileName = function (t, i) { return (i + 1) + '. ' + (t.title || (TILE_KINDS.filter(function (k) { return k[0] === t.kind; })[0] || [0, 'Célula'])[1]); };
    var productIdsOf = function () { return c.tiles.filter(function (t) { return t.kind === 'product'; }).map(function (t) { return t.productId || c.productId; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); };
    function draw() {
      box.replaceChildren(fText(c, 'eyebrow', 'Etiqueta (opcional)', { max: 60, placeholder: 'Ex.: Navegue por linha' }, ch), fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fText(c, 'accent', 'Continuação contornada (opcional)', { max: 120 }, ch),
        h('div', { class: 'grid2' }, [fSelect(c, 'height', 'Altura dos blocos', [['sm', 'Baixa'], ['md', 'Média'], ['lg', 'Alta']], ch), fSelect(c, 'gap', 'Espaçamento', [['tight', 'Justo'], ['normal', 'Normal'], ['airy', 'Amplo']], ch)]),
        mosaicPicker(c, ch, draw),
        h('div', { class: 'grid2' }, [fSelect(c, 'main', 'Destaque principal', [['', 'A primeira célula da lista']].concat(c.tiles.map(function (t, i) { return [t.id, tileName(t, i)]; })), function () { ch(); draw(); }),
          fSelect(c, 'mobile', 'No celular', [['auto', 'Automático (segue o modelo)'], ['stack', 'Uma célula por linha'], ['two', 'Duas por linha'], ['carousel', 'Carrossel horizontal']], ch)]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Fotos dos produtos das células' + (c.photo || c.photoBg ? ' · personalizado' : '') }),
          h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo da área das fotos' }), stagePicker(c.photoBg || null, function (v) { c.photoBg = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; ch(); }, { inherit: true, label: 'Fundo da área das fotos' })]),
          photoForm(c, productIdsOf, ch, { empty: 'Adicione células de produto para escolher a foto de cada um.' }),
          h('p', { class: 'hint', text: 'Quem abrir um produto por este Bento vê a página com o mesmo fundo e tratamento das fotos.' })]),
        c.template !== 'auto' ? fToggle(c, 'invert', 'Inverter (principal do outro lado)', ch) : '',
        fSelect(c, 'productId', 'Produto da composição (opcional)', [['', 'Nenhum']].concat(data.products.filter(function (p) { return !p.archivedAt || p.id === c.productId; }).map(function (p) { return [p.id, p.name]; })), function () { ch(); draw(); }, 'Blocos de produto e de ficha técnica sem produto próprio usam este: cadastre as informações uma vez só.'),
        h('p', { class: 'hint', text: c.template === 'auto' ? 'Os blocos se encaixam sozinhos em 4 colunas no computador e em 2 no celular, na ordem da lista.' : 'Os primeiros blocos ocupam o modelo; os demais seguem em grade. No celular ficam um abaixo do outro, com o principal primeiro.' }));
      var list = h('div', { class: 'items bento-edit' });
      c.tiles.forEach(function (t, i) {
        var prob = tileProblem(t, c), det = h('details', { class: 'item' + (prob ? ' warn' : '') }); if (open[t.id]) det.open = true;
        det.addEventListener('toggle', function () { open[t.id] = det.open; });
        var kindName = (TILE_KINDS.filter(function (k) { return k[0] === t.kind; })[0] || [0, ''])[1];
        det.append(h('summary', {}, [h('b', { text: (i + 1) + '. ' + (t.title || kindName) }), h('small', { class: 'muted', text: ' · ' + kindName + ' · ' + ({ square: 'quadrado', wide: 'horizontal', tall: 'vertical', large: 'grande', panorama: 'panorâmico' })[t.size] + (prob ? ' · falta: ' + prob : '') })]));
        var ref = { k: t.kind };
        det.append(h('div', { class: 'grid2' }, [fSelect(ref, 'k', 'Conteúdo', TILE_KINDS, function () { var n = bentoTile(ref.k, t.size); n.id = t.id; Object.keys(n).forEach(function (key) { t[key] = n[key]; }); ch(); draw(); }),
          fSelect(t, 'size', 'Tamanho', [['square', 'Quadrado'], ['wide', 'Horizontal'], ['tall', 'Vertical'], ['large', 'Grande'], ['panorama', 'Panorâmico (linha inteira)']], function () { ch(); draw(); })]));
        if (t.kind === 'product' || t.kind === 'specs') det.append(fSelect(t, 'productId', 'Produto', [['', c.productId ? 'O da composição' : 'Escolha…']].concat(data.products.filter(function (p) { return !p.archivedAt || p.id === t.productId; }).map(function (p) { return [p.id, p.name]; })), function () { ch(); draw(); }));
        if (t.kind === 'specs') det.append(fSelect(t, 'specs', 'Linhas da ficha', [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return [String(n), n + (n === 1 ? ' linha' : ' linhas')]; }), function () { t.specs = +t.specs || 4; ch(); }));
        if (t.kind === 'list') { if (!t.items) t.items = []; det.append(fStrings(t.items, 'Itens da lista', '+ Item', 120, ch)); }
        if (['category', 'brand', 'shelf', 'promotion'].indexOf(t.kind) > -1) { var opts = tileRefOptions(t.kind); det.append(fSelect(t, 'ref', 'Qual', [['', opts.length ? 'Escolha…' : 'Nada cadastrado deste tipo']].concat(opts), function () { ch(); draw(); })); }
        var auto = ['product', 'category', 'brand', 'shelf', 'promotion'].indexOf(t.kind) > -1;
        det.append(fText(t, 'eyebrow', 'Etiqueta (opcional)', { max: 60 }, ch), fText(t, 'title', auto ? 'Título (vazio: o do catálogo)' : 'Título', { max: 120 }, ch), fText(t, 'text', t.kind === 'contact' ? 'Mensagem do WhatsApp (e texto do bloco)' : auto ? 'Texto (vazio: automático)' : 'Texto (opcional)', { max: 280, multiline: true, rows: 2 }, ch));
        if (t.kind === 'video') det.append(fMedia(t, 'video', 'Vídeo (toca mudo, só na tela)', 'video', function () { ch(); draw(); }), fMedia(t, 'poster', 'Capa', 'image', ch));
        else det.append(fMedia(t, 'image', auto ? 'Foto (vazio: a do catálogo)' : 'Foto' + (t.kind === 'image' ? '' : ' (opcional)'), 'image', function () { ch(); draw(); }), t.image ? fMedia(t, 'imageMobile', 'Foto para celular (opcional)', 'image', ch) : '', t.image ? fText(t, 'alt', 'Descrição da foto', { max: 160 }, ch) : '', t.image ? fSegment(t, 'fit', 'Enquadramento', [['cover', 'Preencher'], ['contain', 'Foto inteira']], ch) : '');
        if (t.kind === 'countdown') det.append(fDate(t, 'until', 'Termina em', ch, 'O bloco some quando a contagem acaba.', true));
        ['subtitle', 'badge', 'showPrice', 'showDiscount', 'bg', 'overlay', 'textColor', 'imgPos', 'imgScale', 'anim', 'typo', 'hideMobile'].forEach(function (k) { if (t[k] === undefined) t[k] = { subtitle: '', badge: '', showPrice: false, showDiscount: false, bg: null, overlay: 0, textColor: '', imgPos: 'center', imgScale: 100, anim: 'none', typo: null, hideMobile: false }[k]; });
        var tTypo = t.typo || { title: null, text: null }, tyc = function () { t.typo = tTypo.title || tTypo.text ? tTypo : null; ch(); };
        det.append(h('details', { class: 'opt-more' }, [h('summary', { text: 'Personalizar esta célula' + (t.bg || t.typo || t.textColor || t.overlay || t.badge || t.showPrice ? ' · personalizada' : '') }),
          h('div', { class: 'grid2' }, [fText(t, 'subtitle', 'Subtítulo (opcional)', { max: 160 }, ch), fText(t, 'badge', 'Selo (opcional)', { max: 30, placeholder: 'Ex.: Lançamento' }, ch)]),
          t.kind === 'product' ? h('div', { class: 'grid2' }, [fToggle(t, 'showPrice', 'Mostrar preço', function () { ch(); draw(); }, 'Só quando o preço é público na loja.'), t.showPrice ? fToggle(t, 'showDiscount', 'Mostrar desconto (preço anterior riscado)', ch) : h('span')]) : '',
          bgEditor(t, 'bg', ch, 'Fundo da célula', 'Cor, degradê, foto ou vídeo de fundo atrás do conteúdo da célula.'),
          h('div', { class: 'grid2' }, [fRange(t, 'overlay', 'Véu sobre a foto/vídeo', 0, 90, 5, '%', ch), fColor(t, 'textColor', 'Cor dos textos', ch, 'Cor padrão')]),
          h('div', { class: 'grid2' }, [fSelect(t, 'imgPos', 'Posição da imagem', [['center', 'Centro'], ['top', 'Em cima'], ['bottom', 'Embaixo'], ['left', 'Esquerda'], ['right', 'Direita']], ch), fRange(t, 'imgScale', 'Escala da imagem', 60, 140, 5, '%', ch)]),
          h('div', { class: 'grid2' }, [fSelect(t, 'anim', 'Animação da célula', [['none', 'Sem'], ['fade', 'Surgir'], ['rise', 'Subir'], ['zoom', 'Zoom suave']], ch), fToggle(t, 'hideMobile', 'Esconder no celular', ch)]),
          patchEditor(tTypo, 'title', tyc, 'Título da célula'), patchEditor(tTypo, 'text', tyc, 'Texto da célula'),
          h('button', { type: 'button', class: 'link-btn', text: 'Restaurar a aparência desta célula', onclick: function () { Object.assign(t, { bg: null, overlay: 0, textColor: '', imgPos: 'center', imgScale: 100, anim: 'none', typo: null, hideMobile: false, badge: '', showPrice: false, showDiscount: false }); ch(); draw(); } })]));
        det.append(h('details', { class: 'opt-more' }, [h('summary', { text: 'Aparência e destino' }),
          h('div', { class: 'grid2' }, [fSelect(t, 'tone', 'Fundo', [['panel', 'Grafite'], ['deep', 'Preto'], ['glow', 'Iluminado'], ['brand', 'Dourado escuro'], ['accent', 'Amarelo da marca'], ['light', 'Claro']], ch), fSelect(t, 'valign', 'Texto', [['end', 'Embaixo'], ['center', 'No meio'], ['start', 'Em cima']], ch)]),
          fSegment(t, 'align', 'Alinhamento', [['start', 'À esquerda'], ['center', 'Centralizado']], ch), iconPicker(t, 'icon', ch, true),
          fSelect(t, 'mobileOrder', 'Posição no celular', [['0', 'Mesma ordem do computador']].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return [String(n), n + 'º']; })), function () { t.mobileOrder = +t.mobileOrder || 0; ch(); }),
          fButton(t, 'button', 'Botão (opcional)', function () { if (t.button) t.link = null; ch(); }, true),
          auto || t.kind === 'contact' ? h('p', { class: 'hint', text: 'Sem botão, o bloco inteiro leva ao ' + (t.kind === 'contact' ? 'WhatsApp' : 'conteúdo escolhido') + '.' }) : fLink(t, 'link', 'Célula inteira clicável (opcional)', function () { if (t.link) t.button = null; ch(); }, true, true)]));
        det.append(h('div', { class: 'item-ctl' }, [i ? iconBtn('up', 'Subir bloco', function () { c.tiles.splice(i - 1, 0, c.tiles.splice(i, 1)[0]); ch(); draw(); }) : null, i < c.tiles.length - 1 ? iconBtn('down', 'Descer bloco', function () { c.tiles.splice(i + 1, 0, c.tiles.splice(i, 1)[0]); ch(); draw(); }) : null,
          c.tiles.length < 12 ? iconBtn('copy', 'Duplicar bloco', function () { var cp = clone(t); cp.id = uid(); c.tiles.splice(i + 1, 0, cp); ch(); draw(); }) : null,
          c.tiles.length > 1 ? iconBtn('close', 'Remover bloco', function () { c.tiles.splice(i, 1); ch(); draw(); }) : null]));
        list.append(det);
      });
      if (c.tiles.length < 12) list.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Bloco', onclick: function () { var t = bentoTile('text', 'square'); c.tiles.push(t); open[t.id] = true; ch(); draw(); } }));
      box.append(list);
    }
    draw(); return [box];
  }
  function componentForm(c, ch) {
    var f = [];
    switch (c.type) {
      case 'heading': f.push(fText(c, 'eyebrow', 'Etiqueta acima (opcional)', { max: 60, placeholder: 'Ex.: Imersão de estúdio' }, ch), fText(c, 'title', 'Título', { max: 160 }, ch),
        fText(c, 'accent', 'Continuação contornada (opcional)', { max: 120, placeholder: 'Ex.: em movimento', hint: 'Aparece depois do título, só com o contorno das letras.' }, ch),
        fText(c, 'subtitle', 'Subtítulo (opcional)', { max: 300, multiline: true, rows: 2 }, ch), fSegment(c, 'size', 'Tamanho', [['md', 'Médio'], ['lg', 'Grande'], ['xl', 'Muito grande'], ['display', 'Gigante']], ch),
        fToggle(c, 'outline', 'Título todo contornado', ch), headingLayoutForm(c, ch)); break;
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
      case 'benefits': f.push(fText(c, 'title', 'Título (opcional)', { max: 160 }, ch), fSegment(c, 'layout', 'Disposição', [['grid', 'Colunas'], ['cards', 'Cartões'], ['row', 'Faixa'], ['list', 'Lista']], ch),
        h('p', { class: 'note small-note', text: 'Escreva só condições que a loja oferece de verdade (garantia, nota fiscal, entrega).' }), benefitItems(c.items, ch)); break;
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
      case 'products': shelfFill(c); f.push.apply(f, shelfForm(c, ch)); break;
      case 'quicknav': f.push(fText(c, 'title', 'Título (opcional)', { max: 80 }, ch), fSegment(c, 'style', 'Aparência', [['icons', 'Ícones'], ['photos', 'Fotos grandes'], ['chips', 'Só texto']], ch), navItemsEditor(c.items, ch)); break;
      case 'recent': f.push(fText(c, 'title', 'Título', { max: 120 }, ch), h('p', { class: 'hint', text: 'Mostra os últimos produtos que o próprio cliente abriu, guardados só no aparelho dele. Para quem chega pela primeira vez, a prateleira não aparece.' })); break;
      case 'featured': f.push(fProduct(c, 'productId', ch), fText(c, 'title', 'Título (opcional; padrão: nome do produto)', { max: 160 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 600, multiline: true }, ch), fSegment(c, 'side', 'Foto', [['left', 'À esquerda'], ['right', 'À direita']], ch),
        photoForm(c, function () { return c.productId ? [c.productId] : []; }, ch, { title: 'Qual foto aparece neste destaque', empty: 'Escolha o produto para escolher a foto.' })); break;
      case 'image': f.push(fMedia(c, 'src', 'Foto', 'image', ch), fText(c, 'alt', 'Descrição da foto', { max: 160, hint: 'Lida por leitores de tela. Ex.: "iPhone 17 Pro laranja visto de trás".' }, ch), fSegment(c, 'ratio', 'Proporção', [['auto', 'Original'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', 'Quadrada'], ['3:4', 'Retrato'], ['21:9', 'Panorâmica']], ch), fText(c, 'caption', 'Legenda (opcional)', { max: 200 }, ch), fLink(c, 'link', 'Link da foto', ch, true)); break;
      case 'gallery': f.push(galleryForm(c, ch)); break;
      case 'mosaic': f.push(h('p', { class: 'hint', text: 'A primeira foto ganha destaque. Use de 3 a 5 fotos.' }), fPhotos(c.tiles, true, 5, ch)); break;
      case 'video': f.push(fText(c, 'title', 'Título do vídeo (opcional)', { max: 120, hint: 'Aparece no botão de reprodução e é lido por leitores de tela.' }, ch), fVideoLink(c, 'source', 'videoId', 'Origem', [['youtube', 'YouTube'], ['vimeo', 'Vimeo'], ['upload', 'Vídeo próprio']], ch), fMedia(c, 'poster', 'Capa (opcional)', 'image', ch, 'Aparece antes de o vídeo tocar.'), fToggle(c, 'autoplay', 'Tocar sem som ao aparecer na tela', ch, 'Só para vídeo próprio. Respeita quem desativa animações no aparelho.')); break;
      case 'banner': f.push(fMedia(c, 'image', 'Imagem de fundo (opcional)', 'image', ch, 'Larga, de preferência 2400 × 1000 px.'), fText(c, 'title', 'Título', { max: 120 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 300, multiline: true, rows: 2 }, ch), fSegment(c, 'tone', 'Tom', [['dark', 'Escuro'], ['light', 'Claro'], ['brand', 'Amarelo da marca']], ch), fSegment(c, 'height', 'Altura', [['sm', 'Baixa'], ['md', 'Média'], ['lg', 'Alta']], ch), fButton(c, 'button', 'Mostrar botão', ch, true)); break;
      case 'button': f.push(fButton(c, 'button', 'Botão', ch, false)); break;
      case 'countdown': f.push(fText(c, 'title', 'Título', { max: 120, placeholder: 'Ex.: A oferta termina em' }, ch), fDate(c, 'until', 'Termina em', ch, 'Horário do seu computador.', true), fText(c, 'doneText', 'Texto depois que terminar (opcional)', { max: 120, hint: 'Vazio: o temporizador some.' }, ch)); break;
      case 'divider': f.push(fSegment(c, 'style', 'Tipo', [['line', 'Linha'], ['space', 'Espaço']], ch)); break;
      case 'cinema': f.push.apply(f, cinemaForm(c, ch)); break;
      case 'hologram': f.push.apply(f, hologramForm(c, ch)); break;
      case 'headline': f.push.apply(f, headlineForm(c, ch)); break;
      case 'finishes': f.push.apply(f, finishesForm(c, ch)); break;
      case 'bento': f.push.apply(f, bentoForm(c, ch)); break;
      case 'concierge': f.push(fText(c, 'eyebrow', 'Etiqueta (opcional)', { max: 40, placeholder: 'Ex.: Atendimento Rio' }, ch), fText(c, 'title', 'Título', { max: 120 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 300, multiline: true, rows: 2 }, ch),
        h('div', { class: 'grid2' }, [fText(c, 'buttonLabel', 'Texto do botão', { max: 40 }, ch), fSegment(c, 'tone', 'Fundo', [['brand', 'Verde'], ['accent', 'Dourado'], ['panel', 'Neutro']], ch)]),
        fText(c, 'message', 'Mensagem que chega no WhatsApp', { max: 300, multiline: true, rows: 2 }, ch),
        h('p', { class: 'hint', text: 'Assuntos viram atalhos: cada um abre o WhatsApp com a própria mensagem (ex.: Encomenda, Troca, Produto não encontrado).' }),
        fItems(c.topics, 'Assunto', [['label', 'Nome do assunto', 40], ['message', 'Mensagem', 300, true]], '+ Assunto', 6, function () { return { label: '', message: '' }; }, ch)); break;
      case 'announcement': f.push(h('p', { class: 'hint', text: 'Aparece numa faixa amarela acima do menu, em toda a página inicial.' }), fText(c, 'text', 'Anúncio', { max: 160, placeholder: 'Ex.: Frete grátis para todo o Rio nesta semana' }, ch), fLink(c, 'link', 'Link (opcional)', ch, true)); break;
      case 'popup': f.push(h('p', { class: 'hint', text: 'Abre em janela depois de alguns segundos. No máximo um pop-up por visita.' }), fText(c, 'title', 'Título', { max: 120 }, ch), fText(c, 'text', 'Texto (opcional)', { max: 300, multiline: true, rows: 2 }, ch), fMedia(c, 'image', 'Imagem', 'image', ch),
        fVideoLink(c, 'videoSource', 'videoId', 'Vídeo (substitui a imagem)', [['none', 'Sem vídeo'], ['youtube', 'YouTube'], ['upload', 'Vídeo próprio']], ch), fSegment(c, 'frequency', 'Frequência', [['session', 'Uma vez por visita'], ['day', 'Uma vez por dia']], ch), fButton(c, 'button', 'Mostrar botão', ch, true)); break;
    }
    return f;
  }
  // Ajustes de cada componente, agrupados e fechados: o essencial (conteúdo) vem antes; o resto, quando precisar.
  function commonForm(c, ch, isPage) {
    var groups = [];
    if (!isPage) lookGroups(c, ch).forEach(function (g) { groups.push(g); });
    if (!isPage) groups.push(['Organização', [fSelect(c, 'span', 'Largura', [['full', 'Linha inteira'], ['two-thirds', '2/3 da linha'], ['half', 'Metade (lado a lado)'], ['third', '1/3 da linha']], ch, 'No celular, tudo ocupa a linha inteira.'), fSegment(c, 'align', 'Alinhamento', [['start', 'Esquerda'], ['center', 'Centro']], ch)]]);
    if (!isPage) groups.push(['Animação', [motionForm(c, ch)]]);
    groups.push(['Agendamento', [h('div', { class: 'grid2' }, [fDate(c, 'startsAt', 'Aparece a partir de', ch, 'Vazio: assim que publicar.'), fDate(c, 'endsAt', 'Some em', ch, 'Vazio: não some sozinho.')])]]);
    groups.push(['Avançado', [fSelect(c, 'visibility', 'Mostrar em', [['all', 'Computador e celular'], ['desktop', 'Só no computador'], ['mobile', 'Só no celular']], ch),
      isPage ? '' : h('button', { type: 'button', class: 'btn ghost small', text: 'Restaurar a aparência padrão deste item', onclick: function (e) { c.look = null; ch(); var d = e.currentTarget.closest('.comp-body'); if (d) toast('Aparência restaurada. O conteúdo continua o mesmo. Reabra o item para ver os campos.'); } })]]);
    return groups.map(function (g) { return h('details', { class: 'opt-more' }, [h('summary', { text: g[0] })].concat(g[1])); });
  }

  /* ---------- pré-visualização (vitrine real com o rascunho) ---------- */
  function previewPane(edit) {
    var device = window.innerWidth < 700 ? 'mobile' : 'desktop', frame = h('iframe', { src: edit ? '/preview.html?edit=1' : '/preview.html', title: edit ? 'Sua página inicial (clique numa parte para editar)' : 'Pré-visualização da página inicial', class: 'pv-frame' });
    var stage = h('div', { class: 'pv-stage' }, [frame]), last = null, ready = false, timer = 0, editCb = null, pendingFocus = null;
    var bD = h('button', { type: 'button', 'aria-pressed': String(device === 'desktop'), onclick: function () { setDevice('desktop'); } }, [svg('desktop'), 'Computador']);
    var bM = h('button', { type: 'button', 'aria-pressed': String(device === 'mobile'), onclick: function () { setDevice('mobile'); } }, [svg('mobile'), 'Celular']);
    var bT = h('button', { type: 'button', 'aria-pressed': String(device === 'tablet'), onclick: function () { setDevice('tablet'); } }, [svg('mobile'), 'Tablet']);
    var devices = h('div', { class: 'pv-devices', role: 'group', 'aria-label': 'Tamanho da tela' }, [bD, bT, bM]);
    var el = h('div', { class: 'pv-pane' + (edit ? ' pv-edit' : '') }, [edit ? null : h('div', { class: 'pv-bar' }, [h('span', { class: 'pv-label', text: 'Pré-visualização' }), devices]), stage]);
    function fit() {
      var w = stage.clientWidth, H = stage.clientHeight, logical = device === 'desktop' ? 1280 : device === 'tablet' ? 820 : 390, scale = Math.min(1, w / logical);
      frame.style.width = logical + 'px'; frame.style.height = Math.round(H / scale) + 'px'; frame.style.transform = 'scale(' + scale + ')';
      frame.style.left = Math.max(0, Math.round((w - logical * scale) / 2)) + 'px';
      stage.classList.toggle('is-mobile', device === 'mobile');
    }
    function setDevice(d) { device = d; bD.setAttribute('aria-pressed', String(d === 'desktop')); bT.setAttribute('aria-pressed', String(d === 'tablet')); bM.setAttribute('aria-pressed', String(d === 'mobile')); fit(); if (last) post(last); }
    function send(msg) { if (ready && frame.contentWindow) frame.contentWindow.postMessage(msg, location.origin); }
    function post(msg) { last = msg; send(Object.assign({ type: 'acanto-preview' }, msg)); }
    function onMsg(e) {
      if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data) return;
      if (e.data.type === 'acanto-preview-ready') { ready = true; clearTimeout(watch); notice.hidden = true; if (last) post(last); if (pendingFocus) { send({ type: 'acanto-focus', id: pendingFocus }); pendingFocus = null; } }
      else if (e.data.type === 'acanto-edit' && editCb && typeof e.data.action === 'string') editCb(e.data);
    }
    window.addEventListener('message', onMsg);
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
    setTimeout(fit);

    /* Falha real de carregamento: a loja não respondeu dentro do quadro. O painel confere a sessão e
       explica o que fazer; o detalhe técnico fica só no console, para diagnóstico. */
    var watch = 0, alive = true, blocked = '', notice = h('div', { class: 'pv-error', role: 'alert', hidden: true });
    stage.append(notice);
    function onCsp(e) { if (e.violatedDirective && /^(frame-src|child-src|default-src)/.test(e.violatedDirective) && /\/preview\.html/.test(e.blockedURI || '')) blocked = e.violatedDirective; }
    document.addEventListener('securitypolicyviolation', onCsp);
    function arm(ms) { clearTimeout(watch); watch = setTimeout(fail, ms); }
    frame.addEventListener('load', function () { if (!ready) arm(4000); });
    async function fail() {
      if (ready || !alive) return;
      console.warn('[pré-visualização] a loja não respondeu no quadro' + (blocked ? ' (bloqueado pela política ' + blocked + ')' : ''));
      var session = 'ok';
      try { var r = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }); var me = r.ok ? await r.json() : null; if (!me || !me.user || !me.admin || !me.unlocked) session = 'expired'; }
      catch (e) { session = 'offline'; }
      if (ready || !alive) return;
      var title = session === 'expired' ? 'Sua sessão expirou.' : session === 'offline' ? 'Sem conexão com a loja.' : 'A pré-visualização não carregou.';
      var text = session === 'expired' ? 'Entre de novo para continuar editando. O que você já salvou continua guardado.'
        : session === 'offline' ? 'Confira a internet e tente de novo. Suas alterações salvas continuam guardadas.'
        : 'Tente de novo. Se continuar assim, você ainda pode ver a loja publicada numa nova aba.';
      notice.replaceChildren(h('h3', { text: title }), h('p', { class: 'muted', text: text }), h('p', { class: 'cta' }, [
        session === 'expired' ? h('button', { type: 'button', class: 'btn', text: 'Entrar de novo', onclick: function () { location.reload(); } })
          : h('button', { type: 'button', class: 'btn', text: 'Tentar de novo', onclick: retry }),
        h('a', { class: 'btn ghost', href: '/', target: '_blank', rel: 'noopener', text: 'Ver loja publicada' })]));
      notice.hidden = false;
    }
    function retry() { notice.hidden = true; ready = false; blocked = ''; arm(15000); frame.src = edit ? '/preview.html?edit=1' : '/preview.html'; }
    arm(15000);
    return { el: el, devices: devices,
      update: function (msg) { clearTimeout(timer); timer = setTimeout(function () { post(msg); }, edit ? 120 : 250); },
      onEdit: function (cb) { editCb = cb; },
      focus: function (id) { if (ready) send({ type: 'acanto-focus', id: id }); else pendingFocus = id; },
      send: function (msg) { send(msg); },
      destroy: function () { alive = false; clearTimeout(watch); window.removeEventListener('message', onMsg); document.removeEventListener('securitypolicyviolation', onCsp); } };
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
  async function showHistory(kind, id, onRestored, onPick, exclude) {
    var route = kind === 'section' ? 'sections' : 'promotions';
    var d = h('dialog', { class: 'acanto-dialog picker history', 'aria-labelledby': 'hs-t' });
    var list = h('ol', { class: 'versions' }, [h('li', { class: 'muted', text: 'Carregando…' })]);
    d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [svg('close')]), h('h2', { id: 'hs-t', text: 'Histórico de versões' }),
      h('p', { class: 'muted small', text: 'Restaurar coloca a versão escolhida como rascunho. Nada vai para a loja até você publicar.' }), list);
    d.addEventListener('close', function () { d.remove(); });
    document.body.append(d); d.showModal();
    try {
      var v = await api('/api/admin/' + route + '/versions' + (id ? '?id=' + encodeURIComponent(id) : ''));
      if (!id) v = v.filter(function (x) { return x.action === 'delete' && (exclude ? exclude.indexOf(x.refId) < 0 : !(kind === 'section' ? data.sections : data.promotions).some(function (r) { return r.id === x.refId; })); });
      list.replaceChildren.apply(list, v.length ? v.map(function (x) {
        var b = h('button', { type: 'button', class: 'btn ghost small', text: onPick ? 'Trazer de volta' : 'Restaurar como rascunho' });
        if (onPick) b.addEventListener('click', function () { A.run(b, 'Carregando…', async function () { await onPick(x.id); d.close(); }).catch(function (e) { toast(e.message, 'error'); }); });
        else b.addEventListener('click', function () { A.run(b, 'Restaurando…', async function () { var r = await api('/api/admin/' + route + '/restore', { versionId: x.id }); await A.loadAll(); d.close(); toast('Versão restaurada como rascunho.'); onRestored(r.id); }); });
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
    if (!r.ok) { var err = new Error(d.error || 'Não foi possível salvar.'); err.field = d.field; err.section = d.section; err.component = d.component; throw err; }
    return d;
  }

  /* ======================================================================
     EDITOR VISUAL ("Meu site")
     A página real aparece no centro (preview.html em modo edição). Clicar numa parte abre a edição
     no painel. Tudo vai para uma cópia de trabalho salva sozinha; a loja só muda ao publicar.
     ====================================================================== */
  var THUMB = {
    hologram: '<ellipse cx="60" cy="62" rx="26" ry="5" opacity=".35"/><path d="M60 10c6 8 4 14 10 18 6 4 12 2 16 8-6 2-10 6-12 12-4-4-8-4-12-2-1 4-1 9-2 12-1-3-1-8-2-12-4-2-8-2-12 2-2-6-6-10-12-12 4-6 10-4 16-8 6-4 4-10 10-18z" class="ac"/><rect x="14" y="30" width="4" height="20" rx="2" opacity=".4"/><rect x="102" y="26" width="4" height="26" rx="2" opacity=".4"/>',
    headline: '<rect x="12" y="14" width="26" height="4" rx="2" class="ac"/><rect x="12" y="24" width="72" height="12" rx="2"/><rect x="12" y="40" width="88" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".7"/><rect x="12" y="57" width="50" height="4" rx="2" opacity=".5"/>',
    cinema: '<rect x="8" y="10" width="104" height="52" rx="6" opacity=".35"/><rect x="16" y="24" width="40" height="7" rx="2"/><rect x="16" y="35" width="32" height="4" rx="2" opacity=".6"/><rect x="16" y="45" width="22" height="8" rx="4" class="ac"/><rect x="76" y="18" width="24" height="38" rx="5" opacity=".85"/>',
    finishes: '<g opacity=".9"><rect x="16" y="22" width="20" height="34" rx="4" transform="rotate(-10 26 56)"/><rect x="38" y="18" width="20" height="34" rx="4" transform="rotate(-3 48 52)"/><rect x="62" y="18" width="20" height="34" rx="4" transform="rotate(3 72 52)"/><rect x="84" y="22" width="20" height="34" rx="4" transform="rotate(10 94 56)"/></g><circle cx="26" cy="62" r="2" class="ac"/><circle cx="48" cy="60" r="2" class="ac"/><circle cx="72" cy="60" r="2" class="ac"/><circle cx="94" cy="62" r="2" class="ac"/>',
    bento: '<rect x="10" y="10" width="48" height="52" rx="5"/><rect x="62" y="10" width="48" height="24" rx="5" opacity=".6"/><rect x="62" y="38" width="22" height="24" rx="5" opacity=".6"/><rect x="88" y="38" width="22" height="24" rx="5" class="ac"/>',
    concierge: '<rect x="8" y="22" width="104" height="30" rx="8" opacity=".45"/><rect x="16" y="30" width="44" height="6" rx="2"/><rect x="16" y="40" width="30" height="4" rx="2" opacity=".6"/><rect x="78" y="31" width="26" height="12" rx="6" class="ac"/>',
    heading: '<rect x="14" y="20" width="70" height="9" rx="2"/><rect x="14" y="36" width="48" height="5" rx="2" opacity=".5"/>',
    text: '<rect x="14" y="18" width="92" height="4" rx="2" opacity=".6"/><rect x="14" y="27" width="86" height="4" rx="2" opacity=".6"/><rect x="14" y="36" width="90" height="4" rx="2" opacity=".6"/><rect x="14" y="45" width="60" height="4" rx="2" opacity=".6"/>',
    description: '<rect x="14" y="14" width="60" height="7" rx="2"/><rect x="14" y="27" width="88" height="4" rx="2" opacity=".55"/><rect x="14" y="35" width="80" height="4" rx="2" opacity=".55"/><rect x="14" y="48" width="30" height="10" rx="5" class="ac"/>',
    list: '<circle cx="18" cy="20" r="2.5" class="ac"/><rect x="26" y="18" width="60" height="4" rx="2" opacity=".6"/><circle cx="18" cy="32" r="2.5" class="ac"/><rect x="26" y="30" width="70" height="4" rx="2" opacity=".6"/><circle cx="18" cy="44" r="2.5" class="ac"/><rect x="26" y="42" width="54" height="4" rx="2" opacity=".6"/>',
    specs: '<rect x="14" y="16" width="36" height="4" rx="2" opacity=".5"/><rect x="60" y="16" width="44" height="4" rx="2"/><rect x="14" y="30" width="30" height="4" rx="2" opacity=".5"/><rect x="60" y="30" width="38" height="4" rx="2"/><rect x="14" y="44" width="40" height="4" rx="2" opacity=".5"/><rect x="60" y="44" width="40" height="4" rx="2"/>',
    benefits: '<path d="M16 22l4 4 7-8M50 22l4 4 7-8M84 22l4 4 7-8" class="acs"/><rect x="14" y="34" width="24" height="4" rx="2"/><rect x="48" y="34" width="24" height="4" rx="2"/><rect x="82" y="34" width="24" height="4" rx="2"/>',
    compare: '<rect x="14" y="14" width="92" height="44" rx="3" fill="none" class="st"/><path d="M14 28h92M14 42h92M44 14v44M76 14v44" class="st"/>',
    testimonials: '<rect x="14" y="14" width="40" height="3" rx="1.5" class="ac"/><rect x="14" y="24" width="40" height="4" rx="2" opacity=".6"/><rect x="14" y="32" width="34" height="4" rx="2" opacity=".6"/><rect x="66" y="14" width="40" height="3" rx="1.5" class="ac"/><rect x="66" y="24" width="40" height="4" rx="2" opacity=".6"/><rect x="66" y="32" width="30" height="4" rx="2" opacity=".6"/>',
    faq: '<rect x="14" y="16" width="70" height="5" rx="2"/><path d="M14 28h92M14 44h92" class="st"/><rect x="14" y="33" width="60" height="5" rx="2"/><rect x="14" y="49" width="66" height="5" rx="2"/>',
    shelf: '<rect x="10" y="16" width="22" height="22" rx="3"/><rect x="36" y="16" width="22" height="22" rx="3"/><rect x="62" y="16" width="22" height="22" rx="3"/><rect x="88" y="16" width="22" height="22" rx="3" opacity=".5"/><rect x="10" y="43" width="18" height="3" rx="1.5" opacity=".5"/><rect x="36" y="43" width="18" height="3" rx="1.5" opacity=".5"/><rect x="62" y="43" width="18" height="3" rx="1.5" opacity=".5"/>',
    carousel: '<rect x="20" y="12" width="44" height="40" rx="4"/><rect x="72" y="20" width="34" height="6" rx="2"/><rect x="72" y="31" width="26" height="4" rx="2" opacity=".5"/><circle cx="52" cy="60" r="2" class="ac"/><circle cx="60" cy="60" r="2" opacity=".4"/><circle cx="68" cy="60" r="2" opacity=".4"/>',
    grid: '<rect x="18" y="10" width="24" height="24" rx="3"/><rect x="48" y="10" width="24" height="24" rx="3"/><rect x="78" y="10" width="24" height="24" rx="3"/><rect x="18" y="38" width="24" height="24" rx="3"/><rect x="48" y="38" width="24" height="24" rx="3"/><rect x="78" y="38" width="24" height="24" rx="3"/>',
    featured: '<rect x="12" y="12" width="46" height="46" rx="4"/><rect x="66" y="20" width="40" height="7" rx="2"/><rect x="66" y="32" width="34" height="4" rx="2" opacity=".5"/><rect x="66" y="44" width="24" height="9" rx="4.5" class="ac"/>',
    image: '<rect x="18" y="10" width="84" height="52" rx="4"/><path d="M18 52l22-20 16 14 12-10 34 26" class="bg"/>',
    gallery: '<rect x="10" y="16" width="32" height="40" rx="3"/><rect x="46" y="16" width="32" height="40" rx="3"/><rect x="82" y="16" width="28" height="40" rx="3" opacity=".5"/>',
    mosaic: '<rect x="12" y="10" width="54" height="52" rx="3"/><rect x="70" y="10" width="38" height="24" rx="3"/><rect x="70" y="38" width="38" height="24" rx="3" opacity=".6"/>',
    video: '<rect x="14" y="10" width="92" height="52" rx="4"/><path d="M54 26v20l17-10z" class="bg"/>',
    banner: '<rect x="8" y="12" width="104" height="48" rx="4"/><rect x="18" y="26" width="44" height="7" rx="2" class="bg"/><rect x="18" y="40" width="24" height="9" rx="4.5" class="ac"/>',
    button: '<rect x="30" y="26" width="60" height="20" rx="10" class="ac"/>',
    countdown: '<rect x="14" y="22" width="20" height="26" rx="3"/><rect x="38" y="22" width="20" height="26" rx="3"/><rect x="62" y="22" width="20" height="26" rx="3"/><rect x="86" y="22" width="20" height="26" rx="3"/>',
    divider: '<path d="M14 36h92" class="st"/>',
    announcement: '<rect x="8" y="10" width="104" height="10" rx="2" class="ac"/><rect x="8" y="26" width="104" height="36" rx="3" opacity=".25"/>',
    recent: '<rect x="10" y="18" width="22" height="22" rx="3" opacity=".5"/><rect x="36" y="18" width="22" height="22" rx="3"/><rect x="62" y="18" width="22" height="22" rx="3" opacity=".5"/><path d="M98 22a8 8 0 1 0 .01 0M98 25v5l3 2" class="acs"/><rect x="10" y="46" width="48" height="3" rx="1.5" opacity=".5"/>',
    quicknav: '<rect x="6" y="28" width="30" height="16" rx="8"/><rect x="40" y="28" width="30" height="16" rx="8" class="ac"/><rect x="74" y="28" width="30" height="16" rx="8"/><rect x="108" y="28" width="10" height="16" rx="5" opacity=".4"/>',
    popup: '<rect x="8" y="10" width="104" height="52" rx="3" opacity=".25"/><rect x="30" y="18" width="60" height="38" rx="4"/><rect x="40" y="44" width="22" height="7" rx="3.5" class="ac"/>'
  };
  var EXAMPLES = {
    hologram: 'Ex.: o emblema girando ao lado de “O futuro nas suas mãos”.',
    heading: 'Ex.: “O iPhone 18 chegou.”', text: 'Ex.: um parágrafo sobre a loja.', description: 'Ex.: texto ao lado de um vídeo.', list: 'Ex.: o que vem na caixa.', specs: 'Ex.: tela, câmera, bateria.',
    benefits: 'Ex.: nota fiscal, garantia, entrega.', compare: 'Ex.: iPhone 17 × iPhone 18.', testimonials: 'Ex.: o que clientes disseram.', faq: 'Ex.: dúvidas sobre entrega.', shelf: 'Ex.: “Seminovos revisados”.',
    carousel: 'Ex.: três lançamentos em destaque.', grid: 'Ex.: todos os AirPods.', featured: 'Ex.: o produto do mês.', image: 'Ex.: foto da loja.', gallery: 'Ex.: fotos do aparelho.', mosaic: 'Ex.: cores do novo modelo.',
    recent: 'Ex.: “Você viu recentemente”.', quicknav: 'Ex.: Consoles · Notebooks · Ofertas.', video: 'Ex.: vídeo de lançamento.', banner: 'Ex.: “Semana do consumidor”.', button: 'Ex.: “Falar no WhatsApp”.', countdown: 'Ex.: “A oferta acaba em”.', divider: 'Separa um assunto do outro.', announcement: 'Ex.: “Frete grátis no Rio”.', popup: 'Ex.: aviso de lançamento.',
    headline: 'Ex.: “Experiência” cheia + “em movimento” contornado.', cinema: 'Ex.: vídeo dos AirPods com o produto por cima.', finishes: 'Ex.: as 4 cores do iPhone lado a lado.', bento: 'Ex.: mosaico de categorias e campanhas.', concierge: 'Ex.: “Procura outra configuração?”.'
  };
  function thumb(key) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 120 72'); s.setAttribute('class', 'lib-thumb'); s.setAttribute('aria-hidden', 'true'); var doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + (THUMB[key] || '') + '</svg>', 'image/svg+xml'); Array.prototype.forEach.call(doc.documentElement.childNodes, function (n) { s.append(document.importNode(n, true)); }); return s; } // desenho fixo do próprio código, nunca conteúdo digitado
  var TEMPLATES = [
    ['Lançamento', 'Título, texto ao lado de um vídeo, produtos e botão.', ['heading', ['description', 'half'], ['video', 'half'], 'shelf', 'button']],
    ['Vitrine de produtos', 'Um título e uma prateleira.', ['heading', 'shelf']],
    ['Produto em destaque', 'Foto grande, texto e botão de compra.', ['featured']],
    ['Banner com botão', 'Imagem larga com chamada.', ['banner']],
    ['Galeria com texto', 'Fotos ao lado de uma descrição.', [['description', 'half'], ['gallery', 'half']]],
    ['Por que comprar aqui', 'Benefícios e depoimentos.', ['heading', 'benefits', 'testimonials']],
    ['Comparativo de modelos', 'Título e tabela comparando aparelhos.', ['heading', 'compare']],
    ['Perguntas frequentes', 'Dúvidas com respostas que abrem e fecham.', ['faq']]
  ];
  // Modelos de prateleira: pontos de partida. Tudo pode ser mudado depois; desconto nunca vem ligado sozinho.
  var SHELF_TEMPLATES = [
    ['Vitrine tradicional', 'Prateleira simples, escolha os produtos.', function () { return [newComponent('shelf')]; }],
    ['Ofertas da semana', 'Prateleira com desconto da prateleira (você define o valor e liga).', function () { var c = newComponent('shelf'); c.title = 'Ofertas da semana'; c.subtitle = 'Preços especiais por tempo limitado.'; c.feed.mode = 'auto'; c.discount.name = 'Ofertas da semana'; c.discount.show.saved = true; return [c]; }],
    ['Oferta relâmpago', 'Grade com contagem regressiva.', function () { var c = newComponent('grid'); c.title = 'Oferta relâmpago'; c.discount.name = 'Oferta relâmpago'; c.discount.endsAt = new Date(Date.now() + 864e5).toISOString(); c.discount.show.countdown = true; return [c]; }],
    ['Lançamento premium', 'Produto grande, texto e prateleira das novidades.', function () { var f = newComponent('featured'), c = newComponent('shelf'); c.title = 'Novidades'; c.feed.mode = 'auto'; c.feed.recentDays = 30; return [f, c]; }],
    ['Seleção de seminovos', 'Automática: só produtos seminovos.', function () { var c = newComponent('shelf'); c.title = 'Seminovos revisados'; c.feed.mode = 'auto'; c.feed.cond = 'Seminovo'; c.feed.onlyAvailable = true; return [c]; }],
    ['Produtos em destaque', 'Carrossel com um produto grande por vez.', function () { return [newComponent('carousel')]; }],
    ['Composição editorial', 'Texto ao lado de uma foto, com a prateleira embaixo.', function () { var d = newComponent('description'), i = newComponent('image'), c = newComponent('shelf'); d.span = 'half'; i.span = 'half'; return [d, i, c]; }],
    ['Composição livre', 'Comece vazio e monte do seu jeito.', function () { return []; }]
  ];
  function fromTemplate(parts) { return parts.map(function (x) { var k = Array.isArray(x) ? x[0] : x, c = newComponent(k); if (Array.isArray(x)) c.span = x[1]; if (k === 'button') c.button.style = 'whatsapp'; return c; }); }

  function sectionsView(main) {
    var w = data.editor && data.editor.working ? clone(data.editor.working) : { sections: data.sections.slice().sort(function (a, b) { return a.position - b.position; }).map(function (r) { return { id: r.id, payload: clone(r.draft || r.live), hidden: !!r.hidden || !r.live }; }), removed: [] };
    var liveById = {}; data.sections.forEach(function (r) { liveById[r.id] = r; });
    // Itens que esta versão do painel não reconhece (rascunho corrompido) ficam de fora em vez de travar o editor.
    w.sections.forEach(function (x) { x.payload.components = (x.payload.components || []).filter(function (c) { return c && c.type && T[typeKey(c)]; }); });
    // Lista na ordem dos encaixes da página (só reorganiza a lista; a ordem visível de cada encaixe não muda).
    var SLOT_KEYS = SLOTS.map(function (x) { return x[0]; }), slotN = function (k) { var n = SLOT_KEYS.indexOf(k); return n < 0 ? 0 : n; };
    w.sections = w.sections.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return slotN(a.x.payload.slot) - slotN(b.x.payload.slot) || a.i - b.i; }).map(function (o) { return o.x; });
    // Topo da loja (título, descrição, abertura, movimento, navegação rápida): vai junto com o rascunho e só vale ao publicar.
    // Precisa ser IGUAL a PAGE_SETTINGS em lib/site-routes.ts (o servidor aceita e publica exatamente estas chaves).
    // Sem 'hero' aqui, depois de publicar (o rascunho é apagado) o editor abria o carrossel vazio, embora a loja
    // mostrasse os slides publicados, e editar recomeçava do zero. Teste: tests/static.test.cjs.
    var PAGE_KEYS = ['headline', 'description', 'intro', 'motion', 'quickNav', 'hero', 'photoStage', 'productPage', 'footer', 'identity'];
    function pick(src) { var o = {}; PAGE_KEYS.forEach(function (k) { if (src && src[k] !== undefined) o[k] = clone(src[k]); }); return o; }
    var liveSettings = pick(data.settings || {});
    function pageSettings() { return Object.assign({}, liveSettings, w.settings || {}); }
    function setPage(k, v) { w.settings = w.settings || {}; w.settings[k] = v; if (JSON.stringify(v) === JSON.stringify(liveSettings[k])) delete w.settings[k]; changed(); }
    var ctxProd = null; // produto clicado dentro de uma prateleira
    var sel = -1, openComp = -1, tab = 'conteudo', panelMode = 'page', undo = [], redo = [], lastSnap = JSON.stringify(w), snapTimer = 0, saveTimer = 0, saving = false, unsaved = false, dead = false;
    var app = document.getElementById('app'); app.classList.add('editing');
    main.classList.add('ve-host');
    var pv = previewPane(true), panel = h('div', { class: 've-panel', 'aria-label': 'Configurações do item selecionado' }), tree = h('aside', { class: 've-left', 'aria-label': 'Estrutura da página' }), status = h('span', { class: 've-status', role: 'status' });
    var undoBtn = iconBtn('undo', 'Desfazer (Ctrl+Z)', function () { history(-1); }), redoBtn = iconBtn('redo', 'Refazer (Ctrl+Shift+Z)', function () { history(1); });
    var publishBtn = h('button', { type: 'button', class: 'btn', onclick: publish });

    /* ----- estado, desfazer/refazer, salvamento automático ----- */
    function snapshot() { var now = JSON.stringify(w); if (now === lastSnap) return; undo.push(lastSnap); if (undo.length > 80) undo.shift(); redo = []; lastSnap = now; syncButtons(); }
    function changed(immediate) {
      A.setDirty(false); // salvo sozinho: não precisa de aviso ao sair
      clearTimeout(snapTimer); if (immediate) snapshot(); else snapTimer = setTimeout(snapshot, 700);
      refreshPreview(); scheduleSave(); syncButtons();
    }
    function history(dir) {
      snapshot(); var from = dir < 0 ? undo : redo, to = dir < 0 ? redo : undo; if (!from.length) return;
      to.push(JSON.stringify(w)); w = JSON.parse(from.pop()); lastSnap = JSON.stringify(w);
      if (sel >= w.sections.length) sel = -1; openComp = -1; drawPanel(); refreshPreview(); scheduleSave(); syncButtons();
      toast(dir < 0 ? 'Alteração desfeita.' : 'Alteração refeita.');
    }
    function scheduleSave() { if (dead) return; unsaved = true; clearTimeout(saveTimer); status.classList.remove('warn'); status.textContent = 'Alterações não salvas…'; saveTimer = setTimeout(saveNow, 1200); }
    async function saveNow() {
      if (dead) return; if (saving) { scheduleSave(); return; } saving = true; unsaved = false; status.textContent = 'Salvando rascunho…';
      try { await apiField('/api/admin/site/editor', { working: w }); if (dead) return; data.editor = { working: clone(w) }; data.siteChanged = true; status.textContent = 'Rascunho salvo. A loja ainda não mudou.'; }
      catch (e) { unsaved = true; if (dead) return; status.textContent = 'Não foi possível salvar o rascunho. Tentando de novo…'; saveTimer = setTimeout(saveNow, 5000); }
      finally { saving = false; }
    }
    function pending() {
      var n = 0;
      w.sections.forEach(function (x, i) { var r = liveById[x.id]; if (!r ? true : !r.live ? !x.hidden : JSON.stringify(x.payload) !== JSON.stringify(r.live) || !!r.hidden !== x.hidden) n++; });
      n += w.removed.filter(function (id) { return liveById[id]; }).length;
      var liveOrder = data.sections.filter(function (r) { return r.live; }).sort(function (a, b) { return a.position - b.position; }).map(function (r) { return r.id; }).join();
      if (n === 0 && w.sections.filter(function (x) { return liveById[x.id] && liveById[x.id].live; }).map(function (x) { return x.id; }).join() !== liveOrder) n = 1;
      if (w.settings && Object.keys(w.settings).length) n++;
      return n;
    }
    function syncButtons() {
      undoBtn.disabled = !undo.length && JSON.stringify(w) === lastSnap; redoBtn.disabled = !redo.length;
      var n = pending(); publishBtn.disabled = n === 0; publishBtn.textContent = n ? 'Publicar alterações (' + n + ')' : 'Tudo publicado';
    }
    function previewList() { return w.sections.map(function (x) { return Object.assign({ id: x.id, __hidden: x.hidden }, x.payload); }); }
    // Componentes incompletos aparecem marcados na prévia: a loja só recebe o que passa na publicação.
    function issues() { var o = {}; w.sections.forEach(function (x) { x.payload.components.forEach(function (c) { var m = checkComponent(c); if (m) o[x.id + ':' + c.id] = m; }); }); return o; }
    var identityView = null; // prévia de identidade alternativa (publicada ou tema), sem mexer no rascunho
    function refreshPreview() { pv.update({ sections: previewList(), promotions: livePromos('', null), settings: identityView ? Object.assign({}, pageSettings(), { identity: identityView.value }) : pageSettings(), edit: { issues: issues(), footer: panelMode === 'footer', catRow: panelMode === 'catrow' ? catRow : null, selected: panelMode === 'catrow' || panelMode === 'footer' ? null : panelMode === 'inst' ? (instIndex(instOpen) > -1 ? w.sections[instIndex(instOpen)].id : '__' + instOpen) : sel >= 0 && w.sections[sel] ? w.sections[sel].id : panelMode === 'catalog' ? '__catalog' : null, component: sel >= 0 && w.sections[sel] && openComp >= 0 && w.sections[sel].payload.components[openComp] ? w.sections[sel].payload.components[openComp].id : null } }); }

    /* ----- ações vindas da página (clique na prévia) ----- */
    pv.onEdit(function (m) {
      // Catálogo no lugar de sempre (ainda não é espaço): selecionar abre o painel; mover cria o espaço ali mesmo.
      // Clique numa prateleira de categoria do catálogo: abre a aparência só dela.
      if (m.action === 'select' && typeof m.catRow === 'string') return openCatRow(m.catRow);
      if (m.id === '__catalog') { if (m.action === 'select') return openCatalog(); if (m.action === 'move') return moveSection(materializeCatalog(), m.dir); return toast(CATALOG_KEEP, 'warn'); }
      if (m.id === '__howto' || m.id === '__about') { var tt = m.id.slice(2); if (m.action === 'select') return openInst(tt); if (m.action === 'move') return moveSection(materializeInst(tt), m.dir); return toast(INST_KEEP(tt), 'warn'); }
      if (m.action === 'footer') return openFooter();
      var i = w.sections.findIndex(function (x) { return x.id === m.id; });
      if (m.action === 'select' && i > -1 && isCatalog(w.sections[i])) return openCatalog();
      if (m.action === 'select' && i > -1 && isInst(w.sections[i])) return openInst(instTypeOf(w.sections[i]));
      if (m.action === 'select' && i > -1) {
        var ci = typeof m.component === 'string' ? w.sections[i].payload.components.findIndex(function (c) { return c.id === m.component; }) : -1;
        if (typeof m.product === 'string' && ci > -1 && w.sections[i].payload.components[ci].type === 'products') { sel = i; openComp = ci; ctxProd = m.product; panelMode = 'product'; drawPanel(); refreshPreview(); return; }
        select(i, ci);
      }
      else if (m.action === 'hero') { sel = -1; panelMode = 'hero'; drawPanel(); refreshPreview(); }
      else if (m.action === 'carousel') { sel = -1; panelMode = 'carousel'; tab = 'conteudo'; drawPanel(); refreshPreview(); }
      else if (m.action === 'intro-done') { /* nada */ }
      else if (m.action === 'add') addSection(m.slot);
      else if (m.action === 'move' && i > -1) moveSection(i, m.dir);
      else if (m.action === 'duplicate' && i > -1) duplicate(i);
      else if (m.action === 'hide' && i > -1) toggleHidden(i);
      else if (m.action === 'remove' && i > -1) removeSection(i);
      else if (m.action === 'promo') toast('Promoções têm editor próprio.', null, { label: 'Abrir Promoções', run: function () { location.hash = '#/promocoes'; } });
      else if (m.action === 'fixed') toast('Esta parte é fixa da loja. Use “Adicionar conteúdo aqui” acima ou abaixo dela.');
    });
    function select(i, comp) { sel = i; openComp = comp >= 0 ? comp : -1; tab = 'conteudo'; panelMode = 'section'; drawPanel(); refreshPreview(); }
    function addSection(slot, at) { panelMode = 'add'; addSlot = slot || 'topo'; addAt = typeof at === 'number' ? at : -1; drawPanel(); }
    var addSlot = 'topo', addAt = -1;
    function createSection(name, comps) {
      var x = { id: 'tmp-' + Math.random().toString(36).slice(2, 9), hidden: false, payload: { name: name, slot: addSlot, background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: comps } };
      var last = -1; w.sections.forEach(function (s, i) { if (s.payload.slot === addSlot) last = i; });
      // Ao lado do catálogo ("conteúdo antes/depois") entra na posição exata; senão, no fim do encaixe.
      var at = addAt > -1 ? Math.min(addAt, w.sections.length) : last > -1 ? last + 1 : (function () { var f = w.sections.findIndex(function (s) { return slotN(s.payload.slot) > slotN(addSlot); }); return f < 0 ? w.sections.length : f; })();
      addAt = -1; w.sections.splice(at, 0, x);
      changed(true); select(at, comps.length ? 0 : -1); setTimeout(function () { pv.focus('sec-' + x.id); }, 400);
    }
    /* ----- catálogo completo: componente obrigatório e único, com posição livre ----- */
    var CATALOG = 'Catálogo completo', CATALOG_KEEP = 'O catálogo completo é obrigatório: dá para mudar de lugar e de aparência, mas não excluir, ocultar ou duplicar.';
    // "Como comprar" e "Sobre a loja": obrigatórios como o catálogo. Enquanto ninguém mexe, ficam no lugar de sempre
    // sem existir como espaço; na primeira mudança, os dois viram espaços exatamente ali (fim de "Depois do catálogo").
    var INST = { howto: 'Como comprar', about: 'Sobre a loja' };
    var INST_KEEP = function (t) { return '“' + INST[t] + '” é obrigatório: dá para mudar de lugar, de texto e de aparência, mas não excluir, ocultar ou duplicar.'; };
    function instTypeOf(x) { var c = x && x.payload.components.filter(function (q) { return q.type === 'howto' || q.type === 'about'; })[0]; return c ? c.type : ''; }
    function isInst(x) { return !!instTypeOf(x); }
    function isSystem(x) { return isCatalog(x) || isInst(x); }
    function instIndex(t) { return w.sections.findIndex(function (x) { return instTypeOf(x) === t; }); }
    function materializeInst(t) {
      ['howto', 'about'].forEach(function (tt) {
        if (instIndex(tt) > -1) return;
        var x = { id: 'tmp-' + tt + Math.random().toString(36).slice(2, 8), hidden: false, payload: { name: INST[tt], slot: 'catalogo', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: [newComponent(tt)] } };
        var at = w.sections.findIndex(function (s) { return slotN(s.payload.slot) > slotN('catalogo'); }); if (at < 0) at = w.sections.length;
        w.sections.splice(at, 0, x); if (sel >= at) sel++;
      });
      return instIndex(t);
    }
    function isCatalog(x) { return !!x && x.payload.components.some(function (c) { return c.type === 'catalog'; }); }
    function catIndex() { return w.sections.findIndex(isCatalog); }
    function catComp() { var k = catIndex(); return k > -1 ? w.sections[k].payload.components[0] : null; }
    /** Enquanto ninguém mexe, o catálogo fica no lugar de sempre sem existir como espaço (nada muda no rascunho).
        Na primeira mudança (posição, ordem ou aparência) ele vira um espaço exatamente nesse lugar. */
    function materializeCatalog() {
      var k = catIndex(); if (k > -1) return k;
      var c = newComponent('catalog');
      var x = { id: 'tmp-cat' + Math.random().toString(36).slice(2, 8), hidden: false, payload: { name: CATALOG, slot: 'catalogo', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null, components: [c] } };
      var at = w.sections.findIndex(function (s) { return slotN(s.payload.slot) >= slotN('catalogo'); }); if (at < 0) at = w.sections.length;
      w.sections.splice(at, 0, x); if (sel >= at) sel++;
      return at;
    }
    // Encaixes vizinhos sem nada fixo entre eles: passar de um para o outro não muda nada na tela, então o
    // mesmo clique continua até haver mudança visível (sem cliques "mortos").
    function contiguous(a, b) { return (a === 'topo' && b === 'meio') || (a === 'meio' && b === 'catalogo' && catIndex() > -1) || (a === 'catalogo' && b === 'final' && instIndex('howto') > -1 && instIndex('about') > -1); }
    var BETWEEN = { 'meio|catalogo': ['depois do catálogo completo', 'antes do catálogo completo'], 'catalogo|final': ['depois de “Como comprar e Sobre a loja”', 'antes de “Como comprar e Sobre a loja”'] };
    function moveSection(i, dir) {
      var slotOf = function (k) { return w.sections[k].payload.slot; }, crossed = '';
      for (var guard = 0; guard < 8; guard++) {
        var j = i + dir;
        while (j >= 0 && j < w.sections.length && slotOf(j) !== slotOf(i)) j += dir;
        if (j >= 0 && j < w.sections.length && slotN(slotOf(j)) === slotN(slotOf(i))) {
          var it = w.sections.splice(i, 1)[0]; w.sections.splice(j, 0, it); if (sel === i) sel = j; else if (sel === j) sel = i;
          changed(true); drawPanel(); return;
        }
        var from = slotOf(i), k = slotN(from) + dir;
        if (k < 0 || k >= SLOT_KEYS.length) { if (crossed) { changed(true); drawPanel(); return; } return toast(dir < 0 ? 'Já está no começo da página.' : 'Já está no fim da página.'); }
        var to = SLOT_KEYS[k], item = w.sections.splice(i, 1)[0]; item.payload.slot = to;
        // Entra no começo do encaixe ao descer e no fim ao subir (a lista segue na ordem dos encaixes).
        var at = dir > 0 ? w.sections.findIndex(function (s) { return slotN(s.payload.slot) >= k; }) : (function () { var l = -1; w.sections.forEach(function (s, n) { if (slotN(s.payload.slot) <= k) l = n; }); return l + 1; })();
        if (at < 0) at = w.sections.length;
        w.sections.splice(at, 0, item); if (sel === i) sel = at; i = at;
        var pair = dir > 0 ? from + '|' + to : to + '|' + from;
        if (!contiguous(pair.split('|')[0], pair.split('|')[1])) { changed(true); drawPanel(); return toast('Passou para ' + (BETWEEN[pair] ? BETWEEN[pair][dir > 0 ? 0 : 1] : 'outra parte da página') + '.'); }
        crossed = pair; // sem mudança visível ainda: continua no próximo passo
      }
      changed(true); drawPanel();
    }
    function duplicate(i) { if (isCatalog(w.sections[i])) return toast(CATALOG_KEEP, 'warn'); if (isInst(w.sections[i])) return toast(INST_KEEP(instTypeOf(w.sections[i])), 'warn'); var cp = clone(w.sections[i]); cp.id = 'tmp-' + Math.random().toString(36).slice(2, 9); cp.payload.name = (cp.payload.name + ' (cópia)').slice(0, 80); cp.payload.components.forEach(function (c) { c.id = uid(); }); w.sections.splice(i + 1, 0, cp); changed(true); select(i + 1, -1); toast('Espaço duplicado.'); }
    function toggleHidden(i) { if (isCatalog(w.sections[i])) return toast(CATALOG_KEEP, 'warn'); if (isInst(w.sections[i])) return toast(INST_KEEP(instTypeOf(w.sections[i])), 'warn'); w.sections[i].hidden = !w.sections[i].hidden; changed(true); drawPanel(); toast(w.sections[i].hidden ? 'Oculto. Some da loja quando você publicar.' : 'Visível de novo.'); }
    function removeSection(i) {
      if (isCatalog(w.sections[i])) return toast(CATALOG_KEEP, 'warn');
      if (isInst(w.sections[i])) return toast(INST_KEEP(instTypeOf(w.sections[i])), 'warn');
      var x = w.sections.splice(i, 1)[0]; if (liveById[x.id]) w.removed.push(x.id);
      sel = -1; panelMode = 'page'; changed(true); drawPanel();
      toast('“' + (x.payload.name || 'Espaço') + '” removido.', null, { label: 'Desfazer', run: function () { history(-1); } });
    }

    /* ----- painel lateral ----- */
    var wide = window.matchMedia('(min-width: 1280px)');
    function drawPanel() {
      panel.replaceChildren(); tree.replaceChildren(); drawPage(tree);
      if (panelMode === 'add') return drawLibrary(true);
      if (panelMode === 'hero') return drawHero();
      if (panelMode === 'carousel') return drawCarousel();
      if (panelMode === 'photos') return drawPhotos();
      if (panelMode === 'identity') return drawIdentity();
      if (panelMode === 'catrow' && catRow) return drawCatRow();
      if (panelMode === 'footer') return drawFooter();
      if (panelMode === 'inst' || (panelMode === 'section' && isInst(w.sections[sel]))) { if (panelMode === 'section') instOpen = instTypeOf(w.sections[sel]); return drawInst(); }
      if (panelMode === 'catalog' || (panelMode === 'section' && isCatalog(w.sections[sel]))) return drawCatalog();
      if (panelMode === 'product' && w.sections[sel]) return drawProduct();
      if (panelMode === 'section' && w.sections[sel]) return drawSection();
      panelMode = 'page';
      if (wide.matches) panel.append(h('div', { class: 've-empty' }, [h('h2', { text: 'Escolha o que editar' }), h('p', { class: 'muted', text: 'Clique em qualquer parte da página no centro, ou escolha na estrutura à esquerda. Para incluir algo novo, use “Adicionar conteúdo aqui”.' }),
        h('button', { type: 'button', class: 'btn ghost', onclick: function () { panelMode = 'hero'; drawPanel(); } }, [svg('pencil'), 'Editar o topo da loja'])]));
      else drawPage(panel);
    }
    wide.addEventListener('change', function () { if (document.body.contains(panel)) drawPanel(); });
    /** Linha do catálogo completo na estrutura: move como os outros espaços, sem ocultar nem excluir. */
    function catalogRow(k) {
      var virtual = k < 0, x = virtual ? null : w.sections[k], c = virtual ? null : x.payload.components[0];
      var custom = c && ((c.catOrder || []).length || (c.sorts || []).length || c.photoBg || x.payload.background !== 'none');
      var r = virtual ? null : liveById[x.id], state = virtual ? '' : !r || !r.live ? 'Posição nova' : JSON.stringify(x.payload) !== JSON.stringify(r.live) ? 'Alterado' : '';
      var go = function (dir) { return function () { moveSection(virtual ? materializeCatalog() : k, dir); }; };
      var row = h('div', { class: 've-row ve-row-catalog' + (panelMode === 'catalog' ? ' on' : ''), draggable: 'true', tabindex: '0', 'aria-label': CATALOG + ', componente obrigatório. Alt + setas para mover.' }, [
        h('span', { class: 'grip', title: 'Arraste para mudar de lugar' }, [svg('grip')]),
        h('button', { type: 'button', class: 've-row-main', onclick: function () { openCatalog(); } }, [h('b', { text: CATALOG }), h('small', { text: 'Componente obrigatório · automático' + (custom ? ' · personalizado' : '') + (state ? ' · ' + state : '') })]),
        iconBtn('up', 'Subir', go(-1)), iconBtn('down', 'Descer', go(1))]);
      row.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); go(e.key === 'ArrowUp' ? -1 : 1)(); } });
      row.addEventListener('dragstart', function (e) { dragK = virtual ? -2 : k; row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'catalogo'); });
      row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
      if (!virtual) {
        row.addEventListener('dragover', function (e) { if (dragK === -1 || dragK === k) return; e.preventDefault(); row.classList.add('drop-before'); });
        row.addEventListener('dragleave', function () { row.classList.remove('drop-before'); });
        row.addEventListener('drop', function (e) { e.preventDefault(); e.stopPropagation(); row.classList.remove('drop-before'); dropAt(k, x.payload.slot); });
      }
      return row;
    }
    function instRow(t, k) {
      var virtual = k < 0, x = virtual ? null : w.sections[k];
      var r = virtual ? null : liveById[x.id], state = virtual ? '' : !r || !r.live ? 'Posição nova' : JSON.stringify(x.payload) !== JSON.stringify(r.live) ? 'Alterado' : '';
      var go = function (dir) { return function () { moveSection(virtual ? materializeInst(t) : k, dir); }; };
      var row = h('div', { class: 've-row ve-row-catalog ve-row-inst' + (panelMode === 'inst' && instOpen === t ? ' on' : ''), draggable: 'true', tabindex: '0', 'aria-label': INST[t] + ', componente obrigatório. Alt + setas para mover.' }, [
        h('span', { class: 'grip', title: 'Arraste para mudar de lugar' }, [svg('grip')]),
        h('button', { type: 'button', class: 've-row-main', onclick: function () { openInst(t); } }, [h('b', { text: INST[t] }), h('small', { text: 'Componente obrigatório · texto e aparência editáveis' + (state ? ' · ' + state : '') })]),
        iconBtn('up', 'Subir', go(-1)), iconBtn('down', 'Descer', go(1))]);
      row.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); go(e.key === 'ArrowUp' ? -1 : 1)(); } });
      row.addEventListener('dragstart', function (e) { dragK = virtual ? (t === 'howto' ? -3 : -4) : k; row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t); });
      row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
      if (!virtual) {
        row.addEventListener('dragover', function (e) { if (dragK === -1 || dragK === k) return; e.preventDefault(); row.classList.add('drop-before'); });
        row.addEventListener('dragleave', function () { row.classList.remove('drop-before'); });
        row.addEventListener('drop', function (e) { e.preventDefault(); e.stopPropagation(); row.classList.remove('drop-before'); dropAt(k, x.payload.slot); });
      }
      return row;
    }
    function drawPage(target) {
      var list = h('div', { class: 've-tree' });
      FIXED.forEach(function (label, i) {
        if (i === 0) list.append(h('button', { type: 'button', class: 've-fixed ve-fixed-edit' + (panelMode === 'hero' ? ' on' : ''), onclick: function () { sel = -1; panelMode = 'hero'; drawPanel(); refreshPreview(); pv.focus('inicio'); } }, [svg('pencil'), h('span', { text: label })]));
        if (i === 0) list.append(h('button', { type: 'button', class: 've-fixed ve-fixed-edit' + (panelMode === 'carousel' ? ' on' : ''), onclick: function () { sel = -1; panelMode = 'carousel'; tab = 'conteudo'; drawPanel(); refreshPreview(); pv.focus('carousel'); } }, [svg('pencil'), h('span', { text: 'Carrossel do topo' })]));
        if (i === 0) list.append(h('button', { type: 'button', class: 've-fixed ve-fixed-edit' + (panelMode === 'identity' ? ' on' : ''), onclick: function () { sel = -1; panelMode = 'identity'; drawPanel(); refreshPreview(); } }, [svg('pencil'), h('span', { text: 'Identidade visual' })]));
        if (i === 0) list.append(h('button', { type: 'button', class: 've-fixed ve-fixed-edit' + (panelMode === 'photos' ? ' on' : ''), onclick: function () { sel = -1; panelMode = 'photos'; drawPanel(); refreshPreview(); pv.focus('catalogo'); } }, [svg('pencil'), h('span', { text: 'Fotos dos produtos' })]));
        else if (i === 2) { if (catIndex() < 0) list.append(catalogRow(-1)); }
        else if (i === 3) { if (instIndex('howto') < 0) list.append(instRow('howto', -1)); if (instIndex('about') < 0) list.append(instRow('about', -1)); }
        else if (i === 4) list.append(h('div', { class: 've-fixed' }, [svg('lock'), h('span', { text: 'Dúvidas frequentes' })]), h('button', { type: 'button', class: 've-fixed ve-fixed-edit' + (panelMode === 'footer' ? ' on' : ''), onclick: function () { openFooter(); } }, [svg('pencil'), h('span', { text: 'Rodapé' })]));
        else if (label) list.append(h('div', { class: 've-fixed' }, [svg('lock'), h('span', { text: label })]));
        var slot = SLOTS[i]; if (!slot) return;
        var rows = w.sections.map(function (x, k) { return [x, k]; }).filter(function (p) { return p[0].payload.slot === slot[0]; });
        var box = h('div', { class: 've-slot', 'data-slot': slot[0] });
        rows.forEach(function (p) {
          if (isCatalog(p[0])) { box.append(catalogRow(p[1])); return; }
          if (isInst(p[0])) { box.append(instRow(instTypeOf(p[0]), p[1])); return; }
          var x = p[0], k = p[1], r = liveById[x.id], state = !r || !r.live ? 'Novo' : JSON.stringify(x.payload) !== JSON.stringify(r.live) ? 'Alterado' : '';
          var row = h('div', { class: 've-row' + (x.hidden ? ' is-hidden' : ''), draggable: 'true', tabindex: '0', 'aria-label': (x.payload.name || 'Espaço sem nome') + '. Alt + setas para mover.' }, [
            h('span', { class: 'grip', title: 'Arraste para mudar de lugar' }, [svg('grip')]),
            h('button', { type: 'button', class: 've-row-main', onclick: function () { select(k, -1); pv.focus('sec-' + x.id); } }, [h('b', { text: x.payload.name || 'Espaço sem nome' }), h('small', { text: (x.hidden ? 'Oculto · ' : '') + (state || 'Publicado') + ' · ' + x.payload.components.length + (x.payload.components.length === 1 ? ' item' : ' itens') })]),
            iconBtn('up', 'Subir', function () { moveSection(k, -1); }), iconBtn('down', 'Descer', function () { moveSection(k, 1); })]);
          row.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveSection(k, e.key === 'ArrowUp' ? -1 : 1); } });
          row.addEventListener('dragstart', function (e) { dragK = k; row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(k)); });
          row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
          row.addEventListener('dragover', function (e) { if (dragK === -1 || dragK === k) return; e.preventDefault(); row.classList.add('drop-before'); });
          row.addEventListener('dragleave', function () { row.classList.remove('drop-before'); });
          row.addEventListener('drop', function (e) { e.preventDefault(); e.stopPropagation(); row.classList.remove('drop-before'); dropAt(k, slot[0]); });
          box.append(row);
        });
        box.addEventListener('dragover', function (e) { if (dragK !== -1) e.preventDefault(); });
        box.addEventListener('drop', function (e) { e.preventDefault(); if (dragK !== -1) dropAt(-1, slot[0]); });
        // "Depois do topo" e "Antes do catálogo" ficam lado a lado: sem espaços em nenhum dos dois, um botão só basta.
        var twin = slot[0] === 'meio' && (catIndex() > -1 || !w.sections.some(function (x) { return x.payload.slot === 'topo' || x.payload.slot === 'meio'; }));
        var addLabel = slot[0] === 'catalogo' && catIndex() > -1 ? 'Adicionar antes de “Como comprar”' : 'Adicionar ' + slot[1].toLowerCase();
        if (!twin) box.append(h('button', { type: 'button', class: 've-add', title: slot[2], onclick: function () { addSection(slot[0]); } }, [svg('plus'), addLabel]));
        list.append(box);
      });
      var tools = [h('button', { type: 'button', class: 'link-btn', text: 'Restaurar conteúdo excluído', onclick: restoreDeleted })];
      if (data.editor && data.editor.working) tools.push(h('button', { type: 'button', class: 'link-btn danger-link', text: 'Descartar alterações não publicadas', onclick: discard }));
      target.append(h('div', { class: 've-head' }, [h('h2', { text: 'Sua página inicial' }), h('p', { class: 'muted', text: 'Clique em qualquer parte da página para editar, ou escolha abaixo. Arraste ou use as setas para mudar a ordem; as partes com cadeado são fixas.' })]), list, h('div', { class: 've-tools' }, tools));
      if (!seen('ve-tip')) { var tip = h('div', { class: 'coach' }, [h('b', { text: 'Dica' }), h('span', { text: 'Tudo o que você fizer aqui fica salvo como rascunho. A loja só muda quando você tocar em “Publicar alterações”.' }), h('button', { type: 'button', class: 'link-btn', text: 'Entendi', onclick: function () { markSeen('ve-tip'); tip.remove(); } })]); target.prepend(tip); }
    }
    var dragK = -1;
    function dropAt(k, slot) {
      if (dragK === -2) { var m0 = catIndex() < 0; dragK = materializeCatalog(); if (m0 && k >= dragK) k++; }
      if (dragK === -3 || dragK === -4) {
        var n0 = w.sections.length, at0 = w.sections.findIndex(function (s) { return slotN(s.payload.slot) > slotN('catalogo'); });
        dragK = materializeInst(dragK === -3 ? 'howto' : 'about');
        if (k >= 0 && at0 > -1 && k >= at0) k += w.sections.length - n0;
      }
      if (dragK < 0) return; var it = w.sections.splice(dragK, 1)[0]; it.payload.slot = slot;
      var at = k < 0 ? (function () { var last = -1; w.sections.forEach(function (s, i) { if (s.payload.slot === slot) last = i; }); return last > -1 ? last + 1 : w.sections.length; })() : (k > dragK ? k - 1 : k);
      w.sections.splice(at, 0, it); dragK = -1; changed(true); drawPanel();
    }
    function drawLibrary(newSection) {
      var back = h('button', { type: 'button', class: 'back-link', onclick: function () { panelMode = newSection ? 'page' : 'section'; drawPanel(); } }, [svg('left'), newSection ? 'Página' : 'Voltar ao espaço']);
      var head = h('div', { class: 've-head' }, [back, h('h2', { text: newSection ? 'O que você quer adicionar?' : 'Adicionar ao espaço' }), newSection ? h('p', { class: 'muted', text: 'Entra em “' + SLOTS.filter(function (s) { return s[0] === addSlot; })[0][1].toLowerCase() + '”. Depois você muda de lugar se quiser.' }) : null]);
      panel.append(head);
      if (newSection) {
        panel.append(h('h3', { class: 'lib-group', text: 'Modelos de prateleira' }), h('div', { class: 'lib-grid templates' }, SHELF_TEMPLATES.map(function (t) {
          return h('button', { type: 'button', class: 'lib-card', onclick: function () { createSection(t[0], t[2]()); } }, [thumb(t[0] === 'Produtos em destaque' ? 'carousel' : t[0] === 'Oferta relâmpago' ? 'grid' : t[0] === 'Composição livre' ? 'divider' : t[0] === 'Composição editorial' ? 'description' : t[0] === 'Lançamento premium' ? 'featured' : 'shelf'), h('b', { text: t[0] }), h('small', { text: t[1] })]);
        })));
        panel.append(h('h3', { class: 'lib-group', text: 'Outros modelos prontos' }), h('div', { class: 'lib-grid templates' }, TEMPLATES.map(function (t) {
          var parts = t[2], key = Array.isArray(parts[0]) ? parts[0][0] : parts[0];
          return h('button', { type: 'button', class: 'lib-card', onclick: function () { createSection(t[0], fromTemplate(parts)); } }, [thumb(key === 'heading' && parts[1] ? (Array.isArray(parts[1]) ? parts[1][0] : parts[1]) : key), h('b', { text: t[0] }), h('small', { text: t[1] })]);
        })), h('h3', { class: 'lib-group', text: 'Ou comece com um item' }));
      }
      ['Texto', 'Produtos', 'Composição', 'Mídia', 'Ação', 'Página inteira'].forEach(function (g) {
        panel.append(h('h3', { class: 'lib-group', text: g === 'Página inteira' ? 'Aparece em toda a página' : g }), h('div', { class: 'lib-grid' }, Object.keys(T).filter(function (k) { return T[k].group === g; }).map(function (k) {
          return h('button', { type: 'button', class: 'lib-card', onclick: function () {
            if (newSection) return createSection(T[k].label, [newComponent(k)]);
            var comps = w.sections[sel].payload.components; if (comps.length >= 40) return toast('Um espaço comporta até 40 itens. Crie outro espaço.', 'warn');
            comps.push(newComponent(k)); openComp = comps.length - 1; panelMode = 'section'; changed(true); drawPanel();
          } }, [thumb(k), h('b', { text: T[k].label }), h('small', { text: T[k].hint }), h('small', { class: 'lib-ex', text: EXAMPLES[k] })]);
        })));
      });
    }
    /* ----- Catálogo completo: posição, ordem das categorias e dos produtos, aparência ----- */
    function openCatalog() { var k = catIndex(); sel = k; panelMode = 'catalog'; if (tab === 'agendamento') tab = 'conteudo'; drawPanel(); refreshPreview(); pv.focus('catalogo'); }
    var SORTS = [['', 'Como no cadastro'], ['manual', 'Manual (você escolhe)'], ['recent', 'Mais recentes primeiro'], ['oldest', 'Mais antigos primeiro'], ['alpha', 'Ordem alfabética'], ['price-asc', 'Menor preço primeiro'], ['price-desc', 'Maior preço primeiro']];
    var openCat = '';
    function catalogCats() {
      // Mesmas regras da loja: só categorias com produto publicado (vazias não aparecem), na ordem escolhida.
      var pub = data.products.filter(function (p) { return p.published && !p.archivedAt; });
      var cats = data.categories.slice().sort(function (a, b) { return (a.position || 0) - (b.position || 0); }).filter(function (c) { return pub.some(function (p) { return p.cat === c.id; }); });
      var c = catComp(), order = (c && c.catOrder) || [], at = {}; order.forEach(function (id, i) { at[id] = i; });
      return { pub: pub, cats: cats.map(function (x, i) { return { x: x, a: at[x.id] === undefined ? Infinity : at[x.id], i: i }; }).sort(function (p, q) { return p.a - q.a || p.i - q.i; }).map(function (o) { return o.x; }),
        empty: data.categories.length - cats.length };
    }
    function productsOf(cat, pub) {
      var list = pub.filter(function (p) { return p.cat === cat; }), c = catComp(), srt = c && (c.sorts || []).filter(function (s) { return s.cat === cat; })[0];
      if (!srt || srt.mode !== 'manual') return list;
      var at = {}; srt.ids.forEach(function (id, i) { at[id] = i; });
      return list.map(function (p, i) { return { p: p, a: at[p.id] === undefined ? Infinity : at[p.id], i: i }; }).sort(function (x, y) { return x.a - y.a || x.i - y.i; }).map(function (o) { return o.p; });
    }
    function drawCatalog() {
      var k = catIndex(), x = k > -1 ? w.sections[k] : null, c = x ? x.payload.components[0] : null;
      // Toda mudança passa por aqui: na primeira, o catálogo vira um espaço no mesmo lugar em que já estava.
      function edit(fn) { var i = materializeCatalog(); fn(w.sections[i], w.sections[i].payload.components[0]); sel = i; changed(true); drawPanel(); }
      var tabs = h('div', { class: 've-tabs', role: 'tablist' }, [['conteudo', 'Conteúdo'], ['aparencia', 'Aparência']].map(function (t) {
        return h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === t[0] || (t[0] === 'conteudo' && tab === 'agendamento')), text: t[1], onclick: function () { tab = t[0]; drawPanel(); } });
      }));
      var body = h('div', { class: 've-body' });
      if (tab !== 'aparencia') {
        var pos = function (dir) { return function () { moveSection(k > -1 ? k : materializeCatalog(), dir); }; };
        var before = function () { var i = catIndex(); if (i < 0) return addSection('meio'); addSection(w.sections[i].payload.slot, i); };
        var after = function () { var i = catIndex(); if (i < 0) { var f = w.sections.findIndex(function (s) { return slotN(s.payload.slot) >= slotN('catalogo'); }); return addSection('catalogo', f < 0 ? w.sections.length : f); } addSection(w.sections[i].payload.slot, i + 1); };
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Posição na página' }),
          h('div', { class: 'cat-pos' }, [h('button', { type: 'button', class: 'btn ghost small', onclick: pos(-1) }, [svg('up'), 'Subir']), h('button', { type: 'button', class: 'btn ghost small', onclick: pos(1) }, [svg('down'), 'Descer']),
            h('button', { type: 'button', class: 'btn ghost small', onclick: before }, [svg('plus'), 'Conteúdo antes']), h('button', { type: 'button', class: 'btn ghost small', onclick: after }, [svg('plus'), 'Conteúdo depois'])]),
          h('p', { class: 'hint', text: 'Também dá para arrastar o catálogo na estrutura da página, à esquerda.' })]));
        var info = catalogCats(), list = h('div', { class: 'cat-order' }), dragC = -1;
        function moveCat(i, d) {
          var j = i + d; if (j < 0 || j >= info.cats.length) return;
          var ids = info.cats.map(function (q) { return q.id; }); ids.splice(j, 0, ids.splice(i, 1)[0]);
          edit(function (sx, cc) { cc.catOrder = ids; });
        }
        info.cats.forEach(function (cat, i) {
          var srt = c && (c.sorts || []).filter(function (q) { return q.cat === cat.id; })[0], mode = srt ? srt.mode : '';
          var n = info.pub.filter(function (p) { return p.cat === cat.id; }).length, isOpen = openCat === cat.id;
          var row = h('div', { class: 'cat-row' + (isOpen ? ' open' : ''), draggable: 'true' }, [
            h('span', { class: 'grip', title: 'Arraste para mudar a ordem' }, [svg('grip')]),
            h('button', { type: 'button', class: 'cat-main', 'aria-expanded': String(isOpen), onclick: function () { openCat = isOpen ? '' : cat.id; drawPanel(); } }, [h('b', { text: cat.name }), h('small', { text: n + (n === 1 ? ' produto' : ' produtos') + ' · ' + SORTS.filter(function (o) { return o[0] === mode; })[0][1].toLowerCase() })]),
            h('button', { type: 'button', class: 'btn ghost small cat-look-btn' + (lookFor(c, cat.id) ? ' on' : ''), 'aria-label': 'Editar aparência de ' + cat.name, title: 'Formato, fundos, espaçamento e animação só desta prateleira', onclick: function () { openCatRow(cat.id); } }, [svg('pencil'), h('span', { text: lookFor(c, cat.id) ? 'Aparência própria' : 'Aparência' })]),
            iconBtn('up', 'Subir ' + cat.name, function () { moveCat(i, -1); }), iconBtn('down', 'Descer ' + cat.name, function () { moveCat(i, 1); })]);
          row.addEventListener('dragstart', function (e) { dragC = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', cat.id); row.classList.add('dragging'); });
          row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
          row.addEventListener('dragover', function (e) { if (dragC < 0 || dragC === i) return; e.preventDefault(); row.classList.add('drop-before'); });
          row.addEventListener('dragleave', function () { row.classList.remove('drop-before'); });
          row.addEventListener('drop', function (e) { e.preventDefault(); row.classList.remove('drop-before'); if (dragC < 0 || dragC === i) return; var ids = info.cats.map(function (q) { return q.id; }), m = ids.splice(dragC, 1)[0]; ids.splice(dragC < i ? i - 1 : i, 0, m); dragC = -1; edit(function (sx, cc) { cc.catOrder = ids; }); });
          list.append(row);
          if (!isOpen) return;
          var sortSel = h('select', { 'aria-label': 'Ordem dos produtos em ' + cat.name }, SORTS.map(function (o) { return h('option', { value: o[0], text: o[1], selected: o[0] === mode }); }));
          sortSel.addEventListener('change', function () {
            var v = sortSel.value;
            edit(function (sx, cc) {
              cc.sorts = (cc.sorts || []).filter(function (q) { return q.cat !== cat.id; });
              // Ao escolher "Manual", parte da ordem que a loja mostra hoje.
              if (v) cc.sorts.push({ cat: cat.id, mode: v, ids: v === 'manual' ? productsOf(cat.id, info.pub).map(function (p) { return p.id; }) : [] });
            });
          });
          var inner = h('div', { class: 'cat-body' }, [h('label', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Ordem dos produtos' }), sortSel]),
            h('p', { class: 'hint', text: mode === 'manual' ? 'Produtos novos desta categoria entram no fim; a ordem que você montou continua.' : mode.indexOf('price') === 0 ? 'Usa o preço que aparece na loja. Produtos com “consultar preço” ficam no fim.' : 'Produtos novos entram sozinhos, seguindo esta ordem.' })]);
          if (mode === 'manual') {
            var prods = productsOf(cat.id, info.pub), pl = h('ol', { class: 'cat-prods' }), dragP = -1;
            var moveP = function (a, d) { var b2 = a + d; if (b2 < 0 || b2 >= prods.length) return; var ids = prods.map(function (p) { return p.id; }); ids.splice(b2, 0, ids.splice(a, 1)[0]); edit(function (sx, cc) { cc.sorts.filter(function (q) { return q.cat === cat.id; })[0].ids = ids; }); };
            prods.forEach(function (p, a) {
              var li = h('li', { draggable: 'true' }, [h('span', { class: 'grip', 'aria-hidden': 'true' }, [svg('grip')]), h('span', { class: 'cp-name', text: p.name }), iconBtn('up', 'Subir ' + p.name, function () { moveP(a, -1); }), iconBtn('down', 'Descer ' + p.name, function () { moveP(a, 1); })]);
              li.addEventListener('dragstart', function (e) { dragP = a; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id); li.classList.add('dragging'); });
              li.addEventListener('dragend', function () { li.classList.remove('dragging'); });
              li.addEventListener('dragover', function (e) { if (dragP < 0 || dragP === a) return; e.preventDefault(); li.classList.add('drop-before'); });
              li.addEventListener('dragleave', function () { li.classList.remove('drop-before'); });
              li.addEventListener('drop', function (e) { e.preventDefault(); li.classList.remove('drop-before'); if (dragP < 0 || dragP === a) return; var ids = prods.map(function (q) { return q.id; }), m = ids.splice(dragP, 1)[0]; ids.splice(dragP < a ? a - 1 : a, 0, m); dragP = -1; edit(function (sx, cc) { cc.sorts.filter(function (q) { return q.cat === cat.id; })[0].ids = ids; }); });
              pl.append(li);
            });
            inner.append(pl);
          }
          list.append(inner);
        });
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Ordem das categorias' }),
          h('p', { class: 'hint', text: 'Cada categoria com produto publicado vira uma prateleira sozinha. Categorias novas entram no fim e você pode reposicionar quando quiser. Em “Aparência”, cada prateleira ganha formato e fundos próprios; também dá para clicar nela na página.' }), list,
          info.empty ? h('p', { class: 'hint', text: info.empty + (info.empty === 1 ? ' categoria sem produto publicado não aparece' : ' categorias sem produto publicado não aparecem') + ' na loja até ter produto.' }) : '']));
      } else {
        var cur = { background: x ? x.payload.background : 'none', spacing: x ? x.payload.spacing : 'normal' };
        var bgBox = h('div', { class: 'bg-swatches', role: 'radiogroup', 'aria-label': 'Fundo' });
        [['none', 'Sem fundo'], ['panel', 'Grafite'], ['deep', 'Escuro com brilho'], ['stage', 'Claro'], ['brand', 'Amarelo da marca']].forEach(function (o) {
          var rid = 'cbg-' + o[0], r = h('input', { type: 'radio', name: 'cbg', id: rid, checked: cur.background === o[0], class: 'sr-only' });
          r.addEventListener('change', function () { edit(function (sx) { sx.payload.background = o[0]; }); });
          bgBox.append(r, h('label', { for: rid, class: 'bgs bgs-' + o[0] }, [h('i'), h('span', { text: o[1] })]));
        });
        body.append(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo' }), bgBox]),
          fSegment(cur, 'spacing', 'Espaçamento', [['compact', 'Compacto'], ['normal', 'Normal'], ['airy', 'Amplo']], function () { edit(function (sx) { sx.payload.spacing = cur.spacing; }); }),
          h('details', { class: 'opt-more' + (c && c.photoBg ? ' has-value' : ''), open: !!(c && c.photoBg) }, [h('summary', { text: 'Fundo das fotos no catálogo' + (c && c.photoBg ? ' (personalizado)' : '') }),
            stagePicker(c && c.photoBg || null, function (v) { edit(function (sx, cc) { cc.photoBg = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; }); }, { inherit: true, label: 'Fundo das fotos no catálogo' })]));
      }
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { sel = -1; panelMode = 'page'; drawPanel(); refreshPreview(); } }, [svg('left'), 'Página']),
        h('h2', { text: CATALOG }), h('p', {}, [h('span', { class: 'pill req-pill', text: 'Componente obrigatório' })]),
        h('p', { class: 'muted', text: 'Todos os produtos publicados, separados por categoria, com busca e filtros. Produtos e categorias novos entram sozinhos. Aqui você escolhe onde ele fica, a ordem e a aparência; ele não pode ser excluído, ocultado nem duplicado.' })]),
        tabs, body);
    }
    /* ----- Rodapé: sempre no fim da página; conteúdo e aparência do dono (rascunho → publicar, desfazer/refazer) -----
       Privacidade, trocas e garantia, dados legais e a assinatura de quem fez o site ficam sempre. */
    function openFooter() { sel = -1; panelMode = 'footer'; tab = 'conteudo'; drawPanel(); refreshPreview(); pv.focus('footer'); }
    function drawFooter() {
      var I = window.AcantoInstitutional, st = pageSettings(), custom = !!st.footer, cur = clone(st.footer || I.footerDefault());
      var ch = function () { setPage('footer', clone(cur)); }, chR = function () { setPage('footer', clone(cur)); drawPanel(); };
      var tabs = h('div', { class: 've-tabs', role: 'tablist' }, [['conteudo', 'Conteúdo'], ['aparencia', 'Aparência']].map(function (q) {
        return h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === q[0] || (q[0] === 'conteudo' && tab !== 'aparencia')), text: q[1], onclick: function () { tab = q[0]; drawPanel(); } });
      }));
      var body = h('div', { class: 've-body' });
      // Links: os mesmos destinos dos botões do site, mais endereço externo (https://).
      function linkEditor(it) {
        var box = h('div', { class: 'stack' }), mode = { v: it.link && it.link.kind === 'url' ? 'url' : 'site' };
        function draw() {
          box.replaceChildren(fSegment(mode, 'v', 'Leva para', [['site', 'Página da loja'], ['url', 'Endereço externo']], function () { it.link = mode.v === 'url' ? { kind: 'url', url: 'https://' } : { kind: 'page', page: 'catalogo' }; chR(); }));
          if (mode.v === 'url') { var u = h('input', { type: 'url', maxlength: '300', value: it.link.url || '', placeholder: 'https://…', 'aria-label': 'Endereço do link' }), note = h('small', { class: 'hint' }); u.addEventListener('input', function () { it.link.url = u.value.trim(); note.textContent = /^https:\/\/\S+\.\S+/.test(it.link.url) ? '' : 'Use um endereço completo que comece com https://'; ch(); }); box.append(u, note); }
          else box.append(fLink(it, 'link', 'Destino', ch, false));
        }
        draw(); return box;
      }
      if (tab !== 'aparencia') {
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Identificação' }),
          fToggle(cur, 'showLogo', 'Mostrar o logotipo Acanto Tech', chR),
          fText(cur, 'name', 'Nome da empresa (opcional)', { max: 80, placeholder: window.STORE ? window.STORE.name : '', hint: 'Usado no copyright e quando o logotipo está oculto.' }, ch),
          fText(cur, 'description', 'Descrição institucional (opcional)', { max: 400, multiline: true, rows: 3 }, ch)]));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Informações da loja' }), h('p', { class: 'hint', text: 'Preencha só o que vale para a loja. Campo vazio não aparece.' }),
          fText(cur, 'location', 'Cidade', { max: 120, placeholder: 'Ex.: Rio de Janeiro - RJ' }, ch), fText(cur, 'address', 'Endereço comercial público', { max: 200 }, ch),
          fText(cur, 'hours', 'Horário de atendimento', { max: 120, placeholder: 'Ex.: Seg a Sáb, 9h às 19h' }, ch), fText(cur, 'delivery', 'Entrega', { max: 160, placeholder: 'Ex.: Entrega em todo o Rio' }, ch),
          fText(cur, 'warranty', 'Garantia', { max: 160 }, ch)]));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Coluna de compras' }), fToggle(cur, 'showCategories', 'Mostrar as categorias (atualiza sozinha)', chR), cur.showCategories ? fText(cur, 'shopTitle', 'Título da coluna', { max: 40 }, ch) : null]));
        var socials = h('div', { class: 'items' });
        cur.socials.forEach(function (sx, n) {
          var u = h('input', { type: 'url', maxlength: '300', value: sx.url, placeholder: 'https://…', 'aria-label': 'Endereço do perfil' });
          u.addEventListener('input', function () { sx.url = u.value.trim(); ch(); });
          socials.append(h('div', { class: 'item foot-social-row' }, [fSelect(sx, 'network', 'Rede', Object.keys(I.SOCIAL).map(function (key) { return [key, I.SOCIAL[key][0]]; }), chR), fld('Endereço', u), iconBtn('close', 'Remover rede ' + (n + 1), function () { cur.socials.splice(n, 1); chR(); }, 'icon-x')]));
        });
        if (cur.socials.length < 8) socials.append(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { cur.socials.push({ network: 'instagram', url: 'https://' }); chR(); } }, [svg('plus'), 'Adicionar rede social']));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Atendimento e redes' }), fText(cur, 'contactTitle', 'Título da coluna', { max: 40 }, ch),
          fToggle(cur, 'whatsapp', 'Link para o WhatsApp da loja', chR), fText(cur, 'email', 'E-mail comercial (opcional)', { max: 120, placeholder: 'contato@…' }, ch), socials,
          h('p', { class: 'hint', text: 'A política de privacidade e “Trocas e garantia” ficam sempre nesta coluna.' })]));
        var colBox = h('div', { class: 'items' });
        cur.columns.forEach(function (col, n) {
          var card = h('fieldset', { class: 'item' }, [h('legend', { text: 'Coluna ' + (n + 1) }), fText(col, 'title', 'Título', { max: 40 }, ch)]);
          col.links.forEach(function (lk, j) {
            card.append(h('div', { class: 'foot-link' }, [fText(lk, 'label', 'Texto do link ' + (j + 1), { max: 60 }, ch), linkEditor(lk),
              h('div', { class: 'item-ctl' }, [j ? iconBtn('up', 'Subir link', function () { col.links.splice(j - 1, 0, col.links.splice(j, 1)[0]); chR(); }) : null, iconBtn('close', 'Remover link ' + (j + 1), function () { col.links.splice(j, 1); chR(); }, 'icon-x')])]));
          });
          if (col.links.length < 12) card.append(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { col.links.push({ id: uid(), label: 'Novo link', link: { kind: 'page', page: 'catalogo' } }); chR(); } }, [svg('plus'), 'Adicionar link']));
          card.append(h('div', { class: 'item-ctl' }, [n ? iconBtn('up', 'Subir coluna', function () { cur.columns.splice(n - 1, 0, cur.columns.splice(n, 1)[0]); chR(); }) : null, iconBtn('close', 'Remover coluna ' + (n + 1), function () { cur.columns.splice(n, 1); chR(); }, 'icon-x')]));
          colBox.append(card);
        });
        if (cur.columns.length < 4) colBox.append(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { cur.columns.push({ id: uid(), title: 'Institucional', links: [] }); chR(); } }, [svg('plus'), 'Adicionar coluna']));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Outras colunas' }), colBox]));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Informações legais' }),
          fText(cur, 'legal', 'Texto legal', { max: 600, multiline: true, rows: 4 }, ch),
          fText(cur, 'copyright', 'Copyright (opcional)', { max: 160, placeholder: '© ' + new Date().getFullYear() + ' ' + (cur.name || (window.STORE || {}).name || '') }, ch),
          h('p', { class: 'hint', text: 'Razão social e CNPJ, os links legais e a assinatura “Design & Development by thiaguinbe” ficam sempre.' })]));
        if (custom) body.append(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { setPage('footer', null); drawPanel(); toast('Rodapé voltou ao padrão. Publique para valer na loja.', null, { label: 'Desfazer', run: function () { history(-1); } }); } }, [svg('undo'), 'Voltar ao rodapé padrão']));
      } else {
        var bgBox = h('div', { class: 'bg-swatches', role: 'radiogroup', 'aria-label': 'Fundo' });
        [['none', 'Padrão'], ['panel', 'Grafite'], ['deep', 'Escuro com brilho'], ['stage', 'Claro'], ['brand', 'Amarelo da marca']].forEach(function (o) {
          var rid = 'fbg-' + o[0], r = h('input', { type: 'radio', name: 'fbg', id: rid, checked: cur.background === o[0], class: 'sr-only' });
          r.addEventListener('change', function () { cur.background = o[0]; chR(); });
          bgBox.append(r, h('label', { for: rid, class: 'bgs bgs-' + o[0] }, [h('i'), h('span', { text: o[1] })]));
        });
        body.append(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo' }), bgBox]),
          fSegment(cur, 'columnsLayout', 'Distribuição das colunas', [['auto', 'Automática'], ['2', '2'], ['3', '3'], ['4', '4']], chR),
          fSegment(cur, 'align', 'Alinhamento', [['start', 'Esquerda'], ['center', 'Centro']], chR),
          fToggle(cur, 'divider', 'Linha divisória acima do rodapé', chR));
      }
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { panelMode = 'page'; drawPanel(); refreshPreview(); } }, [svg('left'), 'Página']),
        h('h2', { text: 'Rodapé' }), h('p', {}, [h('span', { class: 'pill req-pill', text: 'Sempre no fim da página' }), custom ? null : h('span', { class: 'pill', text: 'Padrão' })]),
        h('p', { class: 'muted', text: 'Textos, colunas, links, redes e aparência. Vale para a loja toda quando você publicar.' })]), tabs, body);
    }
    /* ----- "Como comprar" e "Sobre a loja": conteúdo e aparência no mesmo painel dos outros espaços -----
       Os campos editam uma cópia; cada mudança grava no rascunho (e na primeira, cria os espaços no lugar de sempre). */
    var instOpen = 'howto';
    function openInst(t) { instOpen = t; panelMode = 'inst'; sel = instIndex(t); tab = 'conteudo'; drawPanel(); refreshPreview(); pv.focus(t === 'howto' ? 'como-comprar' : 'sobre'); }
    function drawInst() {
      var t = instOpen, k = instIndex(t), x = k > -1 ? w.sections[k] : null, I = window.AcantoInstitutional;
      var cur = clone(x ? x.payload.components[0] : newComponent(t)), isHow = t === 'howto';
      function sync(redraw) {
        var i = materializeInst(t), cc = w.sections[i].payload.components[0];
        Object.keys(cur).forEach(function (key) { if (key !== 'id' && key !== 'type') cc[key] = clone(cur[key]); });
        sel = i; changed(!!redraw); if (redraw) drawPanel();
      }
      var ch = function () { sync(false); }, chR = function () { sync(true); };
      function look(fn) { var i = materializeInst(t); fn(w.sections[i].payload); sel = i; changed(true); drawPanel(); }
      var tabs = h('div', { class: 've-tabs', role: 'tablist' }, [['conteudo', 'Conteúdo'], ['aparencia', 'Aparência']].map(function (q) {
        return h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === q[0] || (q[0] === 'conteudo' && tab !== 'aparencia')), text: q[1], onclick: function () { tab = q[0]; drawPanel(); } });
      }));
      var body = h('div', { class: 've-body' });
      var list = isHow ? cur.steps : cur.items, max = isHow ? 8 : 12, min = isHow ? 1 : 0, word = isHow ? 'Etapa' : 'Diferencial';
      if (tab !== 'aparencia') {
        var pos = function (dir) { return function () { moveSection(instIndex(t) > -1 ? instIndex(t) : materializeInst(t), dir); }; };
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Posição na página' }),
          h('div', { class: 'cat-pos' }, [h('button', { type: 'button', class: 'btn ghost small', onclick: pos(-1) }, [svg('up'), 'Subir']), h('button', { type: 'button', class: 'btn ghost small', onclick: pos(1) }, [svg('down'), 'Descer'])]),
          h('p', { class: 'hint', text: 'Também dá para arrastar na estrutura da página. O link “' + (isHow ? 'Como comprar' : 'Sobre') + '” continua levando até aqui, onde quer que fique.' })]));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Textos' }),
          fText(cur, 'title', 'Título', { max: 80, placeholder: isHow ? 'Como comprar' : 'Sobre a loja' }, ch),
          fText(cur, 'subtitle', 'Subtítulo (opcional)', { max: 160, hint: 'Aparece logo depois do título, em cinza.' }, ch),
          fText(cur, 'description', 'Descrição (opcional)', { max: isHow ? 400 : 600, multiline: true, rows: 3 }, ch)]));
        var items = h('div', { class: 'items' });
        list.forEach(function (it, n) {
          var card = h('fieldset', { class: 'item' }, [h('legend', { text: word + ' ' + (n + 1) }),
            fText(it, 'title', 'Título', { max: 60 }, ch), fText(it, 'text', 'Texto', { max: 280, multiline: true, rows: 2 }, ch),
            cur.marker === 'icon' ? fSelect(it, 'icon', 'Ícone', Object.keys(I.ICON_LABELS).map(function (key) { return [key, I.ICON_LABELS[key]]; }), chR) : null,
            h('div', { class: 'item-ctl' }, [n ? iconBtn('up', 'Subir ' + word.toLowerCase() + ' ' + (n + 1), function () { list.splice(n - 1, 0, list.splice(n, 1)[0]); chR(); }) : null,
              n < list.length - 1 ? iconBtn('down', 'Descer ' + word.toLowerCase() + ' ' + (n + 1), function () { list.splice(n + 1, 0, list.splice(n, 1)[0]); chR(); }) : null,
              list.length > min ? iconBtn('close', 'Remover ' + word.toLowerCase() + ' ' + (n + 1), function () { list.splice(n, 1); chR(); }, 'icon-x') : null])]);
          items.append(card);
        });
        if (list.length < max) items.append(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { list.push({ id: uid(), title: isHow ? 'Nova etapa' : 'Novo diferencial', text: '', icon: 'check' }); chR(); } }, [svg('plus'), isHow ? 'Adicionar etapa' : 'Adicionar diferencial']));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: isHow ? 'Etapas da compra' : 'Diferenciais' }),
          isHow ? null : h('p', { class: 'hint', text: 'Mantenha só o que a loja realmente cumpre.' }),
          fSegment(cur, 'marker', isHow ? 'Numeração e ícones' : 'Ícones', isHow ? [['number', 'Números'], ['icon', 'Ícones'], ['none', 'Sem marcador']] : [['icon', 'Com ícone'], ['none', 'Sem ícone']], chR), items]));
        if (!isHow) body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Foto e contato' }),
          fMedia(cur, 'image', 'Foto (opcional)', 'image', chR, 'Da biblioteca de mídias. Aparece entre o texto e os diferenciais.'),
          cur.image ? fText(cur, 'imageAlt', 'Descrição da foto (acessibilidade)', { max: 160 }, ch) : null,
          fToggle(cur, 'showContact', 'Mostrar endereço e horário da loja, se houver', chR)]));
        body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Botão' }), fButton(cur, 'button', 'Mostrar um botão', chR, true)]));
      } else {
        var sp = x ? x.payload : { background: 'none', spacing: 'normal', width: 'contained' };
        var bgBox = h('div', { class: 'bg-swatches', role: 'radiogroup', 'aria-label': 'Fundo' });
        [['none', 'Sem fundo'], ['panel', 'Grafite'], ['deep', 'Escuro com brilho'], ['stage', 'Claro'], ['brand', 'Amarelo da marca']].forEach(function (o) {
          var rid = 'ibg-' + o[0], r = h('input', { type: 'radio', name: 'ibg', id: rid, checked: sp.background === o[0], class: 'sr-only' });
          r.addEventListener('change', function () { look(function (p) { p.background = o[0]; }); });
          bgBox.append(r, h('label', { for: rid, class: 'bgs bgs-' + o[0] }, [h('i'), h('span', { text: o[1] })]));
        });
        var spc = { spacing: sp.spacing, width: sp.width };
        body.append(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo' }), bgBox]),
          fSegment(cur, 'columns', 'Distribuição', [['auto', 'Automática'], ['2', '2 colunas'], ['3', '3 colunas'], ['4', '4 colunas']], chR),
          fSegment(cur, 'align', 'Alinhamento', [['start', 'Esquerda'], ['center', 'Centro']], chR),
          fSegment(spc, 'spacing', 'Espaçamento', [['compact', 'Compacto'], ['normal', 'Normal'], ['airy', 'Amplo']], function () { look(function (p) { p.spacing = spc.spacing; }); }),
          fSegment(spc, 'width', 'Largura', [['contained', 'Padrão'], ['wide', 'Larga']], function () { look(function (p) { p.width = spc.width; }); }));
      }
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { sel = -1; panelMode = 'page'; drawPanel(); refreshPreview(); } }, [svg('left'), 'Página']),
        h('h2', { text: INST[t] }), h('p', {}, [h('span', { class: 'pill req-pill', text: 'Componente obrigatório' }), x ? null : h('span', { class: 'pill', text: 'Texto padrão' })]),
        h('p', { class: 'muted', text: isHow ? 'Explica para o cliente como a compra funciona. Você muda textos, etapas, ícones, lugar e aparência; ele não pode ser excluído, ocultado nem duplicado.' : 'Apresenta a loja e o que ela garante. Você muda textos, diferenciais, foto, lugar e aparência; ele não pode ser excluído, ocultado nem duplicado.' })]),
        tabs, body);
    }
    /* ----- Prateleira automática de uma categoria: só a aparência (os produtos continuam automáticos) -----
       Mesmos controles da prateleira convencional (formato, preço, fundo das fotos) e do espaço (fundo,
       espaçamento, largura), mais alinhamento e animação. Guardado no catálogo, pelo id da categoria. */
    var catRow = '';
    function lookFor(c, cat) { return c && (c.looks || []).filter(function (l) { return l.cat === cat; })[0] || null; }
    var LOOK_DEFAULT = { layout: 'shelf', subtitle: '', priceDisplay: 'auto', photoBg: null, photo: null, background: 'none', spacing: 'normal', width: 'contained', align: 'start', animation: 'none' };
    function openCatRow(id) {
      if (!data.categories.some(function (q) { return q.id === id; })) return;
      catRow = id; panelMode = 'catrow'; sel = catIndex(); drawPanel(); refreshPreview(); pv.focus('cat-' + id);
    }
    function drawCatRow() {
      var cat = data.categories.filter(function (q) { return q.id === catRow; })[0];
      if (!cat) { panelMode = 'catalog'; return drawCatalog(); }
      var k = catIndex(), c0 = k > -1 ? w.sections[k].payload.components[0] : null, look = lookFor(c0, cat.id);
      var cur = Object.assign({}, LOOK_DEFAULT, clone(look || {}));
      // Toda mudança grava a aparência desta categoria no catálogo (rascunho), com histórico de desfazer.
      function save(redraw) {
        var i = materializeCatalog(), cc = w.sections[i].payload.components[0], v = clone(cur);
        v.cat = cat.id; v.photoBg = v.photoBg ? { style: v.photoBg.style, c1: v.photoBg.c1, c2: v.photoBg.c2 } : null;
        cc.looks = (cc.looks || []).filter(function (l) { return l.cat !== cat.id; }).concat([v]);
        sel = i; changed(true); if (redraw) drawPanel();
      }
      var ch = function () { save(false); }, chR = function () { save(true); };
      var info = catalogCats(), n = info.pub.filter(function (p) { return p.cat === cat.id; }).length;
      var srt = c0 && (c0.sorts || []).filter(function (q) { return q.cat === cat.id; })[0];
      // Formato: os mesmos modelos das prateleiras convencionais, com os mesmos desenhos da biblioteca.
      var fmt = h('div', { class: 'look-formats', role: 'radiogroup', 'aria-label': 'Formato' }, [['shelf', 'Prateleira', 'Cards em rolagem lateral, com setas.'], ['carousel', 'Carrossel', 'Um produto grande por vez, foto e texto lado a lado.'], ['grid', 'Grade', 'Cards em linhas e colunas, todos visíveis.']].map(function (x) {
        var rid = 'lf-' + x[0], r = h('input', { type: 'radio', name: 'lookfmt', id: rid, class: 'sr-only', checked: cur.layout === x[0] });
        r.addEventListener('change', function () { cur.layout = x[0]; chR(); });
        return h('span', {}, [r, h('label', { for: rid, class: 'look-fmt', title: x[2] }, [thumb(x[0]), h('b', { text: x[1] }), h('small', { text: x[2] })])]);
      }));
      var bgBox = h('div', { class: 'bg-swatches', role: 'radiogroup', 'aria-label': 'Fundo da prateleira' });
      [['none', 'Sem fundo'], ['panel', 'Grafite'], ['deep', 'Escuro com brilho'], ['stage', 'Claro'], ['brand', 'Amarelo da marca']].forEach(function (o) {
        var rid = 'lbg-' + o[0], r = h('input', { type: 'radio', name: 'lbg', id: rid, checked: cur.background === o[0], class: 'sr-only' });
        r.addEventListener('change', function () { cur.background = o[0]; ch(); });
        bgBox.append(r, h('label', { for: rid, class: 'bgs bgs-' + o[0] }, [h('i'), h('span', { text: o[1] })]));
      });
      var reset = look ? h('button', { type: 'button', class: 'btn ghost small', onclick: function () {
        var i = materializeCatalog(), cc = w.sections[i].payload.components[0];
        cc.looks = (cc.looks || []).filter(function (l) { return l.cat !== cat.id; }); sel = i; changed(true); drawPanel();
        toast('“' + cat.name + '” voltou à aparência padrão.', null, { label: 'Desfazer', run: function () { history(-1); } });
      } }, [svg('undo'), 'Voltar à aparência padrão']) : null;
      var body = h('div', { class: 've-body' }, [
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Formato' }), fmt]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Fundos' }), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo da prateleira' }), bgBox]),
          h('details', { class: 'opt-more' + (cur.photoBg ? ' has-value' : ''), open: !!cur.photoBg }, [h('summary', { text: 'Fundo das fotos nesta prateleira' + (cur.photoBg ? ' (personalizado)' : '') }),
            stagePicker(cur.photoBg || null, function (v) { cur.photoBg = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; ch(); }, { inherit: true, label: 'Fundo das fotos nesta prateleira' })]),
          photoForm(cur, function () { return info.pub.filter(function (p) { return p.cat === cat.id; }).map(function (p) { return p.id; }); }, ch)]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Texto e preço' }),
          fText(cur, 'subtitle', 'Linha de apoio (opcional)', { max: 240, placeholder: 'Ex.: Lacrados com nota fiscal e garantia' }, ch),
          fSelect(cur, 'priceDisplay', 'Preço nos cartões', [['auto', 'Preço e oferta (padrão)'], ['current', 'Só o preço atual'], ['from', '“A partir de”'], ['consult', '“Consultar preço”'], ['hide', 'Sem preço']], ch, 'Só muda a apresentação aqui. Preço que é privado continua privado.')]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Espaçamento, largura e alinhamento' }),
          fSegment(cur, 'spacing', 'Espaçamento', [['compact', 'Compacto'], ['normal', 'Normal'], ['airy', 'Amplo']], ch),
          fSegment(cur, 'width', 'Largura', [['contained', 'Padrão'], ['wide', 'Larga']], ch),
          fSegment(cur, 'align', 'Alinhamento do título', [['start', 'Esquerda'], ['center', 'Centro']], ch)]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Animação' }), fSelect(cur, 'animation', 'Ao aparecer na tela', [['none', 'Sem animação'], ['fade', 'Surgir'], ['rise', 'Subir suavemente']], ch)]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Produtos' }), h('p', { class: 'hint', text: n + (n === 1 ? ' produto publicado' : ' produtos publicados') + ' · ' + SORTS.filter(function (o) { return o[0] === (srt ? srt.mode : ''); })[0][1].toLowerCase() + '. Entram e saem sozinhos: produto novo nesta categoria aparece aqui com esta aparência.' }),
          h('button', { type: 'button', class: 'btn ghost small', onclick: function () { openCat = cat.id; panelMode = 'catalog'; tab = 'conteudo'; drawPanel(); refreshPreview(); } }, [svg('down'), 'Ordem dos produtos e das categorias'])]),
        reset]);
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { catRow = ''; openCatalog(); } }, [svg('left'), CATALOG]),
        h('h2', { text: cat.name }), h('p', {}, [h('span', { class: 'pill req-pill', text: 'Prateleira automática' }), look ? h('span', { class: 'pill', text: 'Aparência própria' }) : null]),
        h('p', { class: 'muted', text: 'Gerada pelo catálogo completo com os produtos publicados desta categoria. Aqui muda só a aparência dela; as outras categorias continuam como estão.' })]), body);
    }
    /* ----- Fotos dos produtos: fundo dos cards, prateleiras, galeria e (opcional) carrossel do topo ----- */
    /* ===== Central de identidade visual (nível global da herança) =====
       Original do Acanto Tech → identidade global → componente → elemento. Cada valor aqui é opcional: vazio =
       original. Fica no rascunho da página (prévia ao vivo, publicar, descartar) como o resto do editor. Temas e
       campanhas são uma biblioteca à parte (/api/admin/themes), gravada na hora; aplicar um tema só muda o rascunho. */
    var ORIGINAL_COLORS = { primary: '#f7d046', primaryInk: '#1a1500', secondary: '#3d3d43', accent: '#f7d046', bg: '#0b0b0d', bg2: '#0e0e10', card: '#161618', text: '#f5f5f7', text2: '#c7c7cc',
      heading: '#f5f5f7', link: '#f5f5f7', price: '#f5f5f7', discount: '#f7d046', badge: '#f7d046', badgeInk: '#1a1500', border: '#2a2a2e', divider: '#2a2a2e', icon: '#f5f5f7',
      btn: '#f7d046', btnInk: '#1a1500', btn2: '#3d3d43', btn2Ink: '#f5f5f7', hover: '#f7d046', focus: '#f7d046', success: '#25d366', error: '#ff6b5e', warning: '#f7d046', info: '#64a8ff',
      headerBg: '#0b0b0d', headerText: '#f5f5f7', footerBg: '#0e0e10', footerText: '#8e8e93' };
    var COLOR_GROUPS = [
      ['Marca', [['primary', 'Cor primária (marca)'], ['primaryInk', 'Texto sobre a primária'], ['secondary', 'Cor secundária (chips, contornos)'], ['accent', 'Cor de destaque (etiquetas)']]],
      ['Fundos', [['bg', 'Fundo principal do site'], ['bg2', 'Fundo secundário'], ['card', 'Fundo dos cards e painéis']]],
      ['Textos', [['text', 'Texto principal'], ['text2', 'Texto secundário'], ['heading', 'Títulos'], ['link', 'Links']]],
      ['Comércio', [['price', 'Preços'], ['discount', 'Descontos'], ['badge', 'Selos promocionais'], ['badgeInk', 'Texto dos selos']]],
      ['Linhas e ícones', [['border', 'Bordas'], ['divider', 'Divisores'], ['icon', 'Ícones']]],
      ['Estados', [['hover', 'Passar o mouse'], ['focus', 'Foco do teclado'], ['success', 'Sucesso'], ['error', 'Erro'], ['warning', 'Alerta'], ['info', 'Informação']]]];
    var TYPE_DEFAULT = { body: 'system', heading: 'inherit', subheading: 'inherit', price: 'inherit', button: 'inherit', menu: 'inherit', description: 'inherit', baseSize: 16, bodyWeight: '400', headWeight: 'inherit', tracking: 0, leading: 150, headCase: 'inherit' };
    var SHAPE_ORIGINAL = { radiusCard: 20, radiusButton: 40, border: 1, shadow: 'none', cardPad: 22, sectionGap: 72, maxWidth: 1180, productGap: 18, buttonHeight: 44, buttonStyle: 'solid', iconSize: 100, transition: 100, headerBlur: true };
    // Pontos de partida prontos (não ficam gravados até você salvar ou aplicar).
    var PRESET_THEMES = [
      ['Tema claro', { colors: { bg: '#f5f5f7', bg2: '#ececf0', card: '#ffffff', text: '#111114', text2: '#4a4a52', border: '#d9d9de', headerBg: '#f5f5f7', headerText: '#111114', footerBg: '#ececf0', footerText: '#4a4a52', primary: '#111114', primaryInk: '#ffffff', btn: '#111114', btnInk: '#ffffff', btn2Ink: '#111114', btn2: '#c4c4cc', link: '#111114', price: '#111114' } }],
      ['Tema escuro', { colors: { bg: '#050506', bg2: '#0a0a0c', card: '#121214', border: '#232327' } }],
      ['Black Friday', { colors: { bg: '#000000', bg2: '#070707', card: '#111111', primary: '#ff3b30', primaryInk: '#ffffff', btn: '#ff3b30', btnInk: '#ffffff', badge: '#ff3b30', badgeInk: '#ffffff', discount: '#ff453a', price: '#ffffff', accent: '#ff3b30' }, type: { heading: 'bebas-neue', headCase: 'upper' } }],
      ['Natal', { colors: { primary: '#d4af37', primaryInk: '#1a1200', bg: '#0b1410', bg2: '#0e1913', card: '#14211a', accent: '#e05a4f', badge: '#c62f2f', badgeInk: '#ffffff', discount: '#e05a4f' }, type: { heading: 'playfair-display' } }],
      ['Queima de estoque', { colors: { primary: '#ff9500', primaryInk: '#1a0d00', btn: '#ff9500', btnInk: '#1a0d00', badge: '#ff9500', badgeInk: '#1a0d00', discount: '#ff9f0a', accent: '#ff9500' }, type: { heading: 'oswald', headCase: 'upper' } }]];
    function emptyIdentity() { return { colors: {}, type: clone(TYPE_DEFAULT), shape: {} }; }
    function normIdentity(x) { var o = emptyIdentity(); if (x) { Object.assign(o.colors, x.colors || {}); Object.assign(o.type, x.type || {}); Object.assign(o.shape, x.shape || {}); } return o; }
    function isOriginal(x) { var n = normIdentity(x); return !Object.keys(n.colors).length && !Object.keys(n.shape).length && JSON.stringify(n.type) === JSON.stringify(TYPE_DEFAULT); }
    function lum(hex) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
    var themesCache = null, idTab = 'cores';
    async function loadThemes() { try { themesCache = await api('/api/admin/themes'); } catch (e) { themesCache = { themes: [], schedules: [], prev: null, published: null }; } return themesCache; }
    async function saveThemes(next, msg) { try { themesCache = Object.assign({}, themesCache, await api('/api/admin/themes', { themes: next.themes, schedules: next.schedules })); if (msg) toast(msg); drawPanel(); } catch (e) { /* toast já exibido */ } }
    function drawIdentity() {
      var I = normIdentity(pageSettings().identity), published = liveSettings.identity || null;
      var save = function () { setPage('identity', isOriginal(I) ? null : clone(I)); refreshPreview(); };
      var redraw = function () { save(); drawPanel(); };
      var mark = function (on) { return on ? h('span', { class: 'pill id-custom', text: 'Personalizado' }) : h('span', { class: 'pill id-inh', text: 'Original' }); };
      function colorRow(k, label) {
        var cur = I.colors[k], val = cur || ORIGINAL_COLORS[k];
        var pick = h('input', { type: 'color', value: val, 'aria-label': label });
        var hex = h('input', { type: 'text', value: cur || '', placeholder: ORIGINAL_COLORS[k], maxlength: '7', class: 'hex-in', 'aria-label': label + ' (código HEX)', spellcheck: 'false' });
        var set = function (v) { if (/^#[0-9a-fA-F]{6}$/.test(v)) { I.colors[k] = v.toLowerCase(); save(); row.querySelector('.pill').replaceWith(mark(true)); } };
        pick.addEventListener('input', function () { hex.value = pick.value; set(pick.value); });
        hex.addEventListener('change', function () { var v = hex.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (/^#[0-9a-fA-F]{6}$/.test(v)) { pick.value = v; set(v); } else { toast('Use o formato #RRGGBB (ex.: #F7D046).', 'warn'); hex.value = I.colors[k] || ''; } });
        var row = h('div', { class: 'id-color' }, [h('span', { class: 'id-label', text: label }), pick, hex, mark(!!cur),
          cur ? h('button', { type: 'button', class: 'link-btn', text: 'Restaurar', 'aria-label': 'Restaurar ' + label, onclick: function () { delete I.colors[k]; redraw(); } }) : h('span')]);
        return row;
      }
      function warnings() {
        var c = function (k) { return I.colors[k] || ORIGINAL_COLORS[k]; }, out = [];
        [['text', 'bg', 'Texto principal sobre o fundo'], ['text2', 'bg', 'Texto secundário sobre o fundo'], ['text', 'card', 'Texto sobre os cards'], ['btnInk', 'btn', 'Texto dos botões'], ['primaryInk', 'primary', 'Texto sobre a cor primária'], ['badgeInk', 'badge', 'Texto dos selos'], ['headerText', 'headerBg', 'Cabeçalho'], ['footerText', 'footerBg', 'Rodapé']]
          .forEach(function (p) { var r = contrast(c(p[0]), c(p[1])); if (r < 4.5) out.push(p[2] + ': contraste ' + r.toFixed(1) + ':1 (mínimo recomendado 4,5:1)'); });
        return out.length ? h('div', { class: 've-notice warn', role: 'status' }, [h('b', { text: 'Atenção à leitura' }), h('ul', {}, out.map(function (x) { return h('li', { text: x }); }))]) : h('p', { class: 'hint ok-contrast', text: 'Contraste dos textos dentro do recomendado (4,5:1 ou mais).' });
      }
      function fontRole(k, label) {
        var opts = (k === 'body' ? [] : [['inherit', 'Igual à fonte principal']]).concat(FONT_LIB.map(function (f) { return [f[0], f[1]]; }));
        var eff = I.type[k] === 'inherit' ? I.type.body : I.type[k];
        return h('div', { class: 'ty-role' }, [h('div', { class: 'id-head-row' }, [fSelect(I.type, k, label, opts, redraw), mark(I.type[k] !== TYPE_DEFAULT[k])]),
          h('p', { class: 'ty-sample' + (eff && eff !== 'system' ? ' ff-' + eff : ''), text: k === 'price' ? 'R$ 7.499,00 · 12x sem juros' : k === 'button' ? 'Negociar no WhatsApp' : 'Ação, câmera e coração: É você.' })]);
      }
      function shapeRange(k, label, min, max, step, unit, hint) {
        var on = I.shape[k] !== undefined, o = { v: on ? I.shape[k] : SHAPE_ORIGINAL[k] };
        var out = h('output', { text: o.v + unit }), inp = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(o.v), 'aria-label': label });
        inp.addEventListener('input', function () { I.shape[k] = +inp.value; out.textContent = inp.value + unit; save(); });
        inp.addEventListener('change', function () { drawPanel(); });
        return fld(label, h('div', { class: 'range-row inh' }, [inp, out, h('span', { class: 'id-head-row' }, [mark(on), on ? h('button', { type: 'button', class: 'link-btn', text: 'Restaurar', onclick: function () { delete I.shape[k]; redraw(); } }) : ''])]), hint);
      }
      function shapeSelect(k, label, opts) {
        var o = { v: I.shape[k] !== undefined ? String(I.shape[k]) : '' };
        return h('div', { class: 'id-head-row' }, [fSelect(o, 'v', label, [['', 'Original']].concat(opts), function () { if (o.v === '') delete I.shape[k]; else I.shape[k] = o.v === 'true' ? true : o.v === 'false' ? false : o.v; redraw(); }), mark(I.shape[k] !== undefined)]);
      }
      var TABS = [['cores', 'Paleta de cores'], ['tipo', 'Tipografia'], ['botoes', 'Botões'], ['cards', 'Cards e prateleiras'], ['imagens', 'Imagens'], ['bordas', 'Bordas e sombras'], ['espacos', 'Espaçamentos'], ['cabecalho', 'Cabeçalho'], ['rodape', 'Rodapé'], ['anim', 'Animações'], ['temas', 'Temas salvos']];
      var nav = h('div', { class: 'id-tabs', role: 'tablist', 'aria-label': 'Categorias da identidade visual' }, TABS.map(function (t) {
        return h('button', { type: 'button', role: 'tab', 'aria-selected': String(idTab === t[0]), class: idTab === t[0] ? 'on' : '', text: t[1], onclick: function () { idTab = t[0]; drawPanel(); } });
      }));
      var cmp = h('button', { type: 'button', class: 'btn ghost small', 'aria-pressed': String(!!(identityView && identityView.kind === 'published')), text: identityView && identityView.kind === 'published' ? 'Voltar ao rascunho' : 'Comparar com a publicada',
        onclick: function () { identityView = identityView && identityView.kind === 'published' ? null : { kind: 'published', value: published }; refreshPreview(); drawPanel(); } });
      var viewNote = identityView ? h('div', { class: 've-notice', role: 'status' }, [h('b', { text: identityView.kind === 'published' ? 'A prévia mostra a aparência PUBLICADA.' : 'A prévia mostra o tema “' + identityView.name + '”.' }),
        h('p', { class: 'muted small', text: 'Nada foi alterado. O rascunho continua como estava.' }), h('button', { type: 'button', class: 'btn ghost small', text: 'Voltar ao rascunho', onclick: function () { identityView = null; refreshPreview(); drawPanel(); } })]) : null;
      var body = h('div', { class: 've-body' });
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { identityView = null; refreshPreview(); panelMode = 'page'; drawPanel(); } }, [svg('left'), 'Página']), h('h2', { text: 'Identidade visual' }),
          h('p', { class: 'muted', text: 'A aparência da loja inteira. O que você personalizou em um item continua valendo nele. As mudanças ficam no rascunho até você publicar.' }),
          h('div', { class: 'row-actions' }, [cmp, isOriginal(I) ? '' : h('button', { type: 'button', class: 'link-btn', text: 'Restaurar a identidade original', onclick: async function () { if (await A.confirmDialog('Voltar à identidade original do Acanto Tech?', 'Cores, fontes e medidas voltam ao original no rascunho. Personalizações dos itens continuam. Nada muda na loja até publicar.', 'Restaurar')) { I = emptyIdentity(); redraw(); } } })])]),
        nav, viewNote || '', body);
      if (idTab === 'cores') {
        COLOR_GROUPS.forEach(function (g, gi) { body.append(h('details', { class: 'opt-more', open: gi < 2 }, [h('summary', { text: g[0] + (g[1].some(function (x) { return I.colors[x[0]]; }) ? ' · personalizado' : '') })].concat(g[1].map(function (x) { return colorRow(x[0], x[1]); })))); });
        body.append(warnings());
      } else if (idTab === 'tipo') {
        body.append(fontRole('body', 'Fonte principal (textos)'), fontRole('heading', 'Títulos'), fontRole('subheading', 'Subtítulos'), fontRole('description', 'Descrições'), fontRole('price', 'Preços'), fontRole('button', 'Botões'), fontRole('menu', 'Menus'),
          h('details', { class: 'opt-more', open: true }, [h('summary', { text: 'Medidas' }), fRange(I.type, 'baseSize', 'Tamanho base do texto', 14, 19, 1, ' px', save),
            h('div', { class: 'grid2' }, [fSelect(I.type, 'bodyWeight', 'Peso do texto', [['300', 'Leve'], ['400', 'Regular'], ['500', 'Médio']], save), fSelect(I.type, 'headWeight', 'Peso dos títulos', [['inherit', 'O de cada componente'], ['500', 'Médio'], ['600', 'Seminegrito'], ['700', 'Negrito'], ['800', 'Extra negrito'], ['900', 'Black']], save)]),
            fSelect(I.type, 'headCase', 'Letras dos títulos', [['inherit', 'O de cada componente'], ['none', 'Como escrito'], ['upper', 'MAIÚSCULAS'], ['capitalize', 'Iniciais Maiúsculas']], save),
            fRange(I.type, 'tracking', 'Espaço entre letras dos títulos', -6, 12, 1, '', save), fRange(I.type, 'leading', 'Altura das linhas do texto', 130, 190, 5, '%', save)]),
          h('p', { class: 'hint', text: 'Fontes do próprio site (nenhum serviço externo), com todos os acentos do português. O visitante só baixa as fontes em uso.' }),
          h('button', { type: 'button', class: 'link-btn', text: 'Restaurar a tipografia original', onclick: function () { I.type = clone(TYPE_DEFAULT); redraw(); } }));
      } else if (idTab === 'botoes') {
        body.append(colorRow('btn', 'Botão principal: fundo'), colorRow('btnInk', 'Botão principal: texto'), colorRow('btn2', 'Botão secundário: contorno'), colorRow('btn2Ink', 'Botão secundário: texto'),
          shapeSelect('buttonStyle', 'Estilo dos botões', [['solid', 'Preenchido'], ['outline', 'Contornado'], ['soft', 'Suave']]),
          shapeRange('radiusButton', 'Arredondamento dos botões', 0, 40, 2, ' px', '40 = pílula (original).'), shapeRange('buttonHeight', 'Altura dos botões', 36, 60, 2, ' px'));
      } else if (idTab === 'cards') {
        body.append(colorRow('card', 'Fundo dos cards e painéis'), shapeRange('radiusCard', 'Arredondamento dos cards e fotos', 0, 32, 2, ' px'), shapeRange('cardPad', 'Espaçamento interno dos blocos', 0, 32, 2, ' px'),
          shapeRange('productGap', 'Distância entre produtos', 8, 40, 2, ' px'), colorRow('price', 'Preços'), colorRow('badge', 'Selos'));
      } else if (idTab === 'imagens') {
        var ps = Object.assign({ style: 'graphite', c1: '#2a2a30', c2: '#0d0d10', hero: false }, pageSettings().photoStage || {});
        body.append(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo padrão das fotos dos produtos' }), stagePicker(ps, function (v) { if (v) { ps.style = v.style; ps.c1 = v.c1; ps.c2 = v.c2; } setPage('photoStage', { style: ps.style, c1: ps.c1, c2: ps.c2, hero: !!ps.hero }); refreshPreview(); }, { label: 'Fundo padrão das fotos' })]),
          h('p', { class: 'hint', text: 'É o mesmo fundo de “Fotos dos produtos”. Cada prateleira e o Bento podem ter o seu.' }), shapeRange('radiusCard', 'Arredondamento das fotos e cards', 0, 32, 2, ' px'), shapeRange('iconSize', 'Tamanho dos ícones', 80, 140, 5, '%'), colorRow('icon', 'Cor dos ícones'));
      } else if (idTab === 'bordas') {
        body.append(shapeRange('border', 'Espessura das bordas', 0, 3, 1, ' px'), shapeSelect('shadow', 'Intensidade das sombras', [['none', 'Sem sombra'], ['soft', 'Suave'], ['medium', 'Média'], ['strong', 'Forte']]), colorRow('border', 'Cor das bordas'), colorRow('divider', 'Divisores'));
      } else if (idTab === 'espacos') {
        body.append(shapeRange('sectionGap', 'Espaço entre seções', 24, 160, 4, ' px', 'No celular fica 30% menor.'), shapeRange('maxWidth', 'Largura máxima do conteúdo', 960, 1600, 20, ' px'), shapeRange('productGap', 'Distância entre produtos', 8, 40, 2, ' px'), shapeRange('cardPad', 'Espaçamento interno dos blocos', 0, 32, 2, ' px'));
      } else if (idTab === 'cabecalho') {
        body.append(colorRow('headerBg', 'Fundo do cabeçalho'), colorRow('headerText', 'Texto e ícones do cabeçalho'), shapeSelect('headerBlur', 'Desfoque atrás do cabeçalho', [['true', 'Com desfoque'], ['false', 'Sem desfoque']]), fontRole('menu', 'Fonte dos menus'));
      } else if (idTab === 'rodape') {
        body.append(colorRow('footerBg', 'Fundo do rodapé'), colorRow('footerText', 'Texto do rodapé'), h('p', { class: 'hint', text: 'Conteúdo do rodapé (links, dados da loja) continua em “Rodapé”, na página.' }));
      } else if (idTab === 'anim') {
        var mo = { v: pageSettings().motion || 'fluid' };
        body.append(fSelect(mo, 'v', 'Intensidade das animações da loja', [['off', 'Sem animação'], ['subtle', 'Sutil'], ['fluid', 'Fluida (original)'], ['cinematic', 'Cinematográfica']], function () { setPage('motion', mo.v); refreshPreview(); }),
          shapeRange('transition', 'Duração das transições', 0, 200, 10, '%', '100% = original; 0 = instantâneo. Quem pede menos movimento no sistema vê tudo parado.'));
      } else if (idTab === 'temas') drawThemes(body, I, redraw);
    }
    function drawThemes(body, I, redraw) {
      if (!themesCache) { body.append(h('p', { class: 'muted', text: 'Carregando temas…' })); loadThemes().then(function () { if (panelMode === 'identity') drawPanel(); }); return; }
      var T = { themes: clone(themesCache.themes), schedules: clone(themesCache.schedules) }, published = liveSettings.identity || null;
      var now = Date.now(), uidT = function () { return 'th' + Math.random().toString(36).slice(2, 10); };
      var inUse = function (id) { return T.schedules.some(function (x) { return x.themeId === id && Date.parse(x.endsAt) > now; }); };
      var isActive = function (th) { return JSON.stringify(normIdentity(th.identity)) === JSON.stringify(normIdentity(published)); };
      var name = { v: '' };
      body.append(h('p', { class: 'muted', text: 'Temas guardam só a aparência (cores, fontes, medidas). Produtos, seções e campanhas não são copiados. Aplicar leva o tema para o rascunho; publicar põe na loja.' }),
        h('div', { class: 'id-head-row' }, [fText(name, 'v', 'Salvar a identidade do rascunho como tema', { max: 60, placeholder: 'Ex.: Identidade 2027' }, function () {}),
          h('button', { type: 'button', class: 'btn small', text: 'Salvar tema', onclick: function () { var n = (name.v || '').trim(); if (!n) return toast('Dê um nome ao tema.', 'warn'); T.themes.push({ id: uidT(), name: n, identity: normIdentity(I), createdAt: new Date().toISOString() }); saveThemes(T, 'Tema “' + n + '” salvo.'); } })]));
      var list = h('div', { class: 'id-themes' });
      if (!T.themes.length) list.append(h('p', { class: 'hint', text: 'Nenhum tema salvo ainda. Comece por um modelo abaixo ou salve a identidade atual.' }));
      T.themes.forEach(function (th, i) {
        var nm = { v: th.name }, active = isActive(th), busy = inUse(th.id);
        list.append(h('div', { class: 'id-theme' + (active ? ' on' : '') }, [h('div', { class: 'id-swatches', 'aria-hidden': 'true' }, ['bg', 'card', 'primary', 'text'].map(function (k) { return h('i', { style: 'background:' + ((th.identity.colors || {})[k] || ORIGINAL_COLORS[k]) }); })),
          h('div', { class: 'id-theme-main' }, [h('b', { text: th.name }), h('small', { class: 'muted', text: (active ? 'Publicado agora · ' : '') + (busy ? 'Em campanha · ' : '') + 'criado em ' + A.when(th.createdAt) })]),
          h('div', { class: 'row-actions' }, [
            h('button', { type: 'button', class: 'btn ghost small', text: 'Pré-visualizar', onclick: function () { identityView = { kind: 'theme', name: th.name, value: normIdentity(th.identity) }; refreshPreview(); drawPanel(); } }),
            h('button', { type: 'button', class: 'btn ghost small', text: 'Aplicar', onclick: function () { var n = normIdentity(th.identity); Object.keys(n).forEach(function (k) { I[k] = n[k]; }); identityView = null; redraw(); toast('Tema “' + th.name + '” no rascunho. Publique para valer na loja.'); } }),
            h('button', { type: 'button', class: 'btn ghost small', text: 'Atualizar com o rascunho', title: 'Grava a identidade do rascunho neste tema', onclick: function () { T.themes[i].identity = normIdentity(I); saveThemes(T, 'Tema atualizado.'); } }),
            h('button', { type: 'button', class: 'btn ghost small', text: 'Duplicar', onclick: function () { var c = clone(th); c.id = uidT(); c.name = (th.name + ' (cópia)').slice(0, 60); c.createdAt = new Date().toISOString(); T.themes.splice(i + 1, 0, c); saveThemes(T, 'Tema duplicado.'); } }),
            h('details', { class: 'id-rename' }, [h('summary', { text: 'Renomear' }), fText(nm, 'v', 'Novo nome', { max: 60 }, function () {}), h('button', { type: 'button', class: 'btn small', text: 'Salvar nome', onclick: function () { var n = (nm.v || '').trim(); if (!n) return; T.themes[i].name = n; saveThemes(T, 'Nome salvo.'); } })]),
            h('button', { type: 'button', class: 'btn ghost small danger-text', text: 'Excluir', disabled: active || busy, title: active ? 'Tema publicado agora não pode ser excluído' : busy ? 'Tema usado por uma campanha' : '', onclick: async function () { if (await A.confirmDialog('Excluir o tema “' + th.name + '”?', 'A loja não muda. Não dá para desfazer.', 'Excluir', true)) { T.themes.splice(i, 1); saveThemes(T, 'Tema excluído.'); } } })])]));
      });
      body.append(list, h('details', { class: 'opt-more' }, [h('summary', { text: 'Começar de um modelo' })].concat(PRESET_THEMES.map(function (pr) {
        return h('div', { class: 'id-head-row' }, [h('b', { text: pr[0] }), h('button', { type: 'button', class: 'btn ghost small', text: 'Pré-visualizar', onclick: function () { identityView = { kind: 'theme', name: pr[0], value: normIdentity(pr[1]) }; refreshPreview(); drawPanel(); } }),
          h('button', { type: 'button', class: 'btn ghost small', text: 'Salvar como tema', onclick: function () { if (T.themes.some(function (x) { return x.name.toLowerCase() === pr[0].toLowerCase(); })) return toast('Já existe um tema com esse nome.', 'warn'); T.themes.push({ id: uidT(), name: pr[0], identity: normIdentity(pr[1]), createdAt: new Date().toISOString() }); saveThemes(T, 'Tema “' + pr[0] + '” salvo.'); } })]);
      }))));
      // Restaurar a publicada anterior (guardada pelo servidor ao publicar)
      if (themesCache.prev) body.append(h('div', { class: 'id-head-row' }, [h('button', { type: 'button', class: 'btn ghost small', text: 'Trazer a aparência publicada anterior para o rascunho', onclick: function () { var n = normIdentity(themesCache.prev); Object.keys(n).forEach(function (k) { I[k] = n[k]; }); redraw(); toast('A aparência anterior está no rascunho. Publique para voltar a ela.'); } })]));
      // Campanhas
      var camp = h('details', { class: 'opt-more', open: !!T.schedules.length }, [h('summary', { text: 'Campanhas com tema programado' + (T.schedules.length ? ' · ' + T.schedules.length : '') }),
        h('p', { class: 'hint', text: 'No período, a loja usa o tema. Ao terminar, volta sozinha para a identidade publicada, sem perder nada.' })]);
      T.schedules.forEach(function (sc, i) {
        var th = T.themes.filter(function (x) { return x.id === sc.themeId; })[0], live = Date.parse(sc.startsAt) <= now && now < Date.parse(sc.endsAt);
        camp.append(h('div', { class: 'id-theme' + (live ? ' on' : '') }, [h('div', { class: 'id-theme-main' }, [h('b', { text: (sc.name || 'Campanha') + ' · ' + (th ? th.name : 'tema removido') }), h('small', { class: 'muted', text: (live ? 'No ar agora · ' : '') + A.when(sc.startsAt) + ' até ' + A.when(sc.endsAt) })]),
          h('button', { type: 'button', class: 'btn ghost small', text: 'Remover', onclick: function () { T.schedules.splice(i, 1); saveThemes(T, 'Campanha removida.'); } })]));
      });
      if (T.themes.length) {
        var ns = { themeId: T.themes[0].id, name: '', startsAt: null, endsAt: null };
        camp.append(h('div', { class: 'stack' }, [fSelect(ns, 'themeId', 'Tema', T.themes.map(function (x) { return [x.id, x.name]; }), function () {}), fText(ns, 'name', 'Nome da campanha', { max: 80, placeholder: 'Ex.: Black Friday 2027' }, function () {}),
          h('div', { class: 'grid2' }, [fDate(ns, 'startsAt', 'Começa em', function () {}), fDate(ns, 'endsAt', 'Termina em', function () {})]),
          h('button', { type: 'button', class: 'btn small', text: 'Programar campanha', onclick: function () { if (!ns.startsAt || !ns.endsAt) return toast('Escolha início e término.', 'warn'); if (ns.startsAt >= ns.endsAt) return toast('O término precisa ser depois do início.', 'warn'); T.schedules.push({ id: uidT(), themeId: ns.themeId, name: ns.name || '', startsAt: ns.startsAt, endsAt: ns.endsAt }); saveThemes(T, 'Campanha programada.'); } })]));
      }
      body.append(camp);
    }
    function drawPhotos() {
      var st = pageSettings(), cfg = Object.assign({ style: 'graphite', c1: '#2a2a30', c2: '#0d0d10', hero: false }, st.photoStage || {});
      var save = function () { setPage('photoStage', { style: cfg.style, c1: cfg.c1, c2: cfg.c2, hero: !!cfg.hero }); refreshPreview(); };
      var heroT = A.toggle('Usar também no carrossel do topo', !!cfg.hero, 'A foto do produto ganha o mesmo fundo, em um quadro arredondado. Desligado, o produto recortado flutua sobre o brilho do slide.');
      heroT.input.addEventListener('change', function () { cfg.hero = heroT.input.checked; save(); });
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { panelMode = 'page'; drawPanel(); } }, [svg('left'), 'Página']), h('h2', { text: 'Fotos dos produtos' }),
        h('p', { class: 'muted', text: 'Fundo atrás das fotos nos cards, prateleiras, destaques e na galeria do produto. Vale para a loja toda quando você publicar; cada prateleira pode ter o seu.' })]),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Fundo' }), stagePicker(cfg, function (v) { cfg = Object.assign(cfg, v); save(); })]),
        h('section', { class: 'wiz-sec' }, [heroT.el]),
        h('p', { class: 'hint', text: 'Funciona melhor com fotos sem fundo (PNG/WebP recortados ou tratados em “Fotos e vídeos › Remover fundo”). Fotos com fundo próprio continuam com o fundo delas.' }),
        productPageEditor());
    }
    /* Página do produto: herdar a prateleira de origem, fundo global da página de produtos e fundo por produto.
       Reaproveita o mesmo seletor de fundo das prateleiras; nada novo é gravado no produto. */
    function productPageEditor() {
      var cur = pageSettings().productPage, pp = cur ? clone(cur) : { mode: 'inherit', stage: null, items: [] };
      var box = h('section', { class: 'wiz-sec pp-sec' }), seen = '';
      function save() { var v = { mode: pp.mode, stage: pp.stage, items: pp.items }; setPage('productPage', v.mode === 'inherit' && !v.stage && !v.items.length ? null : clone(v)); refreshPreview(); }
      function show(id) { if (id && id !== seen) { seen = id; pv.send({ type: 'acanto-open', id: id }); } }
      function draw() {
        var m = { v: pp.mode };
        box.replaceChildren(h('h3', { text: 'Página do produto' }),
          h('p', { class: 'muted small', text: 'Só o espaço das fotos (foto grande e miniaturas) muda; o resto da página continua igual.' }),
          fSegment(m, 'v', 'Quando o cliente abre um produto', [['inherit', 'Herdar da prateleira de origem'], ['global', 'Usar a configuração da página de produtos']], function () { pp.mode = m.v; save(); draw(); }),
          h('p', { class: 'hint', text: pp.mode === 'inherit' ? 'Vindo de uma prateleira com fundo ou fotos próprios, o produto aparece do mesmo jeito (fundo, tratamento e versão da foto). Pelo Google, link compartilhado ou favoritos vale o fundo do produto ou o da página de produtos.' : 'O produto aparece sempre com o fundo da página de produtos (ou o fundo próprio dele), venha de onde vier.' }),
          h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo da página de produtos' }), stagePicker(pp.stage, function (v) { pp.stage = v ? { style: v.style, c1: v.c1, c2: v.c2 } : null; save(); }, { inherit: true, label: 'Fundo da página de produtos' })]));
        var list = h('div', { class: 'items' });
        pp.items.forEach(function (it, i) {
          var p = data.products.filter(function (x) { return x.id === it.id; })[0];
          var al = A.toggle('Usar sempre, mesmo vindo de uma prateleira', !!it.always);
          al.input.addEventListener('change', function () { it.always = al.input.checked; save(); });
          list.append(h('fieldset', { class: 'item' }, [h('legend', { text: p ? p.name : it.id + ' (não encontrado)' }),
            stagePicker(it.stage, function (v) { if (v) it.stage = { style: v.style, c1: v.c1, c2: v.c2 }; save(); show(it.id); }, { label: 'Fundo de ' + (p ? p.name : it.id) }), al.el,
            h('div', { class: 'item-ctl' }, [p ? h('button', { type: 'button', class: 'link-btn', text: 'Ver na prévia', onclick: function () { seen = ''; show(it.id); } }) : null,
              iconBtn('close', 'Remover o fundo individual de ' + (p ? p.name : it.id), function () { pp.items.splice(i, 1); save(); draw(); })])]));
        });
        var add = { id: '' }, free = data.products.filter(function (p) { return !p.archivedAt && !pp.items.some(function (x) { return x.id === p.id; }); });
        if (pp.items.length < 300) list.append(fSelect(add, 'id', 'Personalizar o fundo de um produto', [['', 'Escolha um produto…']].concat(free.map(function (p) { return [p.id, p.name]; })),
          function () { if (!add.id) return; pp.items.push({ id: add.id, stage: { style: 'glow', c1: '#2a2a30', c2: '#0d0d10' }, always: false }); save(); draw(); show(add.id); }));
        box.append(h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo individual por produto' }), list]),
          h('p', { class: 'hint', text: 'O fundo individual vale quando o cliente chega direto (Google, link, favoritos) ou, ligado “sempre”, em qualquer caminho.' }),
          h('button', { type: 'button', class: 'btn ghost small', text: 'Voltar a prévia para o início', onclick: function () { seen = ''; pv.send({ type: 'acanto-open', id: '' }); } }));
      }
      draw(); return box;
    }
    /* ----- Topo da loja: título, descrição, abertura, movimento e navegação rápida ----- */
    function drawHero() {
      var st = pageSettings(), ch = function () {};
      var head = h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { panelMode = 'page'; drawPanel(); } }, [svg('left'), 'Página']), h('h2', { text: 'Topo da loja' }),
        h('p', { class: 'muted', text: 'O que o cliente vê primeiro. Vale para a loja toda quando você publicar.' })]);
      var title = h('input', { value: st.headline || '', maxlength: '140', placeholder: 'Seu próximo nível de tecnologia começa aqui.' });
      title.addEventListener('input', function () { setPage('headline', title.value); });
      var desc = h('textarea', { rows: '3', maxlength: '280', placeholder: 'Ex.: Tecnologia de várias marcas, lacrada e seminova, com nota fiscal e atendimento pelo WhatsApp.' }); desc.value = st.description || '';
      desc.addEventListener('input', function () { setPage('description', desc.value); });
      var intro = A.toggle('Abertura no primeiro acesso', !(st.intro && st.intro.enabled === false), 'O aparelho 3D gira por menos de 2 segundos na primeira visita e não volta mais. O cliente pode pular.');
      intro.input.addEventListener('change', function () { setPage('intro', { enabled: intro.input.checked }); });
      var play = h('button', { type: 'button', class: 'btn ghost small', onclick: function () { pv.send({ type: 'acanto-intro' }); } }, [svg('eye'), 'Ver abertura']);
      var mot = { v: st.motion || 'fluid' };
      var motion = fSegment(mot, 'v', 'Movimento ao rolar', [['off', 'Desativado'], ['subtle', 'Discreto'], ['fluid', 'Fluido'], ['cinematic', 'Cinematográfico']], function () { setPage('motion', mot.v); });
      var qn = clone(st.quickNav || { enabled: true, items: [] }), qm = { v: qn.items.length ? 'custom' : 'auto' };
      var qnBox = h('div', { class: 'stack' });
      function saveQn() { setPage('quickNav', clone(qn)); }
      function drawQn() {
        qnBox.replaceChildren();
        var on = A.toggle('Mostrar a barra de navegação rápida', qn.enabled !== false, 'Uma barra horizontal de atalhos logo abaixo do título. O cliente pode ignorar e seguir para as prateleiras.');
        on.input.addEventListener('change', function () { qn.enabled = on.input.checked; saveQn(); drawQn(); });
        qnBox.append(on.el);
        if (qn.enabled === false) return;
        qnBox.append(fSegment(qm, 'v', 'Atalhos', [['auto', 'Automáticos'], ['custom', 'Escolher os atalhos']], function () { if (qm.v === 'auto') qn.items = []; else if (!qn.items.length) qn.items = data.categories.filter(function (c) { return !c.parentId; }).slice(0, 6).map(function (c) { return navItem(c.short || c.name, 'grid', { kind: 'category', id: c.id }); }).concat([navItem('Ofertas', 'tag', { kind: 'explore', offers: true })]); saveQn(); drawQn(); }));
        if (qm.v === 'auto') qnBox.append(h('p', { class: 'hint', text: 'Automático: “Todos”, cada categoria com produto publicado, “Ofertas” quando houver desconto e as condições (ex.: Lacrado, Seminovo).' }));
        else qnBox.append(navItemsEditor(qn.items, saveQn));
      }
      drawQn();
      var nSlides = ((st.hero || {}).slides || []).length;
      var car = h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Carrossel do topo' }), h('p', { class: 'hint', text: nSlides ? nSlides + (nSlides === 1 ? ' slide seu' : ' slides seus') + ((st.hero || {}).autoFill === false ? '.' : ', depois os produtos em destaque.') : 'Mostra os produtos em destaque. Você pode misturar promoções, fotos, vídeos e categorias.' }),
        h('button', { type: 'button', class: 'btn ghost small', onclick: function () { panelMode = 'carousel'; tab = 'conteudo'; drawPanel(); pv.focus('carousel'); } }, [svg('pencil'), 'Editar o carrossel'])]);
      panel.append(head, A.field('Título', title, 'Aparece depois de “Acanto Tech.”, em destaque.'), A.field('Descrição curta', desc, 'Uma ou duas frases. No celular, mostra até duas linhas.'),
        h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Abertura' }), intro.el, play]), h('section', { class: 'wiz-sec' }, [motion, h('p', { class: 'hint', text: 'Só fotos e imagens se movem ao rolar. Textos, preços e botões ficam parados. Quem pede menos movimento no aparelho não vê animação.' })]),
        car, h('section', { class: 'wiz-sec' }, [h('h3', { text: 'Navegação rápida' }), qnBox]));
    }
    /* ----- carrossel do topo: slides de produto, prateleira, promoção, categoria, marca, foto, vídeo e livre ----- */
    var HERO_KIND = { product: ['Produto', 'Um produto do catálogo, com foto, preço público e disponibilidade atuais.'], shelf: ['Prateleira', 'Leva o cliente a uma seleção de produtos da página.'],
      promotion: ['Promoção', 'Uma promoção ativa; some sozinha quando terminar.'], category: ['Categoria', 'Destaca uma categoria com os produtos dela.'], brand: ['Marca', 'Destaca uma marca do catálogo.'],
      image: ['Foto ou banner', 'Uma imagem sua, com ou sem texto por cima.'], video: ['Vídeo', 'Vídeo próprio, do YouTube ou do Vimeo. Só carrega quando o cliente toca.'], custom: ['Livre', 'Título, texto, foto e botão do seu jeito.'] };
    var heroSel = -1, heroAdding = false;
    function heroCfgEd() { var hh = clone(pageSettings().hero || {}); hh.slides = hh.slides || []; if (hh.autoFill === undefined) hh.autoFill = true; if (hh.autoplay === undefined) hh.autoplay = true; hh.interval = hh.interval || 6; hh.height = hh.height || 'normal'; if (hh.dots === undefined) hh.dots = true; return hh; }
    function brandsList() { return data.products.filter(function (p) { return p.published && !p.archivedAt; }).map(function (p) { return p.brand; }).filter(function (b, i, a) { return b && a.indexOf(b) === i; }).sort(); }
    function shelvesList() { return w.sections.filter(function (x) { return x.payload.components.some(function (c) { return c.type === 'products'; }); }).map(function (x) { var c = x.payload.components.filter(function (k) { return k.type === 'products'; })[0]; return [x.id, (c.title || x.payload.name) + (liveById[x.id] && liveById[x.id].live ? '' : ' (ainda não publicada)')]; }); }
    function slideProblem(x) {
      if (x.startsAt && x.endsAt && x.startsAt >= x.endsAt) return 'o término precisa ser depois do início';
      if (['product', 'shelf', 'promotion', 'category', 'brand'].indexOf(x.kind) >= 0 && !x.ref) return 'escolha o que o slide mostra';
      if (x.kind === 'product' && !data.products.some(function (p) { return p.id === x.ref && !p.archivedAt; })) return 'o produto não está mais no catálogo';
      if (x.kind === 'image' && !x.image) return 'escolha a foto';
      if ((x.image || x.imageMobile) && !need(x.alt) && !(x.showText !== false && need(x.title))) return 'descreva a foto';
      if (x.kind === 'video') { var v = x.video || {}; if (v.source === 'upload' ? !v.src : !v.videoId) return v.source === 'upload' ? 'envie o vídeo' : 'cole o link do vídeo'; }
      if (x.kind === 'custom' && !need(x.title) && !x.image) return 'escreva um título ou escolha uma foto';
      return '';
    }
    function heroProblem() { var hh = pageSettings().hero; if (!hh || !hh.slides) return ''; for (var i = 0; i < hh.slides.length; i++) { var m = slideProblem(hh.slides[i]); if (m) { heroSel = i; return 'slide ' + (i + 1) + ': ' + m; } } return ''; }
    function slideTitle(x) {
      var name = x.kind === 'product' ? productName(x.ref) : x.kind === 'category' ? ((data.categories.filter(function (c) { return c.id === x.ref; })[0] || {}).name || '') : x.kind === 'promotion' ? ((data.promotions.filter(function (r) { return r.id === x.ref; })[0] || { draft: {} }).draft.name || '') : x.kind === 'brand' ? x.ref : x.kind === 'shelf' ? ((shelvesList().filter(function (r) { return r[0] === x.ref; })[0] || [])[1] || '') : '';
      return x.title || name || HERO_KIND[x.kind][0];
    }
    /* Recuperação: rascunho salvo enquanto o editor não carregava o carrossel publicado pode estar sem slides
       que continuam na loja. O dono decide: trazer esses slides de volta ou descartar as mudanças do carrossel. */
    function heroRecovery() {
      var live = (liveSettings.hero && liveSettings.hero.slides) || [], draft = w.settings && w.settings.hero;
      if (!draft || !live.length) return '';
      var ids = (draft.slides || []).map(function (x) { return x.id; }), missing = live.filter(function (x) { return ids.indexOf(x.id) < 0; });
      if (!missing.length) return '';
      var merge = h('button', { type: 'button', class: 'btn small', onclick: function () {
        var byId = {}; (draft.slides || []).forEach(function (x) { byId[x.id] = x; });
        // Ordem da loja para os publicados (com a versão do rascunho quando existir); novos do rascunho no fim.
        var slides = live.map(function (x) { return clone(byId[x.id] || x); }).concat((draft.slides || []).filter(function (x) { return !live.some(function (l) { return l.id === x.id; }); }).map(clone));
        setPage('hero', Object.assign({}, clone(liveSettings.hero), { slides: slides })); heroSel = -1; drawPanel(); refreshPreview();
        toast(missing.length + (missing.length === 1 ? ' slide recuperado.' : ' slides recuperados.') + ' Publique para confirmar.');
      } }, ['Recuperar ' + missing.length + (missing.length === 1 ? ' slide publicado' : ' slides publicados')]);
      var revert = h('button', { type: 'button', class: 'btn ghost small', text: 'Descartar mudanças do carrossel', onclick: function () { delete w.settings.hero; changed(); heroSel = -1; drawPanel(); refreshPreview(); } });
      return h('div', { class: 've-notice' }, [h('b', { text: missing.length + (missing.length === 1 ? ' slide que está na loja não aparece' : ' slides que estão na loja não aparecem') + ' neste rascunho.' }),
        h('p', { class: 'muted small', text: 'Se você não os removeu de propósito, recupere-os. Nada muda na loja até publicar.' }), h('div', { class: 'row-actions' }, [merge, revert])]);
    }
    function drawCarousel() {
      var hh = heroCfgEd(), save = function () { setPage('hero', clone(hh)); }, redraw = function () { save(); drawPanel(); };
      var head = h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { panelMode = 'hero'; drawPanel(); } }, [svg('left'), 'Topo da loja']), h('h2', { text: 'Carrossel do topo' }),
        h('p', { class: 'muted', text: 'Misture produtos, promoções, fotos e vídeos. Sem slides, ele mostra os produtos em destaque, como hoje.' })]);
      var tabs = h('div', { class: 've-tabs', role: 'tablist' }, [['conteudo', 'Conteúdo'], ['aparencia', 'Aparência'], ['agendamento', 'Agendamento']].map(function (t) {
        return h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === t[0]), text: t[1], onclick: function () { tab = t[0]; drawPanel(); } });
      }));
      var body = h('div', { class: 've-body' });
      panel.append(head, heroRecovery(), tabs, body);
      if (heroSel >= hh.slides.length) heroSel = -1;
      var x = heroSel >= 0 ? hh.slides[heroSel] : null;
      if (tab === 'aparencia') {
        var hm = { v: hh.height };
        body.append(fSegment(hm, 'v', 'Altura', [['compact', 'Compacta'], ['normal', 'Normal'], ['tall', 'Alta']], function () { hh.height = hm.v; save(); }),
          fToggle(hh, 'autoplay', 'Avançar sozinho', redraw, 'Pausa com o mouse em cima, quando um vídeo toca e para quem prefere menos movimento.'),
          hh.autoplay ? fSelect(hh, 'interval', 'Tempo em cada slide', [4, 5, 6, 7, 8, 10, 12, 15].map(function (n) { return [String(n), n + ' segundos']; }), function () { hh.interval = +hh.interval || 6; save(); }) : '',
          fToggle(hh, 'dots', 'Mostrar indicadores de posição', save, 'Sem indicadores, aparecem setas para trocar de slide.'));
        if (x) {
          body.append(h('h3', { class: 've-sub', text: 'Slide ' + (heroSel + 1) + ': ' + slideTitle(x) }));
          if (x.kind !== 'video') body.append(fMedia(x, 'image', x.kind === 'image' ? 'Foto' : 'Foto no lugar da imagem automática (opcional)', 'image', redraw),
            x.image ? fMedia(x, 'imageMobile', 'Foto para celular (opcional)', 'image', save, 'Use quando a foto larga perde informação no celular. Sem ela, a mesma foto se adapta.') : '');
          if (x.kind === 'image' || x.kind === 'custom') body.append(fToggle(x, 'showText', 'Mostrar título, texto e botão sobre a foto', redraw));
          body.append(fSegment(x, 'align', 'Alinhamento do texto', [['start', 'À esquerda'], ['center', 'Centralizado']], save));
          // Composição premium: para slides com produto (produto, prateleira, promoção, categoria, marca).
          if (['product', 'shelf', 'promotion', 'category', 'brand'].indexOf(x.kind) > -1 || (x.kind === 'custom' && !x.image)) {
            ['layout', 'bgText', 'typeStyle', 'textSize', 'glowColor', 'glow', 'backdrop', 'c1', 'c2', 'swatches'].forEach(function (k) { if (x[k] === undefined) x[k] = { layout: 'classic', bgText: '', typeStyle: 'solid', textSize: 'lg', glowColor: '', glow: 50, backdrop: 'default', c1: '#141418', c2: '#060608', swatches: true }[k]; });
            body.append(fSelect(x, 'layout', 'Composição', [['classic', 'Clássica (texto e foto lado a lado)'], ['monument', 'Produto monumental (texto gigante ao fundo)'], ['side', 'Produto lateral com descrição'], ['minimal', 'Minimalista']], redraw));
            if (x.layout !== 'classic') {
              body.append(x.layout === 'monument' || x.bgText ? fText(x, 'bgText', 'Texto ao fundo (opcional)', { max: 40, placeholder: x.layout === 'monument' ? 'Vazio: a marca do produto' : 'Ex.: Acanto Tech', hint: 'Fica atrás do produto, só no contorno.' }, save) : '',
                h('div', { class: 'grid2' }, [fSelect(x, 'typeStyle', 'Título', [['solid', 'Preenchido'], ['outline', 'Contornado']], save), fSelect(x, 'textSize', 'Tamanho do título', [['md', 'Médio'], ['lg', 'Grande'], ['xl', 'Muito grande']], save)]),
                fColor(x, 'glowColor', 'Cor da iluminação', save, 'Usar a cor do produto'), fRange(x, 'glow', 'Intensidade da iluminação', 0, 100, 5, '%', save),
                fSelect(x, 'backdrop', 'Fundo', [['default', 'Padrão do carrossel'], ['none', 'Transparente'], ['solid', 'Cor sólida'], ['gradient', 'Degradê']], redraw),
                x.backdrop === 'solid' || x.backdrop === 'gradient' ? h('div', { class: 'grid2' }, [fColor(x, 'c1', x.backdrop === 'gradient' ? 'Cor de cima' : 'Cor', save), x.backdrop === 'gradient' ? fColor(x, 'c2', 'Cor de baixo', save) : '']) : '',
                x.kind === 'product' && !x.image ? fToggle(x, 'swatches', 'Trocar a cor no próprio slide', save, 'Mostra as cores cadastradas e disponíveis; a foto de cada cor vem do cadastro e a escolha vai junto para a página do produto.') : '');
            }
          }
          if (x.image && (x.kind === 'image' || x.kind === 'custom')) body.append(fSegment(x, 'overlay', 'Véu para leitura', [['none', 'Nenhum'], ['soft', 'Suave'], ['strong', 'Forte']], save));
          if (x.image) body.append(fSegment(x, 'fit', 'Enquadramento', [['cover', 'Preencher'], ['contain', 'Foto inteira (sem cortes)']], save, ), h('p', { class: 'hint', text: '“Foto inteira” evita cortar preço ou texto que já vem desenhado no banner.' }));
        } else body.append(h('p', { class: 'hint', text: 'Escolha um slide na aba Conteúdo para ajustar a aparência dele.' }));
        return;
      }
      if (tab === 'agendamento') {
        if (!hh.slides.length) { body.append(h('p', { class: 'hint', text: 'Adicione slides na aba Conteúdo. Cada um pode ter início e fim.' })); return; }
        hh.slides.forEach(function (y, i) { body.append(h('section', { class: 'wiz-sec' }, [h('h3', { text: (i + 1) + '. ' + slideTitle(y) }), h('div', { class: 'grid2' }, [fDate(y, 'startsAt', 'Começa em', save, 'Vazio = já'), fDate(y, 'endsAt', 'Termina em', save, 'Vazio = sem fim')])])); });
        body.append(h('p', { class: 'hint', text: 'Promoções já seguem o próprio período: o slide some quando a promoção termina.' }));
        return;
      }
      // Conteúdo
      body.append(fToggle(hh, 'autoFill', 'Completar com os produtos em destaque', redraw, 'Depois dos seus slides, entram os produtos marcados como destaque (sem repetir).'));
      var list = h('div', { class: 'media-items' });
      hh.slides.forEach(function (y, i) {
        var prob = slideProblem(y), on = i === heroSel;
        var thumb = y.image ? h('img', { src: y.image, alt: '' }) : y.kind === 'video' && y.video && y.video.source === 'youtube' && y.video.videoId ? h('img', { src: 'https://i.ytimg.com/vi/' + y.video.videoId + '/default.jpg', alt: '' }) : h('span', { class: 'mi-empty' }, [svg(y.kind === 'video' ? 'play' : y.kind === 'product' ? 'tag' : 'eye')]);
        list.append(h('div', { class: 'mi-row' + (y.hidden ? ' is-hidden' : '') + (on ? ' on' : '') }, [h('button', { type: 'button', class: 'mi-thumb mi-pick', 'aria-label': 'Editar slide ' + (i + 1), onclick: function () { heroSel = on ? -1 : i; drawPanel(); } }, [thumb]),
          h('button', { type: 'button', class: 'mi-body mi-pick', onclick: function () { heroSel = on ? -1 : i; drawPanel(); } }, [h('b', { text: slideTitle(y) }), h('small', { class: 'mi-state' + (prob ? ' warn' : ''), text: prob ? 'Falta: ' + prob : HERO_KIND[y.kind][0] + (y.hidden ? ' · oculto' : y.startsAt || y.endsAt ? ' · agendado' : '') })]),
          h('div', { class: 'item-ctl' }, [
            i ? iconBtn('up', 'Subir slide ' + (i + 1), function () { hh.slides.splice(i - 1, 0, hh.slides.splice(i, 1)[0]); if (heroSel === i) heroSel--; redraw(); }) : h('span', { class: 'icon-spacer' }),
            i < hh.slides.length - 1 ? iconBtn('down', 'Descer slide ' + (i + 1), function () { hh.slides.splice(i + 1, 0, hh.slides.splice(i, 1)[0]); if (heroSel === i) heroSel++; redraw(); }) : h('span', { class: 'icon-spacer' }),
            hh.slides.length < 12 ? iconBtn('copy', 'Duplicar slide ' + (i + 1), function () { var c = clone(y); c.id = uid(); hh.slides.splice(i + 1, 0, c); heroSel = i + 1; redraw(); }) : null,
            iconBtn(y.hidden ? 'eyeOff' : 'eye', (y.hidden ? 'Mostrar' : 'Ocultar') + ' slide ' + (i + 1), function () { y.hidden = !y.hidden; redraw(); }),
            iconBtn('close', 'Remover slide ' + (i + 1), function () { hh.slides.splice(i, 1); heroSel = -1; redraw(); })].filter(Boolean))]));
        if (on) list.append(slideEditor(y, save, redraw));
      });
      if (!hh.slides.length) list.append(h('p', { class: 'muted small', text: hh.autoFill ? 'Nenhum slide seu ainda: o carrossel mostra os produtos em destaque.' : 'Sem slides e sem os destaques, o carrossel não aparece.' }));
      body.append(list);
      if (hh.slides.length < 12) {
        if (!heroAdding) body.append(h('button', { type: 'button', class: 'btn ghost small', onclick: function () { heroAdding = true; drawPanel(); } }, [svg('plus'), 'Adicionar slide']));
        else body.append(h('div', { class: 'kind-pick' }, Object.keys(HERO_KIND).map(function (k) {
          return h('button', { type: 'button', class: 'lib-card', onclick: function () {
            var y = { id: uid(), kind: k, ref: '', title: '', text: '', image: '', imageMobile: '', alt: '', video: k === 'video' ? { source: 'youtube', src: '', videoId: '', poster: '' } : null, button: null, showText: true, align: 'start', overlay: 'soft', fit: k === 'image' ? 'cover' : 'contain', hidden: false, startsAt: null, endsAt: null };
            if (k === 'product') y.ref = (data.products.filter(function (p) { return p.published && !p.archivedAt; })[0] || {}).id || '';
            hh.slides.push(y); heroSel = hh.slides.length - 1; heroAdding = false; tab = 'conteudo'; redraw();
          } }, [h('b', { text: HERO_KIND[k][0] }), h('small', { text: HERO_KIND[k][1] })]);
        }).concat([h('button', { type: 'button', class: 'link-btn', text: 'Cancelar', onclick: function () { heroAdding = false; drawPanel(); } })])));
      }
    }
    function slideEditor(x, save, redraw) {
      var box = h('div', { class: 'slide-edit stack' });
      var pub = data.products.filter(function (p) { return !p.archivedAt; });
      if (x.kind === 'product') box.append(fSelect(x, 'ref', 'Produto', [['', 'Escolha…']].concat(pub.map(function (p) { return [p.id, p.name + (p.published ? '' : ' (oculto, não aparece)')]; })), redraw, 'Foto, preço público, oferta e disponibilidade vêm do cadastro e ficam sempre atualizados.'));
      if (x.kind === 'shelf') box.append(fSelect(x, 'ref', 'Prateleira', [['', 'Escolha…']].concat(shelvesList()), redraw));
      if (x.kind === 'promotion') box.append(fSelect(x, 'ref', 'Promoção', [['', 'Escolha…']].concat(data.promotions.map(function (r) { return [r.id, r.draft.name]; })), redraw, 'O slide aparece só enquanto a promoção estiver valendo.'));
      if (x.kind === 'category') box.append(fSelect(x, 'ref', 'Categoria', [['', 'Escolha…']].concat(data.categories.map(function (c) { return [c.id, c.name]; })), redraw));
      if (x.kind === 'brand') box.append(fSelect(x, 'ref', 'Marca', [['', 'Escolha…']].concat(brandsList().map(function (b) { return [b, b]; })), redraw));
      if (x.kind === 'image') box.append(fMedia(x, 'image', 'Foto', 'image', redraw, 'Uma imagem larga funciona melhor (por exemplo, 2400 × 1000 px).'));
      if (x.kind === 'video') { x.video = x.video || { source: 'youtube', src: '', videoId: '', poster: '' }; box.append(fVideoLink(x.video, 'source', 'videoId', 'Vídeo', [['youtube', 'YouTube'], ['vimeo', 'Vimeo'], ['upload', 'Vídeo próprio']], redraw), fMedia(x.video, 'poster', 'Capa (opcional)', 'image', save, x.video.source === 'youtube' ? 'Sem capa, usamos a miniatura do YouTube.' : 'Aparece antes de o vídeo tocar.')); }
      if ((x.image || x.imageMobile) && x.kind !== 'video') box.append(fText(x, 'alt', 'Descrição da foto', { max: 160, hint: 'Lida por leitores de tela. Diga o que aparece na imagem.' }, save));
      var auto = ['product', 'shelf', 'promotion', 'category', 'brand'].indexOf(x.kind) >= 0;
      var more = h('details', { class: 'opt-more' + (auto ? '' : ' plain') }, [h('summary', { text: auto ? 'Personalizar textos e botão (opcional)' : 'Textos e botão' })]); if (!auto) more.open = true;
      more.append(fText(x, 'title', auto ? 'Título (vazio = o do cadastro)' : 'Título', { max: 120 }, save), fText(x, 'text', auto ? 'Texto (vazio = automático)' : 'Texto (opcional)', { max: 240, multiline: true, rows: 2 }, save),
        fButton(x, 'button', auto ? 'Botão (vazio = o padrão do slide)' : 'Botão (opcional)', save, true));
      if (x.showText !== false || auto) box.append(more);
      return box;
    }
    /* ----- produto clicado numa prateleira: ações rápidas, com o alcance de cada uma ----- */
    function drawProduct() {
      var s = w.sections[sel].payload, c = shelfFill(s.components[openComp]), p = data.products.filter(function (x) { return x.id === ctxProd; })[0];
      var back = h('button', { type: 'button', class: 'back-link', onclick: function () { panelMode = 'section'; drawPanel(); } }, [svg('left'), 'Prateleira ' + (c.title || s.name)]);
      if (!p) { panel.append(h('div', { class: 've-head' }, [back, h('p', { class: 'muted', text: 'Produto não encontrado.' })])); return; }
      var price = h('input', { class: 'money', inputmode: 'decimal', value: A.reais(p.priceCents), 'aria-label': 'Preço de ' + p.name });
      var savePrice = h('button', { type: 'button', class: 'btn small', text: 'Salvar preço' });
      savePrice.addEventListener('click', function () {
        var v = A.centsFrom(price.value); if (isNaN(v) || v < 0) return toast('Confira o preço.', 'warn');
        A.run(savePrice, 'Salvando…', async function () { await api('/api/admin/products/quick', { items: [{ id: p.id, priceCents: v }] }); p.priceCents = v; toast('Preço atualizado em toda a loja. As ofertas continuam valendo sobre o novo preço.'); refreshPreview(); }).catch(function () {});
      });
      var avail = A.toggle('Disponível para venda', p.available);
      avail.input.addEventListener('change', function () { var v = avail.input.checked; api('/api/admin/products/quick', { items: [{ id: p.id, available: v }] }).then(function () { p.available = v; toast(v ? 'Disponível de novo em toda a loja.' : 'Marcado como indisponível em toda a loja.'); refreshPreview(); }).catch(function (e) { toast(e.message, 'error'); avail.input.checked = !v; }); });
      var pct = h('input', { class: 'money', inputmode: 'numeric', value: '10', 'aria-label': 'Desconto em %' });
      var condSel = h('select', { 'aria-label': 'Condição do desconto' }, [h('option', { value: '', text: 'Qualquer pagamento' })].concat(payOpts().map(function (x) { return h('option', { value: x.id, text: 'Só no ' + x.label }); })));
      var applyD = h('button', { type: 'button', class: 'btn ghost small', text: 'Aplicar desconto' });
      applyD.addEventListener('click', function () {
        var v = Math.round(+pct.value.replace(',', '.')); if (!(v >= 1 && v <= 90)) return toast('Use de 1% a 90%.', 'warn');
        A.run(applyD, 'Aplicando…', async function () { await api('/api/admin/products/bulk', { ids: [p.id], action: 'discount', value: { mode: 'percent', value: v, condition: condSel.value } }); await A.loadAll(); toast('Desconto de ' + v + '% aplicado ao produto em toda a loja.'); refreshPreview(); drawPanel(); }).catch(function () {});
      });
      var removeLocal = h('button', { type: 'button', class: 'btn ghost small', onclick: function () {
        if (c.feed.mode === 'auto') { if (c.exclude.indexOf(p.id) < 0) c.exclude.push(p.id); } else c.productIds = c.productIds.filter(function (x) { return x !== p.id; });
        c.discount.listed = c.discount.listed.filter(function (x) { return x !== p.id; });
        changed(true); panelMode = 'section'; drawPanel(); toast('Tirado só desta prateleira. O produto continua na loja.', null, { label: 'Desfazer', run: function () { history(-1); } });
      } }, [svg('close'), 'Remover desta prateleira']);
      var hideLocal = h('button', { type: 'button', class: 'btn ghost small', onclick: function () {
        var on = c.hidden.indexOf(p.id) > -1; c.hidden = on ? c.hidden.filter(function (x) { return x !== p.id; }) : c.hidden.concat([p.id]); changed(true); drawPanel();
        toast(on ? 'Visível de novo nesta prateleira.' : 'Oculto só nesta prateleira (continua no catálogo).');
      } }, [svg(c.hidden.indexOf(p.id) > -1 ? 'eye' : 'eyeOff'), c.hidden.indexOf(p.id) > -1 ? 'Mostrar nesta prateleira' : 'Ocultar só aqui']);
      panel.append(h('div', { class: 've-head' }, [back, h('h2', { text: p.name }), h('p', { class: 'muted', text: [p.brand, p.cond, p.published ? 'Na loja' : 'Rascunho'].filter(Boolean).join(' · ') })]),
        h('section', { class: 'wiz-sec scope-global' }, [h('h3', { text: 'Em toda a loja' }), h('p', { class: 'hint', text: 'Muda o produto em todas as prateleiras, na busca e na página dele.' }),
          h('div', { class: 'inline-new' }, [price, savePrice]), avail.el, h('div', { class: 'inline-new' }, [pct, h('span', { class: 'unit', text: '%' }), condSel, applyD]),
          h('div', { class: 'chips-row' }, [h('a', { class: 'btn ghost small', href: '#/produtos/' + p.id, target: '_blank', rel: 'noopener', text: 'Editar produto' }), h('a', { class: 'btn ghost small', href: '#/produtos/novo?copia=' + p.id, target: '_blank', rel: 'noopener', text: 'Duplicar' })])]),
        h('section', { class: 'wiz-sec scope-local' }, [h('h3', { text: 'Só nesta prateleira' }), h('p', { class: 'hint', text: 'Vale quando você publicar o site. O produto continua no catálogo.' }), h('div', { class: 'chips-row' }, [hideLocal, removeLocal])]));
    }
    function drawSection() {
      var x = w.sections[sel], s = x.payload;
      var nameIn = h('input', { value: s.name, maxlength: '80', class: 'name-input', 'aria-label': 'Nome do espaço (só você vê)', placeholder: 'Nome do espaço' });
      nameIn.addEventListener('input', function () { s.name = nameIn.value; changed(); });
      var tabs = h('div', { class: 've-tabs', role: 'tablist' }, [['conteudo', 'Conteúdo'], ['aparencia', 'Aparência'], ['agendamento', 'Agendamento']].map(function (t) {
        return h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === t[0]), text: t[1], onclick: function () { tab = t[0]; drawPanel(); } });
      }));
      var body = h('div', { class: 've-body' });
      if (tab === 'conteudo') body.append.apply(body, contentTab(s));
      else if (tab === 'aparencia') body.append.apply(body, appearanceTab(s));
      else body.append.apply(body, scheduleTab(s));
      var foot = h('div', { class: 've-sec-actions' }, [
        h('button', { type: 'button', class: 'btn ghost small', onclick: function () { duplicate(sel); } }, [svg('copy'), 'Duplicar']),
        h('button', { type: 'button', class: 'btn ghost small', onclick: function () { toggleHidden(sel); } }, [svg(x.hidden ? 'eye' : 'eyeOff'), x.hidden ? 'Mostrar' : 'Ocultar']),
        liveById[x.id] ? h('button', { type: 'button', class: 'btn ghost small', onclick: function () { versionsOf(x.id); } }, [svg('history'), 'Versões']) : null,
        h('button', { type: 'button', class: 'btn ghost small danger', onclick: function () { removeSection(sel); } }, [svg('close'), 'Excluir'])]);
      panel.append(h('div', { class: 've-head' }, [h('button', { type: 'button', class: 'back-link', onclick: function () { sel = -1; panelMode = 'page'; drawPanel(); refreshPreview(); } }, [svg('left'), 'Página']), nameIn, x.hidden ? h('p', { class: 'note small-note', text: 'Oculto: não aparece na loja.' }) : null]), tabs, body, foot);
    }
    function contentTab(s) {
      var list = h('div', { class: 'comp-list' }), out = [list];
      function move(i, d) { var j = i + d; if (j < 0 || j >= s.components.length) return; s.components.splice(j, 0, s.components.splice(i, 1)[0]); if (openComp === i) openComp = j; changed(true); drawPanel(); }
      var dragI = -1;
      if (!s.components.length) list.append(h('div', { class: 'comp-empty' }, [h('b', { text: 'Espaço vazio' }), h('p', { class: 'muted', text: 'Adicione um título, texto, fotos, vídeo ou produtos. Pode combinar vários.' })]));
      s.components.forEach(function (c, i) {
        var key = typeKey(c), open = openComp === i, err = checkComponent(c);
        var head = h('button', { type: 'button', class: 'comp-head', 'aria-expanded': String(open), onclick: function () { openComp = open ? -1 : i; drawPanel(); refreshPreview(); } }, [thumb(key), h('span', { class: 'comp-type', text: T[key].label }), h('span', { class: 'comp-sum', text: summary(c) }), err ? h('span', { class: 'comp-warn', text: 'Falta preencher' }) : null]);
        var card = h('div', { class: 'comp' + (open ? ' open' : '') + (err ? ' has-error' : ''), draggable: open ? undefined : 'true' }, [h('div', { class: 'comp-bar' }, [h('span', { class: 'grip' }, [svg('grip')]), head,
          h('span', { class: 'comp-actions' }, [iconBtn('up', 'Subir', function () { move(i, -1); }), iconBtn('down', 'Descer', function () { move(i, 1); }), iconBtn('copy', 'Duplicar', function () { var cp = clone(c); cp.id = uid(); s.components.splice(i + 1, 0, cp); openComp = i + 1; changed(true); drawPanel(); }),
            iconBtn('close', 'Remover', function () { s.components.splice(i, 1); openComp = -1; changed(true); drawPanel(); toast('Item removido.', null, { label: 'Desfazer', run: function () { history(-1); } }); }, 'icon-x')])])]);
        head.addEventListener('keydown', function (e) { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(i, e.key === 'ArrowUp' ? -1 : 1); } });
        card.addEventListener('dragstart', function (e) { dragI = i; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
        card.addEventListener('dragend', function () { card.classList.remove('dragging'); });
        card.addEventListener('dragover', function (e) { if (dragI < 0 || dragI === i) return; e.preventDefault(); card.classList.add('drop-before'); });
        card.addEventListener('dragleave', function () { card.classList.remove('drop-before'); });
        card.addEventListener('drop', function (e) { e.preventDefault(); card.classList.remove('drop-before'); if (dragI < 0 || dragI === i) return; s.components.splice(i, 0, s.components.splice(dragI, 1)[0]); dragI = -1; openComp = -1; changed(true); drawPanel(); });
        if (open) {
          var isPage = c.type === 'announcement' || c.type === 'popup';
          var body = h('div', { class: 'comp-body' }, componentForm(c, function () { changed(); var sm = card.querySelector('.comp-sum'); if (sm) sm.textContent = summary(c); var wn = card.querySelector('.comp-warn'), ce = card.querySelector('.comp-err'), e2 = checkComponent(c); if (!e2 && wn) wn.remove(); card.classList.toggle('has-error', !!e2); if (ce) { ce.textContent = e2 ? 'Falta: ' + e2 + '.' : ''; ce.hidden = !e2; } }));
          commonForm(c, function () { changed(); }, isPage).forEach(function (g) { body.append(g); });
          if (err) body.prepend(h('p', { class: 'comp-err', text: 'Falta: ' + err + '.' }));
          card.append(body);
        }
        list.append(card);
      });
      out.push(h('button', { type: 'button', class: 'btn add-comp', onclick: function () { panelMode = 'lib'; panel.replaceChildren(); drawLibrary(false); } }, [svg('plus'), 'Adicionar item']));
      return out;
    }
    function appearanceTab(s) {
      var ch = function () { changed(); };
      var bgBox = h('div', { class: 'bg-swatches', role: 'radiogroup', 'aria-label': 'Fundo' });
      [['none', 'Sem fundo'], ['panel', 'Grafite'], ['deep', 'Escuro com brilho'], ['stage', 'Claro'], ['brand', 'Amarelo da marca']].forEach(function (o) {
        var rid = 'bg-' + o[0], r = h('input', { type: 'radio', name: 'bg', id: rid, checked: s.background === o[0], class: 'sr-only' });
        r.addEventListener('change', function () { s.background = o[0]; changed(true); });
        bgBox.append(r, h('label', { for: rid, class: 'bgs bgs-' + o[0] }, [h('i'), h('span', { text: o[1] })]));
      });
      return [h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Fundo' }), bgBox]),
        h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Arrumar os itens' }), h('div', { class: 'layout-presets' }, [['stack', 'Um embaixo do outro'], ['split', 'Dois lado a lado'], ['split-wide', 'Texto e mídia'], ['thirds', 'Três lado a lado']].map(function (x) {
          return h('button', { type: 'button', class: 'lp lp-' + x[0] + (s.layout === x[0] ? ' on' : ''), onclick: function () { applyLayout(s, x[0]); } }, [h('i'), h('span', { text: x[1] })]);
        }))]),
        sectionLook(s),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Espaçamento e largura' }), fSegment(s, 'spacing', 'Espaçamento', [['compact', 'Compacto'], ['normal', 'Normal'], ['airy', 'Amplo']], ch), fSegment(s, 'width', 'Largura', [['contained', 'Padrão'], ['wide', 'Larga']], ch)]),
        h('details', { class: 'opt-more' }, [h('summary', { text: 'Avançado' }), fSelect(s, 'visibility', 'Mostrar em', [['all', 'Computador e celular'], ['desktop', 'Só no computador'], ['mobile', 'Só no celular']], ch)])];
    }
    /** Fundo externo e tipografia do espaço inteiro (motor universal). Vazio = como sempre. */
    function sectionLook(s) {
      var L = s.look || { bg: null, typo: null }, cc = function () { if (!L.typo || (!L.typo.title && !L.typo.text)) L.typo = null; s.look = L.bg || L.typo ? L : null; changed(); };
      var T = L.typo || { title: null, text: null };
      var tc = function () { L.typo = T; cc(); };
      return h('details', { class: 'opt-more', open: !!s.look }, [h('summary', { text: 'Fundo personalizado e tipografia do espaço' + (s.look ? ' · personalizado' : '') }),
        bgEditor(L, 'bg', cc, 'Fundo externo do espaço', 'Cor, degradê, foto ou vídeo atrás de tudo. Substitui o fundo pronto escolhido acima.'),
        patchEditor(T, 'title', tc, 'Títulos do espaço'), patchEditor(T, 'text', tc, 'Textos do espaço')]);
    }
    function applyLayout(s, kind) {
      var spans = { stack: ['full'], split: ['half', 'half'], 'split-wide': ['two-thirds', 'third'], thirds: ['third', 'third', 'third'] }[kind], i = 0;
      s.layout = kind; s.components.forEach(function (c) { if (c.type === 'announcement' || c.type === 'popup') return; c.span = spans[i % spans.length]; i++; });
      changed(true); drawPanel();
    }
    function scheduleTab(s) {
      var ch = function () { changed(); };
      return [fSelect(s, 'slot', 'Lugar na página', SLOTS.map(function (x) { return [x[0], x[1]]; }), function () { changed(true); }, 'Também dá para arrastar na lista da página.'),
        h('div', { class: 'grid2' }, [fDate(s, 'startsAt', 'Aparece a partir de', ch, 'Vazio: assim que publicar.'), fDate(s, 'endsAt', 'Some em', ch, 'Vazio: fica até você tirar.')]),
        h('p', { class: 'hint', text: 'Útil para campanhas: publique antes e deixe o espaço aparecer e sumir sozinho.' })];
    }

    /* ----- versões, excluídos, descartar, publicar ----- */
    async function versionsOf(id) { showHistory('section', id, null, async function (vid) { var v = await api('/api/admin/sections/version?id=' + encodeURIComponent(vid)); var i = w.sections.findIndex(function (x) { return x.id === id; }); if (i > -1) { w.sections[i].payload = v.payload; changed(true); select(i, -1); toast('Versão de ' + A.when(v.createdAt) + ' trazida de volta. Publique para valer na loja.'); } }); }
    function restoreDeleted() { showHistory('section', '', null, async function (vid) { var v = await api('/api/admin/sections/version?id=' + encodeURIComponent(vid)); if (w.sections.some(function (x) { return x.id === v.refId; })) return toast('Esse conteúdo já está na página.', 'warn'); w.removed = w.removed.filter(function (x) { return x !== v.refId; }); w.sections.push({ id: liveById[v.refId] ? 'tmp-' + Math.random().toString(36).slice(2, 9) : v.refId, hidden: false, payload: v.payload }); changed(true); select(w.sections.length - 1, -1); toast('Conteúdo restaurado. Publique para voltar à loja.'); }, w.sections.map(function (x) { return x.id; })); }
    async function discard() {
      if (!await A.confirmDialog('Descartar as alterações não publicadas?', 'A página volta a ficar igual à da loja agora. Isso não pode ser desfeito.', 'Descartar', true)) return;
      dead = true; clearTimeout(saveTimer); while (saving) await new Promise(function (r) { setTimeout(r, 100); });
      try { await apiField('/api/admin/site/editor', { working: null }); await A.loadAll(); toast('Alterações descartadas.'); A.route(); } catch (e) { dead = false; toast(e.message, 'error'); }
    }
    // A barra de status fica dizendo que nada foi publicado (o aviso flutuante some; esta linha não).
    function blocked(msg) { status.textContent = 'Não publicado. ' + msg; status.classList.add('warn'); }
    async function publish() {
      for (var i = 0; i < w.sections.length; i++) { var s = w.sections[i].payload;
        if (!s.name.trim()) { select(i, -1); return toast('Dê um nome a este espaço antes de publicar (só você vê o nome).', 'warn'); }
        for (var k = 0; k < s.components.length; k++) { var e = checkComponent(s.components[k]); if (e) { select(i, k); pv.focus('sec-' + w.sections[i].id); blocked('“' + s.name + '”: ' + e + '.'); return toast('“' + s.name + '”: ' + e + '.', 'warn'); } } }
      var hp = heroProblem(); if (hp) { panelMode = 'hero'; drawPanel(); blocked('Topo da loja: ' + hp + '.'); return toast('Topo da loja: ' + hp + '.', 'warn'); }
      clearTimeout(saveTimer); var wasUnsaved = unsaved; dead = true;
      await A.run(publishBtn, 'Publicando…', async function () {
        try {
          while (saving) await new Promise(function (res) { setTimeout(res, 100); });
          var r = await apiField('/api/admin/site/publish', { working: w });
          await A.loadAll(); toast('Site publicado. ' + (r.published ? r.published + (r.published === 1 ? ' espaço atualizado' : ' espaços atualizados') : 'Ordem atualizada') + (r.removed ? ', ' + r.removed + ' removido(s).' : '.'), null, { label: 'Ver na loja', run: function () { window.open('/', '_blank', 'noopener'); } });
          A.route();
        } catch (e) { dead = false; blocked(e.message || 'não foi possível publicar.'); if (wasUnsaved) scheduleSave(); if (e.section === -1) { panelMode = 'hero'; drawPanel(); } else if (typeof e.section === 'number') select(e.section, typeof e.component === 'number' ? e.component : -1); throw e; }
      }).catch(function () {});
    }

    document.addEventListener('keydown', keys);
    function keys(e) {
      if (!document.body.contains(panel)) return document.removeEventListener('keydown', keys);
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
      if (typing || !(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); history(e.shiftKey ? 1 : -1); } else if (e.key.toLowerCase() === 'y') { e.preventDefault(); history(1); }
    }
    var top = h('header', { class: 've-top' }, [h('div', { class: 've-title' }, [h('a', { class: 'back-link', href: '#/painel' }, [svg('left'), 'Início']), h('b', { text: 'Meu site' })]),
      h('div', { class: 've-mid' }, [undoBtn, redoBtn, pv.devices]), h('div', { class: 've-right' }, [status, h('a', { class: 'btn ghost', href: '/', target: '_blank', rel: 'noopener', text: 'Ver loja atual' }), publishBtn])]);
    main.append(h('div', { class: 've' }, [top, h('div', { class: 've-main' }, [tree, pv.el, panel])]));
    window.addEventListener('hashchange', function once() { pv.destroy(); app.classList.remove('editing'); main.classList.remove('ve-host'); clearTimeout(saveTimer); if (!dead && unsaved) saveNow(); dead = true; window.removeEventListener('hashchange', once); });
    if (/\?topo/.test(location.hash)) panelMode = 'hero';
    if (/^#\/identidade/.test(location.hash)) panelMode = 'identity';
    drawPanel(); refreshPreview(); syncButtons();
    status.textContent = data.editor && data.editor.working ? 'Rascunho salvo. A loja ainda não mudou.' : 'Igual à loja publicada.';
  }
  function seen(key) { try { return localStorage.getItem('acanto-admin:' + key) === '1'; } catch (e) { return false; } }
  function markSeen(key) { try { localStorage.setItem('acanto-admin:' + key, '1'); } catch (e) { /* ignore */ } }

  /* ======================================================================
     PROMOÇÕES E CAMPANHAS (assistente em etapas)
     ====================================================================== */
  function nextFriday(month, nth) { var d = new Date(new Date().getFullYear(), month, 1), c = 0; while (true) { if (d.getDay() === 5 && ++c === nth) break; d.setDate(d.getDate() + 1); } if (d < new Date()) { d = new Date(d.getFullYear() + 1, month, 1); c = 0; while (true) { if (d.getDay() === 5 && ++c === nth) break; d.setDate(d.getDate() + 1); } } return d; }
  function at(d, hh, mm) { var x = new Date(d); x.setHours(hh, mm, 0, 0); return x.toISOString(); }
  var CAMPAIGNS = {
    black: ['Black Friday', 'Descontos de verdade, só nesta data.', function () { var f = nextFriday(10, 4); return { name: 'Black Friday Acanto', badge: 'Black', accent: '#ff5a36', countdown: true, startsAt: at(new Date(f.getTime() - 4 * 864e5), 0, 0), endsAt: at(new Date(f.getTime() + 3 * 864e5), 23, 59), popup: { enabled: true, frequency: 'session' } }; }],
    natal: ['Natal', 'Presentes até a véspera.', function () { var y = new Date().getMonth() === 11 && new Date().getDate() > 24 ? new Date().getFullYear() + 1 : new Date().getFullYear(); return { name: 'Natal Acanto', badge: 'Natal', accent: '#2fbf71', countdown: true, startsAt: null, endsAt: at(new Date(y, 11, 24), 23, 59) }; }],
    queima: ['Queima de estoque', 'Últimas unidades com preço especial.', function () { return { name: 'Queima de estoque', badge: 'Últimas unidades', accent: '#ff5a36', countdown: true, startsAt: null, endsAt: at(new Date(Date.now() + 7 * 864e5), 23, 59) }; }],
    lancamento: ['Lançamento', 'Novo modelo em destaque, sem prazo.', function () { return { name: 'Lançamento', badge: 'Lançamento', accent: '#f7d046', countdown: false, startsAt: null, endsAt: null }; }],
    evento: ['Evento personalizado', 'Do seu jeito: aniversário da loja, dia das mães…', function () { return { name: '', badge: '', accent: '#5b8def', countdown: false, startsAt: null, endsAt: null }; }],
    promo: ['Promoção simples', 'Desconto em alguns produtos, quando você quiser.', function () { return { name: '', badge: '', accent: '#f7d046', countdown: false, startsAt: null, endsAt: null }; }]
  };
  function promotionsView(main, id) {
    if (id) return promotionWizard(main, id);
    var rows = data.promotions.slice().sort(function (a, b) { return a.position - b.position; });
    main.append(A.head('Promoções', 'Descontos com nome, selo e prazo próprios. Quando uma promoção termina, os preços normais voltam sozinhos.', [h('a', { class: 'btn', href: '#/promocoes/nova', text: 'Criar promoção' })]),
      h('div', { class: 'list' }, rows.length ? rows.map(function (r) {
        var p = r.draft, sw = h('span', { class: 'lthumb swatch' }); sw.style.background = A.hex(p.accent);
        var period = p.startsAt || p.endsAt ? (p.startsAt ? 'de ' + A.when(p.startsAt) : 'agora') + (p.endsAt ? ' até ' + A.when(p.endsAt) : ', sem prazo') : 'Sem prazo';
        return h('a', { class: 'list-row', href: '#/promocoes/' + r.id }, [sw, h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: p.items.length + (p.items.length === 1 ? ' produto · ' : ' produtos · ') + period })]), h('span', { class: 'lprice' }, p.badge ? [h('span', { class: 'badge-chip', style: 'background:' + A.hex(p.accent), text: p.badge })] : []), h('span', { class: 'lstatus' }, statusOf(r, 'promotion'))]);
      }) : [h('div', { class: 'empty-list' }, [h('b', { text: 'Nenhuma promoção ainda. ' }), h('a', { href: '#/promocoes/nova', text: 'Criar a primeira' }), h('span', { text: ': escolha um modelo como Black Friday ou faça do seu jeito.' })])]),
      rows.length ? h('p', { class: 'hint rules-hint', text: 'Se dois descontos valem para o mesmo produto, eles não se somam: o cliente vê o menor preço.' }) : null);
  }

  var PSTEPS = ['Nome e cor', 'Produtos', 'Desconto', 'Período', 'Na vitrine', 'Pré-visualizar', 'Publicar'];
  function promotionWizard(main, id) {
    var isNew = id === 'nova', src = isNew ? null : data.promotions.filter(function (r) { return r.id === id; })[0];
    if (!isNew && !src) { main.append(A.head('Promoção não encontrada'), h('a', { class: 'btn ghost', href: '#/promocoes', text: 'Voltar' })); return; }
    var base = { name: '', description: '', badge: '', accent: '#f7d046', banner: '', videoSource: 'none', video: '', videoId: '', countdown: false, startsAt: null, endsAt: null, items: [], shelf: { enabled: true, slot: 'topo', layout: 'shelf' }, popup: { enabled: false, frequency: 'session' } };
    var p = clone(src ? src.draft : base), step = isNew ? -1 : 0, pid = isNew ? 'nova' : id;
    var stepper = h('ol', { class: 'stepper' }), body = h('div', { class: 'wiz-body' }), nav = h('div', { class: 'savebar wiz-bar' }), pv = null;
    var ch = function () { A.setDirty(true); };
    var discount = { mode: 'percent', value: 10, perProduct: p.items.length > 0 && p.items.some(function (i) { return i.mode !== p.items[0].mode || i.value !== p.items[0].value || i.variants.length; }) };
    if (p.items.length) { discount.mode = p.items[0].mode; discount.value = p.items[0].value; }
    function go(i) { step = Math.max(0, Math.min(PSTEPS.length - 1, i)); draw(); window.scrollTo(0, 0); }
    function problems(upTo) {
      var l = [];
      if (upTo >= 0 && !p.name.trim()) l.push([0, 'Dê um nome à promoção.']);
      if (upTo >= 2 && p.items.some(function (i) { return !(i.value > 0); })) l.push([2, 'Defina o valor do desconto.']);
      if (upTo >= 2 && p.items.some(function (i) { return i.mode === 'percent' && i.value > 90; })) l.push([2, 'O desconto percentual vai até 90%.']);
      if (upTo >= 3 && p.startsAt && p.endsAt && p.startsAt >= p.endsAt) l.push([3, 'O fim precisa ser depois do começo.']);
      if (upTo >= 3 && p.countdown && !p.endsAt) l.push([3, 'Para mostrar o temporizador, escolha quando termina.']);
      if (upTo >= 4 && p.videoSource === 'youtube' && !p.videoId) l.push([4, 'Cole o link do vídeo do YouTube.']);
      if (upTo >= 4 && p.videoSource === 'upload' && !p.video) l.push([4, 'Envie o vídeo.']);
      return l;
    }
    function applyDiscount() { if (discount.perProduct) return; p.items.forEach(function (i) { i.mode = discount.mode; i.value = discount.value; i.variants = []; }); }
    function prod(idp) { return data.products.filter(function (x) { return x.id === idp; })[0]; }

    function stepTemplate() {
      return [h('h2', { text: 'Como você quer começar?' }), h('p', { class: 'muted', text: 'Escolha um modelo. Tudo pode ser mudado depois: nome, cores, datas e produtos.' }),
        h('div', { class: 'lib-grid campaigns' }, Object.keys(CAMPAIGNS).map(function (k) {
          var c = CAMPAIGNS[k], preset = c[2]();
          return h('button', { type: 'button', class: 'lib-card camp', style: '--campaign-accent:' + preset.accent, onclick: function () { Object.assign(p, preset); if (k === 'evento' || k === 'promo') p.name = ''; ch(); go(0); } }, [h('span', { class: 'camp-swatch' }), h('b', { text: c[0] }), h('small', { text: c[1] })]);
        }))];
    }
    function stepName() {
      var name = h('input', { value: p.name, maxlength: '80', placeholder: 'Ex.: Semana do Consumidor', class: 'big-input' }); name.addEventListener('input', function () { p.name = name.value; ch(); prev(); });
      var badge = h('input', { value: p.badge, maxlength: '24', placeholder: 'Ex.: −15%, Black, Lançamento' }); badge.addEventListener('input', function () { p.badge = badge.value; ch(); prev(); });
      var desc = h('textarea', { rows: '2', maxlength: '400', placeholder: 'Ex.: Preços especiais em iPhones selecionados até domingo.' }); desc.value = p.description; desc.addEventListener('input', function () { p.description = desc.value; ch(); });
      var pal = h('div', { class: 'palette', role: 'radiogroup', 'aria-label': 'Cor da promoção' });
      PALETTE.forEach(function (c) { var rid = 'pal' + c[0].slice(1), r = h('input', { type: 'radio', name: 'pal', id: rid, checked: p.accent === c[0], class: 'sr-only' }); r.addEventListener('change', function () { p.accent = c[0]; ch(); prev(); }); pal.append(r, h('label', { for: rid, title: c[1] }, [h('i', { style: 'background:' + c[0] }), h('span', { text: c[1] })])); });
      var chip = h('span', { class: 'badge-chip big' });
      function prev() { chip.textContent = p.badge || p.name || 'Selo'; chip.style.background = p.accent; }
      prev();
      return [h('h2', { text: 'Nome e cor' }), A.field('Nome da promoção', name, 'Aparece como título na página inicial.'), A.field('Selo nos produtos (opcional)', badge), h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Cor' }), pal, h('div', { class: 'badge-demo' }, [h('small', { class: 'muted', text: 'Assim o selo aparece:' }), chip])]), A.field('Descrição (opcional)', desc)];
    }
    function stepProducts() {
      var q = h('input', { type: 'search', placeholder: 'Buscar produto', class: 'adm-search', 'aria-label': 'Buscar produto' }), cat = 'todas', chips = h('div', { class: 'chips-row' }), grid = h('div', { class: 'pick-grid' }), counter = h('p', { class: 'pick-count' });
      function has(x) { return p.items.some(function (i) { return i.productId === x.id; }); }
      function toggle(x) { if (has(x)) p.items = p.items.filter(function (i) { return i.productId !== x.id; }); else p.items.push({ productId: x.id, mode: discount.mode, value: discount.value, variants: [] }); ch(); draw2(); }
      function visible() { var t = A.slug(q.value); return data.products.filter(function (x) { return (!t || A.slug(x.name).indexOf(t) > -1) && (cat === 'todas' || x.cat === cat); }); }
      function draw2() {
        chips.replaceChildren.apply(chips, [['todas', 'Todas']].concat(data.categories.map(function (c) { return [c.id, c.name]; })).map(function (c) { return h('button', { type: 'button', class: 'chip-a' + (cat === c[0] ? ' on' : ''), 'aria-pressed': String(cat === c[0]), text: c[1], onclick: function () { cat = c[0]; draw2(); } }); }));
        var vis = visible(), allOn = vis.length && vis.every(has);
        chips.append(h('button', { type: 'button', class: 'link-btn', text: allOn ? 'Desmarcar estes' : 'Selecionar todos estes', onclick: function () { vis.forEach(function (x) { if (allOn === has(x)) toggle(x); }); } }));
        grid.replaceChildren.apply(grid, vis.map(function (x) {
          var on = has(x);
          return h('button', { type: 'button', class: 'pick-card' + (on ? ' on' : '') + (x.published ? '' : ' draft'), 'aria-pressed': String(on), onclick: function () { toggle(x); } }, [h('span', { class: 'pick-img' }, [A.thumbOf(x)]), h('b', { text: x.name }), h('small', { text: A.money(x.priceCents) + (x.published ? '' : ' · fora da loja') }), h('span', { class: 'pick-mark' }, on ? [svg('check')] : [])]);
        }));
        counter.textContent = p.items.length ? p.items.length + (p.items.length === 1 ? ' produto escolhido' : ' produtos escolhidos') : 'Nenhum produto escolhido. Sem produtos, a promoção vira só uma divulgação (banner, vídeo, pop-up).';
      }
      q.addEventListener('input', draw2); draw2();
      return [h('h2', { text: 'Quais produtos entram?' }), h('div', { class: 'toolbar' }, [q]), chips, counter, grid];
    }
    function stepDiscount() {
      if (!p.items.length) return [h('h2', { text: 'Desconto' }), h('p', { class: 'note', text: 'Nenhum produto escolhido, então não há desconto. Volte uma etapa para escolher produtos ou continue para criar só uma divulgação.' })];
      var out = [h('h2', { text: 'Qual é o desconto?' })];
      var mode = { m: discount.mode }, val = h('input', { class: 'money big-input', inputmode: 'decimal', value: discount.mode === 'percent' ? String(discount.value) : A.reais(discount.value), 'aria-label': 'Valor do desconto' });
      var unit = h('span', { class: 'unit' }), example = h('p', { class: 'example' });
      function show() {
        unit.textContent = discount.mode === 'percent' ? '% de desconto' : discount.mode === 'amount' ? 'reais a menos' : 'preço final (R$)';
        var x = prod(p.items[0].productId); if (!x) return;
        var r = window.AcantoPricing.finalPrice(x, x.options.map(function () { return 0; }), [{ id: 'x', name: '', badge: '', startsAt: null, items: [{ productId: x.id, mode: discount.mode, value: discount.value, variants: [] }] }]);
        example.replaceChildren(h('span', { text: 'Exemplo: ' + x.name + ' de ' }), h('s', { text: A.money(r.regular) }), h('span', { text: ' por ' }), h('b', { text: A.money(r.total) }));
      }
      var seg = fSegment(mode, 'm', 'Tipo de desconto', [['percent', 'Porcentagem'], ['amount', 'Valor em R$'], ['price', 'Preço final']], function () { discount.mode = mode.m; discount.value = discount.mode === 'percent' ? 10 : discount.mode === 'amount' ? 20000 : Math.round((prod(p.items[0].productId) || { priceCents: 100000 }).priceCents * 0.9); val.value = discount.mode === 'percent' ? '10' : A.reais(discount.value); applyDiscount(); ch(); show(); });
      val.addEventListener('input', function () { var v = discount.mode === 'percent' ? Math.round(+val.value.replace(',', '.')) : A.centsFrom(val.value); discount.value = isNaN(v) ? 0 : v; applyDiscount(); ch(); show(); });
      out.push(h('div', { class: 'disc-row' }, [seg, h('div', { class: 'disc-val' }, [val, unit])]), example);
      var per = A.toggle('Desconto diferente em cada produto ou só em algumas capacidades', discount.perProduct);
      per.input.addEventListener('change', function () { discount.perProduct = per.input.checked; if (!discount.perProduct) applyDiscount(); ch(); draw(); });
      out.push(per.el);
      if (discount.perProduct) {
        var box = h('div', { class: 'promo-items' });
        p.items.forEach(function (it, idx) {
          var x = prod(it.productId); if (!x) return;
          var res = h('span', { class: 'promo-result' }), upd = function () { var opts = x.options.map(function () { return 0; }); if (it.variants.length) { var g = {}; it.variants.forEach(function (v) { var a2 = v.split(':').map(Number); if (g[a2[0]] === undefined) g[a2[0]] = a2[1]; }); Object.keys(g).forEach(function (k) { opts[+k] = g[k]; }); } var r = window.AcantoPricing.finalPrice(x, opts, [{ id: 'x', name: '', badge: '', startsAt: null, items: [it] }]); res.textContent = A.money(r.regular) + ' por ' + A.money(r.total); };
          var m2 = h('select', { 'aria-label': 'Tipo de desconto de ' + x.name }, [h('option', { value: 'percent', text: 'Porcentagem' }), h('option', { value: 'amount', text: 'Valor em R$' }), h('option', { value: 'price', text: 'Preço final' })]); m2.value = it.mode;
          var v2 = h('input', { class: 'money', inputmode: 'decimal', value: it.mode === 'percent' ? String(it.value) : A.reais(it.value), 'aria-label': 'Desconto de ' + x.name });
          m2.addEventListener('change', function () { it.mode = m2.value; it.value = it.mode === 'percent' ? 10 : it.mode === 'price' ? Math.round(x.priceCents * 0.9) : 10000; v2.value = it.mode === 'percent' ? '10' : A.reais(it.value); upd(); ch(); });
          v2.addEventListener('input', function () { var v = it.mode === 'percent' ? Math.round(+v2.value.replace(',', '.')) : A.centsFrom(v2.value); it.value = isNaN(v) ? 0 : v; upd(); ch(); });
          var variants = h('details', { class: 'variants' }, [h('summary', { text: it.variants.length ? 'Só algumas opções' : 'Todas as opções' })]);
          x.options.forEach(function (o, g) {
            var fs = h('fieldset', {}, [h('legend', { text: o.label })]);
            o.values.forEach(function (v, k) {
              var key = g + ':' + k, inG = function () { return it.variants.filter(function (q2) { return q2.split(':')[0] === String(g); }); };
              var cb = h('input', { type: 'checkbox', checked: !inG().length || inG().indexOf(key) > -1 });
              cb.addEventListener('change', function () {
                var all = o.values.map(function (_, i2) { return g + ':' + i2; }), cur = inG().length ? inG() : all.slice();
                if (cb.checked) { if (cur.indexOf(key) < 0) cur.push(key); } else cur = cur.filter(function (q2) { return q2 !== key; });
                if (!cur.length) { cb.checked = true; return toast('Pelo menos uma opção precisa participar.', 'warn'); }
                it.variants = it.variants.filter(function (q2) { return q2.split(':')[0] !== String(g); }).concat(cur.length === all.length ? [] : cur);
                variants.firstChild.textContent = it.variants.length ? 'Só algumas opções' : 'Todas as opções'; upd(); ch();
              });
              fs.append(h('label', { class: 'check-line' }, [cb, h('span', { text: v[0] })]));
            });
            variants.append(fs);
          });
          box.append(h('div', { class: 'promo-item' }, [h('div', { class: 'pi-head' }, [h('b', { text: x.name }), h('small', { text: 'Preço normal ' + A.money(x.priceCents) })]), h('div', { class: 'pi-row' }, [m2, v2, res]), x.options.length ? variants : null]));
          upd();
        });
        out.push(box);
      }
      show();
      return out;
    }
    function stepPeriod() {
      var choice = !p.startsAt && !p.endsAt ? 'sempre' : !p.startsAt ? 'ate' : 'agendar';
      var opts = h('div', { class: 'radio-cards', role: 'radiogroup', 'aria-label': 'Período' }), extra = h('div', { class: 'stack' });
      [['sempre', 'Começa agora, sem data para acabar', 'Você encerra quando quiser.'], ['ate', 'Começa agora e acaba numa data', 'Os preços voltam ao normal sozinhos.'], ['agendar', 'Agendar começo e fim', 'Prepare antes e deixe entrar no ar sozinha.']].forEach(function (o) {
        var rid = 'per-' + o[0], r = h('input', { type: 'radio', name: 'per', id: rid, checked: choice === o[0], class: 'sr-only' });
        r.addEventListener('change', function () { choice = o[0]; if (choice === 'sempre') { p.startsAt = null; p.endsAt = null; p.countdown = false; } if (choice === 'ate') { p.startsAt = null; if (!p.endsAt) p.endsAt = at(new Date(Date.now() + 7 * 864e5), 23, 59); } if (choice === 'agendar') { if (!p.startsAt) p.startsAt = at(new Date(Date.now() + 864e5), 0, 0); if (!p.endsAt) p.endsAt = at(new Date(Date.now() + 8 * 864e5), 23, 59); } ch(); drawExtra(); });
        opts.append(r, h('label', { for: rid, class: 'radio-card' }, [h('b', { text: o[1] }), h('small', { text: o[2] })]));
      });
      function drawExtra() {
        extra.replaceChildren();
        if (choice === 'agendar') extra.append(fDate(p, 'startsAt', 'Começa em', ch));
        if (choice !== 'sempre') { extra.append(fDate(p, 'endsAt', 'Acaba em', ch)); extra.append(fToggle(p, 'countdown', 'Mostrar contagem regressiva', ch, 'Um relógio com o tempo que falta, ao lado da promoção.')); }
      }
      drawExtra();
      return [h('h2', { text: 'Por quanto tempo?' }), opts, extra];
    }
    function stepShowcase() {
      var out = [h('h2', { text: 'Como aparece no site' })], box = h('div', { class: 'stack' });
      function d() {
        box.replaceChildren(fToggle(p.shelf, 'enabled', 'Prateleira da promoção na página inicial', function () { ch(); d(); }, 'Título, temporizador e os produtos com o preço promocional.'));
        if (p.shelf.enabled) box.append(h('div', { class: 'grid2' }, [fSelect(p.shelf, 'slot', 'Onde', SLOTS.map(function (x) { return [x[0], x[1]]; }), ch), fSegment(p.shelf, 'layout', 'Formato', [['shelf', 'Prateleira'], ['grid', 'Grade']], ch)]));
        box.append(fToggle(p.popup, 'enabled', 'Janela (pop-up) ao abrir o site', function () { ch(); d(); }, 'Mostra o banner ou o vídeo, no máximo uma vez por visita.'));
        var banner = h('div', { class: 'afield' }, [h('span', { class: 'flabel', text: 'Banner (opcional)' })]);
        if (p.banner) banner.append(h('div', { class: 'img-pick' }, [h('img', { src: p.banner, alt: '' }), h('button', { type: 'button', class: 'link-btn', text: 'Trocar', onclick: function () { p.banner = ''; ch(); d(); } })]));
        else banner.append(A.dropzone({ kind: 'image', label: 'Enviar banner', hint: 'Uma imagem larga, de preferência 2400 × 1000 px.', onDone: function (u) { p.banner = u[0]; ch(); d(); } }), h('button', { type: 'button', class: 'link-btn', text: 'Ou escolher uma imagem já enviada', onclick: async function () { var u = await A.pickMedia(false, 'image'); if (u[0]) { p.banner = u[0]; ch(); d(); } } }));
        box.append(banner, h('details', { class: 'opt-more' }, [h('summary', { text: 'Vídeo (opcional)' }), fVideoLink(p, 'videoSource', 'video', 'Vídeo', [['none', 'Sem vídeo'], ['youtube', 'YouTube'], ['upload', 'Vídeo próprio']], ch)]));
      }
      d(); out.push(box); return out;
    }
    function stepPreview() {
      if (pv) pv.destroy();
      pv = previewPane(); pv.update({ promotions: livePromos(pid, p), focus: 'promo-' + pid });
      return [h('h2', { text: 'Veja como vai ficar' }), h('p', { class: 'muted', text: 'Esta é a sua loja com a promoção aplicada. Nada mudou para os clientes ainda.' }), h('div', { class: 'wiz-preview' }, [pv.el])];
    }
    function stepPublish() {
      var issues = problems(6), future = p.startsAt && Date.parse(p.startsAt) > Date.now();
      var rows = [[0, 'Nome', p.name || 'Sem nome'], [1, 'Produtos', p.items.length ? p.items.length + (p.items.length === 1 ? ' produto' : ' produtos') : 'Nenhum (só divulgação)'], [2, 'Desconto', !p.items.length ? '—' : discount.perProduct ? 'Diferente por produto' : discount.mode === 'percent' ? discount.value + '%' : discount.mode === 'amount' ? A.money(discount.value) + ' a menos' : 'Preço final ' + A.money(discount.value)],
        [3, 'Período', (p.startsAt ? 'De ' + A.when(p.startsAt) : 'Começa ao publicar') + (p.endsAt ? ' até ' + A.when(p.endsAt) : ', sem prazo') + (p.countdown ? ' · com contagem regressiva' : '')], [4, 'No site', [p.shelf.enabled ? 'prateleira' : null, p.popup.enabled ? 'pop-up' : null, p.banner ? 'banner' : null, p.videoSource !== 'none' ? 'vídeo' : null].filter(Boolean).join(', ') || 'Só o selo nos produtos']];
      return [h('h2', { text: future ? 'Pronto para agendar' : 'Pronto para publicar' }), h('dl', { class: 'review-list' }, rows.map(function (r) { return h('div', {}, [h('dt', { text: r[1] }), h('dd', { text: r[2] }), h('button', { type: 'button', class: 'link-btn', text: 'Alterar', onclick: function () { go(r[0]); } })]); })),
        issues.length ? h('div', { class: 'note warn-note', role: 'alert' }, [h('b', { text: 'Falta pouco: ' }), issues.map(function (x) { return x[1]; }).join(' ')]) : h('p', { class: 'muted', text: future ? 'A promoção entra no ar sozinha em ' + A.when(p.startsAt) + '.' : 'Ao publicar, a promoção aparece na loja na hora.' }),
        h('p', { class: 'hint', text: 'Se outro desconto valer para o mesmo produto, eles não se somam: o cliente vê o menor preço.' })];
    }
    function draw() {
      if (pv && step !== 5) { pv.destroy(); pv = null; }
      stepper.hidden = step < 0;
      stepper.replaceChildren.apply(stepper, PSTEPS.map(function (s, i) { return h('li', {}, [h('button', { type: 'button', class: 'step' + (i === step ? ' on' : '') + (i < step ? ' past' : ''), 'aria-current': i === step ? 'step' : undefined, onclick: function () { go(i); } }, [h('span', { class: 'step-n', text: String(i + 1) }), h('span', { text: s })])]); }));
      body.replaceChildren.apply(body, step < 0 ? stepTemplate() : [stepName, stepProducts, stepDiscount, stepPeriod, stepShowcase, stepPreview, stepPublish][step]());
      drawNav();
    }
    async function save(btn, publish) {
      var issues = problems(6);
      if (publish && issues.length) { toast(issues[0][1], 'warn'); go(issues[0][0]); return; }
      if (!p.name.trim()) { toast('Dê um nome antes de salvar.', 'warn'); go(0); return; }
      applyDiscount();
      await A.run(btn, publish ? 'Publicando…' : 'Salvando…', async function () {
        try {
          var r = await apiField('/api/admin/promotions/' + (publish ? 'publish' : 'save'), { id: isNew ? undefined : id, payload: p });
          A.setDirty(false); await A.loadAll();
          var future = p.startsAt && Date.parse(p.startsAt) > Date.now();
          toast(publish ? (future ? 'Promoção agendada para ' + A.when(p.startsAt) + '.' : 'Promoção no ar.') : 'Rascunho salvo. A promoção ainda não aparece na loja.', null, publish && !future ? { label: 'Ver na loja', run: function () { window.open('/', '_blank', 'noopener'); } } : null);
          location.hash = '#/promocoes/' + r.id;
        } catch (e) { throw e; }
      }).catch(function () {});
    }
    function drawNav() {
      var b = [], last = step === PSTEPS.length - 1, future = p.startsAt && Date.parse(p.startsAt) > Date.now();
      if (src) {
        b.push(h('button', { type: 'button', class: 'btn ghost danger', text: 'Excluir', onclick: async function () {
          if (!await A.confirmDialog('Excluir “' + p.name + '”?', 'A promoção sai da loja e os preços normais voltam na hora.', 'Excluir', true)) return;
          var x = this; await A.run(x, 'Excluindo…', async function () { await api('/api/admin/promotions/delete', { id: id }); A.setDirty(false); await A.loadAll(); location.hash = '#/promocoes';
            toast('Promoção excluída.', null, { label: 'Desfazer', run: async function () { try { var v = await api('/api/admin/promotions/versions?id=' + encodeURIComponent(id)); var r = await api('/api/admin/promotions/restore', { versionId: v[0].id }); await A.loadAll(); location.hash = '#/promocoes/' + r.id; toast('Restaurada como rascunho.'); } catch (e) { toast(e.message, 'error'); } } }); }).catch(function () {});
        } }));
        b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Duplicar', onclick: async function () { try { var x = await api('/api/admin/promotions/duplicate', { id: id }); A.setDirty(false); await A.loadAll(); toast('Cópia criada como rascunho.'); location.hash = '#/promocoes/' + x.id; } catch (e) { toast(e.message, 'error'); } } }));
        if (src.live) b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Encerrar agora', onclick: async function () {
          if (!await A.confirmDialog('Encerrar “' + p.name + '” agora?', 'Os preços normais voltam na hora. A promoção continua salva.', 'Encerrar')) return;
          var x = this; await A.run(x, 'Encerrando…', async function () { await api('/api/admin/promotions/unpublish', { id: id }); await A.loadAll(); toast('Promoção encerrada. Preços normais de volta.'); A.route(); }).catch(function () {});
        } }));
      }
      b.push(h('span', { class: 'bar-gap' }));
      if (step >= 0) {
        if (step > 0) b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Voltar', onclick: function () { go(step - 1); } }));
        b.push(h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho', onclick: function () { save(this, false); } }));
        if (!last) b.push(h('button', { type: 'button', class: 'btn', text: 'Continuar', onclick: function () { var bad = problems(step).filter(function (x) { return x[0] === step; }); if (bad.length) return toast(bad[0][1], 'warn'); go(step + 1); } }));
        else b.push(h('button', { type: 'button', class: 'btn', text: future ? 'Agendar promoção' : src && src.live ? 'Publicar alterações' : 'Publicar agora', onclick: function () { save(this, true); } }));
        if (!last && src && src.live) b.push(h('button', { type: 'button', class: 'btn', text: 'Publicar alterações', onclick: function () { save(this, true); } }));
      }
      nav.replaceChildren.apply(nav, b);
    }
    var startTemplate = new URLSearchParams(location.hash.split('?')[1] || '').get('modelo');
    main.append(h('div', { class: 'wizard' }, [h('a', { class: 'back-link', href: '#/promocoes' }, [svg('left'), 'Promoções']), h('h1', { class: 'wiz-title', text: isNew ? 'Criar promoção' : p.name }), src ? h('div', { class: 'status-line' }, statusOf(src, 'promotion')) : null, stepper, body]), nav);
    if (isNew && startTemplate && startTemplate !== 'escolher' && CAMPAIGNS[startTemplate]) { Object.assign(p, CAMPAIGNS[startTemplate][2]()); step = 0; }
    draw();
    window.addEventListener('hashchange', function once() { if (pv) pv.destroy(); window.removeEventListener('hashchange', once); });
  }

  A.previewPane = previewPane;
  window.AcantoAdminSite = { sections: sectionsView, promotions: promotionsView };
})();
