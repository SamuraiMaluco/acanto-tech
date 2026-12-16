// Regras comerciais centralizadas: configurações da loja, visibilidade de preços, ofertas (produto, prateleira,
// promoção), prateleiras automáticas e a mensagem de pré-venda do WhatsApp. Tudo que decide preço passa por aqui
// e por lib/pricing.ts; o navegador só repete o cálculo para exibir (public/js/pricing.js).
import { z } from 'zod';
import { db } from './db';
import { decode, publicProduct, CATEGORY_TYPES } from './catalog';
import { inWindow, navItemSchema, heroSchema, HERO_DEFAULT, photoStageSchema, PHOTO_STAGE_DEFAULT, productPageSchema, footerSchema, identitySchema, type Section } from './site-schema';
import type { ActivePromo, PromoItem } from './pricing';
import { finalPrice } from './pricing';

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const text = (max: number) => z.string().trim().max(max);
const req = (max: number) => z.string().trim().min(1).max(max);

/* ---------------------------------------------------------------- configurações da loja */
// Valores iniciais = o que a loja já publicava (config.js): Pix e cartão, 18x, e os compromissos de "Sobre a loja".
export const DEFAULT_TERMS = [
  { id: 'nota-fiscal', label: 'Nota fiscal', text: 'Todo pedido sai com nota fiscal em seu nome.' },
  { id: 'garantia', label: 'Garantia', text: 'Lacrados com garantia do fabricante; seminovos com garantia da loja.' },
  { id: 'produto-conferido', label: 'Produto conferido', text: 'Você confere o produto e o estado dele antes de fechar a compra.' },
  { id: 'atendimento-humano', label: 'Atendimento humano', text: 'Você fala com uma pessoa de verdade no WhatsApp, do início ao pós-venda.' }
];
export const settingsSchema = z.object({
  headline: text(140).default('Seu próximo nível de tecnologia começa aqui.'),
  description: text(280).default('Tecnologia de várias marcas, lacrada e seminova, com nota fiscal, garantia e atendimento humano pelo WhatsApp.'),
  intro: z.object({ enabled: z.boolean().default(true) }).strict().default({ enabled: true }),
  motion: z.enum(['off', 'subtle', 'fluid', 'cinematic']).default('fluid'),
  // 'env' = segue SHOW_PRICES do servidor (comportamento anterior); 'public'/'private' = decisão do dono no painel.
  prices: z.enum(['env', 'public', 'private']).default('env'),
  priceLabel: text(30).default('no Pix'),
  payments: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,30}$/).refine(v => v !== 'custom' && v !== 'definir', 'Código reservado'), label: req(40) }).strict()).max(8).default([{ id: 'pix', label: 'Pix' }, { id: 'cartao', label: 'Cartão de crédito' }]),
  installments: z.object({ count: z.number().int().min(0).max(24).default(18), factor: z.number().min(1).max(3).default(1.187) }).strict().default({ count: 18, factor: 1.187 }),
  terms: z.array(z.object({ id: slug, label: req(60), text: text(240).default('') }).strict()).max(16).default(DEFAULT_TERMS),
  quickNav: z.object({ enabled: z.boolean().default(true), items: z.array(navItemSchema).max(16).default([]) }).strict().default({ enabled: true, items: [] }),
  hero: heroSchema.default(HERO_DEFAULT),
  photoStage: photoStageSchema.default(PHOTO_STAGE_DEFAULT),
  productPage: productPageSchema.nullable().default(null),
  identity: identitySchema.nullable().default(null),       // null = aparência original da loja
  identityPrev: identitySchema.nullable().default(null),   // identidade publicada antes da última ("restaurar a anterior")
  // Rodapé personalizado pelo dono; null = o rodapé de sempre (montado com os dados da loja).
  footer: footerSchema.nullable().default(null)
}).strict().superRefine((s, ctx) => {
  if (new Set(s.payments.map(p => p.id)).size !== s.payments.length) ctx.addIssue({ code: 'custom', message: 'Forma de pagamento repetida' });
  if (new Set(s.terms.map(t => t.id)).size !== s.terms.length) ctx.addIssue({ code: 'custom', message: 'Condição comercial repetida' });
});
export type Settings = z.infer<typeof settingsSchema>;
export const SETTINGS_KEY = 'store.settings';

