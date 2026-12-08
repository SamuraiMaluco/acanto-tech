// Regras comerciais críticas: ofertas sem acúmulo, condição de pagamento, prateleiras, privacidade de preços e pré-venda.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const pricing = await import('../lib/pricing');
const commerce = await import('../lib/commerce');
const { productSchema } = await import('../lib/catalog');
const { sectionSchema } = await import('../lib/site-schema');
const client = createRequire(import.meta.url)('../public/js/pricing.js');
const { GET } = await import('../app/api/[...path]/route');
const { db } = await import('../lib/db');
const store = (db as any).__store;
const call = (fn: any, path: string, init: RequestInit = {}) => fn(new Request('https://loja.test/api/' + path, init), { params: Promise.resolve({ path: path.split('?')[0].split('/') }) });

const settings = commerce.settingsSchema.parse({ payments: [{ id: 'pix', label: 'Pix' }, { id: 'cartao', label: 'Cartão de crédito' }, { id: 'dinheiro', label: 'Dinheiro' }] });
const row = (id: string, extra: any = {}, over: any = {}) => ({ id, cat: 'notebooks', name: 'Notebook ' + id, cond: 'Lacrado', priceCents: 600000, colors: '[["Cinza","#555555"]]', options: '[{"label":"Memória RAM","ask":"Quanto de memória?","values":[["16 GB",0],["32 GB",120000]]}]', specs: '[["Processador","Ryzen 7"],["Saúde da bateria","100%"]]', lenses: 1, published: true, available: true, featured: false, position: 0, badge: '', gallery: '[]', videoId: '', brand: 'Lenovo', model: 'IdeaPad 5', sku: 'NB-' + id, priceVisibility: 'inherit', publishedAt: new Date('2026-11-20T12:00:00Z'), extra: JSON.stringify(extra), ...over });
const dis = (d: any) => ({ discount: { enabled: true, mode: 'percent', value: 10, variants: [], condition: '', conditionLabel: '', name: '', startsAt: null, endsAt: null, show: { badge: true, strike: true, saved: false, countdown: false }, ...d } });
const shelf = (id: string, d: any, extra: any = {}) => ({ id, type: 'products', span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null, title: 'Ofertas da semana', subtitle: '', productIds: [], layout: 'shelf', feed: { mode: 'auto', cat: 'notebooks', brand: '', cond: '', onlyAvailable: false, recentDays: 0, limit: 12 }, exclude: [], hidden: [], priceDisplay: 'auto', discount: { enabled: true, mode: 'percent', value: 30, condition: 'pix', conditionLabel: '', name: 'Ofertas da semana', applyTo: 'all', listed: [], excludeProducts: [], excludeVariants: [], startsAt: null, endsAt: null, show: { badge: true, strike: true, saved: false, countdown: false }, ...d }, ...extra });
const cats = [{ id: 'notebooks', parentId: null }];

test('exemplo do brief: 10% no produto, campanha de 15%, 30% no Pix pela prateleira; nada se soma', () => {
  const p = row('a', dis({ value: 10 }));
  const offers = commerce.buildOffers({ products: [p], sections: [{ id: 's', components: [shelf('c', {})] }], promos: [{ id: 'camp', name: 'Campanha', badge: '', startsAt: null, items: [{ productId: 'a', mode: 'percent', value: 15, variants: [] }] }], settings, cats });
  const v = { id: 'a', priceCents: 600000, options: [{ values: [['16 GB', 0], ['32 GB', 120000]] as [string, number][] }] };
  assert.equal(pricing.finalPrice(v, [0], offers, undefined, 'pix').total, 420000, 'no Pix vale 30%: R$ 4.200');
  assert.equal(pricing.finalPrice(v, [0], offers, undefined, 'cartao').total, 510000, 'no cartão vale a campanha: R$ 5.100');
  assert.equal(pricing.finalPrice(v, [0], offers).total, 510000, 'sem forma escolhida, condicional não entra');
  const o = pricing.priceOptions(v, [0], offers);
  assert.deepEqual(o.conditional.map(x => [x.condition, x.total]), [['pix', 420000]]);
  assert.deepEqual(client.priceOptions(v, [0], offers), o, 'navegador calcula igual');
});

