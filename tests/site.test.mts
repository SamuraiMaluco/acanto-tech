// Construtor e promoções: persistência, rascunho × publicado, versões, validação e segurança,
// usando o código real de lib/site-routes.ts e lib/site.ts sobre um cliente Prisma em memória.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { siteRoute } from '../lib/site-routes';
import { publicSections, activePromotions, publicPromotions, pricingPromos } from '../lib/site';
import { finalPrice } from '../lib/pricing';
import { db } from '../lib/db';

const IMG = '/api/media/11111111-1111-4111-8111-111111111111', VID = '/api/media/22222222-2222-4222-8222-222222222222';
const store = (db as any).__store;
const audits: string[] = [];
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
async function call(path: string, body?: unknown, method = 'POST') {
  const req = new Request('https://loja.test/api/' + path, { method, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) });
  const route = path.split('?')[0]; // como em route.ts: o caminho chega sem a query
  try { const r = await siteRoute(route, method, req, 'admin-1', ok as any, fail as any, async (a, r) => { audits.push(a + ':' + r); }); return { status: r!.status, body: await r!.json() }; }
  catch (e: any) { return { status: 400, body: { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos') : e.message, field: e.issues?.[0]?.path?.join('.') } }; }
}
const comp = (type: string, extra: object) => ({ type, id: 'c' + Math.random().toString(36).slice(2, 8), ...extra });
const section = (over: object = {}) => ({
  name: 'Lançamento', slot: 'topo', components: [
    comp('heading', { title: 'iPhone 18 chegou <script>alert(1)</script>' }),
    comp('description', { title: 'Por que ele', body: '**Câmera** nova\n\n- Tela maior\n- Bateria', span: 'half', button: { label: 'Ver', link: { kind: 'product', id: 'iphone-18' } } }),
    comp('video', { source: 'upload', src: VID, title: 'Filme', span: 'half' }),
    comp('products', { productIds: ['iphone-18'], layout: 'shelf' }),
    comp('button', { button: { label: 'Falar', link: { kind: 'whatsapp', text: 'Oi' }, style: 'whatsapp' } })
  ], ...over
});

beforeEach(() => {
  for (const k of Object.keys(store)) store[k].length = 0;
  store.media = [{ id: IMG.split('/').pop(), kind: 'image', mime: 'image/webp', size: 1, createdAt: new Date() }, { id: VID.split('/').pop(), kind: 'video', mime: 'video/mp4', size: 1, createdAt: new Date() }];
  store.product = [{ id: 'iphone-18', name: 'iPhone 18', priceCents: 700000, options: '[]', published: true }];
});

test('rascunho não aparece na loja; publicar coloca no ar; editar depois não muda o publicado', async () => {
  const s = await call('admin/sections/save', { payload: section() });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.equal((await publicSections()).length, 0, 'rascunho é invisível ao público');
  const p = await call('admin/sections/publish', { id: s.body.id, payload: section() });
  assert.equal(p.status, 200);
  const pub = await publicSections() as any[];
  assert.equal(pub.length, 1); assert.equal(pub[0].components.length, 5);
  assert.equal(pub[0].components[0].title, 'iPhone 18 chegou <script>alert(1)</script>', 'texto guardado como texto puro (renderizado com textContent)');
  const d = await call('admin/sections/save', { id: s.body.id, payload: section({ name: 'Novo nome', components: [comp('heading', { title: 'Mudou' })] }) });
  assert.equal(d.body.changed, true, 'sinaliza alterações não publicadas');
  assert.equal(((await publicSections()) as any[])[0].components.length, 5, 'loja continua com a versão publicada');
});

test('sem limite fixo de espaços; vários componentes por espaço; ordem, ocultar e agendamento', async () => {
  const ids: string[] = [];
  for (let i = 0; i < 12; i++) { const r = await call('admin/sections/publish', { payload: section({ name: 'Espaço ' + i }) }); ids.push(r.body.id); }
  assert.equal((await publicSections()).length, 12);
  await call('admin/sections/reorder', { ids: [...ids].reverse() });
  assert.equal(((await publicSections()) as any[])[0].name, 'Espaço 11');
  await call('admin/sections/hide', { id: ids[0], hidden: true });
  assert.equal((await publicSections()).length, 11, 'oculto sai da loja sem despublicar');
  const fut = await call('admin/sections/publish', { payload: section({ name: 'Futuro', startsAt: new Date(Date.now() + 864e5).toISOString() }) });
  assert.equal(fut.status, 200);
  assert.ok(!((await publicSections()) as any[]).some(s => s.name === 'Futuro'), 'agendado só aparece no horário');
  const past = section({ name: 'Comp. expirado' }); (past.components[0] as any).endsAt = new Date(Date.now() - 1000).toISOString();
  await call('admin/sections/publish', { payload: past });
  assert.equal(((await publicSections()) as any[]).find(s => s.name === 'Comp. expirado').components.length, 4, 'componente vencido some sozinho');
});

test('duplicar, despublicar, excluir e restaurar versões (sem publicar sozinho)', async () => {
  const s = (await call('admin/sections/publish', { payload: section() })).body;
  const dup = await call('admin/sections/duplicate', { id: s.id });
  assert.equal(dup.body.draft.name, 'Lançamento (cópia)'); assert.equal(dup.body.live, null);
  await call('admin/sections/unpublish', { id: s.id });
  assert.equal((await publicSections()).length, 0);
  await call('admin/sections/publish', { id: s.id, payload: section() });
  await call('admin/sections/delete', { id: s.id });
  assert.equal((await publicSections()).length, 0);
  const versions = (await call('admin/sections/versions?id=' + s.id, undefined, 'GET')).body;
  assert.equal(versions[0].action, 'delete');
  const r = await call('admin/sections/restore', { versionId: versions[0].id });
  assert.equal(r.status, 200); assert.equal(r.body.id, s.id); assert.equal(r.body.live, null, 'restaurar recria como rascunho');
  assert.ok(audits.some(a => a.startsWith('section.restore')), 'ação registrada na auditoria');
});

test('validação por componente: sem HTML/CSS/URL livre, mídia do tipo certo e referências existentes', async () => {
  const bad = async (payload: object) => (await call('admin/sections/save', { payload })).status;
  assert.equal(await bad(section({ components: [comp('heading', { title: '' })] })), 400, 'título obrigatório');
  assert.equal(await bad(section({ components: [comp('button', { button: { label: 'x', link: { kind: 'url', href: 'https://evil.example' } } })] })), 400, 'link externo arbitrário');
  assert.equal(await bad(section({ components: [comp('heading', { title: 'x', html: '<b>x</b>' })] })), 400, 'campo desconhecido');
  assert.equal(await bad(section({ components: [comp('image', { src: 'https://evil.example/x.png', alt: 'x' })] })), 400, 'imagem fora da biblioteca');
  assert.equal(await bad(section({ background: 'url(javascript:alert(1))' })), 400, 'fundo só por preset');
  assert.equal(await bad(section({ components: [comp('image', { src: VID, alt: 'x' })] })), 400, 'vídeo onde se espera imagem');
  assert.equal(await bad(section({ components: [comp('video', { source: 'upload', src: IMG, title: 'x' })] })), 400, 'imagem onde se espera vídeo');
  assert.equal(await bad(section({ components: [comp('featured', { productId: 'nao-existe' })] })), 400, 'produto inexistente');
  assert.equal(await bad(section({ components: [comp('video', { source: 'youtube', videoId: 'javascript:1', title: 'x' })] })), 400, 'ID do YouTube validado');
  const r = await call('admin/sections/save', { payload: section({ components: [comp('heading', { title: 'ok' }), comp('list', { items: [''] })] }) });
  assert.equal(r.body.field, 'payload.components.1.items.0'.replace('payload.', '') || r.body.field);
  const huge = await call('admin/sections/save', { payload: section({ components: [comp('text', { body: 'x'.repeat(4000) })] }), pad: 'x'.repeat(210000) });
  assert.equal(huge.status, 413, 'limite de tamanho por item');
});

test('promoções: rascunho, agendamento, sem prazo, valores ocultos quando os preços estão ocultos', async () => {
  const promo = { name: 'Semana do Consumidor', badge: 'Semana', accent: '#ff5a36', items: [{ productId: 'iphone-18', mode: 'percent', value: 10, variants: [] }] };
  const d = await call('admin/promotions/save', { payload: promo });
  assert.equal(d.status, 200); assert.equal((await activePromotions()).length, 0);
  await call('admin/promotions/publish', { id: d.body.id, payload: promo });
  const act = await activePromotions();
  assert.equal(act.length, 1, 'sem prazo fica ativa');
  assert.equal(publicPromotions(act, false)[0].items[0].value, 0, 'desconto não vaza com preços ocultos');
  assert.equal(publicPromotions(act, true)[0].items[0].value, 10);
  const price = finalPrice({ id: 'iphone-18', priceCents: 700000, options: [] }, [], pricingPromos(act));
  assert.equal(price.total, 630000); assert.equal(price.promo?.name, 'Semana do Consumidor');
  const sched = await call('admin/promotions/publish', { payload: { ...promo, name: 'Natal', startsAt: new Date(Date.now() + 864e5).toISOString() } });
  assert.equal(sched.status, 200); assert.equal((await activePromotions()).length, 1, 'agendada ainda não vale');
  const ended = await call('admin/promotions/publish', { payload: { ...promo, name: 'Passada', startsAt: new Date(Date.now() - 2 * 864e5).toISOString(), endsAt: new Date(Date.now() - 864e5).toISOString() } });
  assert.equal(ended.status, 200); assert.equal((await activePromotions()).length, 1, 'encerrada volta ao preço normal sozinha');
  await call('admin/promotions/unpublish', { id: d.body.id });
  assert.equal((await activePromotions()).length, 0, 'encerrar agora restaura os preços');
  const bad = await call('admin/promotions/save', { payload: { ...promo, items: [{ productId: 'iphone-18', mode: 'percent', value: 95, variants: [] }] } });
  assert.equal(bad.status, 400, 'percentual acima de 90% recusado');
  const nocd = await call('admin/promotions/save', { payload: { ...promo, countdown: true } });
  assert.equal(nocd.body.error, 'Contagem regressiva precisa de término');
});

test('IDs e ações inválidas são recusados', async () => {
  assert.equal((await call('admin/sections/delete', { id: '../etc' })).status, 400);
  assert.equal((await call('admin/sections/save', { id: 'nao-existe', payload: section() })).status, 404);
  assert.equal((await call('admin/sections/reorder', { ids: ['ok', 'x y'] })).status, 400);
  assert.equal((await call('admin/sections/restore', { versionId: 'x'.repeat(80) })).status, 400);
  assert.equal(await siteRoute('admin/outra', 'POST', new Request('https://x/'), 'a', ok as any, fail as any, async () => {}), null);
});

test('editor visual: cópia de trabalho salva sozinha, nunca é pública e só vale ao publicar', async () => {
  const live = await call('admin/sections/publish', { payload: section({ name: 'Antigo' }) });
  const incomplete = { ...section({ name: 'Rascunho do editor' }), components: [comp('heading', { title: '' })] };
  const working = { sections: [{ id: 'tmp-novo1', payload: incomplete, hidden: false }, { id: live.body.id, payload: section({ name: 'Antigo' }), hidden: false }], removed: [] };
  const s = await call('admin/site/editor', { working });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.equal((await call('admin/site/editor', undefined, 'GET')).body.working.sections.length, 2, 'cópia de trabalho guardada mesmo incompleta');
  assert.deepEqual(((await publicSections()) as any[]).map(x => x.name), ['Antigo'], 'nada da cópia de trabalho aparece na loja');
  const bad = await call('admin/site/publish', { working });
  assert.equal(bad.status, 400); assert.equal(bad.body.section, 0, 'publicação aponta o espaço com problema'); assert.equal(bad.body.component, 0);
  assert.deepEqual(((await publicSections()) as any[]).map(x => x.name), ['Antigo'], 'publicação recusada não muda a loja');
  working.sections[0].payload = section({ name: 'Novo' });
  const okp = await call('admin/site/publish', { working });
  assert.equal(okp.status, 200, JSON.stringify(okp.body));
  assert.deepEqual(((await publicSections()) as any[]).map(x => x.name), ['Novo', 'Antigo'], 'ordem da cópia de trabalho vira a ordem da loja');
  assert.equal((await call('admin/site/editor', undefined, 'GET')).body.working, null, 'cópia de trabalho limpa após publicar');
  const newId = (okp.body.ids as string[])[0];
  assert.ok(newId && !newId.startsWith('tmp-'));
  const w2 = { sections: [{ id: live.body.id, payload: section({ name: 'Antigo' }), hidden: true }], removed: [newId] };
  assert.equal((await call('admin/site/publish', { working: w2 })).status, 200);
  assert.equal((await publicSections()).length, 0, 'ocultar e excluir valem só ao publicar');
  const versions = (await call('admin/sections/versions', undefined, 'GET')).body as any[];
  const del = versions.find(v => v.action === 'delete' && v.refId === newId);
  assert.ok(del, 'excluído fica no histórico para restaurar');
  const v = await call('admin/sections/version?id=' + del.id, undefined, 'GET');
  assert.equal(v.body.payload.name, 'Novo');
  assert.ok(audits.some(a => a.startsWith('site.publish')));
});

test('editor visual: cópia de trabalho malformada é recusada', async () => {
  for (const working of [{ sections: 'x', removed: [] }, { sections: [{ id: '../x', payload: {}, hidden: false }], removed: [] }, { sections: [{ id: 'a', payload: 1, hidden: false }], removed: [] }, { sections: [], removed: ['<b>'] }]) {
    const r = await call('admin/site/editor', { working });
    assert.equal(r.status, 400, JSON.stringify(working));
  }
  assert.equal((await call('admin/site/editor', { working: null })).status, 200, 'descartar sempre funciona');
});
