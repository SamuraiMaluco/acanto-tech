// Remoção de fundo uniforme (lib/bg-removal.ts): só some o que tem a cor do fundo E está ligado à borda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const { removeUniformBackground, previewCutout, renderCutout, oneAtATime, BusyError, cutoutOptions } = await import('../lib/bg-removal');

const S = 504; // tamanho das fotos atuais da loja
const svg = (body: string, bg = '#efefef', w = S, h = S) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/>${body}</svg>`);
const jpeg = (b: Buffer) => sharp(b).jpeg({ quality: 82 }).toBuffer();
const webp = (b: Buffer) => sharp(b).webp({ quality: 84 }).toBuffer();
const at = (r: { rgba: Buffer; width: number }, x: number, y: number) => { const o = (y * r.width + x) * 4; return [...r.rgba.subarray(o, o + 4)]; };

// Celular BRANCO sobre cinza muito claro: corpo #ffffff, contorno cinza, tela preta. O pior caso pedido.
const whitePhone = `<rect x="162" y="62" width="180" height="380" rx="34" fill="#ffffff" stroke="#c9c9cc" stroke-width="3"/><rect x="176" y="80" width="152" height="344" rx="24" fill="#111"/>`;

test('celular branco em fundo cinza claro (JPEG 504×504): fundo some, produto inteiro fica', async () => {
  const r = await removeUniformBackground(await jpeg(svg(whitePhone)));
  assert.equal(r.width, 504);
  assert.equal(at(r, 10, 10)[3], 0, 'canto deveria ficar transparente');
  assert.equal(at(r, 80, 250)[3], 0, 'fundo ao lado do produto deveria ficar transparente');
  // Moldura branca do aparelho (mesma "família" de cor do fundo) continua opaca e branca.
  const frame = at(r, 168, 250); assert.ok(frame[3] > 240, 'moldura branca não pode sumir: ' + frame); assert.ok(frame[0] > 240);
  assert.ok(at(r, 252, 250)[3] === 255, 'tela opaca');
  assert.equal(r.stats.quality, 'boa', r.stats.notes.join(' '));
  assert.match(r.stats.background, /^#e[d-f]e[d-f]e[d-f]$/);
});

test('produto prateado parecido com o fundo não é apagado porque não está ligado à borda', async () => {
  // Prata #dcdce0 sobre #efefef, só ~17 tons de diferença; sem contorno escuro.
  const r = await removeUniformBackground(await webp(svg('<rect x="140" y="140" width="224" height="224" rx="40" fill="#dcdce0"/>')));
  assert.equal(at(r, 252, 252)[3], 255, 'centro do produto prata opaco');
  assert.equal(at(r, 60, 60)[3], 0);
  assert.ok(r.stats.tolerance < 17, 'tolerância sugerida abaixo da diferença prata × fundo: ' + r.stats.tolerance);
});

test('não remove todos os pixels da cor do fundo: área interna fechada fica, a não ser com "vãos internos"', async () => {
  // Aro escuro com miolo exatamente da cor do fundo.
  const ring = svg('<circle cx="252" cy="252" r="160" fill="#333"/><circle cx="252" cy="252" r="90" fill="#efefef"/>');
  const keep = await removeUniformBackground(ring, { holes: false });
  assert.equal(at(keep, 252, 252)[3], 255, 'miolo preservado por padrão');
  const holes = await removeUniformBackground(ring, { holes: true });
  assert.equal(at(holes, 252, 252)[3], 0, 'miolo removido com a opção ligada');
  assert.equal(at(holes, 252, 252 - 125)[3], 255, 'o aro continua');
});

test('tolerância maior avança sobre cores próximas; menor preserva', async () => {
  const img = svg('<rect x="150" y="150" width="200" height="200" fill="#e0e0e0"/>'); // 15 tons do fundo
  assert.equal(at(await removeUniformBackground(img, { tolerance: 8 }), 250, 250)[3], 255);
  assert.equal(at(await removeUniformBackground(img, { tolerance: 30 }), 250, 250)[3], 0);
});

test('suavização deixa a borda gradual e sem halo do fundo', async () => {
  const r = await removeUniformBackground(svg('<rect x="150" y="150" width="200" height="200" fill="#1a3cff"/>'), { feather: 2 });
  const row = [146, 148, 150, 152, 154, 158].map(x => at(r, x, 250)[3]);
  assert.equal(row[0], 0); assert.equal(row[5], 255);
  assert.ok(row.some(a => a > 0 && a < 255), 'deveria haver transição: ' + row);
  // Pixel semitransparente da borda não carrega o cinza do fundo (descontaminado: continua azul).
  const semi = [150, 151, 152, 153].map(x => at(r, x, 250)).find(p => p[3] > 0 && p[3] < 255);
  if (semi) assert.ok(semi[2] > semi[0] + 60, 'borda deveria ser azul, não cinza: ' + semi);
});

test('fundo em degradê ou cenário é avaliado como ruim', async () => {
  const grad = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="504" height="504"><defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="#7a5230"/><stop offset="1" stop-color="#1d2a3a"/></linearGradient></defs><rect width="504" height="504" fill="url(#g)"/><rect x="180" y="120" width="140" height="260" rx="20" fill="#eee"/></svg>`);
  const r = await removeUniformBackground(await jpeg(grad));
  assert.equal(r.stats.quality, 'ruim');
  assert.ok(r.stats.notes.length > 0);
});

