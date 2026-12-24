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
/* Fundo das fotos na página do produto. mode 'inherit': quem chega por uma prateleira com fundo/fotos próprios
   vê o produto do mesmo jeito; 'global': sempre o fundo da página de produtos. stage null = o fundo das fotos do
   site. items: fundo individual de um produto (vale no acesso direto; com always, vale sempre). */
export const productPageSchema = z.object({
  mode: z.enum(['inherit', 'global']).default('inherit'),
  stage: photoBgSchema.nullable().default(null),
  items: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,80}$/), stage: photoBgSchema, always: z.boolean().default(false) }).strict()).max(300).default([])
}).strict().superRefine((v, ctx) => { if (new Set(v.items.map(x => x.id)).size !== v.items.length) ctx.addIssue({ code: 'custom', message: 'Produto repetido no fundo individual' }); });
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
  picks: z.array(z.object({ id: slug, src: mediaRef }).strict()).max(200).default([]),
  // Enquadramento da foto dentro da área (escala e posição); a foto continua inteira, nunca cortada.
  scale: z.number().int().min(60).max(130).default(100),
  pos: z.enum(['center', 'top', 'bottom']).default('center')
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

/* ---------- animação dos componentes ----------
   Só transform/opacity (sem deslocar o layout), disparadas pela entrada na tela ou pela rolagem, nunca prendendo a
   rolagem. Quem pede menos movimento no sistema vê tudo parado. 'none', 'fade' e 'rise' são os valores antigos. */
export const ANIMATIONS = ['none', 'fade', 'rise', 'slide', 'reveal', 'zoom', 'stagger', 'fan', 'parallax', 'cinematic'] as const;
export const motionSchema = z.object({
  speed: z.enum(['slow', 'normal', 'fast']).default('normal'),
  intensity: z.enum(['soft', 'normal', 'strong']).default('normal'),
  direction: z.enum(['up', 'down', 'left', 'right']).default('up'),
  delay: z.number().int().min(0).max(1200).default(0),
  repeat: z.boolean().default(false)   // anima de novo quando volta à tela
}).strict();
/* ---------- motor universal de aparência ----------
   Um único vocabulário de aparência para todos os componentes (e para cada célula do Bento): tipografia por
   papel (título / texto), fundo do contêiner, bordas, espaçamento e ajustes de celular. Tudo opcional: o que não
   for definido HERDA (global → componente → elemento). Conteúdo antigo não tem 'look' e continua igual.
   Só valores fechados, números com limite, cores #rrggbb e mídias da própria biblioteca: nada de CSS livre. */
export const FONT_IDS = ['system', 'unbounded', 'syncopate', 'space-grotesk', 'montserrat', 'inter', 'bebas-neue', 'sora', 'manrope', 'archivo-black', 'outfit',
  'dm-sans', 'poppins', 'roboto', 'oswald', 'playfair-display', 'syne'] as const;
