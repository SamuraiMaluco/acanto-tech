// Ferramentas da biblioteca de mídias. Tudo validado aqui, no servidor (o painel só mostra):
// - remover fundo: prévia → salvar como nova cópia OU substituir a versão tratada (a original nunca muda);
//   o refinamento avançado e o pincel são pré-visualizados no navegador; só o salvar grava (uma mídia);
// - onde cada mídia é usada; troca nos produtos com confirmação e volta para a original;
// - exclusão individual e em massa, só do que não está em uso, banco e R2 em sequência segura;
// - cópias idênticas por SHA-256 e limpeza do armazenamento por ação do administrador.
import { z } from 'zod';
import { db } from './db';
import { previewCutout, renderCutout, cutoutPackage, cutoutOptions, DEFAULT_OPTIONS, oneAtATime, BusyError, CutoutError } from './bg-removal';
import { readImage, storeImage, replaceImage, restoreRevision, recoverableRevisions, adoptRevision, deleteMediaFile, hashMissing, cleanupOrphans, StorageError } from './storage';
import { readMeta, history, displayName } from './media-meta';
import { refineBody, refineMedia, PRESETS } from './media-refine';
import { referenceIndex, blocking, type MediaRef } from './media-refs';
import { mediaRef } from './site-schema';

type Ok = (d: unknown, s?: number) => Response;
type Fail = (s: number, m: string) => Response;
const idOf = (url: string) => url.split('/').pop()!;

const cutoutBody = z.object({
  media: mediaRef, options: cutoutOptions.default(DEFAULT_OPTIONS),
  // Ao salvar: 'replace' grava uma revisão nova da versão tratada `target`; 'new' cria outra cópia.
  mode: z.enum(['new', 'replace']).default('new'), target: mediaRef.optional()
}).strict();
const replaceBody = z.object({ from: mediaRef, to: mediaRef, productIds: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).min(1).max(200) }).strict();
const deleteBody = z.object({ media: z.array(mediaRef).min(1).max(100) }).strict();

/** Produtos que usam a foto (para a troca) + todas as referências (para informar o alcance). */
export async function mediaUsage(url: string, index?: Map<string, MediaRef[]>) {
  const products = (await db.product.findMany({ orderBy: { position: 'asc' } })).flatMap((p: any) => {
    const colors: any[] = JSON.parse(p.colors || '[]'), gallery: string[] = JSON.parse(p.gallery || '[]'), where: string[] = [];
    colors.forEach((c, i) => { if (c[2] === url) where.push('Cor ' + (c[0] || String(i + 1))); });
    if (gallery.includes(url)) where.push('Galeria');
    return where.length ? [{ id: p.id, name: p.name, published: !!p.published, archived: !!p.archivedAt, where }] : [];
  });
  const refs = ((index || await referenceIndex()).get(idOf(url)) || []);
  // Fora dos produtos (site, promoções, configurações, conteúdos): a troca automática não chega lá.
  const elsewhere = refs.filter(r => r.block && r.kind !== 'produto' && r.kind !== 'versao-tratada').length;
  return { products, elsewhere, refs };
}

/** Duas mídias da mesma família (original ↔ tratada, duas versões da mesma original) ou arquivos idênticos. */
async function related(a: string, b: string) {
  const [x, y] = await Promise.all([db.media.findUnique({ where: { id: a } }), db.media.findUnique({ where: { id: b } })]);
  if (!x || !y || x.kind !== 'image' || y.kind !== 'image') return false;
  return x.sourceId === y.id || y.sourceId === x.id || (!!x.sourceId && x.sourceId === y.sourceId) || (!!x.sha256 && x.sha256 === y.sha256);
}

/** Ajustes gravados na versão tratada (completos, com o ajuste manual). */
function savedOptions(edit: string | null | undefined) {
  try { const e = JSON.parse(edit || 'null'); return e && e.options ? e.options : null; } catch { return null; }
}
/** Na listagem vai um resumo: as pinceladas ficam de fora (podem ser grandes); só a contagem. */
function listOptions(edit: string | null | undefined) {
  const o = savedOptions(edit); if (!o) return null;
  const { paint, ...rest } = o;
  return { ...rest, painted: paint && Array.isArray(paint.strokes) ? paint.strokes.length : 0 };
}

