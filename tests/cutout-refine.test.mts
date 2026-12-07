// Refinamento avançado do recorte (public/js/cutout-refine.js + lib/bg-removal.ts): remover contorno,
// suavizar bordas, descontaminar, resíduos isolados e pincel. O mesmo código roda no navegador e no servidor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../public/js/cutout-refine.js');
const { removeUniformBackground, renderCutout, cutoutPackage, cutoutBase, cutoutOptions, DEFAULT_OPTIONS } = await import('../lib/bg-removal');

const S = 504;
const svg = (body: string, bg = '#f2f2f2', w = S, h = S) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/>${body}</svg>`);
const jpeg = (b: Buffer, q = 72) => sharp(b).jpeg({ quality: q }).toBuffer();
const A = (r: { rgba: Buffer | Uint8ClampedArray; width: number }, x: number, y: number) => { const o = (y * r.width + x) * 4; return [...r.rgba.subarray(o, o + 4)]; };
const lum = (p: number[]) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];

// Celular PRETO com halo claro de 2 px em volta (reflexo / compressão) e um cabo de 2 px saindo de baixo.
const blackPhone = '<rect x="158" y="58" width="188" height="356" rx="36" fill="none" stroke="#c4c4c8" stroke-width="3"/>' +
  '<rect x="160" y="60" width="184" height="352" rx="34" fill="#141416"/><rect x="251" y="412" width="2" height="80" fill="#141416"/>';

/** Pixels "claros" (halo) encostados no lado de fora do produto, numa linha horizontal. */
function haloRow(r: any, y: number) {
  let light = 0;
  for (let x = 140; x < 175; x++) { const p = A(r, x, y); if (p[3] > 40 && lum(p) > 110) light++; }
  return light;
}

test('opções neutras = mesmo resultado de antes; padrão aceito pelo servidor', async () => {
  assert.deepEqual(cutoutOptions.parse({}), DEFAULT_OPTIONS);
  const img = await jpeg(svg(blackPhone));
  const a = await removeUniformBackground(img, {}), b = await removeUniformBackground(img, { shrink: 0, smooth: 0, decontam: 0, specks: 0, paint: null });
  assert.ok(a.rgba.equals(b.rgba));
});

test('remover contorno tira o halo claro e preserva o cabo fino', async () => {
  const img = await jpeg(svg(blackPhone));
  const base = await removeUniformBackground(img, { feather: 0 });
  assert.ok(haloRow(base, 250) >= 2, 'a foto de teste deveria ter halo: ' + haloRow(base, 250));
  const cut = await removeUniformBackground(img, { feather: 0, shrink: 4 });
  assert.equal(haloRow(cut, 250), 0, 'halo deveria sair');
  assert.ok(A(cut, 252, 250)[3] === 255, 'corpo continua opaco');
  // Cabo de 2 px: fino demais para a "abertura" de raio 4 → não é tocado.
  const cable = [440, 460, 480].map(y => Math.max(A(cut, 251, y)[3], A(cut, 252, y)[3]));
  assert.ok(cable.every(a => a > 200), 'cabo fino preservado: ' + cable);
});

test('remover contorno é progressivo (px) e acompanha a resolução na prévia reduzida', async () => {
  const img = await jpeg(svg('<rect x="150" y="150" width="204" height="204" fill="#202022"/>'));
  const edgeAt = (r: any) => { for (let x = 140; x < 200; x++) if (A(r, x, 252)[3] > 127) return x; return -1; };
  const e0 = edgeAt(await removeUniformBackground(img, { feather: 0 }));
  const e2 = edgeAt(await removeUniformBackground(img, { feather: 0, shrink: 2 }));
  const e4 = edgeAt(await removeUniformBackground(img, { feather: 0, shrink: 4 }));
  assert.ok(e2 - e0 >= 1.5 && e2 - e0 <= 2.5, `2 px: ${e0}→${e2}`);
  assert.ok(e4 - e0 >= 3.5 && e4 - e0 <= 4.5, `4 px: ${e0}→${e4}`);
  // Mesma foto em resolução dobrada, prévia na metade: o recuo em px da prévia é a metade.
  const big = await jpeg(svg('<rect x="300" y="300" width="408" height="408" fill="#202022"/>', '#f2f2f2', 1008, 1008));
  const half = await removeUniformBackground(big, { feather: 0, shrink: 4 }, 504, 0.5);
  assert.ok(Math.abs(edgeAt(half) - e2) <= 1, 'prévia em 504 de uma foto 1008 recua 2 px: ' + edgeAt(half));
});

test('suavizar bordas só tira opacidade (sem halo novo), não desfoca o produto e não come detalhe fino', async () => {
  // Contorno em escada (serrilhado forte) + haste de 2 px.
  const stairs = Array.from({ length: 20 }, (_, i) => `<rect x="${150 + i * 6}" y="${150 + (i % 2) * 3}" width="6" height="200" fill="#1a3cff"/>`).join('') + '<rect x="380" y="200" width="2" height="120" fill="#1a3cff"/>';
  const img = svg(stairs);
  const a = await removeUniformBackground(img, { feather: 0 }), b = await removeUniformBackground(img, { feather: 0, smooth: 4 });
  let added = 0, changedInside = 0;
  for (let i = 0; i < a.rgba.length; i += 4) {
    if (b.rgba[i + 3] > a.rgba[i + 3]) added++;
    if (a.rgba[i + 3] === 255 && b.rgba[i + 3] === 255 && (a.rgba[i] !== b.rgba[i] || a.rgba[i + 2] !== b.rgba[i + 2])) changedInside++;
  }
  assert.equal(added, 0, 'nunca acrescenta opacidade'); assert.equal(changedInside, 0, 'cores internas iguais (nada desfocado)');
  // Dentes de 3 px do serrilhado ficam mais suaves (alguma transição parcial onde antes era seco).
  const top = Array.from({ length: 36 }, (_, i) => b.rgba[((152) * S + 150 + i) * 4 + 3]);
  assert.ok(top.some(v => v > 0 && v < 255), 'transição suave nos dentes: ' + top);
  assert.ok([220, 260, 300].every(y => Math.max(A(b, 380, y)[3], A(b, 381, y)[3]) > 200), 'haste fina preservada');
  assert.equal(A(b, 250, 250)[3], 255);
});

test('descontaminar bordas: franja clara do celular preto escurece; celular branco e cor do produto ficam', async () => {
  // Franja: anel cinza-claro opaco de 2 px colado no produto preto (o que sobra em fundo claro).
  const img = await jpeg(svg(blackPhone), 90);
  const off = await removeUniformBackground(img, { feather: 0 }), on = await removeUniformBackground(img, { feather: 0, decontam: 100 });
  const ringLum = (r: any) => { let s = 0, c = 0; for (let x = 150; x < 166; x++) { const p = A(r, x, 250); if (p[3] > 60) { s += lum(p); c++; } } return s / Math.max(1, c); };
  assert.ok(ringLum(on) < ringLum(off) - 25, `franja deveria escurecer: ${ringLum(off).toFixed(0)} → ${ringLum(on).toFixed(0)}`);
  assert.deepEqual(A(on, 252, 250), A(off, 252, 250), 'miolo intocado');
  // Celular BRANCO em fundo claro: a cor do produto não vira outra coisa (no máximo clareia um pouco).
  const white = svg('<rect x="162" y="62" width="180" height="380" rx="34" fill="#ffffff" stroke="#c9c9cc" stroke-width="3"/><rect x="176" y="80" width="152" height="344" rx="24" fill="#111"/>', '#efefef');
  const w0 = await removeUniformBackground(await jpeg(white), {}), w1 = await removeUniformBackground(await jpeg(white), { decontam: 100 });
  for (const x of [166, 168, 170]) { const p0 = A(w0, x, 250), p1 = A(w1, x, 250); assert.ok(Math.abs(lum(p1) - lum(p0)) <= 40 && p1[3] === p0[3], 'moldura branca: ' + p0 + ' → ' + p1); }
  // Produto vermelho: sem fundo parecido atrás, nada muda.
  const red = svg('<rect x="150" y="150" width="200" height="200" fill="#d0202a"/>');
  const r0 = await removeUniformBackground(red, {}), r1 = await removeUniformBackground(red, { decontam: 100 });
  let diff = 0; for (let i = 0; i < r0.rgba.length; i++) diff = Math.max(diff, Math.abs(r0.rgba[i] - r1.rgba[i]));
  assert.ok(diff <= 2, 'vermelho intocado: ' + diff);
});

test('resíduos isolados: sai poeira escura solta; segundo objeto e acessório ficam; desligado não remove nada', async () => {
  const dust = Array.from({ length: 12 }, (_, i) => `<rect x="${30 + i * 37}" y="${470 - (i % 3) * 8}" width="3" height="3" fill="#333"/>`).join('');
  const img = svg(dust + '<rect x="80" y="80" width="200" height="300" rx="20" fill="#222"/><rect x="320" y="200" width="110" height="110" rx="12" fill="#2a2a2e"/><circle cx="380" cy="120" r="9" fill="#333"/>');
  const base = await cutoutBase(img, {});
  const none = R.findSpecks(base.cover, base.width, base.height, 0); assert.equal(none.count, 0);
  const sp = R.findSpecks(base.cover, base.width, base.height, 2);
  assert.equal(sp.count, 12, 'só os 12 pontinhos: ' + sp.count);
  const r = await removeUniformBackground(img, { specks: 2 });
  assert.equal(A(r, 31, 471)[3], 0, 'poeira removida');
  assert.equal(A(r, 375, 255)[3], 255, 'segundo objeto fica');
  assert.equal(A(r, 380, 120)[3], 255, 'acessório redondo (≈250 px) fica no nível 2');
  assert.ok(sp.list.every((c: any) => c.area <= 16));
});

test('pincel: borracha apaga, restaurar traz a foto original; o traço ao vivo = o traço salvo', async () => {
  const img = await jpeg(svg('<rect x="150" y="150" width="204" height="204" fill="#202022"/><rect x="380" y="60" width="60" height="40" fill="#f6f6f6"/>'), 92);
  const stroke = { m: 'e' as const, r: 10, h: 0.6, p: [200, 252, 230, 252, 260, 262.5] };
  const restore = { m: 'r' as const, r: 12, h: 1, p: [410, 80] };
  const paint = { w: S, h: S, strokes: [stroke, restore] };
  const off = await removeUniformBackground(img, {}), on = await removeUniformBackground(img, { paint });
  assert.equal(A(on, 230, 252)[3], 0, 'apagado no centro do traço');
  assert.equal(A(on, 300, 300)[3], 255, 'fora do traço continua');
  assert.equal(A(off, 410, 80)[3], 0, 'sem o pincel essa área era fundo');
  const pr = A(on, 410, 80); assert.equal(pr[3], 255); assert.ok(lum(pr) > 230, 'restaurou a cor da foto: ' + pr);

  // Ao vivo (ponto a ponto, como o painel faz) e em lote (servidor) geram exatamente as mesmas camadas.
  const live = R.layers(S, S), batch = R.paint(R.layers(S, S), paint);
  for (const s of paint.strokes) { const add = R.walker(live, s, 1); for (let i = 0; i < s.p.length; i += 2) add(s.p[i], s.p[i + 1]); }
  assert.ok(Buffer.from(live.E).equals(Buffer.from(batch.E)) && Buffer.from(live.R).equals(Buffer.from(batch.R)));
  // Coordenadas na resolução da foto: numa prévia com metade do tamanho, o traço cai no mesmo lugar.
  const half = R.paint(R.layers(S / 2, S / 2), paint);
  assert.equal(half.E[126 * (S / 2) + 115], 255);
});

test('o navegador, com o pacote da base, chega ao MESMO arquivo que o servidor salva', async () => {
  const img = await jpeg(svg(blackPhone));
  const opts = { tolerance: null, feather: 1, holes: false, shrink: 1.5, smooth: 1, decontam: 60, specks: 1, paint: { w: S, h: S, strokes: [{ m: 'e' as const, r: 8, h: 0.5, p: [100, 100, 300, 120] }] } };
  const pkg = await cutoutPackage(img, opts);
  assert.equal(pkg.width, S); assert.match(pkg.photo, /^data:image\/webp;base64,/); assert.match(pkg.cover, /^data:image\/png;base64,/);
  // Cobertura chega sem perdas (PNG): igual à do servidor.
  const cover = await sharp(Buffer.from(pkg.cover.split(',')[1], 'base64')).extractChannel(0).raw().toBuffer();
  const base = await cutoutBase(img, opts);
  assert.ok(Buffer.from(base.cover).equals(cover));
  // Com a mesma foto, o refinamento + pincel do navegador = o arquivo final.
  const auto = R.refine(base.px, cover, S, S, pkg.bg, opts, 1);
  const browser = R.compose(auto.rgba, base.px, R.paint(R.layers(S, S), opts.paint), new Uint8ClampedArray(S * S * 4));
  const fin = await renderCutout(img, opts);
  const file = await sharp(fin.png).ensureAlpha().raw().toBuffer();
  assert.ok(Buffer.from(browser.buffer).equals(file), 'prévia e arquivo final idênticos');
  // A foto enviada ao painel é leve (WebP) e do mesmo tamanho.
  const pm = await sharp(Buffer.from(pkg.photo.split(',')[1], 'base64')).metadata();
  assert.equal(pm.width, S); assert.equal(pm.height, S);
});

test('exportação WebP mantém transparência real (sem fundo de teste embutido)', async () => {
  const { processImage } = await import('../lib/storage');
  const f = await renderCutout(await jpeg(svg(blackPhone)), { shrink: 1, decontam: 50 });
  const webp = await processImage(f.png);
  const m = await sharp(webp.body ?? webp).metadata().catch(() => null) as any;
  if (m) assert.equal(m.hasAlpha, true);
  const raw = await sharp(f.png).raw().toBuffer();
  assert.equal(raw[3], 0, 'canto transparente, não preto nem xadrez');
});

test('opções avançadas inválidas são recusadas', () => {
  assert.throws(() => cutoutOptions.parse({ shrink: 6 }));
  assert.throws(() => cutoutOptions.parse({ shrink: 1.3 }));
  assert.throws(() => cutoutOptions.parse({ decontam: 101 }));
  assert.throws(() => cutoutOptions.parse({ specks: 9 }));
  assert.throws(() => cutoutOptions.parse({ paint: { w: 10, h: 10, strokes: [{ m: 'x', r: 2, h: 1, p: [1, 1] }] } }));
  assert.throws(() => cutoutOptions.parse({ paint: { w: 10, h: 10, strokes: [{ m: 'e', r: 2, h: 1, p: [1, 1, 2] }] } }), 'ímpar');
  assert.throws(() => cutoutOptions.parse({ paint: { w: 10, h: 10, strokes: [{ m: 'e', r: 900, h: 1, p: [1, 1] }] } }), 'raio');
  const many = { w: 10, h: 10, strokes: Array.from({ length: 20 }, () => ({ m: 'e', r: 2, h: 1, p: Array(8000).fill(1) })) };
  assert.throws(() => cutoutOptions.parse({ paint: many }), 'pontos demais');
  assert.equal(R.validPaint(many), false); assert.equal(R.validPaint(null), true);
});

test('desempenho: foto de 1600 px com tudo ligado em tempo razoável', async () => {
  const big = await jpeg(svg(blackPhone.replace(/(\d+)/g, m => String(Math.round(+m * 3.17))), '#f2f2f2', 1600, 1600));
  const t = Date.now();
  await renderCutout(big, { shrink: 2, smooth: 2, decontam: 80, specks: 2 });
  const ms = Date.now() - t;
  assert.ok(ms < 6000, 'demorou ' + ms + ' ms');
});

test('descontaminar não pinta detalhe colorido que não é mistura com o fundo', async () => {
  // Anel vermelho de 2 px em volta de um produto preto, em fundo claro: não é franja do fundo.
  const img = svg('<rect x="148" y="148" width="208" height="208" fill="#d0202a"/><rect x="150" y="150" width="204" height="204" fill="#141416"/>');
  const r0 = await removeUniformBackground(img, { feather: 0 }), r1 = await removeUniformBackground(img, { feather: 0, decontam: 100 });
  for (const x of [148, 149]) { const a = A(r0, x, 250), b = A(r1, x, 250); assert.ok(Math.abs(a[0] - b[0]) <= 3 && Math.abs(a[1] - b[1]) <= 3, 'vermelho mantido: ' + a + ' → ' + b); }
});