export const TYPE_SIZES = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'mega'] as const;
export const TYPE_WEIGHTS = ['300', '400', '500', '600', '700', '800', '900'] as const;
/** Ajuste tipográfico parcial: cada propriedade ausente herda do nível de cima. */
export const typePatchSchema = z.object({
  font: z.enum(FONT_IDS).optional(),
  size: z.enum(TYPE_SIZES).optional(),
  weight: z.enum(TYPE_WEIGHTS).optional(),
  color: hexColor.optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  align: z.enum(['start', 'center', 'end']).optional(),
  case: z.enum(['none', 'upper', 'lower', 'capitalize']).optional(),
  tracking: z.number().int().min(-10).max(40).optional(),      // centésimos de em
  leading: z.number().int().min(80).max(200).optional(),       // % do tamanho
  fill: z.enum(['solid', 'none', 'gradient']).optional(),
  c1: hexColor.optional(), c2: hexColor.optional(),
  stroke: z.number().int().min(0).max(6).optional(),
  strokeColor: hexColor.optional()
}).strict().superRefine((v, ctx) => { if (v.fill === 'none' && !v.stroke) ctx.addIssue({ code: 'custom', message: 'Texto só com contorno precisa de espessura do contorno' }); });
export type TypePatch = z.infer<typeof typePatchSchema>;
const focal = z.object({ x: z.number().int().min(0).max(100).default(50), y: z.number().int().min(0).max(100).default(50) }).strict();
/** Fundo universal (seção, contêiner, célula). 'inherit' = não muda nada. Separado do fundo da área da foto (photoBg). */
export const bgSchema = z.object({
  kind: z.enum(['inherit', 'transparent', 'color', 'gradient', 'image', 'video']).default('inherit'),
  c1: hexColor.default('#1c1c21'), c2: hexColor.default('#060608'),
  angle: z.number().int().min(0).max(360).default(160),
  image: optMedia, imageMobile: optMedia,
  video: optMedia, poster: optMedia,
  fit: z.enum(['cover', 'contain']).default('cover'),
  pos: focal.default({ x: 50, y: 50 }), posMobile: focal.nullable().default(null),
  zoom: z.number().int().min(100).max(200).default(100),
  blur: z.number().int().min(0).max(20).default(0),
  opacity: z.number().int().min(10).max(100).default(100),
  overlay: z.number().int().min(0).max(90).default(0),         // véu escuro para leitura (%)
  overlayColor: hexColor.default('#000000')
}).strict().superRefine((b, ctx) => {
  if (b.kind === 'image' && !b.image) ctx.addIssue({ code: 'custom', message: 'Escolha a foto do fundo' });
  if (b.kind === 'video' && !b.video) ctx.addIssue({ code: 'custom', message: 'Envie o vídeo do fundo' });
});
export type Bg = z.infer<typeof bgSchema>;
export const lookSchema = z.object({
  typo: z.object({ title: typePatchSchema.nullable().default(null), text: typePatchSchema.nullable().default(null) }).strict().nullable().default(null),
  bg: bgSchema.nullable().default(null),
  pad: z.enum(['inherit', 'none', 'sm', 'md', 'lg']).default('inherit'),
  radius: z.enum(['inherit', 'none', 'sm', 'md', 'lg', 'xl']).default('inherit'),
  border: z.enum(['inherit', 'none', 'line', 'accent']).default('inherit'),
  shadow: z.enum(['inherit', 'none', 'soft', 'deep']).default('inherit'),
  textColor: hexColor.or(z.literal('')).default(''),
  mobile: z.object({ align: z.enum(['inherit', 'start', 'center']).default('inherit'), pad: z.enum(['inherit', 'none', 'sm', 'md']).default('inherit'), scale: z.number().int().min(60).max(100).default(100) }).strict().nullable().default(null)
}).strict();
export type Look = z.infer<typeof lookSchema>;
/* ---------- identidade visual global (design tokens) ----------
   Nível 2 da herança: original do Acanto Tech → identidade global → componente → elemento. Cada token é opcional:
   ausente = valor original da loja (nada muda até o dono escolher). Só cores #rrggbb, fontes da biblioteca e números
   dentro de limites que não quebram o layout: nada de CSS livre. */
const fontOrInherit = z.enum(FONT_IDS).or(z.literal('inherit'));
const COLOR_KEYS = ['primary', 'primaryInk', 'secondary', 'accent', 'bg', 'bg2', 'card', 'text', 'text2', 'heading', 'link', 'price', 'discount', 'badge', 'badgeInk',
  'border', 'divider', 'icon', 'btn', 'btnInk', 'btn2', 'btn2Ink', 'hover', 'focus', 'success', 'error', 'warning', 'info', 'headerBg', 'headerText', 'footerBg', 'footerText'] as const;
