// Contrato do construtor de conteúdo ("Personalizar site") e das promoções.
// Cada componente tem um schema próprio. Não existe campo de HTML, CSS, JavaScript ou URL livre:
// textos são texto puro (com marcação mínima interpretada como nós de DOM no navegador),
// mídias só apontam para a biblioteca da própria loja e links só para destinos internos.
import { z } from 'zod';

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const uid = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/);
const text = (max: number) => z.string().trim().max(max);
const req = (max: number) => z.string().trim().min(1).max(max);
const iso = z.string().datetime().nullable().default(null);
export const mediaRef = z.string().regex(/^\/api\/media\/[a-f0-9-]{36}$/);
const optMedia = mediaRef.or(z.literal('')).default('');
const youtube = z.string().regex(/^[A-Za-z0-9_-]{11}$/);
const vimeo = z.string().regex(/^\d{6,12}$/);

export const SLOTS = ['topo', 'meio', 'catalogo', 'final'] as const;
export const PALETTE = ['#f7d046', '#ff5a36', '#2fbf71', '#5b8def', '#f5f5f7'] as const; // cores autorizadas
const accent = z.enum(PALETTE).default('#f7d046');
// Fundo das fotos de produto (cards, prateleiras, galeria, carrossel). Cores livres, mas só como #rrggbb.
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const PHOTO_STAGES = ['graphite', 'glow', 'transparent', 'light', 'gradient', 'color'] as const;
export const photoBgSchema = z.object({ style: z.enum(PHOTO_STAGES).default('graphite'), c1: hexColor.default('#2a2a30'), c2: hexColor.default('#0d0d10') }).strict();
export const photoStageSchema = photoBgSchema.extend({ hero: z.boolean().default(false) }).strict();
export const PHOTO_STAGE_DEFAULT = { style: 'graphite' as const, c1: '#2a2a30', c2: '#0d0d10', hero: false };
const visibility = z.enum(['all', 'desktop', 'mobile']).default('all');
/** Fotos de uma prateleira/componente: qual versão da foto do produto aparece AQUI e como ela assenta no fundo.
 *  Não muda o produto nem as outras partes do site. source: 'default' = foto principal do produto (a da 1ª cor
 *  ou a 1ª da galeria); 'cutout' = a versão sem fundo dessa foto, quando existir (senão, a principal).
 *  blend: 'auto' = como sempre (palco das fotos); 'integrate' = sem caixa, o recorte fica sobre o fundo da
 *  prateleira e foto com fundo vira um quadro que preenche o espaço; 'original' = foto inteira, sem corte,
 *  com o fundo dela. picks: foto escolhida à mão para um produto (só mídia da biblioteca). */
export const shelfPhotoSchema = z.object({
  source: z.enum(['default', 'cutout']).default('default'),
  blend: z.enum(['auto', 'integrate', 'original']).default('auto'),
  picks: z.array(z.object({ id: slug, src: mediaRef }).strict()).max(200).default([])
}).strict().superRefine((v, ctx) => { if (new Set(v.picks.map(x => x.id)).size !== v.picks.length) ctx.addIssue({ code: 'custom', message: 'Foto escolhida duas vezes para o mesmo produto' }); });
export type ShelfPhoto = z.infer<typeof shelfPhotoSchema>;

export const linkSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('product'), id: slug }).strict(),
  z.object({ kind: z.literal('category'), id: slug }).strict(),
  z.object({ kind: z.literal('section'), id: slug }).strict(),
  z.object({ kind: z.literal('promotion'), id: slug }).strict(),
  z.object({ kind: z.literal('whatsapp'), text: req(300) }).strict(),
  z.object({ kind: z.literal('page'), page: z.enum(['catalogo', 'sobre', 'comprar', 'duvidas', 'privacidade', 'trocas', 'favoritos']) }).strict(),
  // Vitrine filtrada (navegação rápida, botões): só filtros sobre dados públicos.
  z.object({ kind: z.literal('explore'), cat: slug.or(z.literal('')).default(''), brand: text(60).default(''), cond: text(60).default(''), offers: z.boolean().default(false), recent: z.boolean().default(false), max: z.number().int().min(0).max(100000000).default(0), q: text(80).default('') }).strict()
]);
export type Link = z.infer<typeof linkSchema>;
const button = z.object({ label: req(40), link: linkSchema, style: z.enum(['primary', 'ghost', 'whatsapp']).default('primary') }).strict();

