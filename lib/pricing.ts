// Regras de preço promocional (servidor). Espelhadas em public/js/pricing.js; o teste
// tests/pricing.test.mts garante que as duas versões dão o mesmo resultado.
//
// Regras de sobreposição (documentadas para o dono no painel):
// 1. Promoções NÃO se somam: para cada configuração (produto + opções escolhidas) vale o MENOR preço final
//    entre o preço normal, cada promoção ativa que se aplica e os descontos de blocos antigos.
// 2. Empate: vence a promoção que começou por último (depois, a de nome em ordem alfabética).
// 3. O selo exibido é o da promoção vencedora.
// 4. Promoção fora do período (ou despublicada) simplesmente deixa de participar: o preço normal volta sozinho.
// 5. Ofertas são de três origens (desconto do produto, desconto da prateleira, promoção) e seguem as MESMAS regras:
//    nunca se somam; vale a melhor para a configuração e a forma de pagamento escolhidas.
// 6. Oferta com condição de pagamento (ex.: "no Pix") só vale quando essa forma é a escolhida. Sem escolha ("a definir"),
//    o preço principal considera só ofertas sem condição; as condicionais aparecem à parte ("ou R$ X no Pix").
//    Condição personalizada ("custom") nunca entra no preço calculado: é informada e o vendedor confirma.

export type PromoItem = { productId: string; mode: 'percent' | 'amount' | 'price'; value: number; variants: string[] };
export type ActivePromo = { id: string; name: string; badge: string; startsAt: string | null; items: PromoItem[]; condition?: string };
type Option = { values: [string, number][] };
type Product = { id: string; priceCents: number; options: Option[] };

export function configTotal(p: Product, opts: number[], base = p.priceCents) {
  return p.options.reduce((sum, o, i) => sum + (o.values[opts[i] ?? 0]?.[1] ?? 0), base);
}

export function variantMatches(variants: string[], opts: number[]) {
  if (!variants.length) return true;
  const groups = new Map<number, Set<number>>();
  for (const v of variants) { const [g, x] = v.split(':').map(Number); if (!groups.has(g)) groups.set(g, new Set()); groups.get(g)!.add(x); }
  for (const [g, allowed] of groups) if (!allowed.has(opts[g] ?? 0)) return false;
  return true;
}

export function promoTotal(p: Product, opts: number[], item: PromoItem) {
  const full = configTotal(p, opts);
  if (item.mode === 'price') return Math.max(1, Math.min(full, configTotal(p, opts, item.value)));
  if (item.mode === 'percent') return Math.max(1, Math.round(full * (100 - item.value) / 100));
  return Math.max(1, full - item.value);
}

/** Preço final de uma configuração. legacyBase = preço base promocional vindo dos blocos antigos (ou undefined).
 *  payment = forma de pagamento escolhida (id); sem ela, só ofertas sem condição participam. */
export function finalPrice(p: Product, opts: number[], promos: ActivePromo[], legacyBase?: number, payment?: string) {
  const regular = configTotal(p, opts);
  let best = { total: regular, promo: null as null | { id: string; name: string; badge: string } , startsAt: '' };
  if (legacyBase !== undefined && legacyBase < p.priceCents) {
    const t = configTotal(p, opts, legacyBase);
    if (t < best.total) best = { total: t, promo: null, startsAt: '' };
  }
  for (const pr of promos) {
    if (pr.condition && pr.condition !== payment) continue;
    const item = pr.items.find(i => i.productId === p.id);
    if (!item || !variantMatches(item.variants, opts)) continue;
    const t = promoTotal(p, opts, item), s = pr.startsAt || '';
    if (t < best.total || (t === best.total && best.promo && (s > best.startsAt || (s === best.startsAt && pr.name < best.promo.name)))) best = { total: t, promo: { id: pr.id, name: pr.name, badge: pr.badge }, startsAt: s };
  }
  return { regular, total: best.total, promo: best.promo };
}

/** Preço sem condição + melhor preço em cada condição de pagamento que fica abaixo dele (para exibir "ou R$ X no Pix"). */
export function priceOptions(p: Product, opts: number[], promos: ActivePromo[], legacyBase?: number) {
  const base = finalPrice(p, opts, promos, legacyBase);
  const conds = [...new Set(promos.map(x => x.condition || '').filter(c => c && c !== 'custom'))].sort();
  const conditional: { condition: string; total: number; promo: { id: string; name: string; badge: string } }[] = [];
  for (const c of conds) { const r = finalPrice(p, opts, promos, legacyBase, c); if (r.total < base.total && r.promo) conditional.push({ condition: c, total: r.total, promo: r.promo }); }
  conditional.sort((a, b) => a.total - b.total || (a.condition < b.condition ? -1 : 1));
  return { regular: base.regular, total: base.total, promo: base.promo, conditional };
}
