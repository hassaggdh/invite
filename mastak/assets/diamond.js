/* diamond.js — "voxels crystallize into a gem": a unique brilliant-cut gem per guest (seeded by SHA-256 of the name).
   Diamond.create(canvas,{seed:Uint8Array(32),theme:'tw'|'cc'}) -> {build(hex,ms)->Promise, setState('idle'|'signed'|'wire'), resize(), destroy(), ready, mode}
   Diamond.ready -> Promise<'webgl'|'2d'>. three.js r170 subset lazy-loaded from ./vendor/three-diamond.min.js; 2D canvas fallback without WebGL2.
   Transparent canvas: the page owns the background. */
(function () {
  'use strict';
  var SRC = (document.currentScript && document.currentScript.src) || location.href;
  var THREE_URL = new URL('vendor/three-diamond.min.js', SRC).href;
  var PAL = {
    tw: { tones: ['#2C1A5F', '#5639A7', '#7159B8', '#B1B2DA'], att: ['#5639A7', '#7159B8'], hi: '#B1B2DA', key: '#D9D2FF', partner: ['#2A636D', '#358B9A'], rim: '#358B9A', ch: '#EEEAFB', attMix: 0.35, gemHue: 0.025, night: '#170C3B' },
    cc: { tones: ['#1F4B53', '#2A636D', '#358B9A', '#E8F0F1'], att: ['#2A636D', '#358B9A'], hi: '#E8F0F1', key: '#D6F1F4', partner: ['#5639A7', '#7159B8'], rim: '#7159B8', ch: '#E8F0F1', attMix: 0.1, gemHue: 0, night: '#0C272C' }
  };
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var TAU = Math.PI * 2;
  function rng(s) { var a = (s[4] | s[5] << 8 | s[6] << 16 | s[7] << 24) >>> 0 || 1;
    return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var eOut = function (x) { return 1 - Math.pow(1 - x, 3); };
  var eInOut = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

  /* ---------- the cut: brilliant-style gem, all proportions from the seed ---------- */
  function model(seed, theme) {
    var P = PAL[theme], R = rng(seed);
    var N = [8, 7, 9, 10][seed[0] & 3];                      // facets per ring
    var rt = 0.44 + seed[1] / 255 * 0.22;                    // table %
    var hc = 0.24 + seed[2] / 255 * 0.26;                    // crown height
    var pd = 0.68 + seed[3] / 255 * 0.42;                    // pavilion depth
    var g = 0.03, th = TAU / N, ph = seed[8] / 255 * th, i;
    var V = function (r, a, y) { return [r * Math.cos(a + ph), y, r * Math.sin(a + ph)]; };
    var T = [], M = [], G = [], G2 = [], Pv = [], top = [0, hc, 0], C = [0, -pd, 0], tri = [];
    var rm = (rt + 1) / 2 + 0.04, ym = g + (hc - g) * 0.42, rp = 0.5, yp = -pd * 0.48;
    for (i = 0; i < N; i++) {
      T.push(V(rt, i * th, hc)); M.push(V(rm, (i + 0.5) * th, ym)); G.push(V(1, i * th, g)); G2.push(V(1, i * th, -g)); Pv.push(V(rp, (i + 0.5) * th, yp));
    }
    for (i = 0; i < N; i++) {
      var j = (i + 1) % N, k = (i + N - 1) % N;
      tri.push([top, T[i], T[j]]);                                      // table
      tri.push([T[i], T[j], M[i]]);                                     // star
      tri.push([T[i], M[k], G[i]], [T[i], G[i], M[i]]);                 // bezel kite
      tri.push([M[i], G[i], G[j]]);                                     // upper girdle
      tri.push([G[i], G2[i], G2[j]], [G[i], G2[j], G[j]]);              // girdle band
      tri.push([G2[i], G2[j], Pv[i]]);                                  // lower girdle
      tri.push([G2[i], Pv[k], C], [G2[i], C, Pv[i]]);                   // pavilion main kite
    }
    var cy0 = (hc - pd) / 4;                                            // orient every face outward
    tri.forEach(function (t) {
      var a = t[0], b = t[1], c = t[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3 - cy0, mz = (a[2] + b[2] + c[2]) / 3;
      if (nx * mx + ny * my + nz * mz < 0) { t[1] = c; t[2] = b; }
    });
    // voxels filling the volume (used by the build)
    var vox = [], s = 0.2, prof = function (y) { return y >= 0 ? 1 - (1 - rt) * (y / hc) : 1 + y / pd; };
    for (var y = -pd + s * 0.6; y < hc - s * 0.3; y += s) for (var x = -1; x <= 1; x += s) for (var z = -1; z <= 1; z += s)
      if (Math.sqrt(x * x + z * z) + s * 0.55 <= prof(y) * 0.98) vox.push({ x: x, y: y, z: z, o: Math.round(y / s) + ((Math.atan2(z, x) + seed[18] / 40 + TAU) % TAU) / TAU * 0.9 + R() * 0.08, r: R() });
    vox.sort(function (a, b) { return a.o - b.o; });
    // trail streaming off one side, like the client's render
    var side = seed[9] & 1 ? 1 : -1, elev = -0.35 + seed[10] / 255 * 0.95, len = 0.6 + seed[11] / 255 * 1.2, dens = 8 + (seed[12] % 19), trail = [];
    var dx = Math.cos(elev) * side, dy = Math.sin(elev);
    for (i = 0; i < 5; i++) trail.push({ x: side * (0.86 + R() * 0.12), y: (R() - 0.35) * 0.35, z: (R() - 0.5) * 0.5, s: 0.15 + R() * 0.05 });
    for (i = 0; i < dens; i++) {
      var f = Math.pow(i / dens, 0.85), d = 1.0 + f * len, bend = f * f * 0.35;
      if (R() < 0.18) continue;
      trail.push({ x: dx * d, y: dy * d + bend * dy - 0.05 + (R() - 0.5) * 0.22 * (1 - f * 0.5), z: (R() - 0.5) * 0.6 * (1 - f), s: 0.15 - f * 0.08 + R() * 0.02 });
    }
    var hue = ((seed[13] / 255) - 0.5) * 12 / 360;                       // +/-6 degrees inside the palette band
    var nPartner = 2 + (seed[14] % 3);
    trail.forEach(function (c) { c.p = R() * TAU; c.col = P.tones[1 + Math.floor(R() * 2)]; });
    for (i = 0; i < nPartner; i++) trail[5 + Math.floor(R() * (trail.length - 5))].col = P.partner[i & 1];
    vox.forEach(function (v) { var u = (v.y + pd) / (hc + pd); v.col = P.tones[clamp(Math.floor(u * 1.6 + v.r * 1.2 + 0.3), 0, 2)]; });
    var near = [], far = [];                                              // depth layers for the opening camera move
    for (i = 0; i < 9; i++) { var na = R() * TAU, nr = 0.3 + R() * 0.55; near.push({ x: Math.cos(na) * nr, y: Math.sin(na) * nr * 0.9, z: 1.1 + R() * 1.6, s: 0.1 + R() * 0.07, v: 2 + R() * 1.8, d: R() * 0.22 }); }
    for (i = 0; i < 18; i++) far.push({ x: (R() - 0.5) * 6.4, y: (R() - 0.4) * 3.8, z: -1.6 - R() * 2.6, s: 0.2 + R() * 0.14, vy: -(0.15 + R() * 0.35), d: R() * 0.06 });
    return { near: near, far: far, P: P, N: N, rt: rt, hc: hc, pd: pd, inc: seed[21] < 150 ? [(R() - 0.5) * 0.7, (R() - 0.6) * 0.5 * pd, (R() - 0.5) * 0.7, R() * TAU, R() * TAU] : null, tri: tri, vox: vox, trail: trail, hue: hue, att: P.att[seed[15] & 1], attD: 1.1 + seed[16] / 255 * 1.0,
      spin: seed[17] & 1 ? 1 : -1, a0: seed[18] / 255 * TAU, tilt: ((seed[19] / 255) - 0.5) * 0.16, cy: (hc - pd) / 2 };
  }

  /* ---------- timeline: chars fall with gravity, bounce, burst into voxels; voxels crystallize into the gem ---------- */
  var BOUNCE = 150, FLY = 300, STAG = 10;
  function Timeline(S) {
    this.S = S; this.t = 0; this.ang = S.a0; this.state = 'idle'; this.built = false; this.b0 = -1;
    this.sig = -1; this.wire = 0; this.hex = '';
    var nV = S.vox.length, nC = 24, per = Math.ceil(nV / nC), ch = [];
    S.vox.forEach(function (v, i) { v.g = Math.floor(i / per); v.k = i % per; (ch[v.g] = ch[v.g] || []).push(v); });
    ch.forEach(function (c, g) { c.sx = -0.9 + ((g * 3) % 7) / 6 * 1.8; var x = 0, y = 0, z = 0; c.forEach(function (v) { x += v.x; y += v.y; z += v.z; }); c.c = [x / c.length, y / c.length + 0.1, z / c.length]; });
    this.chunks = ch; this.per = per;
  }
  Timeline.prototype.plan = function (ms) {
    this.bms = ms; this.X = clamp(ms * 0.24, 250, 600); var A = ms - this.X;
    this.fd = clamp(A * 0.3, 200, 620); this.span = Math.max(100, A - this.fd - BOUNCE * 0.5 - FLY - STAG * this.per);
  };
  Timeline.prototype.gStart = function (g) { var n = this.chunks.length; return n > 1 ? g / (n - 1) * this.span : 0; };
  Timeline.prototype.phase = function (now) { // -1 assembling, 0..1 crystallizing, 2 done
    if (this.b0 < 0) return this.built ? 2 : -1;
    var e = now - this.b0 - (this.bms - this.X); return e < 0 ? -1 : clamp(e / this.X, 0, 1);
  };
  Timeline.prototype.voxP = function (v, now) {
    if (this.b0 < 0) return 0;
    return clamp((now - this.b0 - this.gStart(v.g) - this.fd - BOUNCE * 0.5 - v.k * STAG) / FLY, 0, 1);
  };
  Timeline.prototype.charS = function (g, now) {
    if (this.b0 < 0) return null;
    var e = now - this.b0 - this.gStart(g), fd = this.fd;
    if (e < 0) return null;
    if (e < fd) { var p = e / fd; return { up: (1 - p * p) * 3.2, a: clamp(p * 4, 0, 1), sc: 1 }; }
    e -= fd; if (e < BOUNCE) { var q = e / BOUNCE; return { up: 0.16 * Math.sin(Math.PI * q), a: 1 - q * q, sc: 1 - 0.45 * q * q }; }
    return null;
  };

  /* ---------- three.js renderer ---------- */
  function makeGL(T, canvas, S) {
    var P = S.P, tl = new Timeline(S), raf = 0, last = 0, vis = true, inView = true, dead = false;
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0, 0);
    renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputColorSpace = T.SRGBColorSpace;
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 0.1, 100);
    // jewellery-studio environment: dark room, a top softbox, a key strip (theme) and a rim strip (partner) -> crisp light/dark facet reflections
    var es = new T.Scene(), pg = new T.PlaneGeometry(1, 1), eMats = [];
    es.background = new T.Color(P.tones[2]).offsetHSL(P.gemHue, 0, 0).multiplyScalar(0.32);
    function panel(col, k, x, y, z, w, h) { var m = new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide }); eMats.push(m);
      var me = new T.Mesh(pg, m); me.position.set(x, y, z); me.scale.set(w, h, 1); me.lookAt(0, 0, 0); es.add(me); }
    panel(P.hi, 1.3, 0, 6, 1, 5, 3);               // top softbox, theme-tinted and soft
    panel('#ffffff', 5, 0.6, 6.2, 0.4, 5, 0.22);   // thin crisp strip -> a line, not a white patch, on the table
    panel(P.key, 6, -6, 1.5, 2, 1.2, 6);           // key strip, left
    panel(P.rim, 7, 6, 0.5, -3, 1, 5);             // rim strip, right/back
    panel('#ffffff', 2, 2, -1, 6, 3, 0.6);         // low front kicker for the pavilion
    panel(P.hi, 3, 5, -1.5, 3, 1, 3);              // right-front kicker
    panel(P.tones[2], 3, -3, -4, -3, 4, 2);        // coloured floor bounce
    for (var pi = 0; pi < 7; pi++) { var pa = pi / 7 * TAU; panel(pi % 3 ? '#ffffff' : P.hi, 16, Math.cos(pa) * 4.5, 3.2 + (pi % 2) * 1.2, Math.sin(pa) * 4.5, 0.35, 0.35); }  // small sparkle sources
    var pm = new T.PMREMGenerator(renderer), env = pm.fromScene(es, 0.015).texture; pm.dispose(); pg.dispose(); eMats.forEach(function (m) { m.dispose(); });
    scene.environment = env; scene.environmentIntensity = 1.0;
    var key = new T.DirectionalLight(P.key, 4); scene.add(key);
    var rim = new T.DirectionalLight(P.rim, 5); rim.position.set(5, 1.2, -4); scene.add(rim);
    var hueC = function (h) { return new T.Color(h).offsetHSL(S.hue, 0, 0); };
    var root = new T.Group(), spin = new T.Group(); root.add(spin); scene.add(root); root.rotation.z = S.tilt;
    var pos = []; S.tri.forEach(function (t) { t.forEach(function (v) { pos.push(v[0], v[1], v[2]); }); });
    var gGeo = new T.BufferGeometry(); gGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gGeo.computeVertexNormals();
    var mGem = new T.MeshPhysicalMaterial({ color: hueC(P.hi), transmission: 1, ior: 2.1, thickness: 1.4, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
      attenuationColor: hueC(S.att).lerp(hueC(P.hi), P.attMix).offsetHSL(P.gemHue, 0, 0), attenuationDistance: S.attD, iridescence: 0.25, iridescenceIOR: 1.4, specularIntensity: 1, specularColor: hueC(P.hi), flatShading: true,
      side: T.DoubleSide, transparent: true, opacity: 1, envMapIntensity: 1 });
    var gem = new T.Mesh(gGeo, mGem); spin.add(gem);
    var mCore = new T.MeshPhysicalMaterial({ color: hueC(P.tones[2]), emissive: hueC(P.tones[1]), emissiveIntensity: 0.35, metalness: 0.45, roughness: 0.2, flatShading: true, transparent: true, opacity: 1 });
    var core = new T.Mesh(gGeo, mCore); core.scale.setScalar(0.72); core.rotation.y = Math.PI / S.N; spin.add(core);
    var incl = null;                                   // occasional inclusion: one small mirror facet inside that catches the light
    if (S.inc) { var ig = new T.BufferGeometry(); ig.setAttribute('position', new T.Float32BufferAttribute([0, 0.12, 0, -0.1, -0.06, 0.02, 0.11, -0.05, -0.02], 3)); ig.computeVertexNormals();
      incl = new T.Mesh(ig, new T.MeshPhysicalMaterial({ color: hueC(P.hi), metalness: 1, roughness: 0.05, side: T.DoubleSide, transparent: true }));
      incl.position.set(S.inc[0], S.inc[1], S.inc[2]); incl.rotation.set(S.inc[3], S.inc[4], 0); spin.add(incl); }
    var eGeo = new T.EdgesGeometry(gGeo, 8), wm = new T.LineBasicMaterial({ color: hueC(P.hi), transparent: true, opacity: 0, depthWrite: false });
    var wire = new T.LineSegments(eGeo, wm); wire.visible = false; spin.add(wire);
    var cube = new T.RoundedBoxGeometry(1, 1, 1, 2, 0.14);
    var mVox = new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, specularIntensity: 1, envMapIntensity: 1.1 });
    var vox = new T.InstancedMesh(cube, mVox, S.vox.length); vox.instanceMatrix.setUsage(T.DynamicDrawUsage); vox.frustumCulled = false;
    S.vox.forEach(function (v, i) { v.c3 = hueC(v.col); vox.setColorAt(i, v.c3); }); spin.add(vox);
    var tmpC = new T.Color(), hiC = new T.Color('#ffffff');
    var trl = new T.InstancedMesh(cube, mVox, S.trail.length); trl.instanceMatrix.setUsage(T.DynamicDrawUsage); trl.frustumCulled = false;
    S.trail.forEach(function (c, i) { trl.setColorAt(i, hueC(c.col)); }); root.add(trl);
    function tex(fn, sz) { var c = document.createElement('canvas'); c.width = c.height = sz; fn(c.getContext('2d'), sz); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
    var shT = tex(function (g, s) { var r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,.6)'); r.addColorStop(0.55, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 64);
    var shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shT, color: new T.Color(P.night).multiplyScalar(0.45), transparent: true, depthWrite: false, opacity: 0 }));   // tinted toward the theme's darkest colour, not grey
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -S.pd - 0.3 - S.cy; shadow.scale.set(2, 2, 1); scene.add(shadow);
    spin.position.y = -S.cy;
    // hex characters: one InstancedMesh of camera-facing quads, atlas = 16 glyphs x 3 focus levels (crisp / soft / bokeh)
    var nMid = tl.chunks.length, nNear = S.near.length, nFar = S.far.length, nCh = nMid + nNear + nFar, CELL = 96;
    var atlasC = document.createElement('canvas'), atlas = new T.CanvasTexture(atlasC); atlas.colorSpace = T.SRGBColorSpace; atlasC.width = 16 * CELL; atlasC.height = 3 * CELL;
    function paintAtlas() {
      var g = atlasC.getContext('2d'), H = '0123456789abcdef', hasF = typeof g.filter === 'string'; g.clearRect(0, 0, atlasC.width, atlasC.height);
      g.font = '700 ' + Math.round(CELL * 0.74) + 'px IT, ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      for (var c = 0; c < 16; c++) for (var r = 0; r < 3; r++) {
        var cx = c * CELL + CELL / 2, cy = r * CELL + CELL / 2 + CELL * 0.03, rad = [0, CELL * 0.03, CELL * 0.075][r], taps = [1, 8, 14][r];
        if (r && hasF) { g.filter = 'blur(' + rad * 0.8 + 'px)'; g.globalAlpha = 1; g.fillText(H[c], cx, cy); g.filter = 'none'; continue; }
        for (var k = 0; k < taps; k++) { var a = k / taps * TAU; g.globalAlpha = r ? (r === 1 ? 0.22 : 0.13) : 1; g.fillText(H[c], cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
      }
      g.globalAlpha = 1; atlas.needsUpdate = true; atlasOk = true;
    }
    var atlasOk = false, hexSet = '';
    var mCh = new T.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, toneMapped: false });
    mCh.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aUv;\nvarying float vA;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv + aUv.xy) * vec2(1.0 / 16.0, 1.0 / 3.0);\nvA = aUv.z;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <alphatest_fragment>', 'diffuseColor.a *= vA;\n#include <alphatest_fragment>');
    };
    var qGeo = new T.PlaneGeometry(1, 1), aUv = new T.InstancedBufferAttribute(new Float32Array(nCh * 3), 3); aUv.setUsage(T.DynamicDrawUsage);
    qGeo.setAttribute('aUv', aUv);
    var chars = new T.InstancedMesh(qGeo, mCh, nCh); chars.instanceMatrix.setUsage(T.DynamicDrawUsage); chars.frustumCulled = false; chars.renderOrder = 10; chars.visible = false;
    for (var ci = 0; ci < nCh; ci++) chars.setColorAt(ci, new T.Color(0)); scene.add(chars);
    var cNear = new T.Color(P.hi).lerp(new T.Color('#ffffff'), 0.4), cMid = new T.Color(P.ch), cFar = new T.Color(P.tones[3]).lerp(new T.Color(P.night), 0.5);
    // camera: dolly from close/high/wide to the idle framing; light pointer / tilt parallax while building
    var D0 = 7, par = { x: 0, y: 0, tx: 0, ty: 0, a: 0 }, camE = -1, lastW = 300, lastH = 300, curE = 1;
    function fitD(asp) { var tf = Math.tan(24 * Math.PI / 360); return Math.max(1.4 / tf, 1.5 / (tf * asp)) + 0.4; }
    function setCam(e) {
      var k = 1 - Math.pow(1 - e, 2.6), dist = D0 * (0.5 + 0.5 * k), pitch = 0.54 - 0.24 * k + par.y * 0.05 * par.a, yaw = par.x * 0.09 * par.a;
      cam.fov = 38 - 14 * k; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(0, -0.05 + 0.12 * (1 - k), 0); cam.updateProjectionMatrix();
    }
    function onPtr(ev) { par.tx = clamp(ev.clientX / (innerWidth || 1) * 2 - 1, -1, 1); par.ty = clamp(ev.clientY / (innerHeight || 1) * 2 - 1, -1, 1); }
    function onTilt(ev) { if (ev.gamma == null) return; par.tx = clamp(ev.gamma / 30, -1, 1); par.ty = clamp((ev.beta - 45) / 30, -1, 1); }
    if (!RM) { addEventListener('pointermove', onPtr, { passive: true }); addEventListener('deviceorientation', onTilt, { passive: true }); }
    var O = new T.Object3D(), V = new T.Vector3(), baseAttD = S.attD;

    function resize() {
      var w = canvas.clientWidth || canvas.width || 300, hh = canvas.clientHeight || canvas.height || 300;
      renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)); renderer.setSize(w, hh, false);
      cam.aspect = w / hh;
      lastW = w; lastH = hh; D0 = fitD(cam.aspect); camE = -1; setCam(1);
      if (!raf) draw(performance.now());
    }

    function draw(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
      tl.t += dt;
      var t = tl.t, ph = tl.phase(now), building = tl.b0 >= 0, sigE = tl.sig >= 0 ? (now - tl.sig) / 1000 : -1;
      tl.wire += ((tl.state === 'wire' ? 1 : 0) - tl.wire) * Math.min(1, dt * 2.4);
      var w = tl.wire, solid = 1 - w;
      tl.ang += dt * (RM ? 0.05 : (TAU / 14) * S.spin * (1 - w * 0.5));
      spin.rotation.y = tl.ang;
      var bob = RM ? 0 : Math.sin(t * 0.8) * 0.035; root.position.y = bob;
      var cr = ph === 2 ? 1 : ph < 0 ? 0 : eInOut(ph), gemA = cr * solid;   // 0 = voxels, 1 = gem
      gem.visible = core.visible = gemA > 0.003; mGem.opacity = gemA; mCore.opacity = gemA * 0.9; if (incl) { incl.visible = gem.visible; incl.material.opacity = gemA; }
      shadow.material.opacity = 0.55 * (building ? cr : tl.built ? 1 : 0) * solid;
      // key light rests upper-left; sweeps across once at crystallize and on sign (crisp specular pass over the facets)
      var sw = ph >= 0.25 && ph <= 1 ? (ph - 0.25) / 0.75 : sigE >= 0 && sigE < 0.9 ? sigE / 0.9 : -1;
      var ka = sw >= 0 ? -2.2 + eInOut(sw) * 3.0 : -2.2 + Math.sin(t * 0.35) * 0.12;
      key.position.set(Math.cos(ka) * 6, 5.5, Math.sin(ka) * 3 + 4);
      key.intensity = 4 + (sw >= 0 ? Math.pow(Math.sin(Math.PI * sw), 2) * 6 : 0);
      var pulse = 1, rich = 0;
      if (sigE >= 0) { pulse = sigE < 0.45 ? 1 + 0.05 * Math.sin(Math.PI * sigE / 0.45) : 1; rich = clamp(sigE / 0.9, 0, 1); }
      root.scale.setScalar(pulse);
      mGem.dispersion = sigE >= 0 && sigE < 1.2 ? 5 * Math.sin(Math.PI * sigE / 1.2) : 0;
      mGem.attenuationDistance = baseAttD * (1 - rich * 0.3); renderer.toneMappingExposure = 1.15 + rich * 0.1;
      var showVox = building && cr < 1;
      vox.visible = showVox;
      if (building) { root.updateMatrixWorld(); tl.chunks.forEach(function (ch) {   // each char lands in its own column, then bursts into voxels
        V.set(ch.c[0], ch.c[1], ch.c[2]); spin.localToWorld(V); V.set(ch.sx, V.y, 0.55); ch.W = [V.x, V.y, V.z]; spin.worldToLocal(V); ch.L = [V.x, V.y, V.z]; }); }
      if (showVox) {
        S.vox.forEach(function (v, i) {
          var p = tl.voxP(v, now), c0 = tl.chunks[v.g].L, e = eOut(p), sc = 0.17 * (p > 0 ? 0.35 + 0.65 * e : 0), dis = clamp(cr * 1.6 - v.r * 0.6, 0, 1);
          sc *= 1 - dis * dis; if (cr > 0) { tmpC.copy(v.c3).lerp(hiC, Math.min(1, dis * 1.6)); vox.setColorAt(i, tmpC); }
          O.position.set(c0[0] + (v.x - c0[0]) * e, c0[1] + (v.y - c0[1]) * e, c0[2] + (v.z - c0[2]) * e);
          O.rotation.set((1 - e) * 2 * v.r, (1 - e) * 3 * v.r, 0); O.scale.setScalar(Math.max(sc, 1e-4)); O.updateMatrix(); vox.setMatrixAt(i, O.matrix);
        });
        vox.instanceMatrix.needsUpdate = true; if (cr > 0) vox.instanceColor.needsUpdate = true;
      }
      var tg = (ph === 2 ? 1 : ph < 0 ? 0 : eOut(clamp(ph * 1.3 - 0.15, 0, 1))) * solid;
      trl.visible = tg > 0.003;
      if (trl.visible) {
        var dft = RM ? 0 : 1;
        S.trail.forEach(function (c, i) {
          O.position.set(c.x * (0.55 + 0.45 * tg) + Math.sin(t * 0.5 + c.p) * 0.03 * dft, c.y * tg + Math.sin(t * 0.7 + c.p * 2) * 0.035 * dft - S.cy * 0.25, c.z + Math.cos(t * 0.4 + c.p) * 0.03 * dft);
          O.rotation.set(c.p + t * 0.25 * dft, c.p * 0.7 + t * 0.18 * dft, 0.4); O.scale.setScalar(Math.max(c.s * tg, 1e-4)); O.updateMatrix(); c.lp = [O.position.x, O.position.y, O.position.z, c.s * tg]; trl.setMatrixAt(i, O.matrix);
        });
        trl.instanceMatrix.needsUpdate = true;
      }
      // camera move + parallax
      par.a += ((building ? 1 : 0) - par.a) * Math.min(1, dt * 2); par.x += (par.tx - par.x) * Math.min(1, dt * 3); par.y += (par.ty - par.y) * Math.min(1, dt * 3);
      var bE = building ? (now - tl.b0) / 1000 : 0, camT = building ? Math.min(1.6, tl.bms * 0.00073) : 1, e = building ? clamp(bE / camT, 0, 1) : 1;
      curE = e;
      if (e < 1 || par.a > 0.002 || camE !== 1) { setCam(e); camE = e < 1 || par.a > 0.002 ? 0 : 1; }
      // characters in three depth layers
      chars.visible = building && ph < 0.25;
      if (chars.visible) {
        if (!atlasOk) paintAtlas();
        if (hexSet !== tl.hex) { hexSet = tl.hex; for (var i = 0; i < nCh; i++) { aUv.setXY(i, parseInt(tl.hex[i % tl.hex.length] || '0', 16), i < nMid ? 2 : i < nMid + nNear ? 0 : 1); } }
        var put = function (i, x, y, z, s, col, a) { O.position.set(x, y, z); O.quaternion.copy(cam.quaternion); O.scale.set(s, s, 1); O.updateMatrix(); chars.setMatrixAt(i, O.matrix); chars.setColorAt(i, col); aUv.setZ(i, clamp(a, 0, 1)); };
        tl.chunks.forEach(function (ch, g) { var st = tl.charS(g, now); if (st) put(g, ch.W[0], ch.W[1] + st.up, ch.W[2], 0.34 * st.sc, cMid, st.a); else put(g, 0, 0, 0, 1e-4, cMid, 0); });
        var u = bE / camT;
        var tfv = Math.tan(cam.fov * Math.PI / 360); cam.updateMatrixWorld();
        S.near.forEach(function (c, j) { var dd = c.z - c.v * Math.max(0, bE - c.d * camT), a = 0.34 * clamp((bE / camT - c.d) * 10, 0, 1) * clamp((dd - 0.3) * 2.5, 0, 1);
          V.set(c.x * c.z * tfv * cam.aspect, c.y * c.z * tfv, -dd); cam.localToWorld(V);         // fixed lateral offset in camera space -> flies outward as it nears
          put(nMid + j, V.x, V.y, V.z, c.s * (0.6 + 0.4 * c.z), cNear, a); });
        S.far.forEach(function (c, j) { var a = 0.6 * clamp((u - c.d) * 12, 0, 1) * (1 - cr) * clamp((2.2 - u) * 2, 0, 1);
          put(nMid + nNear + j, c.x, c.y + c.vy * bE, c.z, c.s, cFar, a); });
        chars.instanceMatrix.needsUpdate = true; chars.instanceColor.needsUpdate = true; aUv.needsUpdate = true;
      }
      wire.visible = w > 0.01; wm.opacity = w * 0.38;
      renderer.render(scene, cam);
    }
    var api = { hold: false };
    function loop(now) { raf = 0; if (dead) return; if (api.hold) { raf = requestAnimationFrame(loop); return; } try { draw(now); } catch (e) { dead = true; if (window.console) console.warn('Diamond', e); return; } if (vis && inView) raf = requestAnimationFrame(loop); }
    function kick() { if (!raf && !dead && vis && inView) { last = 0; raf = requestAnimationFrame(loop); } }
    function onVis() { vis = !document.hidden; if (vis) kick(); }
    document.addEventListener('visibilitychange', onVis);
    var io = window.IntersectionObserver ? new IntersectionObserver(function (e) { inView = e[e.length - 1].isIntersecting; kick(); }) : null; if (io) io.observe(canvas);
    var ro = window.ResizeObserver ? new ResizeObserver(function () { resize(); }) : null; if (ro) ro.observe(canvas);
    resize(); kick();
    // one-off square render at `size`, copied out in the same task (works without preserveDrawingBuffer, incl. iOS Safari), then the live view is restored before the browser composites
    // offscreen-quality still: re-render the drawing buffer at size x size (MSAA, transparent), read it back in the same task
    // (valid without preserveDrawingBuffer, incl. iOS Safari), then restore the live view before the browser composites.
    // Steps down 2048 -> 1600 -> 1024 if the GPU caps or fails the buffer.
    // frame the real projected bounds (gem + every visible trail voxel [+ shadow]) with 8% margin on each side, gem centred
    function fitAll(withShadow) {
      root.updateMatrixWorld(true);
      var pts = [], tgt = new T.Vector3(0, S.cy, 0); spin.localToWorld(tgt);
      S.tri.forEach(function (t) { t.forEach(function (v) { var q = new T.Vector3(v[0], v[1], v[2]); spin.localToWorld(q); pts.push([q, 0]); }); });
      if (trl.visible) S.trail.forEach(function (c) { if (!c.lp || c.lp[3] < 0.01) return; var q = new T.Vector3(c.lp[0], c.lp[1], c.lp[2]).applyMatrix4(root.matrixWorld); pts.push([q, c.lp[3] * 0.9 * root.scale.x]); });
      if (withShadow) [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]].forEach(function (o) { pts.push([new T.Vector3(o[0], shadow.position.y, o[1]), 0]); });
      var dir = new T.Vector3().subVectors(cam.position, new T.Vector3(0, -0.05, 0)).normalize(), d = cam.position.length(), tf = Math.tan(cam.fov * Math.PI / 360);
      for (var it = 0; it < 7; it++) {
        cam.position.copy(dir).multiplyScalar(d).add(tgt); cam.lookAt(tgt); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        var m = 0;
        pts.forEach(function (pr2) { V.copy(pr2[0]).applyMatrix4(cam.matrixWorldInverse); var zz = Math.max(0.05, -V.z); m = Math.max(m, (Math.abs(V.x) + pr2[1]) / (zz * tf), (Math.abs(V.y) + pr2[1]) / (zz * tf)); });
        d *= Math.pow(m / 0.84, 0.9);
      }
      cam.position.copy(dir).multiplyScalar(d).add(tgt); cam.lookAt(tgt); cam.updateMatrixWorld();
    }
    function snapshot(size, opt) {
      opt = opt || {}; var shOp = shadow.material.opacity, shV = shadow.visible;
      var gl = renderer.getContext(), pr = renderer.getPixelRatio(), oa = cam.aspect, oD = D0, out = null;
      var maxV = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0], gl.getParameter(gl.MAX_TEXTURE_SIZE));
      var tries = [size, 1600, 1024, 512].filter(function (z, i, a) { return z <= size && z <= maxV && a.indexOf(z) === i; });
      try {
        for (var ti = 0; ti < tries.length && !out; ti++) {
          var z = tries[ti];
          try {
            renderer.setPixelRatio(1); renderer.setSize(z, z, false);
            cam.aspect = 1; D0 = fitD(1); setCam(1); fitAll(opt.shadow !== false && shOp > 0.01); shadow.visible = opt.shadow !== false;
            while (gl.getError()) { /* clear stale errors */ }
            renderer.render(scene, cam);
            if (gl.isContextLost() || gl.drawingBufferWidth < z || gl.drawingBufferHeight < z || gl.getError() === gl.OUT_OF_MEMORY) continue;
            var px = new Uint8Array(z * z * 4), c2 = document.createElement('canvas'); c2.width = c2.height = z;
            var ctx2 = c2.getContext('2d'), img = ctx2.createImageData(z, z), d = img.data, row = z * 4;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, z, z, gl.RGBA, gl.UNSIGNED_BYTE, px);
            if (gl.getError() === gl.OUT_OF_MEMORY) continue;
            for (var y = 0; y < z; y++) for (var x = 0, si = (z - 1 - y) * row, di = y * row; x < row; x += 4) {   // flip + un-premultiply
              var al = px[si + x + 3], k = al ? 255 / al : 0;
              d[di + x] = Math.min(255, px[si + x] * k); d[di + x + 1] = Math.min(255, px[si + x + 1] * k); d[di + x + 2] = Math.min(255, px[si + x + 2] * k); d[di + x + 3] = al;
            }
            ctx2.putImageData(img, 0, 0); out = c2;
          } catch (e) { /* try the next size down */ }
        }
      } finally {
        shadow.visible = shV; shadow.material.opacity = shOp;
        cam.aspect = oa; D0 = oD; renderer.setPixelRatio(pr); renderer.setSize(lastW, lastH, false); camE = -1; setCam(curE); renderer.render(scene, cam);
      }
      if (!out) throw new Error('snapshot failed');
      return out;
    }
    return Object.assign(api, {
      tl: tl, kick: kick, mode: 'webgl', resize: resize, renderer: renderer, _draw: draw, snapshot: snapshot,
      destroy: function () { dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); if (io) io.disconnect(); if (ro) ro.disconnect();
        [gGeo, eGeo, cube, mGem, mCore, mVox, wm, env, shT, shadow.geometry, shadow.material].forEach(function (o) { o.dispose(); }); if (incl) { incl.geometry.dispose(); incl.material.dispose(); }
        vox.dispose(); trl.dispose(); chars.dispose(); qGeo.dispose(); mCh.dispose(); atlas.dispose(); removeEventListener('pointermove', onPtr); removeEventListener('deviceorientation', onTilt); renderer.dispose(); }
    });
  }

  /* ---------- 2D canvas fallback: flat-shaded faceted gem ---------- */
  function hex2rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function make2D(canvas, S) {
    var P = S.P, tl = new Timeline(S), ctx = canvas.getContext('2d'), raf = 0;
    if (!ctx) throw new Error('no 2d context');
    var last = 0, dead = false, vis = true, W = 1, Hh = 1, dpr = 1, U = 10;
    var dk = hex2rgb(P.tones[0]), md = hex2rgb(S.att), hi = hex2rgb(P.hi), rimc = hex2rgb(P.rim);
    function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth || 300; Hh = canvas.clientHeight || 300;
      canvas.width = W * dpr; canvas.height = Hh * dpr; U = Math.min(W / 3, Hh / 3); if (!raf) draw(performance.now()); }
    function draw(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; tl.t += dt;
      var t = tl.t, ph = tl.phase(now), building = tl.b0 >= 0, sigE = tl.sig >= 0 ? (now - tl.sig) / 1000 : -1;
      tl.wire += ((tl.state === 'wire' ? 1 : 0) - tl.wire) * Math.min(1, dt * 2.4);
      tl.ang += dt * (RM ? 0.05 : (TAU / 14) * S.spin);
      var cr = ph === 2 ? 1 : ph < 0 ? 0 : eInOut(ph), ca = Math.cos(tl.ang), sa = Math.sin(tl.ang), cp = Math.cos(0.3), sp = Math.sin(0.3);
      var cx = W / 2, cy = Hh / 2 + (RM ? 0 : Math.sin(t * 0.8) * U * 0.035); CX = cx; CY = cy; var rich = sigE >= 0 ? clamp(sigE / 0.9, 0, 1) : 0;
      var sw = sigE >= 0 && sigE < 0.9 ? sigE / 0.9 : ph >= 0 && ph <= 1 ? ph : -1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, Hh);
      var pr = function (v) { var x = v[0] * ca - v[2] * sa, z = v[0] * sa + v[2] * ca, y = v[1] - S.cy; return [cx + x * U, cy - y * cp * U + z * sp * U, z * cp + y * sp]; };
      var F = [];
      S.tri.forEach(function (tr) {
        var a = pr(tr[0]), b = pr(tr[1]), c = pr(tr[2]), cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        F.push({ a: a, b: b, c: c, d: (a[2] + b[2] + c[2]) / 3, front: cross < 0 }); grow(a[0], a[1], 0); grow(b[0], b[1], 0); grow(c[0], c[1], 0);
      });
      F.sort(function (x, y) { return x.d - y.d; });
      var al = cr * (1 - tl.wire);
      F.forEach(function (f) {
        ctx.beginPath(); ctx.moveTo(f.a[0], f.a[1]); ctx.lineTo(f.b[0], f.b[1]); ctx.lineTo(f.c[0], f.c[1]); ctx.closePath();
        if (al > 0.01) {
          var shade = clamp(0.35 + 0.45 * Math.sin(f.a[0] * 0.013 + f.c[1] * 0.021 + tl.ang * 2) + (f.front ? 0.15 : -0.2), 0, 1);
          if (sw >= 0) shade = clamp(shade + 0.5 * Math.exp(-Math.pow(((f.a[0] - cx) / U + 1.2 - sw * 2.4) / 0.35, 2)), 0, 1);
          var A = shade < 0.5 ? dk : md, B = shade < 0.5 ? md : hi, m = shade < 0.5 ? shade * 2 : (shade - 0.5) * 2 * (0.75 + rich * 0.25);
          var col = [A[0] + (B[0] - A[0]) * m, A[1] + (B[1] - A[1]) * m, A[2] + (B[2] - A[2]) * m];
          if (!f.front) col = [col[0] * 0.6 + rimc[0] * 0.1, col[1] * 0.6 + rimc[1] * 0.1, col[2] * 0.6 + rimc[2] * 0.1];
          ctx.globalAlpha = al * (f.front ? 0.82 : 0.95); ctx.fillStyle = 'rgb(' + (col[0] | 0) + ',' + (col[1] | 0) + ',' + (col[2] | 0) + ')'; ctx.fill();
          if (f.front) { ctx.globalAlpha = al * 0.35; ctx.strokeStyle = P.hi; ctx.lineWidth = 0.6; ctx.stroke(); }
        }
        if (tl.wire > 0.01 && f.front) { ctx.globalAlpha = tl.wire * 0.35; ctx.strokeStyle = P.hi; ctx.lineWidth = 0.8; ctx.stroke(); }
      });
      ctx.globalAlpha = 1;
      var tg = (ph === 2 ? 1 : ph < 0 ? 0 : clamp(ph * 1.3 - 0.15, 0, 1)) * (1 - tl.wire);
      if (tg > 0.01) S.trail.forEach(function (c) { var s = c.s * U * tg, x = cx + c.x * U * (0.55 + 0.45 * tg), y = cy - (c.y * tg - S.cy * 0.25) * U + Math.sin(t * 0.7 + c.p) * U * 0.03; grow(x, y, s * 0.75);
        ctx.save(); ctx.translate(x, y); ctx.rotate(c.p + t * 0.2); ctx.fillStyle = c.col; ctx.globalAlpha = 0.95; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.fillStyle = P.hi; ctx.globalAlpha = 0.25; ctx.fillRect(-s / 2, -s / 2, s, s * 0.3); ctx.restore(); });
      if (building && ph < 0.2) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = P.ch;
        S.vox.forEach(function (v) { var p = tl.voxP(v, now); if (p <= 0) return; var ch = tl.chunks[v.g], e = eOut(p), tq = pr([v.x, v.y, v.z]), l0 = [cx + ch.sx * U, pr(ch.c)[1]], s = U * 0.15 * (1 - clamp(cr * 1.5 - v.r * 0.5, 0, 1));
          ctx.globalAlpha = 0.9; ctx.fillStyle = v.col; ctx.fillRect(l0[0] + (tq[0] - l0[0]) * e - s / 2, l0[1] + (tq[1] - l0[1]) * e - s / 2, s, s); });
        ctx.fillStyle = P.ch;
        tl.chunks.forEach(function (ch, g) { var st = tl.charS(g, now); if (!st) return; var p = pr(ch.c);
          ctx.font = '700 ' + Math.round(U * 0.34 * st.sc) + 'px IT, ui-monospace, monospace'; ctx.globalAlpha = st.a;
          ctx.fillText(tl.hex[g % tl.hex.length] || '0', cx + ch.sx * U, p[1] - st.up * U); });
        ctx.globalAlpha = 1; }
    }
    var api = { hold: false };
    function loop(now) { raf = 0; if (dead) return; if (api.hold) { raf = requestAnimationFrame(loop); return; } try { draw(now); } catch (e) { dead = true; if (window.console) console.warn('Diamond', e); return; } if (vis) raf = requestAnimationFrame(loop); }
    function kick() { if (!raf && !dead && vis) { last = 0; raf = requestAnimationFrame(loop); } }
    function onVis() { vis = !document.hidden; if (vis) kick(); }
    document.addEventListener('visibilitychange', onVis);
    var ro = window.ResizeObserver ? new ResizeObserver(function () { resize(); }) : null; if (ro) ro.observe(canvas);
    resize(); kick();
    var bb = null, CX = 0, CY = 0;
    function grow(x, y, r) { if (bb) { bb[0] = Math.min(bb[0], x - r); bb[1] = Math.min(bb[1], y - r); bb[2] = Math.max(bb[2], x + r); bb[3] = Math.max(bb[3], y + r); } }
    function snapshot(size) {   // re-draw the fallback at size x size (not an upscale), fitted to its real bounds + 8% margin, gem centred; restore in the same task
      var out = document.createElement('canvas'), now = performance.now(); out.width = out.height = size;
      try {
        dpr = 1; W = Hh = size; canvas.width = canvas.height = size; U = size / 3.6;
        bb = [1e9, 1e9, -1e9, -1e9]; last = now; draw(now);                     // measure pass
        var h = Math.max(CX - bb[0], bb[2] - CX, CY - bb[1], bb[3] - CY); bb = null;
        U *= (size / 2 * 0.84) / Math.max(1, h); last = now; draw(now);          // fitted pass
        out.getContext('2d').drawImage(canvas, 0, 0);
      }
      finally { resize(); draw(performance.now()); }
      return out;
    }
    return { tl: tl, kick: kick, mode: '2d', resize: resize, _draw: draw, snapshot: snapshot, destroy: function () { dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); if (ro) ro.disconnect(); } };
  }

  /* ---------- loader + public API ---------- */
  function hasGL() { try { return !!(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')); } catch (e) { return false; } }
  var threeP = null;
  function loadThree() { return threeP || (threeP = hasGL() ? import(THREE_URL).catch(function () { return null; }) : Promise.resolve(null)); }
  var ready = loadThree().then(function (T) { return T ? 'webgl' : '2d'; });

  function create(canvas, opts) {
    opts = opts || {};
    var S = model(opts.seed || new Uint8Array(32), opts.theme === 'cc' ? 'cc' : 'tw'), impl = null, pend = [], dead = false, pendFin = null;
    var init = loadThree().then(function (T) {
      if (dead) return;
      if (T && !opts.force2d) { try { impl = makeGL(T, canvas, S); } catch (e) { if (window.console) console.warn('Diamond: WebGL failed, using 2D', e); impl = null; } }
      if (!impl) {
        try { impl = make2D(canvas, S); } catch (e) {   // canvas already holds a WebGL context: swap in a fresh element
          var c2 = canvas.cloneNode(false); if (canvas.parentNode) canvas.parentNode.replaceChild(c2, canvas); canvas = c2;
          try { impl = make2D(canvas, S); } catch (e2) { impl = { tl: new Timeline(S), kick: function () {}, mode: 'none', resize: function () {}, destroy: function () {} }; }
        }
      }
      pend.forEach(function (f) { f(); }); pend = [];
    });
    function when(f) { if (impl) f(); else if (!dead) pend.push(f); }
    return {
      ready: init,
      get mode() { return impl ? impl.mode : 'pending'; },
      get canvas() { return canvas; },
      build: function (hex, ms) {
        ms = ms == null ? 2200 : +ms || 0;
        return new Promise(function (res) {
          var done = false, fin = function () { if (!done) { done = true; if (pendFin === fin) pendFin = null; res(); } };
          if (pendFin) pendFin(); pendFin = fin;
          setTimeout(fin, ms + 2500);                       // never leave the page waiting
          if (dead) return fin();
          when(function () { try {
          var tl = impl.tl; tl.hex = String(hex || '').replace(/[^0-9a-f]/gi, '') || '0';
          if (RM || ms <= 0) { tl.built = true; tl.b0 = -1; impl.kick(); return fin(); }
          var go = function () { if (done) return; tl.built = false; tl.plan(ms); tl.b0 = performance.now(); impl.kick();
            setTimeout(function () { if (tl.b0 === b0) { tl.built = true; tl.b0 = -1; impl.kick(); } fin(); }, ms); var b0 = tl.b0; };
          (document.fonts && document.fonts.load ? Promise.race([document.fonts.load('700 32px IT'), new Promise(function (r) { setTimeout(r, 300); })]) : Promise.resolve()).then(go, go);
          } catch (e) { fin(); } });
        });
      },
      snapshot: function (sizePx, opts) {
        var size = Math.max(64, Math.min(2048, Math.round(+sizePx || 1024)));
        return new Promise(function (res, rej) {
          if (dead) return rej(new Error('destroyed'));
          when(function () { try { if (!impl.snapshot) throw new Error('no renderer'); res(impl.snapshot(size, opts || {})); } catch (e) { rej(e); } });
        });
      },
      finish: function () { when(function () { if (impl.tl) { impl.tl.built = true; impl.tl.b0 = -1; impl.kick(); } }); if (pendFin) pendFin(); },
      setState: function (s) { when(function () { var tl = impl.tl; if (!tl) return;
        if (tl.b0 < 0) tl.built = true;
        if (s === 'signed' && tl.state !== 'signed') tl.sig = RM ? performance.now() - 2000 : performance.now();
        if (s !== 'signed') tl.sig = -1; tl.state = s; impl.kick(); }); },
      resize: function () { when(function () { impl.resize(); }); },
      destroy: function () { dead = true; pend = []; if (impl) impl.destroy(); if (pendFin) pendFin(); },
      _impl: function () { return impl; }
    };
  }
  window.Diamond = { create: create, ready: ready };
})();
