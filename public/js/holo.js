/* Holograma 3D da Acanto Tech: motor WebGL próprio, sem bibliotecas.
   Carregado sob demanda (só quando um componente "Holograma 3D" chega perto da tela) junto com a geometria do modelo
   (holo-emblem.js). Shaders fixos, escritos aqui: nada vindo do painel vira código.

   Desempenho e respeito ao aparelho:
   - um único laço de desenho (requestAnimationFrame) para todos os hologramas da página;
   - cada holograma só desenha quando está na tela e a aba está ativa;
   - densidade de pixels limitada (celular 1,5; aparelho modesto 1,25; computador 2) e qualidade adaptada;
   - prefers-reduced-motion: começa parado numa pose estática, com botão para reproduzir;
   - sem WebGL (ou contexto perdido): fica a imagem estática do emblema;
   - dispose() libera buffers, programas e o próprio contexto.
   O canvas não captura a rolagem (touch-action: pan-y; nenhum preventDefault) e não fica sobre botões e links.

   Modelos: window.AcantoHoloModels[nome] = { q, w, v (x,y quantizados), t (triângulos), l (contornos) }.
   Outro modelo no futuro = outro arquivo de geometria com o mesmo formato; o motor não muda. */
(function () {
  'use strict';
  var live = [], raf = 0, last = 0;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var modest = coarse && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3);
  var DPR_CAP = modest ? 1.25 : coarse ? 1.5 : 2;

  /* ---------- matrizes 4×4 (coluna principal) ---------- */
  function persp(fov, asp, n, f) { var t = 1 / Math.tan(fov / 2), r = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * r, -1, 0, 0, 2 * f * n * r, 0]; }
  function mul(a, b) { var o = new Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
  function tr(x, y, z) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; }
  function sc(s) { return [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]; }
  function hex(h, d) { var m = /^#([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return d; var n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

  /* ---------- geometria: frente, verso e paredes laterais (profundidade real) ---------- */
  var meshes = {};
  function buildMesh(name) {
    if (meshes[name]) return meshes[name];
    var M = (window.AcantoHoloModels || {})[name]; if (!M) return null;
    var D = 0.085, q = M.q, n = M.v.length / 2, pos = [], nor = [], wall = [], idx = [], i;
    for (i = 0; i < n; i++) { pos.push(M.v[i * 2] / q, M.v[i * 2 + 1] / q, D); nor.push(0, 0, 1); wall.push(0); }
    for (i = 0; i < n; i++) { pos.push(M.v[i * 2] / q, M.v[i * 2 + 1] / q, -D); nor.push(0, 0, -1); wall.push(0); }
    for (i = 0; i < M.t.length; i += 3) { idx.push(M.t[i], M.t[i + 1], M.t[i + 2]); idx.push(n + M.t[i], n + M.t[i + 2], n + M.t[i + 1]); }
    M.l.forEach(function (L) {
      for (var k = 0; k < L[1]; k++) {
        var a = L[0] + k, b = L[0] + (k + 1) % L[1];
        var ax = M.v[a * 2] / q, ay = M.v[a * 2 + 1] / q, bx = M.v[b * 2] / q, by = M.v[b * 2 + 1] / q;
        var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = dy / len, ny = -dx / len, base = pos.length / 3;
        pos.push(ax, ay, D, bx, by, D, bx, by, -D, ax, ay, -D);
        for (var j = 0; j < 4; j++) { nor.push(nx, ny, 0); wall.push(1); }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    });
    return (meshes[name] = { pos: new Float32Array(pos), nor: new Float32Array(nor), wall: new Float32Array(wall), idx: new Uint16Array(idx), w: M.w });
  }

  var VS = 'attribute vec3 aPos;attribute vec3 aNor;attribute float aWall;uniform mat4 uPV;uniform mat4 uM;' +
    'varying vec3 vN;varying vec3 vP;varying vec3 vW;varying float vWall;' +
    'void main(){vec4 w=uM*vec4(aPos,1.0);vW=w.xyz;vN=mat3(uM)*aNor;vP=aPos;vWall=aWall;gl_Position=uPV*w;}';
  // Luz: base escurecida por um campo lento (as regiões pretas são falta de luz, não tinta), feixes subindo,
  // pulso suave, brilho de borda (fresnel) e linhas de varredura discretas. Saída pré-multiplicada (fundo transparente).
  var FS = 'precision mediump float;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uEye;' +
    'uniform float uT;uniform float uBeam;uniform float uPulse;uniform float uInt;uniform float uOpa;uniform float uRev;uniform float uScan;' +
    'varying vec3 vN;varying vec3 vP;varying vec3 vW;varying float vWall;' +
    'float band(float y,float c,float w){float d=(y-c)/w;return exp(-d*d);}' +
    'void main(){vec3 N=normalize(vN);vec3 V=normalize(uEye-vW);float ndv=abs(dot(N,V));float fr=pow(1.0-ndv,2.4);' +
    'float y=vP.y;float rv=uRev*2.5-1.25;if(y>rv)discard;float edge=band(y,rv,0.05)*(1.0-step(0.999,uRev));' +
    'float t=uT*uBeam;float b=band(y,mod(t,2.9)-1.45,0.11)+0.55*band(y,mod(t+1.45,2.9)-1.45,0.06);' +
    'float f=0.5+0.5*sin(y*2.4-uT*0.42+vP.x*1.6)*sin(vP.x*1.25+uT*0.27+1.3);float dim=mix(0.18,1.0,smoothstep(0.12,0.78,f));' +
    'float pu=1.0+uPulse*0.42*pow(0.5+0.5*sin(uT*2.1),4.0);float sl=1.0-uScan*0.16*step(0.5,fract(gl_FragCoord.y*0.25));' +
    'float li=(0.30+0.55*ndv)*dim;if(vWall>0.5)li*=0.6;' +
    'float I=(li+b*0.9+fr*0.5+edge*1.3)*pu*sl*uInt;' +
    'vec3 col=mix(uC2,uC1,clamp(0.2+b*0.95+fr*0.55,0.0,1.0))*I+vec3(1.0,0.96,0.82)*pow(b,3.0)*0.22*uInt;' +
    'float a=clamp(I*0.92,0.0,1.0)*uOpa;gl_FragColor=vec4(col*uOpa,a);}';
  // Partículas: pontos subindo devagar, aditivos, que nascem e somem suavemente.
  var PVS = 'attribute vec3 aSeed;uniform mat4 uPV;uniform mat4 uM;uniform float uT;uniform float uSize;varying float vA;' +
    'void main(){float y=mod(aSeed.y+uT*(0.06+aSeed.z*0.07),2.6)-1.3;vec4 w=uM*vec4(aSeed.x,y,(aSeed.z-0.5)*0.9,1.0);' +
    'vA=smoothstep(-1.3,-0.8,y)*(1.0-smoothstep(0.7,1.3,y))*(0.35+0.65*aSeed.z);gl_Position=uPV*w;gl_PointSize=uSize*(0.6+aSeed.z);}';
  var PFS = 'precision mediump float;uniform vec3 uC1;uniform float uInt;varying float vA;' +
    'void main(){vec2 c=gl_PointCoord-0.5;float d=1.0-smoothstep(0.1,0.5,length(c));float a=d*vA*0.55*uInt;gl_FragColor=vec4(uC1*a,a);}';

  function compile(gl, vs, fs) {
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); gl.deleteShader(a); gl.deleteShader(b);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  function supported() {
    try { var c = document.createElement('canvas'), g = c.getContext('webgl'); var ok = !!g; if (g && g.getExtension('WEBGL_lose_context')) g.getExtension('WEBGL_lose_context').loseContext(); return ok; } catch (e) { return false; }
  }

  /* ---------- laço único de desenho ---------- */
  function loop(now) {
    raf = 0; var dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now;
    var any = false;
    live.forEach(function (h) { if (h.running()) { h.step(dt); h.draw(); any = true; } });
    if (any && !document.hidden) raf = requestAnimationFrame(loop); else last = 0;
  }
  function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; } else kick(); });

  /**
   * Monta um holograma dentro de `host` (elemento com altura definida pelo CSS do componente).
   * opts: { model, color1, color2, intensity, opacity, size, sizeMobile, particles, speed, direction, tilt, float,
   *         beams, pulse, play, interactive, animate, onReady(), onFail() }
   */
  function mount(host, opts) {
    var mesh = buildMesh(opts.model || 'emblem');
    if (!mesh) { opts.onFail && opts.onFail('modelo'); return null; }
    var canvas = document.createElement('canvas'); canvas.className = 'holo-canvas'; canvas.setAttribute('aria-hidden', 'true');
    var gl;
    try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: !modest, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) { opts.onFail && opts.onFail('webgl'); return null; }
    var o = opts, prog, pprog, buf = {}, nPart = 0, U = {}, PU = {};
    try {
      prog = compile(gl, VS, FS); pprog = compile(gl, PVS, PFS);
    } catch (e) { opts.onFail && opts.onFail('shader'); return null; }
    ['uPV', 'uM', 'uC1', 'uC2', 'uEye', 'uT', 'uBeam', 'uPulse', 'uInt', 'uOpa', 'uRev', 'uScan'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    ['uPV', 'uM', 'uT', 'uSize', 'uC1', 'uInt'].forEach(function (k) { PU[k] = gl.getUniformLocation(pprog, k); });
    function vbo(data, target) { var b = gl.createBuffer(); gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
    buf.pos = vbo(mesh.pos); buf.nor = vbo(mesh.nor); buf.wall = vbo(mesh.wall); buf.idx = vbo(mesh.idx, gl.ELEMENT_ARRAY_BUFFER);
    function particles() {
      if (buf.part) gl.deleteBuffer(buf.part);
      nPart = Math.round((modest ? 60 : 140) * (o.particles || 0) / 100); buf.part = null;
      if (!nPart) return;
      var s = new Float32Array(nPart * 3), r = 0.5;
      for (var i = 0; i < nPart; i++) { r = (r * 9301 + 49297) % 233280 / 233280; s[i * 3] = (r - 0.5) * mesh.w * 1.15; r = (r * 9301 + 49297) % 233280 / 233280; s[i * 3 + 1] = r * 2.6; r = (r * 9301 + 49297) % 233280 / 233280; s[i * 3 + 2] = r; }
      buf.part = vbo(s);
    }
    particles();
    host.appendChild(canvas);

    var state = { t: 0, ang: -0.5, yaw: 0, yawTo: 0, rev: o.play === 'inview' && !reduced && o.animate ? 0 : 1, visible: false, playing: !!o.animate && !reduced, entered: false, w: 0, h: 0, lost: false, dpr: 1, mobile: false };
    function size() {
      var r = host.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      state.mobile = r.width < 600 || window.innerWidth < 900;
      if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
      state.w = w; state.h = h; state.dpr = d;
    }
    function draw() {
      if (state.lost || !state.w) return;
      gl.viewport(0, 0, state.w, state.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var asp = state.w / state.h, fov = 0.56, dist = 6, half = dist * Math.tan(fov / 2);
      var fill = (state.mobile ? o.sizeMobile : o.size) / 100;
      var s = fill * Math.min(half, half * asp / (mesh.w / 2)) * 0.98;
      var bob = Math.sin(state.t * 0.9) * 0.045 * (o.float / 100) * s * (o.animate ? 1 : 0);
      var M = mul(tr(0, bob, -dist), mul(rotX(o.tilt * Math.PI / 180), mul(rotY(state.ang + state.yaw), sc(s))));
      var P = persp(fov, asp, 0.5, 20), C1 = hex(o.color1, [0.98, 0.79, 0.2]), C2 = hex(o.color2, [0.72, 0.63, 0.47]);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(U.uPV, false, P); gl.uniformMatrix4fv(U.uM, false, M);
      gl.uniform3fv(U.uC1, C1); gl.uniform3fv(U.uC2, C2); gl.uniform3f(U.uEye, 0, 0, 0);
      gl.uniform1f(U.uT, state.t); gl.uniform1f(U.uBeam, 0.25 + 1.1 * o.beams / 100); gl.uniform1f(U.uPulse, o.pulse / 100);
      gl.uniform1f(U.uInt, o.intensity / 100); gl.uniform1f(U.uOpa, o.opacity / 100); gl.uniform1f(U.uRev, state.rev); gl.uniform1f(U.uScan, modest ? 0 : 1);
      [['aPos', buf.pos, 3], ['aNor', buf.nor, 3], ['aWall', buf.wall, 1]].forEach(function (a) { var l = gl.getAttribLocation(prog, a[0]); gl.bindBuffer(gl.ARRAY_BUFFER, a[1]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[2], gl.FLOAT, false, 0, 0); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx); gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_SHORT, 0);
      ['aPos', 'aNor', 'aWall'].forEach(function (k) { gl.disableVertexAttribArray(gl.getAttribLocation(prog, k)); });
      if (nPart && buf.part && state.rev > 0.6) {
        gl.useProgram(pprog); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniformMatrix4fv(PU.uPV, false, P); gl.uniformMatrix4fv(PU.uM, false, mul(tr(0, bob, -dist), mul(rotX(o.tilt * Math.PI / 180), mul(rotY(state.ang * 0.35), sc(s)))));
        gl.uniform1f(PU.uT, state.t); gl.uniform1f(PU.uSize, 2.6 * state.dpr); gl.uniform3fv(PU.uC1, C1); gl.uniform1f(PU.uInt, o.intensity / 100);
        var l = gl.getAttribLocation(pprog, 'aSeed'); gl.bindBuffer(gl.ARRAY_BUFFER, buf.part); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, nPart); gl.disableVertexAttribArray(l); gl.depthMask(true);
      }
      api.frames++;
    }
    function step(dt) {
      state.t += dt;
      var dir = o.direction === 'ccw' ? -1 : 1;
      state.ang += dt * (o.speed / 100) * 1.2 * dir;
      state.yaw += (state.yawTo - state.yaw) * Math.min(1, dt * 4);
      if (state.rev < 1) state.rev = Math.min(1, state.rev + dt / 1.8);
    }
    // Interação opcional: o ponteiro inclina o emblema na horizontal. Arraste vertical continua rolando a página.
    var px = null;
    function onMove(e) { if (!o.interactive) return; var r = host.getBoundingClientRect(); if (e.pointerType === 'mouse' || px !== null) state.yawTo = ((e.clientX - r.left) / r.width - 0.5) * 0.9; if (state.playing === false) draw(); }
    function onDown(e) { if (o.interactive && e.pointerType !== 'mouse') px = e.clientX; }
    function onUp() { px = null; state.yawTo = 0; }
    function onLeave(e) { if (e.pointerType === 'mouse') state.yawTo = 0; }
    host.addEventListener('pointermove', onMove, { passive: true }); host.addEventListener('pointerdown', onDown, { passive: true });
    host.addEventListener('pointerup', onUp, { passive: true }); host.addEventListener('pointercancel', onUp, { passive: true }); host.addEventListener('pointerleave', onLeave, { passive: true });
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function () { size(); draw(); }) : null; if (ro) ro.observe(host);
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (en) {
      state.visible = en[0].isIntersecting;
      if (state.visible && !state.entered) { state.entered = true; }
      if (state.visible) kick();
    }, { threshold: 0.01 }) : null;
    if (io) io.observe(host); else state.visible = true;
    function onLost(e) { e.preventDefault(); state.lost = true; opts.onFail && opts.onFail('perdido'); }
    canvas.addEventListener('webglcontextlost', onLost);

    var api = {
      frames: 0,
      running: function () { return state.playing && state.visible && !state.lost; },
      step: step, draw: draw,
      isPlaying: function () { return state.playing; },
      play: function () { if (!o.animate) return; state.playing = true; kick(); },
      pause: function () { state.playing = false; draw(); },
      /** Quadro determinístico (testes e capturas): fixa tempo e ângulo e desenha uma vez. */
      /** Opções efetivas (prévia × loja nos testes). */
      opts: function () { var r = {}; Object.keys(o).forEach(function (k) { if (typeof o[k] !== 'function') r[k] = o[k]; }); return r; },
      canvas: canvas,
      seek: function (t, ang) { state.t = t; state.ang = ang; state.rev = 1; draw(); },
      update: function (n) { var pp = o.particles; o = n; if (n.particles !== pp) particles(); size(); draw(); },
      dispose: function () {
        live.splice(live.indexOf(api), 1);
        if (io) io.disconnect(); if (ro) ro.disconnect();
        host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointerup', onUp); host.removeEventListener('pointercancel', onUp); host.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('webglcontextlost', onLost);
        Object.keys(buf).forEach(function (k) { if (buf[k]) gl.deleteBuffer(buf[k]); });
        gl.deleteProgram(prog); gl.deleteProgram(pprog);
        var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
        canvas.remove(); state.lost = true; AcantoHolo.disposed++;
      }
    };
    live.push(api); host.__holo = api; size();
    if (reduced || !o.animate) state.ang = -0.42;   // pose estática que mostra a profundidade
    draw(); opts.onReady && opts.onReady();
    return api;
  }

  window.AcantoHolo = { mount: mount, supported: supported, reduced: reduced, live: function () { return live.length; }, disposed: 0 };
})();
