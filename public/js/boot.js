/* Inicia a busca do catálogo o mais cedo possível (carregado no <head>, sem tocar no DOM).
   A página não espera por ele: hero, animação 3D, seções institucionais e rodapé
   são desenhados imediatamente por app.js, e só as partes que dependem de produtos
   aguardam esta promessa. */
(function () {
  'use strict';
  function load() {
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : 0;
    return fetch('/api/catalog', { signal: ctrl ? ctrl.signal : undefined, credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        return {
          ok: true,
          categories: Array.isArray(data.categories) ? data.categories : [],
          products: Array.isArray(data.products) ? data.products : [],
          blocks: Array.isArray(data.blocks) ? data.blocks : [],
          sections: Array.isArray(data.sections) ? data.sections : [],
          promotions: Array.isArray(data.promotions) ? data.promotions : [],
          offers: Array.isArray(data.offers) ? data.offers : [],
          settings: data.settings && typeof data.settings === 'object' ? data.settings : null,
          serverTime: data.serverTime || Date.now(),
          showPrices: data.showPrices === true
        };
      })
      .catch(function () { return { ok: false, categories: [], products: [], blocks: [], sections: [], promotions: [], offers: [], settings: null, serverTime: Date.now(), showPrices: false }; })
      .finally(function () { clearTimeout(timer); });
  }
  window.AcantoCatalog = { load: load, ready: load() };
})();