test('desconto individual: percentual, em reais, preço manual, por variante, agendado e desligado', () => {
  const v = { id: 'a', priceCents: 600000, options: [{ values: [['16 GB', 0], ['32 GB', 120000]] as [string, number][] }] };
  const total = (d: any, opts = [0], now = Date.now()) => pricing.finalPrice(v, opts, commerce.buildOffers({ products: [row('a', dis(d))], sections: [], promos: [], settings, cats, now })).total;
  assert.equal(total({ mode: 'percent', value: 15 }), 510000);
  assert.equal(total({ mode: 'amount', value: 50000 }), 550000);
  assert.equal(total({ mode: 'price', value: 450000 }, [1]), 570000, 'preço manual é a base; a variante soma por cima');
  assert.equal(total({ variants: ['0:1'] }, [0]), 600000, 'só 32 GB tem desconto');
  assert.equal(total({ variants: ['0:1'] }, [1]), 648000);
  assert.equal(total({ startsAt: '2099-01-01T00:00:00.000Z' }), 600000, 'agendado ainda não vale');
  assert.equal(total({ endsAt: '2020-01-01T00:00:00.000Z' }), 600000, 'encerrado: preço original volta');
  assert.equal(total({ enabled: false }), 600000);
  assert.equal(total({ condition: 'boleto' }), 600000, 'forma de pagamento que a loja não oferece é ignorada');
});

test('validação do desconto do produto: sem preço negativo, sem desconto maior que o preço, desligado por padrão', () => {
  const base = { id: 'x', cat: 'c', name: 'X', cond: '', priceCents: 10000, colors: [['', '#111111']], options: [], specs: [], lenses: 1, published: false, available: true, featured: false, position: 0 };
  assert.equal(productSchema.parse(base).extra.discount, null, 'produto novo nasce sem desconto');
  assert.ok(!productSchema.safeParse({ ...base, extra: { terms: [], colorsOut: [], discount: { enabled: true, mode: 'amount', value: 10000 } } }).success);
  assert.ok(!productSchema.safeParse({ ...base, extra: { terms: [], colorsOut: [], discount: { enabled: true, mode: 'percent', value: 95 } } }).success);
  assert.ok(!productSchema.safeParse({ ...base, priceCents: 0, extra: { terms: [], colorsOut: [], discount: { enabled: true, mode: 'percent', value: 10 } } }).success);
  assert.ok(!productSchema.safeParse({ ...base, priceCents: -1 }).success);
  assert.ok(productSchema.safeParse({ ...base, extra: { terms: [], colorsOut: [], discount: { enabled: true, mode: 'price', value: 9000 } } }).success);
});

test('prateleira: "só os listados" não dá desconto a produto novo; exclusões de produto e de variante', () => {
  const prods = [row('a'), row('b'), row('novo')];
  const offers = commerce.buildOffers({ products: prods, sections: [{ id: 's', components: [shelf('c', { applyTo: 'listed', listed: ['a', 'b'], excludeProducts: ['b'], excludeVariants: ['a|0:1'], condition: '' })] }], promos: [], settings, cats });
  assert.equal(offers.length, 1);
  assert.deepEqual(offers[0].items.map(i => [i.productId, i.variants]), [['a', ['0:0']]], 'novo não entra sozinho; b excluído; a só com 16 GB');
  const all = commerce.buildOffers({ products: prods, sections: [{ id: 's', components: [shelf('c', { applyTo: 'all', condition: '' })] }], promos: [], settings, cats });
  assert.deepEqual(all[0].items.map(i => i.productId), ['a', 'b', 'novo'], 'com "todos", o novo recebe porque o dono autorizou');
  const amount = commerce.buildOffers({ products: [row('barato', {}, { priceCents: 1000 })], sections: [{ id: 's', components: [shelf('c', { applyTo: 'all', mode: 'amount', value: 5000, condition: '' })] }], promos: [], settings, cats });
  assert.equal(amount.length, 0, 'desconto maior que o preço nunca gera preço zero');
});