export const IDENTITY_COLOR_KEYS = COLOR_KEYS;
export const identitySchema = z.object({
  colors: z.object(Object.fromEntries(COLOR_KEYS.map(k => [k, hexColor.optional()])) as Record<typeof COLOR_KEYS[number], z.ZodOptional<typeof hexColor>>).strict().default({}),
  type: z.object({
    body: z.enum(FONT_IDS).default('system'),
    heading: fontOrInherit.default('inherit'), subheading: fontOrInherit.default('inherit'), price: fontOrInherit.default('inherit'),
    button: fontOrInherit.default('inherit'), menu: fontOrInherit.default('inherit'), description: fontOrInherit.default('inherit'),
    baseSize: z.number().int().min(14).max(19).default(16),
    bodyWeight: z.enum(['300', '400', '500']).default('400'),
    headWeight: z.enum(['inherit', '500', '600', '700', '800', '900']).default('inherit'),
    tracking: z.number().int().min(-6).max(12).default(0),        // títulos, centésimos de em
    leading: z.number().int().min(130).max(190).default(150),     // texto, %
    headCase: z.enum(['inherit', 'none', 'upper', 'capitalize']).default('inherit')
  }).strict().default(() => ({ body: 'system' as const, heading: 'inherit' as const, subheading: 'inherit' as const, price: 'inherit' as const, button: 'inherit' as const, menu: 'inherit' as const, description: 'inherit' as const,
    baseSize: 16, bodyWeight: '400' as const, headWeight: 'inherit' as const, tracking: 0, leading: 150, headCase: 'inherit' as const })),
  shape: z.object({
    radiusCard: z.number().int().min(0).max(32).optional(),
    radiusButton: z.number().int().min(0).max(40).optional(),    // 40 = pílula
    border: z.number().int().min(0).max(3).optional(),
    shadow: z.enum(['none', 'soft', 'medium', 'strong']).optional(),
    cardPad: z.number().int().min(0).max(32).optional(),
    sectionGap: z.number().int().min(24).max(160).optional(),
    maxWidth: z.number().int().min(960).max(1600).optional(),
    productGap: z.number().int().min(8).max(40).optional(),
    buttonHeight: z.number().int().min(36).max(60).optional(),
    buttonStyle: z.enum(['solid', 'outline', 'soft']).optional(),
    iconSize: z.number().int().min(80).max(140).optional(),       // % do tamanho original
    transition: z.number().int().min(0).max(200).optional(),      // % da duração original (0 = sem transição)
    headerBlur: z.boolean().optional()
  }).strict().default({})
}).strict();
export type Identity = z.infer<typeof identitySchema>;
/** Temas salvos (biblioteca) e campanhas que trocam a identidade num período. Nada de catálogo dentro do tema. */
export const themeSchema = z.object({ id: uid, name: req(60), identity: identitySchema, createdAt: z.string().datetime() }).strict();
export const themeScheduleSchema = z.object({ id: uid, themeId: uid, name: text(80).default(''), startsAt: z.string().datetime(), endsAt: z.string().datetime() }).strict()
  .refine(s => s.startsAt < s.endsAt, 'O término da campanha precisa ser depois do início');
export const themesSchema = z.object({
  themes: z.array(themeSchema).max(24).default([]),
  schedules: z.array(themeScheduleSchema).max(24).default([])
}).strict().superRefine((v, ctx) => {
  if (new Set(v.themes.map(t => t.id)).size !== v.themes.length) ctx.addIssue({ code: 'custom', message: 'Tema repetido' });
  if (new Set(v.themes.map(t => t.name.toLowerCase())).size !== v.themes.length) ctx.addIssue({ code: 'custom', message: 'Já existe um tema com esse nome' });
  for (const s of v.schedules) if (!v.themes.some(t => t.id === s.themeId)) ctx.addIssue({ code: 'custom', message: 'A campanha usa um tema que não existe' });
  const sorted = [...v.schedules].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (let i = 1; i < sorted.length; i++) if (sorted[i].startsAt < sorted[i - 1].endsAt) ctx.addIssue({ code: 'custom', message: 'Duas campanhas de tema no mesmo período' });
});
export type Themes = z.infer<typeof themesSchema>;
/** Tema de campanha ativo agora (ou null): ao terminar, a loja volta sozinha para a identidade publicada. */
export function activeThemeIdentity(t: Themes | null, now = Date.now()): Identity | null {
  if (!t) return null;
  const s = t.schedules.find(x => Date.parse(x.startsAt) <= now && now < Date.parse(x.endsAt));
  return s ? (t.themes.find(x => x.id === s.themeId)?.identity ?? null) : null;
}

