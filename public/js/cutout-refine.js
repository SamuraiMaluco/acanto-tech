/* Refinamento do recorte de fundo — o MESMO código roda no navegador (prévia na hora, sem ir ao servidor)
   e no servidor (arquivo final em resolução cheia). Só aritmética de pixels, sem dependências.

   Entrada: a foto (RGBA), a "cobertura" calculada pela remoção de fundo (quanto de cada pixel é produto,
   0–255) e a cor do fundo. Saída: RGBA com transparência. A foto original nunca é alterada.

   Ordem: resíduos isolados → remover contorno → suavizar bordas → suavização da borda (feather)
          → cores (tira o fundo misturado nos pixels de transição) → descontaminar bordas → pincel. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AcantoRefine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var INF = 1e20;
  // Limites aceitos (o servidor valida os mesmos).
  var LIMITS = { shrink: 5, smooth: 5, decontam: 100, specks: 5, strokes: 300, points: 8000, totalPoints: 120000, radius: 400 };
  // Área máxima de um "resíduo", em fração da foto, por nível do controle (1 a 5).
  var SPECK_AREA = [0, 0.00005, 0.00015, 0.0004, 0.001, 0.0025];

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth01(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  /* ---- distância euclidiana exata (Felzenszwalb & Huttenlocher), O(n) ----
     seeds[i] = 1 marca os pontos de partida; devolve a distância (px) de cada pixel ao seed mais próximo. */
  function edt(seeds, w, h) {
    var n = w * h, f = new Float64Array(n), any = false, i;
    for (i = 0; i < n; i++) { if (seeds[i]) { f[i] = 0; any = true; } else f[i] = INF; }
    var out = new Float32Array(n);
    if (!any) { out.fill(INF); return out; }
    var m = Math.max(w, h), col = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1), x, y;
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) col[y] = f[y * w + x];
      dt1(col, h, d, v, z);
      for (y = 0; y < h; y++) f[y * w + x] = d[y];
    }
    for (y = 0; y < h; y++) {
      var o = y * w;
      for (x = 0; x < w; x++) col[x] = f[o + x];
      dt1(col, w, d, v, z);
      for (x = 0; x < w; x++) out[o + x] = Math.sqrt(d[x]);
    }
    return out;
  }
  function dt1(f, n, d, v, z) {
    var k = 0, q, s;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (q = 1; q < n; q++) {
      if (f[q] >= INF) continue; // sem seed: nunca é o mais próximo
      if (f[v[k]] >= INF) { v[k] = q; z[k] = -INF; z[k + 1] = INF; continue; }
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    if (f[v[0]] >= INF) { for (q = 0; q < n; q++) d[q] = INF; return; }
    k = 0;
    for (q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }

  /* ---- desfoque gaussiano aproximado por 3 caixas (O(n), igual nos dois lados) ---- */
  function boxes(sigma) {
    var nb = 3, wIdeal = Math.sqrt(12 * sigma * sigma / nb + 1), wl = Math.floor(wIdeal);
    if (wl % 2 === 0) wl--;
    var wu = wl + 2, mm = Math.round((12 * sigma * sigma - nb * wl * wl - 4 * nb * wl - 3 * nb) / (-4 * wl - 4)), out = [];
    for (var i = 0; i < nb; i++) out.push(((i < mm ? wl : wu) - 1) / 2);
    return out;
  }
  function boxH(src, dst, w, h, r) {
    var inv = 1 / (r + r + 1), y, x, o, val, k;
    for (y = 0; y < h; y++) {
      o = y * w; val = 0;
      for (k = -r; k <= r; k++) val += src[o + (k < 0 ? 0 : k > w - 1 ? w - 1 : k)];
      for (x = 0; x < w; x++) {
        dst[o + x] = val * inv;
        var add = x + r + 1, sub = x - r;
        val += src[o + (add > w - 1 ? w - 1 : add)] - src[o + (sub < 0 ? 0 : sub)];
      }
    }
  }
  function boxV(src, dst, w, h, r) {
    var inv = 1 / (r + r + 1), y, x, val, k;
    for (x = 0; x < w; x++) {
      val = 0;
      for (k = -r; k <= r; k++) val += src[(k < 0 ? 0 : k > h - 1 ? h - 1 : k) * w + x];
      for (y = 0; y < h; y++) {
        dst[y * w + x] = val * inv;
        var add = y + r + 1, sub = y - r;
        val += src[(add > h - 1 ? h - 1 : add) * w + x] - src[(sub < 0 ? 0 : sub) * w + x];
      }
    }
  }
  function blur(src, w, h, sigma) {
    var a = Float32Array.from(src), b = new Float32Array(src.length);
    if (!(sigma >= 0.3)) return a;
    boxes(sigma).forEach(function (r) { if (r < 1) return; boxH(a, b, w, h, r); boxV(b, a, w, h, r); });
    return a;
  }

  /* ---- partes largas × detalhes finos ----
     Abertura morfológica de raio k: o que sobra depois de "encolher e crescer de novo". Cabos, hastes e
     pontas mais finos que 2k não sobrevivem a ela: são esses que as ferramentas automáticas NÃO tocam. */
  function wideParts(alpha, w, h, k) {
    var n = w * h, outside = new Uint8Array(n), i;
    for (i = 0; i < n; i++) outside[i] = alpha[i] < 128 ? 1 : 0;
    var dIn = edt(outside, w, h), core = new Uint8Array(n), any = false;
    for (i = 0; i < n; i++) if (dIn[i] > k) { core[i] = 1; any = true; }
    var wide = new Uint8Array(n);
    if (!any) return { wide: wide, dIn: dIn };
    var dCore = edt(core, w, h), lim = k + 1.5;
    for (i = 0; i < n; i++) if (alpha[i] > 0 && dCore[i] <= lim) wide[i] = 1;
    // Só é "detalhe fino" o que é comprido (cabo, haste, antena). Pontinha curta grudada na borda
    // (artefato de compressão, rebarba do fundo) é tratada como borda comum.
    var label = new Int32Array(n), queue = new Int32Array(n), minLen = 2.5 * k + 4, id = 0;
    for (var st = 0; st < n; st++) {
      if (label[st] || wide[st] || alpha[st] === 0) continue;
      id++; var head = 0, tail = 0; queue[tail++] = st; label[st] = id;
      var x0 = st % w, x1 = x0, y0 = (st / w) | 0, y1 = y0;
      while (head < tail) {
        var p = queue[head++], px = p % w, py = (p / w) | 0;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        for (var dy = -1; dy <= 1; dy++) {
          var yy = py + dy; if (yy < 0 || yy >= h) continue;
          for (var dx = -1; dx <= 1; dx++) {
            var xx = px + dx; if (xx < 0 || xx >= w) continue;
            var q = yy * w + xx;
            if (!label[q] && !wide[q] && alpha[q] > 0) { label[q] = id; queue[tail++] = q; }
          }
        }
      }
      if (Math.max(x1 - x0, y1 - y0) + 1 < minLen) for (var t = 0; t < tail; t++) wide[queue[t]] = 1;
    }
    return { wide: wide, dIn: dIn };
  }

  /* ---- resíduos isolados: grupos pequenos soltos, longe do objeto principal ---- */
  function findSpecks(alpha, w, h, level) {
    var n = w * h, res = { mask: new Uint8Array(n), list: [], count: 0, pixels: 0 };
    if (!level) return res;
    var label = new Int32Array(n), queue = new Int32Array(n), comps = [], i, id = 0;
    for (var s = 0; s < n; s++) {
      if (label[s] || alpha[s] <= 24) continue;
      id++; var head = 0, tail = 0; queue[tail++] = s; label[s] = id;
      var x0 = s % w, x1 = x0, y0 = (s / w) | 0, y1 = y0;
      while (head < tail) {
        var p = queue[head++], px = p % w, py = (p / w) | 0;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        for (var dy = -1; dy <= 1; dy++) {
          var yy = py + dy; if (yy < 0 || yy >= h) continue;
          for (var dx = -1; dx <= 1; dx++) {
            var xx = px + dx; if (xx < 0 || xx >= w) continue;
            var q = yy * w + xx;
            if (!label[q] && alpha[q] > 24) { label[q] = id; queue[tail++] = q; }
          }
        }
      }
      comps.push({ id: id, area: tail, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    }
    if (comps.length < 2) return res;
    var biggest = 0; comps.forEach(function (c) { if (c.area > biggest) biggest = c.area; });
    // Nunca é "resíduo" algo com mais de 1/4 do objeto principal (outro objeto, vista ou acessório).
    var max = Math.min(Math.round(n * SPECK_AREA[level]), Math.floor(biggest / 4));
    var hit = new Uint8Array(id + 1);
    comps.forEach(function (c) { if (c.area <= max && c.area < biggest) { hit[c.id] = 1; res.count++; res.pixels += c.area; if (res.list.length < 400) res.list.push(c); } });
    if (res.count) for (i = 0; i < n; i++) if (hit[label[i]]) res.mask[i] = 1;
    return res;
  }

  /** Opções neutras: com elas, o resultado é o mesmo da remoção de fundo sem refinamento. */
  function normalize(o) {
    o = o || {};
    var num = function (v, d, lo, hi) { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    return {
      feather: num(o.feather, 1, 0, 4), shrink: num(o.shrink, 0, 0, LIMITS.shrink), smooth: num(o.smooth, 0, 0, LIMITS.smooth),
      decontam: num(o.decontam, 0, 0, LIMITS.decontam), specks: Math.round(num(o.specks, 0, 0, LIMITS.specks))
    };
  }

  /**
   * Refinamento automático (sem o pincel).
   * px: RGBA da foto; cover: cobertura 0–255; bg: [r,g,b]; scale: px da foto final → px desta resolução
   * (1 no arquivo final; menor na prévia reduzida). Devolve { rgba, specks }.
   * keep = true: refino sobre uma imagem JÁ recortada (px com as cores finais, cover = transparência atual):
   * as cores não são "desmisturadas" de novo e, sem cor de fundo conhecida (bg null), não há descontaminação.
   */
  function refine(px, cover, w, h, bg, opts, scale, keep) {
    var o = normalize(opts), n = w * h, i, k;
    scale = scale > 0 ? scale : 1;
    var a = new Float32Array(n);
    for (i = 0; i < n; i++) a[i] = cover[i];

    // 1. Resíduos isolados.
    var sp = findSpecks(a, w, h, o.specks);
    if (sp.count) for (i = 0; i < n; i++) if (sp.mask[i]) a[i] = 0;

    // 2. Remover contorno: a camada externa recua `shrink` px, só nas partes largas.
    var kS = o.shrink * scale;
    if (kS > 0.01) {
      // Protege o que é mais fino que ~3k (k=2 px → cabos até ~9 px), não só o que some com k.
      var wp = wideParts(a, w, h, Math.max(kS, kS * 1.5 + 1.5 * scale));
      for (i = 0; i < n; i++) {
        if (!wp.wide[i] || a[i] === 0) continue;
        var d = a[i] < 128 ? a[i] / 255 : wp.dIn[i];
        a[i] *= clamp01(d - kS);
      }
    }

    // 3. Suavizar bordas: arredonda serrilhados (desfoca a MÁSCARA e corta de novo no meio), só tirando
    //    opacidade (nunca acrescenta borda com cor de fundo) e sem tocar nos detalhes finos.
    if (o.smooth > 0) {
      var sigma = (0.5 + 0.45 * o.smooth) * scale;
      if (sigma >= 0.3) {
        var gain = Math.max(1, 2 * sigma), b = blur(a, w, h, sigma), wp2 = wideParts(a, w, h, Math.max(1, Math.ceil(sigma)));
        for (i = 0; i < n; i++) {
          if (!wp2.wide[i] || a[i] === 0) continue;
          var t = 255 * smooth01((b[i] / 255 - 0.5) * gain + 0.5);
          if (t < a[i]) a[i] = t;
        }
      }
    }

    // 4. Suavização da borda (já existente): desfoca e só aceita onde REDUZ a opacidade.
    var fs = o.feather * scale;
    if (fs >= 0.3) { var bf = blur(a, w, h, fs); for (i = 0; i < n; i++) if (bf[i] < a[i]) a[i] = bf[i]; }

    // 5. Cores: nos pixels de transição (cobertura parcial), tira a parte que era cor do fundo.
    var out = new Uint8ClampedArray(n * 4);
    for (i = 0; i < n; i++) {
      var al = Math.round(a[i]);
      if (al <= 0) continue;
      var o4 = i * 4, f = cover[i] / 255;
      for (k = 0; k < 3; k++) out[o4 + k] = keep || f >= 0.98 ? px[o4 + k] : Math.round((px[o4 + k] - (1 - f) * bg[k]) / Math.max(f, 0.15));
      out[o4 + 3] = al;
    }

    // 6. Descontaminar bordas: perto do contorno, a cor que ficou parecida com o fundo é
    //    puxada para a cor do produto logo atrás dela (faixa de 2 a 4 px, conforme a intensidade). Só quando o produto atrás é MAIS diferente do fundo
    //    do que o pixel da borda (franja clara num celular preto, por exemplo); cor real do produto fica.
    if (o.decontam > 0 && bg) decontaminate(out, w, h, bg, o.decontam / 100, scale);

    return { rgba: out, specks: { count: sp.count, pixels: sp.pixels, list: sp.list, mask: sp.mask } };
  }

  function cdist(r, g, b, bg) { var dr = r - bg[0], dg = g - bg[1], db = b - bg[2]; return Math.sqrt((dr * dr + dg * dg + db * db) / 3); }
  function decontaminate(out, w, h, bg, s, scale) {
    var n = w * h, i, B = Math.max(1, Math.round((2 + 2 * s) * scale)), seeds = new Uint8Array(n);
    for (i = 0; i < n; i++) seeds[i] = out[i * 4 + 3] < 128 ? 1 : 0;
    var dIn = edt(seeds, w, h), ring = new Int16Array(n).fill(-1), byRing = [];
    for (k = 0; k <= B + 1; k++) byRing.push([]);
    for (i = 0; i < n; i++) {
      if (!out[i * 4 + 3]) continue;
      var rg = seeds[i] ? 0 : Math.ceil(dIn[i] - 1e-6);
      if (rg > B + 1) continue;
      ring[i] = rg; byRing[rg].push(i);
    }
    var ref = new Float32Array(n * 3), has = new Uint8Array(n), k, j;
    byRing[B + 1].forEach(function (p) { ref[p * 3] = out[p * 4]; ref[p * 3 + 1] = out[p * 4 + 1]; ref[p * 3 + 2] = out[p * 4 + 2]; has[p] = 1; });
    var orig = new Uint8ClampedArray(out); // cores antes desta etapa (a referência vem delas)
    for (k = B; k >= 0; k--) {
      var list = byRing[k];
      for (j = 0; j < list.length; j++) {
        var p = list[j], x = p % w, y = (p / w) | 0, sr = 0, sg = 0, sb = 0, c = 0;
        for (var dy = -1; dy <= 1; dy++) {
          var yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (var dx = -1; dx <= 1; dx++) {
            var xx = x + dx; if (xx < 0 || xx >= w) continue;
            var q = yy * w + xx;
            if (has[q] && ring[q] > k) { sr += ref[q * 3]; sg += ref[q * 3 + 1]; sb += ref[q * 3 + 2]; c++; }
          }
        }
        var o4 = p * 4, R = orig[o4], G = orig[o4 + 1], Bc = orig[o4 + 2];
        if (c) { sr /= c; sg /= c; sb /= c; } else { sr = R; sg = G; sb = Bc; }
        ref[p * 3] = sr; ref[p * 3 + 1] = sg; ref[p * 3 + 2] = sb; has[p] = 1;
        if (!c) continue;
        var dRef = cdist(sr, sg, sb, bg), dC = cdist(R, G, Bc, bg);
        // Só é "contaminação" se a cor estiver no caminho entre o produto e o fundo (mistura dos dois):
        // um detalhe de outra cor (anel vermelho, logo) fica fora dessa reta e não é tocado.
        var vr = bg[0] - sr, vg = bg[1] - sg, vb = bg[2] - sb, vv = vr * vr + vg * vg + vb * vb;
        if (vv < 432) continue; // produto quase da cor do fundo: nada a separar
        var ur = R - sr, ug = G - sg, ub = Bc - sb, t = (ur * vr + ug * vg + ub * vb) / vv;
        var pr = ur - t * vr, pg = ug - t * vg, pb = ub - t * vb, perp = Math.sqrt((pr * pr + pg * pg + pb * pb) / 3);
        var fit = clamp01(1 - perp / (10 + 0.08 * Math.sqrt(vv / 3)));
        var wgt = s * clamp01((dRef - dC) / 32) * fit;
        if (wgt <= 0) continue;
        out[o4] = Math.round(R + (sr - R) * wgt); out[o4 + 1] = Math.round(G + (sg - G) * wgt); out[o4 + 2] = Math.round(Bc + (sb - Bc) * wgt);
      }
    }
  }

  /* ---- pincel: borracha (tira opacidade) e restaurar (traz de volta os pixels da foto original) ----
     Camadas por pixel, 0–255: E = quanto foi apagado, R = quanto foi restaurado. */
  function layers(w, h) { return { w: w, h: h, E: new Uint8Array(w * h), R: new Uint8Array(w * h) }; }
  function dab(L, mode, cx, cy, radius, hard) {
    var w = L.w, h = L.h, x0 = Math.max(0, Math.floor(cx - radius)), x1 = Math.min(w - 1, Math.ceil(cx + radius)),
      y0 = Math.max(0, Math.floor(cy - radius)), y1 = Math.min(h - 1, Math.ceil(cy + radius));
    if (x0 > x1 || y0 > y1) return null;
    var A = mode === 'r' ? L.R : L.E, Bl = mode === 'r' ? L.E : L.R, soft = 1 - hard;
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        var dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy) / radius;
        if (d >= 1) continue;
        var wg = d <= hard || soft <= 0 ? 1 : smooth01(1 - (d - hard) / soft);
        if (wg <= 0) continue;
        var i = y * w + x;
        A[i] = Math.round(A[i] + (255 - A[i]) * wg);
        Bl[i] = Math.round(Bl[i] * (1 - wg));
      }
    }
    return [x0, y0, x1, y1];
  }
  /** Percorre um traço gerando os toques do pincel em espaçamento fixo (mesma sequência ao vivo e no servidor). */
  function walker(L, stroke, scale, onDab) {
    var r = stroke.r * scale, step = Math.max(0.5, r * 0.25), lx = 0, ly = 0, rem = 0, started = false;
    function hit(x, y) { var bb = dab(L, stroke.m, x, y, r, stroke.h); if (bb && onDab) onDab(bb); }
    return function add(x, y) {
      x *= scale; y *= scale;
      if (!started) { started = true; lx = x; ly = y; rem = step; hit(x, y); return; }
      var dx = x - lx, dy = y - ly, len = Math.sqrt(dx * dx + dy * dy), pos = 0;
      if (len <= 0) return;
      while (len - pos >= rem) { pos += rem; hit(lx + dx * pos / len, ly + dy * pos / len); rem = step; }
      rem -= len - pos; lx = x; ly = y;
    };
  }
  function paint(L, data) {
    if (!data || !data.strokes || !data.strokes.length) return L;
    var scale = data.w ? L.w / data.w : 1;
    data.strokes.forEach(function (s) { var add = walker(L, s, scale); for (var i = 0; i + 1 < s.p.length; i += 2) add(s.p[i], s.p[i + 1]); });
    return L;
  }
  /** Junta o resultado automático, a foto original e o pincel (só no retângulo pedido, para a prévia ao vivo). */
  function compose(auto, photo, L, out, rect) {
    var w = L.w, x0 = rect ? rect[0] : 0, y0 = rect ? rect[1] : 0, x1 = rect ? rect[2] : w - 1, y1 = rect ? rect[3] : L.h - 1;
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        var i = y * w + x, o = i * 4, e = L.E[i], r = L.R[i];
        if (!e && !r) { out[o] = auto[o]; out[o + 1] = auto[o + 1]; out[o + 2] = auto[o + 2]; out[o + 3] = auto[o + 3]; continue; }
        var aA = auto[o + 3] / 255, pA = photo[o + 3] / 255, rf = r / 255;
        // Mistura em cor pré-multiplicada: restaurar não "escurece" a borda que estava transparente.
        var wa = aA * (1 - rf), wp = pA * rf, a1 = wa + wp;
        if (a1 > 0) for (var c = 0; c < 3; c++) out[o + c] = Math.round((auto[o + c] * wa + photo[o + c] * wp) / a1);
        else { out[o] = out[o + 1] = out[o + 2] = 0; }
        var a2 = a1 * (1 - e / 255);
        out[o + 3] = Math.round(a2 * 255);
        if (!out[o + 3]) out[o] = out[o + 1] = out[o + 2] = 0;
      }
    }
    return out;
  }

  /** Confere um pacote de pinceladas (mesmas regras do servidor). */
  function validPaint(p) {
    if (p == null) return true;
    if (typeof p !== 'object' || !Array.isArray(p.strokes) || p.strokes.length > LIMITS.strokes) return false;
    var total = 0;
    return p.strokes.every(function (s) {
      total += s.p ? s.p.length : 0;
      return s && (s.m === 'e' || s.m === 'r') && s.r > 0 && s.r <= LIMITS.radius && s.h >= 0 && s.h <= 1 && Array.isArray(s.p) && s.p.length >= 2 && s.p.length % 2 === 0 && s.p.length <= LIMITS.points;
    }) && total <= LIMITS.totalPoints;
  }

  return { LIMITS: LIMITS, normalize: normalize, refine: refine, findSpecks: findSpecks, edt: edt, blur: blur, layers: layers, dab: dab, walker: walker, paint: paint, compose: compose, validPaint: validPaint };
});
