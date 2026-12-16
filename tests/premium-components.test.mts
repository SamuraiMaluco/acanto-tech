// Composição premium: componentes novos validados no servidor, sem HTML/CSS/URL livre, com retrocompatibilidade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { componentSchema, heroSlideSchema, references } from '../lib/site-schema';

const u = (n: number) => '/api/media/00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const base = { id: 'c1', span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null };
const ok = (x: unknown) => componentSchema.safeParse({ ...base, ...(x as object) });

test('retrocompatível: componentes e slides antigos continuam válidos e com os padrões de sempre', () => {
  const h = componentSchema.parse({ ...base, type: 'heading', title: 'Novidades', subtitle: '', size: 'lg' }) as any;
  assert.equal(h.accent, ''); assert.equal(h.eyebrow, ''); assert.equal(h.outline, false); assert.equal(h.motion, null);
  const b = componentSchema.parse({ ...base, type: 'benefits', title: '', items: [{ title: 'Nota fiscal', text: '' }] }) as any;
  assert.equal(b.items[0].icon, null); assert.equal(b.layout, 'grid');
  const s = heroSlideSchema.parse({ id: 's1', kind: 'product', ref: 'iphone-17' }) as any;
  assert.equal(s.layout, 'classic'); assert.equal(s.glowColor, ''); assert.equal(s.swatches, true);
  for (const a of ['fade', 'rise']) assert.ok(ok({ type: 'divider', style: 'line', animation: a }).success);
});

test('animação: só valores da lista, com intensidade/velocidade/direção fechadas', () => {
  assert.ok(ok({ type: 'divider', style: 'line', animation: 'stagger', motion: { speed: 'slow', intensity: 'strong', direction: 'left', delay: 300, repeat: true } }).success);
  assert.ok(!ok({ type: 'divider', style: 'line', animation: 'shake' }).success);
  assert.ok(!ok({ type: 'divider', style: 'line', animation: 'fade', motion: { speed: '2s' } }).success);
  assert.ok(!ok({ type: 'divider', style: 'line', animation: 'fade', motion: { delay: 5000 } }).success);
  assert.ok(!ok({ type: 'divider', style: 'line', animation: 'fade', motion: { css: 'transform: x' } }).success, 'campo extra recusado');
});

test('hero: composição, iluminação e fundo só com valores tipados (cor #rrggbb)', () => {
  assert.ok(heroSlideSchema.safeParse({ id: 's1', kind: 'product', ref: 'x', layout: 'monument', bgText: 'Acanto Tech', typeStyle: 'outline', glowColor: '#7a1f2b', glow: 80, backdrop: 'gradient', c1: '#111111', c2: '#000000' }).success);
  assert.ok(!heroSlideSchema.safeParse({ id: 's1', kind: 'product', ref: 'x', glowColor: 'red; background:url(x)' }).success);
  assert.ok(!heroSlideSchema.safeParse({ id: 's1', kind: 'product', ref: 'x', layout: 'html' }).success);
  assert.ok(!heroSlideSchema.safeParse({ id: 's1', kind: 'product', ref: 'x', glow: 150 }).success);
});

test('vitrine cinematográfica: mídia da biblioteca ou vídeo validado, botões só com destinos internos', () => {
  const c = { type: 'cinema', title: 'AirPods', accent: 'Spatial Audio', media: 'upload', video: u(1), specs: ['USB-C'], features: ['Cancelamento ativo de ruído'], buttons: [{ label: 'Negociar', link: { kind: 'product', id: 'airpods-pro-3' } }], productId: 'airpods-pro-3' };
  assert.ok(ok(c).success);
  assert.ok(!ok({ ...c, video: '' }).success, 'vídeo próprio exige arquivo');
  assert.ok(!ok({ ...c, video: 'https://cdn.x.com/v.mp4' }).success, 'nada fora da biblioteca');
  assert.ok(ok({ ...c, media: 'youtube', video: '', videoId: 'dQw4w9WgXcQ' }).success);
  assert.ok(!ok({ ...c, media: 'youtube', videoId: 'javascript:x' }).success);
  assert.ok(!ok({ ...c, media: 'image', image: u(2), alt: '' }).success, 'foto de fundo precisa de descrição');
  assert.ok(!ok({ ...c, buttons: [{ label: 'x', link: { kind: 'url', url: 'https://x.com' } }] }).success, 'botão não aceita endereço externo');
  assert.ok(!ok({ ...c, dim: 95 }).success);
  const r = references({ name: 'x', components: [componentSchema.parse({ ...base, ...c })] } as any);
  assert.ok(r.products.includes('airpods-pro-3') && r.media.includes(u(1).split('/').pop()!));
});