const base = {
  look: lookSchema.nullable().default(null),
  id: uid,
  span: z.enum(['full', 'two-thirds', 'half', 'third']).default('full'),
  align: z.enum(['start', 'center']).default('start'),
  animation: z.enum(ANIMATIONS).default('none'),
  motion: motionSchema.nullable().default(null),
  visibility,
  startsAt: iso,
  endsAt: iso
};
// Ícones da navegação rápida: desenhos fixos do próprio código (nunca SVG enviado pelo painel).
export const NAV_ICONS = ['grid', 'phone', 'laptop', 'tablet', 'console', 'watch', 'audio', 'monitor', 'tv', 'accessory', 'tag', 'bolt', 'star', 'box', 'refresh', 'clock', 'moto'] as const;
// Ícones dos componentes institucionais ("Como comprar" e "Sobre"): desenhos fixos do código, nunca SVG enviado.
export const INST_ICONS = ['check', 'receipt', 'shield', 'search', 'chat', 'truck', 'box', 'star', 'clock', 'tag', 'bolt', 'phone', 'refresh', 'heart', 'card', 'pin', 'store', 'gift', 'seal'] as const;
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
  // Composição do slide. 'classic' = como sempre. 'monument': produto grande no centro com texto gigante ao fundo;
  // 'side': produto de um lado e descrição do outro; 'minimal': só título, foto e botão, com muito respiro.
  layout: z.enum(['classic', 'monument', 'side', 'minimal']).default('classic'),
  bgText: text(40).default(''),                        // texto gigante atrás do produto (monumental)
  typeStyle: z.enum(['solid', 'outline']).default('solid'),
  textSize: z.enum(['md', 'lg', 'xl']).default('lg'),
  glowColor: hexColor.or(z.literal('')).default(''),   // '' = cor do produto
  glow: z.number().int().min(0).max(100).default(50),
  backdrop: z.enum(['default', 'none', 'solid', 'gradient']).default('default'),
  c1: hexColor.default('#141418'), c2: hexColor.default('#060608'),
  swatches: z.boolean().default(true),                 // slide de produto: trocar a cor ali mesmo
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
  animation: z.enum(ANIMATIONS).default('none')
}).strict();

/* ---------- tipografia ----------
   Fontes da biblioteca da loja (public/fonts, licenças OFL/Apache) e estilo de cada linha de um título. Só valores
   fechados ou cores #rrggbb: nada de CSS livre. 'system' = a fonte da loja. */
