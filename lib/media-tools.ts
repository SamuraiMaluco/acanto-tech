// Ferramentas da biblioteca de mídias: remover fundo uniforme (prévia → salvar como NOVA mídia),
// onde uma foto é usada, e trocar a foto nos produtos (com confirmação) ou voltar para a original.
// A original nunca é alterada nem apagada. Rotas só para administrador (checado antes, em route.ts).
import { z } from 'zod';
import { db } from './db';
import { previewCutout, renderCutout, cutoutOptions, oneAtATime, BusyError, CutoutError } from './bg-removal';
import { readImage, storeImage } from './storage';
import { mediaRef } from './site-schema';

type Ok = (d: unknown, s?: number) => Response;
type Fail = (s: number, m: string) => Response;
export type MediaIO = { read: (id: string) => Promise<Buffer | null>; save: (body: Buffer, meta: { sourceId: string; edit: string }) => Promise<string> };
const defaultIO: MediaIO = { read: readImage, save: storeImage };
const idOf = (url: string) => url.split('/').pop()!;

const cutoutBody = z.object({ media: mediaRef, options: cutoutOptions.default({ tolerance: null, feather: 1, holes: false }) }).strict();
const replaceBody = z.object({ from: mediaRef, to: mediaRef, productIds: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).min(1).max(200) }).strict();

/** Produtos que usam a foto (cor ou galeria) e quantos outros lugares do site a citam. */
export async function mediaUsage(url: string) {
  const products = (await db.product.findMany({ orderBy: { position: 'asc' } })).flatMap((p: any) => {
    const colors: any[] = JSON.parse(p.colors || '[]'), gallery: string[] = JSON.parse(p.gallery || '[]'), where: string[] = [];
    colors.forEach((c, i) => { if (c[2] === url) where.push('Cor ' + (c[0] || String(i + 1))); });
    if (gallery.includes(url)) where.push('Galeria');
    return where.length ? [{ id: p.id, name: p.name, published: !!p.published, archived: !!p.archivedAt, where }] : [];
  });
  // Site, promoções, configurações e blocos antigos: só a contagem (a troca automática é só nos produtos).
  const rows = await Promise.all([db.siteSection.findMany(), db.promotion.findMany(), db.siteSetting.findMany(), db.contentBlock.findMany()]);
  const elsewhere = rows.flat().filter((r: any) => JSON.stringify(r).includes(url)).length;
  return { products, elsewhere };
}

/** Duas mídias da mesma "família": uma tratada a partir da outra, ou duas versões da mesma original. */
async function related(a: string, b: string) {
  const [x, y] = await Promise.all([db.media.findUnique({ where: { id: a } }), db.media.findUnique({ where: { id: b } })]);
  if (!x || !y || x.kind !== 'image' || y.kind !== 'image') return false;
  return x.sourceId === y.id || y.sourceId === x.id || (!!x.sourceId && x.sourceId === y.sourceId);
}

export async function mediaRoute(path: string, method: string, req: Request, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>,
  opts: { io?: MediaIO; limit?: () => Promise<boolean> } = {}): Promise<Response | null> {
  const io = opts.io || defaultIO;
  if (path === 'admin/media/usage' && method === 'GET') {
    const url = new URL(req.url).searchParams.get('media') || '';
    if (!mediaRef.safeParse(url).success) return fail(400, 'Mídia inválida');
    return ok(await mediaUsage(url));
  }
  if ((path === 'admin/media/cutout/preview' || path === 'admin/media/cutout/save') && method === 'POST') {
    const b = cutoutBody.parse(await req.json()), id = idOf(b.media);
    if (opts.limit && !await opts.limit()) return fail(429, 'Muitos ajustes seguidos. Aguarde um minuto.');
    const m = await db.media.findUnique({ where: { id } });
    if (!m || m.kind !== 'image') return fail(404, 'Foto não encontrada na biblioteca');
    try {
      return await oneAtATime(async () => {
        const input = await io.read(id); if (!input) return fail(404, 'Foto não encontrada no armazenamento');
        if (path.endsWith('preview')) return ok(await previewCutout(input, b.options));
        const r = await renderCutout(input, b.options);
        const edit = JSON.stringify({ tool: 'remove-background', options: { ...b.options, tolerance: r.stats.tolerance }, background: r.stats.background, quality: r.stats.quality });
        const url = await io.save(r.png, { sourceId: id, edit });
        await audit('media.cutout', idOf(url));
        return ok({ url, source: b.media, stats: r.stats, usage: await mediaUsage(b.media) });
      });
    } catch (e) {
      if (e instanceof BusyError) return fail(429, e.message);
      if (e instanceof CutoutError) return fail(400, e.message);
      throw e;
    }
  }
  if (path === 'admin/media/replace' && method === 'POST') {
    const b = replaceBody.parse(await req.json());
    if (b.from === b.to) return fail(400, 'Escolha outra foto');
    if (!await related(idOf(b.from), idOf(b.to))) return fail(400, 'Só é possível trocar por uma versão da mesma foto (original ou tratada)');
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
  return null;
}
