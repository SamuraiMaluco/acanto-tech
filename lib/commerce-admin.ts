// Rotas administrativas comerciais: configurações da loja, ações em massa e prateleiras.
// Só são chamadas depois que route.ts confirmou origem confiável, sessão, e-mail autorizado e código TOTP.
import { db } from './db';
import { decode, discountSchema, parseExtra } from './catalog';
import { settingsSchema, loadSettings, pricesPublic, SETTINGS_KEY } from './commerce';
import { sectionSchema } from './site-schema';
import { addVersion } from './site';
import { finalPrice } from './pricing';
import { productTitle, productDescription, siteOrigin, indexing, storeInfo } from './seo';
import { lifecycleRoute } from './product-lifecycle';
import { categoryRoute } from './category-lifecycle';
import { legalRoute } from './legal';

type Ok = (data: unknown, status?: number) => Response;
type Fail = (status: number, message: string) => Response;
const idRe = /^[a-z0-9-]{1,80}$/;
const uidRe = /^[a-zA-Z0-9_-]{1,40}$/;
const EDITOR_KEY = 'home.editor.working';

/** Aplica uma mudança a uma prateleira no ar, no rascunho e na cópia do editor (para publicar o site depois não desfazer a mudança). */
async function patchShelf(sectionId: string, componentId: string, fn: (c: any) => void, actor: string) {
  const row = await db.siteSection.findUnique({ where: { id: sectionId } });
  if (!row) return 'Prateleira não encontrada';
  const apply = (json: string | null) => {
    if (!json) return null;
    const s = JSON.parse(json); const c = (s.components || []).find((x: any) => x.id === componentId && x.type === 'products');
    if (!c) return undefined; fn(c);
    const v = sectionSchema.safeParse(s); if (!v.success) throw new Error('Prateleira inválida depois da mudança');
    return JSON.stringify(v.data);
  };
  const live = apply(row.live), draft = apply(row.draft);
  if (live === undefined && draft === undefined) return 'Prateleira não encontrada';
  await db.siteSection.update({ where: { id: sectionId }, data: { ...(live ? { live } : {}), ...(draft ? { draft } : {}) } });
  await addVersion('section', sectionId, 'shelf', JSON.parse(live || draft || '{}'), actor);
  const w = await db.siteSetting.findUnique({ where: { key: EDITOR_KEY } });
  if (w) {
    const working = JSON.parse(w.value), sec = working.sections?.find((x: any) => x.id === sectionId);
    const c = sec?.payload?.components?.find((x: any) => x.id === componentId);
    if (c) { fn(c); await db.siteSetting.update({ where: { key: EDITOR_KEY }, data: { value: JSON.stringify(working) } }); }
  }
  return null;
}

