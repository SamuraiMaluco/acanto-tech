// Refinamento de bordas RETROATIVO: vale para as fotos que já tiveram o fundo removido, sem refazer a
// remoção, sem reenviar arquivos e sem reconfigurar prateleiras.
//
// Duas formas, escolhidas pela própria mídia:
// - versão feita pela ferramenta "Remover fundo" (tem os ajustes gravados): o recorte é refeito a partir da
//   ORIGINAL com os mesmos ajustes (tolerância, vãos, pinceladas) e o refinamento novo. Nada se acumula.
// - versão importada já recortada, ou foto original já transparente: o refinamento age sobre a
//   transparência da revisão base (a de antes de qualquer refino), mantendo as cores. Sem a foto original
//   não há cor de fundo conhecida, então "remover resíduos de cor" só vale quando a original existe.
//
// Destino: "replace" grava uma revisão nova do MESMO endereço (vínculos intactos; a anterior fica no
// histórico e pode ser restaurada) ou "new" cria uma imagem independente (nada do que está em uso muda).
import sharp from 'sharp';
import { z } from 'zod';
import Refine from '../public/js/cutout-refine.js';
import { db } from './db';
import { cutoutOptions, renderCutout, CutoutError } from './bg-removal';
import { readImage, replaceImage, storeImage } from './storage';
import { readMeta } from './media-meta';
import { mediaRef } from './site-schema';

const L = Refine.LIMITS;
export const refineValues = z.object({
  shrink: z.number().min(0).max(L.shrink).multipleOf(0.5),
  smooth: z.number().min(0).max(L.smooth).multipleOf(0.5),
  decontam: z.number().int().min(0).max(L.decontam),
  specks: z.number().int().min(0).max(L.specks)
}).partial().strict();
export type RefineValues = z.infer<typeof refineValues>;
/** Ajustes prontos do lote. Valem como MÍNIMO: um refinamento mais forte já feito à mão não é reduzido. */
export const PRESETS: Record<'suave' | 'equilibrado' | 'forte', Required<RefineValues>> = {
  suave: { shrink: 0.5, smooth: 1, decontam: 40, specks: 1 },
  equilibrado: { shrink: 1, smooth: 1.5, decontam: 60, specks: 2 },
  forte: { shrink: 1.5, smooth: 2.5, decontam: 80, specks: 3 }
};
export const refineBody = z.object({
  media: mediaRef,
  preset: z.enum(['suave', 'equilibrado', 'forte']).optional(),
  values: refineValues.optional(),
  mode: z.enum(['replace', 'new']).default('replace'),
  /** Imagens marcadas como aprovadas só entram com esta confirmação explícita. */
  includeApproved: z.boolean().default(false)
}).strict().refine(b => !!b.preset || (!!b.values && Object.keys(b.values).length > 0), 'Escolha um ajuste de refinamento');
export type RefineBody = z.infer<typeof refineBody>;

const KEYS = ['shrink', 'smooth', 'decontam', 'specks'] as const;
function merge(saved: Partial<Record<typeof KEYS[number], number>>, b: RefineBody) {
  const out: Required<RefineValues> = { shrink: 0, smooth: 0, decontam: 0, specks: 0 };
  for (const k of KEYS) {
    const prev = Number(saved[k]) || 0;
    out[k] = b.values && b.values[k] !== undefined ? b.values[k]! : b.preset ? Math.max(prev, PRESETS[b.preset][k]) : prev;
  }
  return out;
}