test('produto encostado na borda gera aviso', async () => {
  const r = await removeUniformBackground(svg('<rect x="150" y="200" width="204" height="304" fill="#333"/>'));
  assert.equal(at(r, 250, 503)[3], 255, 'parte que toca a borda fica');
  assert.equal(r.stats.quality, 'atencao');
});

test('foto já recortada é recusada com mensagem clara', async () => {
  const cut = await sharp({ create: { width: 200, height: 200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: svg('', '#333', 100, 100), left: 50, top: 50 }]).png().toBuffer();
  await assert.rejects(removeUniformBackground(cut), /já tem fundo transparente/);
});

test('prévia sai leve (≤ 640 px) e o resultado final em resolução cheia, ambos com alpha', async () => {
  const big = await jpeg(svg(whitePhone.replace(/(\d+)/g, (m) => String(+m * 2)), '#efefef', 1200, 1200));
  const p = await previewCutout(big, {});
  assert.match(p.image, /^data:image\/webp;base64,/);
  const pm = await sharp(Buffer.from(p.image.split(',')[1], 'base64')).metadata();
  assert.ok(Math.max(pm.width!, pm.height!) <= 640 && pm.hasAlpha);
  const f = await renderCutout(big, {});
  const fm = await sharp(f.png).metadata();
  assert.equal(fm.width, 1200); assert.equal(fm.hasAlpha, true);
});

test('opções inválidas são recusadas', () => {
  assert.throws(() => cutoutOptions.parse({ tolerance: 500 }));
  assert.throws(() => cutoutOptions.parse({ feather: -1 }));
  assert.throws(() => cutoutOptions.parse({ extra: 1 }));
});

test('limite de processamento: um por vez e fila curta', async () => {
  let active = 0, peak = 0;
  const job = () => oneAtATime(async () => { active++; peak = Math.max(peak, active); await new Promise(r => setTimeout(r, 30)); active--; return 1; });
  const a = job(), b = job(), c = job();
  await assert.rejects(c, (e: any) => e instanceof BusyError);
  assert.deepEqual(await Promise.all([a, b]), [1, 1]);
  assert.equal(peak, 1);
});

test('cenário com degradê radial (bordas uniformes, centro diferente) é avaliado como ruim', async () => {
  const scene = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="504" height="504"><defs><radialGradient id="v" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#8a6a4a"/><stop offset="1" stop-color="#22303f"/></radialGradient></defs><rect width="504" height="504" fill="url(#v)"/><rect x="150" y="110" width="204" height="284" rx="26" fill="#f4f4f4" stroke="#999" stroke-width="3"/></svg>`);
  const r = await removeUniformBackground(await jpeg(scene));
  assert.equal(r.stats.quality, 'ruim', JSON.stringify(r.stats));
});

test('poeira de compressão no fundo sai; detalhe pequeno do produto (cor diferente) fica', async () => {
  // Pontinhos 10 tons acima do fundo espalhados (ruído) + um parafuso escuro 4×4 solto, perto do produto.
  const dots = Array.from({ length: 60 }, (_, i) => `<rect x="${20 + (i * 37) % 460}" y="${20 + (i * 53) % 120}" width="2" height="2" fill="#f9f9f9"/>`).join('');
  const r = await removeUniformBackground(svg(dots + '<rect x="150" y="200" width="200" height="200" fill="#333"/><rect x="250" y="440" width="4" height="4" fill="#222"/>'), { tolerance: 8, feather: 0 });
  const left = Array.from({ length: 60 }, (_, i) => at(r, 21 + (i * 37) % 460, 21 + (i * 53) % 120)[3]).filter(a => a > 0).length;
  assert.equal(left, 0, 'nenhum pontinho de ruído deveria sobrar');
  assert.equal(at(r, 251, 441)[3], 255, 'detalhe escuro solto continua');
});

test('produto branco sem contorno em fundo cinza claro: o miolo branco continua opaco', async () => {
  const r = await removeUniformBackground(await jpeg(svg('<rect x="150" y="100" width="204" height="304" rx="30" fill="#ffffff"/>', '#ececec')));
  assert.equal(at(r, 252, 252)[3], 255);
  assert.equal(at(r, 30, 30)[3], 0);
  assert.notEqual(r.stats.quality, 'ruim');
});
