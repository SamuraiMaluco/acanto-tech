import { db } from './db';
import { sectionSchema, promotionSchema, inWindow, references, type Section, type Promotion } from './site-schema';
import type { ActivePromo } from './pricing';

const parse = <T>(s: string | null): T | null => { if (!s) return null; try { return JSON.parse(s) as T; } catch { return null; } };

/** Espaços publicados, dentro do período, sem os componentes fora do período. Nunca inclui rascunhos. */
export async function publicSections(now = Date.now()) {
  const rows = await db.siteSection.findMany({ where: { hidden: false, live: { not: null } }, orderBy: [{ position: 'asc' }, { id: 'asc' }] });
  return rows.map((r: any) => {
    const s = sectionSchema.safeParse(parse(r.live));
    if (!s.success || !inWindow(s.data, now)) return null;
    return { id: r.id, ...s.data, components: s.data.components.filter(c => inWindow(c, now)) };
  }).filter(Boolean);
}

/** Promoções publicadas e ativas agora. */
export async function activePromotions(now = Date.now()): Promise<(Promotion & { id: string })[]> {
  const rows = await db.promotion.findMany({ where: { live: { not: null } }, orderBy: [{ position: 'asc' }, { id: 'asc' }] });
  return rows.map((r: any) => {
    const p = promotionSchema.safeParse(parse(r.live));
    return p.success && inWindow(p.data, now) ? { id: r.id, ...p.data } : null;
  }).filter(Boolean) as (Promotion & { id: string })[];
}

export function pricingPromos(list: (Promotion & { id: string })[]): ActivePromo[] {
  return list.map(p => ({ id: p.id, name: p.name, badge: p.badge, startsAt: p.startsAt, items: p.items }));
}

/** Versão pública das promoções: sem valores de desconto quando os preços estão ocultos. */
export function publicPromotions(list: (Promotion & { id: string })[], showPrices: boolean) {
  return list.map(p => ({ ...p, items: p.items.map(i => showPrices ? i : { productId: i.productId, mode: i.mode, value: 0, variants: i.variants }) }));
}

/** Valida que mídias e produtos referenciados existem e que cada mídia é do tipo esperado. */
export async function checkReferences(payload: Section | Promotion): Promise<string | null> {
  const refs = references(payload);
  const videoIds = new Set<string>();
  const markVideo = (v: string) => { if (v) videoIds.add(v.split('/').pop()!); };
  if ('components' in payload) for (const c of payload.components as any[]) { if (c.type === 'video' && c.source === 'upload') markVideo(c.src); if (c.type === 'popup' && c.videoSource === 'upload') markVideo(c.src); if (c.type === 'cinema' && c.media === 'upload') markVideo(c.video); if (c.type === 'bento') for (const t of c.tiles) if (t.kind === 'video') markVideo(t.video); if (c.type === 'gallery') for (const it of c.images) if (it.kind === 'video' && it.source === 'upload') markVideo(it.src); }
  else if ((payload as Promotion).videoSource === 'upload') markVideo((payload as Promotion).video);
  // Fundos universais (seção, componente, célula do Bento): o campo 'video' de um fundo é sempre vídeo.
  const bgWalk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(bgWalk); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, any>;
    if ('zoom' in o && 'overlay' in o && typeof o.video === 'string') markVideo(o.video);
    for (const x of Object.values(o)) bgWalk(x);
  };
  bgWalk(payload);
  if (refs.media.length) {
    const found = await db.media.findMany({ where: { id: { in: refs.media } } });
    if (found.length !== refs.media.length) return 'Uma imagem ou vídeo escolhido não existe mais na biblioteca.';
    for (const m of found as any[]) {
      if (videoIds.has(m.id) && m.kind !== 'video') return 'O arquivo escolhido para vídeo não é um vídeo.';
      if (!videoIds.has(m.id) && m.kind !== 'image') return 'Um vídeo foi escolhido onde se espera uma imagem.';
    }
  }
  if (refs.products.length) {
    const found = await db.product.findMany({ where: { id: { in: refs.products } }, select: { id: true } });
    if (found.length !== refs.products.length) return 'Um produto escolhido não existe mais.';
  }
  // Links, atalhos e prateleiras por categoria: a categoria precisa existir (ex.: versão antiga de antes de uma exclusão).
  const cats = new Set<string>();
  const collect = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(collect); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, any>;
    if (o.kind === 'category' && typeof o.id === 'string' && !('ref' in o)) cats.add(o.id); // link {kind,id}; blocos e slides usam 'ref'
    if (o.kind === 'category' && typeof o.ref === 'string' && o.ref) cats.add(o.ref);
    if (o.kind === 'explore' && o.cat) cats.add(o.cat);
    if (typeof o.mode === 'string' && 'limit' in o && o.cat) cats.add(o.cat);
    for (const [k, x] of Object.entries(o)) if (k !== 'catOrder' && k !== 'sorts' && k !== 'looks') collect(x);
  };
  collect(payload);
  if (cats.size) {
    const found = await db.category.findMany({ where: { id: { in: [...cats] } }, select: { id: true } });
    if (found.length !== cats.size) return 'Uma categoria escolhida não existe mais. Escolha outra.';
  }
  return null;
}

export async function addVersion(kind: 'section' | 'promotion', refId: string, action: string, payload: unknown, actor: string) {
  await db.contentVersion.create({ data: { kind, refId, action, payload: JSON.stringify(payload), actor } });
  // mantém as 60 versões mais recentes de cada item
  const old = await db.contentVersion.findMany({ where: { kind, refId }, orderBy: { createdAt: 'desc' }, skip: 60, select: { id: true } });
  if (old.length) await db.contentVersion.deleteMany({ where: { id: { in: old.map((o: any) => o.id) } } });
}

export function newId(name: string) {
  const base = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'espaco';
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}