test('produto em duas prateleiras com desconto: vale a melhor, sem somar', () => {
  const offers = commerce.buildOffers({ products: [row('a')], sections: [{ id: 's', components: [shelf('c1', { value: 10, condition: '' }), shelf('c2', { value: 20, condition: '' })] }], promos: [], settings, cats });
  const v = { id: 'a', priceCents: 600000, options: [{ values: [['16 GB', 0], ['32 GB', 120000]] as [string, number][] }] };
  assert.equal(pricing.finalPrice(v, [0], offers).total, 480000);
});

test('prateleira automática: categoria, marca, condição, novidades e paridade com o navegador', () => {
  const pub = [
    { id: 'a', cat: 'notebooks', brand: 'Lenovo', cond: 'Lacrado', available: true, publishedAt: '2026-11-28T00:00:00.000Z' },
    { id: 'b', cat: 'consoles', brand: 'Sony', cond: 'Seminovo', available: true, publishedAt: '2026-10-01T00:00:00.000Z' },
    { id: 'c', cat: 'ultrabooks', brand: 'lenovo', cond: 'Seminovo revisado', available: false, publishedAt: null }
  ];
  const cs = [{ id: 'notebooks', parentId: null }, { id: 'ultrabooks', parentId: 'notebooks' }];
  const now = Date.parse('2026-12-01T00:00:00.000Z');
  const cases: any[] = [
    { productIds: [], feed: { mode: 'auto', cat: 'notebooks', brand: '', cond: '', onlyAvailable: false, recentDays: 0, limit: 12 }, exclude: [] },
    { productIds: ['b'], feed: { mode: 'auto', cat: '', brand: 'LENOVO', cond: '', onlyAvailable: true, recentDays: 0, limit: 12 }, exclude: [] },
    { productIds: [], feed: { mode: 'auto', cat: '', brand: '', cond: 'seminovo', onlyAvailable: false, recentDays: 0, limit: 12 }, exclude: ['c'] },
    { productIds: [], feed: { mode: 'auto', cat: '', brand: '', cond: '', onlyAvailable: false, recentDays: 30, limit: 12 }, exclude: [] },
    { productIds: ['c', 'a'], feed: { mode: 'manual' }, exclude: [] }
  ];
  const expected = [['a', 'c'], ['b', 'a'], ['b'], ['a'], ['c', 'a']];
  cases.forEach((c, i) => {
    assert.deepEqual(commerce.resolveShelf(c, pub, cs, now), expected[i], 'caso ' + i);
    assert.deepEqual(client.resolveShelf(c, pub, cs, now), expected[i], 'navegador, caso ' + i);
  });
});

test('ofertas de prateleira: navegador (pré-visualização) e servidor chegam às mesmas ofertas', () => {
  const prods = [row('a'), row('b', {}, { options: '[{"label":"Memória RAM","ask":"?","values":[["16 GB",0]]}]' })];
  const sec = { id: 's', components: [shelf('c', { applyTo: 'all', excludeVariants: ['a|0:0'], condition: 'pix' })] };
  const srv = commerce.buildOffers({ products: prods, sections: [sec], promos: [], settings, cats });
  const pub = prods.map(p => ({ id: p.id, cat: p.cat, brand: p.brand, cond: p.cond, available: true, publishedAt: p.publishedAt.toISOString(), priceCents: p.priceCents, options: JSON.parse(p.options) }));
  const cli = client.shelfOffers([sec], pub, cats, settings.payments);
  assert.deepEqual(cli.map((o: any) => [o.id, o.condition, o.items]), srv.map(o => [o.id, o.condition, o.items]));
});