export async function commerceAdmin(p: string, method: string, req: Request, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>, actor = 'admin') {
  // Ocultar, mostrar, arquivar, restaurar, dependências e exclusão definitiva (lib/product-lifecycle.ts).
  const life = await lifecycleRoute(p, method, req, ok, fail, audit); if (life) return life;
  const catDel = await categoryRoute(p, method, req, ok, fail, audit); if (catDel) return catDel;
  // Política de privacidade (lib/legal.ts): rascunho, prévia, publicação e histórico.
  const legal = await legalRoute(p, method, req, actor, ok, fail, audit); if (legal) return legal;
  // Prévia de "Visibilidade no Google" no cadastro: o mesmo gerador das páginas públicas, sobre o rascunho do formulário.
  if (p === 'admin/seo/preview' && method === 'POST') {
    const b = await req.json().catch(() => ({})), x = b && typeof b.product === 'object' && b.product ? b.product : {};
    const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
    const arr = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : []);
    const prod = {
      name: str(x.name, 80) || 'Produto sem nome', brand: str(x.brand, 60), cond: str(x.cond, 40), available: x.available !== false,
      options: arr(x.options, 8).filter((o: any) => o && typeof o.label === 'string' && Array.isArray(o.values)).map((o: any) => ({ label: str(o.label, 40), values: arr(o.values, 30).filter((v: any) => Array.isArray(v) && typeof v[0] === 'string').map((v: any) => [str(v[0], 40), 0]) })),
      colors: arr(x.colors, 24).filter((c: any) => Array.isArray(c)).map((c: any) => [str(c[0], 40)]),
      specs: arr(x.specs, 50).filter((s: any) => Array.isArray(s)).map((s: any) => [str(s[0], 40), str(s[1], 500)]),
      extra: { seo: { title: str(x.seoTitle, 70).trim(), description: str(x.seoDescription, 170).trim() } }
    };
    const id = typeof x.id === 'string' && idRe.test(x.id) ? x.id : '';
    const cat = typeof x.cat === 'string' ? (await db.category.findUnique({ where: { id: x.cat } }).catch(() => null)) : null;
    const store = storeInfo(), t = productTitle(prod, store.name), d = productDescription(prod, cat?.name || '', store.name), site = siteOrigin();
    return ok({ title: t.title, autoTitle: t.auto, description: d.description, autoDescription: d.auto, url: id ? site + '/produtos/' + id : '', siteConfigured: indexing(new URL(site).host).allowed });
  }
  if (p === 'admin/settings') {
    if (method === 'GET') { const s = await loadSettings(); return ok({ settings: s, envShowPrices: process.env.SHOW_PRICES === 'true', pricesPublic: pricesPublic(s) }); }
    if (method === 'POST') {
      const b = settingsSchema.parse((await req.json()).settings);
      await db.siteSetting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value: JSON.stringify(b) }, update: { value: JSON.stringify(b) } });
      await audit('settings.save', b.prices); return ok({ ok: true, settings: b, pricesPublic: pricesPublic(b) });
    }
  }

  if (p === 'admin/shelves' && method === 'GET') {
    const rows = await db.siteSection.findMany({ orderBy: [{ position: 'asc' }] });
    const out: any[] = [];
    for (const r of rows as any[]) {
      const s = JSON.parse(r.live || r.draft);
      for (const c of s.components || []) if (c.type === 'products') out.push({ sectionId: r.id, sectionName: s.name, componentId: c.id, title: c.title || s.name, auto: c.feed?.mode === 'auto', live: !!r.live, productIds: c.productIds, discount: !!c.discount?.enabled, applyTo: c.discount?.applyTo || 'listed' });
    }
    return ok(out);
  }
  if ((p === 'admin/shelves/add' || p === 'admin/shelves/remove') && method === 'POST') {
    const b = await req.json();
    if (!idRe.test(b.sectionId) || !uidRe.test(b.componentId) || !Array.isArray(b.productIds) || !b.productIds.length || b.productIds.length > 40 || !b.productIds.every((x: unknown) => typeof x === 'string' && idRe.test(x))) return fail(400, 'Dados inválidos');
    const found = await db.product.findMany({ where: { id: { in: b.productIds } }, select: { id: true } });
    if (found.length !== new Set(b.productIds).size) return fail(404, 'Produto não encontrado');
    const add = p.endsWith('/add');
    const err = await patchShelf(b.sectionId, b.componentId, c => {
      if (add) {
        c.exclude = (c.exclude || []).filter((x: string) => !b.productIds.includes(x)); c.hidden = (c.hidden || []).filter((x: string) => !b.productIds.includes(x));
        for (const id of b.productIds) if (!c.productIds.includes(id) && c.productIds.length < 40) c.productIds.push(id);
        // Desconto "só para os listados": entra no desconto apenas se o dono pediu.
        if (b.withDiscount === true && c.discount?.enabled && c.discount.applyTo === 'listed') for (const id of b.productIds) if (!c.discount.listed.includes(id)) c.discount.listed.push(id);
      } else {
        c.productIds = c.productIds.filter((x: string) => !b.productIds.includes(x));
        if (c.feed?.mode === 'auto') for (const id of b.productIds) if (!c.exclude.includes(id)) c.exclude.push(id);
        if (c.discount) c.discount.listed = (c.discount.listed || []).filter((x: string) => !b.productIds.includes(x));
      }
    }, actor);
    if (err) return fail(404, err);
    await audit(add ? 'shelf.add' : 'shelf.remove', `${b.sectionId}:${b.productIds.length}`);
    return ok({ ok: true });
  }

  if (p === 'admin/products/bulk' && method === 'POST') {
    const b = await req.json();
    const ids: string[] = b.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every(x => typeof x === 'string' && idRe.test(x))) return fail(400, 'Selecione os produtos');
    const rows = await db.product.findMany({ where: { id: { in: ids } } });
    if (rows.length !== new Set(ids).size) return fail(404, 'Um dos produtos não existe mais. Atualize a página.');
    const settings = await loadSettings();
    const action = b.action;
    let change: (r: any) => { data?: any; skip?: string };
    if (action === 'available' || action === 'publish') {
      if (typeof b.value !== 'boolean') return fail(400, 'Valor inválido');
      change = r => (action === 'publish' && b.value && r.archivedAt ? { skip: 'arquivado (restaure antes)' } : { data: action === 'available' ? { available: b.value } : { published: b.value, ...(b.value && !r.publishedAt ? { publishedAt: new Date() } : {}) } });
    } else if (action === 'category') {
      if (typeof b.value !== 'string' || !await db.category.findUnique({ where: { id: b.value } })) return fail(400, 'Categoria inexistente');
      change = () => ({ data: { cat: b.value } });
    } else if (action === 'priceVisibility') {
      if (b.value !== 'inherit' && b.value !== 'consult') return fail(400, 'Valor inválido');
      change = () => ({ data: { priceVisibility: b.value } });
    } else if (action === 'discount') {
      const d = discountSchema.parse({ ...b.value, enabled: true });
      if (d.condition && d.condition !== 'custom' && !settings.payments.some(x => x.id === d.condition)) return fail(400, 'Forma de pagamento que a loja não oferece');
      change = r => {
        if (r.priceCents < 1) return { skip: 'sem preço cadastrado' };
        if (d.mode !== 'percent' && d.value >= r.priceCents) return { skip: 'desconto maior que o preço' };
        const ex = parseExtra(r.extra); return { data: { extra: JSON.stringify({ ...ex, discount: { ...d, variants: [] } }) } };
      };
    } else if (action === 'discountOff') {
      change = r => { const ex = parseExtra(r.extra); return ex.discount?.enabled ? { data: { extra: JSON.stringify({ ...ex, discount: { ...ex.discount, enabled: false } }) } } : { skip: 'sem desconto' }; };
    } else return fail(400, 'Ação desconhecida');

    const plan = (rows as any[]).map(r => ({ r, ...change(r) }));
    const rowsOut = plan.map(x => {
      const v = decode(x.r), opts = v.options.map(() => 0);
      const before = finalPrice(v, opts, []).total;
      let after = before;
      if (action === 'discount' && x.data) { const d = JSON.parse(x.data.extra).discount; after = finalPrice(v, opts, [{ id: 'x', name: '', badge: '', startsAt: null, items: [{ productId: v.id, mode: d.mode, value: d.value, variants: [] }] }]).total; }
      return { id: v.id, name: v.name, before, after, skip: x.skip || '' };
    });
    if (b.preview === true) return ok({ count: plan.filter(x => x.data).length, rows: rowsOut });
    const todo = plan.filter(x => x.data);
    if (!todo.length) return fail(400, 'Nenhum dos produtos selecionados pode receber esta ação');
    await db.$transaction(todo.map(x => db.product.update({ where: { id: x.r.id }, data: x.data })));
    await audit('product.bulk.' + action, String(todo.length));
    return ok({ ok: true, count: todo.length, skipped: rowsOut.filter(r => r.skip).length });
  }
  return null;
}