const base = {
  id: uid,
  span: z.enum(['full', 'two-thirds', 'half', 'third']).default('full'),
  align: z.enum(['start', 'center']).default('start'),
  animation: z.enum(['none', 'fade', 'rise']).default('none'),
  visibility,
  startsAt: iso,
  endsAt: iso
};
// Ícones da navegação rápida: desenhos fixos do próprio código (nunca SVG enviado pelo painel).
export const NAV_ICONS = ['grid', 'phone', 'laptop', 'tablet', 'console', 'watch', 'audio', 'monitor', 'tv', 'accessory', 'tag', 'bolt', 'star', 'box', 'refresh', 'clock', 'moto'] as const;
// Ícones dos componentes institucionais ("Como comprar" e "Sobre"): desenhos fixos do código, nunca SVG enviado.
export const INST_ICONS = ['check', 'receipt', 'shield', 'search', 'chat', 'truck', 'box', 'star', 'clock', 'tag', 'bolt', 'phone', 'refresh', 'heart'] as const;
const instItem = z.object({ id: uid, title: req(60), text: text(280).default(''), icon: z.enum(INST_ICONS).default('check') }).strict();
export const navItemSchema = z.object({ id: uid, label: req(40), icon: z.enum(NAV_ICONS).default('grid'), image: optMedia, link: linkSchema, startsAt: iso, endsAt: iso }).strict();

/* ---------------------------------------------------------------- rodapé
   Conteúdo e aparência do dono; a estrutura fica: sempre no fim da página, com a política de privacidade, trocas e
   garantia, os dados legais e a assinatura de quem fez o site (nada disso some por configuração). */
const httpsUrl = z.string().trim().max(300).url().refine(u => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u), 'Use um endereço que comece com https://');
export const footerLinkSchema = z.union([linkSchema, z.object({ kind: z.literal('url'), url: httpsUrl }).strict()]);
export const SOCIAL_NETWORKS = ['instagram', 'facebook', 'youtube', 'tiktok', 'x', 'linkedin'] as const;
export const footerSchema = z.object({
  name: text(80).default(''),                 // '' = nome da loja
  showLogo: z.boolean().default(true),
  description: text(400).default(''),
  location: text(120).default(''), address: text(200).default(''), hours: text(120).default(''),
  delivery: text(160).default(''), warranty: text(160).default(''),
  shopTitle: text(40).default('Comprar'), showCategories: z.boolean().default(true),
  contactTitle: text(40).default('Atendimento'), whatsapp: z.boolean().default(true),
  email: z.string().trim().max(120).email().or(z.literal('')).default(''),
  socials: z.array(z.object({ network: z.enum(SOCIAL_NETWORKS), url: httpsUrl }).strict()).max(8).default([]),
  columns: z.array(z.object({ id: uid, title: req(40), links: z.array(z.object({ id: uid, label: req(60), link: footerLinkSchema }).strict()).max(12).default([]) }).strict()).max(4).default([]),
  legal: text(600).default(''), copyright: text(160).default(''),
  background: z.enum(['none', 'panel', 'deep', 'stage', 'brand']).default('none'),
  align: z.enum(['start', 'center']).default('start'),
  divider: z.boolean().default(true),
  columnsLayout: z.enum(['auto', '2', '3', '4']).default('auto')
}).strict().superRefine((f, ctx) => {
  if (new Set(f.columns.map(c => c.id)).size !== f.columns.length) ctx.addIssue({ code: 'custom', message: 'Coluna repetida no rodapé' });
});
export type Footer = z.infer<typeof footerSchema>;

