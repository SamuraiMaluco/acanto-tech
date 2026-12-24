// Servidor de simulação para QA visual (Playwright) sem Prisma engine, sem R2 e sem credenciais.
// Usa o CÓDIGO REAL do servidor para o catálogo público (route.ts), o construtor e as promoções
// (lib/site-routes.ts), sobre o banco em memória de tests/fake-prisma.mjs.
// A sessão de administrador é simulada (MOCK_ADMIN=true): NÃO use em produção.
//
//   node --import ./tests/ts-resolve.mjs tests/mock-server.mjs
//   variáveis: PORT=4310 MOCK_CATALOG=full|empty MOCK_PRICES=true|false MOCK_ADMIN=true|false
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.MOCK_ROOT || path.join(here, '..', 'public');
const mediaDir = path.join(process.env.TMPDIR || '/tmp', 'acanto-mock-media');
fs.mkdirSync(mediaDir, { recursive: true });
process.env.SHOW_PRICES = process.env.MOCK_PRICES === 'true' ? 'true' : 'false';
process.env.BETTER_AUTH_URL = 'http://localhost:' + (process.env.PORT || 4310);
process.env.BETTER_AUTH_SECRET ||= 'mock-'.repeat(10);
const { GET } = await import('../app/api/[...path]/route.ts');
const { siteRoute } = await import('../lib/site-routes.ts');
const { useStorageBackend, readMedia, storeImage, uploadVideo } = await import('../lib/storage.ts');
// Armazenamento em disco no lugar do R2 (mesmas funções de produção por cima). MOCK_R2_FAIL=put|del|get simula falha.
const diskPath = (key) => path.join(mediaDir, key.replace(/[^a-z0-9./-]/gi, '').replace(/\.\.+/g, '.'));
useStorageBackend({
  async put(key, body) { if (process.env.MOCK_R2_FAIL === 'put') throw new Error('R2 fora do ar (simulado)'); fs.mkdirSync(path.dirname(diskPath(key)), { recursive: true }); fs.writeFileSync(diskPath(key), body); },
  async get(key) { if (process.env.MOCK_R2_FAIL === 'get') throw new Error('R2 fora do ar (simulado)'); return fs.existsSync(diskPath(key)) ? { body: fs.readFileSync(diskPath(key)) } : null; },
  async del(key) { if (process.env.MOCK_R2_FAIL === 'del') throw new Error('R2 fora do ar (simulado)'); fs.rmSync(diskPath(key), { force: true }); }
});
const { mediaRoute } = await import('../lib/media-tools.ts');
const { commerceAdmin } = await import('../lib/commerce-admin.ts');
const { loadCommerce, buildPurchase } = await import('../lib/commerce.ts');
const { productSchema, decode } = await import('../lib/catalog.ts');
const { db } = await import('../lib/db.ts');
const seoPages = await import('../lib/seo-pages.ts');
const store = db.__store;

// Catálogo de exemplo (scripts/original-products.js) no banco em memória
const win = {};
vm.runInNewContext(fs.readFileSync(path.join(here, '..', 'scripts', 'original-products.js'), 'utf8'), { window: win });
const heroIds = ['iphone-17-pro-max', 'macbook-neo-13', 'moto-u2-premium', 'airpods-pro-3'];
store.category = win.CATEGORIES.map(c => ({ ...c, short: c.short || null }));
store.product = process.env.MOCK_CATALOG === 'empty' ? [] : win.PRODUCTS.map((p, i) => ({
  id: p.id, cat: p.cat, name: p.name, cond: p.cond, priceCents: Math.round(p.price * 100), colors: JSON.stringify(p.colors),
  options: JSON.stringify(p.options.map(o => ({ ...o, values: o.values.map(([n, c]) => [n, Math.round(c * 100)]) }))), specs: JSON.stringify(p.specs),
  lenses: p.lenses || 2, published: i % 9 !== 4, available: i !== 3, featured: heroIds.includes(p.id), position: i, badge: i === 0 ? 'Lançamento' : '', gallery: '[]', videoId: '', brand: /moto/.test(p.cat) ? 'Acanto Motors' : 'Apple', model: '', sku: '', priceVisibility: 'inherit', publishedAt: new Date(Date.now() - i * 3 * 864e5), extra: JSON.stringify({ terms: ['nota-fiscal', 'garantia'], discount: i === 1 ? { enabled: true, mode: 'percent', value: 10, condition: 'pix', name: '', startsAt: null, endsAt: null } : null, colorsOut: [] }), updatedAt: new Date()
}));
store.media ||= []; store.audit ||= []; store.contentBlock ||= [];

