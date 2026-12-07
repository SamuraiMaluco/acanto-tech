// Remoção de fundo UNIFORME (foto de estúdio com fundo liso), só com Sharp e aritmética de pixels.
// Não é IA: o fundo é a cor predominante nas bordas, e só sai o que é dessa cor E está ligado às bordas
// (preenchimento por inundação). Um produto branco ou prateado no meio da foto não é tocado, mesmo que
// tenha a mesma cor do fundo, porque não está conectado à borda. Nada é aplicado sem o dono revisar.
//
// O refinamento (remover contorno, suavizar, descontaminar, resíduos isolados e o pincel) fica no módulo
// compartilhado public/js/cutout-refine.js: o painel faz a prévia no navegador com ele e o servidor gera o
// arquivo final com o mesmo código, então o que o dono vê é o que é salvo.
import sharp from 'sharp';
import { z } from 'zod';
import Refine from '../public/js/cutout-refine.js';

const L = Refine.LIMITS;
const stroke = z.object({
  /** e = borracha, r = restaurar a foto original */
  m: z.enum(['e', 'r']),
  /** raio do pincel, em px da foto */
  r: z.number().min(0.5).max(L.radius),
  /** dureza 0–1 (1 = borda seca) */
  h: z.number().min(0).max(1),
  /** pontos x,y em px da foto, em sequência */
  p: z.array(z.number().min(-2000).max(4000)).min(2).max(L.points)
}).strict().refine(s => s.p.length % 2 === 0, 'Traço inválido');
export const paintSchema = z.object({
  w: z.number().int().min(1).max(4000), h: z.number().int().min(1).max(4000),
  strokes: z.array(stroke).max(L.strokes)
}).strict().refine(p => p.strokes.reduce((a, s) => a + s.p.length, 0) <= L.totalPoints, 'Ajuste manual grande demais. Salve e continue depois.');

export const cutoutOptions = z.object({
  /** Diferença de cor aceita como "fundo" (0–255, média por canal). null = sugerida pela própria foto. */
  tolerance: z.number().int().min(2).max(80).nullable().default(null),
  /** Suavização da borda, em pixels da foto final (0 = borda seca). */
  feather: z.number().min(0).max(4).default(1),
  /** Também remove áreas internas fechadas com a cor do fundo (ex.: vão de uma alça). Desligado por padrão. */
  holes: z.boolean().default(false),
  /* ---- Refinamento avançado (tudo neutro por padrão = mesmo resultado de antes) ---- */
  /** Remover contorno: recua a borda externa em px da foto final, só nas partes largas. */
  shrink: z.number().min(0).max(L.shrink).multipleOf(0.5).default(0),
  /** Suavizar bordas (0 = desligado): arredonda serrilhados da máscara. */
  smooth: z.number().min(0).max(L.smooth).multipleOf(0.5).default(0),
  /** Descontaminar bordas, 0–100%. */
  decontam: z.number().int().min(0).max(L.decontam).default(0),
  /** Remover resíduos isolados: 0 = desligado; 1–5 = tamanho máximo do grupo. */
  specks: z.number().int().min(0).max(L.specks).default(0),
  /** Ajuste manual (borracha e restaurar). */
  paint: paintSchema.nullable().default(null)
}).strict();
export type CutoutOptions = z.infer<typeof cutoutOptions>;
export const DEFAULT_OPTIONS: CutoutOptions = { tolerance: null, feather: 1, holes: false, shrink: 0, smooth: 0, decontam: 0, specks: 0, paint: null };

export type CutoutStats = {
  background: string; tolerance: number; suggested: number;
  uniform: number; removed: number; touching: number; soft: number;
  quality: 'boa' | 'atencao' | 'ruim'; notes: string[];
};

