// Rotas administrativas do construtor ("Personalizar site") e das promoções.
// Só são chamadas depois que route.ts confirmou: origem confiável, sessão, e-mail autorizado e código TOTP.
import { db } from './db';
import { sectionSchema, promotionSchema, systemType, SYSTEM_TYPES, type SystemType } from './site-schema';
import { checkReferences, addVersion, newId } from './site';
import { loadSettings, settingsSchema, SETTINGS_KEY } from './commerce';
import { themesSchema } from './site-schema';
export const THEMES_KEY = 'store.themes';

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

// Cópia de trabalho do editor visual: a página inteira (ordem, ocultos, removidos e conteúdo,
// inclusive incompleto). Salva sozinha, nunca é servida ao público e só é validada por inteiro ao publicar.
const EDITOR_KEY = 'home.editor.working';
const MAX_WORKING = 800_000;
type Working = { sections: { id: string; payload: any; hidden: boolean }[]; removed: string[]; settings?: Record<string, unknown> };
// Partes das configurações que o editor da página pode mudar (topo, abertura, movimento, navegação rápida). Preços e pagamento ficam fora.
const PAGE_SETTINGS = ['headline', 'description', 'intro', 'motion', 'quickNav', 'hero', 'photoStage', 'productPage', 'footer', 'identity'] as const;
function looksLikeWorking(w: any): w is Working {
  const id = (x: unknown) => typeof x === 'string' && /^(tmp-)?[a-z0-9-]{1,80}$/.test(x);
  return w && Array.isArray(w.sections) && w.sections.length <= 300 && w.sections.every((x: any) => x && id(x.id) && typeof x.hidden === 'boolean' && x.payload && typeof x.payload === 'object' && !Array.isArray(x.payload))
    && Array.isArray(w.removed) && w.removed.length <= 300 && w.removed.every((x: unknown) => id(x))
    && (w.settings === undefined || w.settings === null || (typeof w.settings === 'object' && !Array.isArray(w.settings) && Object.keys(w.settings).every(k => (PAGE_SETTINGS as readonly string[]).includes(k))));
}
async function editorRoute(path: string, method: string, req: Request, actor: string, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>) {
  if (path === 'admin/site/editor') {
    if (method === 'GET') { const r = await db.siteSetting.findUnique({ where: { key: EDITOR_KEY } }); return ok({ working: r ? JSON.parse(r.value) : null, savedAt: r ? r.updatedAt : null }); }
    const raw = await req.text(); if (raw.length > MAX_WORKING) return fail(413, 'A página ficou grande demais. Divida o conteúdo ou remova espaços que não usa.');
    const b = JSON.parse(raw || '{}');
    if (b.working === null) { await db.siteSetting.deleteMany({ where: { key: EDITOR_KEY } }); return ok({ ok: true, discarded: true }); }
    if (!looksLikeWorking(b.working)) return fail(400, 'Rascunho do editor inválido');
    const value = JSON.stringify(b.working);
    const r = await db.siteSetting.upsert({ where: { key: EDITOR_KEY }, create: { key: EDITOR_KEY, value }, update: { value } });
    return ok({ ok: true, savedAt: r.updatedAt });
  }
  /* Temas salvos e campanhas de tema (biblioteca, fora do rascunho da página): gravados na hora, validados aqui.
     Aplicar um tema copia a identidade dele para o rascunho; só publicar muda a loja. */
  if (path === 'admin/themes' && method === 'GET') {
    const row = await db.siteSetting.findUnique({ where: { key: THEMES_KEY } });
    const cur = await loadSettings();
    return ok({ ...(row ? themesSchema.parse(JSON.parse(row.value)) : { themes: [], schedules: [] }), prev: cur.identityPrev ?? null, published: cur.identity ?? null });
  }
  if (path === 'admin/themes' && method === 'POST') {
    const body = themesSchema.parse(await req.json());
    const value = JSON.stringify(body);
    await db.siteSetting.upsert({ where: { key: THEMES_KEY }, create: { key: THEMES_KEY, value }, update: { value } });
    await audit('site.themes', `${body.themes.length} temas, ${body.schedules.length} campanhas`);
    return ok(body);
  }
  if (path === 'admin/site/publish' && method === 'POST') {
    // Publica a página inteira de uma vez. Cada espaço passa pelo schema completo antes de qualquer gravação.
    const raw = await req.text(); if (raw.length > MAX_WORKING) return fail(413, 'Conteúdo grande demais.');
    const w = JSON.parse(raw || '{}').working;
    if (!looksLikeWorking(w)) return fail(400, 'Nada para publicar');
    const parsed: { id: string; data: any; hidden: boolean }[] = [];
    for (const [i, x] of w.sections.entries()) {
      const r = sectionSchema.safeParse(x.payload);
      if (!r.success) { const issue = r.error.issues[0], path = issue.path; const ci = path[0] === 'components' ? Number(path[1]) : -1;
        return Response.json({ error: `“${x.payload.name || 'Espaço sem nome'}” ainda não está completo: ${issue.code === 'custom' ? issue.message : 'falta preencher um campo'}.`, section: i, component: ci }, { status: 400 }); }
      const problem = await checkReferences(r.data as any); if (problem) return Response.json({ error: `“${r.data.name}”: ${problem}`, section: i, component: -1 }, { status: 400 });
      parsed.push({ id: x.id, data: r.data, hidden: x.hidden });
    }
    // Partes obrigatórias: no máximo uma de cada, sempre visíveis, e as que já existem não podem ser excluídas.
    const storedRows = await db.siteSection.findMany() as any[];
    for (const st of SYSTEM_TYPES) {
      const idx = parsed.map((x, i) => (systemType(x.data) === st ? i : -1)).filter(i => i > -1);
      if (idx.length > 1) return Response.json({ error: ONCE[st], section: idx[1], component: -1 }, { status: 400 });
      if (idx.length && parsed[idx[0]].hidden) return Response.json({ error: KEEP[st], section: idx[0], component: -1 }, { status: 400 });
      const stored = storedRows.filter(r => rowSystem(r) === st);
      if (stored.some(r => w.removed.includes(r.id)) || (stored.length && !idx.length && stored.some(r => w.sections.every((x: any) => x.id !== r.id))))
        return Response.json({ error: KEEP[st], section: -1, component: -1 }, { status: 400 });
    }
    // Desconto de prateleira só com forma de pagamento que a loja oferece.
    const current = await loadSettings();
    for (const [i, x] of parsed.entries()) for (const [ci, c] of (x.data.components as any[]).entries())
      if (c.type === 'products' && c.discount?.enabled && c.discount.condition && c.discount.condition !== 'custom' && !current.payments.some(p => p.id === c.discount.condition))
        return Response.json({ error: `“${x.data.name}”: o desconto usa uma forma de pagamento que a loja não oferece.`, section: i, component: ci }, { status: 400 });
    let nextSettings: any = null;
    if (w.settings && Object.keys(w.settings).length) {
      const merged = settingsSchema.safeParse({ ...current, ...w.settings });
      if (!merged.success) { const issue = merged.error.issues[0]; return Response.json({ error: (issue.path[0] === 'footer' ? 'Rodapé: ' : issue.path[0] === 'identity' ? 'Identidade visual: ' : 'Topo da loja: ') + (issue.code === 'custom' ? issue.message : issue.path.includes('url') ? 'um link precisa começar com https://' : issue.path.includes('email') ? 'o e-mail não é válido' : 'confira os campos'), section: -1, component: -1, settings: true, footer: issue.path[0] === 'footer' }, { status: 400 }); }
      nextSettings = merged.data;
      // Identidade visual: guarda a publicada antes desta para "Restaurar a aparência anterior".
      if ('identity' in w.settings && JSON.stringify(current.identity ?? null) !== JSON.stringify(nextSettings.identity ?? null)) nextSettings.identityPrev = current.identity ?? null;
      // Slides do topo só com destinos que existem (produto, espaço, promoção, categoria).
      for (const [i, x] of (nextSettings.hero?.slides || []).entries()) {
        const n = i + 1, ok = x.kind === 'product' ? await db.product.findFirst({ where: { id: x.ref, archivedAt: null } })
          : x.kind === 'shelf' ? (await db.siteSection.findUnique({ where: { id: x.ref } })) || w.sections.some((s: any) => s.id === x.ref)
          : x.kind === 'promotion' ? await db.promotion.findUnique({ where: { id: x.ref } })
          : x.kind === 'category' ? await db.category.findUnique({ where: { id: x.ref } }) : true;
        if (!ok) return Response.json({ error: `Topo da loja: o slide ${n} aponta para algo que não existe mais. Escolha outro destino ou remova o slide.`, section: -1, component: -1, settings: true, slide: i }, { status: 400 });
      }
    }
    const rows = await db.siteSection.findMany(), existing = new Map(rows.map((r: any) => [r.id, r]));
    let published = 0, removed = 0;
    for (const id of w.removed) { const r: any = existing.get(id); if (!r) continue; await addVersion('section', id, 'delete', JSON.parse(r.draft), actor); await db.siteSection.delete({ where: { id } }); existing.delete(id); removed++; }
    const ids: string[] = [];
    for (const [i, x] of parsed.entries()) {
      const json = JSON.stringify(x.data), row: any = existing.get(x.id);
      if (row) {
        const changed = row.live !== json;
        await db.siteSection.update({ where: { id: x.id }, data: { draft: json, live: json, position: i, hidden: x.hidden, ...(changed ? { publishedAt: new Date() } : {}) } });
        if (changed) { await addVersion('section', x.id, 'publish', x.data, actor); published++; }
        ids.push(x.id);
      } else {
        const id = x.id.startsWith('tmp-') || existing.has(x.id) ? newId(x.data.name) : x.id;
        await db.siteSection.create({ data: { id, draft: json, live: json, position: i, hidden: x.hidden, publishedAt: new Date() } });
        await addVersion('section', id, 'publish', x.data, actor); published++; ids.push(id);
      }
    }
    // espaços fora da cópia de trabalho (criados por outra via) vão para o fim, sem mudar o conteúdo
    let pos = parsed.length; for (const r of rows as any[]) if (!ids.includes(r.id) && existing.has(r.id)) await db.siteSection.update({ where: { id: r.id }, data: { position: pos++ } });
    if (nextSettings) { const value = JSON.stringify(nextSettings); await db.siteSetting.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value }, update: { value } }); published++; }
    await db.siteSetting.deleteMany({ where: { key: EDITOR_KEY } });
    await audit('site.publish', `${published} publicados, ${removed} removidos`);
    return ok({ ok: true, published, removed, ids });
  }
  if (path === 'admin/sections/version' && method === 'GET') {
    const vid = new URL(req.url).searchParams.get('id') || '';
    if (vid.length > 40) return fail(400, 'Versão inválida');
    const v = await db.contentVersion.findUnique({ where: { id: vid } });
    if (!v || v.kind !== 'section') return fail(404, 'Versão não encontrada');
    return ok({ refId: v.refId, action: v.action, createdAt: v.createdAt, payload: JSON.parse(v.payload) });
  }
  return null;
}

