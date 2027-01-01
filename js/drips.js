// v10, ?t1=run: the hero's ink is still wet, and when you scroll it runs. Each drip starts at the foot of a stroke (found
// by reading the headline's own canvas), runs down the panel with a bead at its end, and slows as the paint runs out.
// The one under the full stop is the longest: the ember rides its bead down to the next sentence.
// Everything is worked out from the scroll alone (prog), so it plays backwards too.
(function () {
  'use strict';
  window.SfumoDrips = function (env) {
    var THREE = env.THREE, MAX = 160;
    var geo = new THREE.InstancedBufferGeometry();
    var base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index; geo.setAttribute('position', base.getAttribute('position'));
    var aD = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aE = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    geo.setAttribute('aD', aD); geo.setAttribute('aE', aE); geo.instanceCount = 0;
    var U = { uProg: { value: 0 }, uCur: { value: 0 }, uView: { value: new THREE.Vector2(1, 1) }, uColor: { value: env.ink }, uPig: env.pig };
    var mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: U,
      vertexShader: [
        'attribute vec4 aD,aE;uniform float uProg,uCur;uniform vec2 uView;varying vec2 vL;varying vec4 vD;',
        // aD: x, foot y (page px), width, full length. aE: delay, speed, seed, unused
        'float lenAt(float t,float L){return L*(1.-pow(1.-t,2.2));}',
        'void main(){',
        ' float t=clamp((uProg-aE.x)/max(1.-aE.x,.01)*aE.y,0.,1.);',
        ' float len=lenAt(t,aD.w),w=aD.z,hw=w*1.9+2.;',
        ' float top=-w*.8,bot=len+w*2.2+3.;',
        ' vec2 lp=vec2(position.x*2.*hw,mix(top,bot,.5-position.y));',
        ' vL=lp;vD=vec4(w,len,t,aE.z);',
        ' vec2 s=vec2(aD.x+lp.x,aD.y+lp.y-uCur);',
        ' gl_Position=t<=0.?vec4(2.,2.,2.,1.):vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0.,1.);',
        '}'].join('\n'),
      fragmentShader: [
        'precision highp float;uniform vec3 uColor;uniform float uPig;varying vec2 vL;varying vec4 vD;',
        'void main(){',
        ' float w=vD.x,len=vD.y,t=vD.z,sd=vD.w,y=vL.y;',
        // a drip is never ruler straight: it follows the tooth of the ground
        ' float x=vL.x-(sin(y*.021+sd*6.283)*w*.24+sin(y*.071+sd*17.)*w*.09)*smoothstep(0.,w*3.,y);',
        // wide where it leaves the letter, a thin trail, then the bead that carries the paint
        ' float tw=w*(.36+.64*exp(-max(y,0.)/(w*2.2)))*(1.-.25*t*smoothstep(0.,len+1.,y));',
        ' float trail=smoothstep(tw*.5+.75,tw*.5-.75,abs(x))*smoothstep(len+.5,len-1.5,y);',
        ' float rb=w*(.74-.18*t)+.7;vec2 bq=vec2(x,(y-len)*1.18);',
        ' float bead=smoothstep(rb+.8,rb-.8,length(bq));',
        ' float m=max(trail,bead);if(m<.004)discard;',
        // wet: a little light from the window sits on the bead
        ' float hl=bead*smoothstep(rb*.55,rb*.1,length(bq+vec2(rb*.34,rb*.36)));',
        ' vec3 c=mix(uColor,vec3(.62,.6,.56),hl*.6*(1.-uPig));',
        ' gl_FragColor=vec4(c,m*mix(.95,.3,uPig));',
        '}'].join('\n')
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 2.5; mesh.visible = false;
    env.scene.add(mesh);
    var list = [];

    // Where the strokes end: for every column of the line's canvas, its lowest inked pixel. A run of columns that bottoms
    // out together is the foot of a stroke (a stem, the belly of an e), and a drip can only start from one of those.
    function feet(it, dpr) {
      var c = it.canvas, w = c.width, h = c.height, d;
      try { d = c.getContext('2d').getImageData(0, 0, w, h).data; } catch (e) { return []; }
      var yb = new Int32Array(w).fill(-1);
      for (var x = 0; x < w; x++) for (var y = h - 1; y >= 0; y--) if (d[(y * w + x) * 4 + 3] > 140) { yb[x] = y; break; }
      var out = [], x0 = 0;
      while (x0 < w) {
        if (yb[x0] < 0) { x0++; continue; }
        var x1 = x0; while (x1 + 1 < w && yb[x1 + 1] >= 0 && Math.abs(yb[x1 + 1] - yb[x1]) <= 2 * dpr) x1++;
        var mx = -1; for (var k = x0; k <= x1; k++) mx = Math.max(mx, yb[k]);
        var a = -1, b = -1;
        for (k = x0; k <= x1 + 1; k++) {
          if (k <= x1 && yb[k] >= mx - 1.5 * dpr) { if (a < 0) a = k; b = k; }
          else if (a >= 0) { out.push([(a + b) / 2, mx, b - a + 1]); a = -1; }
        }
        x0 = x1 + 1;
      }
      return out.map(function (f) { return { x: it.left + it.offX + f[0] / dpr, y: it.top + it.offY + f[1] / dpr, w: f[2] / dpr }; });
    }
    function rnd(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

    // lines: the hero's line items. stop: { x, y, r, to } the full stop and how far its drip runs. block: [x0,y0,x1,y1]
    // boxes a drip must stop short of (copy). k scales lengths (the phone runs shorter).
    function build(lines, stop, block, dpr, k) {
      list = []; var n = 0, seed = 1;
      lines.forEach(function (it) {
        var last = -99;
        feet(it, dpr).forEach(function (f) {
          seed++;
          if (f.w < 2.5 || f.x - last < 13 || rnd(seed) > 0.5) return;
          if (stop && Math.abs(f.x - stop.x) < 18 && Math.abs(f.y - stop.y) < 40) return;   // the full stop gets its own
          last = f.x;
          var r = rnd(seed * 3.1), L = (22 + Math.pow(r, 2.1) * 210) * k;
          if (rnd(seed * 7.7) < 0.1) L = (250 + rnd(seed * 5.3) * 170) * k;
          list.push({ x: f.x, y: f.y - 1, w: Math.max(1.6, Math.min(5.6, f.w * 0.42)), L: L, delay: rnd(seed * 1.9) * 0.45, speed: 0.95 + rnd(seed * 2.3) * 0.55, seed: rnd(seed * 9.1) });
        });
      });
      if (stop) list.push({ x: stop.x, y: stop.y + stop.r * 0.55, w: Math.max(2.2, stop.r * 1.05), L: stop.to, delay: 0, speed: 1, seed: 0.37, stop: true });
      // nothing runs over the copy: a drip that would reach a block of text stops short of it
      list.forEach(function (d) {
        block.forEach(function (b) { if (d.x > b[0] - 8 && d.x < b[2] + 8 && b[1] > d.y) d.L = Math.min(d.L, Math.max(0, b[1] - d.y - 14)); });
      });
      list = list.filter(function (d) { return d.L > 6; }).slice(0, MAX);
      list.forEach(function (d, i) { aD.setXYZW(i, d.x, d.y, d.w, d.L); aE.setXYZW(i, d.delay, d.speed, d.seed, 0); });
      aD.needsUpdate = true; aE.needsUpdate = true; geo.instanceCount = list.length;
      return list;
    }
    function lenAt(t, L) { return L * (1 - Math.pow(1 - t, 2.2)); }
    // the bead of the full stop's drip, in page px, at progress p
    function stopBead(p) {
      var d = list.filter(function (q) { return q.stop; })[0]; if (!d) return null;
      var t = Math.max(0, Math.min(1, p)); return [d.x, d.y + lenAt(t, d.L), d.L];
    }
    function update(st) { U.uProg.value = st.prog; U.uCur.value = st.cur; U.uView.value.set(st.W, st.H); mesh.visible = st.prog > 0.0005 && list.length > 0; }
    return { build: build, update: update, stopBead: stopBead, mesh: mesh };
  };
})();
