// Motor universal de aparência e Bento 2.0: herança (global → componente → elemento), restauração, segurança,
// compatibilidade com conteúdo antigo e publicação. Código real de site-schema.ts, site-routes.ts, site.ts e commerce.ts.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { siteRoute } from '../lib/site-routes';
import { componentSchema, sectionSchema, lookSchema, typePatchSchema, bgSchema, identitySchema, references } from '../lib/site-schema';
import { settingsSchema, publicSettings, SETTINGS_KEY } from '../lib/commerce';
import { publicSections, checkReferences } from '../lib/site';
import { db } from '../lib/db';

const store = (db as any).__store;
const M = (n: number) => '/api/media/00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown) {
  const req = new Request('https://loja.test/api/' + path, { method: 'POST', body: JSON.stringify(body) });
  try { const r = await siteRoute(path, 'POST', req, 'admin-1', ok as any, fail as any, async () => {}); return { status: r!.status, body: await r!.json() as any }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos') : e.message } }; }
}
const base = { id: 'c1', span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null };
const comp = (x: object) => componentSchema.safeParse({ ...base, ...x });
const heading = { type: 'heading', title: 'Experiência', accent: 'em movimento' };
const product = (id: string, cat = 'iphone') => ({ id, cat, name: 'Produto ' + id, cond: 'Lacrado', priceCents: 100000, colors: JSON.stringify([['Preto', '#111', M(1)]]), options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: '[]', videoId: '', brand: 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(), archivedAt: null, extra: '{}', updatedAt: new Date() });
const working = (sections: any[], settings?: object) => ({ working: { sections: sections.map((p, i) => ({ id: p.id || 'tmp-' + i, hidden: false, payload: p.payload || p })), removed: [], ...(settings ? { settings } : {}) } });

beforeEach(() => {
  for (const k of Object.keys(store)) store[k].length = 0;
  store.product = [product('iphone-17'), product('ipad-air', 'ipad'), product('watch-11', 'watch')];
  store.category = [{ id: 'iphone', name: 'iPhone', type: 'phone' }, { id: 'ipad', name: 'iPad', type: 'tablet' }, { id: 'watch', name: 'Watch', type: 'watch' }];
  store.media = [1, 2, 3].map(n => ({ id: M(n).split('/').pop(), kind: 'image', mime: 'image/webp', size: 10, rev: 0, createdAt: new Date() }))
    .concat([{ id: M(9).split('/').pop(), kind: 'video', mime: 'video/mp4', size: 10, rev: 0, createdAt: new Date() }]);
});

test('compatibilidade: todo componente antigo continua igual (look = null) e aceita aparência universal', () => {
  const old = componentSchema.parse({ ...base, ...heading }) as any;
  assert.equal(old.look, null, 'conteúdo antigo não ganha aparência sozinho');
  // Qualquer tipo de componente aceita o mesmo bloco de aparência (motor universal, sem lógica por componente).
  const look = { typo: { title: { font: 'playfair-display', weight: '800', fill: 'none', stroke: 2, strokeColor: '#f7d046' }, text: { italic: true, underline: true, align: 'center' } },
    bg: { kind: 'gradient', c1: '#101820', c2: '#000000', angle: 90 }, pad: 'lg', radius: 'xl', border: 'accent', shadow: 'deep', textColor: '#f5f5f7', mobile: { align: 'center', pad: 'sm', scale: 80 } };
  for (const x of [heading, { type: 'text', body: 'Oi' }, { type: 'list', items: ['a'] }, { type: 'compare', columns: ['A', 'B'], rows: [{ label: 'Tela', values: ['6,1', '6,7'] }] },
    { type: 'products', productIds: ['iphone-17'] }, { type: 'banner', title: 'Campanha' }, { type: 'faq', items: [{ q: 'P', a: 'R' }] }, { type: 'video', source: 'youtube', videoId: 'dQw4w9WgXcQ' }])
    assert.ok(comp({ ...x, look }).success, (x as any).type + ' aceita aparência universal');
  const s = sectionSchema.parse({ name: 'Antigo', components: [{ ...base, ...heading }] }) as any;
  assert.equal(s.look, null, 'seção antiga sem fundo próprio');
});

