/* Blocos administráveis da página inicial (prateleiras, promoções, campanhas, banners,
   barra de anúncio, vídeos e pop-ups). Tudo é montado com textContent/atributos: nenhum
   conteúdo vindo do painel é interpretado como HTML. */
window.AcantoBlocks = (function () {
  'use strict';
  var timers = [];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function color(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#f7d046'; }
  function iframe(b, autoplay) {
    var f = el('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(b.videoId) + '?rel=0' + (autoplay ? '&autoplay=1' : '');
    f.title = 'Vídeo: ' + b.title; f.loading = 'lazy'; f.allowFullscreen = true;
    f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.referrerPolicy = 'strict-origin-when-cross-origin';
    return f;
  }
  // O vídeo só é carregado quando a pessoa pede (sem peso no carregamento inicial).
  function videoPoster(b) {
    var box = el('div', 'video-poster'), play = el('button', 'video-play');
    play.type = 'button'; play.setAttribute('aria-label', 'Reproduzir vídeo: ' + b.title);
    play.append(el('span', 'video-icon'), el('span', '', 'Assistir'));
    play.addEventListener('click', function () { box.replaceChildren(iframe(b, true)); box.classList.add('playing'); });
    box.append(play);
    return box;
  }
  function untilText(iso) {
    var d = new Date(iso);
    return 'Termina em ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function countdown(b, offset, onEnd) {
    var wrap = el('p', 'campaign-timer'), sr = el('span', 'sr-only', untilText(b.endsAt)), live = el('span', 'timer-digits');
    live.setAttribute('aria-hidden', 'true');
    var parts = ['d', 'h', 'min', 's'].map(function (u) { var s = el('span', 'seg'), n = el('b'), l = el('small', '', u); s.append(n, l); live.append(s); return n; });
    wrap.append(sr, live);
    function tick() {
      var ms = Date.parse(b.endsAt) - Date.now() - offset;
      if (ms <= 0) { onEnd(); return false; }
      var s = Math.floor(ms / 1000);
      [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach(function (v, i) { parts[i].textContent = i ? String(v).padStart(2, '0') : String(v); });
      return true;
    }
    if (tick()) timers.push(setInterval(tick, 1000));
    return wrap;
  }
  function refreshLater() { window.dispatchEvent(new Event('acanto:refresh')); }

  function popup(b) {
    var key = 'acanto-popup:' + b.id;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) { /* armazenamento indisponível */ }
    var d = el('dialog', 'acanto-dialog popup'), close = el('button', 'dialog-close');
    close.type = 'button'; close.setAttribute('aria-label', 'Fechar'); close.innerHTML = '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    close.addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    d.setAttribute('aria-labelledby', 'popup-' + b.id);
    var h = el('h2', '', b.title); h.id = 'popup-' + b.id;
    d.append(close, h);
    if (b.text) d.append(el('p', 'muted', b.text));
    if (b.videoId) d.append(iframe(b, false));
    else if (b.image) { var img = el('img'); img.src = b.image; img.alt = b.title; d.append(img); }
    document.body.append(d);
    // Aparece depois que a página assentou, sem disputar a primeira dobra.
    setTimeout(function () { if (document.body.contains(d) && !document.querySelector('dialog[open]')) d.showModal(); }, 1600);
  }

  function render(root, products, card, opts) {
    opts = opts || {};
    timers.forEach(clearInterval); timers = [];
    var offset = (window.AcantoServerTime || Date.now()) - Date.now();
    var blocks = window.AcantoContent || [];
    blocks.forEach(function (b) {
      var accent = color(b.accent);
      if (b.endsAt && !b.countdown) {
        var left = Date.parse(b.endsAt) - Date.now() - offset;
        if (left > 0 && left < 2147483647) timers.push(setTimeout(refreshLater, left + 1000));
      }
      if (b.kind === 'popup') { if (b.videoId || b.image) popup(b); return; }

      // Banner sem imagem e sem produtos = barra de anúncio no topo.
      if (b.kind === 'banner' && !b.image && !b.productIds.length && opts.announce) {
        var bar = el('div', 'announce-bar'); bar.style.setProperty('--campaign-accent', accent);
        var inner = el('p', 'wrap'); inner.append(el('b', '', b.title));
        if (b.text) inner.append(el('span', '', b.text));
        if (b.countdown && b.endsAt) inner.append(countdown(b, offset, function () { bar.remove(); refreshLater(); }));
        bar.append(inner); opts.announce.append(bar);
        return;
      }

      var section = el('section', 'custom-block kind-' + b.kind + (b.image ? ' has-image' : ''));
      section.style.setProperty('--campaign-accent', accent);
      section.setAttribute('aria-labelledby', 'blk-' + b.id);
      var inner2 = el('div', 'wrap'), head = el('div', 'block-head'), h2 = el('h2', '', b.title);
      h2.id = 'blk-' + b.id; head.append(h2);
      if (b.text) head.append(el('p', 'block-text', b.text));
      if (b.countdown && b.endsAt) head.append(countdown(b, offset, function () { section.remove(); refreshLater(); }));

      if (b.image) {
        var media = el('div', 'block-media'), img = el('img'); img.src = b.image; img.alt = b.title; img.loading = 'lazy'; img.decoding = 'async';
        media.append(img); inner2.append(media);
      }
      inner2.prepend(head);
      if (b.videoId) inner2.append(videoPoster(b));

      var chosen = b.productIds.map(function (id) { return products.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
      if (chosen.length) {
        if (b.layout === 'grid') { var grid = el('div', 'custom-grid'); grid.innerHTML = chosen.map(card).join(''); inner2.append(grid); }
        else {
          var holder = el('div'); holder.innerHTML = '<div class="track-wrap"><div class="track" tabindex="0" role="region"></div>' +
            '<button type="button" class="track-btn prev" aria-label="Anteriores" hidden><svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button><button type="button" class="track-btn next" aria-label="Próximos" hidden><svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>';
          var t = holder.querySelector('.track'); t.setAttribute('aria-label', b.title); t.innerHTML = chosen.map(card).join('');
          inner2.append(holder.firstChild);
        }
      } else if (!b.image && !b.videoId && ['shelf', 'promotion', 'campaign'].indexOf(b.kind) > -1) {
        return; // prateleira sem produto publicado não aparece vazia
      }
      section.append(inner2); root.append(section);
    });
    if (opts.init) opts.init(root);
  }
  return { render: render };
})();