test('pré-venda: mensagem adaptada ao produto, sem campos vazios, com pagamento, oferta e link', () => {
  const p = row('a', { terms: ['garantia'], ...dis({ value: 10, condition: 'pix' }) });
  const offers = commerce.buildOffers({ products: [p], sections: [], promos: [], settings, cats });
  const r = commerce.buildPurchase({ id: 'a', color: 0, opts: [1], qty: 1, payment: 'pix' }, { product: p, others: [p], settings, show: true, offers, catName: 'Notebooks', origin: 'https://loja.test' });
  assert.ok(r.ok);
  const msg = (r as any).lines.join('\n');
  for (const s of ['Produto: Notebook a', 'Marca: Lenovo', 'Modelo: IdeaPad 5', 'Categoria: Notebooks', 'Código: NB-a', 'Cor: Cinza', 'Memória RAM: 32 GB', 'Condição: Lacrado', 'Saúde da bateria: 100%', 'Preferência de pagamento: Pix', 'Oferta: 10% de desconto no Pix', 'Valor anunciado: R$ 6.480,00 (antes R$ 7.200,00)', 'Link do produto: https://loja.test/produtos/a'])
    assert.ok(msg.includes(s), 'faltou: ' + s + '\n' + msg);
  assert.ok(!/Armazenamento|Quantidade|undefined|null|: \n/.test(msg), 'nada vazio ou de celular');
  assert.ok(!/Meu nome/.test(msg), 'sem dado pessoal: o WhatsApp já identifica quem envia');
  const card = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 2, payment: 'cartao' }, { product: p, others: [p], settings, show: true, offers, catName: 'Notebooks', origin: 'https://loja.test' });
  const m2 = (card as any).lines.join('\n');
  assert.ok(m2.includes('Preferência de pagamento: Cartão de crédito') && !m2.includes('Oferta') && m2.includes('Quantidade: 2') && m2.includes('Total anunciado: R$ 12.000,00'), m2);
  const def = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: 'definir' }, { product: p, others: [p], settings, show: true, offers, catName: 'Notebooks', origin: 'https://loja.test' });
  assert.ok((def as any).lines.includes('Preferência de pagamento: A definir'));
});

