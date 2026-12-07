// Biblioteca de mídias: remover fundo (nova cópia × substituir), exclusão individual e em massa com
// verificação de uso, cópias idênticas (SHA-256), falhas do R2 e limpeza. R2 simulado em memória.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.env.BETTER_AUTH_URL = 'https://loja.test'; process.env.BETTER_AUTH_SECRET = 's'.repeat(40); process.env.ADMIN_EMAIL = 'dono@loja.test';
const { mediaRoute } = await import('../lib/media-tools');
const storage = await import('../lib/storage');
const { GET, POST } = await import('../app/api/[...path]/route');
const { db } = await import('../lib/db');
const store = (db as any).__store;

/* ---- R2 em memória, com falhas sob encomenda ---- */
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
async function call(path: string, body?: unknown, limit?: () => Promise<boolean>) {
  const req = new Request('https://loja.test/api/' + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) });
  const r = await mediaRoute(path.split('?')[0], body === undefined ? 'GET' : 'POST', req, ok, failRes, async (a, ref) => { audits.push(a + ':' + ref); }, { limit });
  return r ? { status: r.status, body: await r.json() as any } : null;
}
const prod = (id: string, colors: any[], gallery: string[], over: any = {}) => ({ id, cat: 'iphone', name: 'Produto ' + id, cond: 'Lacrado', priceCents: 100000, colors: JSON.stringify(colors), options: '[]', specs: '[]', lenses: 2, published: true, available: true, featured: false, position: 0, badge: '', gallery: JSON.stringify(gallery), videoId: '', brand: 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(), archivedAt: null, extra: '{}', updatedAt: new Date(), ...over });
const photo = (stroke = '#c8c8cc') => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="504" height="504"><rect width="504" height="504" fill="#efefef"/><rect x="160" y="60" width="184" height="384" rx="34" fill="#fff" stroke="${stroke}" stroke-width="3"/></svg>`)).jpeg().toBuffer();
const media = (n: number, over: any = {}) => ({ id: ID(n), kind: 'image', mime: 'image/webp', size: 1000 + n, rev: 0, createdAt: new Date(Date.now() - (100 - n) * 1000), ...over });
const put = (n: number, body: Buffer, rev = 0) => objects.set(storage.keyOf({ id: ID(n), kind: 'image', rev }), body);
const row = (n: number) => store.media.find((m: any) => m.id === ID(n));

beforeEach(async () => {
  audits.length = 0; objects.clear(); for (const k of Object.keys(fail)) delete (fail as any)[k];
  for (const k of Object.keys(store)) store[k].length = 0;
  const original = await photo();
  store.media = [media(1), media(2, { kind: 'video', mime: 'video/mp4' }), media(3), media(4)];
  put(1, original); objects.set(storage.keyOf({ id: ID(2), kind: 'video', mime: 'video/mp4' }), Buffer.from('video')); put(3, await photo('#333')); put(4, Buffer.from('livre'));
  store.product = [prod('a', [['Branco', '#ffffff', M(1)], ['Preto', '#111111']], [M(1), M(3)]), prod('b', [['Branco', '#ffffff', M(1)]], [])];
  store.storageOrphan = [];
});

/* ---------------- remover fundo: nova cópia × substituir ---------------- */
test('prévia não grava nada; salvar cria nova cópia ligada à original e a original fica intacta', async () => {
  const before = objects.get(storage.keyOf({ id: ID(1), kind: 'image' }));
  const pv = await call('admin/media/cutout/preview', { media: M(1), options: {} });
  assert.equal(pv!.status, 200); assert.equal(store.media.length, 4, 'prévia não cria mídia'); assert.equal(objects.size, 4);
  const r = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12 }, mode: 'new' });
  assert.equal(r!.status, 200); assert.equal(r!.body.mode, 'new'); assert.equal(r!.body.reused, false);
  const nova = store.media.find((m: any) => '/api/media/' + m.id === r!.body.url);
  assert.equal(nova.sourceId, ID(1)); assert.match(nova.sha256, /^[a-f0-9]{64}$/);
  assert.equal(objects.get(storage.keyOf({ id: ID(1), kind: 'image' })), before, 'arquivo original intocado');
  assert.ok(store.product.every((p: any) => !p.colors.includes(r!.body.url)), 'nenhum produto muda sem confirmação');
  assert.equal(store.storageOrphan.length, 0, 'nada pendente');
});

test('mesmo tratamento salvo de novo não duplica: reaproveita a cópia idêntica', async () => {
  const a = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12 }, mode: 'new' });
  const n = store.media.length, files = objects.size;
  const b = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12 }, mode: 'new' });
  assert.equal(b!.body.reused, true); assert.equal(b!.body.url, a!.body.url);
  assert.equal(store.media.length, n); assert.equal(objects.size, files);
  const c = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12, feather: 3 }, mode: 'new' });
  assert.notEqual(c!.body.url, a!.body.url, 'tratamento diferente vira outra cópia quando pedida');
});

test('substituir imagem tratada: mesmo endereço, revisão nova, arquivo antigo apagado, referências intactas', async () => {
  const t = (await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12, feather: 0 }, mode: 'new' }))!.body.url;
  const tid = t.split('/').pop();
  store.product[0].gallery = JSON.stringify([t]);
  const oldKey = storage.keyOf({ id: tid, kind: 'image', rev: 0 }), oldBytes = objects.get(oldKey);
  const r = await call('admin/media/cutout/save', { media: t, options: { tolerance: 12, feather: 3 }, mode: 'replace', target: t });
  assert.equal(r!.status, 200); assert.equal(r!.body.url, t); assert.equal(r!.body.unchanged, false);
  const m = store.media.find((x: any) => x.id === tid);
  assert.equal(m.rev, 1); assert.ok(m.updatedAt);
  assert.ok(!objects.has(oldKey), 'revisão anterior saiu do R2');
  assert.notDeepEqual(objects.get(storage.keyOf({ id: tid, kind: 'image', rev: 1 })), oldBytes);
  assert.equal(JSON.parse(store.product[0].gallery)[0], t, 'produto continua com o mesmo endereço');
  assert.ok(r!.body.usage.refs.some((x: any) => /galeria/.test(x.label)), 'alcance da substituição informado');
  assert.equal(store.media.filter((x: any) => x.sourceId === ID(1)).length, 1, 'nenhuma cópia nova');
  assert.ok(objects.has(storage.keyOf({ id: ID(1), kind: 'image' })), 'original preservada');
  const same = await call('admin/media/cutout/save', { media: M(1), options: { tolerance: 12, feather: 3 }, mode: 'replace', target: t });
  assert.equal(same!.body.unchanged, true); assert.equal(store.media.find((x: any) => x.id === tid).rev, 1, 'sem mudança, sem revisão');
  assert.deepEqual(store.storageOrphan, []);
});

test('substituir só versão tratada desta mesma original', async () => {
  assert.equal((await call('admin/media/cutout/save', { media: M(1), options: {}, mode: 'replace' }))!.status, 400);
  assert.equal((await call('admin/media/cutout/save', { media: M(1), options: {}, mode: 'replace', target: M(3) }))!.status, 400, 'M(3) não é versão de M(1)');
  assert.equal((await call('admin/media/cutout/save', { media: M(1), options: {}, mode: 'replace', target: M(1) }))!.status, 400, 'a original não é substituível');
});

test('R2 fora do ar ao substituir: nada muda e nada fica pendente', async () => {
  const t = (await call('admin/media/cutout/save', { media: M(1), options: { feather: 0 }, mode: 'new' }))!.body.url, tid = t.split('/').pop();
  fail.put = true;
  const r = await call('admin/media/cutout/save', { media: M(1), options: { feather: 3 }, mode: 'replace', target: t });
  assert.equal(r!.status, 502); assert.match(r!.body.error, /Nada foi alterado/);
  assert.equal(store.media.find((x: any) => x.id === tid).rev, 0);
  assert.ok(objects.has(storage.keyOf({ id: tid, kind: 'image', rev: 0 })));
  assert.deepEqual(store.storageOrphan, []);
});

test('R2 falha ao apagar a revisão antiga: troca vale, arquivo antigo fica na fila e a limpeza resolve depois', async () => {
  const t = (await call('admin/media/cutout/save', { media: M(1), options: { feather: 0 }, mode: 'new' }))!.body.url, tid = t.split('/').pop();
  fail.del = true;
  assert.equal((await call('admin/media/cutout/save', { media: M(1), options: { feather: 3 }, mode: 'replace', target: t }))!.status, 200);
  const oldKey = storage.keyOf({ id: tid, kind: 'image', rev: 0 });
  assert.deepEqual(store.storageOrphan.map((o: any) => [o.key, o.reason]), [[oldKey, 'revisão substituída']]);
  assert.equal((await call('admin/media/library'))!.body.summary.pendingCleanup, 1);
  const still = await call('admin/media/cleanup', {}); assert.equal(still!.body.failed, 1, 'R2 ainda fora: continua listado');
  delete fail.del;
  const c = await call('admin/media/cleanup', {});
  assert.equal(c!.body.removed, 1); assert.ok(!objects.has(oldKey)); assert.deepEqual(store.storageOrphan, []);
  assert.ok(objects.has(storage.keyOf({ id: tid, kind: 'image', rev: 1 })), 'revisão atual nunca é limpa');
});

/* ---------------- exclusão ---------------- */
test('exclusão individual de mídia sem uso: banco e R2', async () => {
  const r = await call('admin/media/delete', { media: [M(4)] });
  assert.deepEqual(r!.body.deleted, [M(4)]); assert.deepEqual(r!.body.kept, []);
  assert.equal(row(4), undefined); assert.ok(!objects.has(storage.keyOf({ id: ID(4), kind: 'image' })));
  assert.deepEqual(store.storageOrphan, []); assert.ok(audits.includes('media.delete:' + ID(4)));
});

test('mídia em uso não sai, e o painel recebe onde ela está', async () => {
  const cases: [string, () => void, RegExp][] = [
    ['produto (cor e galeria)', () => {}, /Produto “Produto a” · cor Branco/],
    ['prateleira publicada', () => { store.siteSection.push({ id: 's1', draft: '{}', live: JSON.stringify({ name: 'Vitrine', components: [{ type: 'gallery', images: [{ src: M(4) }] }] }), position: 0, hidden: false }); }, /Espaço do site “Vitrine” \(publicado\)/],
    ['rascunho de espaço', () => { store.siteSection.push({ id: 's2', draft: JSON.stringify({ name: 'Nova', components: [{ image: M(4) }] }), live: null, position: 0, hidden: false }); }, /“Nova” \(rascunho\)/],
    ['topo da loja', () => { store.siteSetting.push({ key: 'store.settings', value: JSON.stringify({ hero: { slides: [{ image: M(4) }] } }) }); }, /Topo da loja/],
    ['rascunho do editor', () => { store.siteSetting.push({ key: 'home.editor.working', value: JSON.stringify({ sections: [{ payload: { x: M(4) } }] }) }); }, /Rascunho do editor/],
    ['promoção', () => { store.promotion.push({ id: 'bf', draft: JSON.stringify({ name: 'Black Friday', banner: M(4) }), live: JSON.stringify({ name: 'Black Friday', banner: M(4) }) }); }, /Promoção ou campanha “Black Friday” \(publicada\)/],
    ['conteúdo antigo', () => { store.contentBlock.push({ id: 'cb', payload: JSON.stringify({ title: 'Aviso', image: M(4) }), published: true }); }, /Conteúdo “Aviso” \(publicado\)/],
    ['produto excluído restaurável', () => { store.siteSetting.push({ key: 'products.removed', value: JSON.stringify([{ id: 'x', colors: [['', '#000000', M(4)]] }]) }); }, /Produto excluído/],
    ['produto arquivado', () => { store.product.push(prod('arq', [['Azul', '#0000ff', M(4)]], [], { archivedAt: new Date(), published: false })); }, /\(arquivado\)/]
  ];
  for (const [name, setup, label] of cases) {
    store.siteSection.length = 0; store.siteSetting.length = 0; store.promotion.length = 0; store.contentBlock.length = 0; store.product = store.product.filter((p: any) => p.id !== 'arq');
    setup();
    const target = name.startsWith('produto (') ? M(1) : M(4);
    const r = await call('admin/media/delete', { media: [target] });
    assert.deepEqual(r!.body.deleted, [], name);
    assert.match(r!.body.kept[0].reasons.join(' | '), label, name);
    assert.ok(row(Number(target.slice(-2))), name + ': registro continua');
  }
  assert.ok(objects.has(storage.keyOf({ id: ID(4), kind: 'image' })), 'arquivo nunca saiu');
});

test('original com versão tratada fica; as duas juntas saem (versão primeiro)', async () => {
  store.product = [];
  const t = (await call('admin/media/cutout/save', { media: M(1), options: {}, mode: 'new' }))!.body.url;
  const alone = await call('admin/media/delete', { media: [M(1)] });
  assert.match(alone!.body.kept[0].reasons[0], /Original de uma foto sem fundo/);
  const both = await call('admin/media/delete', { media: [M(1), t] });
  assert.deepEqual(both!.body.deleted.sort(), [M(1), t].sort()); assert.deepEqual(both!.body.kept, []);
});

test('exclusão em massa: exclui o livre, preserva o usado, informa o que já não existia', async () => {
  const r = await call('admin/media/delete', { media: [M(4), M(1), M(2), M(99)] });
  assert.deepEqual(r!.body.deleted.sort(), [M(2), M(4)].sort(), 'vídeo e foto livres saem');
  assert.deepEqual(r!.body.kept.map((k: any) => k.url), [M(1)]);
  assert.deepEqual(r!.body.missing, [M(99)]);
  assert.ok(!objects.has(storage.keyOf({ id: ID(2), kind: 'video', mime: 'video/mp4' })));
  assert.equal(store.media.length, 2);
});

test('R2 fora do ar ao excluir: some da biblioteca, arquivo fica listado para limpeza', async () => {
  fail.del = true;
  const r = await call('admin/media/delete', { media: [M(4)] });
  assert.deepEqual(r!.body.deleted, [M(4)]); assert.deepEqual(r!.body.storagePending, [M(4)]);
  assert.equal(row(4), undefined);
  assert.deepEqual(store.storageOrphan.map((o: any) => o.reason), ['mídia excluída']);
  delete fail.del;
  assert.equal((await call('admin/media/cleanup', {}))!.body.removed, 1);
  assert.equal(objects.has(storage.keyOf({ id: ID(4), kind: 'image' })), false);
});

test('histórico de versões só avisa: não impede a exclusão', async () => {
  store.contentVersion.push({ id: 'v1', kind: 'section', refId: 's', action: 'publish', payload: JSON.stringify({ image: M(4) }), actor: 'x' });
  const lib = await call('admin/media/library');
  const it = lib!.body.items.find((i: any) => i.url === M(4));
  assert.equal(it.used, false); assert.match(it.refs[0].label, /Histórico/); assert.equal(it.refs[0].block, false);
  assert.deepEqual((await call('admin/media/delete', { media: [M(4)] }))!.body.deleted, [M(4)]);
});

/* ---------------- cópias idênticas (SHA-256) ---------------- */
test('envio de arquivo idêntico reaproveita; parecido (1 pixel diferente) vira outra mídia', async () => {
  const f = await photo(), a = await storage.storeImage(f), b = await storage.storeImage(f);
  assert.equal(a.reused, false); assert.equal(b.reused, true); assert.equal(a.url, b.url);
  const quase = await sharp(f).composite([{ input: { create: { width: 1, height: 1, channels: 3, background: '#ff0000' } }, left: 5, top: 5 }]).jpeg().toBuffer();
  const c = await storage.storeImage(quase);
  assert.equal(c.reused, false, 'semelhante não é duplicata');
  const lib = (await call('admin/media/library'))!.body;
  assert.equal(lib.summary.dupGroups, 0, 'nenhuma cópia idêntica guardada duas vezes');
});

test('mídias antigas sem hash: verificação calcula e aponta as idênticas; nada é apagado', async () => {
  put(3, objects.get(storage.keyOf({ id: ID(1), kind: 'image' }))!); // M(3) é cópia byte a byte de M(1)
  let lib = (await call('admin/media/library'))!.body;
  assert.equal(lib.summary.hashed, 0); assert.equal(lib.summary.dupGroups, 0);
  const h = await call('admin/media/hash', {});
  assert.equal(h!.body.done, 4, 'três fotos e o vídeo'); assert.equal(h!.body.remaining, 0);
  lib = (await call('admin/media/library'))!.body;
  assert.equal(lib.summary.dupGroups, 1); assert.equal(lib.summary.dupFiles, 2);
  const g = lib.items.filter((i: any) => i.dupKey).map((i: any) => i.url).sort();
  assert.deepEqual(g, [M(1), M(3)].sort());
  assert.equal(store.media.length, 4, 'nada excluído automaticamente');
  // Cópia idêntica é da mesma família para a troca nos produtos.
  assert.equal((await call('admin/media/replace', { from: M(3), to: M(1), productIds: ['a'] }))!.status, 200);
});

test('R2 fora do ar ao enviar: nenhum registro e nada pendente', async () => {
  fail.put = true;
  await assert.rejects(storage.storeImage(await photo('#123456')), /Nada foi alterado/);
  assert.equal(store.media.length, 4); assert.deepEqual(store.storageOrphan, []);
});

test('limpeza poupa envio em andamento recente e arquivo que pertence a mídia viva', async () => {
  store.storageOrphan.push({ key: 'products/novo.webp', reason: 'envio em andamento', createdAt: new Date() });
  store.storageOrphan.push({ key: storage.keyOf({ id: ID(1), kind: 'image' }), reason: 'mídia excluída', createdAt: new Date(0) });
  const r = await call('admin/media/cleanup', {});
  assert.equal(r!.body.removed, 0); assert.equal(r!.body.skipped, 2);
  assert.ok(objects.has(storage.keyOf({ id: ID(1), kind: 'image' })), 'arquivo de mídia viva nunca é apagado');
  assert.deepEqual(store.storageOrphan.map((o: any) => o.key), ['products/novo.webp']);
});

test('lista simples para os seletores continua sendo uma lista', async () => {
  const l = (await call('admin/media'))!.body;
  assert.ok(Array.isArray(l)); assert.deepEqual(Object.keys(l[0]).slice(0, 4), ['url', 'kind', 'size', 'createdAt']);
});

test('resumo da biblioteca só com dados reais', async () => {
  const s = (await call('admin/media/library'))!.body.summary;
  assert.equal(s.count, 4); assert.equal(s.bytes, 1001 + 1002 + 1003 + 1004);
  assert.equal(s.unused, 2, 'M(2) e M(4) livres; M(1) e M(3) nos produtos');
  assert.equal(s.hashed, 0); assert.equal(s.pendingCleanup, 0);
});

/* ---------------- troca e volta (preservadas) ---------------- */
test('trocar nos produtos e voltar para a original continuam funcionando', async () => {
  const t = (await call('admin/media/cutout/save', { media: M(1), options: {}, mode: 'new' }))!.body.url;
  assert.equal((await call('admin/media/replace', { from: M(1), to: t, productIds: ['a'] }))!.body.count, 1);
  assert.equal(JSON.parse(store.product[0].colors)[0][2], t);
  assert.equal((await call('admin/media/replace', { from: t, to: M(1), productIds: ['a'] }))!.body.count, 1);
  assert.equal(JSON.parse(store.product[0].colors)[0][2], M(1));
  assert.equal((await call('admin/media/replace', { from: M(1), to: M(4), productIds: ['a'] }))!.status, 400, 'foto sem relação');
});

/* ---------------- API real: segurança e cache ---------------- */
test('API real: origem confiável e sessão de administrador para excluir, limpar e verificar', async () => {
  const ctx = (p: string) => ({ params: Promise.resolve({ path: p.split('/') }) });
  for (const p of ['admin/media/delete', 'admin/media/cleanup', 'admin/media/hash', 'admin/media/cutout/save']) {
    const evil = await POST(new Request('https://loja.test/api/' + p, { method: 'POST', headers: { origin: 'https://evil.test' }, body: JSON.stringify({ media: [M(4)] }) }) as any, ctx(p));
    assert.equal(evil.status, 403, p);
    const anon = await POST(new Request('https://loja.test/api/' + p, { method: 'POST', headers: { origin: 'https://loja.test' }, body: JSON.stringify({ media: [M(4)] }) }) as any, ctx(p));
    assert.equal(anon.status, 401, p);
  }
  assert.equal((await GET(new Request('https://loja.test/api/admin/media/library') as any, ctx('admin/media/library'))).status, 401);
  assert.equal(store.media.length, 4); assert.equal(objects.size, 4);
});

test('servir mídia: ETag pelo conteúdo e 304 sem ler o R2', async () => {
  await call('admin/media/hash', {});
  const ctx = { params: Promise.resolve({ path: ['media', ID(1)] }) };
  const r1 = await GET(new Request('https://loja.test/api/media/' + ID(1)) as any, ctx);
  assert.equal(r1.status, 200); const tag = r1.headers.get('etag')!; assert.match(tag, /^"[a-f0-9]{32}-0"$/);
  assert.match(r1.headers.get('cache-control')!, /stale-while-revalidate/);
  fail.get = true; // 304 não toca no R2
  const r2 = await GET(new Request('https://loja.test/api/media/' + ID(1), { headers: { 'if-none-match': tag } }) as any, { params: Promise.resolve({ path: ['media', ID(1)] }) });
  assert.equal(r2.status, 304);
});

/* ---------------- refinamento avançado: base para o navegador, pincel salvo, continuar depois ---------------- */
test('base do refinamento não grava nada; salvar com refinamento e pincel grava UMA mídia; ajustes voltam completos', async () => {
  const b = await call('admin/media/cutout/base', { media: M(1), options: { tolerance: null, holes: false } });
  assert.equal(b!.status, 200); assert.equal(b!.body.width, 504); assert.match(b!.body.cover, /^data:image\/png/); assert.match(b!.body.photo, /^data:image\/webp/);
  assert.equal(store.media.length, 4, 'base não cria mídia'); assert.equal(objects.size, 4);
  const paint = { w: 504, h: 504, strokes: [{ m: 'e', r: 6, h: 0.5, p: [170, 100, 180, 140] }, { m: 'r', r: 4, h: 1, p: [20, 20] }] };
  const options = { tolerance: null, feather: 1, holes: false, shrink: 1, smooth: 1, decontam: 40, specks: 1, paint };
  const r = await call('admin/media/cutout/save', { media: M(1), options, mode: 'new' });
  assert.equal(r!.status, 200); assert.equal(store.media.length, 5, 'uma mídia nova só');
  // Biblioteca: resumo sem as pinceladas (lista leve), com a contagem.
  const lib = await call('admin/media/library');
  const item = lib!.body.items.find((i: any) => i.url === r!.body.url);
  assert.equal(item.options.painted, 2); assert.equal(item.options.paint, undefined); assert.equal(item.options.shrink, 1);
  // Continuar o ajuste: o servidor devolve os ajustes completos, pinceladas incluídas.
  const e = await call('admin/media/cutout/edit?media=' + encodeURIComponent(r!.body.url));
  assert.equal(e!.status, 200); assert.deepEqual(e!.body.options.paint, paint); assert.equal(e!.body.source, M(1));
  assert.equal((await call('admin/media/cutout/edit?media=' + encodeURIComponent(M(1))))!.status, 404, 'original não é versão tratada');
  // Reajustar e substituir: mesmo endereço, nenhuma cópia; mesmos ajustes de novo = nada gravado.
  const again = await call('admin/media/cutout/save', { media: M(1), options: { ...options, shrink: 2 }, mode: 'replace', target: r!.body.url });
  assert.equal(again!.status, 200); assert.equal(again!.body.url, r!.body.url); assert.equal(store.media.length, 5);
  const same = await call('admin/media/cutout/save', { media: M(1), options: { ...options, shrink: 2 }, mode: 'replace', target: r!.body.url });
  assert.equal(same!.body.unchanged, true);
  // Original intocada; pincel inválido recusado.
  assert.ok(objects.get(storage.keyOf({ id: ID(1), kind: 'image' })));
  await assert.rejects(call('admin/media/cutout/save', { media: M(1), options: { paint: { w: 504, h: 504, strokes: [{ m: 'e', r: 6, h: 0.5, p: [1, 2, 3] }] } }, mode: 'new' }));
});

test('base do refinamento respeita o limite de ajustes e a fila do servidor', async () => {
  const r = await call('admin/media/cutout/base', { media: M(1), options: {} }, async () => false);
  assert.equal(r!.status, 429);
});
