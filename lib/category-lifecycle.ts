// Exclusão segura de categoria. Chamado por route.ts depois de origem confiável, sessão, e-mail autorizado e TOTP.
//
// - Nenhum produto é excluído: os da categoria (publicados, ocultos, rascunhos e arquivados) vão para a categoria
//   escolhida pelo dono, com cadastro, fotos, variantes, fichas e preços intactos.
// - Referências que mostrariam a categoria (links, slides do topo, atalhos da navegação rápida, prateleiras
//   automáticas por categoria) passam para a categoria escolhida, no publicado E nos rascunhos. Sem substituta
//   e com referências assim, a exclusão é recusada e o dono vê onde estão.
// - Ordem/aparência da categoria no catálogo completo saem sozinhas (a categoria não existe mais).
// - Subcategorias: o dono move ou exclui antes (exclusão recusada com a lista).
// - Fica um registro mínimo para o endereço antigo responder 308 para a substituta (ou 410, sem substituta),
//   em vez de mandar tudo para a página inicial. O histórico de versões não é reescrito: restaurar uma versão
//   antiga que aponte para a categoria excluída é recusado pela checagem de referências.
import { db } from './db';
import { SETTINGS_KEY } from './commerce';

type Ok = (data: unknown, status?: number) => Response;
type Fail = (status: number, message: string) => Response;
const idRe = /^[a-z0-9-]{1,80}$/;
const EDITOR_KEY = 'home.editor.working';
export const REMOVED_CATS_KEY = 'categories.removed';

export type RemovedCategory = { id: string; at: string; to: string | null };
export async function removedCategories(): Promise<RemovedCategory[]> {
  const r = await db.siteSetting.findUnique({ where: { key: REMOVED_CATS_KEY } }).catch(() => null);
  try { const v = r ? JSON.parse(r.value) : []; return Array.isArray(v) ? v.filter((x: any) => x && idRe.test(x.id)) : []; } catch { return []; }
}
async function saveRemoved(list: RemovedCategory[]) {
  const value = JSON.stringify(list.slice(-500));
  await db.siteSetting.upsert({ where: { key: REMOVED_CATS_KEY }, create: { key: REMOVED_CATS_KEY, value }, update: { value } });
}
/** Categoria nova com o endereço de uma excluída: o registro antigo deixa de valer (e quem apontava para ela também). */
export async function forgetRemovedCategory(id: string) {
  const list = await removedCategories();
  if (list.some(x => x.id === id || x.to === id)) await saveRemoved(list.filter(x => x.id !== id).map(x => (x.to === id ? { ...x, to: null } : x)));
}

/* ------------------------------------------------------------------ referências */

export type CatHit = 'link' | 'slide' | 'shelf' | 'catalog';
const LABEL: Record<CatHit, string> = { link: 'link ou atalho para a categoria', slide: 'slide do topo da categoria', shelf: 'prateleira automática filtrada por esta categoria', catalog: 'ordem ou aparência da categoria no catálogo completo' };

/** Percorre um conteúdo (espaço, promoção, configurações) achando referências à categoria; com `to`, troca/limpa. */
export function rewriteCategory(node: unknown, id: string, to: string | null, hits: CatHit[]): unknown {
  if (Array.isArray(node)) return node.map(x => rewriteCategory(x, id, to, hits));
  if (!node || typeof node !== 'object') return node;
  const o: Record<string, any> = { ...(node as Record<string, any>) };
  if (o.kind === 'category' && o.id === id && !('ref' in o)) { hits.push('link'); if (to) o.id = to; }
  if (o.kind === 'category' && o.ref === id) { hits.push('slide'); if (to) o.ref = to; }
  if (o.kind === 'explore' && o.cat === id) { hits.push('link'); if (to) o.cat = to; }
  if (typeof o.mode === 'string' && 'limit' in o && o.cat === id) { hits.push('shelf'); if (to) o.cat = to; }
  if (o.type === 'catalog') {
    const has = (o.catOrder || []).includes(id) || (o.sorts || []).some((s: any) => s.cat === id) || (o.looks || []).some((l: any) => l.cat === id);
    if (has) hits.push('catalog');
    o.catOrder = (o.catOrder || []).filter((x: string) => x !== id);
    o.sorts = (o.sorts || []).filter((s: any) => s.cat !== id);
    o.looks = (o.looks || []).filter((l: any) => l.cat !== id);
  }
  for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && k !== 'catOrder') o[k] = rewriteCategory(v, id, to, hits);
  return o;
}
const parse = (s: string | null | undefined) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

export type CatDependency = { where: string; what: string; blocking: boolean };
type Doc = { where: string; read: () => unknown; write: (v: unknown) => Promise<unknown> | unknown };

