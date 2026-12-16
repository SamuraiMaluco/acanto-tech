// Metadados de uma mídia, guardados no campo JSON `Media.edit` (já existente: sem migração nova).
// O campo continua com os ajustes do tratamento (tool, options, background, quality) e ganha, de forma
// retrocompatível, chaves de gerenciamento que nunca se misturam com os ajustes:
//   name      nome do arquivo enviado (busca na biblioteca)
//   approved  o administrador marcou a imagem como aprovada (o lote não mexe nela sem ordem explícita)
//   history   revisões anteriores do MESMO arquivo lógico (o endereço /api/media/<id> não muda)
//   top       maior número de revisão já usado (nenhuma chave do armazenamento é reaproveitada)
//   alpha     a foto enviada tem transparência real (decide se "Refinar" faz sentido numa original)
//   base      revisão sem refinamento, de onde o refino parte quando não há foto original para refazer
// Mídias antigas não têm nada disso e continuam valendo exatamente como antes.

export type RevisionEntry = { rev: number; sha256: string | null; size: number; at: string; edit: Record<string, unknown>; label?: string };
export type MediaMeta = { name?: string; approved?: boolean; alpha?: boolean; history?: RevisionEntry[]; top?: number; base?: number; [k: string]: unknown };

export const META_KEYS = ['name', 'approved', 'history', 'top', 'base', 'alpha'] as const;
/** Quantas revisões anteriores cada mídia guarda (a revisão base nunca sai). */
export const HISTORY_MAX = 12;

export function readMeta(edit: string | null | undefined): MediaMeta {
  try { const v = JSON.parse(edit || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
/** Só os ajustes do tratamento (sem as chaves de gerenciamento). */
export function editPart(meta: MediaMeta): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) if (!(META_KEYS as readonly string[]).includes(k)) out[k] = v;
  return out;
}
/** Junta ajustes novos com as chaves de gerenciamento atuais. null quando não sobra nada (mídia antiga intacta). */
export function writeMeta(edit: Record<string, unknown>, keep: MediaMeta): string | null {
  const out: MediaMeta = { ...edit };
  for (const k of META_KEYS) if (keep[k] !== undefined && keep[k] !== null) (out as any)[k] = keep[k];
  return Object.keys(out).length ? JSON.stringify(out) : null;
}
export const history = (meta: MediaMeta): RevisionEntry[] =>
  (Array.isArray(meta.history) ? meta.history : []).filter(h => h && Number.isInteger(h.rev) && h.rev >= 0);
/** Todas as revisões que ainda têm arquivo (atual + anteriores). */
export function revisions(m: { rev?: number | null; edit?: string | null }): number[] {
  const set = new Set<number>([m.rev || 0]);
  for (const h of history(readMeta(m.edit))) set.add(h.rev);
  return [...set];
}
export function topRev(m: { rev?: number | null; edit?: string | null }) {
  const meta = readMeta(m.edit);
  return Math.max(m.rev || 0, Number.isInteger(meta.top) ? (meta.top as number) : 0, ...history(meta).map(h => h.rev));
}
/** Nome para exibir: o nome do arquivo enviado, quando gravado. */
export function displayName(edit: string | null | undefined) {
  const n = readMeta(edit).name; return typeof n === 'string' && n.trim() ? n.trim().slice(0, 120) : null;
}
/** Nome de arquivo seguro para guardar (sem caminho, sem caracteres de controle). */
export function cleanName(name: unknown) {
  if (typeof name !== 'string') return undefined;
  const base = name.split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 120);
  return base || undefined;
}