test('herança: cada propriedade ausente herda; ajuste parcial é válido; restaurar = apagar', () => {
  assert.deepEqual(typePatchSchema.parse({}), {}, 'nenhuma propriedade forçada: tudo herda');
  assert.deepEqual(typePatchSchema.parse({ font: 'inter' }), { font: 'inter' }, 'só a fonte; tamanho, peso e cor continuam herdados');
  const L = lookSchema.parse({});
  assert.deepEqual(L, { typo: null, bg: null, pad: 'inherit', radius: 'inherit', border: 'inherit', shadow: 'inherit', textColor: '', mobile: null });
  assert.equal(bgSchema.parse({}).kind, 'inherit');
  const id0 = identitySchema.parse({}); assert.deepEqual([id0.colors, id0.shape, id0.type.body, id0.type.heading], [{}, {}, 'system', 'inherit'], 'identidade padrão = site de sempre');
  // Restaurar o padrão do componente: o conteúdo cadastrado fica igual.
  const c = componentSchema.parse({ ...base, ...heading, look: { pad: 'lg' } }) as any;
  const restored = componentSchema.parse({ ...c, look: null }) as any;
  assert.equal(restored.title, 'Experiência'); assert.equal(restored.accent, 'em movimento'); assert.equal(restored.look, null);
});

test('segurança: nada de CSS, HTML ou URL livre; números e mídias com limite', () => {
  const bad: [string, object][] = [
    ['fonte fora da biblioteca', { typo: { title: { font: 'Arial; } body { display:none' } } }],
    ['cor não hexadecimal', { typo: { title: { color: 'red' } } }],
    ['cor com injeção', { textColor: '#fff;background:url(x)' }],
    ['tamanho livre', { typo: { title: { size: '200px' } } }],
    ['espaçamento fora do limite', { typo: { text: { tracking: 400 } } }],
    ['contorno sem espessura', { typo: { title: { fill: 'none' } } }],
    ['campo extra', { typo: { title: { css: 'x' } } }],
    ['fundo com imagem externa', { bg: { kind: 'image', image: 'https://cdn.x.com/a.jpg' } }],
    ['fundo de foto sem foto', { bg: { kind: 'image' } }],
    ['zoom exagerado', { bg: { kind: 'color', zoom: 900 } }],
    ['véu acima do limite', { bg: { kind: 'color', overlay: 100 } }],
    ['valor fora da lista', { radius: '9999px' }]];
  for (const [why, look] of bad) assert.ok(!comp({ ...heading, look }).success, why);
  assert.ok(!identitySchema.safeParse({ type: { body: 'comic-sans' } }).success);
  assert.ok(!identitySchema.safeParse({ type: { baseSize: 40 } }).success);
  assert.ok(!identitySchema.safeParse({ type: { heading: 'inter', css: 'x' } }).success);
});

const tile = (x: object) => ({ id: 't' + Math.random().toString(36).slice(2, 8), kind: 'text', title: 'Bloco', ...x });
test('Bento 2.0: várias células com produtos diferentes, categorias, marca, promoção, vídeo e destaque comercial', () => {
  const b = { type: 'bento', template: 'grid-3x2', tiles: [
    tile({ id: 'a', kind: 'product', productId: 'iphone-17', showPrice: true, showDiscount: true, badge: 'Lançamento', subtitle: 'Titânio' }),
    tile({ id: 'b', kind: 'product', productId: 'ipad-air', bg: { kind: 'video', video: M(9), poster: M(2), overlay: 40 } }),
    tile({ id: 'c', kind: 'category', ref: 'watch', typo: { title: { font: 'oswald', case: 'upper' } } }),
    tile({ id: 'd', kind: 'video', video: M(9) }), tile({ id: 'e', kind: 'highlight', title: '12x sem juros', textColor: '#111111' }),
    tile({ id: 'f', kind: 'text', title: 'Saiba mais', link: { kind: 'url', url: 'https://www.apple.com/br/' } })],
    main: 'b', mobile: 'carousel', photo: { source: 'cutout', blend: 'integrate', picks: [], scale: 110, pos: 'bottom' }, photoBg: { style: 'light' } };
  const r = comp(b); assert.ok(r.success, JSON.stringify(!r.success && r.error.issues[0]));
  const v = r.data as any;
  assert.deepEqual(v.tiles.filter((t: any) => t.kind === 'product').map((t: any) => t.productId), ['iphone-17', 'ipad-air'], 'produtos diferentes no mesmo Bento');
  assert.equal(v.main, 'b'); assert.equal(v.mobile, 'carousel');
  const refs = references({ name: 'x', components: [v] } as any);
  assert.ok(refs.products.includes('iphone-17') && refs.products.includes('ipad-air'));
  assert.ok(refs.media.includes(M(9).split('/').pop()!), 'vídeo de fundo da célula é referência de mídia');
  // Destinos: só https; destaque principal precisa existir; modelos e modos fechados.
  assert.ok(!comp({ ...b, tiles: [tile({ link: { kind: 'url', url: 'javascript:alert(1)' } })] }).success, 'javascript: recusado');
  assert.ok(!comp({ ...b, tiles: [tile({ link: { kind: 'url', url: 'http://inseguro.com' } })] }).success, 'só https');
  assert.ok(!comp({ ...b, main: 'zzz' }).success, 'destaque principal inexistente');
  assert.ok(!comp({ ...b, template: 'grid-9x9' }).success);
  assert.ok(!comp({ ...b, mobile: 'masonry' }).success);
  assert.ok(!comp({ ...b, tiles: [tile({ imgScale: 400 })] }).success);
  assert.ok(!comp({ ...b, tiles: Array.from({ length: 13 }, (_, i) => tile({ id: 'x' + i })) }).success, 'limite de células');
});