const MAX_SIDE = 1600;
const hex = (c: number[]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Lê a foto como RGBA, já na orientação certa e no máximo em `maxSide` px. */
async function rgba(input: Buffer, maxSide: number) {
  const { data, info } = await sharp(input, { limitInputPixels: 24_000_000, failOn: 'error' })
    .rotate().resize(maxSide, maxSide, { fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, w: info.width, h: info.height };
}

/** Pixels da moldura (2 px de espessura), onde o fundo é medido. */
function borderIndexes(w: number, h: number) {
  const out: number[] = [], t = Math.min(2, Math.floor(Math.min(w, h) / 4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < t || y < t || x >= w - t || y >= h - t) out.push(y * w + x);
  return out;
}
// Distância de cor: diferença média quadrática por canal (≈ quantos tons, de 0 a 255, uma cor está longe da outra).
const dist = (px: Buffer, i: number, bg: number[]) => {
  const o = i * 4, r = px[o] - bg[0], g = px[o + 1] - bg[1], b = px[o + 2] - bg[2];
  return Math.sqrt((r * r + g * g + b * b) / 3);
};

/**
 * Base do recorte: descobre o fundo e calcula a COBERTURA de cada pixel (quanto é produto, 0–255),
 * mais as estatísticas para o dono decidir. Só tolerância e "vãos internos" mudam a base.
 */
export async function cutoutBase(input: Buffer, opts: Partial<CutoutOptions> = {}, maxSide = MAX_SIDE) {
  const o = cutoutOptions.parse(opts);
  const { px, w, h } = await rgba(input, maxSide);
  const n = w * h, border = borderIndexes(w, h);

  const opaque = border.filter(i => px[i * 4 + 3] > 250);
  if (opaque.length < border.length * 0.5) throw new CutoutError('Esta foto já tem fundo transparente. Ela pode ser usada como está.');

  // Cor do fundo = mediana das bordas (resiste a um produto que encosta num dos lados).
  const bg = [0, 1, 2].map(ch => { const v = opaque.map(i => px[i * 4 + ch]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const bd = opaque.map(i => dist(px, i, bg)).sort((a, b) => a - b);
  // Tolerância sugerida: ruído do próprio fundo (85% das bordas) + folga, limitada para não engolir produto claro.
  const suggested = Math.max(6, Math.min(40, Math.round(bd[Math.floor(bd.length * 0.85)] + 7)));
  const tol = o.tolerance ?? suggested;

  // 1. Inundação a partir das bordas: só sai o que tem a cor do fundo E está ligado à borda.
  const mask = new Uint8Array(n); // 1 = fundo
  const queue = new Int32Array(n); let head = 0, tail = 0;
  for (const i of border) if (px[i * 4 + 3] > 0 && dist(px, i, bg) <= tol) { mask[i] = 1; queue[tail++] = i; } else if (px[i * 4 + 3] === 0) { mask[i] = 1; queue[tail++] = i; }
  while (head < tail) {
    const i = queue[head++], x = i % w;
    const next = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
    for (const j of next) if (j >= 0 && j < n && !mask[j] && (px[j * 4 + 3] === 0 || dist(px, j, bg) <= tol)) { mask[j] = 1; queue[tail++] = j; }
  }

  // 2. Vãos internos (opcional): regiões fechadas, grandes e bem próximas da cor do fundo.
  if (o.holes) {
    const strict = tol * 0.7, minArea = Math.max(48, Math.round(n * 0.0015)), seen = new Uint8Array(n);
    for (let s = 0; s < n; s++) {
      if (mask[s] || seen[s] || dist(px, s, bg) > strict) continue;
      head = 0; tail = 0; queue[tail++] = s; seen[s] = 1;
      while (head < tail) {
        const i = queue[head++], x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && !mask[j] && dist(px, j, bg) <= strict) { seen[j] = 1; queue[tail++] = j; }
      }
      if (tail >= minArea) for (let k = 0; k < tail; k++) mask[queue[k]] = 1;
    }
  }

  // 2b. Limpeza: ilhas pequenas que sobraram no meio do fundo (ruído de compressão, vinheta) e têm cor de
  //     fundo saem. Partes do produto ficam: estão ligadas ao corpo dele ou têm cor diferente do fundo.
  {
    const near = tol + Math.max(10, tol), maxIsland = Math.max(24, Math.round(n * 0.0006)), seen = new Uint8Array(n);
    for (let s = 0; s < n; s++) {
      if (mask[s] || seen[s]) continue;
      head = 0; tail = 0; queue[tail++] = s; seen[s] = 1; let far = false;
      while (head < tail) {
        const i = queue[head++], x = i % w;
        if (dist(px, i, bg) > near) far = true;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && !mask[j]) { seen[j] = 1; queue[tail++] = j; }
      }
      // Região inteira percorrida antes de decidir: grande demais ou com cor longe do fundo = produto.
      if (tail <= maxIsland && !far) for (let k = 0; k < tail; k++) mask[queue[k]] = 1;
    }
  }

  // 3. Canal alpha: fundo some; a primeira linha de pixels do produto ganha transparência parcial
  //    proporcional à distância de cor (antisserrilhado natural da foto preservado).
  const alpha = new Uint8Array(n); let removed = 0;
  const ramp = Math.max(12, tol);
  for (let i = 0; i < n; i++) {
    if (mask[i]) { removed++; continue; }
    const x = i % w, edge = (x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) || (i >= w && mask[i - w]) || (i + w < n && mask[i + w]);
    const a = px[i * 4 + 3] / 255;
    alpha[i] = Math.round(255 * a * (edge ? Math.min(1, Math.max(0, (dist(px, i, bg) - tol) / ramp + 0.35)) : 1));
  }

  // 4. Avaliação para o dono: quanto da borda era fundo, quanto saiu, se o produto encosta na borda.
  const uniform = opaque.filter(i => dist(px, i, bg) <= tol).length / opaque.length;
  // Dispersão do fundo medida sem depender da tolerância (um degradê "passaria" com tolerância alta).
  const spread = bd[Math.floor(bd.length * 0.85)];
  // Quanto de cada lado não é fundo (produto encostando ou cortado pela foto).
  const sides = [(i: number) => i < w * 2, (i: number) => i >= n - w * 2, (i: number) => i % w < 2, (i: number) => i % w >= w - 2];
  const touching = Math.max(...sides.map(f => { const s = border.filter(f); return s.filter(i => !mask[i]).length / Math.max(1, s.length); }));
  // Fronteira entre o que saiu e o que ficou. A 1ª linha é o antisserrilhado (mistura de produto e fundo);
  // medimos a 2ª: num produto ela já tem a cor dele; num degradê ou sombra ela ainda é quase fundo.
  // (Produto branco em fundo cinza claro também fica perto: por isso isto só gera "confira", nunca "ruim".)
  const layer = new Uint8Array(n); // 1 = 1ª linha, 2 = 2ª linha
  for (let i = 0; i < n; i++) { if (mask[i]) continue; const x = i % w; if ((x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) || (i >= w && mask[i - w]) || (i + w < n && mask[i + w])) layer[i] = 1; }
  let edgeAll = 0, edgeSoft = 0; const softLimit = tol + Math.max(8, tol * 0.6);
  for (let i = 0; i < n; i++) {
    if (mask[i] || layer[i]) continue; const x = i % w;
    if (!((x > 0 && layer[i - 1] === 1) || (x < w - 1 && layer[i + 1] === 1) || (i >= w && layer[i - w] === 1) || (i + w < n && layer[i + w] === 1))) continue;
    edgeAll++; if (dist(px, i, bg) <= softLimit) edgeSoft++;
  }
  const gradual = edgeAll ? edgeSoft / edgeAll : 0;
  const share = removed / n, notes: string[] = [];
  let quality: CutoutStats['quality'] = 'boa';
  if (uniform < 0.6 || spread > 24) { quality = 'ruim'; notes.push('O fundo não é de uma cor só (degradê, textura ou cenário). Prefira a foto original ou importe uma já recortada.'); }
  else if (uniform < 0.85 || spread > 16) { quality = 'atencao'; notes.push('O fundo varia um pouco de cor. Confira se sobrou fundo em algum canto.'); }
  const lightBg = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2] > 215;
  if (gradual > 0.55 && !lightBg && quality !== 'ruim') { quality = 'ruim'; notes.push('Sobrou fundo em volta do produto: a cor do fundo muda aos poucos (degradê, luz ou cenário). Prefira a foto original ou importe uma já recortada.'); }
  else if (gradual > 0.35 && quality === 'boa') { quality = 'atencao'; notes.push('O contorno do produto é muito próximo da cor do fundo (produto claro, sombra ou degradê). Veja o resultado sobre o grafite e confira se sobrou fundo em volta ou se alguma parte clara sumiu.'); }
  if (share < 0.03) { quality = 'ruim'; notes.push('Quase nada foi removido. Aumente a tolerância ou use a foto original.'); }
  else if (share > 0.97) { quality = 'ruim'; notes.push('Quase tudo foi removido: o produto tem a mesma cor do fundo. Diminua a tolerância ou use a foto original.'); }
  else if (share > 0.92 && quality === 'boa') { quality = 'atencao'; notes.push('O produto ocupa pouco espaço. Confira se nenhuma parte clara dele sumiu.'); }
  if (touching > 0.25 && quality === 'boa') { quality = 'atencao'; notes.push('O produto encosta na borda da foto; essa parte fica reta.'); }

  const stats: CutoutStats = { background: hex(bg), tolerance: tol, suggested, uniform: +uniform.toFixed(3), removed: +share.toFixed(3), touching: +touching.toFixed(3), soft: +gradual.toFixed(3), quality, notes };
  return { px, cover: alpha, width: w, height: h, bg, stats };
}

/** Recorte completo: base + refinamento + ajuste manual. `scale` converte px da foto final para esta resolução. */
export async function removeUniformBackground(input: Buffer, opts: Partial<CutoutOptions> = {}, maxSide = MAX_SIDE, scale = 1) {
  const o = cutoutOptions.parse(opts);
  const b = await cutoutBase(input, o, maxSide);
  const r = Refine.refine(b.px, b.cover, b.width, b.height, b.bg, o, scale);
  let rgba = r.rgba;
  if (o.paint && o.paint.strokes.length) {
    const layers = Refine.paint(Refine.layers(b.width, b.height), o.paint);
    rgba = Refine.compose(r.rgba, b.px, layers, new Uint8ClampedArray(rgba.length));
  }
  return { rgba: Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), width: b.width, height: b.height, stats: b.stats, specks: r.specks.count };
}

export class CutoutError extends Error { constructor(m: string) { super(m); this.name = 'CutoutError'; } }

/** Pré-visualização leve (até 640 px), em WebP com transparência. */
export async function previewCutout(input: Buffer, opts: Partial<CutoutOptions>) {
  // (Usada por integrações antigas; o painel agora faz a prévia no navegador a partir de cutoutPackage.)
  const full = await sharp(input, { limitInputPixels: 24_000_000 }).metadata();
  const side = Math.max(full.width || 1, full.height || 1), scale = Math.min(1, 640 / side);
  const r = await removeUniformBackground(input, opts, 640, scale);
  const webp = await sharp(r.rgba, { raw: { width: r.width, height: r.height, channels: 4 } }).webp({ quality: 80, alphaQuality: 90 }).toBuffer();
  return { image: 'data:image/webp;base64,' + webp.toString('base64'), stats: r.stats };
}

/** Resultado final em resolução cheia, como PNG sem perdas (a pipeline de upload converte para WebP com alpha). */
export async function renderCutout(input: Buffer, opts: Partial<CutoutOptions>) {
  const r = await removeUniformBackground(input, opts, MAX_SIDE, 1);
  const png = await sharp(r.rgba, { raw: { width: r.width, height: r.height, channels: 4 } }).png({ compressionLevel: 6 }).toBuffer();
  return { png, stats: r.stats };
}

/**
 * Pacote para a prévia no navegador: a foto na resolução de trabalho (a mesma do arquivo final) e a
 * cobertura em tons de cinza. Com ele o painel refina, aplica o pincel e dá zoom sem voltar ao servidor.
 */
export async function cutoutPackage(input: Buffer, opts: Partial<CutoutOptions>) {
  const b = await cutoutBase(input, opts, MAX_SIDE);
  const raw = { raw: { width: b.width, height: b.height, channels: 4 as const } };
  const [photo, cover] = await Promise.all([
    sharp(b.px, raw).webp({ quality: 92, alphaQuality: 100, smartSubsample: true }).toBuffer(),
    sharp(Buffer.from(b.cover), { raw: { width: b.width, height: b.height, channels: 1 } }).png({ compressionLevel: 6 }).toBuffer()
  ]);
  return {
    width: b.width, height: b.height, bg: b.bg, stats: b.stats,
    photo: 'data:image/webp;base64,' + photo.toString('base64'), cover: 'data:image/png;base64,' + cover.toString('base64')
  };
}

/* ---- limite de processamento: um recorte por vez no servidor, fila curta ---- */
let running: Promise<unknown> = Promise.resolve(), waiting = 0;
export const MAX_QUEUE = 2;
export class BusyError extends Error { constructor() { super('O servidor está tratando outra foto. Tente de novo em alguns segundos.'); this.name = 'BusyError'; } }
export function oneAtATime<T>(job: () => Promise<T>): Promise<T> {
  if (waiting >= MAX_QUEUE) return Promise.reject(new BusyError());
  waiting++;
  const next = running.then(job, job).finally(() => { waiting--; });
  running = next.catch(() => {});
  return next;
}
