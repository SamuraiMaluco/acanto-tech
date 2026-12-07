// Biblioteca de mídias: remover fundo (prévia e nova mídia), uso nos produtos, troca com confirmação e volta à original.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const { mediaRoute } = await import('../lib/media-tools');
const { GET, POST } = await import('../app/api/[...path]/route');
const { db } = await import('../lib/db');
const store = (db as any).__store;

const ID = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const M = (n: number) => '/api/media/' + ID(n);
const files = new Map<string, Buffer>();
let saved = 0;
const io = {
  read: async (id: string) => files.get(id) || null,
  save: async (body: Buffer, meta: { sourceId: string; edit: string }) => {
    const id = ID(900 + ++saved); files.set(id, body);
    store.media.push({ id, kind: 'image', mime: 'image/webp', size: body.length, createdAt: new Date(), sourceId: meta.sourceId, edit: meta.edit });
    return '/api/media/' + id;
  }
};
const ok = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });
const fail = (status: number, message: string) => new Response(JSON.stringify({ error: message }), { status });
const audits: string[] = [];
async function call(path: string, body?: unknown, limit?: () => Promise<boolean>) {
  const req = new Request('https://loja.test/api/' + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) });
  const r = await mediaRoute(path.split('?')[0], body === undefined ? 'GET' : 'POST', req, ok, fail, async (a, ref) => { audits.push(a + ':' + ref); }, { io, limit });
  return r ? { status: r.status, body: await r.json() as any } : null;
}
const prod = (id: string, colors: any[], gallery: string[]) => ({ id, cat: 'iphone', name: 'Produto ' + id, cond: 'Lacrado', priceCents: 100000, colors: JSON.stringify(colors), options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: JSON.stringify(gallery), videoId: '', brand: 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(), archivedAt: null, extra: '{}', updatedAt: new Date() });
const photo = () => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="504" height="504"><rect width="504" height="504" fill="#efefef"/><rect x="160" y="60" width="184" height="384" rx="34" fill="#fff" stroke="#c8c8cc" stroke-width="3"/></svg>')).jpeg().toBuffer();

beforeEach(async () => {
  audits.length = 0; saved = 0; files.clear();
  files.set(ID(1), await photo());
  store.media = [{ id: ID(1), kind: 'image', mime: 'image/webp', size: 10, createdAt: new Date() }, { id: ID(2), kind: 'video', mime: 'video/mp4', size: 10, createdAt: new Date() }, { id: ID(3), kind: 'image', mime: 'image/webp', size: 10, createdAt: new Date() }];
  store.product = [prod('a', [['Branco', '#ffffff', M(1)], ['Preto', '#111111']], [M(1), M(3)]), prod('b', [['Branco', '#ffffff', M(1)]], []), prod('c', [['Azul', '#2233ff', M(3)]], [])];
  store.siteSection = [{ id: 's1', draft: JSON.stringify({ image: M(1) }), live: null, position: 0, hidden: false }];
  store.promotion = []; store.siteSetting = []; store.contentBlock = [];
});

test('prévia não grava nada e devolve imagem com alpha e avaliação', async () => {
  const r = await call('admin/media/cutout/preview', { media: M(1), options: { tolerance: null, feather: 1, holes: false } });
  assert.equal(r!.status, 200);
  assert.match(r!.body.image, /^data:image\/webp;base64,/);
  assert.equal(r!.body.stats.quality, 'boa');
  assert.equal(store.media.length, 3, 'prévia não cria mídia'); assert.equal(audits.length, 0);
});

test('salvar cria NOVA mídia ligada à original; a original fica intacta e os produtos não mudam sozinhos', async () => {
  const before = files.get(ID(1));
  const r = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12, feather: 1.5, holes: false } });
  assert.equal(r!.status, 200);
  const nova = store.media.find((m: any) => '/api/media/' + m.id === r!.body.url);
  assert.equal(nova.sourceId, ID(1));
  assert.deepEqual(JSON.parse(nova.edit).options, { tolerance: 12, feather: 1.5, holes: false });
  assert.equal(files.get(ID(1)), before, 'arquivo original intocado');
  const meta = await sharp(files.get(nova.id)!).metadata(); assert.equal(meta.hasAlpha, true);
  assert.deepEqual(r!.body.usage.products.map((p: any) => [p.id, p.where]), [['a', ['Cor Branco', 'Galeria']], ['b', ['Cor Branco']]]);
  assert.equal(r!.body.usage.elsewhere, 1, 'citada também no site');
  assert.ok(store.product.every((p: any) => !p.colors.includes(r!.body.url)), 'nenhum produto trocado sem confirmação');
  assert.deepEqual(audits, ['media.cutout:' + nova.id]);
});

