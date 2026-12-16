// Refinamento retroativo e versionamento não destrutivo: mesma mídia lógica, vínculos intactos (produtos,
// cores, prateleiras, carrossel), histórico restaurável, lote que não corrompe o acervo, URLs versionadas.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const { mediaRoute } = await import('../lib/media-tools');
const storage = await import('../lib/storage');
const { cutoutMap } = await import('../lib/product-photos');
const { versionMediaUrls } = await import('../lib/media-urls');
const { GET } = await import('../app/api/[...path]/route');
const { db } = await import('../lib/db');
const store = (db as any).__store;

const objects = new Map<string, Buffer>();
const fail: { put?: boolean; get?: boolean; del?: boolean } = {};
storage.useStorageBackend({
  async put(k, b) { if (fail.put) throw new Error('R2 fora do ar'); objects.set(k, Buffer.from(b)); },
  async get(k) { if (fail.get) throw new Error('R2 fora do ar'); return objects.has(k) ? { body: objects.get(k)! } : null; },
  async del(k) { if (fail.del) throw new Error('R2 fora do ar'); objects.delete(k); }
});
const ID = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const M = (n: number) => '/api/media/' + ID(n);
const ok = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });
const failRes = (status: number, message: string) => new Response(JSON.stringify({ error: message }), { status });
const audits: string[] = [];
async function call(path: string, body?: unknown) {
  const req = new Request('https://loja.test/api/' + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) });
  const r = await mediaRoute(path.split('?')[0], body === undefined ? 'GET' : 'POST', req, ok, failRes, async (a, ref) => { audits.push(a + ':' + ref); });
  if (!r) return null;
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, headers: r.headers, body: ct.includes('image') ? await r.arrayBuffer() : await r.json() as any };
}
// Foto de estúdio: fundo cinza claro, aparelho com contorno claro (halo) — caso típico de refinamento.
const photo = () => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#e9e9e9"/><rect x="120" y="50" width="160" height="300" rx="30" fill="#1c1c1e" stroke="#d6d6d6" stroke-width="4"/></svg>`)).jpeg({ quality: 92 }).toBuffer();
// PNG já transparente (importado recortado), com franja clara e pontinhos soltos.
const transparent = () => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect x="80" y="40" width="140" height="220" rx="24" fill="#202022" stroke="#eeeeee" stroke-width="5"/><rect x="20" y="20" width="3" height="3" fill="#cccccc"/></svg>`)).png().toBuffer();
const opaque = () => sharp({ create: { width: 200, height: 200, channels: 3, background: '#ff0000' } }).png().toBuffer();
const row = (n: number | string) => store.media.find((m: any) => m.id === (typeof n === 'number' ? ID(n) : n));
const media = (n: number, over: any = {}) => ({ id: ID(n), kind: 'image', mime: 'image/webp', size: 1000, rev: 0, createdAt: new Date(Date.now() - (100 - n) * 1000), ...over });
const prod = (id: string, colors: any[], gallery: string[]) => ({ id, cat: 'iphone', name: 'Produto ' + id, cond: 'Lacrado', priceCents: 100000, colors: JSON.stringify(colors), options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: JSON.stringify(gallery), videoId: '', brand: 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(), archivedAt: null, extra: '{}', updatedAt: new Date() });
const shelf = (id: string, picks: any[]) => JSON.stringify({ name: 'Prateleira ' + id, slot: 'meio', background: 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null,
  components: [{ type: 'products', id: 'c' + id, span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null, title: 'Vitrine', subtitle: '', productIds: ['a', 'b'], hidden: [], layout: 'grid', photo: { source: 'cutout', picks } }] });

let CUT = '';
beforeEach(async () => {
  audits.length = 0; objects.clear(); for (const k of Object.keys(fail)) delete (fail as any)[k];
  for (const k of Object.keys(store)) store[k].length = 0;
  store.media = [media(1), media(2), media(3)];
  objects.set(storage.keyOf({ id: ID(1), kind: 'image' }), await photo());
  objects.set(storage.keyOf({ id: ID(2), kind: 'image' }), (await storage.processImage(await transparent())).body);
  objects.set(storage.keyOf({ id: ID(3), kind: 'image' }), (await storage.processImage(await opaque())).body);
  // Versão sem fundo feita pela ferramenta, SEM refinamento (como as fotos tratadas antes desta versão).
  const r = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 14, feather: 1 }, mode: 'new' });
  CUT = r!.body.url;
  store.category = [{ id: 'iphone', name: 'iPhone', type: 'phone' }];
  // A mesma versão sem fundo em vários lugares: cor, galeria, duas prateleiras (escolha manual) e o carrossel.
  store.product = [prod('a', [['Preto', '#111', CUT], ['Branco', '#fff', M(1)]], [CUT, M(1)]), prod('b', [['Preto', '#111', M(1)]], [M(1)])];
  store.siteSection = [{ id: 's1', draft: shelf('1', [{ id: 'a', src: CUT }]), live: shelf('1', [{ id: 'a', src: CUT }]), position: 0, hidden: false },
    { id: 's2', draft: shelf('2', [{ id: 'b', src: CUT }]), live: shelf('2', [{ id: 'b', src: CUT }]), position: 1, hidden: false }];
  store.siteSetting = [{ key: 'store.settings', value: JSON.stringify({ carousel: { slides: [{ image: CUT }] } }) }];
  store.storageOrphan = [];
});
const snapshot = () => JSON.stringify({ p: store.product.map((p: any) => [p.colors, p.gallery]), s: store.siteSection.map((s: any) => [s.draft, s.live]), c: store.siteSetting.map((x: any) => x.value) });

test('refinar uma imagem já usada em várias prateleiras: mesmo endereço, nenhum vínculo muda, anterior restaurável', async () => {
  const before = snapshot(), cid = CUT.split('/').pop()!, oldBytes = objects.get(storage.keyOf({ id: cid, kind: 'image', rev: 0 }));
  const r = await call('admin/media/refine', { media: CUT, preset: 'equilibrado', mode: 'replace' });
  assert.equal(r!.status, 200, JSON.stringify(r!.body)); assert.equal(r!.body.status, 'done'); assert.equal(r!.body.url, CUT); assert.equal(r!.body.how, 'refeito');
  assert.equal(snapshot(), before, 'produtos, cores, galerias, prateleiras e carrossel intactos');
  const m = row(cid); assert.equal(m.rev, 1);
  const meta = JSON.parse(m.edit);
  assert.equal(meta.options.shrink, 1); assert.equal(meta.options.tolerance, 14, 'ajustes da remoção preservados');
  assert.deepEqual(meta.history.map((h: any) => [h.rev, h.label]), [[0, 'Antes do refinamento']]);
  assert.ok(objects.has(storage.keyOf({ id: cid, kind: 'image', rev: 0 })), 'versão anterior guardada');
  assert.ok(objects.has(storage.keyOf({ id: ID(1), kind: 'image' })), 'original preservada');
  assert.equal(store.media.length, 4, 'nenhuma mídia nova');
  // Antes e depois disponíveis no painel.
  const v = await call('admin/media/versions?media=' + encodeURIComponent(CUT));
  assert.equal(v!.body.current.rev, 1); assert.equal(v!.body.history[0].rev, 0); assert.ok(v!.body.usage.length >= 4, 'onde é usada');
  const old = await call('admin/media/revision?media=' + encodeURIComponent(CUT) + '&rev=0');
  assert.equal(old!.status, 200); assert.deepEqual(Buffer.from(old!.body), oldBytes); assert.match(old!.headers.get('cache-control')!, /private/);
  // Restaurar: volta o arquivo anterior, vínculos intactos, a refinada fica no histórico.
  const back = await call('admin/media/restore', { media: CUT, rev: 0 });
  assert.equal(back!.status, 200); assert.equal(row(cid).rev, 0); assert.equal(JSON.parse(row(cid).edit).options.shrink, 0);
  assert.deepEqual(JSON.parse(row(cid).edit).history.map((h: any) => h.rev), [1]);
  assert.equal(snapshot(), before);
  // E de novo para a refinada.
  assert.equal((await call('admin/media/restore', { media: CUT, rev: 1 }))!.body.rev, 1);
  assert.deepEqual(store.storageOrphan, []);
});

test('URL versionada: o catálogo público entrega ?v=<revisão> em todos os lugares e o arquivo da revisão é imutável', async () => {
  await call('admin/media/refine', { media: CUT, preset: 'suave', mode: 'replace' });
  const d = await versionMediaUrls({ a: CUT, list: [CUT, M(1)], map: { [CUT]: CUT } });
  assert.deepEqual(d, { a: CUT + '?v=1', list: [CUT + '?v=1', M(1)], map: { [CUT + '?v=1']: CUT + '?v=1' } }, 'mídia nunca substituída segue igual');
  const r = await GET(new Request('https://loja.test/api/catalog') as any, { params: Promise.resolve({ path: ['catalog'] }) });
  const cat = await r.json(), body = JSON.stringify(cat);
  assert.equal(cat.sections.length, 2, 'prateleiras publicadas');
  assert.ok(cat.sections.every((s: any) => s.components[0].photo.picks[0].src === CUT + '?v=1'), 'escolhas das prateleiras com a versão atual');
  assert.ok(body.includes(CUT + '?v=1'), 'produtos e prateleiras com a versão atual'); assert.ok(!body.includes(CUT + '"'), 'nenhuma referência sem versão');
  const cid = CUT.split('/').pop()!, ctx = { params: Promise.resolve({ path: ['media', cid] }) };
  const imm = await GET(new Request('https://loja.test/api/media/' + cid + '?v=1') as any, ctx);
  assert.equal(imm.status, 200); assert.match(imm.headers.get('cache-control')!, /immutable/);
  const bare = await GET(new Request('https://loja.test/api/media/' + cid) as any, { params: Promise.resolve({ path: ['media', cid] }) });
  assert.equal(bare.headers.get('cache-control'), 'no-cache', 'endereço sem versão sempre revalida depois de substituído');
  const stale = await GET(new Request('https://loja.test/api/media/' + cid + '?v=0') as any, { params: Promise.resolve({ path: ['media', cid] }) });
  assert.equal(stale.headers.get('cache-control'), 'no-cache');
});

test('salvar como nova imagem independente: nada do que está em uso muda e a escolha automática continua a mesma', async () => {
  const before = snapshot();
  const autoBefore = await cutoutMap(store.product);
  const r = await call('admin/media/refine', { media: CUT, preset: 'forte', mode: 'new' });
  assert.equal(r!.status, 200); assert.equal(r!.body.mode, 'new'); assert.notEqual(r!.body.url, CUT);
  const nova = row(r!.body.url.split('/').pop());
  assert.equal(nova.sourceId, ID(1), 'agrupada com as versões da mesma original'); assert.equal(JSON.parse(nova.edit).independent, true);
  assert.equal(row(CUT.split('/').pop()!).rev, 0, 'versão em uso intocada');
  assert.equal(snapshot(), before);
  assert.deepEqual([...(await cutoutMap(store.product)).entries()], [...autoBefore.entries()], 'prateleiras "sem fundo automático" não trocam sozinhas');
});

test('imagem já transparente (importada ou original): refina a transparência, guarda a revisão 0 e repetir não acumula', async () => {
  const k0 = storage.keyOf({ id: ID(2), kind: 'image', rev: 0 }), orig = objects.get(k0);
  const r1 = await call('admin/media/refine', { media: M(2), values: { shrink: 1, specks: 2, decontam: 50 }, mode: 'replace' });
  assert.equal(r1!.status, 200, JSON.stringify(r1!.body)); assert.equal(r1!.body.how, 'transparencia'); assert.match(r1!.body.note, /foto original/);
  assert.equal(row(2).rev, 1); assert.deepEqual(objects.get(k0), orig, 'arquivo enviado guardado intacto');
  const first = objects.get(storage.keyOf({ id: ID(2), kind: 'image', rev: 1 }))!;
  const a = await sharp(first).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const meta1 = JSON.parse(row(2).edit); assert.equal(meta1.base, 0); assert.equal(meta1.refine.shrink, 1);
  // Mesmo ajuste de novo: parte da base, resultado idêntico (sem revisão nova).
  const r2 = await call('admin/media/refine', { media: M(2), values: { shrink: 1, specks: 2, decontam: 50 }, mode: 'replace' });
  assert.equal(r2!.body.status, 'unchanged'); assert.equal(row(2).rev, 1);
  // Ajuste mais forte: parte da base também (não do resultado anterior).
  await call('admin/media/refine', { media: M(2), values: { shrink: 2 }, mode: 'replace' });
  assert.equal(row(2).rev, 2); assert.equal(JSON.parse(row(2).edit).base, 0);
  assert.ok(a.info.width > 0);
  assert.equal((await call('admin/media/restore', { media: M(2), rev: 0 }))!.status, 200);
  assert.equal(row(2).rev, 0, 'volta exatamente para o arquivo enviado');
});

test('foto sem transparência não é "refinada" por engano', async () => {
  const r = await call('admin/media/refine', { media: M(3), preset: 'suave', mode: 'replace' });
  assert.equal(r!.status, 400); assert.match(r!.body.error, /não tem fundo removido/); assert.equal(row(3).rev, 0);
});

test('imagens aprovadas ficam de fora do lote, salvo confirmação explícita', async () => {
  assert.equal((await call('admin/media/approve', { media: [CUT], approved: true }))!.body.count, 1);
  const skip = await call('admin/media/refine', { media: CUT, preset: 'forte', mode: 'replace' });
  assert.equal(skip!.body.status, 'skipped'); assert.equal(row(CUT.split('/').pop()!).rev, 0);
  const lib = await call('admin/media/library'); assert.equal(lib!.body.items.find((i: any) => i.url === CUT).approved, true);
  const go = await call('admin/media/refine', { media: CUT, preset: 'forte', mode: 'replace', includeApproved: true });
  assert.equal(go!.body.status, 'done');
  assert.equal(JSON.parse(row(CUT.split('/').pop()!).edit).approved, true, 'marcação preservada');
});

test('lote com falha no meio não corrompe o acervo: cada imagem é independente', async () => {
  const before = snapshot();
  const urls = [CUT, M(3), M(2)], out: any[] = [];
  for (const u of urls) {
    fail.put = u === M(2); // armazenamento cai justo na última
    out.push(await call('admin/media/refine', { media: u, preset: 'equilibrado', mode: 'replace' }));
  }
  assert.deepEqual(out.map(r => r!.status), [200, 400, 502]);
  assert.equal(row(CUT.split('/').pop()!).rev, 1, 'a primeira foi refinada');
  assert.equal(row(3).rev, 0); assert.equal(row(2).rev, 0, 'a que falhou ficou exatamente como estava');
  assert.equal(row(2).edit ?? null, null);
  assert.deepEqual(store.storageOrphan, [], 'nada perdido no armazenamento');
  assert.equal(snapshot(), before);
  for (const m of store.media) assert.ok(objects.has(storage.keyOf(m)), 'toda mídia aponta para arquivo existente');
});

test('excluir uma mídia leva todo o histórico; restaurar recusa versão sem arquivo', async () => {
  await call('admin/media/refine', { media: M(2), preset: 'suave', mode: 'replace' });
  const keys = [0, 1].map(rev => storage.keyOf({ id: ID(2), kind: 'image', rev }));
  objects.delete(keys[0]);
  const bad = await call('admin/media/restore', { media: M(2), rev: 0 });
  assert.equal(bad!.status, 400); assert.match(bad!.body.error, /Nada foi alterado/); assert.equal(row(2).rev, 1);
  const del = await call('admin/media/delete', { media: [M(2)] });
  assert.deepEqual(del!.body.deleted, [M(2)]); assert.ok(keys.every(k => !objects.has(k)));
});

test('revisões substituídas antes do histórico podem ser recuperadas enquanto o arquivo existir', async () => {
  const cid = CUT.split('/').pop()!, k0 = storage.keyOf({ id: cid, kind: 'image', rev: 0 });
  // Como a versão anterior do sistema fazia: revisão 1 em uso, revisão 0 na fila de limpeza.
  objects.set(storage.keyOf({ id: cid, kind: 'image', rev: 1 }), objects.get(k0)!);
  row(cid).rev = 1; row(cid).edit = JSON.stringify({ tool: 'remove-background', options: { tolerance: 14, feather: 2 } });
  store.storageOrphan.push({ key: k0, reason: 'revisão substituída', createdAt: new Date() });
  const v = await call('admin/media/versions?media=' + encodeURIComponent(CUT));
  assert.deepEqual(v!.body.recoverable.map((r: any) => r.rev), [0]);
  const r = await call('admin/media/restore', { media: CUT, rev: 0, recover: true });
  assert.equal(r!.status, 200); assert.equal(row(cid).rev, 0); assert.deepEqual(store.storageOrphan, [], 'saiu da fila de limpeza');
  assert.deepEqual(JSON.parse(row(cid).edit).history.map((h: any) => h.rev), [1]);
});

test('histórico limitado: a revisão mais antiga sai, a base nunca', async () => {
  for (let i = 0; i < 15; i++) await call('admin/media/refine', { media: M(2), values: { shrink: (i % 5) * 0.5 + 0.5, smooth: Math.floor(i / 5) }, mode: 'replace' });
  const meta = JSON.parse(row(2).edit), revs = meta.history.map((h: any) => h.rev);
  assert.ok(revs.length <= 12); assert.ok(revs.includes(0), 'arquivo enviado (base) sempre guardado');
  for (const r of revs) assert.ok(objects.has(storage.keyOf({ id: ID(2), kind: 'image', rev: r })));
});

test('biblioteca informa nome, produtos, cores, refinamento e uso automático', async () => {
  await call('admin/media/refine', { media: CUT, preset: 'suave', mode: 'replace' });
  const lib = await call('admin/media/library'), it = lib!.body.items.find((i: any) => i.url === CUT);
  assert.equal(it.refined, true); assert.equal(it.revs, 1); assert.equal(it.rev, 1);
  assert.deepEqual(it.products.map((p: any) => p.id), ['a', 'b'], 'b usa por escolha automática'); assert.deepEqual(it.colors, ['Preto']); assert.equal(it.auto, true);
  const orig = lib!.body.items.find((i: any) => i.url === M(1)); assert.equal(orig.refined, false);
});