export const typeStyleSchema = z.object({
  font: z.enum(FONT_IDS).default('system'),
  size: z.enum(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'mega']).default('xl'),
  weight: z.enum(['300', '400', '500', '600', '700', '800', '900']).default('700'),
  color: hexColor.or(z.literal('')).default(''),
  opacity: z.number().int().min(10).max(100).default(100),
  tracking: z.number().int().min(-10).max(40).default(0),     // centésimos de em
  leading: z.number().int().min(80).max(170).default(100),    // % do tamanho
  case: z.enum(['none', 'upper', 'lower', 'capitalize']).default('none'),
  fill: z.enum(['solid', 'none', 'gradient']).default('solid'),
  c1: hexColor.default('#f7d046'), c2: hexColor.default('#f5f5f7'),
  stroke: z.number().int().min(0).max(6).default(0),           // px
  strokeColor: hexColor.default('#f5f5f7'),
  shadow: z.enum(['none', 'soft', 'deep', 'glow']).default('none'),
  anim: z.enum(['none', 'fade', 'rise', 'reveal', 'slide']).default('none'),
  width: z.enum(['auto', 'narrow', 'medium', 'wide']).default('auto')
}).strict().superRefine((v, ctx) => { if (v.fill === 'none' && !v.stroke) ctx.addIssue({ code: 'custom', message: 'Texto sem preenchimento precisa de contorno' }); });
export const HEADLINE_ROLES = ['eyebrow', 'title', 'title2', 'subtitle', 'text'] as const;
export const BENTO_KINDS = ['product', 'category', 'brand', 'shelf', 'promotion', 'image', 'video', 'text', 'benefit', 'contact', 'countdown', 'specs', 'list', 'highlight'] as const;
export const BENTO_TEMPLATES = ['auto', 'main-sides', 'main-three', 'grid-2x2', 'grid-3x2', 'two-h', 'main-top', 'three-v', 'asym', 'editorial'] as const;
export const bentoTileSchema = z.object({
  id: uid,
  kind: z.enum(BENTO_KINDS).default('text'),
  productId: slug.or(z.literal('')).default(''),       // kind 'product' (conferido na publicação)
  ref: z.string().trim().max(80).default(''),          // categoria, marca, espaço ou promoção
  size: z.enum(['square', 'wide', 'tall', 'large', 'panorama']).default('square'),
  eyebrow: text(60).default(''), title: text(120).default(''), text: text(280).default(''),
  image: optMedia, imageMobile: optMedia, alt: text(160).default(''), fit: z.enum(['cover', 'contain']).default('cover'),
  video: optMedia, poster: optMedia,
  icon: z.enum(INST_ICONS).nullable().default(null),
  until: iso,                                          // temporizador do bloco
  button: button.nullable().default(null),
  link: linkSchema.or(z.object({ kind: z.literal('url'), url: z.string().trim().max(300).url().refine(u => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(u), 'Use um endereço que comece com https://') }).strict()).nullable().default(null), // bloco inteiro clicável (sem botão); 'url' só https://
  tone: z.enum(['panel', 'deep', 'brand', 'accent', 'light', 'glow']).default('panel'),
  valign: z.enum(['start', 'center', 'end']).default('end'),
  align: z.enum(['start', 'center']).default('start'),
  items: z.array(req(120)).max(8).default([]),          // kind 'list': lista de benefícios
  specs: z.number().int().min(1).max(8).default(4),     // kind 'specs': quantas linhas da ficha
  mobileOrder: z.number().int().min(0).max(12).default(0), // 0 = a mesma ordem do computador
  // Bento 2.0: personalização individual da célula (tudo opcional; ausente = como antes).
  subtitle: text(160).default(''),
  badge: text(30).default(''),
  showPrice: z.boolean().default(false),       // produto: preço público (respeita a política de preço)
  showDiscount: z.boolean().default(false),    // produto: preço anterior riscado, quando houver oferta
  bg: bgSchema.nullable().default(null),       // fundo próprio da célula (cor, degradê, foto, vídeo de fundo)
  overlay: z.number().int().min(0).max(90).default(0),
  textColor: hexColor.or(z.literal('')).default(''),
  imgPos: z.enum(['center', 'top', 'bottom', 'left', 'right']).default('center'),
  imgScale: z.number().int().min(60).max(140).default(100),
  anim: z.enum(['none', 'fade', 'rise', 'zoom']).default('none'),
  typo: z.object({ title: typePatchSchema.nullable().default(null), text: typePatchSchema.nullable().default(null) }).strict().nullable().default(null),
  hideMobile: z.boolean().default(false)
}).strict().superRefine((t, ctx) => {
  const need = (m: string) => ctx.addIssue({ code: 'custom', message: m });
  if (t.kind === 'list' && !t.items.length) need('Escreva os itens da lista');
  if (['category', 'brand', 'shelf', 'promotion'].includes(t.kind) && !t.ref) need('Escolha o que o bloco mostra');
  if (t.kind === 'image' && !t.image) need('Escolha a foto do bloco');
  if (t.kind === 'video' && !t.video) need('Envie o vídeo do bloco');
  if (t.kind === 'countdown' && !t.until) need('Escolha quando a contagem termina');
  if (['text', 'benefit', 'highlight'].includes(t.kind) && !t.title) need('Escreva o título do bloco');
  if ((t.image || t.imageMobile) && !t.alt && !t.title) need('Descreva a foto do bloco');
  if (t.button && t.link) need('Use botão ou bloco clicável, não os dois');
});
/* Largura e espaçamento do "Título e subtítulo". null = como sempre foi (largura do site, texto automático).
   Largura do contêiner (até onde vai o fundo) e largura do conteúdo (até onde vai o texto) são escolhas separadas;
   espaçamentos em px com limites, valores próprios para o celular opcionais. Nada de CSS livre. */
