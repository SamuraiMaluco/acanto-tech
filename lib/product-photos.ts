// Versões sem fundo das fotos dos produtos, para as prateleiras que escolhem "versão sem fundo, quando houver".
// Só leitura: nada é criado nem copiado. Para cada foto usada por um produto publicado, a versão sem fundo é a
// mais recente feita pela ferramenta de remoção de fundo (mídia com sourceId = a foto e ajustes gravados).
// Versões importadas ("editada por fora") não contam como sem fundo: podem ter fundo.
import { db } from './db';

const ID = /\/api\/media\/([a-f0-9-]{36})$/;
// "Salvar como nova imagem independente" (independent) fica fora da escolha automática: só aparece onde o dono a escolher.
const isCutout = (edit: string | null | undefined) => { try { const e = JSON.parse(edit || 'null'); return !!(e && e.options && !e.independent); } catch { return false; } };

/** Fotos de um produto (como vêm do banco ou já decodificadas): cores e galeria, sem repetir. */
export function productPhotos(p: { colors: any; gallery: any }): string[] {
  const parse = (v: any) => Array.isArray(v) ? v : (() => { try { return JSON.parse(v || '[]'); } catch { return []; } })();
  const out: string[] = [];
  for (const c of parse(p.colors)) if (typeof c?.[2] === 'string' && ID.test(c[2]) && !out.includes(c[2])) out.push(c[2]);
  for (const g of parse(p.gallery)) if (typeof g === 'string' && ID.test(g) && !out.includes(g)) out.push(g);
  return out;
}

/** foto → versão sem fundo mais recente, para as fotos destes produtos. */
export async function cutoutMap(products: { colors: any; gallery: any }[]): Promise<Map<string, string>> {
  const ids = [...new Set(products.flatMap(productPhotos).map(u => u.match(ID)![1]))];
  const map = new Map<string, string>();
  if (!ids.length) return map;
  const rows = await db.media.findMany({ where: { sourceId: { in: ids } } }).catch(() => [] as any[]);
  const best = new Map<string, { id: string; at: number }>();
  for (const m of rows as any[]) {
    if (m.kind !== 'image' || !m.sourceId || !isCutout(m.edit)) continue;
    const at = new Date(m.updatedAt || m.createdAt || 0).getTime(), cur = best.get(m.sourceId);
    if (!cur || at > cur.at) best.set(m.sourceId, { id: m.id, at });
  }
  for (const [src, v] of best) map.set(`/api/media/${src}`, `/api/media/${v.id}`);
  return map;
}

/** Só as entradas das fotos deste produto (o que vai no catálogo público). */
export function cutoutsOf(p: { colors: any; gallery: any }, map: Map<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const u of productPhotos(p)) { const c = map.get(u); if (c) out[u] = c; }
  return out;
}