// MOCK_MEDIA_QA=true: acervo de teste do refinamento retroativo. Fotos de estúdio com fundo removido ANTES
// do refinamento existir (sem ajustes avançados), usadas em cores, galerias, duas prateleiras e no carrossel,
// mais um PNG já transparente e uma foto opaca. Tudo pelas funções reais (storeImage/renderCutout).
if (process.env.MOCK_MEDIA_QA === 'true') {
  const sharp = (await import('sharp')).default;
  const { renderCutout } = await import('../lib/bg-removal.ts');
  fs.rmSync(mediaDir, { recursive: true, force: true }); fs.mkdirSync(mediaDir, { recursive: true });
  const studio = (body, bg = '#ececec', w = 900, h = 900) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`)).jpeg({ quality: 90 }).toBuffer();
  const phone = await studio('<rect x="300" y="110" width="300" height="680" rx="56" fill="#1d1d1f" stroke="#d9d9d9" stroke-width="7"/><circle cx="380" cy="190" r="34" fill="#3a3a3c"/>');
  const tablet = await studio('<rect x="120" y="190" width="660" height="500" rx="40" fill="#2c2c2e" stroke="#dcdcdc" stroke-width="6"/>', '#f2f2f2', 1200, 900);
  const watch = await studio('<rect x="330" y="120" width="240" height="660" rx="30" fill="#8e8e93"/><rect x="290" y="300" width="320" height="300" rx="70" fill="#111" stroke="#e5e5e5" stroke-width="6"/>');
  const mk = async (buf, name) => (await storeImage(buf, { name })).url;
  const cut = async (url, opts) => { const id = url.split('/').pop(); const src = fs.readFileSync(diskPath('products/' + id + '.webp')); const r = await renderCutout(src, opts); return (await storeImage(r.png, { sourceId: id, edit: JSON.stringify({ tool: 'remove-background', options: { tolerance: r.stats.tolerance, feather: 1, holes: false, shrink: 0, smooth: 0, decontam: 0, specks: 0, paint: null }, background: r.stats.background, quality: r.stats.quality }) })).url; };
  const P = await mk(phone, 'iphone-17-pro-max-estudio.jpg'), T = await mk(tablet, 'ipad-air-estudio.jpg'), W = await mk(watch, 'apple-watch-estudio.jpg');
  const PC = await cut(P, { tolerance: 14 }), TC = await cut(T, { tolerance: 14 }), WC = await cut(W, { tolerance: 14 });
  const png = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect x="170" y="80" width="260" height="440" rx="44" fill="#232325" stroke="#f0f0f0" stroke-width="8"/><rect x="40" y="40" width="5" height="5" fill="#ccc"/></svg>')).png().toBuffer();
  const TR = await mk(png, 'airpods-recortado.png');
  await mk(await sharp({ create: { width: 800, height: 500, channels: 3, background: '#203040' } }).jpeg().toBuffer(), 'banner-campanha.jpg');
  const setP = (id, colorSrc, gallery) => { const p = store.product.find(x => x.id === id); if (!p) return; const c = JSON.parse(p.colors); c[0][2] = colorSrc; p.colors = JSON.stringify(c); p.gallery = JSON.stringify(gallery); p.published = true; };
  const ids = store.product.filter(p => p.published).map(p => p.id);
  setP(ids[0], PC, [PC, P]); setP(ids[1], TC, [TC, T]); setP(ids[2], WC, [WC, W]); setP(ids[3], TR, [TR]);
  const shelf = (id, name, light, picks) => ({ id, position: 50 + store.siteSection.length, hidden: false, draft: null, live: JSON.stringify({ name, slot: 'meio', background: light ? 'stage' : 'none', spacing: 'normal', width: 'contained', layout: 'stack', visibility: 'all', startsAt: null, endsAt: null,
    components: [{ type: 'products', id: 'c' + id, span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null, title: name, subtitle: '', productIds: ids.slice(0, 4), hidden: [], layout: 'grid', photo: { source: 'cutout', picks } }] }) });
  store.siteSection ||= [];
  store.siteSection.push(shelf('qa-escura', 'Vitrine escura', false, [{ id: ids[0], src: PC }]), shelf('qa-clara', 'Vitrine clara', true, [{ id: ids[0], src: PC }, { id: ids[1], src: TC }]));
  globalThis.__QA_MEDIA = { P, PC, T, TC, W, WC, TR, ids };
  // MOCK_MOBILE_QA=true: cenário da auditoria mobile. Relógios com foto por cor (uma cor sem foto, como o Prata
  // do Series 11 relatado), leque de cores, Bento, vitrine com vídeo e título editorial.
  if (process.env.MOCK_MOBILE_QA === 'true') {
    const { componentSchema, sectionSchema } = await import('../lib/site-schema.ts');
    const wPhoto = (band, face = '#111') => studio(`<rect x="330" y="120" width="240" height="660" rx="30" fill="${band}"/><rect x="290" y="300" width="320" height="300" rx="70" fill="${face}" stroke="#e5e5e5" stroke-width="6"/>`);
    const wPreto = await mk(await wPhoto('#2a2a2f'), 'series-11-preto.jpg'), wRosa = await mk(await wPhoto('#f3c1cf'), 'series-11-rosa.jpg');
    const seMeia = await mk(await wPhoto('#1f2433'), 'se-3-meia-noite.jpg'), seEst = await mk(await wPhoto('#efe6d6', '#222'), 'se-3-estelar.jpg');
    const s11 = store.product.find(x => x.id === 'watch-series-11'), se3 = store.product.find(x => x.id === 'watch-se-3');
    s11.colors = JSON.stringify([['Preto', '#2a2a2f', wPreto], ['Prata', '#dcdce1'], ['Rosa', '#f3c1cf', wRosa]]); s11.gallery = JSON.stringify([wPreto, wRosa]); s11.published = true; s11.available = true;
    se3.colors = JSON.stringify([['Meia-noite', '#1f2433', seMeia], ['Estelar', '#efe6d6', seEst]]); se3.gallery = JSON.stringify([seMeia, seEst]); se3.published = true; se3.available = true;
    const video = (await uploadVideo(fs.readFileSync(process.env.MOCK_VIDEO || '/tmp/qa18/clip.mp4'), 'campanha.mp4')).url;
    const comp = (o) => componentSchema.parse({ id: 'q' + Math.random().toString(36).slice(2, 9), span: 'full', align: 'start', animation: 'none', visibility: 'all', startsAt: null, endsAt: null, ...o });
    const sec = (id, name, components, extra = {}) => ({ id, position: 40 + store.siteSection.length, hidden: false, draft: null, live: JSON.stringify(sectionSchema.parse({ name, slot: 'meio', components, ...extra })) });
    store.siteSection.push(
      sec('qa-headline', 'Título editorial', [comp({ type: 'headline', lines: [{ id: 'l1', role: 'eyebrow', text: 'Coleção Watch', style: {} }, { id: 'l2', role: 'title', text: 'TEMPO EM MOVIMENTO', style: { size: 'mega', weight: '800' } }, { id: 'l3', role: 'title2', text: 'no seu pulso', style: { size: '3xl', fill: 'none', stroke: 2 } }, { id: 'l4', role: 'text', text: 'Escolha a cor, o tamanho e fale com a gente pelo WhatsApp.', style: {} }] })]),
      // "Título e subtítulo" com fundo próprio, linha inteira e centralizado (caso relatado: margens no celular).
      sec('qa-heading', 'Título e subtítulo', [comp({ type: 'heading', id: 'qhead', eyebrow: 'Lançamento', title: 'O novo Apple Watch chegou para ficar', accent: 'no seu pulso', subtitle: 'Mais brilho, mais bateria e as cores que você escolhe. Converse com a gente e receba no mesmo dia em todo o Rio.', size: 'display', align: 'center',
        look: { typo: null, bg: { kind: 'gradient', c1: '#1b1640', c2: '#0a0a0c', angle: 160 }, pad: 'lg', radius: 'lg', border: 'inherit', shadow: 'inherit', textColor: '', mobile: null } })]),
      sec('qa-finishes', 'Acabamentos', [comp({ type: 'finishes', title: 'Escolha a sua cor', items: [{ productId: 'watch-series-11' }, { productId: 'watch-se-3' }] })]),
      sec('qa-cinema', 'Vitrine com vídeo', [comp({ type: 'cinema', title: 'Series 11', accent: 'mais brilho', text: 'Tela mais brilhante e bateria para o dia todo.', media: 'upload', video, poster: wPreto, productId: 'watch-series-11', productImage: wRosa, badges: ['GPS', 'Lacrado'], buttons: [{ label: 'Ver o relógio', style: 'primary', link: { kind: 'product', id: 'watch-series-11' } }] })]),
      sec('qa-cinema-2', 'Vitrine AirPods', [comp({ type: 'cinema', title: 'AirPods Max 2', accent: 'som imersivo', text: 'Cancelamento de ruído e áudio espacial.', media: 'upload', video, productId: 'airpods-max-2', layout: 'center', badges: ['Lacrado'], buttons: [{ label: 'Tenho interesse', style: 'primary', link: { kind: 'product', id: 'airpods-max-2' } }, { label: 'Ver modelos', style: 'ghost', link: { kind: 'product', id: 'airpods-max-2' } }] })]),
      // Holograma 3D: sozinho, com texto e botões, e ao lado de uma prateleira na mesma seção.
      sec('qa-holo-solo', 'Holograma sozinho', [comp({ type: 'hologram', id: 'holo1' })]),
      sec('qa-holo-texto', 'Holograma com texto', [comp({ type: 'hologram', id: 'holo2', place: 'left', eyebrow: 'Acanto Tech', title: 'O futuro', accent: 'nas suas mãos', text: 'Tecnologia lacrada e seminova, com nota fiscal e atendimento humano.', buttons: [{ label: 'Ver catálogo', style: 'primary', link: { kind: 'page', page: 'catalogo' } }, { label: 'Falar no WhatsApp', style: 'whatsapp', link: { kind: 'whatsapp', text: 'Olá! Vim pelo site.' } }] })]),
      sec('qa-holo-prateleira', 'Holograma e prateleira', [comp({ type: 'hologram', id: 'holo3', span: 'half', height: 420, mobileSlot: 'last' }), comp({ type: 'products', id: 'qprod', span: 'half', title: 'Relógios', layout: 'grid', productIds: ['watch-series-11', 'watch-se-3'] })]),
      sec('qa-bento', 'Bento', [comp({ type: 'bento', title: 'Destaques', template: 'main-sides', tiles: [
        { id: 't1', kind: 'product', productId: 'watch-series-11', size: 'large', showPrice: true },
        { id: 't2', kind: 'product', productId: 'watch-se-3', showPrice: true },
        { id: 't3', kind: 'text', title: 'Troca facilitada', text: 'Seu aparelho usado vale desconto.', tone: 'brand' },
        { id: 't4', kind: 'product', productId: ids[0] }] })]),
      sec('qa-carrossel', 'Relógios', [comp({ type: 'products', title: 'Relógios', layout: 'carousel', productIds: ['watch-series-11', 'watch-se-3', ids[0], ids[1], ids[2]] })])
    );
    // Carrossel do topo com os layouts que mostram a pílula de cores (monumental, lateral, minimalista), um produto
    // com 4 cores e um nome longo, como na loja publicada.
    const ipad = store.product.find(x => x.id === 'ipad-11'); ipad.name = 'iPad Pro 13" M5 Wi-Fi + Cellular 1 TB Prata-estelar'; ipad.published = true; ipad.available = true;
    const { SETTINGS_KEY } = await import('../lib/commerce.ts');
    const hs = (id, ref, layout, extra = {}) => ({ id, kind: 'product', ref, layout, align: layout === 'side' ? 'start' : 'center', swatches: true, ...extra });
    store.siteSetting ||= [];
    const cur = store.siteSetting.find(x => x.key === SETTINGS_KEY), val = cur ? JSON.parse(cur.value) : {};
    val.hero = { autoFill: false, autoplay: false, interval: 6, height: 'normal', dots: true, slides: [hs('h1', 'iphone-18-pro-max', 'monument', { bgText: 'PRO MAX' }), hs('h2', 'ipad-11', 'side'), hs('h3', 'watch-series-11', 'minimal'), hs('h4', 'iphone-16', 'classic')] };
    if (cur) cur.value = JSON.stringify(val); else store.siteSetting.push({ key: SETTINGS_KEY, value: JSON.stringify(val), updatedAt: new Date() });
    globalThis.__QA_MEDIA = { ...globalThis.__QA_MEDIA, wPreto, wRosa, seMeia, seEst, video };
  }
  console.log('QA media', JSON.stringify(globalThis.__QA_MEDIA));
}

const admin = process.env.MOCK_ADMIN === 'true';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = req => new Promise(r => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
const toRes = async (res, response, extra = {}) => { res.writeHead(response.status, { ...extra, ...Object.fromEntries(response.headers) }); res.end(Buffer.from(await response.arrayBuffer())); };

const audit = (action, resource) => store.audit.unshift({ id: randomUUID(), actor: 'mock', action, resource, createdAt: new Date() });

function multipartFile(buf, ctype) {
  const boundary = '--' + (ctype.match(/boundary=(.+)$/) || [])[1];
  const start = buf.indexOf('\r\n\r\n', buf.indexOf(boundary)) + 4, end = buf.indexOf('\r\n' + boundary, start);
  const head = buf.subarray(buf.indexOf(boundary), start).toString();
  return { data: buf.subarray(start, end), type: (head.match(/Content-Type: (.+)/i) || [])[1]?.trim() || '' };
}

// Mesmos cabeçalhos de segurança do next.config.mjs (CSP, X-Frame-Options…), para o QA rodar sob as regras reais.
const headerRules = await (await import(path.join(here, '..', 'next.config.mjs'))).default.headers();
const pageHeaders = (p) => { const out = {}; for (const r of headerRules) { const re = new RegExp('^' + r.source.replace(/\./g, '\\.').replace(/:\w+\(([^)]+)\)/g, '($1)').replace(/:path\*/, '.*').replace(/:\w+/g, '[^/]+') + '$'); if (re.test(p)) for (const x of r.headers) out[x.key] = x.value; } return out; };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    // Páginas públicas do servidor (as mesmas funções das rotas do Next.js: app/route.ts, app/produtos/[slug]…).
    const webReq = () => new Request('http://' + (req.headers.host || 'localhost') + req.url, { headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string') });
    if (url.pathname === '/index.html') { res.writeHead(308, { Location: '/' + url.search }); return res.end(); }
    if (url.pathname === '/privacidade.html') { res.writeHead(308, { Location: '/privacidade' }); return res.end(); }
    if (url.pathname === '/privacidade') return toRes(res, await (await import('../lib/legal.ts')).privacyResponse(), pageHeaders('/privacidade'));
    if (url.pathname === '/') return toRes(res, await seoPages.homePage(webReq()), pageHeaders('/'));
    const seoPath = url.pathname.match(/^\/(produtos|categorias|marcas)\/([^/]+)$/);
    if (seoPath) return toRes(res, await seoPages[{ produtos: 'productPage', categorias: 'categoryPage', marcas: 'brandPage' }[seoPath[1]]](webReq(), decodeURIComponent(seoPath[2])), pageHeaders(url.pathname));
    if (url.pathname === '/robots.txt') return send(res, 200, seoPages.robotsTxt((req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase()), 'text/plain; charset=utf-8');
    if (url.pathname === '/sitemap.xml') {
      const xmlEsc = (v) => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
      const items = (await seoPages.sitemapEntries()).map(e => '<url><loc>' + xmlEsc(e.url) + '</loc>' + (e.lastModified ? '<lastmod>' + e.lastModified.toISOString() + '</lastmod>' : '') + (e.images || []).map(i => '<image:image><image:loc>' + xmlEsc(i) + '</image:loc></image:image>').join('') + '</url>').join('');
      return send(res, 200, '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' + items + '</urlset>', 'application/xml');
    }
    // Só no servidor de simulação: liga/desliga falha do "R2" para testar a fila de limpeza no painel.
    if (url.pathname === '/__mock/r2') { process.env.MOCK_R2_FAIL = url.searchParams.get('fail') || ''; return send(res, 200, { fail: process.env.MOCK_R2_FAIL }); }
    // Só no servidor de simulação: cria uma cópia "antiga" (sem hash, como as feitas antes desta versão) de uma mídia.
    if (url.pathname === '/__mock/legacy-copy') {
      const src = store.media.find(m => m.id === url.searchParams.get('of')); if (!src) return send(res, 404, {});
      const id = randomUUID(), from = diskPath(src.kind === 'video' ? `videos/${src.id}.mp4` : `products/${src.id}${src.rev ? '-r' + src.rev : ''}.webp`);
      fs.copyFileSync(from, diskPath(`products/${id}.webp`));
      store.media.push({ id, kind: 'image', mime: 'image/webp', size: src.size, rev: 0, createdAt: new Date(), sourceId: src.sourceId || null, edit: src.edit || null });
      return send(res, 200, { url: '/api/media/' + id });
    }
    if (url.pathname === '/__qa' && globalThis.__QA_MEDIA) return send(res, 200, globalThis.__QA_MEDIA);
    if (url.pathname === '/api/catalog') return toRes(res, await GET(new Request('http://x/api/catalog'), { params: Promise.resolve({ path: ['catalog'] }) }));
    if (url.pathname.startsWith('/api/media/')) {
      const id = url.pathname.split('/').pop(), m = /^[a-f0-9-]{36}$/.test(id) ? await readMedia(id) : null;
      if (!m) return send(res, 404, { error: 'Mídia não encontrada' });
      return send(res, 200, Buffer.from(m.body), m.mime);
    }
    if (url.pathname === '/api/me') return send(res, 200, admin ? { user: { name: 'Dono', email: 'dono@acanto.tech' }, admin: true, unlocked: true, google: true } : { user: null, admin: false, unlocked: false, google: true });
    if (url.pathname.startsWith('/api/auth/')) return send(res, 401, { message: 'E-mail ou senha incorretos.', code: 'INVALID_EMAIL_OR_PASSWORD' });
    if (url.pathname.startsWith('/api/admin/') && admin) {
      const p = url.pathname.slice(5), body = req.method === 'GET' ? null : await readBody(req);
      const request = new Request('http://x' + req.url, { method: req.method, body: body && body.length ? body : undefined });
      try {
        const r = await siteRoute(p, req.method, request, 'mock-admin', (d, s = 200) => Response.json(d, { status: s }), (s, e) => Response.json({ error: e }, { status: s }), async (a, r) => audit(a, r));
        if (r) return toRes(res, r);
        // Ferramentas da biblioteca (remover fundo, excluir, duplicidades, limpeza), com o disco no lugar do R2.
        const rm = await mediaRoute(p, req.method, new Request('http://x' + req.url, { method: req.method, body: body && body.length ? body : undefined }), (d, s = 200) => Response.json(d, { status: s }), (s, e) => Response.json({ error: e }, { status: s }), async (a, r) => audit(a, r));
        if (rm) return toRes(res, rm);
        const r2 = await commerceAdmin(p, req.method, new Request('http://x' + req.url, { method: req.method, body: body && body.length ? body : undefined }), (d, s = 200) => Response.json(d, { status: s }), (s, e) => Response.json({ error: e }, { status: s }), async (a, r) => audit(a, r), 'mock-admin');
        if (r2) return toRes(res, r2);
        if (p === 'admin/products' && req.method === 'POST') {
          const b = productSchema.parse(JSON.parse(body)); const i = store.product.findIndex(x => x.id === b.id); const old = store.product[i];
          const row = { ...b, colors: JSON.stringify(b.colors), options: JSON.stringify(b.options), specs: JSON.stringify(b.specs), gallery: JSON.stringify(b.gallery), extra: JSON.stringify(b.extra), publishedAt: old?.publishedAt || (b.published ? new Date() : null), updatedAt: new Date() };
          if (i > -1) store.product[i] = row; else store.product.push(row); audit(b.published ? 'product.publish' : 'product.draft', b.id); return send(res, 200, { ok: true });
        }
      } catch (e) { return send(res, 400, { error: e.name === 'ZodError' ? (e.issues[0].code === 'custom' ? e.issues[0].message : 'Dados inválidos; confira os campos') : 'Não foi possível concluir', field: e.issues?.[0]?.path?.join('.') || '' }); }
      if (p === 'admin/catalog') return send(res, 200, { categories: store.category, products: [...store.product].sort((a, b) => a.position - b.position).map(decode) });
      if (p === 'admin/content') return send(res, 200, req.method === 'GET' ? store.contentBlock.map(r => JSON.parse(r.payload)) : { ok: true });
      if (p === 'admin/media') return send(res, 200, [...store.media].sort((a, b) => b.createdAt - a.createdAt).map(m => ({ url: '/api/media/' + m.id, kind: m.kind, size: m.size, createdAt: m.createdAt, source: m.sourceId ? '/api/media/' + m.sourceId : null, edited: !!m.sourceId })));
      if (p === 'admin/audit') return send(res, 200, store.audit.slice(0, 100));
      if (p === 'admin/upload' || p === 'admin/upload-video') {
        // Mesmas funções de produção (pipeline, SHA-256, reaproveitamento, fila de limpeza); só o R2 é trocado por disco.
        const f = multipartFile(body, req.headers['content-type'] || ''), video = p.endsWith('video');
        const srcField = (body.toString('latin1').match(/name="source"\r\n\r\n(\/api\/media\/[a-f0-9-]{36})/) || [])[1];
        const srcRow = srcField && store.media.find(m => m.id === srcField.split('/').pop());
        try {
          const r = video ? await uploadVideo(f.data) : srcRow ? await storeImage(f.data, { sourceId: srcRow.sourceId || srcRow.id, edit: '{"tool":"import"}' }) : await storeImage(f.data);
          if (!r.reused) audit('media.upload', r.url);
          return send(res, 200, { url: r.url, kind: video ? 'video' : 'image', reused: r.reused, source: srcRow ? '/api/media/' + (srcRow.sourceId || srcRow.id) : null });
        } catch (e) { return send(res, e.name === 'StorageError' ? 502 : 400, { error: e.name === 'StorageError' ? e.message : video ? 'Envie um vídeo MP4 (H.264) ou WebM' : 'Imagem inválida' }); }
      }
      if (p === 'admin/products/quick') { const b = JSON.parse(body); for (const it of b.items) { const r = store.product.find(x => x.id === it.id); if (!r) return send(res, 400, { error: 'Produto não encontrado.' }); if (typeof it.priceCents === 'number') r.priceCents = it.priceCents; if (typeof it.available === 'boolean') r.available = it.available; } audit('product.quick', String(b.items.length)); return send(res, 200, { ok: true, count: b.items.length }); }
      if (p === 'admin/archive') { const b = JSON.parse(body); const r = store.product.find(x => x.id === b.id); if (r) r.published = false; return send(res, 200, { ok: true }); }
      if (p === 'admin/categories') { const b = JSON.parse(body); const i = store.category.findIndex(x => x.id === b.id); if (i > -1) store.category[i] = { ...store.category[i], ...b }; else store.category.push({ position: store.category.length, ...b }); audit('category.save', b.id); return send(res, 200, { ok: true }); }
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/purchase') {
      const b = JSON.parse(await readBody(req)); const c = await loadCommerce(); const product = store.product.find(x => x.id === b.id) || null;
      const r = buildPurchase({ id: b.id, color: b.color, opts: b.opts, qty: b.qty ?? 1, payment: b.payment || '', seen: b.seen }, { product, others: c.products, settings: c.settings, show: c.show, offers: c.offers, catName: c.cats.find(x => x.id === product?.cat)?.name || '', origin: 'http://localhost:' + (process.env.PORT || 4310) });
      if (!r.ok) { const { ok, status, ...rest } = r; return send(res, status, rest); }
      return send(res, 200, { url: 'https://wa.me/5521991685763?text=' + encodeURIComponent(r.lines.join('\n')), message: r.lines.join('\n'), total: r.total, offer: r.offer });
    }
    if (url.pathname === '/api/favorites' && admin) {
      store.favorite ||= []; if (req.method === 'POST') { const b = JSON.parse(await readBody(req)); store.favorite = store.favorite.filter(f => !(b.remove || []).includes(f)); for (const id of b.add || []) if (!store.favorite.includes(id)) store.favorite.push(id); }
      return send(res, 200, { ids: store.favorite });
    }
    if (url.pathname.startsWith('/api/')) return send(res, 401, { error: 'Entre para continuar' });
    const file = path.join(root, path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, '404', 'text/plain');
    res.writeHead(200, { ...pageHeaders(url.pathname), 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) { console.error(e); send(res, 500, { error: String(e) }); }
}).listen(Number(process.env.PORT || 4310), () => console.log('mock on', process.env.PORT || 4310));
