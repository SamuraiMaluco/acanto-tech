const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const read=f=>fs.readFileSync(f,'utf8');
test('scripts públicos têm sintaxe válida',()=>{for(const f of fs.readdirSync('public/js'))if(f.endsWith('.js'))new vm.Script(read('public/js/'+f),{filename:f})});
test('arquivos originais essenciais e novas interfaces existem',()=>{for(const f of ['public/index.html','public/trocas.html','public/privacidade.html','public/css/styles.css','public/css/admin.css','public/favicon.svg','scripts/original-products.js','public/admin.html','public/reset.html','DESIGN.md','REGRESSION.md'])assert.ok(fs.existsSync(f),f)});
test('HTML sem scripts inline nem handlers inline (compatível com a CSP script-src self)',()=>{for(const f of fs.readdirSync('public').filter(f=>f.endsWith('.html'))){const h=read('public/'+f);assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(h),f+': script inline');assert.ok(!/\son[a-z]+\s*=/i.test(h),f+': handler inline')}});
test('nenhum script externo ou CDN',()=>{for(const f of fs.readdirSync('public').filter(f=>f.endsWith('.html')))assert.ok(!/<script[^>]+src=["']https?:/i.test(read('public/'+f)),f)});
test('a página inicial não depende de produtos para existir',()=>{const h=read('public/index.html');assert.match(h,/id="hero-title"/);const js=read('public/js/app.js');assert.match(js,/brandSlides/);assert.match(js,/Catálogo em atualização/);assert.ok(!/Nosso catálogo está sendo atualizado/.test(js),'retorno antecipado antigo removido')});
test('aparelho 3D preservado na abertura curta (CSS 3D, sem bibliotecas pesadas) e fora da rolagem',()=>{const js=read('public/js/intro.js'),css=read('public/css/intro.css'),gate=read('public/js/intro-gate.js');assert.match(js,/rotateY\(/);assert.match(js,/requestAnimationFrame/);assert.match(css,/preserve-3d/);assert.match(css,/perspective/);assert.match(gate,/localStorage/);assert.match(gate,/prefers-reduced-motion/);assert.match(js,/Pular abertura/);assert.ok(!/addEventListener\('scroll', request/.test(read('public/js/app.js')),'a animação não controla mais a rolagem');assert.ok(!/preserve-3d/.test(read('public/css/styles.css')),'estilos do 3D só carregam com a abertura');const pkg=JSON.parse(read('package.json'));for(const d of ['three','gsap','@react-three/fiber'])assert.ok(!pkg.dependencies[d],d)});
test('movimento reduzido respeitado',()=>{assert.match(read('public/css/styles.css'),/prefers-reduced-motion/);assert.match(read('public/js/app.js'),/prefers-reduced-motion/)});
test('migrations anteriores preservadas e nova migration só acrescenta colunas',()=>{const dirs=fs.readdirSync('prisma/migrations').filter(d=>!d.endsWith('.toml'));for(const d of ['20261129000000_initial','20261129010000_content','20261129020000_product_media'])assert.ok(dirs.includes(d),d);const sql=read('prisma/migrations/20261129020000_product_media/migration.sql');assert.ok(!/\bDROP\b|\bDELETE\s+FROM\b|\bUPDATE\s+"|\bRENAME\b/i.test(sql.replace(/--.*$/gm,'')))});
test('painel, construtor e blocos não interpretam conteúdo administrativo como HTML',()=>{const allowed=[/^chosen\.map\(card\)/,/^list\.map\(ctx\.card\)/,/^list\.map\(function \(p\) \{ return ctx\.card\(p, mode\)/,/^list\.map\(function \(p\) \{ return ctx\.card\(p, mode, photo \|\| null\)/,/^ctx\.navHTML\(/,/^ctx\.priceLine\(/,/^ctx\.art\(/,/^ctx\.waIcon/,/^(window\.AcantoInstitutional|I)\.icon\([a-z.]+\)$/,/^'</,/^"</,/^GOOGLE/];for(const f of ['public/js/admin.js','public/js/admin-site.js','public/js/admin-products.js','public/js/admin-media.js','public/js/preview.js','public/js/content.js','public/js/sections.js','public/js/sections-premium.js','public/js/auth-ui.js']){const js=read(f);for(const m of js.matchAll(/\.innerHTML\s*=\s*([^;]+)/g)){const rhs=m[1].trim();assert.ok(allowed.some(r=>r.test(rhs)),f+': innerHTML com conteúdo dinâmico: '+rhs.slice(0,60))}}});
test('arquivos novos do construtor existem e a pré-visualização só pode ser emoldurada pela mesma origem',()=>{for(const f of ['public/preview.html','public/js/preview.js','public/js/sections.js','public/js/admin-site.js','public/js/pricing.js','lib/site-schema.ts','lib/site-routes.ts','prisma/migrations/20261129030000_site_builder/migration.sql'])assert.ok(fs.existsSync(f),f);const cfg=read('next.config.mjs');assert.match(cfg,/preview\.html/);assert.match(cfg,/frame-ancestors \$\{frameAncestors\}/);assert.match(read('public/js/preview.js'),/e\.origin !== location\.origin/)});
test('migrations do construtor e do editor só criam tabelas e colunas',()=>{for(const m of ['20261129040000_site_settings']){const q=read('prisma/migrations/'+m+'/migration.sql').replace(/--.*$/gm,'');assert.ok(!/\bDROP\b|\bDELETE\s+FROM\b|\bUPDATE\s+"|\bRENAME\b/i.test(q),m)}const sql=read('prisma/migrations/20261129030000_site_builder/migration.sql').replace(/--.*$/gm,'');assert.ok(!/\bDROP\b|\bDELETE\s+FROM\b|\bUPDATE\s+"|\bRENAME\b/i.test(sql))});
test('sem glifos unicode como ícones nos scripts da vitrine e do painel',()=>{for(const f of ['public/js/app.js','public/js/content.js','public/js/sections.js','public/js/admin.js','public/js/admin-site.js','public/js/admin-products.js','public/js/admin-media.js','public/js/preview.js'])assert.ok(!/['"](×|‹|›|▶|❚❚|✓)['"]/.test(read(f)),f)});
test('seed de demonstração continua não publicado por padrão',()=>{assert.match(read('scripts/seed.cjs'),/published:process\.env\.SEED_PUBLISH==='true'/)});
test('cabeçalhos: o painel emoldura só a própria pré-visualização; ninguém emoldura o painel nem a loja',async()=>{
  const cfg=(await import(path.resolve('next.config.mjs'))).default;const rules=await cfg.headers();
  const get=(page,key)=>{let v;for(const r of rules){const re=new RegExp('^'+r.source.replace(/\./g,'\\.').replace(/:\w+\(([^)]+)\)/g,'($1)').replace(/:path\*/,'.*').replace(/:\w+/g,'[^/]+')+'$');if(re.test(page))for(const x of r.headers)if(x.key===key)v=x.value}return v};
  const dir=(c,d)=>(c.split('; ').find(x=>x.startsWith(d+' '))||'').slice(d.length+1);
  const admin=get('/admin.html','Content-Security-Policy'),store=get('/index.html','Content-Security-Policy'),pv=get('/preview.html','Content-Security-Policy');
  assert.match(dir(admin,'frame-src'),/'self'/);assert.equal(dir(admin,'frame-ancestors'),"'none'");assert.equal(get('/admin.html','X-Frame-Options'),'DENY');
  assert.doesNotMatch(dir(store,'frame-src'),/'self'|\*/);assert.equal(dir(store,'frame-ancestors'),"'none'");assert.equal(get('/index.html','X-Frame-Options'),'DENY');
  assert.equal(dir(pv,'frame-ancestors'),"'self'");assert.equal(get('/preview.html','X-Frame-Options'),'SAMEORIGIN');assert.equal(get('/preview.html','X-Robots-Tag'),'noindex, nofollow');
  for(const p of ['/reset.html','/privacidade.html','/trocas.html','/api/catalog'])assert.equal(get(p,'X-Frame-Options'),'DENY',p);
  for(const c of [admin,store,pv])assert.doesNotMatch(c,/\s\*(\s|;|$)|https?:\/\/\*/);
});
test('galeria do produto deduplica pela mídia, não pela posição',()=>{const s=read('public/js/app.js');assert.match(s,/function mediaKey\(/);assert.match(s,/function galleryItems\(/);assert.doesNotMatch(s,/p\.gallery\[state\.view\]/)});
test('rotas do App Router sem conflito: cada caminho tem só um page.tsx ou route.ts',()=>{
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
  const seen={};for(const f of walk('app')){const m=f.match(/^(.*)[\/\\](page|route)\.(tsx?|jsx?)$/);if(!m)continue;const dir=m[1].replace(/[\/\\]\([^)]+\)/g,'');assert.ok(!seen[dir],`${seen[dir]} e ${f} respondem pelo mesmo caminho`);seen[dir]=f;}
  assert.ok(fs.existsSync('app/route.ts'),'a página inicial rastreável (app/route.ts) existe');
});
test('links de vídeo: formatos oficiais do YouTube e do Vimeo; outros domínios recusados',()=>{
  const src=read('public/js/admin.js');const fn=n=>{const i=src.indexOf('function '+n+'(');return new Function(src.slice(i,src.indexOf('\n  }\n',i)+4)+';return '+n)()};
  const yt=fn('ytId'),vm=fn('vimeoId');
  for(const v of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s','https://youtu.be/dQw4w9WgXcQ?si=abc','https://www.youtube.com/shorts/dQw4w9WgXcQ','https://m.youtube.com/watch?v=dQw4w9WgXcQ','https://www.youtube.com/embed/dQw4w9WgXcQ','https://www.youtube.com/live/dQw4w9WgXcQ','youtube.com/watch?v=dQw4w9WgXcQ','dQw4w9WgXcQ'])assert.equal(yt(v),'dQw4w9WgXcQ',v);
  for(const v of ['https://evil.com/watch?v=dQw4w9WgXcQ','https://www.youtube.com/@canal','<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ">','javascript:alert(1)'])assert.ok(!yt(v),v);
  assert.equal(vm('https://vimeo.com/76979871'),'76979871');assert.equal(vm('https://player.vimeo.com/video/76979871'),'76979871');assert.ok(!vm('https://evil.com/76979871'));
});
test('vídeo do YouTube: carrega só no clique, em modo de privacidade, com saída para a plataforma',()=>{
  const s=read('public/js/sections.js');assert.match(s,/youtube-nocookie\.com/);assert.match(s,/Assistir no YouTube/);assert.match(s,/play\.addEventListener\('click'/);
  assert.doesNotMatch(s,/innerHTML\s*=\s*[^;]*iframe/);
});
test('editor do site carrega todas as configurações de página que o servidor publica (carrossel incluído)',()=>{
  const server=read('lib/site-routes.ts').match(/const PAGE_SETTINGS = \[([^\]]*)\]/)[1].match(/'(\w+)'/g).map(s=>s.slice(1,-1)).sort();
  const panel=read('public/js/admin-site.js').match(/var PAGE_KEYS = \[([^\]]*)\]/)[1].match(/'(\w+)'/g).map(s=>s.slice(1,-1)).sort();
  assert.deepEqual(panel,server);assert.ok(panel.includes('hero'));
});
test('ícone do site: arquivos, tamanhos, manifesto e tags em todas as páginas',()=>{
  const dim=f=>{const b=fs.readFileSync(path.resolve(f));assert.equal(b.toString('latin1',1,4),'PNG',f);return [b.readUInt32BE(16),b.readUInt32BE(20)]};
  for(const [f,s] of [['public/icons/icon-32.png',32],['public/icons/icon-48.png',48],['public/apple-touch-icon.png',180],['public/icons/icon-192.png',192],['public/icons/icon-512.png',512],['public/icons/icon-maskable-512.png',512]])assert.deepEqual(dim(f),[s,s],f);
  const ico=fs.readFileSync(path.resolve('public/favicon.ico'));assert.equal(ico.readUInt16LE(2),1);assert.deepEqual([...Array(ico.readUInt16LE(4))].map((_,i)=>ico[6+i*16]||256).sort((a,b)=>a-b),[16,32,48]);
  const man=JSON.parse(read('public/site.webmanifest'));assert.equal(man.name,'Acanto Tech');
  for(const i of man.icons)assert.ok(fs.existsSync(path.resolve('public'+i.src)),i.src);assert.ok(man.icons.some(i=>i.purpose==='maskable'));
  for(const f of fs.readdirSync('public').filter(f=>f.endsWith('.html'))){const h=read('public/'+f);
    for(const t of ['href="/favicon.ico"','rel="apple-touch-icon"','rel="manifest"','href="/icons/icon-192.png"'])assert.ok(h.includes(t),f+': '+t);
    assert.ok(!h.includes('favicon.svg'),f+': favicon antigo');}
});