test('galeria de acabamentos: produto conferido na publicação, cores por índice, foto de cor só da biblioteca', () => {
  const f = { type: 'finishes', items: [{ productId: 'iphone-18-pro-max', colors: [0, 2], images: [{ color: 2, src: u(3) }] }] };
  assert.ok(ok(f).success);
  assert.ok(!ok({ ...f, items: [] }).success);
  assert.ok(!ok({ ...f, items: [f.items[0], f.items[0]] }).success, 'produto repetido');
  assert.ok(!ok({ ...f, items: [{ productId: 'x', images: [{ color: 1, src: u(3) }, { color: 1, src: u(4) }] }] }).success, 'duas fotos para a mesma cor');
  assert.ok(!ok({ ...f, items: [{ productId: 'x', images: [{ color: 1, src: 'data:image/png;base64,AA' }] }] }).success);
  assert.ok(!ok({ ...f, spread: 120 }).success);
  const r = references({ name: 'x', components: [componentSchema.parse({ ...base, ...f })] } as any);
  assert.ok(r.products.includes('iphone-18-pro-max') && r.media.includes(u(3).split('/').pop()!));
});

test('bento: blocos tipados, tamanhos fechados, referência e destino validados', () => {
  const t = (x: object) => ({ id: 't' + Math.random().toString(36).slice(2, 8), ...x });
  const b = { type: 'bento', tiles: [t({ kind: 'category', ref: 'iphone', size: 'large' }), t({ kind: 'product', productId: 'macbook-air', size: 'wide' }), t({ kind: 'contact', size: 'square', text: 'Olá!' }), t({ kind: 'image', image: u(5), alt: 'Loja', size: 'panorama' }), t({ kind: 'countdown', until: '2027-01-01T00:00:00.000Z', title: 'Black Friday' })] };
  assert.ok(ok(b).success, JSON.stringify(ok(b).error?.issues?.[0]));
  assert.ok(!ok({ type: 'bento', tiles: [t({ kind: 'product' })] }).success, 'produto obrigatório');
  assert.ok(!ok({ type: 'bento', tiles: [t({ kind: 'image', image: u(5) })] }).success, 'foto sem descrição');
  assert.ok(!ok({ type: 'bento', tiles: [t({ kind: 'text', title: 'x', size: 'giant' })] }).success);
  assert.ok(!ok({ type: 'bento', tiles: [t({ kind: 'text', title: 'x', button: { label: 'a', link: { kind: 'page', page: 'catalogo' } }, link: { kind: 'page', page: 'sobre' } })] }).success, 'botão e bloco clicável juntos');
  assert.ok(!ok({ type: 'bento', tiles: Array.from({ length: 13 }, () => t({ kind: 'text', title: 'x' })) }).success, 'até 12 blocos');
  const r = references({ name: 'x', components: [componentSchema.parse({ ...base, ...b })] } as any);
  assert.ok(r.products.includes('macbook-air') && r.media.includes(u(5).split('/').pop()!));
});

test('atendimento e benefícios: mensagem obrigatória, ícones só da biblioteca do código', () => {
  assert.ok(ok({ type: 'concierge', title: 'Procura outra configuração?', message: 'Olá!', topics: [{ label: 'Encomenda', message: 'Quero encomendar' }] }).success);
  assert.ok(!ok({ type: 'concierge', title: 'x', message: '' }).success);
  assert.ok(ok({ type: 'benefits', items: [{ title: 'Nota fiscal', icon: 'receipt', link: { kind: 'page', page: 'trocas' } }], layout: 'cards' }).success);
  assert.ok(!ok({ type: 'benefits', items: [{ title: 'x', icon: '<svg onload=alert(1)>' }] }).success);
  assert.ok(!ok({ type: 'heading', title: 'x', accent: 'y', size: 'giant' }).success);
});

