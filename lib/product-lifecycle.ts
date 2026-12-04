// Ciclo de vida dos produtos: ocultar, tornar visível, arquivar, restaurar e excluir definitivamente.
// Chamado por commerceAdmin, depois que route.ts confirmou origem confiável, sessão, e-mail autorizado e TOTP.
//
// - Indisponível: produto publicado com available=false (já existia; a compra fica bloqueada no servidor).
// - Oculto: published=false. Some da loja, da busca, das prateleiras e do sitemap; todo o cadastro fica.
// - Arquivado: archivedAt preenchido (e published=false). Sai também da lista principal do painel.
//   Restaurar volta como OCULTO: o dono revisa e decide quando mostrar (descontos vencidos continuam vencidos).
// - Excluído: só a partir do arquivo e sem dependências que o mostrem em algum lugar. Fotos e vídeos ficam
//   na biblioteca (podem estar em outros produtos ou espaços). Fica um registro mínimo para a página antiga
//   responder 410 (ou redirecionar para um substituto escolhido pelo dono).
import { db } from './db';
import { loadSettings } from './commerce';

type Ok = (data: unknown, status?: number) => Response;
type Fail = (status: number, message: string) => Response;
const idRe = /^[a-z0-9-]{1,80}$/;
const EDITOR_KEY = 'home.editor.working';
export const REMOVED_KEY = 'products.removed';

export type Removed = { id: string; at: string; to: string | null };
export async function removedProducts(): Promise<Removed[]> {
  const r = await db.siteSetting.findUnique({ where: { key: REMOVED_KEY } }).catch(() => null);
  try { const v = r ? JSON.parse(r.value) : []; return Array.isArray(v) ? v.filter((x: any) => x && idRe.test(x.id)) : []; } catch { return []; }
}
async function saveRemoved(list: Removed[]) {
  const value = JSON.stringify(list.slice(-2000));
  await db.siteSetting.upsert({ where: { key: REMOVED_KEY }, create: { key: REMOVED_KEY, value }, update: { value } });
}
/** Produto novo com o mesmo endereço de um excluído: o registro antigo deixa de valer. */
export async function forgetRemoved(id: string) {
  const list = await removedProducts();
  if (list.some(x => x.id === id || x.to === id)) await saveRemoved(list.filter(x => x.id !== id).map(x => (x.to === id ? { ...x, to: null } : x)));
}

/* ------------------------------------------------------------------ dependências */

export type Dependency = { where: string; what: string; blocking: boolean };
/** Procura referências POSITIVAS ao produto (algo que o mostraria): listas de prateleira, destaque, links, slides, promoções. */
function scan(node: unknown, id: string, hits: string[], path = ''): void {
  if (Array.isArray(node)) { node.forEach((x, i) => scan(x, id, hits, path)); return; }
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, any>;
  if (Array.isArray(o.productIds) && o.productIds.includes(id)) hits.push('produto escolhido na prateleira');
  if (o.productId === id) hits.push(o.type === 'featured' ? 'produto em destaque' : 'produto da promoção');
  if (o.kind === 'product' && (o.id === id || o.ref === id)) hits.push(o.ref === id ? 'slide do topo' : 'link para o produto');
  for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && k !== 'hidden' && k !== 'exclude' && k !== 'excludeProducts' && k !== 'excludeVariants') scan(v, id, hits, path + '.' + k);
}
const parse = (s: string | null | undefined) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const uniq = (xs: string[]) => [...new Set(xs)];