test('Bento antigo (antes do 2.0) continua válido, com cada bloco virando célula com os padrões neutros', () => {
  const old = componentSchema.parse({ ...base, type: 'bento', title: 'Linha', template: 'main-sides', productId: 'iphone-17',
    tiles: [{ id: 'a', kind: 'product', size: 'large' }, { id: 'b', kind: 'specs', size: 'square' }, { id: 'c', kind: 'text', title: 'Garantia' }] }) as any;
  assert.equal(old.main, ''); assert.equal(old.mobile, 'auto'); assert.equal(old.photo, null); assert.equal(old.photoBg, null);
  const t = old.tiles[0];
  assert.deepEqual([t.subtitle, t.badge, t.showPrice, t.bg, t.overlay, t.textColor, t.imgPos, t.imgScale, t.anim, t.typo, t.hideMobile], ['', '', false, null, 0, '', 'center', 100, 'none', null, false]);
  assert.equal(old.tiles[0].productId, '', 'célula de produto continua usando o produto da composição');
});

test('servidor confere o tipo da mídia de fundo: vídeo de fundo precisa ser vídeo', async () => {
  const sec = (video: string) => ({ name: 'Bento', slot: 'meio', components: [{ ...base, type: 'bento', tiles: [tile({ id: 'a', bg: { kind: 'video', video } })] }] });
  assert.equal(await checkReferences(sectionSchema.parse(sec(M(9))) as any), null);
  assert.match(String(await checkReferences(sectionSchema.parse(sec(M(1))) as any)), /não é um vídeo/);
  const s2 = { name: 'S', slot: 'meio', look: { bg: { kind: 'video', video: M(2) } }, components: [{ ...base, ...heading }] };
  assert.match(String(await checkReferences(sectionSchema.parse(s2) as any)), /não é um vídeo/, 'fundo externo da seção também');
});

test('publicar: aparência, fundo da seção, Bento 2.0 e identidade global persistem; global não apaga o individual', async () => {
  const look = { typo: { title: { font: 'syne', weight: '800' }, text: null } };
  const S = { name: 'Vitrine', slot: 'meio', look: { bg: { kind: 'image', image: M(3), pos: { x: 30, y: 70 }, posMobile: { x: 50, y: 20 }, overlay: 30 } },
    components: [{ ...base, ...heading, look }, { ...base, id: 'c2', type: 'bento', template: 'main-three', main: 'b', tiles: [tile({ id: 'a', kind: 'product', productId: 'iphone-17' }), tile({ id: 'b', kind: 'category', ref: 'ipad' }), tile({ id: 'c', kind: 'video', video: M(9) }), tile({ id: 'd', kind: 'brand', ref: 'Apple' })] }] };
  let r = await call('admin/site/publish', working([S], { identity: { type: { body: 'inter', heading: 'playfair-display', price: 'dm-sans', baseSize: 17 } } }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  let pub = await publicSections() as any[];
  const sec = pub.find(x => x.name === 'Vitrine');
  assert.deepEqual(sec.look.bg.posMobile, { x: 50, y: 20 }); assert.equal(sec.components[0].look.typo.title.font, 'syne');
  assert.equal(sec.components[1].tiles.length, 4); assert.equal(sec.components[1].main, 'b');
  const read = () => publicSettings(settingsSchema.parse(JSON.parse(store.siteSetting.find((x: any) => x.key === SETTINGS_KEY).value)) as any) as any;
  assert.equal(read().identity.type.heading, 'playfair-display'); assert.equal(read().identity.type.baseSize, 17);
  // Mudança só global: o título personalizado do componente continua com a fonte dele.
  r = await call('admin/site/publish', working([{ id: store.siteSection[0].id, payload: S }], { identity: { type: { body: 'roboto', heading: 'oswald' } } }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  pub = await publicSections() as any[];
  assert.equal(pub.find(x => x.name === 'Vitrine').components[0].look.typo.title.font, 'syne', 'individual preservado');
  assert.equal(read().identity.type.heading, 'oswald');
  // Restaurar o padrão global (null) volta à tipografia de sempre sem tocar em nada mais.
  r = await call('admin/site/publish', working([{ id: store.siteSection[0].id, payload: S }], { identity: null }));
  assert.equal(r.status, 200); assert.equal(read().identity, null);
  // Identidade inválida é recusada pelo servidor.
  r = await call('admin/site/publish', working([{ id: store.siteSection[0].id, payload: S }], { identity: { type: { body: 'arial' } } }));
  assert.notEqual(r.status, 200);
});
