/* Decide, antes da primeira pintura, se a abertura toca. Só carrega css/intro.css e js/intro.js no primeiro acesso.
   Fica registrada no localStorage (chave própria, sem dado pessoal): não volta ao atualizar, ao reabrir o navegador,
   em navegação interna nem depois de login/logout. Sem localStorage (modo restrito), não toca, para não repetir a cada página. */
(function () {
  'use strict';
  var KEY = 'acanto:abertura:v1', d = document.documentElement;
  if (window.ACANTO_PREVIEW || /\/admin/.test(location.pathname)) return;
  // Quem chega direto num produto (inclusive pelo Google), numa categoria, numa busca ou nos favoritos vai direto ao que veio buscar (a abertura fica para a página inicial).
  if (/^#(p-|explorar|favoritos)/.test(location.hash) || /^\/(produtos|categorias|marcas)\//.test(location.pathname)) return;
  try { if (localStorage.getItem(KEY)) return; localStorage.setItem(KEY + ':teste', '1'); localStorage.removeItem(KEY + ':teste'); } catch (e) { return; }
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  d.classList.add('intro-on');
  // Garantia: se algo falhar ao carregar, a loja aparece mesmo assim.
  window.__acantoIntroFailsafe = setTimeout(function () { d.classList.remove('intro-on'); }, 3500);
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/css/intro.css'; document.head.appendChild(css);
  var js = document.createElement('script'); js.src = '/js/intro.js'; js.async = true; document.head.appendChild(js);
})();
