// Pipeline de fotos (lib/storage.ts › processImage): transparência preservada, sem JPEG e sem fundo sólido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const { processImage } = await import('../lib/storage');

// "Produto recortado": retângulo arredondado com degradê, centralizado numa tela transparente grande.
const svg = (w: number, h: number) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#f7d046"/><stop offset="1" stop-color="#3a3a40"/></linearGradient></defs><rect x="${w * .3}" y="${h * .1}" width="${w * .4}" height="${h * .8}" rx="60" fill="url(#g)"/></svg>`);
const corner = async (b: Buffer) => [...await sharp(b).ensureAlpha().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer()];

test('WebP com transparência continua WebP com alpha, sem fundo aplicado', async () => {
  const input = await sharp(svg(1200, 1200)).webp({ quality: 90 }).toBuffer();
  const r = await processImage(input);
  const m = await sharp(r.body).metadata();
  assert.equal(m.format, 'webp'); assert.equal(m.hasAlpha, true); assert.equal(r.alpha, true);
  assert.equal((await corner(r.body))[3], 0, 'canto deveria continuar transparente');
  assert.equal((await sharp(r.body).stats()).isOpaque, false);
});

test('PNG recortado vira WebP transparente e tem as margens vazias aparadas', async () => {
  const r = await processImage(await sharp(svg(1200, 1200)).png().toBuffer());
  assert.equal(r.alpha, true);
  // O produto ocupa 40% × 80% da tela: depois de aparar, a imagem fica ~480 × 960.
  assert.ok(r.width < 520 && r.height < 1000 && r.height > 900, `${r.width}x${r.height}`);
});

test('foto sem transparência continua opaca, em WebP, sem canal alpha', async () => {
  const solid = await sharp(svg(900, 900)).flatten({ background: '#e9dcc6' }).webp().toBuffer();
  const r = await processImage(solid);
  const m = await sharp(r.body).metadata();
  assert.equal(m.format, 'webp'); assert.equal(m.hasAlpha, false); assert.equal(r.alpha, false);
  assert.equal(r.width, 900, 'foto opaca não é aparada');
  const [cr, cg, cb] = await corner(r.body);
  assert.ok(Math.abs(cr - 0xe9) < 6 && Math.abs(cg - 0xdc) < 6 && Math.abs(cb - 0xc6) < 6, 'fundo original preservado');
});

test('JPEG e PNG opaco com canal alpha vazio viram WebP opaco', async () => {
  const jpg = await sharp(svg(800, 600)).flatten({ background: '#ffffff' }).jpeg().toBuffer();
  assert.equal((await sharp((await processImage(jpg)).body).metadata()).format, 'webp');
  const png = await sharp(svg(800, 600)).flatten({ background: '#ffffff' }).ensureAlpha().png().toBuffer();
  const r = await processImage(png);
  assert.equal(r.alpha, false); assert.equal((await sharp(r.body).metadata()).hasAlpha, false);
});

test('reduz para no máximo 1600 px sem ampliar imagens pequenas', async () => {
  const big = await processImage(await sharp(svg(3000, 2000)).flatten({ background: '#000' }).webp().toBuffer());
  assert.equal(Math.max(big.width, big.height), 1600);
  const small = await processImage(await sharp(svg(300, 300)).flatten({ background: '#000' }).webp().toBuffer());
  assert.equal(small.width, 300);
});

test('rejeita formatos fora da lista e WebP animado', async () => {
  await assert.rejects(processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')), /Imagem inválida/);
  const gif = await sharp(svg(64, 64)).gif().toBuffer();
  await assert.rejects(processImage(gif), /Imagem inválida/);
  const frame = (c: string) => sharp({ create: { width: 16, height: 16, channels: 4, background: c } }).png().toBuffer();
  const anim = await sharp([await frame('#f00'), await frame('#00f')], { join: { animated: true } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
  await assert.rejects(processImage(anim), /Imagem inválida/);
});