export async function loadSettings(): Promise<Settings> {
  const row = await db.siteSetting.findUnique({ where: { key: SETTINGS_KEY } }).catch(() => null);
  let raw: unknown = {};
  try { raw = row ? JSON.parse(row.value) : {}; } catch { raw = {}; }
  const r = settingsSchema.safeParse(raw);
  return r.success ? r.data : settingsSchema.parse({});
}
/** Preços públicos na loja toda? O painel decide; 'env' mantém a variável SHOW_PRICES. */
export function pricesPublic(s: Settings, env: Record<string, string | undefined> = process.env) {
  return s.prices === 'public' || (s.prices === 'env' && env.SHOW_PRICES === 'true');
}
/** Versão pública das configurações (sem parcelamento quando os preços são privados). */
/** O que existe publicamente agora (para o topo não apontar para produto arquivado, promoção vencida etc.). */
export type PublicRefs = { products: Set<string>; sections: Set<string>; promotions: Set<string>; cats: Set<string>; brands: Set<string> };
const foldBrand = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** Slides do topo que podem aparecer agora: visíveis, dentro do agendamento e com o destino ainda público. */
export function liveHeroSlides(hero: Settings['hero'], refs: PublicRefs | null, now = Date.now()) {
  return hero.slides.filter(x => {
    if (x.hidden || !inWindow(x, now)) return false;
    if (!refs) return true;
    if (x.kind === 'product') return refs.products.has(x.ref);
    if (x.kind === 'shelf') return refs.sections.has(x.ref);
    if (x.kind === 'promotion') return refs.promotions.has(x.ref);
    if (x.kind === 'category') return refs.cats.has(x.ref);
    if (x.kind === 'brand') return refs.brands.has(foldBrand(x.ref));
    return true;
  }).map(x => (x.button?.link.kind === 'product' && refs && !refs.products.has(x.button.link.id) ? { ...x, button: null } : x));
}
export function publicSettings(s: Settings, show: boolean, refs: PublicRefs | null = null, now = Date.now()) {
  const hero = heroSchema.safeParse(s.hero).success ? s.hero : HERO_DEFAULT as Settings['hero'];
  return { headline: s.headline, description: s.description, intro: s.intro, motion: s.motion, photoStage: s.photoStage, productPage: s.productPage, identity: s.identity, priceLabel: s.priceLabel, payments: s.payments, installments: show ? s.installments : { count: 0, factor: 1 }, terms: s.terms, quickNav: { enabled: s.quickNav.enabled, items: s.quickNav.items.filter(i => inWindow(i)) },
    hero: { ...hero, slides: liveHeroSlides(hero, refs, now) }, footer: s.footer && footerSchema.safeParse(s.footer).success ? s.footer : null };
}

/* ---------------------------------------------------------------- prateleiras automáticas */
type PubProduct = { id: string; cat: string; brand: string; cond: string; available: boolean; publishedAt: string | null; position?: number };
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
/** Produtos de uma prateleira, na ordem: fixados primeiro, depois os automáticos. Sem os excluídos. Igual em public/js/sections.js. */
export function resolveShelf(c: any, products: PubProduct[], cats: { id: string; parentId?: string | null }[], now = Date.now()): string[] {
  const byId = new Map(products.map(p => [p.id, p]));
  const out: string[] = [], seen = new Set<string>(), skip = new Set<string>(c.exclude || []);
  const push = (id: string) => { if (!seen.has(id) && !skip.has(id) && byId.has(id)) { seen.add(id); out.push(id); } };
  (c.productIds || []).forEach(push);
  const f = c.feed || { mode: 'manual' };
  if (f.mode === 'auto') {
    const inCat = (cat: string) => !f.cat || cat === f.cat || cats.some(x => x.id === cat && x.parentId === f.cat);
    const limit = f.limit || 12;
    products.filter(p => inCat(p.cat) && (!f.brand || fold(p.brand) === fold(f.brand)) && (!f.cond || fold(p.cond).includes(fold(f.cond))) && (!f.onlyAvailable || p.available !== false) &&
      (!f.recentDays || (p.publishedAt && now - Date.parse(p.publishedAt) <= f.recentDays * 864e5)))
      .sort((a, b) => f.recentDays ? (Date.parse(b.publishedAt || '0') - Date.parse(a.publishedAt || '0')) : 0)
      .forEach(p => { if (out.length < limit + (c.productIds || []).length) push(p.id); });
  }
  return out.slice(0, 40);
}