/** Biblioteca: cada mídia com uso, versões e cópias idênticas; resumo do armazenamento (só dados reais). */
export async function library() {
  const [rows, index, pending] = await Promise.all([db.media.findMany({ orderBy: { createdAt: 'desc' }, take: 1000 }), referenceIndex(), db.storageOrphan.count()]);
  const bySha = new Map<string, number>(), versions = new Map<string, number>();
  for (const m of rows as any[]) { if (m.sha256) bySha.set(m.sha256, (bySha.get(m.sha256) || 0) + 1); if (m.sourceId) versions.set(m.sourceId, (versions.get(m.sourceId) || 0) + 1); }
  // Versão sem nome próprio herda o nome do arquivo original ("foto.jpg · sem fundo"): busca e agrupamento.
  const names = new Map<string, string>();
  for (const m of rows as any[]) { const n = displayName(m.edit); if (n) names.set(m.id, n); }
  const items = (rows as any[]).map(m => {
    const refs = index.get(m.id) || [], meta = readMeta(m.edit), hist = history(meta);
    const products = new Map<string, { id: string; name: string; cat: string }>(), colors = new Set<string>();
    for (const r of refs) { if (r.productId) products.set(r.productId, { id: r.productId, name: r.product || '', cat: r.cat || '' }); if (r.color) colors.add(r.color); }
    const tool = typeof meta.tool === 'string' ? meta.tool : null;
    return {
      url: `/api/media/${m.id}`, kind: m.kind, size: m.size, createdAt: m.createdAt, updatedAt: m.updatedAt || null,
      source: m.sourceId ? `/api/media/${m.sourceId}` : null, edited: !!m.sourceId, versions: versions.get(m.id) || 0,
      options: listOptions(m.edit), name: displayName(m.edit) || (m.sourceId && names.get(m.sourceId) ? names.get(m.sourceId)!.replace(/\.[a-z0-9]{2,5}$/i, '') + ' · sem fundo' : null),
      // Versionamento: revisão em uso, quantas anteriores guardadas, se já passou por refinamento.
      rev: m.rev || 0, revs: hist.length, refined: !!(meta.refine || hist.some(h => h.label === 'Antes do refinamento') || (meta.options && ((meta.options as any).shrink || (meta.options as any).smooth || (meta.options as any).decontam || (meta.options as any).specks))),
      approved: !!meta.approved, independent: !!meta.independent, tool, transparent: m.kind !== 'image' ? false : typeof meta.alpha === 'boolean' ? meta.alpha : (m.sourceId ? true : null),
      hashed: !!m.sha256, dupKey: m.sha256 && (bySha.get(m.sha256) || 0) > 1 ? m.sha256.slice(0, 12) : null,
      used: refs.some(r => r.block), auto: refs.some(r => !r.block && r.kind === 'site'),
      products: [...products.values()], colors: [...colors],
      refs: refs.map(r => ({ label: r.label, block: r.block }))
    };
  });
  const hashed = items.filter(i => i.hashed).length, dupFiles = items.filter(i => i.dupKey).length;
  return {
    items,
    summary: {
      count: items.length, bytes: items.reduce((a, i) => a + (i.size || 0), 0), unused: items.filter(i => !i.used).length,
      hashed, dupGroups: [...bySha.values()].filter(n => n > 1).length, dupFiles, pendingCleanup: pending
    }
  };
}

const versionQuery = z.object({ media: mediaRef, rev: z.coerce.number().int().min(0).max(100000) });
const restoreBody = z.object({ media: mediaRef, rev: z.number().int().min(0).max(100000), recover: z.boolean().default(false) }).strict();
const approveBody = z.object({ media: z.array(mediaRef).min(1).max(200), approved: z.boolean() }).strict();

