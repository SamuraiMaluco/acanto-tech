// Causa raiz da falha "escolho a fonte e nada muda": a lista de fontes existia em quatro lugares (servidor, painel,
// renderizador e CSS) e uma delas ficou desatualizada; a fonte nova passava pela validação e era ignorada em silêncio
// na loja. Agora há uma lista só no navegador (public/js/fonts.js), e este teste garante que servidor, CSS e arquivos
// batem com ela, e que nenhum renderizador mantém lista própria.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const win = {}; vm.runInNewContext(read('public/js/fonts.js'), { window: win });
const F = win.AcantoFonts;

test('servidor (FONT_IDS) e navegador (fonts.js) têm exatamente as mesmas fontes', () => {
  const m = read('lib/site-schema.ts').match(/export const FONT_IDS = \[([^\]]+)\]/);
  const server = m[1].match(/'([a-z-]+)'/g).map(x => x.slice(1, -1));
  assert.deepEqual([...server].sort(), [...F.ids].sort());
});

test('toda fonte (menos a padrão) tem @font-face, classe .ff-<id> e arquivo WOFF2 existente; nomes de família batem', () => {
  const css = read('public/css/fonts.css');
  for (const [id, , , stack] of F.list) {
    assert.match(css, new RegExp('\\.ff-' + id + '\\.ff-' + id + '\\[class\\]'), 'classe de ' + id);
    if (id === 'system') { assert.equal(stack, 'var(--font)'); continue; }
    const fam = stack.match(/^"([^"]+)"/)[1];
    const faces = [...css.matchAll(new RegExp('@font-face \\{ font-family: "' + fam + '"; src: url\\(([^)]+)\\)', 'g'))];
    assert.ok(faces.length, '@font-face de ' + fam);
    for (const f of faces) { const file = path.join(root, 'public', f[1]); assert.ok(fs.existsSync(file) && fs.statSync(file).size > 3000, 'arquivo ' + f[1]); }
    assert.ok(fs.existsSync(path.join(root, 'public/fonts', id + '-LICENSE.txt')), 'licença de ' + id);
  }
});

test('nenhum renderizador ou editor mantém lista de fontes própria', () => {
  for (const f of ['public/js/look.js', 'public/js/sections-premium.js', 'public/js/admin-site.js', 'public/js/sections.js', 'public/js/app.js'])
    assert.doesNotMatch(read(f), /'unbounded',\s*'syncopate'|"AT Unbounded"|\['system', 'Padrão da loja'/, f + ' deve usar window.AcantoFonts');
  for (const page of ['public/index.html', 'public/preview.html', 'public/admin.html']) {
    const h = read(page); assert.ok(h.indexOf('/js/fonts.js') > -1 && h.indexOf('/css/fonts.css') > -1, page);
  }
  for (const page of ['public/index.html', 'public/preview.html']) { const h = read(page); assert.ok(h.indexOf('/js/fonts.js') < h.indexOf('/js/look.js') && h.indexOf('/js/look.js') < h.indexOf('/js/sections-premium.js'), page + ': ordem dos scripts'); }
});
