/* Regras de preço promocional (navegador). Espelho exato de lib/pricing.ts — ver regras lá.
   O servidor sempre recalcula o preço ao gerar a mensagem do WhatsApp; aqui é só exibição. */
(function (root) {
  'use strict';
  function configTotal(p, opts, base) {
    return p.options.reduce(function (sum, o, i) { var v = o.values[opts[i] || 0]; return sum + ((v && v[1]) || 0); }, base == null ? p.priceCents : base);
  }
  function variantMatches(variants, opts) {
    if (!variants || !variants.length) return true;
    var groups = {};
    variants.forEach(function (v) { var a = v.split(':').map(Number); (groups[a[0]] = groups[a[0]] || {})[a[1]] = true; });
    return Object.keys(groups).every(function (g) { return groups[g][opts[+g] || 0] === true; });
  }
  function promoTotal(p, opts, item) {
    var full = configTotal(p, opts);
    if (item.mode === 'price') return Math.max(1, Math.min(full, configTotal(p, opts, item.value)));
    if (item.mode === 'percent') return Math.max(1, Math.round(full * (100 - item.value) / 100));
    return Math.max(1, full - item.value);
  }
  function finalPrice(p, opts, promos, legacyBase) {
    var regular = configTotal(p, opts), best = { total: regular, promo: null, startsAt: '' };
    if (legacyBase !== undefined && legacyBase !== null && legacyBase < p.priceCents) {
      var t0 = configTotal(p, opts, legacyBase);
      if (t0 < best.total) best = { total: t0, promo: null, startsAt: '' };
    }
    (promos || []).forEach(function (pr) {
      var item = (pr.items || []).filter(function (i) { return i.productId === p.id; })[0];
      if (!item || !variantMatches(item.variants, opts)) return;
      var t = promoTotal(p, opts, item), s = pr.startsAt || '';
      if (t < best.total || (t === best.total && best.promo && (s > best.startsAt || (s === best.startsAt && pr.name < best.promo.name)))) best = { total: t, promo: { id: pr.id, name: pr.name, badge: pr.badge }, startsAt: s };
    });
    return { regular: regular, total: best.total, promo: best.promo };
  }
  var api = { configTotal: configTotal, variantMatches: variantMatches, promoTotal: promoTotal, finalPrice: finalPrice };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.AcantoPricing = api;
})(typeof window !== 'undefined' ? window : globalThis);