/** Desconto coletivo da prateleira ("Aplicar desconto na prateleira"). */
export const shelfDiscountSchema = z.object({
  enabled: z.boolean().default(false),
  mode: z.enum(['percent', 'amount']).default('percent'),
  value: z.number().int().min(0).max(100000000).default(0),
  condition: z.string().regex(/^(|custom|[a-z0-9-]{1,30})$/).default(''),
  conditionLabel: text(60).default(''),
  name: text(60).default(''),
  // 'all': vale para todo produto que estiver na prateleira, inclusive os que entrarem depois.
  // 'listed': só para os produtos que estavam na lista ao ligar o desconto (novos não recebem sozinhos).
  applyTo: z.enum(['all', 'listed']).default('listed'),
  listed: z.array(slug).max(200).default([]),
  excludeProducts: z.array(slug).max(200).default([]),
  excludeVariants: z.array(z.string().regex(/^[a-z0-9-]{1,80}\|\d{1,2}:\d{1,2}$/)).max(400).default([]),
  startsAt: iso,
  endsAt: iso,
  show: z.object({ badge: z.boolean().default(true), strike: z.boolean().default(true), saved: z.boolean().default(false), countdown: z.boolean().default(false) }).strict().default({ badge: true, strike: true, saved: false, countdown: false })
}).strict().superRefine((d, ctx) => {
  if (!d.enabled) return;
  if (d.value < 1) ctx.addIssue({ code: 'custom', message: 'Informe o valor do desconto da prateleira' });
  if (d.mode === 'percent' && d.value > 90) ctx.addIssue({ code: 'custom', message: 'O desconto percentual vai até 90%' });
  if (d.startsAt && d.endsAt && d.startsAt >= d.endsAt) ctx.addIssue({ code: 'custom', message: 'Período do desconto inválido' });
  if (d.show.countdown && !d.endsAt) ctx.addIssue({ code: 'custom', message: 'Para a contagem regressiva, escolha quando o desconto termina' });
  if (d.condition === 'custom' && !d.conditionLabel) ctx.addIssue({ code: 'custom', message: 'Descreva a condição do desconto' });
});
export const feedSchema = z.object({
  mode: z.enum(['manual', 'auto']).default('manual'),
  cat: slug.or(z.literal('')).default(''),
  brand: text(60).default(''),
  cond: text(60).default(''),
  onlyAvailable: z.boolean().default(false),
  recentDays: z.number().int().min(0).max(365).default(0),
  limit: z.number().int().min(1).max(40).default(12)
}).strict();

const c = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) => z.object({ type: z.literal(type), ...base, ...shape }).strict();

