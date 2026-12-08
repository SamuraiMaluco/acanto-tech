/* Abertura cinematográfica: o aparelho 3D original faz o mesmo giro de antes (rotação, luz, sombra e brilho),
   agora em ~1,8 s, automático e independente da rolagem. Qualquer toque, tecla, rolagem ou "Pular" encerra na hora.
   O dono liga ou desliga em Meu site › Topo da loja; no painel dá para assistir de novo pela pré-visualização. */
(function () {
  'use strict';
  var KEY = 'acanto:abertura:v1', DURATION = 1800, d = document.documentElement;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function mark(v) { try { localStorage.setItem(KEY, v + ':' + new Date().toISOString().slice(0, 10)); } catch (e) { /* sem armazenamento */ } }
  function reveal() { d.classList.remove('intro-on'); clearTimeout(window.__acantoIntroFailsafe); }
  function mix(c, t, a) { var p = function (h, i) { return parseInt(h.slice(i, i + 2), 16); }, r = '#'; for (var i = 1; i < 7; i += 2) { var v = Math.round(p(c, i) * (1 - a) + p(t, i) * a).toString(16); r += v.length < 2 ? '0' + v : v; } return r; }

  function play(opts) {
    opts = opts || {};
    var S = window.STORE || { logo: ['Acanto', 'Tech'] }, color = /^#[0-9a-f]{6}$/i.test(opts.color || '') ? opts.color : ((S.showcaseFallback || {}).color || '#7b2f36');
    var old = document.getElementById('intro'); if (old) old.remove();
    var root = document.createElement('div'); root.id = 'intro'; root.setAttribute('role', 'presentation');
    root.style.setProperty('--c', color); root.style.setProperty('--c1', mix(color, '#ffffff', .25)); root.style.setProperty('--c2', mix(color, '#000000', .35));
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
    // Mesma marcação do aparelho original (sem texto de produto: a abertura não fala de marca nem de categoria).
    root.innerHTML = '<canvas id="intro-sparks" aria-hidden="true"></canvas><i class="halo" aria-hidden="true"></i>' +
      '<div class="intro-stage" aria-hidden="true"><div class="scene"><div class="phone3d">' +
        '<div class="face back"><div class="plateau"><i class="lens l1"></i><i class="lens l2"></i><i class="lens l3"></i><i class="flash"></i></div><i class="sheen"></i><i class="shade"></i></div>' +
        '<div class="face front"><div class="screen"><i class="island"></i><span class="screen-logo">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></span></div><i class="sheen"></i><i class="shade"></i></div>' +
        '<i class="side side-l"></i><i class="side side-r"></i><i class="side side-t"></i><i class="side side-b"></i>' +
      '</div><i class="floor"></i></div></div>' +
      '<p class="intro-word" aria-hidden="true">' + esc(S.logo[0]) + '<b>' + esc(S.logo[1]) + '</b></p>' +
      '<button type="button" class="intro-skip">Pular abertura</button><i class="intro-bar" aria-hidden="true"></i>';
    document.body.appendChild(root);
    var phone = root.querySelector('.phone3d'), sheens = root.querySelectorAll('.sheen'), shades = root.querySelectorAll('.shade'), floor = root.querySelector('.floor'), halo = root.querySelector('.halo'), bar = root.querySelector('.intro-bar');
    var t0 = 0, raf = 0, done = false;
    // Mesmo roteiro do giro por rolagem, agora no tempo: três quartos → frente → vira e revela a tela → assenta.
    function frame(p) {
      var a = smooth(clamp(p / 0.62)), b = smooth(clamp((p - 0.62) / 0.26)), c = clamp((p - 0.88) / 0.12);
      var ry = -42 + 58 * a + 164 * b + 8 * c, rx = 14 - 14 * a - 7 * Math.sin(b * Math.PI), rz = -14 + 14 * a, s = 0.86 + 0.18 * a + 0.06 * b;
      var rad = ry * Math.PI / 180, facing = Math.abs(Math.cos(rad));
      phone.style.transform = 'rotateY(' + ry.toFixed(2) + 'deg) rotateX(' + rx.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')';
      var sheenT = 'translateX(' + (Math.sin(rad) * -70).toFixed(1) + '%)', shadeO = ((1 - facing) * 0.45).toFixed(3);
      for (var i = 0; i < sheens.length; i++) { sheens[i].style.transform = sheenT; shades[i].style.opacity = shadeO; }
      floor.style.transform = 'translateX(-50%) scaleX(' + (0.35 + 0.65 * facing).toFixed(3) + ')';
      halo.style.opacity = (0.35 + 0.65 * b).toFixed(3);
      bar.style.transform = 'scaleX(' + p.toFixed(3) + ')';
      if (p > 0.55) root.classList.add('word');
    }
    function tick(now) {
      if (done) return; if (!t0) t0 = now;
      var p = clamp((now - t0) / DURATION); frame(p);
      if (p < 1) raf = requestAnimationFrame(tick); else end('vista', false);
    }
    // Partículas leves (mesmas da animação original), só enquanto a abertura está na tela.
    var cv = root.querySelector('#intro-sparks'), ctx = cv.getContext('2d'), dots = [], w = cv.width = cv.offsetWidth, h = cv.height = cv.offsetHeight;
    for (var k = 0; k < (window.innerWidth < 700 ? 30 : 60); k++) dots.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + 0.4, s: Math.random() * 0.0012 + 0.0004, a: Math.random() * 0.7 + 0.2 });
    (function draw() { if (done) return; ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#f7d27a'; for (var i = 0; i < dots.length; i++) { var q = dots[i]; q.y -= q.s; if (q.y < 0) { q.y = 1; q.x = Math.random(); } ctx.globalAlpha = q.a; ctx.beginPath(); ctx.arc(q.x * w, q.y * h, q.r, 0, 6.283); ctx.fill(); } requestAnimationFrame(draw); })();

    function end(how, fast) {
      if (done) return; done = true; cancelAnimationFrame(raf);
      if (!opts.preview) mark(how);
      ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.removeEventListener(ev, skip, true); });
      reveal();
      if (fast) root.classList.add('fast');
      root.classList.add('out');
      setTimeout(function () { root.remove(); }, fast ? 260 : 520);
      if (opts.onEnd) opts.onEnd();
    }
    function skip(e) {
      if (e && e.type === 'keydown' && e.key === 'Tab') return;
      // O toque que pula a abertura não pode "atravessar" e clicar no que está embaixo (ex.: Minha conta).
      if (e && (e.type === 'pointerdown' || e.type === 'touchstart')) {
        var swallow = function (ev) { ev.preventDefault(); ev.stopPropagation(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(function () { window.removeEventListener('click', swallow, true); }, 700);
      }
      end('pulada', true);
    }
    root.querySelector('.intro-skip').addEventListener('click', function (e) { e.stopPropagation(); end('pulada', true); });
    ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, skip, { capture: true, passive: true }); });
    frame(0);
    raf = requestAnimationFrame(tick);
    // Se a aba nem estava visível, não faz a pessoa esperar depois: pula direto.
    if (document.hidden) end('vista', true);
  }
  window.AcantoIntro = { play: play };

  if (!d.classList.contains('intro-on')) return; // carregado só para a prévia do painel
  // Respeita a opção do dono (Meu site › Topo da loja). Se o catálogo demorar, toca com o padrão (ligada).
  var started = false;
  function start(enabled) { if (started) return; started = true; if (enabled === false) { reveal(); return; } var go = function () { play({}); }; if (document.body) go(); else document.addEventListener('DOMContentLoaded', go); }
  var wait = setTimeout(function () { start(true); }, 450);
  (function check() {
    if (window.AcantoCatalog && window.AcantoCatalog.ready) window.AcantoCatalog.ready.then(function (c) { clearTimeout(wait); start(!(c && c.settings && c.settings.intro && c.settings.intro.enabled === false)); });
    else setTimeout(check, 20);
  })();
})();