test('trocar nos produtos escolhidos e depois voltar para a original', async () => {
  const { body } = (await call('admin/media/cutout/save', { media: M(1), options: {} }))!;
  const sw = await call('admin/media/replace', { from: M(1), to: body.url, productIds: ['a'] });
  assert.equal(sw!.status, 200); assert.equal(sw!.body.count, 1);
  const a = store.product.find((p: any) => p.id === 'a'), b = store.product.find((p: any) => p.id === 'b');
  assert.equal(JSON.parse(a.colors)[0][2], body.url); assert.deepEqual(JSON.parse(a.gallery), [body.url, M(3)]);
  assert.equal(JSON.parse(a.colors)[1].length, 2, 'cor sem foto continua sem foto');
  assert.equal(JSON.parse(b.colors)[0][2], M(1), 'produto não escolhido não muda');
  const back = await call('admin/media/replace', { from: body.url, to: M(1), productIds: ['a'] });
  assert.equal(back!.status, 200);
  assert.equal(JSON.parse(a.colors)[0][2], M(1)); assert.deepEqual(JSON.parse(a.gallery), [M(1), M(3)]);
});

test('troca só entre versões da mesma foto, só em produtos que a usam', async () => {
  assert.equal((await call('admin/media/replace', { from: M(1), to: M(3), productIds: ['a'] }))!.status, 400, 'foto sem relação');
  const { body } = (await call('admin/media/cutout/save', { media: M(1), options: {} }))!;
  assert.equal((await call('admin/media/replace', { from: M(1), to: body.url, productIds: ['c'] }))!.status, 400, 'produto não usa a foto');
  assert.equal((await call('admin/media/replace', { from: M(1), to: body.url, productIds: ['zzz'] }))!.status, 404);
  await assert.rejects(call('admin/media/replace', { from: 'https://evil.test/x.png', to: body.url, productIds: ['a'] }));
});

test('vídeo, mídia inexistente, limite e fundo complexo', async () => {
  assert.equal((await call('admin/media/cutout/preview', { media: M(2), options: {} }))!.status, 404);
  assert.equal((await call('admin/media/cutout/preview', { media: M(77), options: {} }))!.status, 404);
  assert.equal((await call('admin/media/cutout/preview', { media: M(1), options: {} }, async () => false))!.status, 429);
  await assert.rejects(call('admin/media/cutout/preview', { media: M(1), options: { tolerance: 999 } }));
  files.set(ID(3), await sharp({ create: { width: 300, height: 300, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer());
  const r = await call('admin/media/cutout/preview', { media: M(3), options: {} });
  assert.equal(r!.status, 400); assert.match(r!.body.error, /já tem fundo transparente/);
});

test('uso da foto e rota desconhecida', async () => {
  const u = await call('admin/media/usage?media=' + encodeURIComponent(M(3)));
  assert.deepEqual(u!.body.products.map((p: any) => p.id), ['a', 'c']);
  assert.equal(await call('admin/media/outra', {}), null);
});

test('na API real: exige origem confiável e sessão de administrador', async () => {
  const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split('/') }) });
  const body = JSON.stringify({ media: M(1), options: {} });
  const evil = await POST(new Request('https://loja.test/api/admin/media/cutout/save', { method: 'POST', headers: { origin: 'https://evil.test' }, body }) as any, ctx('admin/media/cutout/save'));
  assert.equal(evil.status, 403);
  const anon = await POST(new Request('https://loja.test/api/admin/media/cutout/save', { method: 'POST', headers: { origin: 'https://loja.test' }, body }) as any, ctx('admin/media/cutout/save'));
  assert.equal(anon.status, 401);
  const usage = await GET(new Request('https://loja.test/api/admin/media/usage?media=' + M(1)) as any, ctx('admin/media/usage'));
  assert.equal(usage.status, 401);
  assert.equal(store.media.length, 3, 'nada criado');
});
