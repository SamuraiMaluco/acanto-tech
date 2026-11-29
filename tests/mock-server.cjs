// Servidor de simulação para testes visuais (Playwright) sem banco, sem Prisma e sem credenciais.
// Uso: MOCK_CATALOG=empty|full MOCK_PRICES=true|false PORT=4310 node tests/mock-server.cjs
// Serve public/ e imita somente as rotas públicas de /api usadas pelo frontend.
// NÃO é usado em produção.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = process.env.MOCK_ROOT || path.join(__dirname, '..', 'public');
const mode = process.env.MOCK_CATALOG || 'full';
const show = process.env.MOCK_PRICES === 'true';
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'original-products.js'), 'utf8'), { window });
const cats = window.CATEGORIES;
const heroIds = ['iphone-17-pro-max', 'macbook-neo-13', 'moto-u2-premium', 'airpods-pro-3'];
const products = mode === 'empty' ? [] : window.PRODUCTS.map((p, i) => ({
  id: p.id, cat: p.cat, name: p.name, cond: p.cond,
  price: show ? (i % 5 === 0 ? Math.round(p.price * 0.9) : p.price) : 0,
  originalPrice: show ? p.price : 0,
  colors: p.colors, options: p.options.map(o => ({ ...o, values: o.values.map(([n, c]) => [n, show ? c : 0]) })),
  specs: p.specs, lenses: p.lenses || 2, available: i !== 3, featured: heroIds.includes(p.id),
  badge: i === 0 ? 'Lançamento' : i === 5 ? 'Últimas unidades' : '', gallery: [], videoId: ''
}));
const ends = new Date(Date.now() + 3 * 86400000 + 4 * 3600000).toISOString();
const blocks = mode === 'empty' ? [] : [
  { id: 'black-friday', kind: 'campaign', title: 'Semana Black Acanto', text: 'Preços especiais em iPhones selecionados enquanto durar o estoque.', published: true, position: 0, startsAt: null, endsAt: ends, countdown: true, productIds: products.slice(0, 5).map(p => p.id), image: '', videoId: '', accent: '#ff5a36', layout: 'carousel', discounts: {} },
  { id: 'seminovos', kind: 'shelf', title: 'Seminovos revisados', text: 'Testados pela loja, com garantia.', published: true, position: 1, startsAt: null, endsAt: null, countdown: false, productIds: products.filter(p => p.cond === 'Seminovo').map(p => p.id), image: '', videoId: '', accent: '#f7d046', layout: 'grid', discounts: {} }
];
const adminProducts = window.PRODUCTS.map((p, i) => ({ id: p.id, cat: p.cat, name: p.name, cond: p.cond, priceCents: Math.round(p.price * 100), colors: p.colors, options: p.options.map(o => ({ ...o, values: o.values.map(([n, c]) => [n, Math.round(c * 100)]) })), specs: p.specs, lenses: p.lenses || 2, published: i % 4 !== 1, available: i !== 3, featured: heroIds.includes(p.id), position: i, badge: '', gallery: [], videoId: '' }));
const adminBlocks = JSON.parse(JSON.stringify(blocks));
const media = [], audit = [];
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const json = (res, data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.writeHead(302, { Location: '/index.html' }); return res.end(); }
  if (url.pathname === '/admin') { res.writeHead(302, { Location: '/admin.html' }); return res.end(); }
  if (url.pathname === '/api/catalog') return setTimeout(() => json(res, { categories: cats, products, blocks, serverTime: Date.now(), showPrices: show }), Number(process.env.MOCK_DELAY || 150));
  const admin = process.env.MOCK_ADMIN === 'true';
  if (url.pathname === '/api/me') return json(res, admin ? { user: { name: 'Dono', email: 'dono@acanto.tech' }, admin: true, unlocked: true, google: true } : { user: null, admin: false, unlocked: false, google: true });
  if (admin && url.pathname.startsWith('/api/admin/')) {
    const route = url.pathname.slice(11);
    const body = () => new Promise(r => { let s = ''; req.on('data', c => s += c); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
    const log = (action, resource) => audit.unshift({ action, resource, createdAt: new Date().toISOString() });
    if (route === 'catalog') return json(res, { categories: cats, products: adminProducts });
    if (route === 'content' && req.method === 'GET') return json(res, adminBlocks);
    if (route === 'media') return json(res, media);
    if (route === 'audit') return json(res, audit);
    if (route === 'upload') { req.resume(); const u = '/favicon.svg?' + Date.now(); media.unshift({ url: u, createdAt: new Date().toISOString() }); log('media.upload', u); return json(res, { url: u }); }
    return body().then(b => {
      if (route === 'products') { const i = adminProducts.findIndex(p => p.id === b.id); if (i > -1) adminProducts[i] = b; else adminProducts.push(b); log(b.published ? 'product.publish' : 'product.draft', b.id); }
      else if (route === 'archive') { const p = adminProducts.find(p => p.id === b.id); if (p) p.published = false; log('product.archive', b.id); }
      else if (route === 'categories') { const i = cats.findIndex(c => c.id === b.id); if (i > -1) cats[i] = b; else cats.push(b); log('category.save', b.id); }
      else if (route === 'content') { const i = adminBlocks.findIndex(x => x.id === b.id); if (i > -1) adminBlocks[i] = b; else adminBlocks.push(b); log(b.published ? 'content.publish' : 'content.draft', b.id); }
      else if (route === 'content/delete') { const i = adminBlocks.findIndex(x => x.id === b.id); const old = adminBlocks.splice(i, 1)[0]; log('content.delete', b.id); return json(res, { ok: true, deleted: old }); }
      json(res, { ok: true });
    });
  }
  if (url.pathname.startsWith('/api/auth/')) return json(res, { message: 'E-mail ou senha incorretos.' }, 401);
  if (url.pathname.startsWith('/api/')) return json(res, { error: 'Entre para continuar' }, 401);
  const file = path.join(root, path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, ''));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(Number(process.env.PORT || 4310), () => console.log('mock on', process.env.PORT || 4310, mode));
