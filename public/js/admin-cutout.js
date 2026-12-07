/* Visualizador do recorte no painel: zoom (ajustar, 100–400%), movimentação da imagem ampliada, fundos de
   teste (só na tela, nunca no arquivo), comparação com a original e pincel (borracha / restaurar).
   Todo o refinamento roda aqui no navegador com AcantoRefine; o servidor só entra para salvar. */
(function () {
  'use strict';
  var R = window.AcantoRefine;

  // Fundos de teste. "loja" e "vitrine" são os mesmos fundos de foto usados nas prateleiras.
  var BACKS = [
    ['check', 'Transparência (xadrez)'], ['black', 'Preto'], ['shelf', 'Grafite da loja'], ['white', 'Branco'],
    ['brand', 'Dourado da marca'], ['light', 'Vitrine clara'], ['glow', 'Brilho']
  ];
  var ZOOMS = [['fit', 'Ajustar'], [1, '100%'], [2, '200%'], [3, '300%'], [4, '400%']];

  function el(tag, cls, attrs) {
    var n = document.createElement(tag); if (cls) n.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { if (k === 'text') n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); });
    return n;
  }
  async function pixels(src, W, H) {
    var img = new Image(); img.decoding = 'async'; img.src = src; await img.decode();
    var c = el('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
    return x.getImageData(0, 0, W, H).data;
  }

  /**
   * opt: { onStroke(stroke), onSpecks(info), onReady() }
   * Devolve a API do visualizador; `view.el` é o painel "Depois", `view.bar` a barra de zoom/comparar.
   */
  function create(opt) {
    opt = opt || {};
    var view = el('div', 'co-view bg-check', { tabindex: '0', role: 'img', 'aria-label': 'Resultado sem o fundo. Use + e − para ampliar e as setas para mover.' });
    var stage = el('div', 'co-stage'), canvas = el('canvas', 'co-canvas'), over = el('canvas', 'co-overlay', { 'aria-hidden': 'true' });
    var cursor = el('div', 'co-cursor', { 'aria-hidden': 'true' }), wait = el('span', 'co-wait', { text: 'Calculando…' }), tag = el('span', 'co-tag', { text: 'Original', 'aria-hidden': 'true' });
    stage.append(canvas); view.append(stage, over, cursor, tag, wait); view.setAttribute('aria-busy', 'true');
    var ctx = canvas.getContext('2d'), octx = over.getContext('2d');

    var S = { W: 0, H: 0, photo: null, cover: null, bg: [0, 0, 0], auto: null, out: null, img: null, L: null, opts: {}, specks: null,
      zoom: 'fit', scale: 1, tx: 0, ty: 0, tool: 'move', size: 24, hard: 0.5, showSpecks: true, original: false, dirty: null, raf: 0, autoPending: false };

    /* ---------- dados ---------- */
    async function load(pkg) {
      var sameSize = S.W === pkg.width && S.H === pkg.height;
      var res = await Promise.all([pixels(pkg.photo, pkg.width, pkg.height), pixels(pkg.cover, pkg.width, pkg.height)]);
      S.W = pkg.width; S.H = pkg.height; S.bg = pkg.bg; S.photo = res[0];
      var cov = new Uint8Array(S.W * S.H); for (var i = 0; i < cov.length; i++) cov[i] = res[1][i * 4];
      S.cover = cov;
      canvas.width = S.W; canvas.height = S.H;
      S.out = new Uint8ClampedArray(S.W * S.H * 4); S.img = new ImageData(S.out, S.W, S.H);
      if (!sameSize || !S.L) S.L = R.paint(R.layers(S.W, S.H), S.pending ? { w: S.W, h: S.H, strokes: S.pending } : null);
      S.pending = null;
      runAuto(); layout(); view.removeAttribute('aria-busy');
    }
    function runAuto() {
      if (!S.photo) return;
      var r = R.refine(S.photo, S.cover, S.W, S.H, S.bg, S.opts, 1);
      S.auto = r.rgba; S.specks = r.specks;
      R.compose(S.auto, S.photo, S.L, S.out); paintAll();
      if (opt.onSpecks) opt.onSpecks(S.specks);
    }
    function paintAll() { if (S.original) ctx.putImageData(new ImageData(S.photo, S.W, S.H), 0, 0); else ctx.putImageData(S.img, 0, 0); drawOverlay(); }
    /** Ajustes automáticos mudaram: recalcula uma vez por quadro, no máximo (arrastar slider não trava). */
    function setAuto(o) { S.opts = o; if (!S.photo) return; if (!S.autoPending) { S.autoPending = true; requestAnimationFrame(function () { S.autoPending = false; runAuto(); }); } }
    function setStrokes(list) {
      if (!S.W) { S.pending = list.slice(); return; } // chega antes da foto: aplica ao carregar
      S.L = R.paint(R.layers(S.W, S.H), { w: S.W, h: S.H, strokes: list });
      if (S.auto) { R.compose(S.auto, S.photo, S.L, S.out); paintAll(); }
    }

    /* ---------- zoom e posição ---------- */
    function box() { return { w: view.clientWidth || 1, h: view.clientHeight || 1 }; }
    function fitScale() { var b = box(); return Math.min(b.w / S.W, b.h / S.H); }
    function clampPan() {
      var b = box(), cw = S.W * S.scale, ch = S.H * S.scale;
      S.tx = cw <= b.w ? (b.w - cw) / 2 : Math.min(0, Math.max(b.w - cw, S.tx));
      S.ty = ch <= b.h ? (b.h - ch) / 2 : Math.min(0, Math.max(b.h - ch, S.ty));
    }
    function layout() {
      if (!S.W) return;
      S.scale = S.zoom === 'fit' ? fitScale() : S.zoom;
      clampPan();
      canvas.style.width = S.W * S.scale + 'px'; canvas.style.height = S.H * S.scale + 'px';
      stage.style.transform = 'translate(' + S.tx + 'px,' + S.ty + 'px)';
      canvas.classList.toggle('px', S.scale >= 2);
      view.classList.toggle('zoomed', S.zoom !== 'fit' && (S.W * S.scale > box().w + 1 || S.H * S.scale > box().h + 1));
      drawOverlay(); syncZoom();
    }
    /** Muda o zoom mantendo o ponto (cx, cy) da tela no mesmo lugar (centro, por padrão). */
    function setZoom(z, cx, cy) {
      if (!S.W) { S.zoom = z; syncZoom(); return; }
      var b = box(); if (cx == null) { cx = b.w / 2; cy = b.h / 2; }
      var ix = (cx - S.tx) / S.scale, iy = (cy - S.ty) / S.scale;
      S.zoom = z; S.scale = z === 'fit' ? fitScale() : z;
      S.tx = cx - ix * S.scale; S.ty = cy - iy * S.scale;
      layout();
    }
    var zoomSeg = el('div', 'segment co-zoom', { role: 'radiogroup', 'aria-label': 'Ampliação' }), zoomInputs = [];
    ZOOMS.forEach(function (z, i) {
      var id = 'coz' + i + Math.random().toString(36).slice(2, 6), r = el('input', 'sr-only', { type: 'radio', name: 'coz', id: id });
      r.checked = i === 0; r.addEventListener('change', function () { setZoom(z[0]); });
      zoomInputs.push([z[0], r]); zoomSeg.append(r, el('label', '', { for: id, text: z[1] }));
    });
    function syncZoom() { zoomInputs.forEach(function (x) { x[1].checked = x[0] === S.zoom; }); }
    new ResizeObserver(function () { layout(); }).observe(view);

    /* ---------- marcação dos resíduos isolados (em coordenadas de tela, visível em qualquer zoom) ---------- */
    function drawOverlay() {
      var b = box(), dpr = window.devicePixelRatio || 1;
      if (over.width !== Math.round(b.w * dpr) || over.height !== Math.round(b.h * dpr)) { over.width = Math.round(b.w * dpr); over.height = Math.round(b.h * dpr); }
      octx.setTransform(dpr, 0, 0, dpr, 0, 0); octx.clearRect(0, 0, b.w, b.h);
      if (!S.showSpecks || S.original || !S.specks || !S.specks.count) return;
      octx.lineWidth = 2; octx.strokeStyle = '#ff6b5e'; octx.fillStyle = 'rgba(255, 107, 94, .18)';
      S.specks.list.forEach(function (c) {
        var x = S.tx + (c.x + c.w / 2) * S.scale, y = S.ty + (c.y + c.h / 2) * S.scale, r = Math.max(7, Math.max(c.w, c.h) * S.scale / 2 + 4);
        octx.beginPath(); octx.arc(x, y, r, 0, Math.PI * 2); octx.fill(); octx.stroke();
      });
    }

    /* ---------- comparar com a original ---------- */
    function showOriginal(on) { if (S.original === on || !S.photo) return; S.original = on; view.classList.toggle('show-original', on); paintAll(); }
    var compare = el('button', 'btn ghost small co-compare', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Segure para ver a original', title: 'Segure para ver a original' });
    compare.append(el('span', 'co-cmp-long', { text: 'Segure para ver a original' }), el('span', 'co-cmp-short', { text: 'Original', 'aria-hidden': 'true' }));
    function cmp(on) { compare.setAttribute('aria-pressed', on ? 'true' : 'false'); showOriginal(on); }
    compare.addEventListener('pointerdown', function (e) { e.preventDefault(); compare.setPointerCapture(e.pointerId); cmp(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { compare.addEventListener(t, function () { cmp(false); }); });
    compare.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); cmp(true); } });
    compare.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') cmp(false); });
    compare.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    /* ---------- fundos de teste ---------- */
    var backSeg = el('div', 'co-backs', { role: 'radiogroup', 'aria-label': 'Fundo de teste (só para conferir; não vai para a foto)' });
    BACKS.forEach(function (b, i) {
      var id = 'cob' + b[0] + Math.random().toString(36).slice(2, 6), r = el('input', 'sr-only', { type: 'radio', name: 'cob', id: id });
      r.checked = i === 0;
      r.addEventListener('change', function () { BACKS.forEach(function (x) { view.classList.remove('bg-' + x[0]); }); view.classList.add('bg-' + b[0]); });
      var lab = el('label', 'co-swatch sw-' + b[0], { for: id, title: b[1] }); lab.append(el('span', 'sr-only', { text: b[1] }));
      backSeg.append(r, lab);
    });

    /* ---------- ponteiro: mover a imagem ampliada ou pintar ---------- */
    var drag = null;
    function imgPoint(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * S.W / r.width, (e.clientY - r.top) * S.H / r.height]; }
    function moveCursor(e) {
      if (S.tool === 'move' || !S.W) { cursor.hidden = true; return; }
      var r = view.getBoundingClientRect(), d = S.size * S.scale;
      cursor.hidden = false; cursor.style.width = cursor.style.height = d + 'px';
      cursor.style.transform = 'translate(' + (e.clientX - r.left - d / 2) + 'px,' + (e.clientY - r.top - d / 2) + 'px)';
      cursor.classList.toggle('restore', S.tool === 'r');
    }
    function flush() {
      S.raf = 0; var b = S.dirty; if (!b || !S.auto) return; S.dirty = null;
      R.compose(S.auto, S.photo, S.L, S.out, b);
      if (!S.original) ctx.putImageData(S.img, 0, 0, b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1);
    }
    function onDab(bb) {
      var d = S.dirty; S.dirty = d ? [Math.min(d[0], bb[0]), Math.min(d[1], bb[1]), Math.max(d[2], bb[2]), Math.max(d[3], bb[3])] : bb.slice();
      if (!S.raf) S.raf = requestAnimationFrame(flush);
    }
    var round = function (v) { return Math.round(v * 10) / 10; };
    view.addEventListener('pointerdown', function (e) {
      if (!S.W || e.button > 1) return;
      view.focus({ preventScroll: true });
      var pan = S.tool === 'move' || e.button === 1 || e.shiftKey;
      view.setPointerCapture(e.pointerId); e.preventDefault();
      if (pan) { drag = { pan: true, x: e.clientX, y: e.clientY, tx: S.tx, ty: S.ty }; view.classList.add('panning'); return; }
      var p = imgPoint(e), stroke = { m: S.tool, r: round(Math.max(0.5, S.size / 2)), h: round(S.hard), p: [] };
      drag = { stroke: stroke, add: R.walker(S.L, stroke, 1, onDab), last: null };
      addPoint(p);
    });
    function addPoint(p) {
      var x = round(p[0]), y = round(p[1]), l = drag.last, min = Math.max(1, drag.stroke.r * 0.15);
      if (l && Math.abs(x - l[0]) < min && Math.abs(y - l[1]) < min) return;
      if (drag.stroke.p.length >= R.LIMITS.points) return;
      drag.stroke.p.push(x, y); drag.last = [x, y]; drag.add(x, y);
    }
    view.addEventListener('pointermove', function (e) {
      moveCursor(e);
      if (!drag) return;
      if (drag.pan) { S.tx = drag.tx + e.clientX - drag.x; S.ty = drag.ty + e.clientY - drag.y; layout(); return; }
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      (list.length ? list : [e]).forEach(function (ev) { addPoint(imgPoint(ev)); });
    });
    function end() {
      if (!drag) return;
      var d = drag; drag = null; view.classList.remove('panning');
      if (d.stroke && d.stroke.p.length && opt.onStroke) { if (S.raf) { cancelAnimationFrame(S.raf); flush(); } opt.onStroke(d.stroke); }
    }
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
    view.addEventListener('pointerleave', function () { cursor.hidden = true; });
    view.addEventListener('dblclick', function (e) {
      if (S.tool !== 'move' || !S.W) return;
      var r = view.getBoundingClientRect(); setZoom(S.zoom === 'fit' ? 2 : 'fit', e.clientX - r.left, e.clientY - r.top);
    });
    view.addEventListener('keydown', function (e) {
      var steps = ['fit', 1, 2, 3, 4], i = steps.indexOf(S.zoom);
      if (e.key === '+' || e.key === '=') { setZoom(steps[Math.min(4, i + 1)]); e.preventDefault(); }
      else if (e.key === '-' || e.key === '_') { setZoom(steps[Math.max(0, i - 1)]); e.preventDefault(); }
      else if (e.key === '0') { setZoom('fit'); e.preventDefault(); }
      else if (/^Arrow/.test(e.key) && S.zoom !== 'fit') {
        var k = 40; S.tx += e.key === 'ArrowLeft' ? k : e.key === 'ArrowRight' ? -k : 0; S.ty += e.key === 'ArrowUp' ? k : e.key === 'ArrowDown' ? -k : 0; layout(); e.preventDefault();
      }
    });

    var bar = el('div', 'co-viewbar');
    bar.append(zoomSeg, compare);
    return {
      el: view, bar: bar, backs: backSeg, load: load, setAuto: setAuto, setStrokes: setStrokes, setZoom: setZoom,
      setTool: function (t) { S.tool = t; view.classList.toggle('painting', t !== 'move'); view.dataset.tool = t; },
      setBrush: function (size, hard) { S.size = size; S.hard = hard; },
      showSpecks: function (on) { S.showSpecks = on; drawOverlay(); },
      busy: function (on) { if (on) view.setAttribute('aria-busy', 'true'); else view.removeAttribute('aria-busy'); },
      size: function () { return { w: S.W, h: S.H }; },
      // Para testes e diagnóstico: o pixel final em (x, y) da foto.
      pixel: function (x, y) { var o = (y * S.W + x) * 4; return S.out ? [S.out[o], S.out[o + 1], S.out[o + 2], S.out[o + 3]] : null; },
      state: S
    };
  }

  window.AcantoCutoutView = { create: create, BACKS: BACKS };
})();