test('título editorial: linhas tipadas, fontes da biblioteca, contorno exige espessura, sem CSS livre', () => {
  const ln = (role: string, text: string, style: object = {}) => ({ id: 'l' + Math.random().toString(36).slice(2, 8), role, text, style });
  const h = { type: 'headline', lines: [ln('eyebrow', 'Imersão'), ln('title', 'Experiência', { font: 'unbounded', size: '3xl', weight: '800' }), ln('title2', 'em movimento', { font: 'unbounded', fill: 'none', stroke: 2, strokeColor: '#f5f5f7' })] };
  assert.ok(ok(h).success, JSON.stringify(ok(h).error?.issues?.[0]));
  assert.ok(!ok({ ...h, lines: [ln('subtitle', 'x')] }).success, 'precisa de uma linha de título');
  assert.ok(!ok({ ...h, lines: [ln('title', 'x', { fill: 'none', stroke: 0 })] }).success, 'sem preenchimento e sem contorno some');
  assert.ok(!ok({ ...h, lines: [ln('title', 'x', { font: 'Comic Sans' })] }).success, 'só fontes da biblioteca');
  assert.ok(!ok({ ...h, lines: [ln('title', 'x', { color: 'red' })] }).success);
  assert.ok(!ok({ ...h, lines: [ln('title', 'x', { css: 'color:red' })] }).success, 'campo extra recusado');
  assert.ok(!ok({ ...h, lines: Array.from({ length: 7 }, () => ln('title', 'x')) }).success, 'até 6 linhas');
});

test('vitrine em camadas, mosaico e exposição de acabamentos: opções novas tipadas e retrocompatíveis', () => {
  const cin = { type: 'cinema', title: 'AirPods', media: 'color', bgStyle: 'gradient', c1: '#101010', c2: '#000000', badges: ['Lacrado'], layer: { pos: 'free', x: 70, y: 55, size: 90, opacity: 90, shadow: 'glow', z: 'behind', radius: 8, float: true, rotate: -6 } };
  assert.ok(ok(cin).success, JSON.stringify(ok(cin).error?.issues?.[0]));
  assert.ok(!ok({ ...cin, layer: { ...cin.layer, x: 150 } }).success);
  assert.ok(!ok({ ...cin, badges: ['A', 'A'] }).success, 'selo repetido');
  assert.equal((componentSchema.parse({ ...base, type: 'cinema', title: 'x', media: 'upload', video: u(1) }) as any).layer, null, 'vitrine antiga sem camada própria');
  const t = (x: object) => ({ id: 't' + Math.random().toString(36).slice(2, 8), ...x });
  const b = { type: 'bento', template: 'main-sides', invert: true, productId: 'apple-watch', tiles: [t({ kind: 'product' }), t({ kind: 'specs', specs: 5 }), t({ kind: 'list', items: ['Nota fiscal', 'Garantia'], mobileOrder: 1 })] };
  assert.ok(ok(b).success, JSON.stringify(ok(b).error?.issues?.[0]));
  assert.ok(!ok({ ...b, productId: '' }).success, 'bloco de produto sem produto nem produto da composição');
  assert.ok(!ok({ ...b, template: 'grid-html' }).success);
  assert.equal((componentSchema.parse({ ...base, type: 'bento', tiles: [t({ kind: 'text', title: 'x' })] }) as any).template, 'auto');
  const f = { type: 'finishes', items: [{ productId: 'x' }], display: 'center', bg: { style: 'light' }, cardBg: { style: 'color', c1: '#ffffff' } };
  assert.ok(ok(f).success);
  assert.ok(!ok({ ...f, display: 'wheel' }).success);
  assert.equal((componentSchema.parse({ ...base, type: 'finishes', items: [{ productId: 'x' }] }) as any).display, 'fan');
});
