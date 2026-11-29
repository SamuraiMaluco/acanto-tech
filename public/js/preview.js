/* Pré-visualização do construtor. Esta página é a própria vitrine (mesmos scripts e estilos);
   o painel, na mesma origem, envia o rascunho por postMessage. Nenhum rascunho é buscado por
   aqui: a página não tem dados próprios além do catálogo público. */
(function () {
  'use strict';
  window.ACANTO_PREVIEW = true;
  if (window.parent === window) { document.documentElement.dataset.standalone = '1'; return; }
  var EDIT = /(?:^|[?&])edit=1(?:&|$)/.test(location.search);
  if (EDIT) { window.ACANTO_EDIT = true; document.documentElement.classList.add('ve-edit'); }
  var first = null, gotFirst, editState = {}, names = {};
  function remember(m) { if (m.edit) editState = m.edit; if (Array.isArray(m.sections)) { names = {}; m.sections.forEach(function (x) { names[x.id] = x.name; }); } }
  var waitFirst = new Promise(function (resolve) { gotFirst = resolve; setTimeout(function () { resolve(null); }, 4000); });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || e.source !== window.parent || !e.data) return;
    if (e.data.type === 'acanto-focus' && typeof e.data.id === 'string') { var t = document.getElementById(e.data.id); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (e.data.type !== 'acanto-preview') return;
    remember(e.data);
    if (!first) { first = e.data; gotFirst(e.data); return; }
    window.dispatchEvent(new CustomEvent('acanto:preview', { detail: e.data }));
  });
  var ready = window.AcantoCatalog.ready;
  window.AcantoCatalog.ready = Promise.all([ready, waitFirst]).then(function (r) {
    var d = r[0], m = r[1];
    if (m) { if (Array.isArray(m.sections)) d.sections = m.sections; if (Array.isArray(m.promotions)) d.promotions = m.promotions; }
    if (m && m.focus) setTimeout(function () { var t = document.getElementById(m.focus); if (t) t.scrollIntoView({ block: 'start' }); }, 300);
    return d;
  });
  if (EDIT) editMode();
  // Links externos e compra não saem da pré-visualização.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[target="_blank"], [data-purchase]');
    if (a) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.parent.postMessage({ type: 'acanto-preview-ready' }, location.origin);

  /* Modo edição ("Meu site"): a página real com contornos clicáveis. Cada clique vira uma mensagem
     para o painel; nada é salvo daqui. Links e botões da vitrine ficam inertes. */
  function editMode() {
    var FIXED = ['Manchete e carrossel de destaques', 'Animação 3D do celular', 'Catálogo completo com filtros', 'Como comprar e Sobre a loja', 'Dúvidas frequentes e rodapé'];
    var SLOT_ORDER = ['topo', 'meio', 'catalogo', 'final'];
    function send(msg) { window.parent.postMessage(Object.assign({ type: 'acanto-edit' }, msg), location.origin); }
    function btn(label, action, id, text) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 've-tb-btn'; b.textContent = text; b.title = label; b.setAttribute('aria-label', label);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); send(action === 'up' || action === 'down' ? { action: 'move', id: id, dir: action === 'up' ? -1 : 1 } : { action: action, id: id }); });
      return b;
    }
    function decorate() {
      var home = document.getElementById('home'); if (!home) return;
      var group = 0;
      Array.prototype.forEach.call(home.children, function (n) {
        if (n.classList.contains('slot')) { group = SLOT_ORDER.indexOf(n.id.replace('slot-', '')) + 1; decorateSlot(n); return; }
        if (n.id === 'custom-content') return;
        n.classList.add('ve-fixed'); n.dataset.fixedLabel = FIXED[Math.min(group, 4)] + ' · parte fixa';
      });
      var foot = document.getElementById('footer'); if (foot) { foot.classList.add('ve-fixed'); foot.dataset.fixedLabel = FIXED[4] + ' · parte fixa'; }
      document.querySelectorAll('section.promo').forEach(function (n) { n.classList.add('ve-promo'); n.dataset.fixedLabel = 'Promoção · edite em Promoções'; });
      document.querySelectorAll('section[data-section]').forEach(function (sec) {
        var id = sec.dataset.section;
        sec.classList.add('ve-sec'); sec.classList.toggle('ve-selected', editState.selected === id);
        sec.querySelectorAll('[data-component]').forEach(function (c) { c.classList.toggle('ve-comp-selected', editState.selected === id && editState.component === c.dataset.component); });
        var tb = document.createElement('div'); tb.className = 've-toolbar';
        var name = document.createElement('span'); name.className = 've-tb-name'; name.textContent = (names[id] || 'Espaço') + (sec.classList.contains('ve-hidden') ? ' (oculto)' : '');
        tb.append(name, btn('Subir', 'up', id, 'Subir'), btn('Descer', 'down', id, 'Descer'), btn('Duplicar', 'duplicate', id, 'Duplicar'), btn(sec.classList.contains('ve-hidden') ? 'Mostrar' : 'Ocultar', 'hide', id, sec.classList.contains('ve-hidden') ? 'Mostrar' : 'Ocultar'), btn('Excluir', 'remove', id, 'Excluir'));
        sec.prepend(tb);
      });
    }
    function decorateSlot(slot) {
      slot.querySelectorAll(':scope > .ve-add-here').forEach(function (n) { n.remove(); });
      var key = slot.id.replace('slot-', ''), wrap = document.createElement('div'); wrap.className = 've-add-here wrap';
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '+ Adicionar conteúdo aqui';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); send({ action: 'add', slot: key }); });
      wrap.append(b); slot.append(wrap);
    }
    window.addEventListener('acanto:rendered', function () { setTimeout(decorate); });
    document.addEventListener('click', function (e) {
      var t = e.target; if (!t.closest) return;
      if (t.closest('.ve-toolbar, .ve-add-here')) return;
      e.preventDefault(); e.stopPropagation();
      var sec = t.closest('section[data-section]');
      if (sec) { var c = t.closest('[data-component]'); send({ action: 'select', id: sec.dataset.section, component: c ? c.dataset.component : null }); return; }
      if (t.closest('.ve-promo')) return send({ action: 'promo' });
      if (t.closest('.ve-fixed')) send({ action: 'fixed' });
    }, true);
    document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
    window.addEventListener('hashchange', function () { if (location.hash && location.hash !== '#inicio') history.replaceState(null, '', location.pathname + location.search); });
  }
})();