/** Versões de uma mídia: a em uso, as anteriores guardadas e as recuperáveis (de antes do histórico). */
export async function mediaVersions(url: string) {
  const m = await db.media.findUnique({ where: { id: idOf(url) } });
  if (!m || m.kind !== 'image') return null;
  const meta = readMeta(m.edit), at = (d: any) => new Date(d || Date.now()).toISOString();
  const sum = (e: any) => { const o = e && e.options, r = e && e.refine; const v = o || r || {}; return { tool: e && e.tool || null, shrink: v.shrink || 0, smooth: v.smooth || 0, decontam: v.decontam || 0, specks: v.specks || 0 }; };
  const src = (rev: number) => `/api/admin/media/revision?media=${encodeURIComponent(url)}&rev=${rev}`;
  return {
    url, source: m.sourceId ? `/api/media/${m.sourceId}` : null, approved: !!meta.approved, base: Number.isInteger(meta.base) ? meta.base : null,
    current: { rev: m.rev || 0, size: m.size, at: at((m as any).updatedAt || m.createdAt), src: src(m.rev || 0), settings: sum(meta) },
    history: history(meta).map(h => ({ rev: h.rev, size: h.size, at: h.at, label: h.label || null, src: src(h.rev), settings: sum(h.edit) })),
    recoverable: (await recoverableRevisions(m.id)).map(r => ({ rev: r.rev, at: r.at })),
    usage: (await mediaUsage(url)).refs
  };
}