/* Partes obrigatórias (catálogo completo, "Como comprar", "Sobre"): uma de cada. Podem mudar de lugar, de conteúdo
   e de aparência; não podem sair, repetir nem sumir. */
const CATALOG_KEEP = 'O catálogo completo é obrigatório: dá para mudar de lugar e de aparência, mas não excluir, ocultar ou duplicar.';
const KEEP: Record<SystemType, string> = {
  catalog: CATALOG_KEEP,
  howto: '“Como comprar” é obrigatório: dá para mudar de lugar, de texto e de aparência, mas não excluir, ocultar ou duplicar.',
  about: '“Sobre a loja” é obrigatório: dá para mudar de lugar, de texto e de aparência, mas não excluir, ocultar ou duplicar.'
};
const ONCE: Record<SystemType, string> = { catalog: 'O catálogo completo só pode aparecer uma vez na página.', howto: '“Como comprar” só pode aparecer uma vez na página.', about: '“Sobre a loja” só pode aparecer uma vez na página.' };
const rowSystem = (r: any): SystemType | null => (!r ? null : systemType(r.draft) || systemType(r.live));
async function otherSystemRow(type: SystemType, exceptId?: string) {
  const rows = await db.siteSection.findMany(); return (rows as any[]).find(r => r.id !== exceptId && rowSystem(r) === type) || null;
}
export async function siteRoute(path: string, method: string, req: Request, actor: string, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>): Promise<Response | null> {
  const e = await editorRoute(path, method, req, actor, ok, fail, audit); if (e) return e;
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
    { const st = k.kind === 'section' ? systemType(payload) : null; if (st && await otherSystemRow(st, typeof id === 'string' ? id : undefined)) return fail(400, ONCE[st]); }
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

  if (k.kind === 'section' && (action === 'unpublish' || action === 'duplicate' || action === 'delete' || (action === 'hide' && b.hidden === true))) {
    const st = rowSystem(await table.findUnique({ where: { id } })); if (st) return fail(400, KEEP[st]);
  }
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
    { const st = k.kind === 'section' ? systemType(payload) : null; if (st && await otherSystemRow(st, v.refId)) return fail(400, ONCE[st].replace(' só pode aparecer uma vez na página.', ' já está em outro espaço. Restaure outra versão.')); }
    const existing = await table.findUnique({ where: { id: v.refId } }), json = JSON.stringify(payload);
    const last = await table.aggregate({ _max: { position: true } });
    const r = existing ? await table.update({ where: { id: v.refId }, data: { draft: json } }) : await table.create({ data: { id: v.refId, draft: json, live: null, position: (last._max.position ?? -1) + 1 } });
    await addVersion(k.kind, v.refId, 'restore', payload, actor); await audit(`${k.kind}.restore`, v.refId);
    return ok(view(r));
  }
  return fail(404, 'Rota não encontrada');
}
