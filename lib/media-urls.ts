// Versionamento das URLs de mídia na loja pública. Depois de "substituir a versão em uso" ou "restaurar",
// o endereço lógico /api/media/<id> continua o mesmo (todos os vínculos ficam intactos), mas o catálogo
// público passa a entregar /api/media/<id>?v=<revisão>: o navegador e qualquer cache intermediário buscam a
// versão nova na hora. Cada revisão tem arquivo próprio e imutável, então ?v=N pode ficar em cache longo.
// Mídias nunca substituídas (revisão 0) seguem com o endereço de sempre.
import { db } from './db';

const EXACT = /^\/api\/media\/([a-f0-9-]{36})$/;

function collect(v: unknown, out: Set<string>) {
  if (typeof v === 'string') { const m = v.match(EXACT); if (m) out.add(m[1]); return; }
  if (Array.isArray(v)) { for (const x of v) collect(x, out); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const m = k.match(EXACT); if (m) out.add(m[1]); collect(x, out); }
}
function rewrite(v: any, revs: Map<string, number>): any {
  const map = (s: string) => { const m = s.match(EXACT); const r = m && revs.get(m[1]); return r ? `${s}?v=${r}` : s; };
  if (typeof v === 'string') return map(v);
  if (Array.isArray(v)) return v.map(x => rewrite(x, revs));
  if (v && typeof v === 'object' && !(v instanceof Date)) { const o: any = {}; for (const [k, x] of Object.entries(v)) o[map(k)] = rewrite(x, revs); return o; }
  return v;
}
/** Troca, no conteúdo público, cada endereço de mídia substituída pelo endereço com a revisão atual. */
export async function versionMediaUrls<T>(payload: T): Promise<T> {
  const ids = new Set<string>(); collect(payload, ids);
  if (!ids.size) return payload;
  const rows = await db.media.findMany({ where: { id: { in: [...ids] }, rev: { gt: 0 } }, select: { id: true, rev: true } }).catch(() => [] as any[]);
  if (!rows.length) return payload;
  return rewrite(payload, new Map((rows as any[]).map(r => [r.id, r.rev])));
}