/** Todos os lugares onde a categoria pode estar: espaços e promoções (publicado e rascunho), rascunho do editor e configurações. */
async function documents(): Promise<Doc[]> {
  const [sections, promos, editor, settings] = await Promise.all([
    db.siteSection.findMany(), db.promotion.findMany(),
    db.siteSetting.findUnique({ where: { key: EDITOR_KEY } }), db.siteSetting.findUnique({ where: { key: SETTINGS_KEY } })
  ]);
  const docs: Doc[] = [];
  for (const s of sections as any[]) for (const [col, label] of [['live', 'publicado'], ['draft', 'rascunho']] as const) {
    const data = parse(s[col]); if (!data) continue;
    docs.push({ where: `Espaço “${data.name || 'sem nome'}” (${s.archivedAt ? 'excluído, ' : ''}${label})`, read: () => data, write: v => db.siteSection.update({ where: { id: s.id }, data: { [col]: JSON.stringify(v) } }) });
  }
  for (const p of promos as any[]) for (const [col, label] of [['live', 'publicada'], ['draft', 'rascunho']] as const) {
    const data = parse(p[col]); if (!data) continue;
    docs.push({ where: `Promoção “${data.name || 'sem nome'}” (${label})`, read: () => data, write: v => db.promotion.update({ where: { id: p.id }, data: { [col]: JSON.stringify(v) } }) });
  }
  const w = parse(editor?.value);
  if (w) docs.push({ where: 'Meu site (alterações ainda não publicadas)', read: () => w, write: v => db.siteSetting.update({ where: { key: EDITOR_KEY }, data: { value: JSON.stringify(v) } }) });
  const st = parse(settings?.value);
  if (st) docs.push({ where: 'Topo da loja e navegação rápida (publicado)', read: () => st, write: v => db.siteSetting.update({ where: { key: SETTINGS_KEY }, data: { value: JSON.stringify(v) } }) });
  return docs;
}

export async function categoryImpact(id: string) {
  const [cat, products, children, docs, all] = await Promise.all([
    db.category.findUnique({ where: { id } }), db.product.findMany({ where: { cat: id }, select: { id: true, name: true, published: true, publishedAt: true, archivedAt: true } }),
    db.category.findMany({ where: { parentId: id }, select: { id: true, name: true } }), documents(), db.category.findMany({ select: { id: true, name: true, parentId: true } })
  ]);
  if (!cat) return null;
  const count = {
    total: products.length,
    published: products.filter((p: any) => p.published && !p.archivedAt).length,
    hidden: products.filter((p: any) => !p.published && !p.archivedAt && p.publishedAt).length,
    draft: products.filter((p: any) => !p.published && !p.archivedAt && !p.publishedAt).length,
    archived: products.filter((p: any) => p.archivedAt).length
  };
  const deps: CatDependency[] = [];
  for (const d of docs) {
    const hits: CatHit[] = []; rewriteCategory(d.read(), id, null, hits);
    for (const h of [...new Set(hits)]) deps.push({ where: d.where, what: LABEL[h], blocking: h !== 'catalog' });
  }
  return { category: { id: cat.id, name: cat.name }, products: count, children, dependencies: deps,
    targets: (all as any[]).filter(c => c.id !== id && c.parentId !== id).map(c => ({ id: c.id, name: c.name })) };
}

/* ------------------------------------------------------------------ rotas */

export async function categoryRoute(p: string, method: string, req: Request, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>): Promise<Response | null> {
  if (method !== 'POST' || !['admin/categories/impact', 'admin/categories/delete'].includes(p)) return null;
  const b = await req.json().catch(() => null);
  const id = typeof b?.id === 'string' && idRe.test(b.id) ? b.id : '';
  if (!id) return fail(400, 'Categoria inválida');
  const impact = await categoryImpact(id);
  if (!impact) return fail(404, 'Esta categoria não existe mais. Atualize a página.');
  if (p === 'admin/categories/impact') return ok(impact);

  // Exclusão: confirmação explícita; subcategorias primeiro; produtos e referências pedem uma categoria de destino.
  if (b.confirm !== true) return fail(400, 'Confirme a exclusão.');
  if (impact.children.length) return fail(409, `Antes, mova ou exclua as subcategorias: ${impact.children.map((c: any) => c.name).join(', ')}.`);
  const to = typeof b.moveTo === 'string' && b.moveTo ? b.moveTo : null;
  const blocking = impact.dependencies.filter(d => d.blocking);
  if (!to && (impact.products.total || blocking.length)) {
    return Response.json({ error: impact.products.total ? 'Escolha para qual categoria vão os produtos.' : 'Escolha qual categoria substitui esta nos links e prateleiras.', dependencies: blocking, products: impact.products }, { status: 409 });
  }
  if (to) {
    if (!idRe.test(to) || to === id) return fail(400, 'Categoria de destino inválida');
    if (!impact.targets.some(t => t.id === to)) return fail(400, 'A categoria de destino não existe (ou é subcategoria da que vai ser excluída).');
  }
  // Conteúdos: troca as referências (ou só limpa o catálogo, sem destino) antes de apagar a categoria.
  for (const d of await documents()) {
    const before = JSON.stringify(d.read()), hits: CatHit[] = [], next = rewriteCategory(d.read(), id, to, hits);
    if (JSON.stringify(next) !== before) await d.write(next);
  }
  await db.$transaction([
    ...(to ? [db.product.updateMany({ where: { cat: id }, data: { cat: to } })] : []),
    db.category.delete({ where: { id } })
  ]);
  const list = (await removedCategories()).filter(x => x.id !== id).map(x => (x.to === id ? { ...x, to } : x));
  await saveRemoved([...list, { id, at: new Date().toISOString(), to }]);
  await audit('category.delete', id + (to ? ' → ' + to : '') + (impact.products.total ? ` (${impact.products.total} produtos)` : ''));
  return ok({ ok: true, moved: impact.products.total, to, updated: blocking.length });
}