/* ---------------------------------------------------------------- ofertas */
export type Offer = ActivePromo & { kind: 'product' | 'shelf' | 'promo'; accent: string; endsAt: string | null; conditionLabel: string; show: { badge: boolean; strike: boolean; saved: boolean; countdown: boolean } };
const SHOW_ALL = { badge: true, strike: true, saved: false, countdown: false };
function conditionLabel(cond: string, label: string, settings: Settings) {
  if (!cond) return '';
  if (cond === 'custom') return label;
  const p = settings.payments.find(x => x.id === cond);
  return p ? 'no ' + p.label : '';
}
/** Variantes participantes = todas menos as excluídas (lista positiva por grupo, como as promoções). */
function variantsWithout(options: { values: unknown[] }[], excluded: string[]): string[] | null {
  if (!excluded.length) return [];
  const out: string[] = [];
  for (let g = 0; g < options.length; g++) {
    const ex = excluded.filter(v => +v.split(':')[0] === g).map(v => +v.split(':')[1]);
    if (!ex.length) continue;
    const keep = options[g].values.map((_, i) => i).filter(i => !ex.includes(i));
    if (!keep.length) return null; // tudo excluído: produto fora
    keep.forEach(i => out.push(g + ':' + i));
  }
  return out;
}

/** Todas as ofertas válidas agora, a partir dos dados do banco. */
export function buildOffers(opts: { products: any[]; sections: { id: string; components: any[]; startsAt?: string | null; endsAt?: string | null }[]; promos: (ActivePromo & { accent?: string; endsAt?: string | null; countdown?: boolean })[]; settings: Settings; cats: { id: string; parentId?: string | null }[]; now?: number }): Offer[] {
  const now = opts.now ?? Date.now(), out: Offer[] = [];
  const valid = (cond: string) => !cond || cond === 'custom' || opts.settings.payments.some(p => p.id === cond);
  const pub = opts.products.map(p => ({ ...p, publishedAt: p.publishedAt ? new Date(p.publishedAt).toISOString() : null }));
  for (const raw of opts.products) {
    const p = decode(raw), d = p.extra.discount;
    if (!d || !d.enabled || d.value < 1 || !inWindow(d, now) || !valid(d.condition) || p.priceCents < 1) continue;
    out.push({ id: 'produto-' + p.id, kind: 'product', name: d.name || 'Oferta', badge: '', accent: '#f7d046', startsAt: d.startsAt, endsAt: d.endsAt, condition: d.condition, conditionLabel: conditionLabel(d.condition, d.conditionLabel, opts.settings), show: d.show, items: [{ productId: p.id, mode: d.mode, value: d.value, variants: d.variants }] });
  }
  for (const s of opts.sections) {
    if (!inWindow(s, now)) continue;
    for (const c of s.components) {
      if (c.type !== 'products' || !c.discount?.enabled || c.discount.value < 1 || !inWindow(c, now) || !inWindow(c.discount, now) || !valid(c.discount.condition)) continue;
      const d = c.discount, ids = resolveShelf(c, pub, opts.cats, now).filter(id => !(c.hidden || []).includes(id));
      const items: PromoItem[] = [];
      for (const id of ids) {
        if ((d.applyTo === 'listed' && !d.listed.includes(id)) || d.excludeProducts.includes(id)) continue;
        const prod = opts.products.find(p => p.id === id); if (!prod) continue;
        const v = decode(prod); if (v.priceCents < 1) continue;
        if (d.mode === 'amount' && d.value >= v.priceCents) continue; // nunca gera preço zero ou negativo
        const variants = variantsWithout(v.options, d.excludeVariants.filter((x: string) => x.startsWith(id + '|')).map((x: string) => x.split('|')[1]));
        if (variants === null) continue;
        items.push({ productId: id, mode: d.mode, value: d.value, variants });
      }
      if (items.length) out.push({ id: 'prateleira-' + s.id + '-' + c.id, kind: 'shelf', name: d.name || c.title || 'Oferta da prateleira', badge: '', accent: '#f7d046', startsAt: d.startsAt, endsAt: d.endsAt, condition: d.condition, conditionLabel: conditionLabel(d.condition, d.conditionLabel, opts.settings), show: d.show, items });
    }
  }
  for (const pr of opts.promos) out.push({ id: pr.id, kind: 'promo', name: pr.name, badge: pr.badge, accent: pr.accent || '#f7d046', startsAt: pr.startsAt, endsAt: pr.endsAt ?? null, condition: '', conditionLabel: '', show: { ...SHOW_ALL, countdown: !!pr.countdown }, items: pr.items });
  return out;
}

