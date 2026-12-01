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
  function finalPrice(p, opts, promos, legacyBase, payment) {
    var regular = configTotal(p, opts), best = { total: regular, promo: null, startsAt: '' };
    if (legacyBase !== undefined && legacyBase !== null && legacyBase < p.priceCents) {
      var t0 = configTotal(p, opts, legacyBase);
      if (t0 < best.total) best = { total: t0, promo: null, startsAt: '' };
    }
    (promos || []).forEach(function (pr) {
      if (pr.condition && pr.condition !== payment) return;
      var item = (pr.items || []).filter(function (i) { return i.productId === p.id; })[0];
      if (!item || !variantMatches(item.variants, opts)) return;
      var t = promoTotal(p, opts, item), s = pr.startsAt || '';
      if (t < best.total || (t === best.total && best.promo && (s > best.startsAt || (s === best.startsAt && pr.name < best.promo.name)))) best = { total: t, promo: { id: pr.id, name: pr.name, badge: pr.badge }, startsAt: s };
    });
    return { regular: regular, total: best.total, promo: best.promo };
  }
  function priceOptions(p, opts, promos, legacyBase) {
    var base = finalPrice(p, opts, promos, legacyBase), seen = {}, conds = [];
    (promos || []).forEach(function (x) { var c = x.condition || ''; if (c && c !== 'custom' && !seen[c]) { seen[c] = 1; conds.push(c); } });
    conds.sort();
    var conditional = [];
    conds.forEach(function (c) { var r = finalPrice(p, opts, promos, legacyBase, c); if (r.total < base.total && r.promo) conditional.push({ condition: c, total: r.total, promo: r.promo }); });
    conditional.sort(function (a, b) { return a.total - b.total || (a.condition < b.condition ? -1 : 1); });
    return { regular: base.regular, total: base.total, promo: base.promo, conditional: conditional };
  }
  /* Prateleiras automáticas e desconto de prateleira: espelho de lib/commerce.ts (resolveShelf e a parte de prateleira de buildOffers).
     Usado na pré-visualização do painel, onde as prateleiras ainda são rascunho. Na loja, o servidor já manda a lista e as ofertas prontas. */
  function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function inWindow(x, now) { return (!x.startsAt || Date.parse(x.startsAt) <= now) && (!x.endsAt || Date.parse(x.endsAt) > now); }
  function resolveShelf(c, products, cats, now) {
    now = now || Date.now();
    var byId = {}; products.forEach(function (p) { byId[p.id] = p; });
    var out = [], seen = {}, skip = {}; (c.exclude || []).forEach(function (id) { skip[id] = 1; });
    function push(id) { if (!seen[id] && !skip[id] && byId[id]) { seen[id] = 1; out.push(id); } }
    (c.productIds || []).forEach(push);
    var f = c.feed || { mode: 'manual' };
    if (f.mode === 'auto') {
      var limit = f.limit || 12, pinned = (c.productIds || []).length;
      var inCat = function (cat) { return !f.cat || cat === f.cat || cats.some(function (x) { return x.id === cat && x.parentId === f.cat; }); };
      products.filter(function (p) {
        return inCat(p.cat) && (!f.brand || fold(p.brand) === fold(f.brand)) && (!f.cond || fold(p.cond).indexOf(fold(f.cond)) > -1) && (!f.onlyAvailable || p.available !== false) &&
          (!f.recentDays || (p.publishedAt && now - Date.parse(p.publishedAt) <= f.recentDays * 864e5));
      }).sort(function (a, b) { return f.recentDays ? (Date.parse(b.publishedAt || '0') - Date.parse(a.publishedAt || '0')) : 0; })
        .forEach(function (p) { if (out.length < limit + pinned) push(p.id); });
    }
    return out.slice(0, 40);
  }
  function variantsWithout(options, excluded) {
    if (!excluded.length) return [];
    var out = [];
    for (var g = 0; g < options.length; g++) {
      var ex = excluded.filter(function (v) { return +v.split(':')[0] === g; }).map(function (v) { return +v.split(':')[1]; });
      if (!ex.length) continue;
      var keep = options[g].values.map(function (_, i) { return i; }).filter(function (i) { return ex.indexOf(i) < 0; });
      if (!keep.length) return null;
      keep.forEach(function (i) { out.push(g + ':' + i); });
    }
    return out;
  }
  /** products: { id, priceCents, options: [{ values: [[nome, centavos]] }], cat, brand, cond, available, publishedAt } */
  function shelfOffers(sections, products, cats, payments, now) {
    now = now || Date.now();
    var out = [], valid = function (c) { return !c || c === 'custom' || payments.some(function (p) { return p.id === c; }); };
    (sections || []).forEach(function (s) {
      if (!inWindow(s, now)) return;
      (s.components || []).forEach(function (c) {
        var d = c.discount;
        if (c.type !== 'products' || !d || !d.enabled || !(d.value >= 1) || !inWindow(c, now) || !inWindow(d, now) || !valid(d.condition)) return;
        var items = [];
        resolveShelf(c, products, cats, now).filter(function (id) { return (c.hidden || []).indexOf(id) < 0; }).forEach(function (id) {
          if ((d.applyTo === 'listed' && (d.listed || []).indexOf(id) < 0) || (d.excludeProducts || []).indexOf(id) > -1) return;
          var p = products.filter(function (x) { return x.id === id; })[0]; if (!p || !(p.priceCents >= 1)) return;
          if (d.mode === 'amount' && d.value >= p.priceCents) return;
          var v = variantsWithout(p.options, (d.excludeVariants || []).filter(function (x) { return x.indexOf(id + '|') === 0; }).map(function (x) { return x.split('|')[1]; }));
          if (v === null) return;
          items.push({ productId: id, mode: d.mode, value: d.value, variants: v });
        });
        if (items.length) out.push({ id: 'prateleira-' + s.id + '-' + c.id, kind: 'shelf', name: d.name || c.title || 'Oferta da prateleira', badge: '', accent: '#f7d046', startsAt: d.startsAt || null, endsAt: d.endsAt || null, condition: d.condition || '', conditionLabel: d.condition === 'custom' ? (d.conditionLabel || '') : '', show: d.show, items: items });
      });
    });
    return out;
  }
  var api = { resolveShelf: resolveShelf, shelfOffers: shelfOffers, configTotal: configTotal, variantMatches: variantMatches, promoTotal: promoTotal, finalPrice: finalPrice, priceOptions: priceOptions };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.AcantoPricing = api;
})(typeof window !== 'undefined' ? window : globalThis);
