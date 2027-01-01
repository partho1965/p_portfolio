// The studio: one primed table, one north window, everything photographed the same way.
// Pigment heaps for each project, and the clients' own objects (a glass vase, a watch, containers, a bottle of sea).
// Each still is rendered once in its own WebGL context, tone-matched to the page paper, feathered at the edges,
// and handed back as a canvas so the page can treat it exactly like a photograph.
(function () {
  'use strict';

  function rng(seed) { var s = seed * 9301 + 49297; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function hash(x, y, s) { var h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y, s) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, s, o) { var v = 0, a = 0.5; for (var i = 0; i < (o || 4); i++) { v += a * vnoise(x, y, s + i * 13); x *= 2.03; y *= 2.03; a *= 0.5; } return v; }
  function hex(c) { var n = parseInt(c.replace('#', ''), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  function lin(c) { return c.map(function (v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }   // sRGB to the renderer's linear space
  function css(rgb, a) { return 'rgba(' + Math.round(rgb[0] * 255) + ',' + Math.round(rgb[1] * 255) + ',' + Math.round(rgb[2] * 255) + ',' + a + ')'; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var PAPER = [241, 238, 231];   // the page's own gesso, so a still sits on it without a box
  var TBL = 4, TS = 2048;
  function px(u) { return (u / TBL + 0.5) * TS; }

  // a strip of masking tape with a typed label, the way pigments get labelled on a studio table
  function tape(g, x, y, rot, text, rand) {
    if (!text) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.font = '30px "Fragment Mono", monospace';
    var w = g.measureText(text).width + 56, h = 58;
    g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
    g.beginPath(); g.moveTo(-w / 2, -h / 2);
    for (var i = 0; i <= 8; i++) g.lineTo(-w / 2 + (rand() - 0.5) * 7, -h / 2 + i * h / 8);
    g.lineTo(w / 2, h / 2); for (var j = 8; j >= 0; j--) g.lineTo(w / 2 + (rand() - 0.5) * 7, -h / 2 + j * h / 8);
    g.closePath(); g.fillStyle = 'rgba(236,226,199,.93)'; g.fill();
    for (var k = 0; k < 160; k++) { g.fillStyle = 'rgba(160,140,100,' + rand() * 0.08 + ')'; g.fillRect(-w / 2 + rand() * w, -h / 2 + rand() * h, rand() * 30, 1); }
    g.fillStyle = 'rgba(38,36,34,.86)'; g.textBaseline = 'middle'; g.fillText(text, -w / 2 + 28, 2);
    g.restore();
  }

  // the table: primed board with two coats of brushwork, plus whatever the scene paints on it
  function tableTexture(seed, paint, clear) {
    var c = document.createElement('canvas'); c.width = c.height = TS;
    var g = c.getContext('2d'), rand = rng(seed * 7 + 3);
    if (!clear) g.fillStyle = '#f4f2ed', g.fillRect(0, 0, TS, TS);
    for (var k = 0; k < (clear ? 0 : 2); k++) for (var i = 0; i < 420; i++) {
      var y = rand() * TS, x = rand() * TS, len = 300 + rand() * 900;
      g.strokeStyle = rand() < 0.5 ? 'rgba(255,255,255,' + (0.1 + rand() * 0.12) + ')' : 'rgba(150,140,125,' + (0.012 + rand() * 0.018) + ')';
      g.lineWidth = 1 + rand() * 3; g.beginPath();
      if (k === 0) { g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + (rand() - 0.5) * 8, x + len * 0.7, y + (rand() - 0.5) * 8, x + len, y + (rand() - 0.5) * 6); }
      else { g.moveTo(x, y); g.bezierCurveTo(x + (rand() - 0.5) * 8, y + len * 0.3, x + (rand() - 0.5) * 8, y + len * 0.7, x + (rand() - 0.5) * 6, y + len); }
      g.stroke();
    }
    if (paint) paint(g, rand);
    return c;
  }
  function softShadow(g, x, z, rx, rz, rot, rgb, a) {
    var cx = px(x), cz = px(z), r = Math.max(rx, rz) / TBL * TS;
    g.save(); g.translate(cx, cz); g.rotate(rot || 0); g.scale(rx / Math.max(rx, rz), rz / Math.max(rx, rz));
    var gr = g.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    gr.addColorStop(0, css(rgb, a)); gr.addColorStop(0.6, css(rgb, a * 0.4)); gr.addColorStop(1, css(rgb, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.restore();
  }

  var grainCache = null;
  function grainNormal(seed) {
    if (grainCache) return grainCache;
    var S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data, h = new Float32Array(S * S), rand = rng(seed);
    for (var i = 0; i < S * S; i++) h[i] = rand() * 0.6 + fbm((i % S) / 24, Math.floor(i / S) / 24, seed, 3) * 0.4;
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var i0 = y * S + x, dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
      var nx = -dx * 2.2, ny = -dy * 2.2, l = Math.sqrt(nx * nx + ny * ny + 1);
      d[i0 * 4] = (nx / l * 0.5 + 0.5) * 255; d[i0 * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; d[i0 * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; d[i0 * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); grainCache = c; return c;
  }

  // one studio for every still: the table, the north window, a room to reflect, a camera
  // one renderer and one room for every still on the page: a new GL context per still made the page stutter
  var shared = null;
  function rig(W, H) {
    var THREE = window.THREE;
    if (!shared) {
      var canvas = document.createElement('canvas');
      var r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: true });
      r.setClearColor(0x000000, 0);
      r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
      // what shiny things see: a pale room, a tall window on the left, a little bounce from the right
      var pm = new THREE.PMREMGenerator(r), room = new THREE.Scene();
      room.add(new THREE.Mesh(new THREE.BoxGeometry(14, 8, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.26, 0.25, 0.24), side: THREE.BackSide })));
      var panel = function (w, h, x, y, z, k) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.04), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0.5, 0); room.add(m); };
      panel(3.2, 4.4, -6.5, 3, -2.5, 14); panel(0.6, 5, 6.2, 2.6, 1.5, 6); panel(2.4, 1.6, 5, 2.4, 4, 1.6); panel(5, 3, 0, 7.6, 0, 7);
      panel(0.4, 4, -2, 3, -6.6, 9); panel(1.2, 3, 3.5, 2.5, -6.6, 4); panel(0.5, 3.5, -6.6, 2.5, 3, 5);
      shared = { canvas: canvas, r: r, env: pm.fromScene(room, 0.025).texture };
      pm.dispose();
    }
    shared.r.setSize(W, H, false);
    return shared;
  }
  function studio(o, paint) {
    var THREE = window.THREE, ss = o.ss || 1, W = Math.round(o.width * ss), H = Math.round(o.height * ss);
    var R0 = rig(W, H), r = R0.r, canvas = R0.canvas;
    var cut = !!o.cutout;
    var scene = new THREE.Scene(); scene.background = cut ? null : new THREE.Color().setRGB(PAPER[0] / 255, PAPER[1] / 255, PAPER[2] / 255, THREE.SRGBColorSpace);
    scene.environment = R0.env;
    var tex = new THREE.CanvasTexture(tableTexture(o.seed || 1, paint, cut)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    var table;
    if (cut) {
      // a shadow catcher: the page's own gesso shows through, only the shadows land on it
      table = new THREE.Mesh(new THREE.PlaneGeometry(TBL, TBL), new THREE.ShadowMaterial({ opacity: 0.22, color: 0x2a2018 }));
      var decal = new THREE.Mesh(new THREE.PlaneGeometry(TBL, TBL), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.92, envMapIntensity: 0.25, depthWrite: false }));
      decal.rotation.x = -Math.PI / 2; decal.position.y = 0.0004; decal.receiveShadow = true; scene.add(decal);
    } else table = new THREE.Mesh(new THREE.PlaneGeometry(TBL, TBL), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, envMapIntensity: 0.25 }));
    table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
    var key = new THREE.DirectionalLight(0xf5f7ff, 2.7); key.position.set(-2.2, 3.1, -1.6); key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536); key.shadow.radius = 12; key.shadow.blurSamples = 14; key.shadow.bias = -0.0006;
    var sc = key.shadow.camera; sc.left = sc.bottom = -1.4; sc.right = sc.top = 1.4; sc.near = 0.5; sc.far = 8;
    scene.add(key);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xddd2c4, o.fill || 1.25));
    var bounce = new THREE.DirectionalLight(0xfff1e2, 0.35); bounce.position.set(2, 1, 2); scene.add(bounce);
    var cam = new THREE.PerspectiveCamera(o.fov || 32, W / H, 0.05, 20);
    cam.position.set(o.cam[0], o.cam[1], o.cam[2]); cam.lookAt(o.look[0], o.look[1], o.look[2]);
    return {
      THREE: THREE, scene: scene, add: function (m) { scene.add(m); return m; },
      finish: function () {
        r.render(scene, cam);
        W = o.width; H = o.height;
        var out = document.createElement('canvas'); out.width = W; out.height = H;
        var g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, W, H);
        // match the board to the page paper, then feather the edges so the still has no frame
        if (cut) {
          var ci = g.getImageData(0, 0, W, H), cd = ci.data, cf = 0.1;
          for (var cy = 0; cy < H; cy++) for (var cx = 0; cx < W; cx++) { var ce = Math.min(1, Math.min(Math.min(cx / W, 1 - cx / W), Math.min(cy / H, 1 - cy / H)) / cf); if (ce < 1) cd[(cy * W + cx) * 4 + 3] *= ce * ce * (3 - 2 * ce); }
          g.putImageData(ci, 0, 0);
          scene.traverse(function (ob) { if (ob.geometry) ob.geometry.dispose(); }); r.renderLists.dispose(); return out;
        }
        var im = g.getImageData(0, 0, W, H), d = im.data, smp = [];
        for (var k = 0; k < 24; k++) {   // the board along the edges, median so an object in a corner can't skew it
          var t = (k % 12) / 11, p = k < 12 ? [0.03 + t * 0.94, k % 2 ? 0.03 : 0.97] : [k % 2 ? 0.03 : 0.97, 0.03 + t * 0.94];
          var i0 = (Math.floor(p[1] * H) * W + Math.floor(p[0] * W)) * 4; smp.push([d[i0], d[i0 + 1], d[i0 + 2], d[i0] + d[i0 + 1] + d[i0 + 2]]);
        }
        smp.sort(function (a, b) { return a[3] - b[3]; }); var med = smp[12];
        var gain = [PAPER[0] / med[0], PAPER[1] / med[1], PAPER[2] / med[2]], fe = o.feather == null ? 0.22 : o.feather;
        for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
          var i = (y * W + x) * 4, u = x / W, v = y / H;
          var e = Math.min(1, Math.min(Math.min(u, 1 - u), Math.min(v, 1 - v)) / fe);
          d[i] *= gain[0]; d[i + 1] *= gain[1]; d[i + 2] *= gain[2];
          d[i + 3] = fe > 0 ? 255 * e * e * (3 - 2 * e) : 255;
        }
        g.putImageData(im, 0, 0);
        key.shadow.map && key.shadow.map.dispose();
        scene.traverse(function (ob) { if (ob.geometry) ob.geometry.dispose(); if (ob.material) [].concat(ob.material).forEach(function (mt) { if (mt.map) mt.map.dispose(); mt.dispose(); }); });
        r.renderLists.dispose();
        return out;
      }
    };
  }

  // ---------- a heap of dry pigment, a drawdown of it, a tape label ----------
  function pigment(opts) {
    var o = Object.assign({ cutout: true, color: '#cf6a26', seed: 1, label: '', width: 1000, height: 1250, heapX: -0.08, heapZ: -0.12, drawX: 0.12, drawZ: 0.42, drawRot: -0.2, cutAng: 0.6, cam: [0.12, 1.62, 2.02], look: [0.02, 0.0, 0.2], fov: 32 }, opts);
    var shape = rng(o.seed * 17 + 5), R = 0.37 + shape() * 0.1, H0 = R * (0.62 + shape() * 0.18), col = hex(o.color);
    o.drawZ = o.heapZ + R * 0.95; o.drawX = o.heapX + 0.16;
    var st = studio(o, function (g, rand) {
      softShadow(g, o.heapX + 0.06, o.heapZ + 0.07, R * 1.15, R * 1.0, 0.3, [70, 58, 46].map(function (v) { return v / 255; }), 0.16);
      softShadow(g, o.heapX + 0.012, o.heapZ + 0.015, R * 1.01, R * 0.97, 0.2, [44, 36, 30].map(function (v) { return v / 255; }), 0.42);
      var d = document.createElement('canvas'); d.width = 900; d.height = 170;
      var dg = d.getContext('2d');
      for (var xx = 0; xx < 900; xx += 2) {
        var t = xx / 900, thick = Math.pow(1 - t, 0.6);
        var top = 20 + vnoise(xx * 0.02, 1, o.seed) * 14 + t * 10, bot = 150 - vnoise(xx * 0.02, 5, o.seed) * 14 - t * 8;
        var shade = mixc(mixc(col, [0.95, 0.94, 0.92], (1 - thick) * 0.72), [0, 0, 0], thick * 0.12);
        dg.fillStyle = css(shade, 0.45 + thick * 0.55); dg.fillRect(xx, top, 2, bot - top);
      }
      for (var l = 0; l < 70; l++) {
        var yy = 22 + rand() * 126, a = 0.05 + rand() * 0.12;
        dg.strokeStyle = rand() < 0.5 ? 'rgba(255,255,255,' + a + ')' : css(mixc(col, [0, 0, 0], 0.35), a);
        dg.lineWidth = 0.6 + rand() * 1.6; dg.beginPath(); dg.moveTo(rand() * 60, yy); dg.lineTo(900 - rand() * 200, yy + (rand() - 0.5) * 6); dg.stroke();
      }
      dg.globalCompositeOperation = 'destination-out';
      for (var e = 0; e < 1600; e++) { var ex = 500 + rand() * 400, ey = 18 + rand() * 134; dg.fillStyle = 'rgba(0,0,0,' + rand() * 0.5 * ((ex - 500) / 400) + ')'; dg.fillRect(ex, ey, 1 + rand() * 6, 1 + rand() * 2); }
      dg.globalCompositeOperation = 'destination-out';
      for (var ty = 0; ty < 170; ty++) {
        var s0 = 10 + vnoise(ty * 0.05, 2, o.seed) * 70, s1 = 900 - 30 - vnoise(ty * 0.05, 9, o.seed) * 120;
        for (var tx = 0; tx < 60; tx += 3) { dg.fillStyle = 'rgba(0,0,0,' + (1 - tx / 60) + ')'; dg.fillRect(s0 - 60 + tx, ty, 3, 1); dg.fillRect(s1 + 60 - tx, ty, 3, 1); }
        dg.fillStyle = '#000'; dg.fillRect(0, ty, Math.max(0, s0 - 60), 1); dg.fillRect(s1 + 60, ty, 900, 1);
      }
      g.save(); g.translate(px(o.drawX), px(o.drawZ)); g.rotate(o.drawRot); g.drawImage(d, -220, -42, 440, 83); g.restore();   // short enough that both tapered ends stay in frame
      tape(g, px(o.drawX) - 40, px(o.drawZ) + 120, o.drawRot + 0.03, o.label, rand);
    });
    var THREE = st.THREE;
    // a polar grid, so the foot of the heap follows its own circle instead of stepping across a square grid
    var NR = 110, NA = 300, Rmax = R * 1.12, pa = [], ix = [];
    for (var ri = 0; ri <= NR; ri++) { var rr0 = Rmax * Math.pow(ri / NR, 0.9); for (var aj = 0; aj < NA; aj++) { var a0 = aj / NA * Math.PI * 2; pa.push(Math.cos(a0) * rr0, 0, Math.sin(a0) * rr0); } }
    for (var ri2 = 0; ri2 < NR; ri2++) for (var aj2 = 0; aj2 < NA; aj2++) { var q0 = ri2 * NA + aj2, q1 = ri2 * NA + (aj2 + 1) % NA, q2 = (ri2 + 1) * NA + aj2, q3 = (ri2 + 1) * NA + (aj2 + 1) % NA; ix.push(q0, q1, q2, q1, q3, q2); }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); geo.setIndex(ix);
    var pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), base = lin(col), paperL = lin([0.96, 0.95, 0.93]);
    var cutN = [Math.cos(o.cutAng), Math.sin(o.cutAng)];
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i), ang = Math.atan2(z, x), rr = Math.hypot(x, z);
      var Rn = R * (1 + 0.06 * (vnoise(Math.cos(ang) * 1.6 + 3, Math.sin(ang) * 1.6 + 3, o.seed) - 0.5) * 2 + 0.012 * (vnoise(Math.cos(ang) * 9, Math.sin(ang) * 9, o.seed + 9) - 0.5) * 2);
      var t = Math.max(0, 1 - rr / Rn);
      var h = H0 * t * (0.35 + 0.65 * Math.min(1, t / 0.14));                       // straight slopes, a concave foot
      h -= H0 * 0.07 * Math.exp(-rr * rr / (R * R * 0.012));                         // the tip slumps a little
      h += H0 * 0.035 * (vnoise(ang * 9 + o.seed, rr * 7, o.seed + 4) - 0.5) * Math.min(1, t * 5);   // avalanche grooves
      h += (fbm(x * 22, z * 22, o.seed + 2, 3) - 0.5) * 0.018 * Math.min(1, t * 4);
      var dx0 = x - cutN[0] * R * 0.42, dz0 = z - cutN[1] * R * 0.42, dd2 = (dx0 * dx0 + dz0 * dz0) / (R * R * 0.07), face = 0;
      if (dd2 < 1) { face = 1 - dd2; h -= H0 * 0.32 * face * face * Math.min(1, t * 3); }   // where a spoon took some out
      if (t <= 0) { h = 0; pos.setX(i, Math.cos(ang) * Rn); pos.setZ(i, Math.sin(ang) * Rn); }   // nothing outside the rim: the board is gone, so the mesh must stop at the pile
      pos.setY(i, Math.max(h, 0) + 0.0008);
      var c = mixc(base, [1, 1, 1], 0.05 * vnoise(x * 40, z * 40, o.seed));
      c = mixc(c, mixc(base, [0, 0, 0], 0.25), face * 0.6);
      c = mixc(c, paperL, Math.pow(Math.max(0, 0.04 - t) / 0.04, 1.6) * 0.35);
      colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var gn = new THREE.CanvasTexture(grainNormal(o.seed)); gn.wrapS = gn.wrapT = THREE.RepeatWrapping; gn.repeat.set(5, 5);
    var heap = st.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, normalMap: gn, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.15 })));
    heap.position.set(o.heapX, 0, o.heapZ); heap.castShadow = heap.receiveShadow = true;
    var gr = st.add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(col[0], col[1], col[2], THREE.SRGBColorSpace), roughness: 1, envMapIntensity: 0.15 }), 520));
    var m = new THREE.Matrix4(), rnd = rng(o.seed * 31 + 7);
    for (var k = 0; k < 520; k++) {
      var a = rnd() * Math.PI * 2, d = R * (0.97 + Math.pow(rnd(), 3.5) * 0.9), s = 0.0009 + Math.pow(rnd(), 3) * 0.0035;
      m.makeScale(s, s * 0.7, s); m.setPosition(o.heapX + Math.cos(a) * d, s * 0.5, o.heapZ + Math.sin(a) * d); gr.setMatrixAt(k, m);
    }
    gr.castShadow = true;
    var out = st.finish(); return out;
  }

  // ---------- glass: a lathe profile with real transmission, and the coloured light it throws on the table ----------
  function glass(THREE, tint, dist, rough, thick) {
    return new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: rough || 0.0, transmission: 1, thickness: thick || 0.35, ior: 1.5,
      attenuationColor: new THREE.Color().setRGB(tint[0], tint[1], tint[2], THREE.SRGBColorSpace), attenuationDistance: dist, specularIntensity: 1, envMapIntensity: 2.2, side: THREE.DoubleSide });
  }
  function lathe(THREE, pts, seg) { return new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 128); }

  function vase(opts) {
    var o = Object.assign({ seed: 11, width: 1000, height: 1250, cam: [0.02, 1.5, 1.55], look: [0.02, 0.2, 0], fov: 32, label: 'Blâmont, soufflé n° 0412' }, opts);
    var amber = hex('#f2b065');
    var st = studio(o, function (g, rand) {
      softShadow(g, 0.24, 0.16, 0.42, 0.26, 0.55, [0.85, 0.42, 0.12], 0.42);     // amber light through the glass
      softShadow(g, 0.2, 0.14, 0.16, 0.1, 0.55, [1, 0.8, 0.45], 0.5);            // the caustic where it gathers
      softShadow(g, 0.06, 0.04, 0.2, 0.17, 0, [0.3, 0.2, 0.12], 0.25);
      softShadow(g, 0.36, 0.42, 0.12, 0.09, 0, [0.5, 0.24, 0.08], 0.3);
      tape(g, px(-0.12), px(0.5), -0.05, o.label, rand);
    });
    var THREE = st.THREE;
    var body = [[0, 0.004], [0.1, 0.004], [0.115, 0.012], [0.12, 0.03], [0.17, 0.12], [0.205, 0.22], [0.2, 0.3], [0.16, 0.38], [0.1, 0.45], [0.085, 0.5], [0.095, 0.56], [0.11, 0.585], [0.1, 0.59], [0.078, 0.56], [0.072, 0.5], [0.088, 0.45], [0.148, 0.38], [0.188, 0.3], [0.193, 0.22], [0.158, 0.12], [0.11, 0.04], [0, 0.03]];
    var smooth = new THREE.SplineCurve(body.map(function (p) { return new THREE.Vector2(p[0], p[1]); })).getPoints(180).map(function (p) { return [Math.max(0, p.x), p.y]; });
    var v = st.add(new THREE.Mesh(lathe(THREE, smooth, 192), glass(THREE, amber, 1.4, 0.0, 0.5)));
    v.position.set(0, 0, 0);
    // a small cup beside it, thicker and darker
    var cup = [[0, 0.004], [0.07, 0.004], [0.08, 0.02], [0.09, 0.1], [0.094, 0.14], [0.086, 0.14], [0.08, 0.1], [0.07, 0.03], [0, 0.025]];
    var c = st.add(new THREE.Mesh(lathe(THREE, cup), glass(THREE, hex('#f08a3c'), 0.5, 0.0, 0.3)));
    c.position.set(0.3, 0, 0.36);
    return st.finish();
  }

  function bottle(opts) {
    var o = Object.assign({ seed: 15, width: 900, height: 1000, cam: [0.22, 1.25, 1.35], look: [0.0, 0.24, 0], fov: 32, label: 'Pulse News · Live Edition' }, opts);
    var st = studio(o, function (g, rand) {
      softShadow(g, 0.22, 0.14, 0.36, 0.2, 0.55, [0.1, 0.4, 0.34], 0.38);
      softShadow(g, 0.18, 0.12, 0.12, 0.08, 0.55, [0.7, 0.95, 0.85], 0.45);
      softShadow(g, 0.04, 0.03, 0.15, 0.13, 0, [0.2, 0.2, 0.18], 0.25);
      tape(g, px(0.02), px(0.34), -0.04, o.label, rand);
    });
    var THREE = st.THREE;
    var b = [[0, 0.004], [0.11, 0.004], [0.122, 0.02], [0.125, 0.3], [0.118, 0.36], [0.07, 0.43], [0.045, 0.47], [0.045, 0.56], [0.052, 0.575], [0.04, 0.58], [0.036, 0.47], [0.06, 0.43], [0.11, 0.36], [0.117, 0.3], [0.114, 0.025], [0, 0.02]];
    st.add(new THREE.Mesh(lathe(THREE, b), glass(THREE, [0.93, 0.98, 0.95], 3, 0.0, 0.05)));
    var w = [[0, 0.022], [0.112, 0.022], [0.1135, 0.29], [0.11, 0.297], [0.09, 0.3], [0, 0.299]];
    var sea = st.add(new THREE.Mesh(lathe(THREE, w), new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(0.16, 0.45, 0.39, THREE.SRGBColorSpace), roughness: 0.2, metalness: 0, envMapIntensity: 0.6 })));
    sea.castShadow = true;
    var kc = document.createElement('canvas'); kc.width = kc.height = 256; var kg = kc.getContext('2d'), kr = rng(9);
    kg.fillStyle = '#a07a55'; kg.fillRect(0, 0, 256, 256);
    for (var kq = 0; kq < 1400; kq++) { kg.fillStyle = kr() < 0.5 ? 'rgba(60,38,20,' + kr() * 0.35 + ')' : 'rgba(230,200,160,' + kr() * 0.25 + ')'; kg.beginPath(); kg.arc(kr() * 256, kr() * 256, 0.6 + kr() * 2.4, 0, Math.PI * 2); kg.fill(); }
    var ktex = new THREE.CanvasTexture(kc); ktex.colorSpace = THREE.SRGBColorSpace; ktex.wrapS = ktex.wrapT = THREE.RepeatWrapping;
    var cork = st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.085, 40), new THREE.MeshStandardMaterial({ map: ktex, bumpMap: ktex, bumpScale: 0.002, roughness: 0.95 })));
    cork.rotation.z = Math.PI / 2; cork.rotation.y = 0.5; cork.position.set(0.22, 0.04, 0.16); cork.castShadow = true;
    return st.finish();
  }

  // ---------- a watch lying on the table ----------
  function dialTexture() {
    var S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d'), cx = S / 2, R = S / 2;
    var dg = g.createRadialGradient(cx - R * 0.3, cx - R * 0.35, R * 0.1, cx, cx, R); dg.addColorStop(0, '#5f6164'); dg.addColorStop(1, '#2f3032');
    g.fillStyle = dg; g.fillRect(0, 0, S, S);
    for (var a = 0; a < 1440; a++) {
      var t = a / 1440 * Math.PI * 2, sh = Math.cos(t * 2 - 0.9);
      g.strokeStyle = sh > 0 ? 'rgba(255,255,255,' + (0.045 * sh) + ')' : 'rgba(0,0,0,' + (-0.05 * sh) + ')';
      g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cx); g.lineTo(cx + Math.cos(t) * R, cx + Math.sin(t) * R); g.stroke();
    }
    for (var m = 0; m < 60; m++) { var am = m / 60 * Math.PI * 2; g.strokeStyle = 'rgba(230,230,226,.6)'; g.lineWidth = m % 5 ? 2 : 4; g.beginPath(); g.moveTo(cx + Math.cos(am) * R * 0.9, cx + Math.sin(am) * R * 0.9); g.lineTo(cx + Math.cos(am) * R * 0.96, cx + Math.sin(am) * R * 0.96); g.stroke(); }
    g.fillStyle = '#e8e8e4'; g.textAlign = 'center';
    g.font = '600 46px "Hanken Grotesk", "Mona Sans", sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '10px'; g.fillText('APEX', cx + 5, cx - R * 0.32);
    if ('letterSpacing' in g) g.letterSpacing = '2px'; g.font = '400 24px "Hanken Grotesk", "Mona Sans", sans-serif'; g.fillStyle = 'rgba(232,232,228,.7)'; g.fillText('BIEL · HAND-WOUND', cx, cx + R * 0.42);
    return c;
  }
  function watch(opts) {
    var o = Object.assign({ seed: 21, width: 1000, height: 1000, cam: [0.2, 1.05, 0.62], look: [0.0, 0.02, 0.03], fov: 30 }, opts);
    var st = studio(o, function (g, rand) { softShadow(g, 0.07, 0.07, 0.26, 0.4, 0.2, [0.25, 0.22, 0.2], 0.28); });
    assembleWatch(st);
    return st.finish();
  }
  function assembleWatch(st){
    var THREE = st.THREE;
    var steel = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.92, 0.92, 0.91, THREE.SRGBColorSpace), metalness: 1, roughness: 0.14, envMapIntensity: 1.6 });
    var brushed = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.86, 0.86, 0.85, THREE.SRGBColorSpace), metalness: 1, roughness: 0.28, envMapIntensity: 1.5 });
    var caseP = [[0.0, 0.008], [0.185, 0.008], [0.2, 0.016], [0.207, 0.034], [0.204, 0.05], [0.195, 0.058], [0.182, 0.06], [0.176, 0.054], [0.176, 0.046]];
    var cs = st.add(new THREE.Mesh(lathe(THREE, caseP, 160), steel)); cs.castShadow = true;
    var dtex = new THREE.CanvasTexture(dialTexture()); dtex.colorSpace = THREE.SRGBColorSpace; dtex.anisotropy = 8;
    var dial = st.add(new THREE.Mesh(new THREE.CircleGeometry(0.176, 128), new THREE.MeshStandardMaterial({ map: dtex, roughness: 0.42, metalness: 0.35, envMapIntensity: 0.8 })));
    dial.rotation.x = -Math.PI / 2; dial.position.y = 0.046;
    for (var i = 0; i < 12; i++) {
      var an = i / 12 * Math.PI * 2, big = i % 3 === 0;
      var ix = st.add(new THREE.Mesh(new THREE.BoxGeometry(big ? 0.011 : 0.008, 0.004, big ? 0.032 : 0.022), steel));
      ix.position.set(Math.sin(an) * 0.135, 0.048, -Math.cos(an) * 0.135); ix.rotation.y = -an;
    }
    function hand(len, w, h, angle, mat) {
      var gm = new THREE.BoxGeometry(w, h, len); gm.translate(0, 0, -len / 2 + 0.012);
      var mesh = st.add(new THREE.Mesh(gm, mat)); mesh.rotation.y = -angle; mesh.position.y = 0.05 + h; mesh.castShadow = true; return mesh;
    }
    const hands = [hand(0.09, 0.013, 0.003, -Math.PI / 3.1, steel), hand(0.138, 0.009, 0.003, Math.PI / 3.2, steel)];
    hand(0.15, 0.0028, 0.002, Math.PI * 0.85, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.83, 0.28, 0.11, THREE.SRGBColorSpace), roughness: 0.4 }));
    var hub = st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 24), steel)); hub.position.y = 0.058;
    var crys = st.add(new THREE.Mesh(lathe(THREE, [[0, 0.07], [0.09, 0.066], [0.15, 0.06], [0.178, 0.055]], 128), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, thickness: 0.01, ior: 1.6, envMapIntensity: 1.4, side: THREE.DoubleSide })));
    var crown = st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 32), brushed)); crown.rotation.z = Math.PI / 2; crown.position.set(0.218, 0.032, 0); crown.castShadow = true;
    var lugShape = new THREE.Shape(); (function (w, h, r) { lugShape.moveTo(-w / 2 + r, -h / 2); lugShape.lineTo(w / 2 - r, -h / 2); lugShape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); lugShape.lineTo(w / 2, h / 2 - r); lugShape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); lugShape.lineTo(-w / 2 + r, h / 2); lugShape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); lugShape.lineTo(-w / 2, -h / 2 + r); lugShape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); })(0.026, 0.09, 0.01);
    var lugGeo = new THREE.ExtrudeGeometry(lugShape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 4, curveSegments: 8 }); lugGeo.rotateX(-Math.PI / 2);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var l = st.add(new THREE.Mesh(lugGeo, steel)); l.position.set(s[0] * 0.1, 0.012, s[1] * 0.205); l.castShadow = true; });
    // a grey leather strap, both ends lying open on the board
    var lc = document.createElement('canvas'); lc.width = 256; lc.height = 1024; var lg = lc.getContext('2d'), rnd = rng(5);
    lg.fillStyle = '#3c3a39'; lg.fillRect(0, 0, 256, 1024);
    for (var q = 0; q < 6000; q++) { lg.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '0,0,0') + ',' + rnd() * 0.05 + ')'; lg.fillRect(rnd() * 256, rnd() * 1024, 2 + rnd() * 3, 2 + rnd() * 3); }
    lg.strokeStyle = 'rgba(210,205,195,.35)'; lg.setLineDash([10, 9]); lg.lineWidth = 3; lg.strokeRect(14, 0, 228, 1024);
    var ltex = new THREE.CanvasTexture(lc); ltex.colorSpace = THREE.SRGBColorSpace;
    var leather = new THREE.MeshStandardMaterial({ map: ltex, roughness: 0.75, envMapIntensity: 0.4 });
    [-1, 1].forEach(function (s) { var st0 = st.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.016, 0.62), leather)); st0.position.set(0, 0.008, s * 0.54); st0.castShadow = st0.receiveShadow = true; });
    return {steel,brushed,crys,hands};
  }

  // Reuse the still renderer and its prefiltered studio. Blit only on input.
  function inspectWatch(canvas){
    const T=window.THREE, scene=new T.Scene(), group=new T.Group();
    scene.add(group);
    const {steel,brushed,crys,hands}=assembleWatch({THREE:T,add:m=>{group.add(m);return m}});
    const env=rig(8,8);
    scene.environment=env.env;
    scene.background=new T.Color(0x171a1d);
    const silver=new T.MeshStandardMaterial({color:0xf4f1e9,emissive:0x76736c,roughness:.31,metalness:.55});
    for(const hand of hands)hand.material=silver;
    steel.color.setRGB(.56,.57,.58);
    steel.roughness=.13;steel.envMapIntensity=.89;
    brushed.color.copy(steel.color);brushed.roughness=.3;brushed.envMapIntensity=.72;
    crys.material.transmission=0;crys.material.transparent=true;crys.material.opacity=.09;
    crys.material.depthWrite=false;crys.material.envMapIntensity=.4;
    const teeth=new T.InstancedMesh(new T.BoxGeometry(.026,.002,.0017),steel,40);
    const tooth=new T.Object3D();
    for(let k=0;k<40;k++){
      const a=k*Math.PI/20;
      tooth.rotation.x=a;tooth.position.set(.219,.032+.022*Math.cos(a),.022*Math.sin(a));
      tooth.updateMatrix();teeth.setMatrixAt(k,tooth.matrix);
    }
    group.add(teeth);
    const light=new T.DirectionalLight(0xfff6e4,2.25);
    light.position.set(-1,2,1);scene.add(light);
    const cam=new T.PerspectiveCamera(29,1,.03,8);
    cam.position.set(0,0,1.08);cam.lookAt(0,0,0);
    const ctx=canvas.getContext('2d');
    return {
      draw(turn){
        const w=canvas.width,h=canvas.height;
        if(env.canvas.width!==w || env.canvas.height!==h)env.r.setSize(w,h,false);
        cam.aspect=w/h;cam.updateProjectionMatrix();
        group.rotation.set(Math.PI/2-.19,turn,.20,'ZYX');
        env.r.render(scene,cam);
        ctx.drawImage(env.canvas,0,0,w,h);
      },
      dispose(){
        const objects=new Set([teeth]);
        group.traverse(obj=>{
          if(!obj.material)return;
          objects.add(obj.geometry);objects.add(obj.material);
          if(obj.material.map)objects.add(obj.material.map);
        });
        objects.forEach(o=>o.dispose());
        env.r.renderLists.dispose();
      }
    };
  }

  // ---------- three small containers, one cerulean ----------
  function containers(opts) {
    var o = Object.assign({ seed: 31, width: 1000, height: 1250, cam: [1.0, 1.45, 1.9], look: [0.0, 0.12, 0.05], fov: 30, label: 'ORBT 220764 1' }, opts);
    var st = studio(o, function (g, rand) { softShadow(g, 0.12, 0.1, 0.5, 0.3, 0.5, [0.25, 0.22, 0.2], 0.28); tape(g, px(-0.05), px(0.5), 0.06, o.label, rand); });
    var THREE = st.THREE;
    function tex(draw) { var c = document.createElement('canvas'); c.width = 512; c.height = 256; draw(c.getContext('2d')); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
    function corrugated(g, rgb, name) {
      g.fillStyle = css(rgb, 1); g.fillRect(0, 0, 512, 256);
      for (var x = 0; x < 512; x += 14) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x, 0, 3, 256); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 6, 0, 2, 256); }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, 512, 7); g.fillRect(0, 249, 512, 7);
      if (name) { g.font = '600 30px "Sora", sans-serif'; g.fillStyle = 'rgba(255,255,255,.82)'; g.fillText(name, 30, 60); g.font = '15px "Fragment Mono", monospace'; g.fillText('ORBU 220764 1   22G1', 30, 228); }
    }
    function doors(g, rgb) {
      g.fillStyle = css(rgb, 1); g.fillRect(0, 0, 512, 256);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(254, 0, 4, 256);
      for (var k = 0; k < 4; k++) { var x = 60 + k * 128; g.fillStyle = 'rgba(40,40,40,.55)'; g.fillRect(x, 6, 5, 244); g.fillStyle = 'rgba(30,30,30,.7)'; g.fillRect(x - 6, 120, 18, 26); }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 250);
    }
    function mats(rgb, name) {
      var side = new THREE.MeshStandardMaterial({ map: tex(function (g) { corrugated(g, rgb, name); }), roughness: 0.55, metalness: 0.15, envMapIntensity: 0.6 });
      var plain = new THREE.MeshStandardMaterial({ map: tex(function (g) { corrugated(g, rgb); }), roughness: 0.55, metalness: 0.15, envMapIntensity: 0.6 });
      var end = new THREE.MeshStandardMaterial({ map: tex(function (g) { doors(g, rgb); }), roughness: 0.6, metalness: 0.15, envMapIntensity: 0.6 });
      return [end, plain, plain, plain, side, side];
    }
    var L = 0.6, Wd = 0.24, Hh = 0.26, iron = new THREE.MeshStandardMaterial({ color: 0x2c2b2a, roughness: 0.7, metalness: 0.4 });
    [[hex('#2a73b0'), 0, 0, 0.0, 0, 'ORBITAL'], [hex('#e9e6df'), 0, 0, 0.255, 0, ''], [hex('#2a73b0'), 0, Hh, 0.1275, 0, 'ORBITAL']].forEach(function (b) {
      var grp = new THREE.Group();
      var m = new THREE.Mesh(new THREE.BoxGeometry(L, Hh, Wd), mats(b[0], b[5])); m.castShadow = m.receiveShadow = true; grp.add(m);
      [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]].forEach(function (c) {
        var k = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.024), iron); k.position.set(c[0] * (L / 2 - 0.01), c[1] * (Hh / 2 - 0.01), c[2] * (Wd / 2 - 0.01)); grp.add(k);
      });
      grp.position.set(b[1], b[2] + Hh / 2 + 0.001, b[3]); grp.rotation.y = b[4]; st.add(grp);
    });
    return st.finish();
  }

  window.SfumoStill = { render: pigment, pigment: pigment, vase: vase, bottle: bottle, watch: watch, inspectWatch, containers: containers };
})();