/** Ofertas para o navegador: sem valores de produtos com preço privado (só o percentual, que não revela preço). */
export function publicOffers(offers: Offer[], pricedIds: Set<string>) {
  return offers.map(o => ({ ...o, items: o.items.map(i => pricedIds.has(i.productId) || i.mode === 'percent' ? i : { ...i, value: 0 }) }));
}

/* ---------------------------------------------------------------- catálogo público */
export async function loadCommerce(now = Date.now()) {
  const { publicSections, activePromotions } = await import('./site');
  const [settings, categories, products, sections, promos] = await Promise.all([
    loadSettings(), db.category.findMany(), db.product.findMany({ where: { published: true, archivedAt: null }, orderBy: [{ position: 'asc' }, { id: 'asc' }] }), publicSections(now), activePromotions(now)
  ]);
  const show = pricesPublic(settings);
  const cats = (categories as any[]).map(c => ({ id: c.id, name: c.name, type: (CATEGORY_TYPES as readonly string[]).includes(c.type) ? c.type : 'other', short: c.short, parentId: c.parentId ?? null, position: c.position ?? 0 }));
  const offers = buildOffers({ products, sections: sections as any[], promos: promos as any, settings, cats, now });
  return { settings, show, cats, products, sections, promos, offers };
}

/* ---------------------------------------------------------------- mensagem de pré-venda */
const brl = (c: number) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const UNIT_SPECS = /^(estado|conserva|sa[uú]de da bateria|bateria|acess[oó]rios|garantia|edi[cç][aã]o)/i;
export type PurchaseInput = { id: string; color: number; opts: number[]; qty: number; payment: string; seen?: { total?: number | null; offer?: string | null } };
export type PurchaseResult =
  | { ok: true; lines: string[]; total: number | null; offer: string | null }
  | { ok: false; status: number; error: string; code: 'missing' | 'unavailable' | 'invalid' | 'changed'; total?: number | null; previous?: number | null; offer?: string | null; offerName?: string | null; alternatives?: { id: string; name: string }[] };