/** Item de galeria/carrossel: foto ou vídeo. Só referências de mídia da própria loja ou ids de YouTube/Vimeo (nunca HTML). */
export const mediaItemSchema = z.object({
  kind: z.enum(['image', 'video']).default('image'),
  src: optMedia,
  alt: text(160).default(''),
  source: z.enum(['upload', 'youtube', 'vimeo']).default('upload'),
  videoId: z.string().max(20).default(''),
  poster: optMedia,
  title: text(120).default(''),
  text: text(300).default(''),
  button: button.nullable().default(null),
  fit: z.enum(['cover', 'contain']).default('cover'),
  hidden: z.boolean().default(false)
}).strict().superRefine((v, ctx) => {
  if (v.kind === 'image') { if (!v.src) ctx.addIssue({ code: 'custom', message: 'Escolha a foto' }); else if (!v.alt) ctx.addIssue({ code: 'custom', message: 'Descreva a foto (texto alternativo)' }); }
  else if (v.source === 'upload' && !v.src) ctx.addIssue({ code: 'custom', message: 'Envie o vídeo' });
  else if (v.source === 'youtube' && !youtube.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do YouTube inválido' });
  else if (v.source === 'vimeo' && !vimeo.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do Vimeo inválido' });
});

/* ---------- carrossel do topo (topo da loja) ----------
   Mistura slides de produto, prateleira, promoção, categoria, marca, foto, vídeo e composição livre.
   Sem slides e com autoFill = comportamento anterior (produtos em destaque). Nada de HTML: só campos tipados. */
export const HERO_KINDS = ['product', 'shelf', 'promotion', 'category', 'brand', 'image', 'video', 'custom'] as const;
export const heroVideoSchema = z.object({ source: z.enum(['upload', 'youtube', 'vimeo']).default('youtube'), src: optMedia, videoId: z.string().max(20).default(''), poster: optMedia }).strict();
export const heroSlideSchema = z.object({
  id: uid,
  kind: z.enum(HERO_KINDS),
  ref: z.string().trim().max(80).default(''),
  title: text(120).default(''),
  text: text(240).default(''),
  image: optMedia,
  imageMobile: optMedia,
  alt: text(160).default(''),
  video: heroVideoSchema.nullable().default(null),
  button: button.nullable().default(null),
  showText: z.boolean().default(true),
  align: z.enum(['start', 'center']).default('start'),
  overlay: z.enum(['none', 'soft', 'strong']).default('soft'),
  fit: z.enum(['cover', 'contain']).default('cover'),
  hidden: z.boolean().default(false),
  startsAt: iso,
  endsAt: iso
}).strict().superRefine((v, ctx) => {
  const need = (m: string) => ctx.addIssue({ code: 'custom', message: m });
  if (v.startsAt && v.endsAt && v.startsAt >= v.endsAt) need('O término precisa ser depois do início');
  if (['product', 'shelf', 'promotion', 'category', 'brand'].includes(v.kind) && !v.ref) need('Escolha o que este slide mostra');
  if (v.kind === 'image' && !v.image) need('Escolha a foto do slide');
  if ((v.image || v.imageMobile) && !v.alt && !(v.showText && v.title)) need('Descreva a foto (texto alternativo)');
  if (v.kind === 'video') {
    const x = v.video;
    if (!x) need('Escolha o vídeo do slide');
    else if (x.source === 'upload' && !x.src) need('Envie o vídeo');
    else if (x.source === 'youtube' && !youtube.safeParse(x.videoId).success) need('Link do YouTube inválido');
    else if (x.source === 'vimeo' && !vimeo.safeParse(x.videoId).success) need('Link do Vimeo inválido');
  }
  if (v.kind === 'custom' && !v.title && !v.image) need('Escreva um título ou escolha uma foto');
});
export const heroSchema = z.object({
  autoFill: z.boolean().default(true),
  slides: z.array(heroSlideSchema).max(12).default([]),
  autoplay: z.boolean().default(true),
  interval: z.number().int().min(4).max(15).default(6),
  height: z.enum(['compact', 'normal', 'tall']).default('normal'),
  dots: z.boolean().default(true)
}).strict().superRefine((h, ctx) => { if (new Set(h.slides.map(x => x.id)).size !== h.slides.length) ctx.addIssue({ code: 'custom', message: 'Slide repetido' }); });
export const HERO_DEFAULT = { autoFill: true, slides: [], autoplay: true, interval: 6, height: 'normal' as const, dots: true };

/** Aparência de UMA prateleira automática do catálogo completo, pela categoria (id estável). Os campos são os
 *  mesmos da prateleira convencional (formato, preço, fundo das fotos) e do espaço (fundo, espaçamento, largura),
 *  mais alinhamento e animação dos componentes. Nada aqui escolhe produtos. */
export const catalogLookSchema = z.object({
  cat: slug,
  layout: z.enum(['shelf', 'grid', 'carousel']).default('shelf'),
  subtitle: text(240).default(''),
  priceDisplay: z.enum(['auto', 'current', 'from', 'consult', 'hide']).default('auto'),
  photoBg: photoBgSchema.nullable().default(null),
  photo: shelfPhotoSchema.nullable().default(null),
  background: z.enum(['none', 'panel', 'deep', 'stage', 'brand']).default('none'),
  spacing: z.enum(['compact', 'normal', 'airy']).default('normal'),
  width: z.enum(['contained', 'wide']).default('contained'),
  align: z.enum(['start', 'center']).default('start'),
  animation: z.enum(['none', 'fade', 'rise']).default('none')
}).strict();

export const componentSchema = z.discriminatedUnion('type', [
  c('heading', { title: req(160), subtitle: text(300).default(''), size: z.enum(['md', 'lg', 'xl']).default('lg') }),
  c('text', { body: req(4000) }),
  c('description', { title: req(160), body: req(2000), button: button.nullable().default(null) }),
  c('list', { title: text(160).default(''), items: z.array(req(200)).min(1).max(30), style: z.enum(['bullets', 'numbered', 'checks']).default('bullets') }),
  c('specs', { title: text(160).default(''), rows: z.array(z.tuple([req(80), req(300)])).min(1).max(40) }),
  c('benefits', { title: text(160).default(''), items: z.array(z.object({ title: req(80), text: text(240).default('') }).strict()).min(1).max(8) }),
  c('products', {
    title: text(160).default(''), subtitle: text(240).default(''), productIds: z.array(slug).max(40), layout: z.enum(['shelf', 'grid', 'carousel']).default('shelf'),
    feed: feedSchema.default({ mode: 'manual', cat: '', brand: '', cond: '', onlyAvailable: false, recentDays: 0, limit: 12 }),
    exclude: z.array(slug).max(200).default([]),
    hidden: z.array(slug).max(200).default([]),
    priceDisplay: z.enum(['auto', 'current', 'from', 'consult', 'hide']).default('auto'),
    // Fundo das fotos só nesta prateleira (null = o mesmo da loja).
    photoBg: photoBgSchema.nullable().default(null),
    // Qual foto de cada produto aparece nesta prateleira e como ela assenta no fundo (null = como sempre).
    photo: shelfPhotoSchema.nullable().default(null),
    discount: shelfDiscountSchema.default({ enabled: false, mode: 'percent', value: 0, condition: '', conditionLabel: '', name: '', applyTo: 'listed', listed: [], excludeProducts: [], excludeVariants: [], startsAt: null, endsAt: null, show: { badge: true, strike: true, saved: false, countdown: false } })
  }),
  c('quicknav', { title: text(80).default(''), items: z.array(navItemSchema).min(1).max(16), style: z.enum(['icons', 'photos', 'chips']).default('icons') }),
  c('recent', { title: text(120).default('Vistos recentemente') }),
  c('featured', { productId: slug, title: text(160).default(''), text: text(600).default(''), side: z.enum(['left', 'right']).default('left'), photo: shelfPhotoSchema.nullable().default(null) }),
  c('image', { src: mediaRef, alt: req(160), ratio: z.enum(['auto', '16:9', '4:3', '1:1', '21:9', '3:4']).default('auto'), caption: text(200).default(''), link: linkSchema.nullable().default(null) }),
  // Galeria / carrossel multimídia: fotos e vídeos (próprios, YouTube ou Vimeo) misturados, na ordem escolhida.
  // Itens antigos ({ src, alt }) continuam válidos: kind assume 'image'.
  c('gallery', { images: z.array(mediaItemSchema).min(1).max(24), layout: z.enum(['grid', 'carousel']).default('grid'), perView: z.enum(['many', 'one']).default('many'), ratio: z.enum(['auto', '16:9', '4:3', '1:1', '4:5', '21:9']).default('auto'), autoplay: z.boolean().default(false), interval: z.number().int().min(3).max(20).default(6) }),
  c('mosaic', { tiles: z.array(z.object({ src: mediaRef, alt: req(160), label: text(60).default(''), link: linkSchema.nullable().default(null) }).strict()).min(3).max(5) }),
  c('video', { source: z.enum(['upload', 'youtube', 'vimeo']), src: optMedia, videoId: z.string().max(20).default(''), title: text(120).default(''), poster: optMedia, autoplay: z.boolean().default(false) }),
  c('banner', { image: optMedia, title: req(120), text: text(300).default(''), button: button.nullable().default(null), tone: z.enum(['dark', 'light', 'brand']).default('dark'), height: z.enum(['sm', 'md', 'lg']).default('md') }),
  c('countdown', { title: req(120), until: z.string().datetime(), doneText: text(120).default('') }),
  c('compare', { title: text(160).default(''), columns: z.array(req(60)).min(2).max(4), rows: z.array(z.object({ label: req(80), values: z.array(text(120)).max(4) }).strict()).min(1).max(30) }),
  c('testimonials', { title: text(160).default(''), items: z.array(z.object({ quote: req(400), author: req(80), detail: text(80).default('') }).strict()).min(1).max(12) }),
  c('faq', { title: text(160).default(''), items: z.array(z.object({ q: req(200), a: req(1200) }).strict()).min(1).max(30) }),
  // Catálogo completo ("Todos os produtos"): obrigatório e único, alimentado sozinho pelos produtos publicados.
  // Ser componente permite mudar de lugar e de fundo como os demais; as regras abaixo e em site-routes.ts
  // impedem excluir, duplicar, ocultar ou agendar.
  // catOrder: ordem das categorias (as que faltarem, inclusive novas, entram no fim, na ordem do cadastro).
  // sorts: ordem dos produtos por categoria; 'manual' guarda a lista (produtos novos entram no fim).
  // Só ids: nada de nome, URL ou slug muda. Preço usado para ordenar é sempre o público, calculado na loja.
  // Componentes institucionais obrigatórios (como o catálogo: um de cada, sempre visíveis, sozinhos no espaço).
  // O conteúdo é do dono; o padrão (o que a loja mostrava) é montado pelo painel na primeira edição.
  c('howto', {
    title: req(80), subtitle: text(160).default(''), description: text(400).default(''),
    marker: z.enum(['number', 'icon', 'none']).default('number'),
    columns: z.enum(['auto', '2', '3', '4']).default('auto'),
    steps: z.array(instItem).min(1).max(8),
    button: button.nullable().default(null)
  }),
  c('about', {
    title: req(80), subtitle: text(160).default(''), description: text(600).default(''),
    marker: z.enum(['icon', 'none']).default('icon'),
    columns: z.enum(['auto', '2', '3', '4']).default('auto'),
    items: z.array(instItem).max(12).default([]),
    image: optMedia, imageAlt: text(160).default(''),
    showContact: z.boolean().default(true),
    button: button.nullable().default(null)
  }),
  // looks: aparência própria de cada prateleira de categoria (mesmas opções da prateleira convencional).
  //   Só aparência: quais produtos entram continua automático (categoria + ordem acima). Sem entrada = padrão.
  c('catalog', {
    photoBg: photoBgSchema.nullable().default(null),
    catOrder: z.array(slug).max(200).default([]),
    sorts: z.array(z.object({ cat: slug, mode: z.enum(['manual', 'recent', 'oldest', 'alpha', 'price-asc', 'price-desc']), ids: z.array(slug).max(500).default([]) }).strict()).max(200).default([]),
    looks: z.array(catalogLookSchema).max(200).default([])
  }),
  c('button', { button }),
  c('divider', { style: z.enum(['line', 'space']).default('line') }),
  c('announcement', { text: req(160), link: linkSchema.nullable().default(null) }),
  c('popup', { title: req(120), text: text(300).default(''), image: optMedia, videoSource: z.enum(['none', 'upload', 'youtube']).default('none'), src: optMedia, videoId: z.string().max(20).default(''), button: button.nullable().default(null), frequency: z.enum(['session', 'day']).default('session') })
]).superRefine((v: any, ctx) => {
  if (v.startsAt && v.endsAt && v.startsAt >= v.endsAt) ctx.addIssue({ code: 'custom', message: 'Período inválido' });
  if (v.type === 'video') {
    if (v.source === 'upload' && !v.src) ctx.addIssue({ code: 'custom', message: 'Envie o vídeo' });
    if (v.source === 'youtube' && !youtube.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do YouTube inválido' });
    if (v.source === 'vimeo' && !vimeo.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do Vimeo inválido' });
  }
  if (v.type === 'catalog' && (v.visibility !== 'all' || v.startsAt || v.endsAt)) ctx.addIssue({ code: 'custom', message: 'O catálogo completo aparece sempre, em qualquer tela' });
  if ((v.type === 'howto' || v.type === 'about') && (v.visibility !== 'all' || v.startsAt || v.endsAt)) ctx.addIssue({ code: 'custom', message: `“${(SYSTEM_NAMES as Record<string, string>)[v.type]}” aparece sempre, em qualquer tela` });
  if (v.type === 'howto' && new Set(v.steps.map((x: any) => x.id)).size !== v.steps.length) ctx.addIssue({ code: 'custom', message: 'Etapa repetida' });
  if (v.type === 'about' && new Set(v.items.map((x: any) => x.id)).size !== v.items.length) ctx.addIssue({ code: 'custom', message: 'Diferencial repetido' });
  if (v.type === 'catalog' && new Set(v.looks.map((l: any) => l.cat)).size !== v.looks.length) ctx.addIssue({ code: 'custom', message: 'Aparência repetida para a mesma categoria' });
  if (v.type === 'popup') {
    if (v.videoSource === 'youtube' && !youtube.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do YouTube inválido' });
    if (v.videoSource === 'upload' && !v.src) ctx.addIssue({ code: 'custom', message: 'Envie o vídeo' });
  }
  if (v.type === 'products' && v.feed.mode === 'manual' && !v.productIds.length) ctx.addIssue({ code: 'custom', message: 'Escolha os produtos da prateleira ou use a seleção automática' });
  if (v.type === 'compare' && v.rows.some((r: any) => r.values.length > v.columns.length)) ctx.addIssue({ code: 'custom', message: 'Comparativo com valores além das colunas' });
});

export const sectionSchema = z.object({
  name: req(80),
  slot: z.enum(SLOTS).default('topo'),
  background: z.enum(['none', 'panel', 'deep', 'stage', 'brand']).default('none'),
  spacing: z.enum(['compact', 'normal', 'airy']).default('normal'),
  width: z.enum(['contained', 'wide']).default('contained'),
  layout: z.enum(['stack', 'split', 'split-wide', 'thirds']).default('stack'),
  visibility,
  startsAt: iso,
  endsAt: iso,
  components: z.array(componentSchema).max(40)
}).strict().refine(s => !s.startsAt || !s.endsAt || s.startsAt < s.endsAt, { message: 'Período inválido' })
  .refine(s => !hasCatalog(s) || (s.components.length === 1 && s.visibility === 'all' && !s.startsAt && !s.endsAt),
    { message: 'O catálogo completo fica sozinho no seu espaço e aparece sempre' })
  .refine(s => { const t = systemType(s); return !t || t === 'catalog' || (s.components.length === 1 && s.visibility === 'all' && !s.startsAt && !s.endsAt); },
    { message: 'Os componentes institucionais ficam sozinhos no seu espaço e aparecem sempre' });

/** Partes obrigatórias da página: uma de cada, sempre visíveis, sem excluir nem duplicar; mudam de lugar e de aparência. */
export const SYSTEM_TYPES = ['catalog', 'howto', 'about'] as const;
export type SystemType = typeof SYSTEM_TYPES[number];
export const SYSTEM_NAMES: Record<SystemType, string> = { catalog: 'Catálogo completo', howto: 'Como comprar', about: 'Sobre a loja' };
const parsePayload = (payload: unknown): any => typeof payload === 'string' ? (() => { try { return JSON.parse(payload); } catch { return null; } })() : payload;
/** Tipo obrigatório que o espaço contém (aceita o payload já analisado ou o JSON cru gravado no banco), ou null. */
export function systemType(payload: unknown): SystemType | null {
  const p = parsePayload(payload);
  if (!p || !Array.isArray(p.components)) return null;
  const c = p.components.find((x: any) => x && (SYSTEM_TYPES as readonly string[]).includes(x.type));
  return c ? c.type : null;
}
/** O espaço tem o catálogo completo? (aceita o payload já analisado ou o JSON cru gravado no banco) */
export function hasCatalog(payload: unknown): boolean { return systemType(payload) === 'catalog'; }

export const promoItemSchema = z.object({
  productId: slug,
  mode: z.enum(['percent', 'amount', 'price']),
  value: z.number().int().min(1).max(100000000),
  variants: z.array(z.string().regex(/^\d{1,2}:\d{1,2}$/)).max(240).default([])
}).strict().refine(i => i.mode !== 'percent' || i.value <= 90, { message: 'Desconto percentual até 90%' });

export const promotionSchema = z.object({
  name: req(80),
  description: text(400).default(''),
  badge: text(24).default(''),
  accent,
  banner: optMedia,
  videoSource: z.enum(['none', 'upload', 'youtube']).default('none'),
  video: optMedia,
  videoId: z.string().max(20).default(''),
  countdown: z.boolean().default(false),
  startsAt: iso,
  endsAt: iso,
  items: z.array(promoItemSchema).max(200),
  shelf: z.object({ enabled: z.boolean().default(true), slot: z.enum(SLOTS).default('topo'), layout: z.enum(['shelf', 'grid']).default('shelf') }).strict().default({ enabled: true, slot: 'topo', layout: 'shelf' }),
  popup: z.object({ enabled: z.boolean().default(false), frequency: z.enum(['session', 'day']).default('session') }).strict().default({ enabled: false, frequency: 'session' })
}).strict().superRefine((p, ctx) => {
  if (p.startsAt && p.endsAt && p.startsAt >= p.endsAt) ctx.addIssue({ code: 'custom', message: 'Período inválido' });
  if (p.countdown && !p.endsAt) ctx.addIssue({ code: 'custom', message: 'Contagem regressiva precisa de término' });
  if (p.videoSource === 'youtube' && !youtube.safeParse(p.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do YouTube inválido' });
  if (p.videoSource === 'upload' && !p.video) ctx.addIssue({ code: 'custom', message: 'Envie o vídeo' });
  if (new Set(p.items.map(i => i.productId)).size !== p.items.length) ctx.addIssue({ code: 'custom', message: 'Produto repetido na promoção' });
});

export type Section = z.infer<typeof sectionSchema>;
export type Component = z.infer<typeof componentSchema>;
export type Promotion = z.infer<typeof promotionSchema>;

/** Janela de exibição (início/fim) avaliada no servidor. */
export function inWindow(x: { startsAt?: string | null; endsAt?: string | null }, now = Date.now()) {
  return (!x.startsAt || Date.parse(x.startsAt) <= now) && (!x.endsAt || Date.parse(x.endsAt) > now);
}

/** Referências que precisam existir no banco (mídias e produtos), para validação no servidor. */
export function references(payload: Section | Promotion) {
  const media = new Set<string>(), products = new Set<string>();
  const walk = (v: unknown, key = '') => {
    if (typeof v === 'string') { if (/^\/api\/media\/[a-f0-9-]{36}$/.test(v)) media.add(v.split('/').pop()!); if ((key === 'productId') && v) products.add(v); return; }
    if (Array.isArray(v)) { v.forEach(x => walk(x, key === 'productIds' ? 'productId' : key)); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(payload);
  return { media: [...media], products: [...products] };
}