test('pré-venda: preço privado nunca entra na mensagem; preço mudado, oferta expirada e indisponível avisam antes', () => {
  const p = row('a', dis({ value: 10 }));
  const offers = commerce.buildOffers({ products: [p], sections: [], promos: [], settings, cats });
  const hidden = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: '' }, { product: p, others: [p], settings, show: false, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(hidden.ok && !(hidden as any).lines.join('\n').includes('R$'), 'preço privado não sai');
  const consult = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: '' }, { product: { ...p, priceVisibility: 'consult' }, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(consult.ok && !(consult as any).lines.join('\n').includes('R$'), 'produto em "consultar" também não');
  const changed = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: '', seen: { total: 500000, offer: 'produto-a' } }, { product: p, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(!changed.ok && (changed as any).code === 'changed' && (changed as any).total === 540000 && (changed as any).previous === 500000);
  const expired = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: '', seen: { total: 540000, offer: 'promo-que-acabou' } }, { product: p, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(!expired.ok && (expired as any).error.includes('terminou'));
  const same = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: '', seen: { total: 540000, offer: 'produto-a' } }, { product: p, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(same.ok, 'sem mudança segue direto');
  const out = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: '' }, { product: { ...p, available: false }, others: [p, row('b')], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(!out.ok && (out as any).code === 'unavailable' && (out as any).alternatives[0].id === 'b');
  const soldOut = commerce.buildPurchase({ id: 'a', color: 0, opts: [1], qty: 1, payment: '' }, { product: { ...p, options: '[{"label":"Memória RAM","ask":"?","values":[["16 GB",0],["32 GB",1]],"soldOut":[1]}]' }, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(!soldOut.ok && (soldOut as any).code === 'unavailable');
  const badPay = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 1, payment: 'boleto' }, { product: p, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(!badPay.ok);
  const qty = commerce.buildPurchase({ id: 'a', color: 0, opts: [0], qty: 999, payment: '' }, { product: p, others: [p], settings, show: true, offers, catName: '', origin: 'https://loja.test' });
  assert.ok(!qty.ok);
});

before(() => {
  for (const k of Object.keys(store)) store[k].length = 0;
  store.category = [{ id: 'notebooks', name: 'Notebooks', type: 'laptop' }];
});

test('catálogo público: preço privado não sai em produtos, variantes, promoções nem ofertas', async () => {
  delete process.env.SHOW_PRICES;
  store.product = [row('a', dis({ mode: 'amount', value: 50000 })), row('b', dis({ mode: 'percent', value: 20 }), { priceVisibility: 'consult' }), row('rascunho', {}, { published: false })];
  store.siteSetting = [];
  let d = await (await call(GET, 'catalog')).json();
  assert.equal(d.showPrices, false);
  assert.ok(d.products.every((p: any) => p.price === 0 && p.basePrice === 0 && p.priceHidden), 'preços gerais privados');
  assert.ok(!JSON.stringify(d).includes('600000') && !JSON.stringify(d).includes('6000') && !JSON.stringify(d).includes('50000') && !JSON.stringify(d).includes('1200'), 'nenhum valor monetário vaza');
  assert.ok(!JSON.stringify(d).includes('NB-a'), 'SKU é interno');
  store.siteSetting = [{ key: 'store.settings', value: JSON.stringify({ prices: 'public' }), updatedAt: new Date() }];
  d = await (await call(GET, 'catalog')).json();
  const a = d.products.find((p: any) => p.id === 'a'), b = d.products.find((p: any) => p.id === 'b');
  assert.equal(a.price, 6000); assert.equal(b.price, 0); assert.ok(b.priceHidden, 'produto em "consultar" segue privado com a loja pública');
  assert.deepEqual(b.options[0].values.map((v: any) => v[1]), [0, 0]);
  const ob = d.offers.find((o: any) => o.id === 'produto-b');
  assert.equal(ob.items[0].value, 20, 'percentual pode aparecer sem revelar preço');
  assert.equal(d.offers.find((o: any) => o.id === 'produto-a').items[0].value, 50000);
  store.siteSetting = [{ key: 'store.settings', value: JSON.stringify({ prices: 'private' }), updatedAt: new Date() }];
  process.env.SHOW_PRICES = 'true';
  d = await (await call(GET, 'catalog')).json();
  assert.equal(d.showPrices, false, 'o dono pode fechar os preços mesmo com SHOW_PRICES=true');
  assert.equal(d.offers.find((o: any) => o.id === 'produto-a').items[0].value, 0);
  delete process.env.SHOW_PRICES;
});

test('prateleira pública chega resolvida, sem a configuração interna do desconto', async () => {
  store.siteSetting = [{ key: 'store.settings', value: JSON.stringify({ prices: 'public' }), updatedAt: new Date() }];
  store.product = [row('a'), row('b')];
  const payload = sectionSchema.parse({ name: 'Ofertas', components: [shelf('c', { applyTo: 'listed', listed: ['a'], condition: 'pix' }, { hidden: ['b'] })] });
  store.siteSection = [{ id: 'ofertas', draft: JSON.stringify(payload), live: JSON.stringify(payload), position: 0, hidden: false }];
  const d = await (await call(GET, 'catalog')).json();
  const c = d.sections[0].components[0];
  assert.deepEqual(c.productIds, ['a'], 'oculto só nesta prateleira');
  assert.equal(c.discount, undefined); assert.equal(c.feed, undefined);
  assert.equal(c.offerId, 'prateleira-ofertas-c');
  const o = d.offers.find((x: any) => x.id === 'prateleira-ofertas-c');
  assert.equal(o.condition, 'pix'); assert.equal(o.conditionLabel, 'no Pix');
  assert.deepEqual(d.settings.payments.map((p: any) => p.id), ['pix', 'cartao']);
});
