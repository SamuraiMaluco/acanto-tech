import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as server from '../lib/pricing';
const client = createRequire(import.meta.url)('../public/js/pricing.js');

const phone = { id: 'iphone-17', priceCents: 500000, options: [{ values: [['128GB', 0], ['256GB', 80000], ['512GB', 200000]] as [string, number][] }, { values: [['Lacrado', 0], ['Seminovo', -100000]] as [string, number][] }] };
const promo = (id: string, items: any[], startsAt: string | null = null, name = id, badge = '') => ({ id, name, badge, startsAt, items });

test('sem promoção vale o preço normal da configuração', () => {
  assert.deepEqual(server.finalPrice(phone, [1, 0], []), { regular: 580000, total: 580000, promo: null });
});
test('percentual, valor fixo e preço promocional', () => {
  assert.equal(server.finalPrice(phone, [0, 0], [promo('a', [{ productId: 'iphone-17', mode: 'percent', value: 10, variants: [] }])]).total, 450000);
  assert.equal(server.finalPrice(phone, [1, 0], [promo('b', [{ productId: 'iphone-17', mode: 'amount', value: 30000, variants: [] }])]).total, 550000);
  assert.equal(server.finalPrice(phone, [2, 0], [promo('c', [{ productId: 'iphone-17', mode: 'price', value: 450000, variants: [] }])]).total, 650000, 'preço promocional é a base; acréscimos somam por cima');
});
test('variantes participantes: só a configuração escolhida recebe o desconto', () => {
  const p = [promo('so512', [{ productId: 'iphone-17', mode: 'percent', value: 20, variants: ['0:2'] }])];
  assert.equal(server.finalPrice(phone, [2, 0], p).total, 560000);
  assert.equal(server.finalPrice(phone, [1, 0], p).total, 580000);
  const q = [promo('seminovo256', [{ productId: 'iphone-17', mode: 'amount', value: 50000, variants: ['0:1', '1:1'] }])];
  assert.equal(server.finalPrice(phone, [1, 1], q).total, 430000);
  assert.equal(server.finalPrice(phone, [1, 0], q).total, 580000, 'todas as condições de grupos diferentes precisam bater');
});
test('sobreposição: não acumula; vence o menor preço; selo do vencedor; empate → a mais recente', () => {
  const ps = [promo('natal', [{ productId: 'iphone-17', mode: 'percent', value: 10, variants: [] }], '2026-12-01T00:00:00.000Z', 'Natal', 'Natal'),
              promo('queima', [{ productId: 'iphone-17', mode: 'amount', value: 60000, variants: [] }], '2026-11-01T00:00:00.000Z', 'Queima', 'Queima')];
  const r = server.finalPrice(phone, [0, 0], ps);
  assert.equal(r.total, 440000); assert.equal(r.promo?.badge, 'Queima');
  const tie = [promo('x', [{ productId: 'iphone-17', mode: 'amount', value: 50000, variants: [] }], '2026-11-01T00:00:00.000Z', 'X'), promo('y', [{ productId: 'iphone-17', mode: 'percent', value: 10, variants: [] }], '2026-11-05T00:00:00.000Z', 'Y')];
  assert.equal(server.finalPrice(phone, [0, 0], tie).promo?.id, 'y');
});
test('preço nunca fica acima do normal nem abaixo de 1 centavo; bloco antigo continua valendo', () => {
  assert.equal(server.finalPrice(phone, [0, 0], [promo('alto', [{ productId: 'iphone-17', mode: 'price', value: 900000, variants: [] }])]).total, 500000);
  assert.equal(server.finalPrice(phone, [0, 1], [promo('z', [{ productId: 'iphone-17', mode: 'amount', value: 99999999, variants: [] }])]).total, 1);
  assert.equal(server.finalPrice(phone, [1, 0], [], 400000).total, 480000);
});
test('paridade servidor × navegador em 2.000 casos aleatórios', () => {
  let seed = 7; const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let k = 0; k < 2000; k++) {
    const opts = [rnd(3), rnd(2)], modes = ['percent', 'amount', 'price'] as const;
    const ps = Array.from({ length: rnd(4) }, (_, i) => promo('p' + i, [{ productId: 'iphone-17', mode: modes[rnd(3)], value: 1 + rnd(90) * (rnd(2) ? 1 : 7000), variants: rnd(2) ? [] : ['0:' + rnd(3)] }], rnd(2) ? null : '2026-11-0' + (1 + rnd(9)) + 'T00:00:00.000Z', 'N' + rnd(5), 'B' + i));
    const legacy = rnd(3) ? undefined : 300000 + rnd(300000);
    assert.deepEqual(client.finalPrice(phone, opts, ps, legacy), server.finalPrice(phone, opts, ps, legacy));
  }
});