export async function productDependencies(id: string): Promise<Dependency[]> {
  const out: Dependency[] = [];
  const [sections, promos, editor, settings, favorites] = await Promise.all([
    db.siteSection.findMany({ where: { archivedAt: null } }), db.promotion.findMany({ where: { archivedAt: null } }),
    db.siteSetting.findUnique({ where: { key: EDITOR_KEY } }), loadSettings(), db.favorite.count({ where: { productId: id } })
  ]);
  for (const s of sections as any[]) {
    for (const [label, raw] of [['publicado', s.live], ['rascunho', s.draft]] as const) {
      const data = parse(raw); if (!data) continue; const hits: string[] = []; scan(data.components, id, hits);
      for (const h of uniq(hits)) out.push({ where: `Espaço “${data.name}” (${label})`, what: h, blocking: true });
    }
  }
  for (const p of promos as any[]) {
    for (const [label, raw] of [['publicada', p.live], ['rascunho', p.draft]] as const) {
      const data = parse(raw); if (!data) continue; const hits: string[] = []; scan(data.items, id, hits);
      if (hits.length) out.push({ where: `Promoção “${data.name}” (${label})`, what: 'produto participante', blocking: true });
    }
  }
  const w = parse(editor?.value);
  if (w && Array.isArray(w.sections)) for (const x of w.sections) {
    const hits: string[] = []; scan(x.payload?.components, id, hits);
    for (const h of uniq(hits)) out.push({ where: `Meu site, rascunho de “${x.payload?.name || 'espaço'}”`, what: h, blocking: true });
  }
  if (w?.settings?.hero) { const hits: string[] = []; scan(w.settings.hero.slides, id, hits); if (hits.length) out.push({ where: 'Meu site, rascunho do topo', what: 'slide do topo', blocking: true }); }
  { const hits: string[] = []; scan(settings.hero?.slides, id, hits); if (hits.length) out.push({ where: 'Topo da loja (publicado)', what: 'slide do topo', blocking: true }); }
  { const hits: string[] = []; scan(settings.quickNav?.items, id, hits); if (hits.length) out.push({ where: 'Navegação rápida', what: 'atalho para o produto', blocking: true }); }
  if (favorites) out.push({ where: 'Favoritos de clientes', what: `${favorites} ${favorites === 1 ? 'cliente salvou' : 'clientes salvaram'} este produto; sai das listas deles`, blocking: false });
  return out;
}

/* ------------------------------------------------------------------ rotas */

export async function lifecycleRoute(p: string, method: string, req: Request, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>): Promise<Response | null> {
  if (method !== 'POST' || !['admin/products/lifecycle', 'admin/products/dependencies', 'admin/products/delete'].includes(p)) return null;
  const b = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(b?.ids) ? [...new Set(b.ids as unknown[])].filter((x): x is string => typeof x === 'string' && idRe.test(x)) : [];
  if (!ids.length || ids.length > 500 || ids.length !== (b.ids as unknown[]).length) return fail(400, 'Escolha os produtos');
  const rows = await db.product.findMany({ where: { id: { in: ids } } });
  if (rows.length !== ids.length) return fail(404, 'Um dos produtos não existe mais. Atualize a página.');

  if (p === 'admin/products/lifecycle') {
    const action = b.action;
    if (!['hide', 'show', 'archive', 'restore'].includes(action)) return fail(400, 'Ação inválida');
    if (action === 'show' && rows.some((r: any) => r.archivedAt)) return fail(400, 'Produto arquivado: restaure antes de mostrar na loja.');
    const now = new Date();
    const data = (r: any) => action === 'hide' ? { published: false }
      : action === 'show' ? { published: true, publishedAt: r.publishedAt ?? now }
      : action === 'archive' ? { published: false, archivedAt: r.archivedAt ?? now }
      : { archivedAt: null, published: false };
    await db.$transaction(rows.map((r: any) => db.product.update({ where: { id: r.id }, data: data(r) })));
    for (const r of rows as any[]) await audit('product.' + action, r.id);
    return ok({ ok: true, count: rows.length });
  }

  if (p === 'admin/products/dependencies') {
    const res: Record<string, Dependency[]> = {};
    for (const id of ids) res[id] = await productDependencies(id);
    return ok({ dependencies: res });
  }

  // Exclusão definitiva: confirmação explícita, só produtos arquivados, sem dependências que os mostrem.
  if (b.confirm !== 'EXCLUIR') return fail(400, 'Confirme digitando EXCLUIR.');
  if (rows.some((r: any) => !r.archivedAt)) return fail(400, 'Arquive o produto antes de excluir definitivamente.');
  const to = typeof b.replacement === 'string' && b.replacement ? b.replacement : null;
  if (to) { if (!idRe.test(to) || ids.includes(to)) return fail(400, 'Substituto inválido'); const r = await db.product.findFirst({ where: { id: to, archivedAt: null, published: true } }); if (!r) return fail(400, 'O substituto precisa estar publicado na loja.'); }
  const blocked: Record<string, Dependency[]> = {};
  for (const id of ids) { const d = (await productDependencies(id)).filter(x => x.blocking); if (d.length) blocked[id] = d; }
  if (Object.keys(blocked).length) return Response.json({ error: 'Alguns produtos ainda aparecem em outros lugares. Tire-os de lá ou mantenha arquivados.', blocked }, { status: 409 });
  await db.$transaction([db.favorite.deleteMany({ where: { productId: { in: ids } } }), db.product.deleteMany({ where: { id: { in: ids } } })]);
  const at = new Date().toISOString(), list = (await removedProducts()).filter(x => !ids.includes(x.id));
  await saveRemoved([...list, ...ids.map(id => ({ id, at, to }))]);
  for (const id of ids) await audit('product.delete', id + (to ? ' → ' + to : ''));
  return ok({ ok: true, count: ids.length });
}
