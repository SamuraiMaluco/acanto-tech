/* Biblioteca de fontes da loja: FONTE ÚNICA da verdade para o navegador (loja, prévia e painel).
   Cada id precisa existir também em lib/site-schema.ts (FONT_IDS, validação do servidor) e em css/fonts.css
   (@font-face com o arquivo em /fonts e a classe .ff-<id>). tests/fonts-registry.test.cjs confere as três
   listas e os arquivos: uma fonte esquecida em qualquer lugar quebra o teste, em vez de ser ignorada em silêncio.
   'system' = a fonte principal da loja (a da identidade visual; sem identidade, a do sistema). */
(function () {
  'use strict';
  var LIST = [
    ['system', 'Padrão da loja', 'Comercial', 'var(--font)'],
    ['outfit', 'Outfit', 'Comercial', '"AT Outfit", var(--font-sys)'],
    ['poppins', 'Poppins', 'Comercial', '"AT Poppins", var(--font-sys)'],
    ['roboto', 'Roboto', 'Comercial', '"AT Roboto", var(--font-sys)'],
    ['inter', 'Inter', 'Minimalista', '"AT Inter", var(--font-sys)'],
    ['manrope', 'Manrope', 'Minimalista', '"AT Manrope", var(--font-sys)'],
    ['dm-sans', 'DM Sans', 'Minimalista', '"AT DM Sans", var(--font-sys)'],
    ['unbounded', 'Unbounded', 'Futurista', '"AT Unbounded", var(--font-sys)'],
    ['syncopate', 'Syncopate', 'Futurista', '"AT Syncopate", var(--font-sys)'],
    ['syne', 'Syne', 'Futurista', '"AT Syne", var(--font-sys)'],
    ['space-grotesk', 'Space Grotesk', 'Tecnológica', '"AT Space Grotesk", var(--font-sys)'],
    ['sora', 'Sora', 'Tecnológica', '"AT Sora", var(--font-sys)'],
    ['archivo-black', 'Archivo Black', 'Industrial', '"AT Archivo Black", "Arial Black", sans-serif'],
    ['oswald', 'Oswald', 'Industrial', '"AT Oswald", "Arial Narrow", sans-serif'],
    ['montserrat', 'Montserrat', 'Editorial', '"AT Montserrat", var(--font-sys)'],
    ['playfair-display', 'Playfair Display', 'Editorial', '"AT Playfair Display", Georgia, serif'],
    ['bebas-neue', 'Bebas Neue', 'Monumental', '"AT Bebas Neue", Impact, "Arial Narrow", sans-serif']
  ];
  var stack = {}, ids = [];
  LIST.forEach(function (f) { stack[f[0]] = f[3]; ids.push(f[0]); });
  window.AcantoFonts = {
    list: LIST, ids: ids, stack: stack,
    groups: ['Comercial', 'Minimalista', 'Futurista', 'Tecnológica', 'Industrial', 'Editorial', 'Monumental'],
    has: function (id) { return Object.prototype.hasOwnProperty.call(stack, id); }
  };
})();