/** Revalida tudo no servidor e monta a mensagem. Nunca confia em preço vindo do navegador: "seen" só serve para avisar mudança. */
export function buildPurchase(input: PurchaseInput, ctx: { product: any | null; others: any[]; settings: Settings; show: boolean; offers: Offer[]; legacy?: number; catName: string; origin: string; storeName?: string }): PurchaseResult {
  const raw = ctx.product;
  if (!raw || !raw.published) return { ok: false, status: 404, code: 'missing', error: 'Este produto saiu do catálogo.' };
  const v = decode(raw);
  const alternatives = ctx.others.filter(o => o.id !== v.id && o.published && o.available && o.cat === v.cat).slice(0, 3).map(o => ({ id: o.id, name: o.name }));
  if (!v.available) return { ok: false, status: 409, code: 'unavailable', error: 'Este produto ficou indisponível.', alternatives };
  if (!Number.isInteger(input.color) || !v.colors[input.color] || !Array.isArray(input.opts) || input.opts.length > v.options.length || !Number.isInteger(input.qty) || input.qty < 1 || input.qty > 20) return { ok: false, status: 400, code: 'invalid', error: 'Seleção inválida' };
  const opts = v.options.map((_: any, i: number) => input.opts[i] ?? 0);
  if (opts.some((n: number, i: number) => !Number.isInteger(n) || !v.options[i].values[n])) return { ok: false, status: 400, code: 'invalid', error: 'Seleção inválida' };
  if (v.extra.colorsOut.includes(input.color) || opts.some((n: number, i: number) => (v.options[i].soldOut || []).includes(n))) return { ok: false, status: 409, code: 'unavailable', error: 'A opção escolhida esgotou. Escolha outra.', alternatives };
  const payment = input.payment && input.payment !== 'definir' ? input.payment : '';
  if (payment && !ctx.settings.payments.some(p => p.id === payment)) return { ok: false, status: 400, code: 'invalid', error: 'Forma de pagamento inválida' };
  const priced = ctx.show && v.priceVisibility !== 'consult' && v.priceCents > 0;
  const r = finalPrice(v, opts, ctx.offers, ctx.legacy, payment || undefined);
  const offer = r.promo ? ctx.offers.find(o => o.id === r.promo!.id) || null : null;
  const total = priced ? r.total * input.qty : null;
  // Mudou desde que o cliente viu? Avisa antes de abrir o WhatsApp (preço e oferta).
  if (input.seen && ((priced && typeof input.seen.total === 'number' && input.seen.total !== total) || ((input.seen.offer || null) !== (offer ? offer.id : null)))) {
    const before = input.seen.offer ? ctx.offers.find(o => o.id === input.seen!.offer) : null;
    return { ok: false, status: 409, code: 'changed', error: input.seen.offer && !before ? 'A oferta que você viu terminou.' : 'O preço desta escolha mudou.', total, previous: typeof input.seen.total === 'number' ? input.seen.total : null, offer: offer ? offer.id : null, offerName: offer ? offerText(offer, v, opts, r.regular, r.total) : null };
  }
  const store = ctx.storeName || 'Acanto Tech';
  const lines = [`Olá, ${store}! Tenho interesse neste produto:`, ''];
  const add = (k: string, val: unknown) => { const s = String(val ?? '').trim(); if (s) lines.push(`${k}: ${s}`); };
  add('Produto', v.name);
  if (v.brand && !v.name.toLowerCase().includes(v.brand.toLowerCase())) add('Marca', v.brand);
  if (v.model && !v.name.toLowerCase().includes(v.model.toLowerCase())) add('Modelo', v.model);
  add('Categoria', ctx.catName);
  add('Código', v.sku);
  if (v.colors.length > 1 || v.colors[input.color][0]) add('Cor', v.colors[input.color][0]);
  v.options.forEach((o: any, i: number) => add(o.label, o.values[opts[i]][0]));
  add('Condição', v.cond);
  v.specs.filter(([k]: [string, string]) => UNIT_SPECS.test(k)).forEach(([k, val]: [string, string]) => add(k, val));
  if (input.qty > 1) add('Quantidade', input.qty);
  add('Preferência de pagamento', payment ? ctx.settings.payments.find(p => p.id === payment)!.label : 'A definir');
  if (offer) add('Oferta', offerText(offer, v, opts, r.regular, r.total));
  else {
    // Oferta condicional que não vale para a forma escolhida: informa para o vendedor confirmar, sem aplicar.
    const custom = ctx.offers.find(o => o.condition === 'custom' && o.items.some(i => i.productId === v.id));
    if (custom) add('Oferta a confirmar', `${custom.name} (${custom.conditionLabel})`);
  }
  if (priced) {
    if (r.total < r.regular) add(input.qty > 1 ? 'Valor unitário anunciado' : 'Valor anunciado', `${brl(r.total)} (antes ${brl(r.regular)})`);
    else add(input.qty > 1 ? 'Valor unitário anunciado' : 'Valor anunciado', brl(r.total));
    if (input.qty > 1) add('Total anunciado', brl(r.total * input.qty));
  }
  add('Link do produto', `${ctx.origin}/produtos/${v.id}`);
  lines.push('', 'Gostaria de confirmar a disponibilidade e prosseguir com a compra.');
  return { ok: true, lines, total, offer: offer ? offer.id : null };
}
function offerText(o: Offer, _v: any, _opts: number[], regular: number, total: number) {
  const pct = regular > 0 ? Math.round((1 - total / regular) * 100) : 0;
  const detail = [pct > 0 ? `${pct}% de desconto` : '', o.conditionLabel].filter(Boolean).join(' ');
  const name = o.kind === 'product' && o.name === 'Oferta' ? '' : o.name;
  return name && detail ? `${name} — ${detail}` : name || detail;
}
export { brl };
