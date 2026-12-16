/* Pré-visualização do construtor. Esta página é a própria vitrine (mesmos scripts e estilos);
   o painel, na mesma origem, envia o rascunho por postMessage. Nenhum rascunho é buscado por
   aqui: a página não tem dados próprios além do catálogo público. */
(function () {
  'use strict';
  window.ACANTO_PREVIEW = true;
  if (window.parent === window) { document.documentElement.dataset.standalone = '1'; return; }
  var EDIT = /(?:^|[?&])edit=1(?:&|$)/.test(location.search);
  if (EDIT) { window.ACANTO_EDIT = true; document.documentElement.classList.add('ve-edit'); }
  var first = null, gotFirst, editState = {}, names = {}, openedProduct = '';
  function remember(m) { if (m.edit) editState = m.edit; if (Array.isArray(m.sections)) { names = {}; m.sections.forEach(function (x) { names[x.id] = x.name; }); } }
  var waitFirst = new Promise(function (resolve) { gotFirst = resolve; setTimeout(function () { resolve(null); }, 4000); });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || e.source !== window.parent || !e.data) return;
    if (e.data.type === 'acanto-focus' && typeof e.data.id === 'string') { var t = document.getElementById(e.data.id); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (e.data.type === 'acanto-intro') { playIntro(); return; }
    // Painel "Fotos dos produtos › Página do produto": mostra a página de um produto na prévia (ou volta ao início).
    if (e.data.type === 'acanto-open') { var pid = e.data.id; openedProduct = typeof pid === 'string' && /^[a-z0-9-]{1,80}$/.test(pid) ? pid : ''; location.hash = openedProduct ? '#p-' + openedProduct : '#inicio'; return; }
    if (e.data.type !== 'acanto-preview') return;
    remember(e.data);
    if (!first) { first = e.data; gotFirst(e.data); return; }
    window.dispatchEvent(new CustomEvent('acanto:preview', { detail: e.data }));
  });
  var ready = window.AcantoCatalog.ready;
  window.AcantoCatalog.ready = Promise.all([ready, waitFirst]).then(function (r) {
    var d = r[0], m = r[1];
    if (m) {
      if (Array.isArray(m.sections)) d.sections = m.sections; if (Array.isArray(m.promotions)) d.promotions = m.promotions;
      if (m.settings && typeof m.settings === 'object') d.settings = Object.assign({}, d.settings || {}, m.settings);
      // Produto em edição (cadastro): entra no catálogo só desta prévia e abre a página dele.
      if (m.product && typeof m.product === 'object' && /^[a-z0-9-]{1,80}$/.test(m.product.id)) { d.products = d.products.filter(function (x) { return x.id !== m.product.id; }).concat([m.product]); history.replaceState(null, '', location.pathname + location.search + '#p-' + m.product.id); }
      if (Array.isArray(m.offers)) d.offers = (d.offers || []).filter(function (o) { return !m.offers.some(function (x) { return x.id === o.id; }); }).concat(m.offers);
    }
    if (m && m.focus) setTimeout(function () { var t = document.getElementById(m.focus); if (t) t.scrollIntoView({ block: 'start' }); }, 300);
    return d;
  });
  if (EDIT) editMode();
  // "Ver abertura" no painel: toca a abertura aqui dentro, sem registrar nada no navegador do cliente.
  function playIntro() {
    function go() { window.AcantoIntro.play({ preview: true, onEnd: function () { window.parent.postMessage({ type: 'acanto-edit', action: 'intro-done' }, location.origin); } }); }
    if (window.AcantoIntro) return go();
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/css/intro.css'; document.head.appendChild(css);
    var js = document.createElement('script'); js.src = '/js/intro.js'; js.onload = function () { setTimeout(go, 60); }; document.head.appendChild(js);
  }
  // Links externos e compra não saem da pré-visualização.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[target="_blank"], [data-purchase]');
    if (a) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.parent.postMessage({ type: 'acanto-preview-ready' }, location.origin);

  /* Modo edição ("Meu site"): a página real com contornos clicáveis. Cada clique vira uma mensagem
     para o painel; nada é salvo daqui. Links e botões da vitrine ficam inertes. */
  function editMode() {
    var FIXED = ['Topo da loja · clique para editar', '', 'Catálogo completo · componente obrigatório', 'Componente obrigatório', 'Dúvidas frequentes · parte fixa'];
    var INST = { 'como-comprar': ['howto', 'Como comprar'], sobre: ['about', 'Sobre a loja'] };
    var SLOT_ORDER = ['topo', 'meio', 'catalogo', 'final'];
    function send(msg) { window.parent.postMessage(Object.assign({ type: 'acanto-edit' }, msg), location.origin); }
    function btn(label, action, id, text) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 've-tb-btn'; b.textContent = text; b.title = label; b.setAttribute('aria-label', label);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); send(action === 'up' || action === 'down' ? { action: 'move', id: id, dir: action === 'up' ? -1 : 1 } : { action: action, id: id }); });
      return b;
    }
    function decorate() {
      var home = document.getElementById('home'); if (!home) return;
      // #catalogo não é refeito a cada desenho (só muda de lugar): limpa barra e marcação da vez anterior.
      var cat = document.getElementById('catalogo');
      if (cat) { cat.querySelectorAll(':scope > .ve-toolbar').forEach(function (t) { t.remove(); }); if (cat.parentElement !== home) { delete cat.dataset.section; cat.classList.remove('ve-sec', 've-selected'); } }
      // "Como comprar" e "Sobre" também só mudam de lugar entre um desenho e outro.
      Object.keys(INST).forEach(function (key) { var n = document.getElementById(key); if (!n) return; n.querySelectorAll(':scope > .ve-toolbar').forEach(function (t) { t.remove(); }); n.classList.remove('ve-fixed'); delete n.dataset.fixedLabel; if (n.parentElement !== home) { delete n.dataset.section; n.classList.remove('ve-sec', 've-selected'); } });
      var group = 0;
      Array.prototype.forEach.call(home.children, function (n) {
        if (n.classList.contains('slot')) { group = SLOT_ORDER.indexOf(n.id.replace('slot-', '')) + 1; decorateSlot(n); return; }
        if (n.id === 'custom-content') return;
        if (n.id === 'inicio') { n.classList.add('ve-fixed', 've-hero'); n.dataset.fixedLabel = FIXED[0]; return; }
        // Catálogo completo no lugar de sempre: não é parte fixa, é componente obrigatório que pode mudar de lugar.
        if (n.id === 'catalogo') { n.classList.remove('ve-fixed'); delete n.dataset.fixedLabel; n.dataset.section = '__catalog'; return; }
        if (INST[n.id]) { n.dataset.section = '__' + INST[n.id][0]; return; }
        n.classList.add('ve-fixed'); n.dataset.fixedLabel = FIXED[Math.min(group, 4)] || 'Parte fixa';
      });
      // Prateleiras automáticas do catálogo: cada uma é clicável e abre a aparência só dela.
      document.querySelectorAll('#catalog-rows .row[data-cat]').forEach(function (row) {
        row.classList.add('ve-catrow'); row.classList.toggle('ve-selected', editState.catRow === row.dataset.cat);
        var h = row.querySelector('.row-head h3');
        row.dataset.catLabel = 'Prateleira automática · ' + (h ? h.textContent : row.dataset.cat) + ' · clique para mudar a aparência';
      });
      var foot = document.getElementById('footer'); if (foot) { foot.classList.add('ve-fixed', 've-footer'); foot.classList.toggle('ve-selected', !!editState.footer); foot.dataset.fixedLabel = 'Rodapé · clique para editar'; }
      document.querySelectorAll('section.promo').forEach(function (n) { n.classList.add('ve-promo'); n.dataset.fixedLabel = 'Promoção · edite em Promoções'; });
      document.querySelectorAll('section[data-section]').forEach(function (sec) {
        var id = sec.dataset.section;
        sec.classList.add('ve-sec'); sec.classList.toggle('ve-selected', editState.selected === id);
        sec.querySelectorAll('[data-component]').forEach(function (c) {
          c.classList.toggle('ve-comp-selected', editState.selected === id && editState.component === c.dataset.component);
          var miss = editState.issues && editState.issues[id + ':' + c.dataset.component];
          c.classList.toggle('ve-incomplete', !!miss); if (miss) c.dataset.issue = 'Incompleto: ' + miss + '. Não vai para a loja até completar.'; else delete c.dataset.issue;
        });
        var tb = document.createElement('div'); tb.className = 've-toolbar';
        var name = document.createElement('span'); name.className = 've-tb-name'; name.textContent = (names[id] || 'Espaço') + (sec.classList.contains('ve-hidden') ? ' (oculto)' : '');
        var inst = sec.dataset.inst || (id === '__howto' ? 'howto' : id === '__about' ? 'about' : '');
        if (inst) {
          name.textContent = (inst === 'howto' ? 'Como comprar' : 'Sobre a loja') + ' · componente obrigatório';
          sec.querySelectorAll(':scope > .ve-toolbar').forEach(function (t) { t.remove(); });
          tb.append(name, btn('Subir', 'up', id, 'Subir'), btn('Descer', 'down', id, 'Descer')); sec.prepend(tb); return;
        }
        if (id === '__catalog' || sec.dataset.catalog) {
          // Obrigatório: só muda de lugar (sem duplicar, ocultar nem excluir).
          name.textContent = 'Catálogo completo · componente obrigatório';
          sec.querySelectorAll(':scope > .ve-toolbar').forEach(function (t) { t.remove(); });
          tb.append(name, btn('Subir', 'up', id, 'Subir'), btn('Descer', 'down', id, 'Descer')); sec.prepend(tb); return;
        }

        tb.append(name, btn('Subir', 'up', id, 'Subir'), btn('Descer', 'down', id, 'Descer'), btn('Duplicar', 'duplicate', id, 'Duplicar'), btn(sec.classList.contains('ve-hidden') ? 'Mostrar' : 'Ocultar', 'hide', id, sec.classList.contains('ve-hidden') ? 'Mostrar' : 'Ocultar'), btn('Excluir', 'remove', id, 'Excluir'));
        sec.prepend(tb);
      });
    }
    function decorateSlot(slot) {
      slot.querySelectorAll(':scope > .ve-add-here').forEach(function (n) { n.remove(); });
      var key = slot.id.replace('slot-', ''), wrap = document.createElement('div'); wrap.className = 've-add-here wrap';
      if (key === 'meio' && !document.querySelector('#slot-topo section, #slot-meio section')) return;
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '+ Adicionar conteúdo aqui';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); send({ action: 'add', slot: key }); });
      wrap.append(b); slot.append(wrap);
    }
    window.addEventListener('acanto:rendered', function () { setTimeout(decorate); });
    document.addEventListener('click', function (e) {
      var t = e.target; if (!t.closest) return;
      if (t.closest('.ve-toolbar, .ve-add-here')) return;
      // Controles de carrossel e play de vídeo funcionam na prévia como na loja (navegar não seleciona nada).
      if (t.closest('.car-ctl, .car-arrow, .ms-btn, .ms-dots, .video-play, .video-toggle, video, .track-btn')) return;
      e.preventDefault(); e.stopPropagation();
      var sec = t.closest('section[data-section]');
      var crow = t.closest('#catalog-rows .row[data-cat]');
      if (crow) return send({ action: 'select', id: sec ? sec.dataset.section : '__catalog', catRow: crow.dataset.cat });
      if (sec) { var c = t.closest('[data-component]'), card = t.closest('.card[data-id], .spotlight[data-id]'); send({ action: 'select', id: sec.dataset.section, component: c ? c.dataset.component : null, product: card ? card.dataset.id : null }); return; }
      if (t.closest('.ve-promo')) return send({ action: 'promo' });
      if (t.closest('#carousel')) return send({ action: 'carousel' });
      if (t.closest('.ve-hero')) return send({ action: 'hero' });
      if (t.closest('#footer')) return send({ action: 'footer' });
      if (t.closest('.ve-fixed')) send({ action: 'fixed' });
    }, true);
    document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
    // Na edição a prévia não navega; a exceção é o produto aberto pelo próprio painel (fundo da página do produto).
    window.addEventListener('hashchange', function () { if (location.hash && location.hash !== '#inicio' && location.hash !== '#p-' + openedProduct) history.replaceState(null, '', location.pathname + location.search); });
  }
})();
