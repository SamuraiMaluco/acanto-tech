// Fundo das fotos na página do produto: regra geral (herdar/global), fundo da página e fundo por produto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productPageSchema } from '../lib/site-schema';
import { settingsSchema, publicSettings } from '../lib/commerce';

test('padrões e validação: só estilos e cores #rrggbb conhecidos, produto não repete', () => {
  assert.deepEqual(productPageSchema.parse({}), { mode: 'inherit', stage: null, items: [] });
  const v = productPageSchema.parse({ mode: 'global', stage: { style: 'light' }, items: [{ id: 'iphone-17', stage: { style: 'gradient', c1: '#111111', c2: '#000000' }, always: true }] });
  assert.equal(v.items[0].always, true); assert.equal(v.stage!.c1, '#2a2a30');
  assert.ok(!productPageSchema.safeParse({ mode: 'shelf' }).success);
  assert.ok(!productPageSchema.safeParse({ stage: { style: 'light', c1: 'red;x' } }).success);
  assert.ok(!productPageSchema.safeParse({ items: [{ id: 'a', stage: { style: 'glow' } }, { id: 'a', stage: { style: 'light' } }] }).success);
  assert.ok(!productPageSchema.safeParse({ items: [{ id: '../x', stage: { style: 'glow' } }] }).success);
  assert.ok(!productPageSchema.safeParse({ stage: { style: 'glow', css: 'x' } }).success, 'campo extra recusado');
});

test('configuração da loja: opcional (sem ela, nada muda) e publicada para a loja', () => {
  const s = settingsSchema.parse({});
  assert.equal((s as any).productPage, null);
  const withPP = settingsSchema.parse({ productPage: { mode: 'global', stage: { style: 'glow' } } });
  assert.equal((publicSettings(withPP as any) as any).productPage.mode, 'global');
});
