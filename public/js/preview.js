/* Pré-visualização do construtor. Esta página é a própria vitrine (mesmos scripts e estilos);
   o painel, na mesma origem, envia o rascunho por postMessage. Nenhum rascunho é buscado por
   aqui: a página não tem dados próprios além do catálogo público. */
(function () {
  'use strict';
  window.ACANTO_PREVIEW = true;
  if (window.parent === window) { document.documentElement.dataset.standalone = '1'; return; }
  var first = null, gotFirst;
  var waitFirst = new Promise(function (resolve) { gotFirst = resolve; setTimeout(function () { resolve(null); }, 4000); });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || e.source !== window.parent || !e.data || e.data.type !== 'acanto-preview') return;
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
  // Links externos e compra não saem da pré-visualização.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[target="_blank"], [data-purchase]');
    if (a) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.parent.postMessage({ type: 'acanto-preview-ready' }, location.origin);
})();
