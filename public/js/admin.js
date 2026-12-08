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
  function vimeoId(v) {
    v = String(v || '').trim(); if (/^\d{6,12}$/.test(v)) return v;
    var u; try { u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { return null; }
    if (!/^(www\.|player\.)?vimeo\.com$/.test(u.hostname)) return null;
    var m = u.pathname.match(/^\/(?:video\/)?(\d{6,12})(?:\/|$)/); return m ? m[1] : null;
  }
  function ytId(v) {
    v = String(v || '').trim(); if (!v) return '';
    if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    var u; try { u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { return null; }
    var host = u.hostname.replace(/^(www|m|music)\./, ''), m;
    if (host === 'youtu.be') m = u.pathname.match(/^\/([A-Za-z0-9_-]{11})/);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') m = u.pathname === '/watch' ? [0, u.searchParams.get('v')] : u.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
    return m && /^[A-Za-z0-9_-]{11}$/.test(m[1] || '') ? m[1] : null;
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
  var TYPE_LABEL = { phone: 'Celular', tablet: 'Tablet', laptop: 'Notebook', computer: 'Computador', monitor: 'Monitor', tv: 'Televisor', console: 'Console', buds: 'Fones sem fio', audio: 'Áudio', watch: 'Relógio', accessory: 'Acessório', moto: 'Moto elétrica', other: 'Outro' };
  var KIND = {
    shelf: ['Prateleira', 'Uma seleção de produtos em carrossel ou grade.'],
    promotion: ['Promoção', 'Produtos com preço promocional e nome próprio.'],
    campaign: ['Campanha', 'Temporada como Black Friday, Natal, lançamento ou queima de estoque.'],
    banner: ['Banner', 'Imagem de destaque. Sem imagem e sem produtos, vira uma barra de anúncio no topo.'],
    video: ['Vídeo', 'Vídeo do YouTube, carregado só quando o cliente clicar.'],
    popup: ['Pop-up', 'Imagem ou vídeo em janela, uma vez por visita.']
  };
  var ACTION = { 'product.quick': 'Preços e estoque atualizados', 'product.discount': 'Desconto de produto alterado', 'product.discount-off': 'Desconto de produto desligado', 'settings.save': 'Configurações da loja salvas',
    'shelf.add': 'Produto colocado em prateleira', 'shelf.remove': 'Produto tirado de prateleira', 'product.bulk.discount': 'Desconto aplicado em vários produtos', 'product.bulk.discountOff': 'Descontos desligados em vários produtos',
    'product.bulk.available': 'Disponibilidade alterada em vários produtos', 'product.bulk.publish': 'Visibilidade alterada em vários produtos', 'product.bulk.category': 'Categoria alterada em vários produtos', 'product.bulk.priceVisibility': 'Exibição de preço alterada em vários produtos', 'site.publish': 'Site publicado', 'category.save': 'Categoria salva', 'section.publish': 'Espaço publicado', 'section.draft': 'Espaço salvo como rascunho', 'section.unpublish': 'Espaço despublicado', 'section.hide': 'Espaço ocultado', 'section.show': 'Espaço exibido', 'section.reorder': 'Ordem dos espaços alterada', 'section.duplicate': 'Espaço duplicado', 'section.delete': 'Espaço excluído', 'section.restore': 'Versão de espaço restaurada', 'promotion.publish': 'Promoção publicada', 'promotion.draft': 'Promoção salva como rascunho', 'promotion.unpublish': 'Promoção encerrada', 'promotion.duplicate': 'Promoção duplicada', 'promotion.delete': 'Promoção excluída', 'promotion.restore': 'Versão de promoção restaurada', 'media.upload-video': 'Vídeo enviado', 'product.publish': 'Produto publicado/salvo', 'product.draft': 'Produto salvo como rascunho', 'product.save': 'Produto salvo', 'product.archive': 'Produto despublicado', 'category.save': 'Categoria salva', 'content.publish': 'Conteúdo publicado', 'content.draft': 'Conteúdo salvo como rascunho', 'content.save': 'Conteúdo salvo', 'content.delete': 'Conteúdo excluído', 'media.upload': 'Imagem enviada', 'media.cutout': 'Fundo removido de uma foto (nova versão)', 'media.replace': 'Foto trocada nos produtos', 'media.delete': 'Mídia excluída', 'media.cleanup': 'Armazenamento limpo', 'media.cutout-replace': 'Foto sem fundo substituída (mesmo endereço)', 'admin.unlock': 'Painel desbloqueado' };
  function blockStatus(b) {
    var now = Date.now();
    if (!b.published) return ['Rascunho', 'draft'];
    if (b.endsAt && Date.parse(b.endsAt) <= now) return ['Encerrado', 'ended'];
    if (b.startsAt && Date.parse(b.startsAt) > now) return ['Agendado', 'scheduled'];
    return ['No ar', 'live'];
  }
  var PATHS = { close: 'M5 5l10 10M15 5L5 15', left: 'M12.5 4.5L7 10l5.5 5.5', up: 'M4.5 12.5L10 7l5.5 5.5', down: 'M4.5 7.5L10 13l5.5-5.5', grip: 'M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01', lock: 'M6 9V6.5a4 4 0 0 1 8 0V9M5 9h10v7H5z', copy: 'M7 7h9v9H7zM4 13V4h9', eye: 'M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z', eyeOff: 'M3 3l14 14M8.3 5.1A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.3 2.9M5.2 6.6A14 14 0 0 0 2 10s3 5.5 8 5.5c1.2 0 2.3-.3 3.3-.8', plus: 'M10 4v12M4 10h12', history: 'M3.5 10a6.5 6.5 0 1 0 2-4.7M3.5 3.5v3h3M10 6.5V10l2.5 1.5', desktop: 'M3 4.5h14v9H3zM7.5 16.5h5M10 13.5v3', mobile: 'M6.5 2.5h7v15h-7zM9.5 14.5h1', undo: 'M7.5 5.5L4 9l3.5 3.5M4 9h8a4 4 0 0 1 0 8h-2', redo: 'M12.5 5.5L16 9l-3.5 3.5M16 9H8a4 4 0 0 0 0 8h2', check: 'M4.5 10.5l3.5 3.5 7.5-8', pencil: 'M13.5 3.5l3 3L7 16H4v-3zM11.5 5.5l3 3', tag: 'M10.5 3H17v6.5l-8 8L3 11.5zM13.5 6.5h.01', more: 'M4.5 10h.01M10 10h.01M15.5 10h.01', archive: 'M3 4.5h14v3.5H3zM4.5 8v7.5h11V8M8 11h4', trash: 'M4 6h12M8 6V4h4v2M5.5 6l1 10.5h7l1-10.5', play: 'M7 5v10l8-5z' };
  function svg(name, label) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'ico');
    if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', PATHS[name]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', name === 'grip' || name === 'more' ? '2.8' : '1.7'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p); return s;
  }
  function iconBtn(name, label, onclick, cls) { return h('button', { type: 'button', class: 'icon-btn-a ' + (cls || ''), 'aria-label': label, title: label, onclick: onclick }, [svg(name)]); }
  function pill(text, cls) { return h('span', { class: 'pill ' + cls, text: text }); }

  async function uploadFiles(files, kind, source) {
    var urls = [], video = kind === 'video';
    for (var i = 0; i < files.length; i++) {
      if (video && files[i].size > 60 * 1024 * 1024) throw new Error('O vídeo ' + files[i].name + ' passa de 60 MB. Exporte em 1080p MP4 (H.264) para reduzir.');
      if (!video && files[i].size > 8 * 1024 * 1024) throw new Error('A imagem ' + files[i].name + ' passa de 8 MB.');
      var f = new FormData(); f.append('file', files[i]); if (source && !video) f.append('source', source);
      var r = await fetch(video ? '/api/admin/upload-video' : '/api/admin/upload', { method: 'POST', body: f, credentials: 'same-origin' });
      var d = {}; try { d = await r.json(); } catch (e) { /* vazio */ }
      if (!r.ok) throw new Error((d.error || 'Falha no envio') + ' (' + files[i].name + ')');
      urls.push(d.url);
      if (d.reused) toast('“' + files[i].name + '” já estava na biblioteca: foi usado o mesmo arquivo, sem cópia.');
      if (!data.media.some(function (m) { return m.url === d.url; })) data.media.unshift({ url: d.url, kind: video ? 'video' : 'image', createdAt: new Date().toISOString(), source: d.source || null, edited: !!d.source, size: files[i].size });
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
        h('p', { class: 'muted small', text: video ? 'MP4 (H.264) ou WebM de até 60 MB. Para celular, prefira vídeos curtos e em 1080p.' : 'JPG, PNG ou WebP de até 8 MB. As fotos são otimizadas automaticamente; PNG ou WebP com fundo transparente aparecem recortados na loja.' }),
        h('div', { class: 'pk-bar' }, [file, upl]), grid, multiple ? h('div', { class: 'cf-actions' }, [done]) : null);
      d.addEventListener('close', function () { resolve([]); d.remove(); });
      document.body.append(d); draw(); d.showModal();
    });
  }

  /* ---------- acesso ---------- */
  function gateScreen(title, text, actions) {
    app.className = 'adm-gate';
    app.replaceChildren(h('div', { class: 'gate-card' }, [h('a', { class: 'logo', href: '/' }, ['Acanto', h('b', { text: 'Tech' })]), h('h1', { text: title }), h('p', { class: 'muted', text: text })].concat(actions)));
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
    data.editor = await api('/api/admin/site/editor').catch(function () { return { working: null }; });
    var st = await api('/api/admin/settings').catch(function () { return null; });
    data.settings = st ? st.settings : null; data.envShowPrices = st ? st.envShowPrices : false; data.pricesPublic = st ? st.pricesPublic : false;
    data.shelves = await api('/api/admin/shelves').catch(function () { return []; });
    data.siteChanged = !!data.editor.working;
  }

  /* ---------- estrutura ---------- */
  var NAV = [['painel', 'Início'], ['produtos', 'Produtos'], ['precos', 'Preços e estoque'], ['promocoes', 'Promoções'], ['site', 'Meu site'], ['midia', 'Fotos e vídeos'], ['privacidade', 'Privacidade'], ['historico', 'Histórico']];
  var main;
  function shell() {
    app.className = 'adm';
    var navItems = NAV.concat(data.blocks.length ? [['conteudo', 'Blocos antigos']] : []);
    var nav = h('nav', { class: 'adm-nav', 'aria-label': 'Seções do painel' }, navItems.map(function (n) { return h('a', { href: '#/' + n[0], 'data-sec': n[0], text: n[1] }); }));
    main = h('main', { class: 'adm-main', id: 'adm-main', tabindex: '-1' });
    app.replaceChildren(
      h('aside', { class: 'adm-side' }, [h('a', { class: 'logo', href: '#/painel' }, ['Acanto', h('b', { text: 'Tech' })]), nav,
        h('a', { class: 'btn ghost view-store', href: '/', target: '_blank', rel: 'noopener', text: 'Ver minha loja' }),
        h('div', { class: 'adm-foot' }, [h('span', { class: 'muted small', text: data.me.user.email }), h('button', { type: 'button', class: 'link-btn', text: 'Sair', onclick: async function () { await api('/api/auth/sign-out', {}); location.reload(); } })])]),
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
    var S = window.AcantoAdminSite || {}, P = window.AcantoAdminPages || {};
    var ext = { painel: P.dashboard, produtos: P.products, precos: P.prices, midia: P.media, site: S.sections, promocoes: S.promotions };
    if (sec === 'categorias' || sec === 'conteudo' || sec === 'historico' || sec === 'privacidade') ext[sec] = null;
    if (ext[sec]) { ext[sec](main, id); main.focus({ preventScroll: true }); window.scrollTo(0, 0); return; }
    ({ categorias: viewCategories, conteudo: id ? function () { viewBlock(id); } : viewBlocks, historico: viewHistory, privacidade: viewPrivacy }[sec] || function () { P.dashboard(main); })();
    main.focus({ preventScroll: true }); window.scrollTo(0, 0);
  }
  function head(title, sub, actions) { return h('header', { class: 'adm-head' }, [h('div', {}, [h('h1', { text: title }), sub ? h('p', { class: 'muted', text: sub }) : null]), h('div', { class: 'adm-actions' }, actions || [])]); }

  /* ---------- produtos ---------- */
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

  /* ---------- categorias ---------- */
  function viewCategories() {
    var list = h('div', { class: 'list' });
    var roots = function (exceptId) { return data.categories.filter(function (x) { return !x.parentId && x.id !== exceptId; }); };
    function line(c, isNew) {
      var n = h('input', { value: c.name, maxlength: '160', 'aria-label': 'Nome', placeholder: 'Ex.: Consoles, Monitores, Fones' });
      var s = h('input', { value: c.short || '', maxlength: '40', 'aria-label': 'Nome curto no menu', placeholder: 'Curto (opcional)' });
      var t = h('select', { 'aria-label': 'Ilustração quando não houver foto' }, Object.keys(TYPE_LABEL).map(function (k) { return h('option', { value: k, text: TYPE_LABEL[k] }); })); t.value = TYPE_LABEL[c.type] ? c.type : 'other';
      var par = h('select', { 'aria-label': 'Dentro de' }, [h('option', { value: '', text: 'Categoria principal' })].concat(roots(c.id).map(function (x) { return h('option', { value: x.id, text: 'Dentro de ' + x.name }); }))); par.value = c.parentId || '';
      var save = h('button', { type: 'button', class: 'btn small', text: isNew ? 'Criar' : 'Salvar' });
      save.addEventListener('click', function () {
        if (!n.value.trim()) { toast('Dê um nome à categoria.', 'warn'); n.focus(); return; }
        var id = isNew ? slug(n.value) : c.id;
        if (isNew && data.categories.some(function (x) { return x.id === id; })) { toast('Já existe uma categoria com esse nome.', 'warn'); return; }
        var body = { id: id, name: n.value.trim(), type: t.value, parentId: par.value || null, position: c.position || 0 }; if (s.value.trim()) body.short = s.value.trim();
        run(save, 'Salvando…', async function () { await api('/api/admin/categories', body); await loadAll(); toast(isNew ? 'Categoria criada.' : 'Categoria salva.'); route(); });
      });
      var count = data.products.filter(function (p) { return p.cat === c.id; }).length;
      var del = isNew ? null : h('button', { type: 'button', class: 'icon-x cat-del', 'aria-label': 'Excluir a categoria ' + c.name, title: 'Excluir categoria', onclick: function () { deleteCategory(c, del); } }, [svg('trash')]);
      return h('div', { class: 'cat-line' }, [n, s, par, t, h('span', { class: 'muted small', text: isNew ? '' : count + (count === 1 ? ' produto' : ' produtos') }), h('span', { class: 'cat-acts' }, [save, del])]);
    }
    var ordered = [];
    roots().forEach(function (r) { ordered.push(r); data.categories.filter(function (x) { return x.parentId === r.id; }).forEach(function (x) { ordered.push(x); }); });
    data.categories.filter(function (x) { return ordered.indexOf(x) < 0; }).forEach(function (x) { ordered.push(x); });
    ordered.forEach(function (c) { var l = line(c); if (c.parentId) l.classList.add('sub'); list.append(l); });
    main.append(head('Categorias', 'Crie as categorias que a loja vende, de qualquer marca: smartphones, notebooks, consoles, monitores, acessórios… Subcategorias ficam "dentro de" uma principal. Categorias sem produto publicado ficam ocultas na loja.'),
      h('div', { class: 'cat-line cat-head', 'aria-hidden': 'true' }, [h('span', { text: 'Nome' }), h('span', { text: 'Nome curto' }), h('span', { text: 'Onde fica' }), h('span', { text: 'Ilustração sem foto' }), h('span'), h('span')]), list,
      h('section', { class: 'adm-card' }, [h('h2', { text: 'Nova categoria' }), line({ name: '', short: '', type: 'other', parentId: null }, true)]));
  }

  /* Exclusão de categoria: mostra o impacto real (produtos em todos os estados, subcategorias, links e prateleiras)
     e só exclui com destino para os produtos e para as referências. Nenhum produto é apagado. */
  function deleteCategory(c, btn) {
    run(btn, '…', async function () {
      var r = await api('/api/admin/categories/impact', { id: c.id });
      var pr = r.products, blocking = r.dependencies.filter(function (d) { return d.blocking; }), auto = r.dependencies.filter(function (d) { return !d.blocking; });
      var d = h('dialog', { class: 'acanto-dialog confirm cat-delete', 'aria-labelledby': 'cd-t' });
      var body = h('div', { class: 'cd-body' }), needsTarget = pr.total > 0 || blocking.length > 0;
      var sel = h('select', { id: 'cd-to', required: true }, [h('option', { value: '', text: 'Escolha a categoria…' })].concat(r.targets.map(function (x) { return h('option', { value: x.id, text: x.name }); })));
      var go = h('button', { type: 'button', class: 'btn danger', text: 'Excluir categoria', disabled: needsTarget || r.children.length > 0 });
      var states = [[pr.published, 'publicado', 'publicados'], [pr.hidden, 'oculto', 'ocultos'], [pr.draft, 'rascunho', 'rascunhos'], [pr.archived, 'arquivado', 'arquivados']].filter(function (x) { return x[0]; }).map(function (x) { return x[0] + ' ' + (x[0] === 1 ? x[1] : x[2]); });
      if (r.children.length) body.append(h('p', { class: 'note warn' }, ['Esta categoria tem subcategorias: ', h('b', { text: r.children.map(function (x) { return x.name; }).join(', ') }), '. Mude o “Onde fica” delas (ou exclua) antes.']));
      if (pr.total) body.append(h('p', {}, [h('b', { text: pr.total + (pr.total === 1 ? ' produto está' : ' produtos estão') + ' nesta categoria' }), ' (' + states.join(', ') + '). Nenhum é excluído: eles vão, com fotos, variantes, fichas e preços, para a categoria que você escolher.']));
      else body.append(h('p', { text: 'Nenhum produto nesta categoria.' }));
      if (blocking.length) body.append(h('p', { text: 'Também aponta para ela (passa a apontar para a categoria escolhida):' }), h('ul', { class: 'cd-deps' }, blocking.map(function (x) { return h('li', {}, [h('b', { text: x.where }), ' · ' + x.what]); })));
      if (auto.length) body.append(h('p', { class: 'hint', text: 'A posição e a aparência dela no catálogo completo saem sozinhas.' }));
      if (needsTarget && !r.children.length) body.append(h('div', { class: 'field' }, [h('label', { for: 'cd-to', text: pr.total ? 'Mover produtos e links para' : 'Substituir nos links e prateleiras por' }), sel]));
      body.append(h('p', { class: 'hint', text: needsTarget ? 'O endereço antigo da categoria passa a levar para a escolhida (redirecionamento permanente, bom para o Google).' : 'O endereço antigo da categoria passa a responder que ela não existe mais (código 410), sem levar o visitante para outro lugar sem aviso.' }));
      sel.addEventListener('change', function () { go.disabled = !sel.value; });
      go.addEventListener('click', function () {
        run(go, 'Excluindo…', async function () {
          var res = await api('/api/admin/categories/delete', { id: c.id, confirm: true, moveTo: sel.value || null });
          d.close(); await loadAll();
          toast('Categoria excluída.' + (res.moved ? ' ' + res.moved + (res.moved === 1 ? ' produto foi' : ' produtos foram') + ' para “' + sel.options[sel.selectedIndex].text + '”.' : ''));
          route();
        }).catch(function () {});
      });
      d.append(h('h2', { id: 'cd-t', text: 'Excluir “' + c.name + '”?' }), body, h('div', { class: 'cf-actions' }, [h('button', { type: 'button', class: 'btn ghost', text: 'Cancelar', onclick: function () { d.close(); } }), go]));
      d.addEventListener('close', function () { d.remove(); });
      document.body.append(d); d.showModal(); (needsTarget && !r.children.length ? sel : go).focus();
    }).catch(function () {});
  }

  /* ---------- política de privacidade ----------
     Texto em marcação simples (## título, "- " item, parágrafos). A prévia é montada com elementos e textContent:
     nada do texto vira HTML. Rascunho → publicar, com histórico; a página nunca fica sem política. */
  function legalPreview(box, body) {
    box.replaceChildren(); var list = null;
    function inline(parent, text) {
      text.split(/(https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]|\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b)/i).forEach(function (part, i) {
        if (!part) return;
        if (i % 2) { var a = h('a', { href: /^https:/.test(part) ? part : 'mailto:' + part, target: '_blank', rel: 'noopener', text: part }); parent.append(a); }
        else parent.append(document.createTextNode(part));
      });
    }
    body.replace(/\r/g, '').split('\n').forEach(function (raw) {
      var line = raw.trim();
      if (!line) { list = null; return; }
      if (line.indexOf('## ') === 0) { list = null; var t = h('h2'); inline(t, line.slice(3)); box.append(t); return; }
      if (line.indexOf('- ') === 0) { if (!list) { list = h('ul'); box.append(list); } var li = h('li'); inline(li, line.slice(2)); list.append(li); return; }
      list = null; var p = h('p'); inline(p, line); box.append(p);
    });
  }
  function viewPrivacy() {
    var box = h('div', { class: 'legal-edit' });
    main.append(head('Política de privacidade', 'O texto da página /privacidade, sempre linkada no rodapé da loja. Salve como rascunho, confira a prévia e publique. Mudanças nesta página merecem revisão jurídica.',
      [h('a', { class: 'btn ghost', href: '/privacidade', target: '_blank', rel: 'noopener', text: 'Ver página publicada' })]), box);
    function draw(d) {
      var src = d.draft || d.live, title = h('input', { id: 'lg-title', maxlength: '120', value: src.title });
      var body = h('textarea', { id: 'lg-body', rows: '26', maxlength: '30000', spellcheck: 'true' }); body.value = src.body;
      var prev = h('div', { class: 'doc legal-preview', 'aria-live': 'polite' }), ptitle = h('h1', { text: src.title });
      var count = h('small', { class: 'hint' });
      function sync() { ptitle.textContent = title.value; legalPreview(prev, body.value); count.textContent = body.value.length + ' de 30.000 caracteres'; }
      [title, body].forEach(function (x) { x.addEventListener('input', function () { dirty = true; sync(); }); });
      var status = d.draft ? pill('Rascunho não publicado', 'scheduled') : d.live.isDefault ? pill('Texto inicial do site', 'draft') : pill('Publicada', 'live');
      var saveB = h('button', { type: 'button', class: 'btn ghost', text: 'Salvar rascunho' }), pubB = h('button', { type: 'button', class: 'btn', text: 'Publicar' });
      saveB.addEventListener('click', function () { run(saveB, 'Salvando…', async function () { await api('/api/admin/legal/privacy/save', { title: title.value, body: body.value }); dirty = false; toast('Rascunho salvo. A página publicada não mudou.'); reload(); }).catch(function () {}); });
      pubB.addEventListener('click', function () {
        confirmDialog('Publicar a política de privacidade?', 'O novo texto passa a valer na página /privacidade agora, com a data de hoje. Confira se tudo corresponde ao que a loja realmente faz.', 'Publicar').then(function (go) {
          if (!go) return;
          run(pubB, 'Publicando…', async function () { await api('/api/admin/legal/privacy/publish', { title: title.value, body: body.value }); dirty = false; toast('Política publicada.'); reload(); }).catch(function () {});
        });
      });
      var tools = [h('button', { type: 'button', class: 'link-btn', text: 'Carregar o texto inicial do site', onclick: function () { title.value = d.defaults.title; body.value = d.defaults.body; dirty = true; sync(); toast('Texto inicial carregado no editor. Nada foi salvo ainda.'); } })];
      if (d.draft) tools.push(h('button', { type: 'button', class: 'link-btn danger-link', text: 'Descartar rascunho', onclick: function () { run(this, '…', async function () { await api('/api/admin/legal/privacy/discard', {}); dirty = false; reload(); }).catch(function () {}); } }));
      var hist = h('ol', { class: 'legal-hist' }, d.versions.length ? d.versions.map(function (v) {
        return h('li', {}, [h('span', { text: when(v.createdAt) + ' · ' + ({ publish: 'Publicada', draft: 'Rascunho salvo', restore: 'Restaurada como rascunho' }[v.action] || v.action) }),
          h('button', { type: 'button', class: 'link-btn', text: 'Restaurar como rascunho', onclick: function () { var b = this; run(b, '…', async function () { await api('/api/admin/legal/privacy/restore', { versionId: v.id }); toast('Versão restaurada como rascunho. Publique para valer.'); reload(); }).catch(function () {}); } })]);
      }) : [h('li', { class: 'muted', text: 'Nenhuma versão salva ainda.' })]);
      box.replaceChildren(
        h('div', { class: 'legal-meta' }, [status, h('span', { class: 'muted small', text: d.live.isDefault ? 'Em uso na loja: o texto inicial, de ' + when(d.live.publishedAt).slice(0, 10) + '.' : 'Publicada em ' + when(d.live.publishedAt) + '.' })]),
        h('div', { class: 'legal-grid' }, [
          h('section', { class: 'adm-card' }, [field('Título', title), field('Texto', body, '“## ” no início da linha cria um título. “- ” cria um item de lista. Linha em branco separa parágrafos. Endereços https:// e e-mails viram links. Não aceita HTML.'), count,
            h('div', { class: 'cf-actions' }, [saveB, pubB]), h('div', { class: 've-tools' }, tools)]),
          h('section', { class: 'adm-card legal-prev-card', 'aria-label': 'Prévia' }, [h('p', { class: 'muted small', text: 'Prévia' }), ptitle, prev])]),
        h('section', { class: 'adm-card' }, [h('h2', { text: 'Histórico' }), hist]));
      sync();
    }
    function reload() { api('/api/admin/legal/privacy').then(draw).catch(function (e) { box.replaceChildren(h('p', { class: 'note warn', text: e.message })); }); }
    reload();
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

  /* ---------- histórico ---------- */
  function viewHistory() {
    main.append(head('Histórico', 'As últimas 100 ações administrativas.'),
      data.audit.length ? h('table', { class: 'adm-table' }, [h('thead', {}, [h('tr', {}, [h('th', { text: 'Quando' }), h('th', { text: 'O que' }), h('th', { text: 'Item' })])]),
        h('tbody', {}, data.audit.map(function (a) { return h('tr', {}, [h('td', { text: when(a.createdAt) }), h('td', { text: ACTION[a.action] || a.action }), h('td', { text: a.resource })]); }))]) : h('p', { class: 'empty-list', text: 'Nada registrado ainda.' }));
  }

  window.AcantoAdmin = { uploadFiles: uploadFiles, rowsEditor: rowsEditor, txt: txt, brlCol: brlCol, thumbOf: thumbOf, actionLabel: function (a) { return ACTION[a] || a; }, h: h, svg: svg, iconBtn: iconBtn, toast: toast, api: api, run: run, field: field, toggle: toggle, confirmDialog: confirmDialog, pickMedia: pickMedia, data: data, when: when,
    toLocalInput: toLocalInput, fromLocalInput: fromLocalInput, ytId: ytId, vimeoId: vimeoId, slug: slug, hex: hex, money: money, centsFrom: centsFrom, reais: reais, pill: pill, head: head, loadAll: loadAll,
    setDirty: function (v) { dirty = v; }, isDirty: function () { return dirty; }, route: function () { route(); } };
  start().catch(function (e) { gateScreen('Algo deu errado', e.message, [h('button', { class: 'btn', text: 'Tentar novamente', onclick: start })]); });
})();
