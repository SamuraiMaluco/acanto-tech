/* Painel administrativo da Acanto Tech.
   Pensado para quem não é técnico: formulários em linguagem simples, nada de JSON, HTML ou código.
   Todo conteúdo digitado é inserido com textContent/valores de campo (nunca como HTML).
   A autorização continua 100% no servidor (e-mail autorizado + verificação + código TOTP). */
(function () {
  'use strict';
  var api = window.AcantoAuth.api;
  var app = document.getElementById('app');
  var data = { me: null, categories: [], products: [], blocks: [], media: [], audit: [] };
  var dirty = false;

  /* ---------- utilidades ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k]; if (v === undefined || v === null || v === false) return;
      if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    [].concat(kids || []).forEach(function (c) { if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  function toast(msg, kind, action) {
    var t = h('p', { class: 'toast' + (kind ? ' ' + kind : '') }, [msg]);
    if (action) { t.classList.add('has-action'); t.append(h('button', { type: 'button', text: action.label, onclick: function () { action.run(); t.remove(); } })); t.style.pointerEvents = 'auto'; }
    document.getElementById('toasts').append(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, action ? 8000 : 4200);
  }
  function money(cents) { return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function centsFrom(str) {
    var s = String(str || '').replace(/[^\d,.-]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s); return isFinite(n) ? Math.round(n * 100) : NaN;
  }
  function reais(cents) { return cents ? (cents / 100).toFixed(2).replace('.', ',') : '0,00'; }
  function slug(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80); }
  function hex(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#888888'; }
  function ytId(v) {
    v = String(v || '').trim(); if (!v) return '';
    if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    var m = v.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : null;
  }
  function toLocalInput(iso) {
    if (!iso) return ''; var d = new Date(iso), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }
  function when(iso) { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  async function run(btn, label, fn) {
    var old = btn.textContent; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = label;
    try { return await fn(); } catch (e) { toast(e.message, 'error'); throw e; }
    finally { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = old; }
  }
  function field(label, input, hint) {
    var id = input.id || ('f' + Math.random().toString(36).slice(2, 8)); input.id = id;
    return h('div', { class: 'afield' }, [h('label', { for: id, text: label }), input, hint ? h('small', { class: 'hint', text: hint }) : null]);
  }
  function toggle(label, checked, hint) {
    var input = h('input', { type: 'checkbox', role: 'switch', checked: checked });
    return { el: h('label', { class: 'switch' }, [input, h('span', { class: 'track-ui', 'aria-hidden': 'true' }), h('span', {}, [h('b', { text: label }), hint ? h('small', { text: hint }) : null])]), input: input };
  }
  function confirmDialog(title, text, okLabel, danger) {
    return new Promise(function (resolve) {
      var d = h('dialog', { class: 'acanto-dialog confirm', 'aria-labelledby': 'cf-t' });
      var ok = h('button', { type: 'button', class: 'btn' + (danger ? ' danger' : ''), text: okLabel, onclick: function () { resolve(true); d.close(); } });
      var no = h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { resolve(false); d.close(); } });
      d.append(h('h2', { id: 'cf-t', text: title }), h('p', { class: 'muted', text: text }), h('div', { class: 'cf-actions' }, [no, ok]));
      d.addEventListener('close', function () { resolve(false); d.remove(); });
      document.body.append(d); d.showModal(); no.focus();
    });
  }
  function art(color) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 40 40'); s.setAttribute('aria-hidden', 'true');
    var r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('x', '12'); r.setAttribute('y', '4'); r.setAttribute('width', '16'); r.setAttribute('height', '32'); r.setAttribute('rx', '4'); r.setAttribute('fill', hex(color));
    s.append(r); return s;
  }
  function thumbOf(p) { var src = (p.colors[0] && p.colors[0][2]) || (p.gallery && p.gallery[0]); return src ? h('img', { src: src, alt: '', loading: 'lazy' }) : art(p.colors[0] && p.colors[0][1]); }
  var TYPE_LABEL = { phone: 'Celular', tablet: 'Tablet', laptop: 'Notebook', buds: 'Fones', watch: 'Relógio', moto: 'Moto elétrica' };
  var KIND = {
    shelf: ['Prateleira', 'Uma seleção de produtos em carrossel ou grade.'],
    promotion: ['Promoção', 'Produtos com preço promocional e nome próprio.'],
    campaign: ['Campanha', 'Temporada como Black Friday, Natal, lançamento ou queima de estoque.'],
    banner: ['Banner', 'Imagem de destaque. Sem imagem e sem produtos, vira uma barra de anúncio no topo.'],
    video: ['Vídeo', 'Vídeo do YouTube, carregado só quando o cliente clicar.'],
    popup: ['Pop-up', 'Imagem ou vídeo em janela, uma vez por visita.']
  };
  var ACTION = { 'section.publish': 'Espaço publicado', 'section.draft': 'Espaço salvo como rascunho', 'section.unpublish': 'Espaço despublicado', 'section.hide': 'Espaço ocultado', 'section.show': 'Espaço exibido', 'section.reorder': 'Ordem dos espaços alterada', 'section.duplicate': 'Espaço duplicado', 'section.delete': 'Espaço excluído', 'section.restore': 'Versão de espaço restaurada', 'promotion.publish': 'Promoção publicada', 'promotion.draft': 'Promoção salva como rascunho', 'promotion.unpublish': 'Promoção encerrada', 'promotion.duplicate': 'Promoção duplicada', 'promotion.delete': 'Promoção excluída', 'promotion.restore': 'Versão de promoção restaurada', 'media.upload-video': 'Vídeo enviado', 'product.publish': 'Produto publicado/salvo', 'product.draft': 'Produto salvo como rascunho', 'product.save': 'Produto salvo', 'product.archive': 'Produto despublicado', 'category.save': 'Categoria salva', 'content.publish': 'Conteúdo publicado', 'content.draft': 'Conteúdo salvo como rascunho', 'content.save': 'Conteúdo salvo', 'content.delete': 'Conteúdo excluído', 'media.upload': 'Imagem enviada', 'admin.unlock': 'Painel desbloqueado' };
  function blockStatus(b) {
    var now = Date.now();
    if (!b.published) return ['Rascunho', 'draft'];
    if (b.endsAt && Date.parse(b.endsAt) <= now) return ['Encerrado', 'ended'];
    if (b.startsAt && Date.parse(b.startsAt) > now) return ['Agendado', 'scheduled'];
    return ['No ar', 'live'];
  }
  var PATHS = { close: 'M5 5l10 10M15 5L5 15', left: 'M12.5 4.5L7 10l5.5 5.5', up: 'M4.5 12.5L10 7l5.5 5.5', down: 'M4.5 7.5L10 13l5.5-5.5', grip: 'M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01', lock: 'M6 9V6.5a4 4 0 0 1 8 0V9M5 9h10v7H5z', copy: 'M7 7h9v9H7zM4 13V4h9', eye: 'M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z', eyeOff: 'M3 3l14 14M8.3 5.1A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.3 2.9M5.2 6.6A14 14 0 0 0 2 10s3 5.5 8 5.5c1.2 0 2.3-.3 3.3-.8', plus: 'M10 4v12M4 10h12', history: 'M3.5 10a6.5 6.5 0 1 0 2-4.7M3.5 3.5v3h3M10 6.5V10l2.5 1.5', desktop: 'M3 4.5h14v9H3zM7.5 16.5h5M10 13.5v3', mobile: 'M6.5 2.5h7v15h-7zM9.5 14.5h1' };
  function svg(name, label) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'ico');
    if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', PATHS[name]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', name === 'grip' ? '2.6' : '1.7'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p); return s;
  }
  function iconBtn(name, label, onclick, cls) { return h('button', { type: 'button', class: 'icon-btn-a ' + (cls || ''), 'aria-label': label, title: label, onclick: onclick }, [svg(name)]); }
  function pill(text, cls) { return h('span', { class: 'pill ' + cls, text: text }); }

  async function uploadFiles(files, kind) {
    var urls = [], video = kind === 'video';
    for (var i = 0; i < files.length; i++) {
      if (video && files[i].size > 60 * 1024 * 1024) throw new Error('O vídeo ' + files[i].name + ' passa de 60 MB. Exporte em 1080p MP4 (H.264) para reduzir.');
      if (!video && files[i].size > 8 * 1024 * 1024) throw new Error('A imagem ' + files[i].name + ' passa de 8 MB.');
      var f = new FormData(); f.append('file', files[i]);
      var r = await fetch(video ? '/api/admin/upload-video' : '/api/admin/upload', { method: 'POST', body: f, credentials: 'same-origin' });
      var d = {}; try { d = await r.json(); } catch (e) { /* vazio */ }
      if (!r.ok) throw new Error((d.error || 'Falha no envio') + ' (' + files[i].name + ')');
      urls.push(d.url); data.media.unshift({ url: d.url, kind: video ? 'video' : 'image', createdAt: new Date().toISOString() });
    }
    return urls;
  }
  // Seletor da biblioteca de mídias (com envio de novas imagens).
  function pickMedia(multiple, kind) {
    kind = kind || 'image'; var video = kind === 'video';
    var list = function () { return data.media.filter(function (m) { return (m.kind || 'image') === kind; }); };
    return new Promise(function (resolve) {
      var chosen = [];
      var d = h('dialog', { class: 'acanto-dialog picker', 'aria-labelledby': 'pk-t' });
      var grid = h('div', { class: 'media-grid' });
      var file = h('input', { type: 'file', accept: video ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp', multiple: multiple ? true : undefined, class: 'sr-only', id: 'pk-file' });
      var upl = h('label', { for: 'pk-file', class: 'btn ghost', text: 'Enviar do computador' });
      var done = h('button', { type: 'button', class: 'btn', text: 'Usar selecionadas', disabled: true, onclick: function () { resolve(chosen); d.close(); } });
      function draw() {
        grid.replaceChildren();
        if (!list().length) grid.append(h('p', { class: 'muted', text: video ? 'Nenhum vídeo ainda. Envie o primeiro.' : 'Nenhuma imagem ainda. Envie a primeira.' }));
        list().forEach(function (m) {
          var on = chosen.indexOf(m.url) > -1;
          grid.append(h('button', { type: 'button', class: 'media-item' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': (video ? 'Vídeo' : 'Imagem') + ' enviado em ' + when(m.createdAt), onclick: function () {
            if (!multiple) { resolve([m.url]); d.close(); return; }
            var i = chosen.indexOf(m.url); if (i > -1) chosen.splice(i, 1); else chosen.push(m.url);
            done.disabled = !chosen.length; draw();
          } }, [video ? h('video', { src: m.url, preload: 'metadata', muted: true }) : h('img', { src: m.url, alt: '', loading: 'lazy' })]));
        });
      }
      file.addEventListener('change', async function () {
        if (!file.files.length) return; upl.textContent = 'Enviando…';
        try { var urls = await uploadFiles(file.files, kind); toast(video ? 'Vídeo enviado.' : urls.length > 1 ? urls.length + ' imagens enviadas.' : 'Imagem enviada.'); if (!multiple) { resolve(urls); d.close(); return; } chosen = chosen.concat(urls); done.disabled = false; draw(); }
        catch (e) { toast(e.message, 'error'); } finally { upl.textContent = 'Enviar do computador'; file.value = ''; }
      });
      d.append(h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', onclick: function () { d.close(); } }, [svg('close')]),
        h('h2', { id: 'pk-t', text: video ? 'Escolha um vídeo' : multiple ? 'Escolha as fotos' : 'Escolha uma imagem' }),
        h('p', { class: 'muted small', text: video ? 'MP4 (H.264) ou WebM de até 60 MB. Para celular, prefira vídeos curtos e em 1080p.' : 'JPG, PNG ou WebP de até 8 MB. As fotos são otimizadas automaticamente.' }),
        h('div', { class: 'pk-bar' }, [file, upl]), grid, multiple ? h('div', { class: 'cf-actions' }, [done]) : null);
      d.addEventListener('close', function () { resolve([]); d.remove(); });
      document.body.append(d); draw(); d.showModal();
    });
  }

  /* ---------- acesso ---------- */
  function gateScreen(title, text, actions) {
    app.className = 'adm-gate';
    app.replaceChildren(h('div', { class: 'gate-card' }, [h('a', { class: 'logo', href: '/' }, ['acanto', h('b', { text: 'tech' })]), h('h1', { text: title }), h('p', { class: 'muted', text: text })].concat(actions)));
  }
  async function start() {
    try { data.me = await api('/api/me'); } catch (e) { gateScreen('Sem conexão', e.message, [h('button', { class: 'btn', text: 'Tentar novamente', onclick: start })]); return; }
    var me = data.me;
    if (!me.user) return gateScreen('Administração', 'Entre com a conta do administrador para continuar.', [h('button', { class: 'btn full', text: 'Entrar', onclick: function () { window.AcantoAuth.open({ opener: this }); } }), h('a', { class: 'back', href: '/', text: 'Voltar à loja' })]);
    if (!me.admin) return gateScreen('Acesso restrito', 'A conta ' + me.user.email + ' não tem permissão de administração.', [h('button', { class: 'btn ghost full', text: 'Trocar de conta', onclick: function () { window.AcantoAuth.open({ opener: this }); } }), h('a', { class: 'back', href: '/', text: 'Voltar à loja' })]);
    if (!me.unlocked) {
      var code = h('input', { id: 'otp', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '\\d{6}', class: 'otp', 'aria-describedby': 'otp-hint' });
      var go = h('button', { type: 'submit', class: 'btn full', text: 'Desbloquear painel' });
      var form = h('form', { class: 'otp-form' }, [field('Código de 6 dígitos', code), h('small', { id: 'otp-hint', class: 'hint', text: 'Abra o aplicativo autenticador e digite o código atual.' }), go]);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!/^\d{6}$/.test(code.value)) { toast('Digite os 6 números do aplicativo autenticador.', 'warn'); code.focus(); return; }
        run(go, 'Verificando…', async function () { await api('/api/admin/unlock', { code: code.value }); await start(); }).catch(function () { code.select(); });
      });
      gateScreen('Confirme que é você', 'Por segurança, o painel pede um código do autenticador a cada sessão.', [form]);
      code.focus(); return;
    }
    await loadAll();
    shell();
  }
  async function loadAll() {
    var r = await Promise.all([api('/api/admin/catalog'), api('/api/admin/content'), api('/api/admin/media').catch(function () { return []; }), api('/api/admin/audit').catch(function () { return []; }),
      api('/api/admin/sections').catch(function () { return []; }), api('/api/admin/promotions').catch(function () { return []; })]);
    data.categories = r[0].categories; data.products = r[0].products; data.blocks = r[1]; data.media = r[2]; data.audit = r[3]; data.sections = r[4]; data.promotions = r[5];
  }

  /* ---------- estrutura ---------- */
  var NAV = [['painel', 'Painel'], ['site', 'Personalizar site'], ['promocoes', 'Promoções'], ['produtos', 'Produtos'], ['categorias', 'Categorias'], ['midia', 'Imagens e vídeos'], ['historico', 'Histórico']];
  var main;
  function shell() {
    app.className = 'adm';
    var navItems = NAV.concat(data.blocks.length ? [['conteudo', 'Blocos antigos']] : []);
    var nav = h('nav', { class: 'adm-nav', 'aria-label': 'Seções do painel' }, navItems.map(function (n) { return h('a', { href: '#/' + n[0], 'data-sec': n[0], text: n[1] }); }));
    main = h('main', { class: 'adm-main', id: 'adm-main', tabindex: '-1' });
    app.replaceChildren(
      h('aside', { class: 'adm-side' }, [h('a', { class: 'logo', href: '#/painel' }, ['acanto', h('b', { text: 'tech' })]), nav,
        h('div', { class: 'adm-foot' }, [h('a', { href: '/', target: '_blank', rel: 'noopener', text: 'Ver a loja' }), h('span', { class: 'muted small', text: data.me.user.email }), h('button', { type: 'button', class: 'link-btn', text: 'Sair', onclick: async function () { await api('/api/auth/sign-out', {}); location.reload(); } })])]),
      main);
    route();
  }
  window.addEventListener('hashchange', function (e) {
    if (dirty && !confirm('Há alterações não salvas. Sair mesmo assim?')) { history.replaceState(null, '', e.oldURL.slice(e.oldURL.indexOf('#'))); return; }
    dirty = false; route();
  });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  function route() {
    if (!main) return;
    var parts = (location.hash.replace(/^#\/?/, '').split('?')[0] || 'painel').split('/'), sec = parts[0], id = parts.slice(1).join('/');
    document.querySelectorAll('.adm-nav a').forEach(function (a) { if (a.dataset.sec === sec) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    main.replaceChildren();
    var ext = { site: window.AcantoAdminSite && window.AcantoAdminSite.sections, promocoes: window.AcantoAdminSite && window.AcantoAdminSite.promotions };
    if (ext[sec]) { ext[sec](main, id); main.focus({ preventScroll: true }); window.scrollTo(0, 0); return; }
    ({ painel: viewDash, produtos: id ? function () { viewProduct(id); } : viewProducts, categorias: viewCategories, conteudo: id ? function () { viewBlock(id); } : viewBlocks, midia: viewMedia, historico: viewHistory }[sec] || viewDash)();
    main.focus({ preventScroll: true }); window.scrollTo(0, 0);
  }
  function head(title, sub, actions) { return h('header', { class: 'adm-head' }, [h('div', {}, [h('h1', { text: title }), sub ? h('p', { class: 'muted', text: sub }) : null]), h('div', { class: 'adm-actions' }, actions || [])]); }

  /* ---------- painel ---------- */
  function viewDash() {
    var P = data.products, B = data.blocks;
    var stats = [
      ['Publicados', P.filter(function (p) { return p.published; }).length, '#/produtos?publicados'],
      ['Rascunhos', P.filter(function (p) { return !p.published; }).length, '#/produtos?rascunhos'],
      ['Indisponíveis', P.filter(function (p) { return p.published && !p.available; }).length, '#/produtos?indisponiveis'],
      ['Espaços no ar', (data.sections || []).filter(function (r) { return r.live && !r.hidden; }).length, '#/site'],
      ['Promoções no ar', (data.promotions || []).filter(function (r) { var l = r.live, n = Date.now(); return l && (!l.startsAt || Date.parse(l.startsAt) <= n) && (!l.endsAt || Date.parse(l.endsAt) > n); }).length, '#/promocoes']
    ];
    main.append(head('Olá.', 'Resumo da loja agora.', [h('a', { class: 'btn ghost', href: '#/promocoes/nova', text: 'Nova promoção' }), h('a', { class: 'btn ghost', href: '#/site/novo', text: 'Novo espaço' }), h('a', { class: 'btn', href: '#/produtos/novo', text: 'Novo produto' })]),
      h('div', { class: 'stats' }, stats.map(function (s) { return h('a', { class: 'stat', href: s[2] }, [h('b', { text: String(s[1]) }), h('span', { text: s[0] })]); })));
    if (!P.filter(function (p) { return p.published; }).length) main.append(h('div', { class: 'note' }, [h('b', { text: 'Nenhum produto publicado. ' }), 'A loja continua no ar com o topo, a animação e as seções institucionais; o catálogo mostra um aviso para falar pelo WhatsApp.']));
    var recent = h('ol', { class: 'timeline' }, data.audit.slice(0, 8).map(function (a) { return h('li', {}, [h('b', { text: ACTION[a.action] || a.action }), h('span', { text: ' ' + a.resource }), h('time', { text: when(a.createdAt) })]); }));
    main.append(h('section', { class: 'adm-card' }, [h('h2', { text: 'Atividade recente' }), data.audit.length ? recent : h('p', { class: 'muted', text: 'Nada registrado ainda.' }), h('a', { class: 'more', href: '#/historico', text: 'Ver histórico completo' })]),
      h('section', { class: 'adm-card subtle' }, [h('h2', { text: 'Ainda não disponível no painel' }), h('p', { class: 'muted', text: 'Lista de clientes, indicadores de visitas e acompanhamento de pedidos. Exibir ou ocultar preços e o número do WhatsApp são definidos nas variáveis do servidor (SHOW_PRICES e STORE_WHATSAPP).' })]));
  }

  /* ---------- produtos ---------- */
  function viewProducts() {
    var q = h('input', { type: 'search', placeholder: 'Buscar por nome', 'aria-label': 'Buscar produtos', class: 'adm-search' });
    var initial = (location.hash.split('?')[1] || 'todos');
    var filter = h('select', { 'aria-label': 'Filtrar' }, [['todos', 'Todos'], ['publicados', 'Publicados'], ['rascunhos', 'Rascunhos'], ['indisponiveis', 'Indisponíveis']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    filter.value = initial;
    var list = h('div', { class: 'list' });
    function draw() {
      var t = slug(q.value), f = filter.value;
      var rows = data.products.filter(function (p) {
        if (t && slug(p.name).indexOf(t) < 0) return false;
        if (f === 'publicados') return p.published; if (f === 'rascunhos') return !p.published; if (f === 'indisponiveis') return p.published && !p.available; return true;
      });
      list.replaceChildren.apply(list, rows.length ? rows.map(function (p) {
        var cat = data.categories.filter(function (c) { return c.id === p.cat; })[0];
        return h('a', { class: 'list-row', href: '#/produtos/' + p.id }, [h('span', { class: 'lthumb' }, [thumbOf(p)]),
          h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: [cat ? cat.name : p.cat, p.cond, p.badge].filter(Boolean).join(' · ') })]),
          h('span', { class: 'lprice', text: money(p.priceCents) }),
          h('span', { class: 'lstatus' }, [p.published ? pill('Publicado', 'live') : pill('Rascunho', 'draft'), !p.available ? pill('Indisponível', 'ended') : null])]);
      }) : [h('p', { class: 'empty-list', text: data.products.length ? 'Nenhum produto com esse filtro.' : 'Nenhum produto cadastrado. Crie o primeiro.' })]);
    }
    q.addEventListener('input', draw); filter.addEventListener('change', draw);
    main.append(head('Produtos', data.products.length + ' cadastrados. Rascunhos não aparecem na loja.', [h('a', { class: 'btn', href: '#/produtos/novo', text: 'Novo produto' })]), h('div', { class: 'toolbar' }, [q, filter]), list);
    draw();
  }

  function rowsEditor(title, rows, cols, addLabel, onChange) {
    var box = h('div', { class: 'rows' });
    function draw() {
      box.replaceChildren();
      rows.forEach(function (r, i) {
        var line = h('div', { class: 'row-line' });
        cols.forEach(function (c) { line.append(c.render(r, i, function () { onChange && onChange(); })); });
        line.append(h('button', { type: 'button', class: 'icon-x', 'aria-label': 'Remover linha ' + (i + 1), onclick: function () { rows.splice(i, 1); dirty = true; draw(); onChange && onChange(); } }, [svg('close')]));
        box.append(line);
      });
    }
    draw();
    return { el: h('div', {}, [title ? h('h3', { class: 'sub', text: title }) : null, box, h('button', { type: 'button', class: 'btn ghost small', text: addLabel, onclick: function () { rows.push(cols.map(function (c) { return c.empty; })); dirty = true; draw(); onChange && onChange(); var last = box.lastChild && box.lastChild.querySelector('input'); if (last) last.focus(); } })]), redraw: draw };
  }
  function txt(i, label, ph) { return { empty: '', render: function (r, _, ch) { var e = h('input', { value: r[i], placeholder: ph, 'aria-label': label, maxlength: '160' }); e.addEventListener('input', function () { r[i] = e.value; dirty = true; ch(); }); return e; } }; }
  function brlCol(i, label) { return { empty: 0, render: function (r, _, ch) { var e = h('input', { value: reais(r[i]), inputmode: 'decimal', 'aria-label': label, class: 'money' }); e.addEventListener('input', function () { var c = centsFrom(e.value); r[i] = isNaN(c) ? 0 : c; dirty = true; ch(); }); return e; } }; }

  function viewProduct(id) {
    var isNew = id === 'novo', src = isNew ? null : data.products.filter(function (p) { return p.id === id; })[0];
    if (!isNew && !src) { main.append(head('Produto não encontrado'), h('a', { class: 'btn ghost', href: '#/produtos', text: 'Voltar aos produtos' })); return; }
    if (!data.categories.length) { main.append(head('Crie uma categoria primeiro'), h('p', { class: 'muted', text: 'Todo produto pertence a uma categoria (iPhone, Mac…).' }), h('a', { class: 'btn', href: '#/categorias', text: 'Ir para categorias' })); return; }
    var p = JSON.parse(JSON.stringify(src || { id: '', cat: data.categories[0].id, name: '', cond: 'Lacrado', priceCents: 0, colors: [['Preto', '#2a2a2f']], options: [{ label: 'Armazenamento', ask: 'Quanto espaço você precisa?', values: [['128GB', 0]] }], specs: [], lenses: 2, published: false, available: true, featured: false, position: data.products.length, badge: '', gallery: [], videoId: '' }));
    p.gallery = p.gallery || []; p.badge = p.badge || ''; p.videoId = p.videoId || '';
    var preview = h('div', { class: 'preview-card' });

    var name = h('input', { value: p.name, required: true, maxlength: '160', placeholder: 'iPhone 17 Pro Max' });
    var idIn = h('input', { value: p.id, maxlength: '80', pattern: '[a-z0-9-]+', readonly: isNew ? undefined : true });
    var cat = h('select', {}, data.categories.map(function (c) { return h('option', { value: c.id, text: c.name }); })); cat.value = p.cat;
    var cond = h('input', { value: p.cond, list: 'conds', maxlength: '40' });
    var conds = h('datalist', { id: 'conds' }, ['Lacrado', 'Seminovo', 'CPO', 'Vitrine', '0 km'].map(function (c) { return h('option', { value: c }); }));
    var price = h('input', { value: reais(p.priceCents), inputmode: 'decimal', class: 'money' });
    var badge = h('input', { value: p.badge, maxlength: '40', placeholder: 'Ex.: Lançamento, Últimas unidades' });
    var pos = h('input', { type: 'number', value: String(p.position), min: '0', max: '100000' });
    var lenses = h('select', {}, [1, 2, 3].map(function (n) { return h('option', { value: String(n), text: n + (n > 1 ? ' câmeras' : ' câmera') }); })); lenses.value = String(p.lenses);
    var video = h('input', { value: p.videoId ? 'https://youtu.be/' + p.videoId : '', placeholder: 'Link do YouTube (opcional)' });
    var avail = toggle('Disponível para venda', p.available, 'Desligado: aparece como “Indisponível” e o cliente pode perguntar sobre reposição.');
    var feat = toggle('Destaque no topo', p.featured, 'Entra no carrossel principal da página inicial.');

    name.addEventListener('input', function () { if (isNew) idIn.value = slug(name.value); });
    [name, idIn, cat, cond, price, badge, pos, lenses, video, avail.input, feat.input].forEach(function (e) { e.addEventListener('input', function () { dirty = true; drawPreview(); }); e.addEventListener('change', function () { dirty = true; drawPreview(); }); });

    // cores com foto
    var colorsBox = h('div', { class: 'rows' });
    function drawColors() {
      colorsBox.replaceChildren();
      p.colors.forEach(function (c, i) {
        var n = h('input', { value: c[0], 'aria-label': 'Nome da cor ' + (i + 1), maxlength: '60' });
        var k = h('input', { type: 'color', value: hex(c[1]), 'aria-label': 'Tom da cor ' + (i + 1) });
        n.addEventListener('input', function () { c[0] = n.value; dirty = true; drawPreview(); });
        k.addEventListener('input', function () { c[1] = k.value; dirty = true; drawPreview(); });
        var ph = h('button', { type: 'button', class: 'photo-slot', 'aria-label': c[2] ? 'Trocar foto da cor' : 'Adicionar foto da cor', onclick: async function () { var u = await pickMedia(false); if (u[0]) { c[2] = u[0]; dirty = true; drawColors(); drawPreview(); } } }, [c[2] ? h('img', { src: c[2], alt: '' }) : h('span', { text: '+ Foto' })]);
        var rm = c[2] ? h('button', { type: 'button', class: 'link-btn', text: 'Tirar foto', onclick: function () { c.length = 2; dirty = true; drawColors(); drawPreview(); } }) : null;
        colorsBox.append(h('div', { class: 'row-line color-line' }, [k, n, ph, rm, p.colors.length > 1 ? h('button', { type: 'button', class: 'icon-x', 'aria-label': 'Remover cor ' + (c[0] || i + 1), onclick: function () { p.colors.splice(i, 1); dirty = true; drawColors(); drawPreview(); } }, [svg('close')]) : null]));
      });
    }
    drawColors();

    // opções (armazenamento, condição…)
    var optsBox = h('div', {});
    function drawOpts() {
      optsBox.replaceChildren();
      p.options.forEach(function (o, oi) {
        var lab = h('input', { value: o.label, maxlength: '160', placeholder: 'Armazenamento' }), ask = h('input', { value: o.ask, maxlength: '160', placeholder: 'Quanto espaço você precisa?' });
        lab.addEventListener('input', function () { o.label = lab.value; dirty = true; }); ask.addEventListener('input', function () { o.ask = ask.value; dirty = true; });
        var vals = rowsEditor('', o.values, [txt(0, 'Opção', '256GB'), brlCol(1, 'Acréscimo em reais')], '+ Opção', drawPreview);
        optsBox.append(h('fieldset', { class: 'opt-group' }, [h('legend', { text: 'Grupo ' + (oi + 1) }),
          h('div', { class: 'grid2' }, [field('Nome do grupo', lab), field('Pergunta ao cliente', ask)]),
          h('p', { class: 'hint', text: 'Acréscimo sobre o preço base (0 = incluso).' }), vals.el,
          h('button', { type: 'button', class: 'link-btn danger-link', text: 'Remover grupo', onclick: function () { p.options.splice(oi, 1); dirty = true; drawOpts(); } })]));
      });
      if (p.options.length < 8) optsBox.append(h('button', { type: 'button', class: 'btn ghost small', text: '+ Grupo de opções', onclick: function () { p.options.push({ label: '', ask: '', values: [['', 0]] }); dirty = true; drawOpts(); } }));
    }
    drawOpts();

    var galBox = h('div', { class: 'gallery-edit' });
    function drawGallery() {
      galBox.replaceChildren();
      p.gallery.forEach(function (u, i) {
        galBox.append(h('figure', {}, [h('img', { src: u, alt: 'Foto ' + (i + 1) }), h('div', { class: 'gal-ctl' }, [
          i ? h('button', { type: 'button', 'aria-label': 'Mover para a esquerda', onclick: function () { p.gallery.splice(i - 1, 0, p.gallery.splice(i, 1)[0]); dirty = true; drawGallery(); } }, [svg('left')]) : null,
          h('button', { type: 'button', 'aria-label': 'Remover foto ' + (i + 1), onclick: function () { p.gallery.splice(i, 1); dirty = true; drawGallery(); drawPreview(); } }, [svg('close')])])]));
      });
      if (p.gallery.length < 12) galBox.append(h('button', { type: 'button', class: 'photo-slot big', onclick: async function () { var u = await pickMedia(true); if (u.length) { p.gallery = p.gallery.concat(u).slice(0, 12); dirty = true; drawGallery(); drawPreview(); } } }, [h('span', { text: '+ Fotos' })]));
    }
    drawGallery();
    var specs = rowsEditor('', p.specs, [txt(0, 'Campo', 'Tela'), txt(1, 'Valor', '6,9" Super Retina XDR')], '+ Linha da ficha');

    function drawPreview() {
      preview.replaceChildren(h('h3', { class: 'pv-title', text: 'Prévia do cartão' }), h('div', { class: 'pv-img' + (avail.input.checked ? '' : ' out') }, [p.colors[0] && p.colors[0][2] ? h('img', { src: p.colors[0][2], alt: '' }) : p.gallery[0] ? h('img', { src: p.gallery[0], alt: '' }) : art(p.colors[0] && p.colors[0][1])]),
        h('p', { class: 'tags' }, [h('span', { class: 'cond', text: cond.value || 'Condição' }), badge.value ? h('span', { class: 'badge', text: badge.value }) : null]),
        h('b', { text: name.value || 'Nome do produto' }), h('small', { class: 'muted', text: (p.options[0] && p.options[0].values[0] ? p.options[0].values[0][0] + ' · ' : '') + p.colors.length + (p.colors.length > 1 ? ' cores' : ' cor') }),
        h('div', { class: 'dots' }, p.colors.map(function (c) { var i = h('i'); i.style.background = hex(c[1]); return i; })));
    }
    drawPreview();

    function collect(publish) {
      var cents = centsFrom(price.value), vid = ytId(video.value);
      var err = !name.value.trim() ? [name, 'Dê um nome ao produto.'] : !/^[a-z0-9-]{1,80}$/.test(idIn.value) ? [idIn, 'O endereço aceita apenas letras minúsculas, números e hífens.'] :
        (isNew && data.products.some(function (x) { return x.id === idIn.value; })) ? [idIn, 'Já existe um produto com este endereço.'] :
        isNaN(cents) || cents < 0 ? [price, 'Confira o preço (ex.: 7.999,00).'] : !cond.value.trim() ? [cond, 'Informe a condição (Lacrado, Seminovo…).'] :
        vid === null ? [video, 'Link do YouTube não reconhecido.'] :
        p.colors.some(function (c) { return !String(c[0]).trim(); }) ? [colorsBox, 'Toda cor precisa de um nome.'] :
        p.options.some(function (o) { return !o.label.trim() || !o.ask.trim() || !o.values.length || o.values.some(function (v) { return !String(v[0]).trim(); }); }) ? [optsBox, 'Preencha nome, pergunta e opções de cada grupo (ou remova o grupo).'] :
        p.specs.some(function (s) { return !String(s[0]).trim(); }) ? [specs.el, 'Toda linha da ficha precisa de um campo.'] : null;
      if (err) { toast(err[1], 'warn'); (err[0].querySelector ? (err[0].querySelector('input') || err[0]) : err[0]).focus(); return null; }
      return { id: idIn.value, cat: cat.value, name: name.value.trim(), cond: cond.value.trim(), priceCents: cents, colors: p.colors, options: p.options, specs: p.specs, lenses: +lenses.value, published: publish, available: avail.input.checked, featured: feat.input.checked, position: Math.max(0, +pos.value || 0), badge: badge.value.trim(), gallery: p.gallery, videoId: vid || '' };
    }
    async function save(btn, publish, label) {
      var body = collect(publish); if (!body) return;
      await run(btn, label, async function () {
        await api('/api/admin/products', body); dirty = false;
        await loadAll(); toast(publish ? 'Produto publicado. Já aparece na loja.' : 'Rascunho salvo. Não aparece na loja.');
        if (isNew) location.hash = '#/produtos/' + body.id; else route();
      });
    }
    var actions = [];
    if (src && src.published) {
      actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Despublicar', onclick: async function () {
        if (!await confirmDialog('Despublicar produto?', 'Ele sai da loja na hora, mas continua salvo aqui como rascunho.', 'Despublicar')) return;
        var b = this; await run(b, 'Despublicando…', async function () { await api('/api/admin/archive', { id: src.id }); dirty = false; await loadAll(); toast('Produto despublicado.'); route(); });
      } }));
      actions.push(h('button', { type: 'button', class: 'btn', text: 'Salvar alterações', onclick: function () { save(this, true, 'Salvando…'); } }));
    } else {
      actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho', onclick: function () { save(this, false, 'Salvando…'); } }));
      actions.push(h('button', { type: 'button', class: 'btn', text: 'Publicar', onclick: function () { save(this, true, 'Publicando…'); } }));
    }
    var catType = function () { var c = data.categories.filter(function (x) { return x.id === cat.value; })[0]; return c ? c.type : 'phone'; };
    var lensField = field('Câmeras na ilustração', lenses, 'Usado só quando não há foto.');
    function syncLens() { lensField.hidden = catType() !== 'phone'; } cat.addEventListener('change', syncLens); syncLens();

    main.append(
      head(isNew ? 'Novo produto' : p.name, isNew ? 'Comece como rascunho; publique quando estiver pronto.' : null, [h('a', { class: 'btn ghost', href: '#/produtos', text: 'Voltar' })]),
      h('div', { class: 'status-line' }, [src ? (src.published ? pill('Publicado', 'live') : pill('Rascunho', 'draft')) : pill('Novo', 'draft'), src && src.published ? h('a', { href: '/#p-' + src.id, target: '_blank', rel: 'noopener', text: 'Ver na loja' }) : null]),
      h('div', { class: 'editor' }, [
        h('div', { class: 'editor-main' }, [
          h('section', { class: 'adm-card' }, [h('h2', { text: 'Informações' }), field('Nome', name), h('div', { class: 'grid2' }, [field('Categoria', cat), field('Condição', cond)]), conds,
            h('div', { class: 'grid2' }, [field('Preço base no Pix (R$)', price, 'Valor da configuração mais barata.'), field('Selo (opcional)', badge)]),
            h('div', { class: 'grid2' }, [field('Endereço na loja', idIn, isNew ? 'Gerado pelo nome. Não muda depois de criado.' : 'Fixo para não quebrar links compartilhados.'), field('Ordem na lista', pos, 'Menor aparece primeiro.')])]),
          h('section', { class: 'adm-card' }, [h('h2', { text: 'Situação' }), avail.el, feat.el]),
          h('section', { class: 'adm-card' }, [h('h2', { text: 'Cores' }), h('p', { class: 'hint', text: 'A foto de cada cor aparece quando o cliente escolhe a cor. Sem foto, a loja usa uma ilustração.' }), colorsBox,
            h('button', { type: 'button', class: 'btn ghost small', text: '+ Cor', onclick: function () { p.colors.push(['', '#888888']); dirty = true; drawColors(); drawPreview(); } }), lensField]),
          h('section', { class: 'adm-card' }, [h('h2', { text: 'Opções de compra' }), h('p', { class: 'hint', text: 'Armazenamento, condição, tamanho… O cliente escolhe uma opção de cada grupo.' }), optsBox]),
          h('section', { class: 'adm-card' }, [h('h2', { text: 'Fotos adicionais e vídeo' }), galBox, field('Vídeo do produto', video, 'Cole o link do YouTube. Ele só carrega quando o cliente clicar.')]),
          h('section', { class: 'adm-card' }, [h('h2', { text: 'Ficha do produto' }), specs.el])
        ]),
        h('aside', { class: 'editor-side' }, [preview])
      ]),
      h('div', { class: 'savebar' }, actions));
  }

  /* ---------- categorias ---------- */
  function viewCategories() {
    var list = h('div', { class: 'list' });
    function line(c, isNew) {
      var n = h('input', { value: c.name, maxlength: '160', 'aria-label': 'Nome', placeholder: 'Ex.: Patinetes' });
      var s = h('input', { value: c.short || '', maxlength: '40', 'aria-label': 'Nome curto no menu', placeholder: 'Curto (opcional)' });
      var t = h('select', { 'aria-label': 'Tipo de ilustração' }, Object.keys(TYPE_LABEL).map(function (k) { return h('option', { value: k, text: TYPE_LABEL[k] }); })); t.value = c.type;
      var save = h('button', { type: 'button', class: 'btn small', text: isNew ? 'Criar' : 'Salvar' });
      save.addEventListener('click', function () {
        if (!n.value.trim()) { toast('Dê um nome à categoria.', 'warn'); n.focus(); return; }
        var id = isNew ? slug(n.value) : c.id;
        if (isNew && data.categories.some(function (x) { return x.id === id; })) { toast('Já existe uma categoria com esse nome.', 'warn'); return; }
        var body = { id: id, name: n.value.trim(), type: t.value }; if (s.value.trim()) body.short = s.value.trim();
        run(save, 'Salvando…', async function () { await api('/api/admin/categories', body); await loadAll(); toast(isNew ? 'Categoria criada.' : 'Categoria salva.'); route(); });
      });
      var count = data.products.filter(function (p) { return p.cat === c.id; }).length;
      return h('div', { class: 'cat-line' }, [n, s, t, h('span', { class: 'muted small', text: isNew ? '' : count + (count === 1 ? ' produto' : ' produtos') }), save]);
    }
    data.categories.forEach(function (c) { list.append(line(c)); });
    main.append(head('Categorias', 'Aparecem no menu e nas prateleiras da loja, na ordem de criação. Categorias sem produto publicado ficam ocultas na loja.'),
      h('div', { class: 'cat-line cat-head', 'aria-hidden': 'true' }, [h('span', { text: 'Nome' }), h('span', { text: 'Nome curto' }), h('span', { text: 'Ilustração' }), h('span'), h('span')]), list,
      h('section', { class: 'adm-card' }, [h('h2', { text: 'Nova categoria' }), line({ name: '', short: '', type: 'phone' }, true)]));
  }

  /* ---------- página inicial (blocos) ---------- */
  function viewBlocks() {
    var sorted = data.blocks.slice().sort(function (a, b) { return a.position - b.position || a.id.localeCompare(b.id); });
    main.append(head('Página inicial', null, [h('a', { class: 'btn', href: '#/conteudo/novo', text: 'Novo conteúdo' })]),
      h('div', { class: 'note' }, ['O topo com o carrossel, a animação 3D do celular, o catálogo e as seções institucionais são fixos e protegidos. Os conteúdos abaixo entram logo depois do carrossel, na ordem definida.']),
      h('div', { class: 'list' }, sorted.length ? sorted.map(function (b) {
        var st = blockStatus(b), sw = h('span', { class: 'lthumb swatch' }); sw.style.background = hex(b.accent);
        return h('a', { class: 'list-row', href: '#/conteudo/' + b.id }, [sw, h('span', { class: 'lmain' }, [h('b', { text: b.title }), h('small', { text: KIND[b.kind][0] + (b.productIds.length ? ' · ' + b.productIds.length + (b.productIds.length === 1 ? ' produto' : ' produtos') : '') + (b.endsAt ? ' · até ' + when(b.endsAt) : '') })]), h('span', { class: 'lprice', text: 'Ordem ' + b.position }), h('span', { class: 'lstatus' }, [pill(st[0], st[1])])]);
      }) : [h('p', { class: 'empty-list', text: 'Nenhum conteúdo ainda. Crie uma prateleira, promoção ou campanha.' })]));
  }

  function viewBlock(id) {
    var isNew = id === 'novo', src = isNew ? null : data.blocks.filter(function (b) { return b.id === id; })[0];
    if (!isNew && !src) { main.append(head('Conteúdo não encontrado'), h('a', { class: 'btn ghost', href: '#/conteudo', text: 'Voltar' })); return; }
    var b = JSON.parse(JSON.stringify(src || { id: '', kind: 'shelf', title: '', text: '', published: false, position: data.blocks.length, startsAt: null, endsAt: null, countdown: false, productIds: [], image: '', videoId: '', accent: '#f7d046', layout: 'carousel', discounts: {} }));
    var kindBox = h('div', { class: 'kinds', role: 'radiogroup', 'aria-label': 'Tipo de conteúdo' });
    Object.keys(KIND).forEach(function (k) {
      var r = h('input', { type: 'radio', name: 'kind', value: k, checked: b.kind === k, class: 'sr-only', id: 'k-' + k });
      r.addEventListener('change', function () { b.kind = k; dirty = true; sync(); });
      kindBox.append(h('label', { for: 'k-' + k, class: 'kind' }, [r, h('b', { text: KIND[k][0] }), h('small', { text: KIND[k][1] })]));
    });
    var title = h('input', { value: b.title, maxlength: '120', placeholder: 'Ex.: Semana Black Acanto' });
    var text = h('textarea', { maxlength: '500', rows: '3', placeholder: 'Uma frase curta e direta.' }); text.value = b.text;
    var starts = h('input', { type: 'datetime-local', value: toLocalInput(b.startsAt) }), ends = h('input', { type: 'datetime-local', value: toLocalInput(b.endsAt) });
    var cd = toggle('Mostrar contagem regressiva', b.countdown, 'Precisa de data de término.');
    var accent = h('input', { type: 'color', value: hex(b.accent), 'aria-label': 'Cor de destaque' });
    var presets = h('div', { class: 'presets' }, [['#f7d046', 'Amarelo da marca'], ['#ff5a36', 'Black / urgência'], ['#2fbf71', 'Natal'], ['#f5f5f7', 'Neutro']].map(function (pr) {
      var bt = h('button', { type: 'button', 'aria-label': pr[1], title: pr[1], onclick: function () { accent.value = pr[0]; dirty = true; drawPreview(); } }); bt.style.background = pr[0]; return bt;
    }));
    var layout = h('select', {}, [h('option', { value: 'carousel', text: 'Carrossel (rolagem lateral)' }), h('option', { value: 'grid', text: 'Grade' })]); layout.value = b.layout;
    var video = h('input', { value: b.videoId ? 'https://youtu.be/' + b.videoId : '', placeholder: 'Link do YouTube' });
    var pos = h('input', { type: 'number', value: String(b.position), min: '0', max: '10000' });
    var imgBox = h('div', { class: 'img-pick' });
    function drawImg() {
      imgBox.replaceChildren(b.image ? h('img', { src: b.image, alt: '' }) : h('span', { class: 'muted small', text: 'Sem imagem' }),
        h('button', { type: 'button', class: 'btn ghost small', text: b.image ? 'Trocar imagem' : 'Escolher imagem', onclick: async function () { var u = await pickMedia(false); if (u[0]) { b.image = u[0]; dirty = true; drawImg(); drawPreview(); } } }),
        b.image ? h('button', { type: 'button', class: 'link-btn', text: 'Remover', onclick: function () { b.image = ''; dirty = true; drawImg(); drawPreview(); } }) : null);
    }
    drawImg();
    var prodQ = h('input', { type: 'search', placeholder: 'Filtrar produtos', 'aria-label': 'Filtrar produtos' });
    var prodList = h('div', { class: 'prod-pick' });
    function drawProducts() {
      var t = slug(prodQ.value), promo = b.kind === 'promotion' || b.kind === 'campaign';
      prodList.replaceChildren();
      data.products.filter(function (p) { return !t || slug(p.name).indexOf(t) > -1 || b.productIds.indexOf(p.id) > -1; }).forEach(function (p) {
        var on = b.productIds.indexOf(p.id) > -1;
        var cb = h('input', { type: 'checkbox', checked: on, 'aria-label': 'Incluir ' + p.name });
        cb.addEventListener('change', function () {
          if (cb.checked) b.productIds.push(p.id); else { b.productIds.splice(b.productIds.indexOf(p.id), 1); delete b.discounts[p.id]; }
          dirty = true; drawProducts(); drawPreview();
        });
        var promoIn = null;
        if (on && promo) {
          promoIn = h('input', { inputmode: 'decimal', class: 'money', value: b.discounts[p.id] ? reais(b.discounts[p.id]) : '', placeholder: 'Preço promo', 'aria-label': 'Preço promocional de ' + p.name });
          promoIn.addEventListener('input', function () { var c = centsFrom(promoIn.value); if (isNaN(c) || !promoIn.value.trim()) delete b.discounts[p.id]; else b.discounts[p.id] = c; dirty = true; });
        }
        prodList.append(h('label', { class: 'pp' + (on ? ' on' : '') + (p.published ? '' : ' draft') }, [cb, h('span', { class: 'lthumb' }, [thumbOf(p)]), h('span', { class: 'lmain' }, [h('b', { text: p.name }), h('small', { text: money(p.priceCents) + (p.published ? '' : ' · rascunho (não aparece)') })]), promoIn]));
      });
      if (!data.products.length) prodList.append(h('p', { class: 'muted', text: 'Cadastre produtos para montar prateleiras.' }));
    }
    prodQ.addEventListener('input', drawProducts);
    var preview = h('div', { class: 'block-preview' });
    function drawPreview() {
      preview.style.setProperty('--campaign-accent', accent.value);
      var k = b.kind, bar = k === 'banner' && !b.image && !b.productIds.length;
      preview.replaceChildren(h('h3', { class: 'pv-title', text: 'Prévia' }), bar
        ? h('div', { class: 'pv-bar' }, [h('b', { text: title.value || 'Título' }), ' ', text.value])
        : h('div', { class: 'pv-block kind-' + k }, [k === 'popup' ? h('small', { class: 'muted', text: 'Abre em janela, uma vez por visita' }) : null, h('h3', { text: title.value || 'Título' }), text.value ? h('p', { text: text.value }) : null,
            cd.input.checked && ends.value ? h('p', { class: 'pv-timer', text: '3d 04h 12min' }) : null, b.image ? h('img', { src: b.image, alt: '' }) : null,
            b.productIds.length ? h('p', { class: 'muted small', text: b.productIds.length + (b.productIds.length === 1 ? ' produto em ' : ' produtos em ') + (layout.value === 'grid' ? 'grade' : 'carrossel') }) : null]));
    }
    [title, text, starts, ends, cd.input, accent, layout, video, pos].forEach(function (e) { e.addEventListener('input', function () { dirty = true; drawPreview(); sync(); }); e.addEventListener('change', function () { drawPreview(); sync(); }); });
    var secProducts = h('section', { class: 'adm-card' }, [h('h2', { text: 'Produtos' }), h('p', { class: 'hint', id: 'promo-hint' }), field('Disposição', layout), prodQ, prodList]);
    var secMedia = h('section', { class: 'adm-card' }, [h('h2', { text: 'Imagem e vídeo' }), imgBox, field('Vídeo', video, 'Cole o link do YouTube.')]);
    var publishBtn = h('button', { type: 'button', class: 'btn' });
    function sync() {
      var promo = b.kind === 'promotion' || b.kind === 'campaign';
      document.getElementById('promo-hint') && (document.getElementById('promo-hint').textContent = promo ? 'Preço promocional é opcional e precisa ser menor ou igual ao preço base. Ele vale só enquanto este conteúdo estiver no ar.' : 'Escolha os produtos que aparecem neste bloco.');
      secProducts.hidden = b.kind === 'video' || b.kind === 'popup';
      var future = starts.value && new Date(starts.value) > new Date();
      publishBtn.textContent = src && src.published ? (future ? 'Salvar agendamento' : 'Salvar alterações') : (future ? 'Agendar publicação' : 'Publicar agora');
      drawProducts();
    }

    function collect(publish) {
      var vid = ytId(video.value), s = fromLocalInput(starts.value), e = fromLocalInput(ends.value), bid = isNew ? slug(title.value) : b.id;
      var err = !title.value.trim() ? [title, 'Dê um título.'] : !bid ? [title, 'Use letras ou números no título.'] :
        (isNew && data.blocks.some(function (x) { return x.id === bid; })) ? [title, 'Já existe um conteúdo com esse título. Mude o título.'] :
        vid === null ? [video, 'Link do YouTube não reconhecido.'] : (s && e && s >= e) ? [ends, 'O término precisa ser depois do início.'] :
        (cd.input.checked && !e) ? [ends, 'Para a contagem regressiva, defina o término.'] :
        (b.kind === 'popup' && !b.image && !vid) ? [video, 'O pop-up precisa de uma imagem ou de um vídeo.'] :
        (b.kind === 'video' && !vid) ? [video, 'Informe o link do vídeo.'] : null;
      var bad = Object.keys(b.discounts).filter(function (pid) { var pr = data.products.filter(function (x) { return x.id === pid; })[0]; return !pr || b.discounts[pid] < 1 || b.discounts[pid] > pr.priceCents; })[0];
      if (!err && bad) err = [prodList, 'O preço promocional de um produto está acima do preço base.'];
      if (err) { toast(err[1], 'warn'); (err[0].querySelector ? (err[0].querySelector('input') || err[0]) : err[0]).focus(); return null; }
      var promo = b.kind === 'promotion' || b.kind === 'campaign', ids = (b.kind === 'video' || b.kind === 'popup') ? [] : b.productIds;
      return { id: bid, kind: b.kind, title: title.value.trim(), text: text.value.trim(), published: publish, position: Math.max(0, +pos.value || 0), startsAt: s, endsAt: e, countdown: cd.input.checked && !!e, productIds: ids, image: b.image || '', videoId: vid || '', accent: hex(accent.value), layout: layout.value, discounts: promo ? b.discounts : {} };
    }
    async function save(btn, publish, label, msg) {
      var body = collect(publish); if (!body) return;
      await run(btn, label, async function () { await api('/api/admin/content', body); dirty = false; await loadAll(); toast(msg || (publish ? (body.startsAt && Date.parse(body.startsAt) > Date.now() ? 'Agendado para ' + when(body.startsAt) + '.' : 'Publicado. Já está na loja.') : 'Rascunho salvo.')); if (isNew) location.hash = '#/conteudo/' + body.id; else route(); });
    }
    publishBtn.addEventListener('click', function () { save(publishBtn, true, 'Salvando…'); });
    var actions = [];
    if (src) actions.push(h('button', { type: 'button', class: 'btn ghost danger', text: 'Excluir', onclick: async function () {
      if (!await confirmDialog('Excluir “' + src.title + '”?', 'Ele sai da loja e do painel. Você pode desfazer logo em seguida.', 'Excluir', true)) return;
      var bt = this; await run(bt, 'Excluindo…', async function () {
        var r = await api('/api/admin/content/delete', { id: src.id }); dirty = false; await loadAll(); location.hash = '#/conteudo';
        toast('Conteúdo excluído.', null, { label: 'Desfazer', run: async function () { try { await api('/api/admin/content', r.deleted); await loadAll(); route(); toast('Conteúdo restaurado.'); } catch (e) { toast(e.message, 'error'); } } });
      });
    } }));
    if (src && src.published) actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Despublicar', onclick: function () { save(this, false, 'Despublicando…', 'Despublicado. Continua salvo como rascunho.'); } }));
    else actions.push(h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho', onclick: function () { save(this, false, 'Salvando…'); } }));
    actions.push(publishBtn);
    var st = src ? blockStatus(src) : ['Novo', 'draft'];
    main.append(head(isNew ? 'Novo conteúdo' : b.title, null, [h('a', { class: 'btn ghost', href: '#/conteudo', text: 'Voltar' })]),
      h('div', { class: 'status-line' }, [pill(st[0], st[1])]),
      h('div', { class: 'editor' }, [h('div', { class: 'editor-main' }, [
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Tipo' }), kindBox]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Texto' }), field('Título (nome da promoção ou campanha)', title), field('Texto (opcional)', text)]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Período' }), h('p', { class: 'hint', text: 'Deixe em branco para ficar no ar até você despublicar. Horário de Brasília do seu computador.' }), h('div', { class: 'grid2' }, [field('Começa em', starts), field('Termina em', ends)]), cd.el]),
        secProducts, secMedia,
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Aparência' }), h('div', { class: 'grid2' }, [field('Cor de destaque', accent, 'Usada só no título, no selo e no contador deste bloco.'), field('Ordem', pos, 'Menor aparece primeiro.')]), presets])
      ]), h('aside', { class: 'editor-side' }, [preview])]),
      h('div', { class: 'savebar' }, actions));
    sync(); drawPreview();
  }

  /* ---------- imagens ---------- */
  function viewMedia() {
    var grid = h('div', { class: 'media-grid big' });
    var file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, class: 'sr-only', id: 'm-file' });
    var vfile = h('input', { type: 'file', accept: 'video/mp4,video/webm', class: 'sr-only', id: 'm-vfile' });
    var lab = h('label', { for: 'm-file', class: 'btn', text: 'Enviar imagens' }), vlab = h('label', { for: 'm-vfile', class: 'btn ghost', text: 'Enviar vídeo' });
    function draw() {
      grid.replaceChildren.apply(grid, data.media.length ? data.media.map(function (m) {
        var v = m.kind === 'video';
        return h('figure', { class: 'media-item' }, [v ? h('video', { src: m.url, preload: 'metadata', muted: true, controls: true }) : h('img', { src: m.url, alt: '', loading: 'lazy' }), h('figcaption', { class: 'muted small', text: (v ? 'Vídeo · ' : '') + when(m.createdAt) })]);
      }) : [h('p', { class: 'empty-list', text: 'Nenhuma mídia enviada ainda. Envie fotos dos produtos e vídeos para usar no site.' })]);
    }
    function wire(input, label, kind, idle) {
      input.addEventListener('change', async function () {
        if (!input.files.length) return; label.textContent = 'Enviando…';
        try { var u = await uploadFiles(input.files, kind); toast(kind === 'video' ? 'Vídeo enviado.' : u.length + (u.length > 1 ? ' imagens enviadas.' : ' imagem enviada.')); draw(); }
        catch (e) { toast(e.message, 'error'); } finally { label.textContent = idle; input.value = ''; }
      });
    }
    wire(file, lab, 'image', 'Enviar imagens'); wire(vfile, vlab, 'video', 'Enviar vídeo');
    main.append(head('Imagens e vídeos', 'Biblioteca usada em produtos, espaços, banners, promoções e pop-ups. Imagens JPG, PNG ou WebP até 8 MB (otimizadas para WebP). Vídeos MP4 ou WebM até 60 MB.', [file, vfile, vlab, lab]), grid);
    draw();
  }


  /* ---------- histórico ---------- */
  function viewHistory() {
    main.append(head('Histórico', 'As últimas 100 ações administrativas.'),
      data.audit.length ? h('table', { class: 'adm-table' }, [h('thead', {}, [h('tr', {}, [h('th', { text: 'Quando' }), h('th', { text: 'O que' }), h('th', { text: 'Item' })])]),
        h('tbody', {}, data.audit.map(function (a) { return h('tr', {}, [h('td', { text: when(a.createdAt) }), h('td', { text: ACTION[a.action] || a.action }), h('td', { text: a.resource })]); }))]) : h('p', { class: 'empty-list', text: 'Nada registrado ainda.' }));
  }

  window.AcantoAdmin = { h: h, svg: svg, iconBtn: iconBtn, toast: toast, api: api, run: run, field: field, toggle: toggle, confirmDialog: confirmDialog, pickMedia: pickMedia, data: data, when: when,
    toLocalInput: toLocalInput, fromLocalInput: fromLocalInput, ytId: ytId, slug: slug, hex: hex, money: money, centsFrom: centsFrom, reais: reais, pill: pill, head: head, loadAll: loadAll,
    setDirty: function (v) { dirty = v; }, isDirty: function () { return dirty; }, route: function () { route(); } };
  start().catch(function (e) { gateScreen('Algo deu errado', e.message, [h('button', { class: 'btn', text: 'Tentar novamente', onclick: start })]); });
})();