/** Cor de fundo da foto original (mediana da moldura), para a descontaminação no modo "já recortada". */
async function borderColor(input: Buffer): Promise<number[] | null> {
  const { data, info } = await sharp(input, { limitInputPixels: 24_000_000 }).rotate().resize(240, 240, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, px: number[][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) { const o = (y * w + x) * 4; if (data[o + 3] > 250) px.push([data[o], data[o + 1], data[o + 2]]); }
  if (px.length < 20) return null;
  return [0, 1, 2].map(c => { const v = px.map(p => p[c]).sort((a, b) => a - b); return v[v.length >> 1]; });
}

export type RefineResult = { status: 'done' | 'skipped' | 'unchanged'; url: string; mode: 'replace' | 'new'; rev?: number; previous?: number; how?: 'refeito' | 'transparencia'; note?: string; values?: Required<RefineValues> };

/** Refina UMA mídia. Cada chamada é independente: uma falha no lote não afeta as outras. */
export async function refineMedia(b: RefineBody): Promise<RefineResult> {
  const id = b.media.split('/').pop()!;
  const m = await db.media.findUnique({ where: { id } });
  if (!m || m.kind !== 'image') throw new CutoutError('Foto não encontrada na biblioteca');
  const meta = readMeta(m.edit);
  if (meta.approved && !b.includeApproved) return { status: 'skipped', url: b.media, mode: b.mode, note: 'Marcada como aprovada: não foi alterada.' };
  const saved = meta.options ? cutoutOptions.safeParse(meta.options) : null;
  let png: Buffer, edit: Record<string, unknown>, how: 'refeito' | 'transparencia', note: string | undefined, base: number | undefined, vals: Required<RefineValues>;

  if (m.sourceId && saved && saved.success) {
    // Refeito a partir da original, com os mesmos ajustes e as pinceladas gravadas.
    const original = await readImage(m.sourceId);
    if (!original) throw new CutoutError('A foto original desta versão não está mais disponível');
    vals = merge(saved.data, b);
    const options = { ...saved.data, ...vals };
    const r = await renderCutout(original, options);
    png = r.png; how = 'refeito';
    edit = { tool: 'remove-background', options: { ...options, tolerance: r.stats.tolerance }, background: r.stats.background, quality: r.stats.quality };
  } else {
    // Sobre a transparência da revisão base (antes de qualquer refino): repetir não acumula.
    const prev = (meta.refine && typeof meta.refine === 'object' ? meta.refine : {}) as Record<string, number>;
    vals = merge(prev, b);
    base = Number.isInteger(meta.base) ? (meta.base as number) : (m.rev || 0);
    const input = (await readImage(m.id, base)) || (await readImage(m.id));
    if (!input) throw new CutoutError('Arquivo da foto não encontrado no armazenamento');
    const { data, info } = await sharp(input, { limitInputPixels: 24_000_000 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const n = info.width * info.height, cover = new Uint8Array(n); let clear = 0;
    for (let i = 0; i < n; i++) { cover[i] = data[i * 4 + 3]; if (cover[i] < 250) clear++; }
    if (clear < n * 0.005) throw new CutoutError('Esta foto não tem fundo removido. Use “Remover fundo” nela.');
    const bg = m.sourceId ? await readImage(m.sourceId).then(o => o ? borderColor(o) : null).catch(() => null) : null;
    if (!bg && vals.decontam) note = 'Sem a foto original, “remover resíduos de cor” não se aplica; o restante foi aplicado.';
    const r = Refine.refine(data, cover, info.width, info.height, bg, { feather: 0, ...vals }, 1, true);
    png = await sharp(Buffer.from(r.rgba.buffer, r.rgba.byteOffset, r.rgba.byteLength), { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 6 }).toBuffer();
    how = 'transparencia';
    const tool = typeof meta.tool === 'string' ? meta.tool : (m.sourceId ? 'import' : 'transparente');
    edit = { tool, refine: vals };
  }

  if (b.mode === 'new') {
    const name = typeof meta.name === 'string' ? meta.name.replace(/(\.[a-z0-9]{2,5})?$/i, ' (refinada)$1').slice(0, 120) : undefined;
    const out = await storeImage(png, { sourceId: m.sourceId || m.id, edit: JSON.stringify({ ...edit, independent: true }), name });
    return { status: out.reused ? 'unchanged' : 'done', url: out.url, mode: 'new', how, note: out.reused ? 'Já existia uma imagem idêntica: foi reaproveitada.' : note, values: vals };
  }
  const out = await replaceImage(m.id, png, JSON.stringify(edit), { original: !m.sourceId, label: 'Antes do refinamento', base });
  return { status: out.unchanged ? 'unchanged' : 'done', url: out.url, mode: 'replace', rev: out.rev, previous: m.rev || 0, how, note: out.unchanged ? 'O resultado ficou idêntico à versão em uso.' : note, values: vals };
}