export async function mediaRoute(path: string, method: string, req: Request, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>,
  opts: { limit?: () => Promise<boolean>; batchLimit?: () => Promise<boolean> } = {}): Promise<Response | null> {
  // Lista simples (seletores de mídia do painel) e biblioteca completa com resumo (tela Fotos e vídeos).
  if (path === 'admin/media' && method === 'GET') return ok((await library()).items);
  if (path === 'admin/media/library' && method === 'GET') return ok(await library());
  if (path === 'admin/media/usage' && method === 'GET') {
    const url = new URL(req.url).searchParams.get('media') || '';
    if (!mediaRef.safeParse(url).success) return fail(400, 'Mídia inválida');
    return ok(await mediaUsage(url));
  }

  // Ajustes completos de uma versão tratada (para continuar o refinamento de onde parou).
  if (path === 'admin/media/cutout/edit' && method === 'GET') {
    const url = new URL(req.url).searchParams.get('media') || '';
    if (!mediaRef.safeParse(url).success) return fail(400, 'Mídia inválida');
    const m = await db.media.findUnique({ where: { id: idOf(url) } });
    if (!m || m.kind !== 'image' || !m.sourceId) return fail(404, 'Versão tratada não encontrada');
    const saved = savedOptions(m.edit), parsed = saved ? cutoutOptions.safeParse(saved) : null;
    return ok({ options: parsed && parsed.success ? parsed.data : null, source: `/api/media/${m.sourceId}` });
  }

  if ((path === 'admin/media/cutout/preview' || path === 'admin/media/cutout/base' || path === 'admin/media/cutout/save') && method === 'POST') {
    const b = cutoutBody.parse(await req.json());
    if (opts.limit && !await opts.limit()) return fail(429, 'Muitos ajustes seguidos. Aguarde um minuto.');
    let m = await db.media.findUnique({ where: { id: idOf(b.media) } });
    if (!m || m.kind !== 'image') return fail(404, 'Foto não encontrada na biblioteca');
    // O tratamento sempre parte da ORIGINAL: pedir sobre uma versão tratada usa a original dela.
    if (m.sourceId) { const o = await db.media.findUnique({ where: { id: m.sourceId } }); if (!o) return fail(404, 'A foto original desta versão não existe mais'); m = o; }
    const original = m!, originalUrl = `/api/media/${original.id}`;
    let target: any = null;
    if (path.endsWith('save') && b.mode === 'replace') {
      if (!b.target) return fail(400, 'Escolha qual versão tratada substituir');
      target = await db.media.findUnique({ where: { id: idOf(b.target) } });
      if (!target || target.kind !== 'image' || target.sourceId !== original.id) return fail(400, 'Só é possível substituir uma versão tratada desta mesma foto');
    }
    try {
      return await oneAtATime(async () => {
        const input = await readImage(original.id); if (!input) return fail(404, 'Foto não encontrada no armazenamento');
        if (path.endsWith('preview')) return ok(await previewCutout(input, b.options));
        // Base para a prévia no navegador: só depende de tolerância e vãos internos.
        if (path.endsWith('base')) return ok(await cutoutPackage(input, b.options));
        const r = await renderCutout(input, b.options);
        const edit = JSON.stringify({ tool: 'remove-background', options: { ...b.options, tolerance: r.stats.tolerance }, background: r.stats.background, quality: r.stats.quality });
        if (target) {
          const out = await replaceImage(target.id, r.png, edit, { label: 'Antes do ajuste no editor' });
          if (!out.unchanged) await audit('media.cutout-replace', target.id);
          return ok({ url: out.url, source: originalUrl, mode: 'replace', unchanged: out.unchanged, stats: r.stats, usage: await mediaUsage(out.url) });
        }
        const out = await storeImage(r.png, { sourceId: original.id, edit });
        if (!out.reused) await audit('media.cutout', idOf(out.url));
        return ok({ url: out.url, source: originalUrl, mode: 'new', reused: out.reused, stats: r.stats, usage: await mediaUsage(originalUrl) });
      });
    } catch (e) {
      if (e instanceof BusyError) return fail(429, e.message);
      if (e instanceof CutoutError || e instanceof StorageError) return fail(e instanceof StorageError ? 502 : 400, e.message);
      throw e;
    }
  }

  if (path === 'admin/media/replace' && method === 'POST') {
    const b = replaceBody.parse(await req.json());
    if (b.from === b.to) return fail(400, 'Escolha outra foto');
    if (!await related(idOf(b.from), idOf(b.to))) return fail(400, 'Só é possível trocar por uma versão da mesma foto (original, tratada ou cópia idêntica)');
    const rows = await db.product.findMany({ where: { id: { in: b.productIds } } });
    if (rows.length !== new Set(b.productIds).size) return fail(404, 'Um dos produtos não existe mais. Atualize a página.');
    let count = 0;
    const updates = rows.flatMap((p: any) => {
      const colors: any[] = JSON.parse(p.colors || '[]'), gallery: string[] = JSON.parse(p.gallery || '[]');
      let hit = false;
      const c2 = colors.map(c => (c[2] === b.from ? (hit = true, [c[0], c[1], b.to]) : c));
      const g2 = gallery.map(g => (g === b.from ? (hit = true, b.to) : g));
      if (!hit) return [];
      count++;
      return [db.product.update({ where: { id: p.id }, data: { colors: JSON.stringify(c2), gallery: JSON.stringify(g2) } })];
    });
    if (!updates.length) return fail(400, 'Nenhum desses produtos usa esta foto');
    await db.$transaction(updates);
    await audit('media.replace', idOf(b.from) + ' → ' + idOf(b.to) + ' (' + count + ')');
    return ok({ ok: true, count });
  }

  if (path === 'admin/media/delete' && method === 'POST') {
    // Mesma verificação para uma ou várias: nada em uso sai; o motivo volta para o painel.
    const b = deleteBody.parse(await req.json()), urls = [...new Set(b.media)];
    const index = await referenceIndex();
    const deleted: string[] = [], kept: { url: string; reasons: string[] }[] = [], missing: string[] = [], storagePending: string[] = [];
    // Versões tratadas primeiro: se a original estiver na mesma seleção, ela fica livre ao fim do lote.
    const rowsSel = await db.media.findMany({ where: { id: { in: urls.map(idOf) } } });
    const order = [...urls].sort((a, b) => Number(!rowsSel.find((r: any) => r.id === idOf(a))?.sourceId) - Number(!rowsSel.find((r: any) => r.id === idOf(b))?.sourceId));
    for (const url of order) {
      const m = await db.media.findUnique({ where: { id: idOf(url) } });
      if (!m) { missing.push(url); continue; }
      const block = blocking(index.get(m.id));
      if (block.length) { kept.push({ url, reasons: block.map(r => r.label) }); continue; }
      const r = await deleteMediaFile(m as any);
      deleted.push(url); if (!r.storageDeleted) storagePending.push(url);
      await audit('media.delete', m.id + (r.storageDeleted ? '' : ' (arquivo na fila de limpeza)'));
      index.delete(m.id);
      if (m.sourceId && !await db.media.count({ where: { sourceId: m.sourceId } })) index.set(m.sourceId, (index.get(m.sourceId) || []).filter(r => r.kind !== 'versao-tratada'));
    }
    return ok({ deleted, kept, missing, storagePending });
  }
  /* ---------- versionamento: refinamento retroativo, versões, restauração, aprovação ---------- */
  if (path === 'admin/media/refine/presets' && method === 'GET') return ok(PRESETS);
  if (path === 'admin/media/refine' && method === 'POST') {
    const b = refineBody.parse(await req.json());
    if (opts.batchLimit && !await opts.batchLimit()) return fail(429, 'Muitas imagens seguidas. Aguarde alguns segundos.');
    try {
      return await oneAtATime(async () => {
        const r = await refineMedia(b);
        if (r.status === 'done') await audit(r.mode === 'new' ? 'media.refine-new' : 'media.refine', idOf(b.media) + (r.mode === 'new' ? ' → ' + idOf(r.url) : ' r' + r.rev));
        return ok(r);
      });
    } catch (e) {
      if (e instanceof BusyError) return fail(429, e.message);
      if (e instanceof CutoutError || e instanceof StorageError) return fail(e instanceof StorageError ? 502 : 400, e.message);
      throw e;
    }
  }
  if (path === 'admin/media/versions' && method === 'GET') {
    const url = new URL(req.url).searchParams.get('media') || '';
    if (!mediaRef.safeParse(url).success) return fail(400, 'Mídia inválida');
    const v = await mediaVersions(url); return v ? ok(v) : fail(404, 'Foto não encontrada');
  }
  // Arquivo de uma revisão guardada (só no painel): a chave de cada revisão é imutável.
  if (path === 'admin/media/revision' && method === 'GET') {
    const q = versionQuery.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!q.success) return fail(400, 'Versão inválida');
    const buf = await readImage(idOf(q.data.media), q.data.rev).catch(() => null);
    if (!buf) return fail(404, 'Versão não encontrada');
    return new Response(new Uint8Array(buf), { status: 200, headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
  }
  if (path === 'admin/media/restore' && method === 'POST') {
    const b = restoreBody.parse(await req.json()), id = idOf(b.media);
    try {
      if (b.recover) await adoptRevision(id, b.rev);
      const r = await restoreRevision(id, b.rev);
      if (!r.unchanged) await audit('media.restore', id + ' r' + b.rev);
      return ok({ ...r, usage: (await mediaUsage(b.media)).refs });
    } catch (e) { if (e instanceof StorageError) return fail(400, e.message); throw e; }
  }
  if (path === 'admin/media/approve' && method === 'POST') {
    const b = approveBody.parse(await req.json());
    const rows = await db.media.findMany({ where: { id: { in: b.media.map(idOf) } } });
    const ups = (rows as any[]).filter(m => m.kind === 'image').map(m => {
      const meta = readMeta(m.edit); if (b.approved) meta.approved = true; else delete meta.approved;
      return db.media.update({ where: { id: m.id }, data: { edit: Object.keys(meta).length ? JSON.stringify(meta) : null } });
    });
    if (ups.length) await db.$transaction(ups);
    await audit(b.approved ? 'media.approve' : 'media.unapprove', String(ups.length));
    return ok({ count: ups.length });
  }
  if (path === 'admin/media/hash' && method === 'POST') return ok(await hashMissing(30));
  if (path === 'admin/media/cleanup' && method === 'POST') { const r = await cleanupOrphans(100); if (r.removed) await audit('media.cleanup', String(r.removed)); return ok(r); }
  return null;
}
