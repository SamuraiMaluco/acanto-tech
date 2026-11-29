// Rotas administrativas do construtor ("Personalizar site") e das promoções.
// Só são chamadas depois que route.ts confirmou: origem confiável, sessão, e-mail autorizado e código TOTP.
import { db } from './db';
import { sectionSchema, promotionSchema } from './site-schema';
import { checkReferences, addVersion, newId } from './site';

type Ok = (data: unknown, status?: number) => Response;
type Fail = (status: number, message: string) => Response;
const idRe = /^[a-z0-9-]{1,80}$/;
const MAX_PAYLOAD = 200_000; // bytes por espaço/promoção

const kinds = {
  sections: { table: () => db.siteSection, schema: sectionSchema, kind: 'section' as const, label: 'Espaço' },
  promotions: { table: () => db.promotion, schema: promotionSchema, kind: 'promotion' as const, label: 'Promoção' }
};

function view(r: any) {
  return { id: r.id, draft: JSON.parse(r.draft), live: r.live ? JSON.parse(r.live) : null, position: r.position, hidden: !!r.hidden, publishedAt: r.publishedAt, updatedAt: r.updatedAt, changed: r.live !== null && r.live !== r.draft };
}

export async function siteRoute(path: string, method: string, req: Request, actor: string, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>): Promise<Response | null> {
  const m = path.match(/^admin\/(sections|promotions)(?:\/(save|publish|unpublish|hide|reorder|duplicate|delete|versions|restore))?$/);
  if (!m) return null;
  const k = kinds[m[1] as keyof typeof kinds], action = m[2] || '', table: any = k.table();

  if (!action && method === 'GET') return ok((await table.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }] })).map(view));
  if (action === 'versions' && method === 'GET') {
    const id = new URL(req.url).searchParams.get('id') || '';
    const where: any = { kind: k.kind }; if (id) { if (!idRe.test(id)) return fail(400, 'ID inválido'); where.refId = id; }
    return ok((await db.contentVersion.findMany({ where, orderBy: { createdAt: 'desc' }, take: id ? 60 : 100 })).map((v: any) => ({ id: v.id, refId: v.refId, action: v.action, createdAt: v.createdAt, name: (() => { try { return JSON.parse(v.payload).name; } catch { return ''; } })() })));
  }
  if (method !== 'POST') return fail(405, 'Método não permitido');
  const raw = await req.text();
  if (raw.length > MAX_PAYLOAD) return fail(413, 'Conteúdo grande demais para um único espaço. Divida em dois.');
  const b = raw ? JSON.parse(raw) : {};

  // Salvar rascunho e publicar validam o conteúdo inteiro com o schema de cada componente.
  if (action === 'save' || action === 'publish') {
    const payload = k.schema.parse(b.payload);
    const problem = await checkReferences(payload as any); if (problem) return fail(400, problem);
    let id: string = b.id;
    if (id !== undefined && (typeof id !== 'string' || !idRe.test(id))) return fail(400, 'ID inválido');
    const existing = id ? await table.findUnique({ where: { id } }) : null;
    if (id && !existing) return fail(404, `${k.label} não encontrado(a). Ele pode ter sido excluído.`);
    if (!existing) {
      if (await table.count() >= 300) return fail(400, 'Limite de segurança de 300 itens atingido. Exclua itens antigos.');
      id = newId(payload.name);
    }
    const json = JSON.stringify(payload), last = await table.aggregate({ _max: { position: true } });
    const data: any = { draft: json, ...(action === 'publish' ? { live: json, publishedAt: new Date() } : {}) };
    const row = existing ? await table.update({ where: { id }, data }) : await table.create({ data: { id, ...data, position: (last._max.position ?? -1) + 1 } });
    await addVersion(k.kind, id, action === 'publish' ? 'publish' : 'draft', payload, actor);
    await audit(`${k.kind}.${action === 'publish' ? 'publish' : 'draft'}`, id);
    return ok(view(row));
  }
  const id = b.id;
  if (action !== 'reorder' && action !== 'restore' && (typeof id !== 'string' || !idRe.test(id))) return fail(400, 'ID inválido');

  if (action === 'unpublish') {
    const row = await table.findUnique({ where: { id } }); if (!row) return fail(404, 'Não encontrado');
    const r = await table.update({ where: { id }, data: { live: null, publishedAt: null } });
    await addVersion(k.kind, id, 'unpublish', JSON.parse(row.draft), actor); await audit(`${k.kind}.unpublish`, id);
    return ok(view(r));
  }
  if (action === 'hide' && k.kind === 'section') {
    if (typeof b.hidden !== 'boolean') return fail(400, 'Valor inválido');
    const r = await table.update({ where: { id }, data: { hidden: b.hidden } }); await audit(`section.${b.hidden ? 'hide' : 'show'}`, id);
    return ok(view(r));
  }
  if (action === 'reorder') {
    if (!Array.isArray(b.ids) || b.ids.length > 300 || b.ids.some((x: unknown) => typeof x !== 'string' || !idRe.test(x as string))) return fail(400, 'Ordem inválida');
    await db.$transaction(b.ids.map((x: string, i: number) => table.updateMany({ where: { id: x }, data: { position: i } })));
    await audit(`${k.kind}.reorder`, String(b.ids.length));
    return ok({ ok: true });
  }
  if (action === 'duplicate') {
    const row = await table.findUnique({ where: { id } }); if (!row) return fail(404, 'Não encontrado');
    const payload = { ...JSON.parse(row.draft), name: (JSON.parse(row.draft).name + ' (cópia)').slice(0, 80) };
    const nid = newId(payload.name), last = await table.aggregate({ _max: { position: true } });
    const r = await table.create({ data: { id: nid, draft: JSON.stringify(payload), live: null, position: (last._max.position ?? -1) + 1 } });
    await addVersion(k.kind, nid, 'duplicate', payload, actor); await audit(`${k.kind}.duplicate`, nid);
    return ok(view(r));
  }
  if (action === 'delete') {
    const row = await table.findUnique({ where: { id } }); if (!row) return fail(404, 'Não encontrado');
    await addVersion(k.kind, id, 'delete', JSON.parse(row.draft), actor);
    await table.delete({ where: { id } }); await audit(`${k.kind}.delete`, id);
    return ok({ ok: true });
  }
  if (action === 'restore') {
    // Restaura uma versão como RASCUNHO (nunca publica sozinho). Recria o item se ele tiver sido excluído.
    if (typeof b.versionId !== 'string' || b.versionId.length > 40) return fail(400, 'Versão inválida');
    const v = await db.contentVersion.findUnique({ where: { id: b.versionId } });
    if (!v || v.kind !== k.kind) return fail(404, 'Versão não encontrada');
    const payload = k.schema.parse(JSON.parse(v.payload));
    const problem = await checkReferences(payload as any); if (problem) return fail(400, problem + ' Restaure outra versão ou edite antes.');
    const existing = await table.findUnique({ where: { id: v.refId } }), json = JSON.stringify(payload);
    const last = await table.aggregate({ _max: { position: true } });
    const r = existing ? await table.update({ where: { id: v.refId }, data: { draft: json } }) : await table.create({ data: { id: v.refId, draft: json, live: null, position: (last._max.position ?? -1) + 1 } });
    await addVersion(k.kind, v.refId, 'restore', payload, actor); await audit(`${k.kind}.restore`, v.refId);
    return ok(view(r));
  }
  return fail(404, 'Rota não encontrada');
}