const px = (max: number) => z.number().int().min(0).max(max);
const headingSpacing = {
  marginTop: px(200).nullable().default(null), marginBottom: px(200).nullable().default(null),
  padY: px(160).nullable().default(null), padX: px(120).nullable().default(null), gap: px(80).nullable().default(null)
};
export const headingLayoutSchema = z.object({
  container: z.enum(['site', 'row', 'bleed', 'custom']).default('site'),
  customWidth: z.number().int().min(320).max(1920).default(960),
  content: z.enum(['auto', 'narrow', 'wide', 'full']).default('auto'),
  ...headingSpacing,
  mobile: z.object(headingSpacing).strict().nullable().default(null)
}).strict();
export type HeadingLayout = z.infer<typeof headingLayoutSchema>;
export const componentSchema = z.discriminatedUnion('type', [
  // Título: 'accent' é a segunda parte, desenhada só com contorno ("EXPERIÊNCIA em movimento"); 'outline' contorna o título todo.
  c('heading', { title: req(160), subtitle: text(300).default(''), size: z.enum(['md', 'lg', 'xl', 'display']).default('lg'), eyebrow: text(60).default(''), accent: text(120).default(''), outline: z.boolean().default(false), layout: headingLayoutSchema.nullable().default(null) }),
  c('text', { body: req(4000) }),
  c('description', { title: req(160), body: req(2000), button: button.nullable().default(null) }),
  c('list', { title: text(160).default(''), items: z.array(req(200)).min(1).max(30), style: z.enum(['bullets', 'numbered', 'checks']).default('bullets') }),
  c('specs', { title: text(160).default(''), rows: z.array(z.tuple([req(80), req(300)])).min(1).max(40) }),
  c('benefits', { title: text(160).default(''), items: z.array(z.object({ title: req(80), text: text(240).default(''), icon: z.enum(INST_ICONS).nullable().default(null), link: linkSchema.nullable().default(null) }).strict()).min(1).max(8),
    layout: z.enum(['grid', 'cards', 'row', 'list']).default('grid') }),
  /* Vitrine cinematográfica: vídeo (próprio, YouTube, Vimeo) ou foto de fundo, foto de produto por cima e texto
     comercial. Vídeo próprio toca mudo, em repetição e só enquanto está na tela; vídeo externo só carrega no clique. */
  c('cinema', {
    eyebrow: text(60).default(''), title: req(120), accent: text(120).default(''), text: text(600).default(''),
    media: z.enum(['upload', 'youtube', 'vimeo', 'image', 'color']).default('upload'),
    bgStyle: z.enum(['solid', 'gradient']).default('gradient'), c1: hexColor.default('#17171b'), c2: hexColor.default('#050506'),
    badges: z.array(req(30)).max(4).default([]), until: iso,
    // Camada do produto: automática ou posição livre, tamanho, opacidade, sombra, frente/atrás do texto.
    productCutout: z.boolean().default(true),
    layer: z.object({
      pos: z.enum(['auto', 'free']).default('auto'),
      x: z.number().int().min(0).max(100).default(72), y: z.number().int().min(0).max(100).default(50),
      size: z.number().int().min(20).max(120).default(80), opacity: z.number().int().min(10).max(100).default(100),
      shadow: z.enum(['none', 'soft', 'deep', 'glow']).default('deep'), z: z.enum(['front', 'behind']).default('front'),
      radius: z.number().int().min(0).max(40).default(0), float: z.boolean().default(false), rotate: z.number().int().min(-20).max(20).default(0)
    }).strict().nullable().default(null),
    typo: z.object({ title: typeStyleSchema.nullable().default(null) }).strict().nullable().default(null),
    video: optMedia, videoId: z.string().max(20).default(''), poster: optMedia, image: optMedia, imageMobile: optMedia, alt: text(160).default(''),
    productId: slug.or(z.literal('')).default(''), productImage: optMedia, productAlt: text(160).default(''),
    specs: z.array(req(60)).max(6).default([]), features: z.array(req(140)).max(6).default([]),
    buttons: z.array(button).max(3).default([]),
    layout: z.enum(['center', 'side', 'split', 'asym', 'immersive']).default('side'),
    side: z.enum(['left', 'right']).default('left'),
    dim: z.number().int().min(0).max(90).default(45),
    autoplay: z.boolean().default(true), loop: z.boolean().default(true), inView: z.boolean().default(true),
    height: z.enum(['md', 'lg', 'full']).default('lg')
  }),
  /* Holograma 3D: o emblema original (geometria extraída do arquivo da marca, public/js/holo-emblem.js) girando em
     WebGL com feixes, pulsos e partículas. Tudo são escolhas da lista ou números com limites: nenhum código, shader ou
     arquivo 3D vindo do painel. 'model' já prevê outros modelos no futuro; hoje só existe o emblema. Fundo, espaço
     interno, tipografia geral e visibilidade por aparelho vêm da Aparência comum a todos os componentes. Cor vazia
     = cor da identidade visual (herança). */
  c('hologram', {
    model: z.enum(['emblem']).default('emblem'),
    eyebrow: text(60).default(''), title: text(120).default(''), accent: text(120).default(''), text: text(600).default(''),
    buttons: z.array(button).max(3).default([]),
    typo: z.object({ title: typeStyleSchema.nullable().default(null) }).strict().nullable().default(null),
    place: z.enum(['center', 'left', 'right']).default('center'),
    mobileOrder: z.enum(['holo', 'content']).default('holo'),        // no celular: holograma antes ou depois do próprio texto
    mobileSlot: z.enum(['keep', 'first', 'last']).default('keep'),   // no celular: lugar entre os outros itens da seção
    color1: hexColor.or(z.literal('')).default(''), color2: hexColor.or(z.literal('')).default(''),
    intensity: z.number().int().min(20).max(150).default(100), opacity: z.number().int().min(20).max(100).default(100),
    size: z.number().int().min(40).max(100).default(78), sizeMobile: z.number().int().min(40).max(100).default(86),
    height: z.number().int().min(240).max(900).default(460), heightMobile: z.number().int().min(200).max(700).default(340),
    particles: z.number().int().min(0).max(100).default(35),
    speed: z.number().int().min(0).max(100).default(30), direction: z.enum(['cw', 'ccw']).default('cw'),
    tilt: z.number().int().min(-30).max(30).default(8), float: z.number().int().min(0).max(100).default(40),
    beams: z.number().int().min(0).max(100).default(45), pulse: z.number().int().min(0).max(100).default(35),
    play: z.enum(['inview', 'always']).default('inview'), interactive: z.boolean().default(true), animate: z.boolean().default(true),
    alt: text(160).default('Emblema da Acanto Tech em holograma')
  }),
  /* Galeria de acabamentos em leque: as cores cadastradas do produto, lado a lado. Cor esgotada não aparece e
     produto indisponível some; 'colors' vazio = todas as cores disponíveis; 'images' troca a foto de uma cor. */
  c('finishes', {
    eyebrow: text(60).default(''), title: text(160).default(''), accent: text(120).default(''),
    items: z.array(z.object({ productId: slug, colors: z.array(z.number().int().min(0).max(30)).max(12).default([]), images: z.array(z.object({ color: z.number().int().min(0).max(30), src: mediaRef }).strict()).max(12).default([]) }).strict()).min(1).max(6),
    spread: z.number().int().min(0).max(100).default(55),
    trigger: z.enum(['enter', 'hover', 'scroll', 'none']).default('enter'),
    specs: z.number().int().min(0).max(6).default(3),
    buy: z.boolean().default(true), details: z.boolean().default(true),
    glow: z.enum(['none', 'product', 'brand']).default('product'),
    gap: z.enum(['tight', 'normal', 'airy']).default('normal'),
    display: z.enum(['fan', 'grid', 'carousel', 'cards', 'center']).default('fan'),
    price: z.boolean().default(true),
    bg: photoBgSchema.nullable().default(null), cardBg: photoBgSchema.nullable().default(null)
  }),
  /* Título Editorial: até 6 linhas, cada uma com papel semântico (antetítulo, título, título secundário, subtítulo,
     descrição) e tipografia própria. Título e título secundário formam um único <h2>; tudo continua texto. */
  c('headline', {
    lines: z.array(z.object({ id: uid, role: z.enum(HEADLINE_ROLES).default('title'), text: req(240), style: typeStyleSchema }).strict()).min(1).max(6),
    align: z.enum(['start', 'center', 'end']).default('start'), alignMobile: z.enum(['inherit', 'start', 'center']).default('inherit'),
    scaleMobile: z.number().int().min(50).max(100).default(70),
    button: button.nullable().default(null)
  }),
  // Bento: blocos de tamanhos diferentes, cada um com conteúdo do catálogo (ou próprio) e aparência própria.
  c('bento', {
    eyebrow: text(60).default(''), title: text(160).default(''), accent: text(120).default(''),
    tiles: z.array(bentoTileSchema).min(1).max(12),
    // Mosaico: modelo de composição dos primeiros blocos (os demais seguem em grade); 'auto' = encaixe livre.
    template: z.enum(BENTO_TEMPLATES).default('auto'),
    invert: z.boolean().default(false),
    main: z.string().regex(/^[a-zA-Z0-9_-]{0,40}$/).default(''),   // célula de destaque principal ('' = a primeira)
    mobile: z.enum(['auto', 'stack', 'two', 'carousel']).default('auto'),
    // Fotos dos produtos das células: as mesmas opções das prateleiras (sem fundo, integração, escolha, escala).
    photo: shelfPhotoSchema.nullable().default(null),
    photoBg: photoBgSchema.nullable().default(null),
    productId: slug.or(z.literal('')).default(''),       // produto-fonte dos blocos de produto/ficha sem produto próprio
    height: z.enum(['sm', 'md', 'lg']).default('md'),
    gap: z.enum(['tight', 'normal', 'airy']).default('normal')
  }),
  // Atendimento: produto não encontrado, encomendas, trocas. Cada assunto abre o WhatsApp com a mensagem pronta.
  c('concierge', {
    eyebrow: text(40).default(''), title: req(120), text: text(300).default(''),
    buttonLabel: req(40).default('Falar no WhatsApp'), message: req(300),
    topics: z.array(z.object({ label: req(40), message: req(300) }).strict()).max(6).default([]),
    tone: z.enum(['brand', 'panel', 'accent']).default('brand')
  }),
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
  if (v.type === 'cinema') {
    if (v.media === 'upload' && !v.video) ctx.addIssue({ code: 'custom', message: 'Envie o vídeo da vitrine' });
    if (v.media === 'youtube' && !youtube.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do YouTube inválido' });
    if (v.media === 'vimeo' && !vimeo.safeParse(v.videoId).success) ctx.addIssue({ code: 'custom', message: 'Link do Vimeo inválido' });
    if (v.media === 'image' && !v.image) ctx.addIssue({ code: 'custom', message: 'Escolha a foto de fundo' });
    if (new Set(v.badges).size !== v.badges.length) ctx.addIssue({ code: 'custom', message: 'Selo repetido' });
    if (v.image && !v.alt) ctx.addIssue({ code: 'custom', message: 'Descreva a foto de fundo' });
  }
  if (v.type === 'finishes') {
    if (new Set(v.items.map((x: any) => x.productId)).size !== v.items.length) ctx.addIssue({ code: 'custom', message: 'Produto repetido na galeria' });
    for (const it of v.items) if (new Set(it.images.map((x: any) => x.color)).size !== it.images.length) ctx.addIssue({ code: 'custom', message: 'Duas fotos para a mesma cor' });
  }
  if (v.type === 'bento' && new Set(v.tiles.map((x: any) => x.id)).size !== v.tiles.length) ctx.addIssue({ code: 'custom', message: 'Bloco repetido' });
  if (v.type === 'bento' && v.main && !v.tiles.some((x: any) => x.id === v.main)) ctx.addIssue({ code: 'custom', message: 'O destaque principal precisa ser uma célula do Bento' });
  if (v.type === 'bento') for (const t of v.tiles) if ((t.kind === 'product' || t.kind === 'specs') && !t.productId && !v.productId) ctx.addIssue({ code: 'custom', message: 'Escolha o produto do bloco (ou o produto da composição)' });
  if (v.type === 'headline') {
    if (new Set(v.lines.map((x: any) => x.id)).size !== v.lines.length) ctx.addIssue({ code: 'custom', message: 'Linha repetida' });
    if (!v.lines.some((x: any) => x.role === 'title')) ctx.addIssue({ code: 'custom', message: 'O título editorial precisa de uma linha de título' });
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
  // Fundo externo da seção (cor, degradê, foto ou vídeo), além dos fundos prontos de 'background'.
  look: z.object({ bg: bgSchema.nullable().default(null), typo: z.object({ title: typePatchSchema.nullable().default(null), text: typePatchSchema.nullable().default(null) }).strict().nullable().default(null) }).strict().nullable().default(null),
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
