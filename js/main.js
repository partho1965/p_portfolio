(function () {
  'use strict';
  var html = document.documentElement;
  var Q = new URLSearchParams(location.search);
  // v12: a personal portfolio. The words are in the HTML now (Elio Marchetti in Paris), so there is no copy
  // switch any more. v11 is the before. copy-plain keeps v10's larger intro line.
  html.classList.add('copy-plain');
  // v12 ?palette=1..5: the GL half of the palette (the CSS half is in the stylesheet). Colours are display values.
  //   paper and raw are the primed and bare board, veil is the smoke lifted off bare paper, thin is the tint thin smoke
  //   takes against the light, ink is the type, accent is the ember (and everything that glows)
  var PALS = {
    1: { name: 'Blue hour', paper: '#dde2e6', raw: '#c3cad1', veil: '#c9ced4', thin: '#c4cee0', ink: '#141c2b', accent: '#ef8f2a' },
    2: { name: 'Storm', paper: '#1c1f22', raw: '#111315', veil: '#6e7074', thin: '#9aa6b8', ink: '#ebe7de', accent: '#ffbe3b', dark: true },
    3: { name: 'Sumi', paper: '#f6f4ef', raw: '#e2ddd2', veil: '#d9d7d3', thin: '#c7cad1', ink: '#0d0d0d', accent: '#b5142f' },
    4: { name: 'Clay', paper: '#ead6c7', raw: '#d6b9a3', veil: '#dcc8ba', thin: '#c9c4d6', ink: '#3a1b11', accent: '#2c4bd6' },
    5: { name: 'Moss', paper: '#dee3d6', raw: '#c3cab9', veil: '#ced4c8', thin: '#bccbc6', ink: '#16221c', accent: '#e2b01c' }
  };
  var PAL = PALS[html.dataset.palette] || null;
  var HERO = html.dataset.hero || 'eclipse', sky = null;
  // v12 ?world=fall|deep|drift (or 1|2|3): the work in 3D space (world.js). Deep is the default. ?world=now keeps the fixed frame
  var WORLD = ({ orbit:'orbit', folio:'folio', chute:'chute', fall: 'fall', deep: 'deep', drift: 'drift', 1: 'fall', 2: 'deep', 3: 'drift' })[Q.get('world') || 'orbit'] || null, world = null, wOut = null;
  if (WORLD) html.classList.add('world', 'world-' + WORLD);
  // v10: the transitions round. ?t1= the hero's exit into the Studio line (exhale, fuse, run), ?t2= the Studio line into
  // the work (condense, kiln, pour). One option of each family per transition: smoke, the ember, the pigment itself.
  // Without them the page moves exactly as v09 does.
  // v11: Exhale and Kiln are the page (round six picks). ?t1=now / ?t2=now give v09's hand-offs back, the other options stay behind their names
  var T1 = 1, T2 = ({ now: 0, condense: 1, kiln: 2, pour: 3 })[Q.get('t2') || 'kiln'];
  if (T1 === undefined) T1 = 1; if (T2 === undefined) T2 = 2;
  if (WORLD) T2 = 0;   // in the world the first work comes out of its own cloud of pigment, so the kiln's entry is off
  if (T2 === 3) (function () {   // pour: the five pigments wait under the heading, as five small heaps
    var mh = document.querySelector('.work-head .display'), row = document.createElement('div');
    row.className = 'heaps main mono'; row.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(document.querySelectorAll('.a-proj'), function (p) {
      var sw = p.style.getPropertyValue('--sw'), code = (p.getAttribute('data-pigment') || '').split(' ')[0];
      row.insertAdjacentHTML('beforeend', '<span class="heap" style="--sw:' + sw + '"><i></i>' + code + '</span>');
    });
    mh.parentNode.appendChild(row);
  })();
  // v08: Sam picked Gust from the v07 round and asked for Ember's orange dot on top. Both run together by default:
  //   ember    the hero's full stop carries the light from sentence to sentence, its smoke drawing the thread between them
  //   gust     your scroll is the wind: the type streams and smokes when you move, and settles when you stop. It blows the ember too
  // ?story=off is v05 as it was, ?story=ember and ?story=wind are each half on its own (to compare)
  var SQ = Q.get('story') || 'both';
  var STORY = SQ === 'off' ? 0 : 1, EMBER = !!STORY && SQ !== 'wind', GUST = !!STORY && SQ !== 'ember';
  if (STORY) { html.classList.add('story'); if (EMBER) html.classList.add('story-ember'); if (GUST) html.classList.add('story-wind'); }
  if (EMBER) ['.statement .display', '.work-head .display', '#about-title', '#about-colour', '#about-launch', '.xp .display', '#now .display', '.rec .display'].forEach(function (q) { var e = document.querySelector(q); if (e) e.setAttribute('data-ember', ''); });
  var canvas = document.getElementById('gl');
  var scroller = document.getElementById('scroller');
  var spacer = document.getElementById('spacer');
  var cursorEl = document.getElementById('cursor');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('static') === '1';
  var touch = window.matchMedia('(hover: none)').matches || Q.get('touch') === '1';
  var forceTouch = Q.get('touch') === '1', usingTouch = forceTouch;
  function K(name, def) { var v = parseFloat(Q.get(name)); return isNaN(v) ? def : v; }   // ?curl=40 etc. for tuning
  if (forceTouch) cursorEl.style.display = 'none';

  // ---------- clocks and wind (work with or without WebGL) ----------
  function clock(tz) {
    try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date()); } catch (e) { return '--:--'; }
  }
  function tick() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-clock]'), function (b) { b.textContent = clock(b.getAttribute('data-clock')); });
  }
  tick(); setInterval(tick, 15000);

  var WIND = { kmh: 9, from: 250, live: false, x: 0, y: 0 };
  var gauge = { x: 0, y: 0, r: 5, start: 0, width: 0 };
  var onWind = [], PV = null;
  var scale = document.getElementById('scale'), gaugeEl = document.getElementById('gauge');
  var resetWind = document.getElementById('wind-reset');
  function showWind() {
    var kmh = PV ? PV.kmh : WIND.kmh;
    var source = PV ? 'Your wind' : WIND.live ? 'India' : 'Sample';
    var note = document.getElementById('wind-note');
    var text = PV ? 'Stronger winds move the strands faster and farther apart.'
      : WIND.live ? 'The current wind speed in India sets the pace of this sketch.'
      : 'This sketch starts with a sample wind speed.';
    if (note.textContent !== text) {
      note.textContent = text;
      scale.setAttribute('aria-describedby', PV ? 'wind-note' : 'wind-note wind-hint');
    }
    var resetLabel = resetWind.querySelector('span');
    var target = WIND.live ? 'Use India wind speed' : 'Use sample wind speed';
    if (resetLabel.textContent !== target) resetLabel.textContent = target;
    var label = source + ' · ' + (+kmh.toFixed(1)) + ' km/h';
    document.getElementById('wind-reading').textContent = label;
    scale.max = Math.max(60, Math.ceil(WIND.kmh));
    scale.value = kmh;
    scale.setAttribute('aria-valuetext',label);
    scale.parentNode.style.setProperty('--position', (100 * kmh / scale.max) + '%');
    document.getElementById('wind-hint').hidden = !!PV;
    resetWind.hidden = !PV;
    if (gauge) gauge.x = gauge.start + gauge.width * kmh / scale.max;
  }
  function setWind(kmh, from, live) {
    WIND.kmh = kmh; WIND.from = from; WIND.live = live;
    var to = (from + 180) * Math.PI / 180;
    WIND.x = Math.sin(to); WIND.y = Math.cos(to);
    showWind();
    onWind.forEach(function (f) { f(); });
  }
  WIND.x = 1; WIND.y = 0;
  showWind();
  function readParis(){
  var windTimer = setTimeout(function () { setWind(9, 250, false); }, 2500);
  fetch('https://api.open-meteo.com/v1/forecast?latitude=22.5726&longitude=88.3639&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&timezone=Asia%2FKolkata')
    .then(function (r) { return r.json(); })
    .then(function (d) { if (d && d.current && Number.isFinite(d.current.wind_speed_10m) && d.current.wind_speed_10m>=0 && Number.isFinite(d.current.wind_direction_10m)) { clearTimeout(windTimer); setWind(d.current.wind_speed_10m, d.current.wind_direction_10m, true); } })
    .catch(function () { clearTimeout(windTimer); setWind(9, 250, false); });

  }
  readParis(); setInterval(function(){if(!document.hidden&&!PV)readParis();},900000);

  // ---------- renderer ----------
  function bootStudio() {
  var renderer = null;
  if (!reduced) {
    try {
      if (!window.THREE) throw new Error('no three');
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!renderer.capabilities.isWebGL2) throw new Error('webgl1');
    } catch (e) { renderer = null; }
  }
  if (!renderer) {
    html.classList.remove('gl-boot');
    document.querySelector('.scalewrap').hidden=true;
    canvas.remove();
    html.classList.add('ready');
    SfumoStory.nativeProgress();
    // reduced motion still gets the work: the studio stills are rendered once, as plain images
    var can = false; try { can = !!(window.THREE && window.SfumoStill && document.createElement('canvas').getContext('webgl2')); } catch (e) {}
    function mountFrame(fig,frame){fig.appendChild(frame);}
    var figs = Array.prototype.slice.call(document.querySelectorAll('.media[data-frame], .media[data-still]'));
    if (!can) { figs.forEach(function (f) { f.style.display = 'none'; }); return; }
    Promise.all(['30px "Syne Mono"'].concat(window.SfumoFrames ? SfumoFrames.fonts : []).map(function (f) { return document.fonts.load(f); })).catch(function () {}).then(function () {
      figs.forEach(function (fig, i) {
        setTimeout(function () {
          try {
            var pr = fig.closest('.a-proj'), sw = pr ? getComputedStyle(pr).getPropertyValue('--sw').trim() : '#888', tall = fig.classList.contains('r-tall'), c;
            if (fig.getAttribute('data-frame')) { var fn = fig.getAttribute('data-frame'), pp = SfumoFrames.photo && SfumoFrames.photo(fn); if (pp) { pp.then(function () { try { mountFrame(fig,SfumoFrames.build(fn)); } catch (e) { fig.style.display = 'none'; } }); return; } c = SfumoFrames.build(fn); }
            else c = SfumoStill.pigment(Object.assign({ color: sw, width: tall ? 900 : 1000, height: tall ? 1200 : 1250 }, JSON.parse(fig.getAttribute('data-still'))));
            mountFrame(fig,c);
          } catch (e) { fig.style.display = 'none'; }
        }, 50 + i * 120);
      });
    });
    return;
  }
  html.classList.add('has-gl');
  html.classList.remove('gl-boot');

  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var W = 1, H = 1;
  renderer.setPixelRatio(DPR);
  renderer.debug.checkShaderErrors = false;   // skips a blocking GPU query for every shader at startup
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  var GROUND = new THREE.Vector3(0.945, 0.933, 0.906);
  function lin(h) { var c = new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); }
  // the palette's GL colours. With ?palette=0 these are v11's numbers exactly
  var PC = { paper: GROUND, raw: new THREE.Vector3(0.835, 0.79, 0.72), veil: new THREE.Vector3(0.86, 0.845, 0.82), thin: new THREE.Vector3(0.78, 0.85, 0.97),
    hotA: new THREE.Vector3(0.62, 0.12, 0.04), hotB: new THREE.Vector3(1, 0.5, 0.16), hotC: new THREE.Vector3(1, 0.82, 0.5), glowM: new THREE.Vector3(1.06, 0.86, 0.72), glowA: new THREE.Vector3(0.06, 0.02, 0), halo: new THREE.Vector3(1.04, 0.9, 0.8), accent: new THREE.Vector3(0.93, 0.36, 0.1) };
  if (PAL) {
    GROUND.copy(lin(PAL.paper)); PC.raw = lin(PAL.raw); PC.veil = lin(PAL.veil); PC.thin = lin(PAL.thin);
    var A = lin(PAL.accent), one = new THREE.Vector3(1, 1, 1), al = A.x * 0.3 + A.y * 0.55 + A.z * 0.15;
    // the ember's heat ramp, worked out from the accent: a deep core, the accent itself, then nearly white where it is hottest
    PC.accent = A.clone(); PC.hotA = A.clone().multiplyScalar(0.62); PC.hotB = A.clone().multiplyScalar(1.12).addScalar(0.04).min(one); PC.hotC = A.clone().lerp(one, 0.62);
    PC.glowM = one.clone().add(A.clone().subScalar(al).multiplyScalar(0.3)); PC.glowA = A.clone().multiplyScalar(0.07); PC.halo = one.clone().add(A.clone().subScalar(al).multiplyScalar(0.22));
  }
  // ?reveal= picks between the options Sam is choosing from
  var REVEAL = { value: ({ condense: 0, bleed: 1, settle: 2 })[Q.get('reveal')] || 0 };

  // ---------- GL helpers ----------
  var NOISE = [
    'float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=hash21(i),b=hash21(i+vec2(1,0)),c=hash21(i+vec2(0,1)),d=hash21(i+vec2(1,1));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return v;}'
  ].join('\n');
  var QUAD_VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.);}';
  var quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var quadScene = new THREE.Scene();
  var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  quadScene.add(quad);
  function run(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
  function mat(fs, uniforms) { return new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: 'precision highp float;varying vec2 vUv;\n' + fs, uniforms: uniforms, depthTest: false, depthWrite: false }); }
  function rt(w, h, o) {
    o = o || {};
    return new THREE.WebGLRenderTarget(w, h, {
      type: o.byte ? THREE.UnsignedByteType : THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      wrapS: o.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: o.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false
    });
  }
  function dbl(w, h) { var a = rt(w, h), b = rt(w, h); return { read: a, write: b, swap: function () { var t = this.read; this.read = this.write; this.write = t; }, dispose: function () { a.dispose(); b.dispose(); } }; }

  // ---------- 1. the gesso ground: two coats of brushwork at right angles, sanded ----------
  var GROUND_RES = touch ? 256 : 512, TILE = touch ? 900 : 1500;
  var rtGround = rt(GROUND_RES, GROUND_RES, { wrap: true });
  run(mat([
    'float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float pn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' float a=hash21(mod(i,per)),b=hash21(mod(i+vec2(1,0),per)),c=hash21(mod(i+vec2(0,1),per)),d=hash21(mod(i+vec2(1,1),per));',
    ' return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}',
    'float pf(vec2 uv,vec2 fr){float v=0.,a=.5;vec2 per=fr;for(int i=0;i<4;i++){v+=a*pn(uv*per,per);per*=2.;a*=.5;}return v;}',
    'void main(){',
    ' vec2 uv=vUv;float wv=pf(uv+.5,vec2(2.,2.));',                 // a slow wander so no stroke is ruler straight
    // coat one runs left to right: a band per brush load, bristle marks inside it, only where the brush dragged
    ' vec2 u1=vec2(uv.x,uv.y+wv*.035);',
    ' float band1=pf(u1,vec2(2.,13.));',
    ' float br1=pn(vec2(u1.x*5.,u1.y*190.)+vec2(band1*2.,0.),vec2(5.,190.));',
    ' float m1=smoothstep(.42,.78,pf(uv+.21,vec2(4.,9.)));',
    ' float c1=band1*.55+br1*.45*m1;',
    // coat two runs top to bottom, laid thinner and mostly sanded back
    ' vec2 u2=vec2(uv.x+wv*.035,uv.y);',
    ' float band2=pf(u2+.31,vec2(13.,2.));',
    ' float br2=pn(vec2(u2.x*190.,u2.y*5.)+vec2(0.,band2*2.),vec2(190.,5.));',
    ' float m2=smoothstep(.5,.85,pf(uv+.63,vec2(9.,4.)));',
    ' float c2=band2*.55+br2*.45*m2;',
    ' float h=c1*.6+c2*.4;',
    ' h=min(h,.56+(pf(uv+.7,vec2(5.,5.))-.5)*.1);',                 // sanded: the tops are flattened
    ' float g=pf(uv+.13,vec2(120.,120.));',
    ' vec2 cell=floor(vUv*180.);vec2 cf=fract(vUv*180.)-.5;',       // a few pinholes
    ' float pin=step(.9965,hash21(mod(cell,180.)+3.1))*smoothstep(.22,.05,length(cf));',
    ' gl_FragColor=vec4(h,g,pin,pf(vUv+.47,vec2(3.,3.)));',
    '}'
  ].join('\n'), {}), rtGround);
  renderer.setRenderTarget(null);

  // ---------- 2. the text smear field (iteration 01, unchanged apart from following the scroll) ----------
  var SMEAR_RES = 256;
  var smear = dbl(SMEAR_RES, SMEAR_RES);
  var smearMat = mat([
    'uniform sampler2D tPrev;uniform vec2 uMouse,uVel,uShift,uGust;uniform float uAspect,uRadius,uInk,uDiss,uInkDiss,uDt,uGt;',
    'float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}',
    'void main(){',
    ' vec4 p=texture2D(tPrev,vUv);',
    ' vec4 q=texture2D(tPrev,vUv-p.xy*uDt-uShift);',
    ' vec2 v=q.xy*uDiss;float ink=q.z*uInkDiss;',
    ' vec2 d=(vUv-uMouse)*vec2(uAspect,1.);float g=exp(-dot(d,d)/uRadius);',
    ' v+=uVel*g;ink=min(ink+uInk*g,1.4);',
    // story 3: the scroll blows through the type, in wisps rather than one sheet
    ' if(uGust.y!=0.){vec2 gq=vUv*vec2(uAspect,1.)*4.+vec2(0.,uGt*.8);float n1=gn(gq),n2=gn(gq*2.1+5.);v+=uGust*(.2+1.6*n1*n1)+vec2(n2-.5,0.)*abs(uGust.y)*1.8;}',
    ' gl_FragColor=vec4(v,ink,1.);',
    '}'].join('\n'),
    { tPrev: { value: null }, uMouse: { value: new THREE.Vector2(-10, -10) }, uVel: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uRadius: { value: 0.006 }, uInk: { value: 0 }, uDiss: { value: 0.96 }, uInkDiss: { value: 0.992 }, uDt: { value: 1 }, uGust: { value: new THREE.Vector2() }, uGt: { value: 0 } });

  // ---------- 3. smoke: stable fluids, velocity in sim texels per second ----------
  var SIM_BASE = touch ? 64 : 84, DYE_BASE = touch ? 240 : 360, JACOBI = touch ? 4 : 5;
  var sim = null;
  var SIM_COMMON = 'uniform vec2 uTexel;';
  var curlMat = mat(SIM_COMMON + 'uniform sampler2D tVel;void main(){' +
    'float L=texture2D(tVel,vUv-vec2(uTexel.x,0.)).y,R=texture2D(tVel,vUv+vec2(uTexel.x,0.)).y,T=texture2D(tVel,vUv+vec2(0.,uTexel.y)).x,B=texture2D(tVel,vUv-vec2(0.,uTexel.y)).x;' +
    'gl_FragColor=vec4(.5*((R-L)-(T-B)),0.,0.,1.);}', { tVel: { value: null }, uTexel: { value: new THREE.Vector2() } });
  var forceMat = mat([SIM_COMMON, NOISE,
    'uniform sampler2D tVel,tCurl,tDye;uniform float uCurl,uDt,uBuoy,uTurb,uTurbF,uTime,uAspect,uDrag;uniform vec3 uCalm;',
    'float pot(vec2 p){return vnoise(p)+.5*vnoise(p*2.13+3.7);}',
    'vec2 curlN(vec2 p){float e=.04;return vec2(pot(p+vec2(0.,e))-pot(p-vec2(0.,e)),-(pot(p+vec2(e,0.))-pot(p-vec2(e,0.))))/(2.*e);}',
    'void main(){',
    ' float L=texture2D(tCurl,vUv-vec2(uTexel.x,0.)).x,R=texture2D(tCurl,vUv+vec2(uTexel.x,0.)).x,T=texture2D(tCurl,vUv+vec2(0.,uTexel.y)).x,B=texture2D(tCurl,vUv-vec2(0.,uTexel.y)).x,C=texture2D(tCurl,vUv).x;',
    ' vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+1e-4;f*=uCurl*C;f.y*=-1.;',
    ' vec2 v=texture2D(tVel,vUv).xy;',
    ' float den=texture2D(tDye,vUv).a;',
    ' vec2 p=vUv*vec2(uAspect,1.);',
    ' vec2 n=curlN(p*uTurbF+vec2(uTime*.04,-uTime*.09))+.3*curlN(p*uTurbF*2.3-vec2(0.,uTime*.15));',
    ' float body=smoothstep(.0,.25,den);',
    // just above the ember the thread stays laminar, then breaks up the way incense does
    ' vec2 cq=(vUv-uCalm.xy)*vec2(uAspect,1.);body*=mix(1.,smoothstep(.04,.2,length(cq)),uCalm.z);',
    ' v+=(f+vec2(0.,uBuoy*min(den,1.5))+n*uTurb*body)*uDt;',
    ' v/=1.+uDrag*uDt;',
    ' v=clamp(v,vec2(-600.),vec2(600.));',
    ' gl_FragColor=vec4(v,0.,1.);',
    '}'].join('\n'),
    { tVel: { value: null }, tCurl: { value: null }, tDye: { value: null }, uTexel: { value: new THREE.Vector2() }, uCurl: { value: K('curl', 10) }, uDt: { value: 0.016 }, uBuoy: { value: K('buoy', 58) }, uTurb: { value: K('turb', 6) }, uTurbF: { value: K('turbf', 1.9) }, uTime: { value: 0 }, uAspect: { value: 1 }, uDrag: { value: K('drag', 0.3) }, uCalm: { value: new THREE.Vector3(-9, -9, 0) } });
  // open boundaries: outside the screen the pressure is zero and the velocity carries on
  var P_FN = 'uniform sampler2D tP;float P(vec2 c){return (c.x<0.||c.x>1.||c.y<0.||c.y>1.)?0.:texture2D(tP,c).x;}';
  var divMat = mat(SIM_COMMON + 'uniform sampler2D tVel;void main(){' +
    'float L=texture2D(tVel,vUv-vec2(uTexel.x,0.)).x,R=texture2D(tVel,vUv+vec2(uTexel.x,0.)).x,T=texture2D(tVel,vUv+vec2(0.,uTexel.y)).y,B=texture2D(tVel,vUv-vec2(0.,uTexel.y)).y;' +
    'gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}', { tVel: { value: null }, uTexel: { value: new THREE.Vector2() } });
  var clearMat = mat('uniform sampler2D tP;uniform float uK;void main(){gl_FragColor=vec4(texture2D(tP,vUv).x*uK,0.,0.,1.);}', { tP: { value: null }, uK: { value: 0.8 } });
  var jacobiMat = mat(SIM_COMMON + P_FN + 'uniform sampler2D tDiv;void main(){' +
    'float s=P(vUv-vec2(uTexel.x,0.))+P(vUv+vec2(uTexel.x,0.))+P(vUv+vec2(0.,uTexel.y))+P(vUv-vec2(0.,uTexel.y));' +
    'gl_FragColor=vec4((s-texture2D(tDiv,vUv).x)*.25,0.,0.,1.);}', { tP: { value: null }, tDiv: { value: null }, uTexel: { value: new THREE.Vector2() } });
  var gradMat = mat(SIM_COMMON + P_FN + 'uniform sampler2D tVel;void main(){' +
    'vec2 v=texture2D(tVel,vUv).xy;' +
    'v-=.5*vec2(P(vUv+vec2(uTexel.x,0.))-P(vUv-vec2(uTexel.x,0.)),P(vUv+vec2(0.,uTexel.y))-P(vUv-vec2(0.,uTexel.y)));' +
    'gl_FragColor=vec4(v,0.,1.);}', { tP: { value: null }, tVel: { value: null }, uTexel: { value: new THREE.Vector2() } });
  // semi-Lagrangian advection, plus the wind and the scroll as a uniform drift
  var ADV_HEAD = 'uniform sampler2D tVel,tSrc;uniform vec2 uSimTexel,uWind,uShift,uZc;uniform float uDt,uDiss,uZoom;' +
    'vec2 back(vec2 uv,float dt,vec2 sh){vec2 v=texture2D(tVel,uv).xy+uWind;return uv-dt*v*uSimTexel-sh-(uv-uZc)*uZoom;}' +   // v12: uZoom, the world's camera flying into the smoke
    'float inb(vec2 c){return step(0.,c.x)*step(c.x,1.)*step(0.,c.y)*step(c.y,1.);}';
  var advMat = mat(ADV_HEAD + 'void main(){vec2 c=back(vUv,uDt,uShift);gl_FragColor=texture2D(tSrc,c)*uDiss*inb(c);}',
    { tVel: { value: null }, tSrc: { value: null }, uSimTexel: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uZc: { value: new THREE.Vector2(0.5, 0.5) }, uZoom: { value: 0 }, uDt: { value: 0.016 }, uDiss: { value: 1 } });
  // MacCormack correction for the dye, so the wisps stay sharp instead of melting into fog
  var macMat = mat(ADV_HEAD + 'uniform sampler2D tHat,tBar;uniform vec2 uTexel;void main(){' +
    'vec2 c=back(vUv,uDt,uShift);' +
    'vec2 st=c/uTexel-.5;vec2 c0=(floor(st)+.5)*uTexel;' +
    'vec4 a=texture2D(tSrc,c0),b=texture2D(tSrc,c0+vec2(uTexel.x,0.)),d=texture2D(tSrc,c0+vec2(0.,uTexel.y)),e=texture2D(tSrc,c0+uTexel);' +
    'vec4 hat=texture2D(tHat,vUv);vec4 r=hat+.5*(texture2D(tSrc,vUv)-texture2D(tBar,vUv));' +
    'r=clamp(r,min(min(a,b),min(d,e)),max(max(a,b),max(d,e)));r=mix(hat,r,.4);' +
    'gl_FragColor=max(r,0.)*uDiss*inb(c);}',
    { tVel: { value: null }, tSrc: { value: null }, tHat: { value: null }, tBar: { value: null }, uSimTexel: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uZc: { value: new THREE.Vector2(0.5, 0.5) }, uZoom: { value: 0 }, uDt: { value: 0.016 }, uDiss: { value: 1 } });

  var EMITTERS = 10;   // v10: four more for the transitions (smoke into the stage, the kiln's sparks)
  function v4arr() { var a = []; for (var i = 0; i < EMITTERS; i++) a.push(new THREE.Vector4()); return a; }
  var SEG = 'float segd(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);return length(pa-ba*h);}';
  var splatVelMat = mat([SEG, '#define N ' + EMITTERS,
    'uniform sampler2D tVel;uniform vec2 uA,uB,uForce;uniform float uR,uAspect;uniform vec4 uEm[N];uniform vec4 uEmV[N];uniform vec4 uBurn[3];uniform vec3 uBurnK;uniform vec2 uBurnV;uniform float uTime;',
    'float bh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}',
    'void main(){',
    ' vec2 asp=vec2(uAspect,1.);vec2 v=texture2D(tVel,vUv).xy;',
    // v10 exhale: the line going up in smoke lifts it, downwind, in curls rather than one sheet
    ' for(int i=0;i<3;i++){float bk=i==0?uBurnK.x:i==1?uBurnK.y:uBurnK.z;if(bk<=0.)continue;vec4 r=uBurn[i];vec2 c=(r.xy+r.zw)*.5,h=(r.zw-r.xy)*.5+vec2(.02,.04);vec2 d=abs(vUv-c)/h;float m=(1.-smoothstep(.7,1.,d.x))*(1.-smoothstep(.6,1.,d.y));',
    '  vec2 q=vUv*asp*9.+vec2(uTime*.3,-uTime*.7)+float(i)*4.;float n=bn(q),n2=bn(q*2.3+7.);v+=(uBurnV*(.4+1.2*n)+vec2((n2-.5)*2.,0.)*uBurnV.y)*bk*m;}',
    ' float d=segd(vUv*asp,uA*asp,uB*asp);v+=uForce*exp(-d*d/uR);',
    ' for(int i=0;i<N;i++){vec4 e=uEm[i];if(e.w<=0.)continue;vec2 q=(vUv-e.xy)*asp;float g=exp(-dot(q,q)/e.z);v=mix(v,uEmV[i].xy,clamp(g*e.w,0.,1.));}',
    ' gl_FragColor=vec4(v,0.,1.);',
    '}'].join('\n'),
    { tVel: { value: null }, uA: { value: new THREE.Vector2(-9, -9) }, uB: { value: new THREE.Vector2(-9, -9) }, uForce: { value: new THREE.Vector2() }, uR: { value: 0.0004 }, uAspect: { value: 1 }, uEm: { value: v4arr() }, uEmV: { value: v4arr() },
      uBurn: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uBurnK: { value: new THREE.Vector3() }, uBurnV: { value: new THREE.Vector2() }, uTime: { value: 0 } });
  // dye carries premultiplied colour in rgb and density in a. It takes its colour from whatever is under it.
  var splatDyeMat = mat([SEG, NOISE, '#define N ' + EMITTERS,
    'uniform sampler2D tDye,tContent;uniform vec2 uA,uB;uniform float uR,uAspect,uAmt,uBare,uOnPhoto,uTime;uniform vec3 uGround,uVeil;',
    'uniform vec4 uEm[N];uniform vec4 uEmC[N];uniform vec4 uPuff;uniform float uPuffAmt,uShed;uniform vec4 uBurn[3];uniform vec3 uBurnK;',
    'vec3 pigment(vec3 c){float l=dot(c,vec3(.299,.587,.114));c=clamp(mix(vec3(l),c,1.45),0.,1.);return .12+.88*c;}',
    'void main(){',
    ' vec2 asp=vec2(uAspect,1.);vec4 dye=texture2D(tDye,vUv);',
    ' vec4 src=texture2D(tContent,vUv);float cov=src.a;',
    ' vec3 col=cov>.02?pigment(src.rgb/cov):uGround;',
    ' vec3 alb=mix(uVeil,col,smoothstep(0.,.5,cov));',
    ' float d=segd(vUv*asp,uA*asp,uB*asp);',
    ' float g=exp(-d*d/uR)*(.55+.9*vnoise(vUv*vec2(uAspect,1.)*90.+uTime*3.));',
    ' float amt=g*uAmt*mix(uBare,uOnPhoto,cov);',
    ' dye+=vec4(alb*amt,amt);',
    ' for(int i=0;i<N;i++){vec4 e=uEm[i];if(e.w<=0.)continue;vec2 q=(vUv-e.xy)*asp;float a=exp(-q.x*q.x/e.z-q.y*q.y/uEmC[i].a)*e.w;dye+=vec4(uEmC[i].rgb*a,a);}',
    ' if(uPuffAmt>0.){vec2 r=step(uPuff.xy,vUv)*step(vUv,uPuff.zw);float m=r.x*r.y*cov*smoothstep(.5,.72,fbm(vUv*asp*4.5+vec2(uTime*.07,-uTime*.11)));float a=m*uPuffAmt;dye+=vec4(mix(alb,vec3(.82,.8,.78),.3)*a,a);}',
    // v10 exhale: a line of type going up in smoke breathes out its own ink, in wisps, while it dissolves
    ' for(int i=0;i<3;i++){float bk=i==0?uBurnK.x:i==1?uBurnK.y:uBurnK.z;if(bk<=0.)continue;vec4 r=uBurn[i];vec2 rr=step(r.xy,vUv)*step(vUv,r.zw);vec2 sq=vUv*asp*vec2(16.,5.)+vec2(uTime*.2,-uTime*1.1)+float(i)*3.1;float m=rr.x*rr.y*smoothstep(.02,.2,cov)*smoothstep(.4,.72,fbm(sq)*.7+vnoise(sq*3.)*.3);float a=m*bk;dye+=vec4(mix(alb,vec3(.55,.53,.5),.5)*a,a);}',
    ' if(uShed>0.){float m=smoothstep(.04,.25,cov)*mix(1.,.4,smoothstep(.5,.9,cov))*smoothstep(.4,.74,fbm(vUv*asp*6.+vec2(uTime*.2,-uTime*.6)));float a=m*uShed;dye+=vec4(mix(alb,vec3(.55,.53,.5),.3)*a,a);}',
    ' dye*=min(1.,.95/max(dye.a,1e-4));',
    ' gl_FragColor=dye;',
    '}'].join('\n'),
    { tDye: { value: null }, tContent: { value: null }, uA: { value: new THREE.Vector2(-9, -9) }, uB: { value: new THREE.Vector2(-9, -9) }, uR: { value: 0.0004 }, uAspect: { value: 1 }, uAmt: { value: 0 }, uBare: { value: K('bare', 0.04) }, uOnPhoto: { value: K('photo', 2.2) }, uTime: { value: 0 }, uGround: { value: GROUND }, uVeil: { value: PC.veil },
      uEm: { value: v4arr() }, uEmC: { value: v4arr() }, uPuff: { value: new THREE.Vector4() }, uPuffAmt: { value: 0 }, uShed: { value: 0 },
      uBurn: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uBurnK: { value: new THREE.Vector3() } });

  function simSize(base) { var a = W / H; return a >= 1 ? [Math.round(base * a), base] : [base, Math.round(base / a)]; }
  function buildSim() {
    if (sim) ['vel', 'prs', 'dye', 'div', 'curl', 'hat', 'bar'].forEach(function (k) { sim[k].dispose(); });
    var s = simSize(SIM_BASE), d = simSize(DYE_BASE);
    sim = { sw: s[0], sh: s[1], dw: d[0], dh: d[1], vel: dbl(s[0], s[1]), prs: dbl(s[0], s[1]), div: rt(s[0], s[1]), curl: rt(s[0], s[1]), dye: dbl(d[0], d[1]), hat: rt(d[0], d[1]), bar: rt(d[0], d[1]) };
    sim.texel = new THREE.Vector2(1 / s[0], 1 / s[1]);
    sim.dyeTexel = new THREE.Vector2(1 / d[0], 1 / d[1]);
  }

  // ---------- 4. the page itself: photographs and type, rendered into one layer ----------
  var scene = new THREE.Scene();
  var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  var rtContent = null, rtDust = null;

  var MEDIA_VS = 'uniform float uStretch,uHover,uReveal;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.y*=uStretch;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}';
  var MEDIA_FS = [
    'precision highp float;varying vec2 vUv;',
    'uniform sampler2D tMap,tFluid;uniform vec2 uRes,uPlane,uImg;uniform float uHover,uReveal,uTime,uHasTex,uSeed,uPig,uGrade,uPush,uFocus,uRevealMode,uBeat;uniform vec3 uGround,uSwatch;',
    NOISE,
    'void main(){',
    ' vec2 suv=gl_FragCoord.xy/uRes;vec4 fl=texture2D(tFluid,suv);',
    ' float pa=uPlane.x/uPlane.y,ia=uImg.x/uImg.y;',
    ' vec2 uv=vUv-.5;uv.x*=min(pa/ia,1.);uv.y*=min(ia/pa,1.);uv=(uv-vec2(.5,0.))*(1.-uPush*.035)+vec2(.5,0.);uv.x+=(uFocus-.5)*(1.-min(pa/ia,1.));',
    ' uv*=mix(1.,.985,uHover);uv*=mix(.96,1.,uReveal);',
    ' vec2 em=smoothstep(0.,.06,vUv)*smoothstep(0.,.06,1.-vUv);uv+=fl.xy*(.35+.55*uHover)*em.x*em.y;uv+=.5;',
    ' vec3 col=uGround;float ta=0.;',
    ' float focus=uRevealMode<.5?(1.-smoothstep(.3,.98,uReveal)):uRevealMode<1.5?(1.-smoothstep(.55,1.,uReveal))*.6:(1.-smoothstep(.5,.98,uReveal))*.7;',
    // comes into focus as it arrives: several wide taps, so it never shows as blocks
    ' if(uHasTex>.5){vec4 tx;if(focus>.002){vec2 fo=vec2(focus*.012,focus*.012*pa);float ga=hash21(gl_FragCoord.xy)*6.283;tx=vec4(0.);for(int i=0;i<8;i++){float an=ga+float(i)*2.4,rr=sqrt((float(i)+.5)/8.);tx+=texture2D(tMap,clamp(uv+vec2(cos(an),sin(an))*fo*rr,.001,.999),focus*3.);}tx/=8.;}else tx=texture2D(tMap,clamp(uv,.001,.999),-.8);ta=tx.a;col=tx.rgb/max(ta,.001);',
    // Second beat of the phone's hold: the right-hand panel of the picture, whole, fitted to the screen's width. Above and
    // below it the panel's own edge colour carries on (the texture clamps), so it reads as one page. It gathers in place.
    '  if(uBeat>.001){vec2 ub=vec2(.566+vUv.x*.462,.5+(vUv.y-.5)*.462*ia/pa);vec4 tb=texture2D(tMap,clamp(ub,.002,.998),-.5);',
    '   vec2 bq=vUv*vec2(pa,1.)*2.4;float bf=fbm(bq+vec2(fbm(bq+3.1),fbm(bq+8.3))*.8);col=mix(col,tb.rgb/max(tb.a,.001),smoothstep(bf-.3,bf+.3,uBeat*1.7-.35));}}',
    // one grade for every photograph: a touch less saturated, blacks lifted the way ink sits on paper
    ' float l=dot(col,vec3(.299,.587,.114));col=mix(col,mix(vec3(l),col,.9)*.93+vec3(.04,.035,.028),uGrade);',
    // pigment lift: where the pointer has been, the photograph thins toward the ground
    ' float nz=fbm(vUv*vec2(pa,1.)*6.+uSeed+uTime*.03);',
    ' float grain=vnoise(gl_FragCoord.xy*.35+uSeed)*.6+vnoise(gl_FragCoord.xy*.11)*.4;',
    ' float lift=smoothstep(.55,.9,clamp(fl.z,0.,1.)*.95+(nz-.5)*.5+(grain-.5)*.45);',
    ' float lum=dot(col,vec3(.299,.587,.114));',
    ' col=mix(col,mix(vec3(lum),uGround,.25)*1.04,lift*.75);',
    // how an image arrives. No wipe and no direction: three ways for pigment to become a picture
    ' vec2 rq=vUv*vec2(pa,1.);float painted=1.;float rv=uReveal;',
    ' if(rv<.999){',
    '  if(uRevealMode<.5){',
    // condense: it gathers out of smoke of its own colour and comes into focus. the edge is never a line
    '   vec2 wq=rq*.9+vec2(fbm(rq*.9+uSeed),fbm(rq*.9+uSeed+5.2))*.9+uTime*.012;',
    '   float fld=fbm(wq*1.05+uSeed);fld=clamp((fld-.22)/.56,0.,1.);',
    '   float th=rv*1.7-.35;painted=smoothstep(fld-.34,fld+.34,th);',
    '   col=mix(mix(uGround,uSwatch,.4),col,smoothstep(.12,.8,rv));',
    '  }else if(uRevealMode<1.5){',
    // bleed: wet into wet. the colour spreads from a few drops, a darker tide line runs ahead of it, the picture develops inside
    '   vec2 s1=vec2(fract(uSeed*.37+.21)*pa,fract(uSeed*.61+.31)),s2=vec2(fract(uSeed*.73+.63)*pa,fract(uSeed*.19+.72)),s3=vec2(fract(uSeed*.11+.42)*pa,fract(uSeed*.87+.13));',
    '   vec2 wq=rq+(vec2(fbm(rq*2.3+uSeed),fbm(rq*2.3+uSeed+3.1))-.5)*.55+(vec2(vnoise(rq*13.+uSeed),vnoise(rq*13.+uSeed+9.))-.5)*.05;',
    '   float dd=min(min(length(wq-s1),length(wq-s2)),length(wq-s3));',
    '   float fr=rv*rv*(.2+pa*1.1);painted=smoothstep(fr+.012,fr-.012,dd);',
    '   float tide=smoothstep(fr-.05,fr-.004,dd)*painted*(1.-smoothstep(.7,.98,rv));',
    '   float dev=smoothstep(.42,.98,rv-(dd/max(fr,.001))*.12);',
    '   col=mix(mix(uGround,uSwatch,.5+.2*fbm(rq*6.+uSeed)),col,dev);col=mix(col,uSwatch*.72,tide*.75);',
    '  }else{',
    // settle: it arrives as grains, thin and scattered at first, packing together until the picture holds
    '   float gr1=hash21(floor(gl_FragCoord.xy/1.5)+uSeed),gr2=vnoise(gl_FragCoord.xy*.14+uSeed),gr3=fbm(rq*3.+uSeed);',
    '   float fld=gr1*.5+gr2*.22+gr3*.28+(1.-vUv.y)*.14;',
    '   float th=rv*1.3-.1;painted=smoothstep(fld-.012,fld+.012,th);',
    '   col=mix(mix(col,uSwatch,.55),col,smoothstep(.45,.96,rv));',
    '  }',
    ' }',
    ' if(uPig>.5){gl_FragColor=vec4(uSwatch,painted*ta);return;}',
    ' gl_FragColor=vec4(col,painted*ta);',
    '}'].join('\n');

  // the windward-first front a line of type is taken by, shared with its grains in story.js so the two agree to the pixel
  var TFRONT = 'float tfront(vec2 uv,float pa,float sg){float f=sg>0.?uv.x:1.-uv.x;vec2 q=uv*vec2(pa,1.);float n=vnoise(q*2.2+7.)*.62+vnoise(q*7.+3.)*.38;return clamp(f*.78+n*.34-.12,0.,1.);}';
  var TEXT_FS = [
    'precision highp float;varying vec2 vUv;uniform sampler2D tMap,tFluid,tDye;uniform vec2 uRes;uniform vec3 uColor;uniform float uAlpha,uSmear,uSeed,uPig,uPlaneH,uPlaneW,uQuick;uniform vec4 uGr;',
    // v10 transitions: uTr.x is the mode (1 read: the ember lights the words in reading order, 2 fill: ink runs down into
    // the letters), uTr.y how far along, uTr.z the softness, uTr.w how much of an unlit word shows. uLn is one line each
    // (x, width, where its reading starts), uLm the leading, the top pad and the line count. uTint cools the ink to ash,
    // uBias leans the gather, uDyeK lets the smoke on screen bring the letters in first.
    'uniform vec4 uTr;uniform vec4 uLn[12];uniform vec3 uLm,uTint,uGlow;uniform float uTintK,uGlowK,uDyeK,uRise;uniform vec2 uBias;',
    NOISE, TFRONT, AstraHero.boundary,
    'uniform vec2 uHandOff,uEntry;uniform float uSign;',
    'void main(){vec2 suv=gl_FragCoord.xy/uRes;vec2 fl=texture2D(tFluid,suv).xy;vec2 uv=vUv;float a=0.;',
    // Let the settled samples describe the letters before the solid ink fills in.
    ' float develop=1.;if(uEntry.x>=0.){',
    '   float age=letteringAge(vec2(vUv.x,1.-vUv.y),uEntry.y,uEntry.x);',
    '   develop=smoothstep(.23,.70,age);}',
    // the iteration 01 smear, same length, sampled twenty times instead of twelve
    ' float ws=0.;for(int i=0;i<20;i++){float w=exp(-float(i)*.13);uv-=fl*uSmear*.6;a+=texture2D(tMap,uv).a*w;ws+=w;}a/=ws;',
    // type gathers out of the air, the same way the images do
    ' float dyeA=texture2D(tDye,suv).a;',
    ' float k=1.;if(uAlpha<.999){vec2 tq=vUv*vec2(uPlaneW/uPlaneH,1.)*2.6;tq+=vec2(fbm(tq+uSeed),fbm(tq+uSeed+4.))*.5;float fld=fbm(tq*1.3+uSeed)*.74+vnoise(tq*7.+uSeed)*.26;float th=uAlpha*1.6-.3+dot(vUv-.5,uBias)+min(dyeA,1.2)*uDyeK;k=mix(smoothstep(fld-.17,fld+.17,th),uAlpha,uQuick);}',
    // story 2 (handful): the type is solid where its grain has landed and not yet lifted again
    ' if(uGr.z>.5){float f=tfront(vUv,uPlaneW/uPlaneH,uGr.w);k*=smoothstep(.92,1.,clamp((uGr.x*1.6-f)/.6,0.,1.))*(1.-smoothstep(0.,.05,clamp((uGr.y*1.6-f)/.6,0.,1.)));}',
    ' vec3 cl=mix(uColor,uTint,uTintK);',
    ' if(uSign<1.){float front=uSign-.5*vUv.x-.105*vnoise(vUv*vec2(36.,14.));',
    '   k*=smoothstep(.056,.274,front);}',
    ' if(uEntry.x>=0.){vec3 rim=mix(vec3(1.,.67,.33),vec3(.56,.76,1.),step(1.5,uEntry.y));',
    '   cl=mix(cl,rim,(1.-develop)*(.36+.64*uColor.r));k*=develop;}',
    // exhale: as a line dissolves, its ink is drawn up out of the letters in wisps before it thins to nothing
    ' if(uRise>0.){float px=vUv.x*uPlaneW,ra=0.;float cn=.35+.65*vnoise(vec2(px*.045,uSeed*3.));',
    '  for(int i=1;i<=14;i++){float f=float(i)/14.;float cu=vnoise(vec2(f*2.2+uRise*1.5,px*.006+uSeed))-.5;vec2 o=vec2(cu*f*f*uRise*90./uPlaneW*3.,f*uRise*.55*cn);ra=max(ra,texture2D(tMap,vUv-o).a*pow(1.-f,2.6));}',
    '  float wisp=smoothstep(.42,.8,vnoise(vec2(px*.018+(1.-vUv.y)*.8,(1.-vUv.y)*uPlaneH*.02-uRise*4.+uSeed))*.75+vnoise(vec2(px*.07,(1.-vUv.y)*uPlaneH*.05))*.25);',
    '  float aw=ra*wisp*sin(3.1416*min(1.,uRise*1.15))*.6*(1.-uRise*uRise);a=max(a*k,aw);k=1.;}',
    ' if(uHandOff.x!=0.){float p=uHandOff.y;vec2 q=vec2(suv.x,1.-suv.y+p);',
    '  if(uHandOff.x>0.){',
    '    float clearTop=mix(.08,.116,1.-smoothstep(.69,1.1,uRes.x/uRes.y));',
    '    k*=smoothstep(clearTop,clearTop+.064,1.-suv.y)*(1.-smoothstep(-.04,.04,p-departure(q)));',
    '  }',
    '  else k*=smoothstep(-.055,.025,p-arrival(q));}',
    ' if(uTr.x>.5){float py=(1.-vUv.y)*uPlaneH,px=vUv.x*uPlaneW;',
    '  if(uTr.x<1.5){',
    // read: a word is lit once the ember has passed it. Just behind the ember the ink still glows
    '   float li=clamp(floor((py-uLm.y)/uLm.x),0.,uLm.z-1.);vec4 L=uLn[0];for(int i=1;i<12;i++){if(float(i)==li)L=uLn[i];}',
    '   float rp=L.z+clamp(px-L.x,0.,L.y);float lit=1.-smoothstep(uTr.y-uTr.z,uTr.y,rp);',
    '   float gl=lit*exp(-pow(max(uTr.y-rp,0.)/(uTr.z*2.4),2.));',
    '   k*=mix(uTr.w,1.,lit);cl=mix(cl,uGlow,gl*uGlowK);',
    '  }else{',
    // fill: the ink runs down into the letters from above, further in some columns than others, the way paint runs
    '   float fr=uTr.y*uPlaneH*1.4-uPlaneH*.16-(vnoise(vec2(px*.016,3.1))*.72+vnoise(vec2(px*.061,7.7))*.28)*uPlaneH*.3;',
    '   float fk=smoothstep(py-5.,py+3.,fr);k*=max(fk,uTr.w);',
    '  }}',
    ' gl_FragColor=vec4(cl,a*k*mix(1.,.3,uPig));}'].join('\n');

  var unit = new THREE.PlaneGeometry(1, 1);
  var items = [];
  var PIG = { value: 0 };   // shared: 1 while rendering the pigment pass
  var rtPigment = null;
  var resUniform = new THREE.Vector2(1, 1);

  var dispCS = getComputedStyle(document.querySelector('.display'));
  var monoEl = document.querySelector('.mono');
  var monoFam = monoEl ? getComputedStyle(monoEl).fontFamily : '"Syne Mono", monospace';
  var FONTS = [dispCS.fontStyle + ' ' + dispCS.fontWeight + ' 100px ' + dispCS.fontFamily, '15px ' + monoFam, '30px ' + monoFam];
  var fontsP = document.fonts && document.fonts.load
    ? Promise.race([
        Promise.all(FONTS.map(function (f) { return document.fonts.load(f); })).then(function () { return document.fonts.ready; }).catch(function () {}),
        new Promise(function (resolve) { setTimeout(resolve, 200); })
      ])
    : Promise.resolve();
  var stillQueue = 0, fontsIn = true;
  fontsP.then(function () { fontsIn = true; });
  Array.prototype.forEach.call(document.querySelectorAll('.media'), function (fig, idx) {
    var img = fig.querySelector('img');
    var project = fig.closest('.a-proj');
    var frameName = fig.getAttribute('data-frame'), stillOpt = fig.getAttribute('data-still');
    var tall = fig.classList.contains('r-tall');
    var iw = img ? +img.getAttribute('width') : stillOpt ? (tall ? 900 : 1000) : 1600, ih = img ? +img.getAttribute('height') : stillOpt ? (tall ? 1200 : 1250) : 1000;
    if (frameName) { iw = 1600; ih = 1000; }
    var focus = touch || window.innerWidth < 900 ? +(fig.getAttribute('data-focus') || 0.5) : 0.5;
    var m = new THREE.ShaderMaterial({
      vertexShader: MEDIA_VS, fragmentShader: MEDIA_FS, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: null }, tFluid: { value: null }, uRes: { value: resUniform }, uPlane: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector2(iw, ih) },
        uHover: { value: 0 }, uReveal: { value: 0 }, uStretch: { value: 1 }, uTime: { value: 0 }, uHasTex: { value: 0 }, uSeed: { value: idx * 3.7 }, uGround: { value: GROUND }, uGrade: { value: img ? 1 : 0 }, uPush: { value: 0 }, uFocus: { value: focus }, uBeat: { value: 0 }, uRevealMode: REVEAL,
        uPig: PIG, uSwatch: { value: new THREE.Color().setStyle(project ? getComputedStyle(project).getPropertyValue('--sw').trim() : '#888', THREE.LinearSRGBColorSpace) } }
    });
    var mesh = new THREE.Mesh(unit, m); mesh.renderOrder = 1; scene.add(mesh);
    var it = { kind: 'media', el: fig, img: img, mesh: mesh, mat: m, focus0: focus, src: fig.classList.contains('a-src'), hover: 0, reveal: 0, loaded: false, failed: false, top: 0, left: 0, w: 1, h: 1,
      pigment: project ? project.getAttribute('data-pigment') : '', swatch: project ? getComputedStyle(project).getPropertyValue('--sw').trim() : '' };
    items.push(it);
    var started = false;
    function sourceTexture(src) {
      var tex = new THREE.Texture(src);
      tex.premultiplyAlpha = !img;
      tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
      if (renderer.initTexture) renderer.initTexture(tex);   // v09: upload while the loader is up, not on the frame the site first shows
      return tex;
    }
    function useSource(src, w, h) {
      var tex = sourceTexture(src);
      if (it.src && src.glassLayers) {
        var plates = src.glassLayers;
        plates.tex = plates.images.map(sourceTexture);
        pigment.layers(plates);
        if (world) world.layers(plates);
      }
      if (it.src && world && src.printLayers) {
        const set=src.printLayers;
        set.tex=set.images.map(sourceTexture);
        world.layers(set);
      }
      m.uniforms.tMap.value = tex; m.uniforms.uImg.value.set(w, h); m.uniforms.uHasTex.value = 1; it.loaded = true;
      if (it.src && gallery) gallery.thumbnail(Number(project.dataset.i), src);
    }
    // generated images: a client's site built around its studio still, or a heap of the project's pigment.
    // rendered lazily, one at a time, as the project comes near
    var gen = null;
    if (frameName) gen = function () { return SfumoFrames.build(frameName, touch ? 1 : (devicePixelRatio > 1.25 || innerWidth > 1900 ? 2 : 1.5)); };   // the stage shows each site large
    else if (stillOpt) { var so = JSON.parse(stillOpt); gen = function () { return SfumoStill.pigment(Object.assign({ color: it.swatch, width: tall ? 900 : 1000, height: tall ? 1200 : 1250 }, so)); }; }
    it.still = !!gen;
    it.renderNow = function () {
      it.stillReq = true;
      var pp = frameName && window.SfumoFrames && SfumoFrames.photo && SfumoFrames.photo(frameName);
      if (pp && !it.photoIn) { pp.then(function () { it.photoIn = true; it.renderNow(); }); return; }   // v09: a site built round a photograph waits for it
      try { var c = gen(); useSource(c, c.width, c.height); } catch (e) { it.failed = true; } };
    it.renderStill = function () { fontsP.then(it.renderNow); };
    function onLoad() {
      if (!img.naturalWidth || started) return;
      started = true;
      var copy = new Image(); copy.crossOrigin = 'anonymous';
      copy.onload = function () { try { useSource(copy, copy.naturalWidth, copy.naturalHeight); } catch (e) { it.failed = true; } };
      copy.onerror = function () { it.failed = true; };
      copy.src = img.currentSrc || img.src;
    }
    if (img) {
      if (img.complete && img.naturalWidth) onLoad();
      img.addEventListener('load', onLoad);
      img.addEventListener('error', function () { it.failed = true; });
    }
  });

  // Interactive WebGL portrait for About Partha 01: shares the same tFluid hole-erase,
  // floating grain scatter, and Cadmium orange pigment smoke trail as the work cards.
  var aboutPhotoEl = document.querySelector('#about .about-photo');
  var aboutPhotoImg = aboutPhotoEl ? aboutPhotoEl.querySelector('img') : null;
  var aboutPhoto = null;
  if (aboutPhotoEl && aboutPhotoImg) (function () {
    var swHex = '#e2661c';
    var swCol = new THREE.Color().setStyle(swHex, THREE.LinearSRGBColorSpace);
    var COVER_GLSL = 'vec2 coverUV(vec2 uv){float pa=uPlane.x/max(uPlane.y,1.),ia=uImg.x/max(uImg.y,1.);vec2 c=uv;' +
      'if(pa>ia){float s=ia/pa;c.y=1.-(1.-uv.y)*s;}else{float s=pa/ia;c.x=.5+(uv.x-.5)*s;}return clamp(c,.001,.999);}';
    var ROUND_GLSL = 'float roundMask(vec2 uv){vec2 p=(uv-.5)*uPlane;vec2 b=uPlane*.5-vec2(uRadius);vec2 d=abs(p)-b;' +
      'return length(max(d,0.))+min(max(d.x,d.y),0.)-uRadius;}';
    var uShared = {
      tMap: { value: null }, tFluid: { value: null }, uRes: { value: resUniform },
      uPlane: { value: new THREE.Vector2(1, 1) }, uImg: { value: new THREE.Vector2(520, 607) },
      uRadius: { value: 18 }, uAlpha: { value: 0 }, uHas: { value: 0 }, uTime: { value: 0 },
      uDpr: { value: DPR }, uPig: PIG, uSw: { value: swCol }
    };
    var pMat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: [
        'precision highp float;varying vec2 vUv;',
        'uniform sampler2D tMap,tFluid;uniform vec2 uRes,uPlane,uImg;uniform float uRadius,uAlpha,uHas,uPig;uniform vec3 uSw;',
        COVER_GLSL, ROUND_GLSL,
        'void main(){',
        ' if(uHas<.5||uAlpha<=.002)discard;',
        ' float edgeX=smoothstep(0.,.22,vUv.x)*smoothstep(0.,.22,1.-vUv.x);',
        ' float edgeY=smoothstep(0.,.26,vUv.y)*smoothstep(0.,.18,1.-vUv.y);',
        ' float oval=1.-smoothstep(.28,.49,length((vUv-vec2(.5,.52))*vec2(1.02,1.02)));',
        ' float mask=edgeX*edgeY*oval;if(mask<=.002)discard;',
        // Keep pigment pass full-coverage so swirling inside an erased hole keeps glowing orange.
        ' if(uPig>.5){gl_FragColor=vec4(uSw,mask*uAlpha);return;}',
        ' vec2 suv=gl_FragCoord.xy/uRes;vec4 fl=texture2D(tFluid,suv);',
        ' float hole=smoothstep(.14,.42,fl.z);',
        ' float al=mask*uAlpha*(1.-hole);if(al<=.002)discard;',
        ' vec2 uv=coverUV(vUv+fl.xy*.018);',
        ' vec3 col=texture2D(tMap,uv).rgb;',
        ' float vig=smoothstep(.38,0.,vUv.y)*.35;col=mix(col,vec3(.047,.055,.067),vig);',
        ' gl_FragColor=vec4(col,al);',
        '}'
      ].join('\n'),
      uniforms: uShared, transparent: true, depthTest: false, depthWrite: false
    });
    var mesh = new THREE.Mesh(unit, pMat);
    mesh.renderOrder = 1; mesh.visible = false; mesh.frustumCulled = false;
    scene.add(mesh);

    var G = touch ? 6000 : 14000;
    var gw = Math.round(Math.sqrt(G * 0.857)), gh = Math.ceil(G / gw); G = gw * gh;
    var pos = new Float32Array(G * 3), aUV = new Float32Array(G * 2), aSeed = new Float32Array(G * 4);
    for (var i = 0; i < G; i++) {
      var u = ((i % gw) + Math.random()) / gw, v = (Math.floor(i / gw) + Math.random()) / gh;
      pos[i * 3] = u - 0.5; pos[i * 3 + 1] = v - 0.5; pos[i * 3 + 2] = 0;
      aUV[i * 2] = u; aUV[i * 2 + 1] = v;
      aSeed[i * 4] = Math.random(); aSeed[i * 4 + 1] = Math.random();
      aSeed[i * 4 + 2] = Math.random(); aSeed[i * 4 + 3] = Math.random();
    }
    var gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gGeo.setAttribute('aUV', new THREE.BufferAttribute(aUV, 2));
    gGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
    var gMat = new THREE.ShaderMaterial({
      vertexShader: [
        'precision highp float;attribute vec2 aUV;attribute vec4 aSeed;',
        'uniform sampler2D tMap,tFluid;uniform vec2 uPlane,uImg;uniform float uRadius,uAlpha,uHas,uTime,uDpr;uniform vec3 uSw;',
        'varying vec4 vC;varying float vSoft;',
        COVER_GLSL, ROUND_GLSL,
        'void hide(){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vC=vec4(0.);vSoft=0.;}',
        'void main(){',
        ' if(uHas<.5||uAlpha<=.004||roundMask(aUV)>0.){hide();return;}',
        ' vec4 hc=projectionMatrix*modelViewMatrix*vec4(position,1.);',
        ' vec2 hs=hc.xy/hc.w*.5+.5;',
        ' vec4 fl=texture2D(tFluid,hs);',
        ' float hole=smoothstep(.14,.42,fl.z);',
        ' if(hole<.004){hide();return;}',
        ' float r1=aSeed.x,r2=aSeed.y,r3=aSeed.z,r4=aSeed.w;',
        ' float ang=r1*6.28318+uTime*(.55+.9*r3);',
        ' vec2 drift=vec2(cos(ang),sin(ang))*(.016+.095*r2)*hole;',
        ' drift+=vec2((r1-.5)*.08,.045+.11*r3)*hole+fl.xy*.55;',
        ' vec3 p=position+vec3(drift,0.);',
        ' vec3 tc=texture2D(tMap,coverUV(aUV)).rgb;',
        ' vec3 ember=mix(uSw,vec3(1.,.90,.74),r4*r4*.65);',
        ' float warm=smoothstep(.64,.96,r4);',
        ' vec3 col=mix(tc,ember,warm*.72);',
        ' float alpha=hole*uAlpha*(.42+.58*r3)*mix(1.,.88,warm);',
        ' float gx=smoothstep(0.,.18,aUV.x)*smoothstep(0.,.18,1.-aUV.x);',
        ' float gy=smoothstep(0.,.26,aUV.y)*smoothstep(0.,.14,1.-aUV.y);',
        ' float gov=1.-smoothstep(.30,.50,length((aUV-vec2(.5,.52))*vec2(1.02,1.02)));',
        ' alpha*=gx*gy*gov;',
        ' float size=(1.05+1.9*r4+1.25*hole*r3)*uDpr;',
        ' gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);',
        ' gl_PointSize=clamp(size,1.,6.);',
        ' vC=vec4(col,alpha);vSoft=mix(.25,.65,r2);',
        '}'
      ].join('\n'),
      fragmentShader: 'precision highp float;uniform float uPig;varying vec4 vC;varying float vSoft;' +
        'void main(){if(vC.a<=.003||uPig>.5)discard;float d=length(gl_PointCoord-.5);float m=1.-smoothstep(mix(.28,.02,vSoft),.5,d);gl_FragColor=vec4(vC.rgb,vC.a*m);}',
      uniforms: uShared, transparent: true, depthTest: false, depthWrite: false
    });
    var grains = new THREE.Points(gGeo, gMat);
    grains.renderOrder = 3; grains.visible = false; grains.frustumCulled = false;
    scene.add(grains);

    var copy = new Image();
    copy.crossOrigin = 'anonymous';
    copy.onload = function () {
      var tex = new THREE.Texture(copy);
      tex.colorSpace = THREE.NoColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      if (renderer.initTexture) renderer.initTexture(tex);
      uShared.tMap.value = tex;
      uShared.uImg.value.set(copy.naturalWidth || 520, copy.naturalHeight || 607);
      uShared.uHas.value = 1;
      aboutPhoto.loaded = true;
    };
    copy.src = aboutPhotoImg.getAttribute('src');

    aboutPhoto = {
      el: aboutPhotoEl, mesh: mesh, grains: grains, uniforms: uShared,
      swatch: swHex, loaded: false, top: 0, left: 0, w: 0, h: 0, lx: 0, ly: 0
    };
  })();

  var INK = new THREE.Color(0x17140f);
  if (PAL) INK.setStyle(PAL.ink, THREE.LinearSRGBColorSpace);
  var HEAD_INK = PAL && PAL.dark ? new THREE.Color().setStyle('#aaff00', THREE.LinearSRGBColorSpace) : INK;
  var ACCENT = new THREE.Color(PC.accent.x, PC.accent.y, PC.accent.z);
  Array.prototype.forEach.call(document.querySelectorAll('.display'), function (el, idx) {
    var m = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: TEXT_FS, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: null }, tFluid: { value: null }, uRes: { value: resUniform }, uColor: { value: el.classList.contains('num') ? ACCENT : el.matches('.work-head .display') ? INK : HEAD_INK },   // v12: the numbers in Recognition are set in the ember's colour
        uAlpha: { value: 0 }, uSmear: { value: 0.45 }, uSeed: { value: idx * 1.7 }, uPig: PIG, uPlaneH: { value: 100 }, uPlaneW: { value: 300 }, uQuick: { value: 0 }, uGr: { value: new THREE.Vector4(0, 0, 0, 1) },
        tDye: { value: null }, uTr: { value: new THREE.Vector4(0, 0, 20, 0.16) }, uLn: { value: (function () { var a = []; for (var i = 0; i < 12; i++) a.push(new THREE.Vector4()); return a; })() }, uLm: { value: new THREE.Vector3(1, 0, 1) },
        uTint: { value: new THREE.Color(0.6, 0.575, 0.54) }, uTintK: { value: 0 }, uGlow: { value: ACCENT }, uGlowK: { value: 0 }, uDyeK: { value: 0 }, uRise: { value: 0 }, uBias: { value: new THREE.Vector2() }, uHandOff: { value: new THREE.Vector2() }, uEntry: { value: new THREE.Vector2(-1,0) },uSign:{value:2} }
    });
    var mesh = new THREE.Mesh(unit, m); mesh.renderOrder = 2; scene.add(mesh);
    items.push({ kind: 'text', el: el, mesh: mesh, mat: m, canvas: document.createElement('canvas'), alpha: 0, shown: false, ai: el.classList.contains('aname') ? +el.getAttribute('data-i') : undefined, top: 0, left: 0, w: 1, h: 1, ember: el.hasAttribute('data-ember'), delay: +(el.getAttribute('data-delay') || 0), footer: !!el.closest('footer') });
  });

  var STRETCH = [[50, 'ultra-condensed'], [62.5, 'extra-condensed'], [75, 'condensed'], [87.5, 'semi-condensed'], [100, 'normal'], [112.5, 'semi-expanded'], [125, 'expanded'], [150, 'extra-expanded'], [200, 'ultra-expanded']];
  function stretchKw(s) { var p = parseFloat(s); if (isNaN(p)) return s || 'normal'; var b = STRETCH[0]; STRETCH.forEach(function (m) { if (Math.abs(m[0] - p) < Math.abs(b[0] - p)) b = m; }); return b[1]; }
  var ember = { x: -999, y: -999, r: 4, on: 0, heat: 0, cool: 0, footT: 0 };

  function drawText(it) {
    var el = it.el, cs = getComputedStyle(el);
    var fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight);
    if (isNaN(lh)) lh = fs * 1.1;
    var kw = stretchKw(cs.fontStretch);
    var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + kw + ' ' + fs + 'px ' + cs.fontFamily;
    var c = it.canvas, ctx = c.getContext('2d');
    function setup() {
      ctx.font = font;
      if ('fontStretch' in ctx) ctx.fontStretch = kw;
      if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    }
    setup();
    var raw = '', ind = {}, pi = 0, lind = [];
    (function walk(node) {
      Array.prototype.forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) raw += n.textContent;
        else if (n.nodeName === 'BR') { if (getComputedStyle(n).display === 'none') raw += ' '; else { raw += '\n'; pi++; } }
        else { if (n.classList && n.classList.contains('st2')) ind[pi] = parseFloat(getComputedStyle(n).marginLeft) || 0; walk(n); }   // a line that steps in
      });
    })(el);
    var lines = [];
    raw.split('\n').forEach(function (para, pk) {
      var words = para.split(/[ \t\r\n]+/).filter(Boolean);   // ordinary spaces only: a non-breaking space has to hold its two words together here as well
      if (!words.length) return;
      function wrap(maxW) {
        var out = [], line = '';
        words.forEach(function (wd) { var test = line ? line + ' ' + wd : wd; if (line && ctx.measureText(test).width > maxW) { out.push(line); line = wd; } else line = test; });
        out.push(line); return out;
      }
      // balance: the narrowest measure that keeps the same number of lines, so no word is left alone
      var lim = it.w * 1.01 + 2, ls = wrap(lim);
      if (ls.length > 1) { var lo = lim * 0.4, hi = lim; for (var bk = 0; bk < 12; bk++) { var mid = (lo + hi) / 2; if (wrap(mid).length > ls.length) lo = mid; else hi = mid; } ls = wrap(hi); }
      ls.forEach(function () { lind.push(ind[pk] || 0); });
      lines = lines.concat(ls);
    });
    var mt = ctx.measureText('Hxgy');
    var asc = mt.fontBoundingBoxAscent || fs * 0.93, desc = mt.fontBoundingBoxDescent || fs * 0.25;
    var padX = Math.ceil(fs * 0.3), padY = Math.ceil(fs * (T1 === 1 && el.closest('.hero-title') ? 0.95 : 0.3));   // v10 exhale: room above a hero line for its smoke
    var cw = Math.ceil((it.w + padX * 2) * DPR), ch = Math.ceil((lines.length * lh + padY * 2) * DPR);
    c.width = cw; c.height = ch;
    ctx = c.getContext('2d'); setup();
    ctx.clearRect(0, 0, cw, ch); ctx.scale(DPR, DPR);
    ctx.fillStyle = '#000'; ctx.textBaseline = 'alphabetic';
    var align = cs.textAlign;
    ctx.textAlign = align === 'center' ? 'center' : (align === 'right' || align === 'end') ? 'right' : 'left';
    var x = align === 'center' ? padX + it.w / 2 : (align === 'right' || align === 'end') ? padX + it.w : padX;
    var base = 0;
    it.lines = []; it.lh = lh; it.padY = padY; it.baseOff = (lh - (asc + desc)) / 2 + asc;   // v10: where each line sits, for the read and fill transitions
    for (var i = 0; i < lines.length; i++) {
      base = padY + i * lh + (lh - (asc + desc)) / 2 + asc;
      // The moving ember paints the stop. Keep its width but leave no square glyph behind.
      var chapterStop=el.matches('#now-title,#experience-title,.approach h2,.rec .display,footer .f3');
      var liveStop = it.ember && i === lines.length - 1 && (chapterStop || HERO && el.classList.contains('l3'));
      var stopShift = liveStop && align==='center' ? ctx.measureText('.').width/2 : 0;
      ctx.fillText(liveStop ? lines[i].slice(0,-1) : lines[i], x + lind[i] - stopShift, base);
      it.lines.push({ x: x + lind[i], w: ctx.measureText(lines[i]).width, top: padY + i * lh, base: base });
    }
    if (it.ember && lines.length) {
      // the full stop is the ember: find exactly where it was drawn
      var last = lines[lines.length - 1];
      var before = ctx.measureText(last.slice(0, -1)).width;
      ctx.save();ctx.textAlign='left';
      var dm = ctx.measureText('.');
      ctx.restore();
      var x0 = (x - ctx.measureText(last).width * (ctx.textAlign==='center'?.5:ctx.textAlign==='left'?0:1)) + before;
      it.emberX = x0 + (dm.actualBoundingBoxRight - dm.actualBoundingBoxLeft) / 2;
      it.emberY = base - (dm.actualBoundingBoxAscent - dm.actualBoundingBoxDescent) / 2;
      it.emberR = Math.max(2, (dm.actualBoundingBoxRight + dm.actualBoundingBoxLeft) / 2);
    }
    if (it.mat.uniforms.tMap.value) it.mat.uniforms.tMap.value.dispose();
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    it.mat.uniforms.tMap.value = tex;
    it.planeW = cw / DPR; it.planeH = ch / DPR; it.offX = -padX; it.offY = -padY; it.ver = (it.ver || 0) + 1;
  }

  // ---------- 5. composite: ground, cast shadow, page, ember, smoke ----------
  var compMat = mat([NOISE,
    'uniform sampler2D tHero;uniform float uHero,uCloseUp;',
    'uniform sampler2D tContent,tDye,tGround,tDust;uniform vec2 uRes,uLight;uniform float uDpr,uScroll,uTime,uTile,uPrime,uWet,uShadowK,uOpacity,uAspect,uRelief,uFog;uniform vec2 uFogY;',
    'uniform vec4 uEmber,uEmber2;uniform float uHeat,uAsh;uniform vec4 uCopy[10];uniform vec4 uFrames[3];uniform vec3 uPaper,uRaw,uThin,uHotA,uHotB,uHotC,uGlowM,uGlowA,uHalo;',
    'float inFrames(vec2 p){float m=0.;for(int i=0;i<3;i++){vec4 r=uFrames[i];if(r.z<=r.x)continue;vec2 d=max(max(r.xy-p,p-r.zw),0.);m=max(m,1.-smoothstep(0.,8.,length(d)));}return m;}',
    // body copy keeps its legibility: smoke thins out over text blocks
    'float copyMask(vec2 p){float m=0.;for(int i=0;i<10;i++){vec4 r=uCopy[i];if(r.z<=r.x)continue;vec2 d=max(max(r.xy-p,p-r.zw),0.);m=max(m,1.-smoothstep(0.,70.,length(d)));}return m;}',
    'vec3 emberShade(vec3 col,vec2 ed,float rad,float on,float heat,float mask){',
    ' float r=length(ed)/rad;',
    ' float fl=.75+.25*vnoise(vec2(uTime*3.1,rad))+.15*vnoise(vec2(uTime*11.,4.+rad));',
    ' float h=on*fl*(.8+heat*.6);',
    ' float crack=vnoise(ed/rad*2.2+uTime*.4);',
    ' vec3 hot=mix(uHotA,uHotB,clamp(h*(.55+.6*crack)*(1.-r*.45),0.,1.));',
    ' hot=mix(hot,uHotC,smoothstep(.75,1.,h*crack)*(1.-r)*.6);',
    ' col=mix(col,hot,mask*on);',
    ' float halo=exp(-r*r/9.)*h;',
    ' return col*mix(vec3(1.),uHalo,halo*.55);',
    '}',
    'void main(){',
    ' vec2 suv=gl_FragCoord.xy/uRes;',
    ' vec2 sp=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;',
    // ground: gesso under a raking light from the upper left
    ' vec2 w=(sp+vec2(0.,uScroll))/uTile;float e=1.2/uTile;',
    ' vec4 g=texture2D(tGround,w);float gx=texture2D(tGround,w+vec2(e,0.)).r,gy=texture2D(tGround,w+vec2(0.,e)).r;',
    // priming: the coat takes all over the panel at once, sooner where the board is thirsty, and dries from wet to matt.
    // No edge and no direction, the same way the pictures and the type arrive.
    // Five thin coats, each brushed at right angles to the one before, the way the ground itself is built.
    // A coat does not sweep across: it takes all over the panel at once, in streaks along its bristles, and each
    // one covers a little more than half of what is still bare. Fresh paint is wet, then it goes matt.
    ' float primed=1.,wet=0.;',
    ' if(uPrime<1.24){float bare=1.;float c=uPrime*5.;vec2 q=sp*uDpr/uRes.y;',
    '  for(int k=0;k<5;k++){float fk=float(k);float pk=clamp(c-fk,0.,1.);if(pk<=0.)break;',
    '   vec2 along=mod(fk,2.)<.5?vec2(q.x*1.6,q.y*74.):vec2(q.x*74.,q.y*1.6);',
    '   float fld=vnoise(along+fk*17.3)*.62+vnoise(along*vec2(2.3,2.3)+fk*5.1)*.2+fbm(q*2.1+fk*3.7)*.3-.06;',
    '   float cov=smoothstep(fld-.17,fld+.17,pk*1.34-.14)*.5;',
    '   bare*=1.-cov;wet=max(wet*.6,cov*(1.-smoothstep(.55,1.,pk))*1.6);}',
    '  primed=1.-bare;primed=mix(primed,1.,smoothstep(1.,1.22,uPrime));wet*=uWet;}',
    ' float amp=uRelief+wet*6.4;',
    ' vec3 n=normalize(vec3(-(gx-g.r)*amp,(gy-g.r)*amp,1.));',
    ' vec3 L=normalize(vec3(-.62,.5,.42));',
    ' float diff=dot(n,L)-dot(vec3(0.,0.,1.),L);',
    ' vec3 ground=uPaper*(1.+diff*.5+(g.a-.5)*.022+(g.g-.5)*.01)-g.b*.04;',
    ' ground+=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),40.)*wet*.25;',
    ' vec3 raw=uRaw*(1.+(g.g-.5)*.05+(g.a-.5)*.04);',
    ' ground=mix(raw,ground,primed);',
    ' ground*=1.+.03*(1.-length((suv-vec2(.12,.95))*vec2(uAspect,1.))*.6);',
    // smoke casts a soft shadow on the board: short offset, wide blur, so a wisp never gets a twin
    ' vec2 toL=uLight;',
    ' vec4 sdv=(texture2D(tDye,suv+toL*.01)+texture2D(tDye,suv+toL*.016+vec2(.004,0.))+texture2D(tDye,suv+toL*.016-vec2(.004,0.))+texture2D(tDye,suv+toL*.022))*.25;',
    ' vec3 sa=sdv.rgb/max(sdv.a,.004);float sck=smoothstep(.06,.25,max(max(sa.r,sa.g),sa.b)-min(min(sa.r,sa.g),sa.b));',
    ' float sden=1.-exp(-sdv.a*1.3);float shade=1.-.2*sden*(1.-sck);',
    // coloured smoke throws a shadow of its own colour, never a grey one
    ' vec3 shv=vec3(shade)*mix(vec3(1.),sa*.45+.55,sck*sden*.5);',
    // and so does the pigment: a pile sits on the paper, a handful in the air hangs a little above it.
    // Its shadow carries the pigment's colour too, or a cloud of cadmium over its own grey shadow looks dirty.
    ' vec4 d4=texture2D(tDust,suv+toL*.008)*.3+texture2D(tDust,suv+toL*.015+vec2(.004,0.))*.24+texture2D(tDust,suv+toL*.015-vec2(.004,0.))*.24+texture2D(tDust,suv+toL*.024)*.22;',
    ' vec3 dtint=mix(vec3(.5,.46,.41),clamp(d4.rgb/max(d4.a,.002),0.,1.),.55);',
    ' shv*=mix(vec3(1.),dtint,.34*smoothstep(.01,.7,d4.a));',
    ' vec4 c=texture2D(tContent,suv);',
    // the smoke: worked out once, then laid down twice, fully behind the type and the frames, and only as a veil in front
    ' vec4 dy=texture2D(tDye,suv);',
    ' vec2 bt=vec2(1.6/uRes.x,1.6/uRes.y)*uDpr;',
    ' float den=(dy.a*2.+texture2D(tDye,suv+vec2(bt.x,0.)).a+texture2D(tDye,suv-vec2(bt.x,0.)).a+texture2D(tDye,suv+vec2(0.,bt.y)).a+texture2D(tDye,suv-vec2(0.,bt.y)).a)/6.;',
    ' vec3 alb=clamp(dy.rgb/max(dy.a,.004),0.,1.);',
    ' float acc=0.;for(int i=1;i<=7;i++){acc+=texture2D(tDye,suv+toL*float(i)*.0045).a;}',
    ' float lt=exp(-acc*uShadowK);',
    ' vec2 gd=vec2(texture2D(tDye,suv+vec2(.004*uRes.y/uRes.x,0.)).a-texture2D(tDye,suv-vec2(.004*uRes.y/uRes.x,0.)).a,texture2D(tDye,suv+vec2(0.,.004)).a-texture2D(tDye,suv-vec2(0.,.004)).a);',
    ' float rim=clamp(dot(-gd,normalize(toL*vec2(uRes.x/uRes.y,1.)))*2.2,0.,1.);',
    ' float thin=exp(-den*2.5);',
    ' float mx=max(max(alb.r,alb.g),alb.b);float ck=smoothstep(.06,.25,mx-min(min(alb.r,alb.g),alb.b));',
    // thin smoke goes blue, the side toward the window lifts, the far side falls into shadow
    ' vec3 lit=alb*mix(vec3(1.),uThin,thin*(1.-ck))*(.56+.5*lt+.14*rim*lt*(1.-ck));',
    ' vec3 hue=pow(alb,vec3(.8))*(.8+.32*lt);',
    ' float op=den>.0015?(1.-exp(-pow(den,1.25)*uOpacity))*(1.-copyMask(sp)*.4):0.;',
    ' op*=smoothstep(0.,.015,min(suv.x,1.-suv.x))*smoothstep(0.,.015,min(suv.y,1.-suv.y));',   // no smearing in from the screen edge
    ' if(uHero>0.){vec3 sky=texture2D(tHero,suv).rgb;',
    '   float quiet=.43*copyMask(sp)*(1.-smoothstep(.05,.27,uScroll*uDpr/uRes.y));',
    '   vec3 shelter=dot(ground,vec3(.3,.59,.11))<.5?min(ground,sky):max(ground,sky);',
    '   ground=mix(ground,mix(sky,shelter,quiet),uHero);}',
    ' vec3 back=ground*shv;',
    ' if(op>0.){float bl=dot(back,vec3(.299,.587,.114));back=mix(mix(back,lit,op),back*mix(vec3(1.),hue,op),ck*.8*smoothstep(.25,.6,bl));}',
    ' vec3 col=c.rgb+back*(1.-c.a);',
    ' float inF=inFrames(sp)*c.a;',
    ' col=mix(col,col*shv,inF*.85);',                                                                // the smoke's shadow falls on a picture as well as on the paper
    ' if(op>0.){float fo=op*mix(.32,.5,inF)*c.a;float fl=dot(col,vec3(.299,.587,.114));col=mix(mix(col,lit,fo),col*mix(vec3(1.),hue,fo),ck*.8*smoothstep(.25,.6,fl));}',
    // the ember: a full stop that is actually burning. hot core, a cooler rim, heat in the air around it
    ' if(uEmber.w>0.){vec2 ed=sp-uEmber.xy;float r=length(ed)/uEmber.z;float gm=max(smoothstep(1.45,1.05,r)*smoothstep(.15,.5,c.a),smoothstep(1.12,.85,r));',
    '  vec3 hot=emberShade(col,ed,uEmber.z*1.08,uEmber.w*(1.-uAsh),uHeat,gm);',
    '  float glow=exp(-r*r/7.)*uEmber.w*(1.-uAsh)*(.85+.15*vnoise(vec2(uTime*6.,2.)));hot=mix(hot,hot*uGlowM+uGlowA,glow*.55);',
    '  vec3 ash=mix(vec3(.58,.55,.52),vec3(.78,.42,.25),.25*(.5+.5*sin(uTime*1.05)));',
    '  float gaze=uCloseUp*smoothstep(.69,.97,uScroll*uDpr/uRes.y)*(1.-smoothstep(1.95,2.1,uScroll*uDpr/uRes.y));',
    '  hot=mix(hot,mix(col,vec3(.84,.92,1.),exp(-r*r*.78)*uEmber.w),gaze);',
    '  col=mix(hot,mix(col,ash,gm),uAsh*uEmber.w);}',
    ' if(uEmber2.w>0.){vec2 ed=sp-uEmber2.xy;float r=length(ed)/uEmber2.z;col=emberShade(col,ed,uEmber2.z,uEmber2.w,0.,smoothstep(1.05,.75,r));float g2=exp(-r*r/7.)*uEmber2.w;col=mix(col,col*uGlowM+uGlowA,g2*.5);}',
    ' col=mix(col,ground,uFog*(1.-smoothstep(uFogY.x,uFogY.y,sp.y)));',   // under the header everything thins into the paper itself, lit and textured, so there is no band and no edge
    ' col+=(hash21(gl_FragCoord.xy+fract(uTime*7.3)*91.)-.5)*.018;',
    ' gl_FragColor=vec4(col,1.);',
    '}'].join('\n'),
    { tHero: { value: null }, uHero: { value: 0 }, uCloseUp: {value: 0}, tContent: { value: null }, tDye: { value: null }, tDust: { value: null }, tGround: { value: rtGround.texture }, uRes: { value: resUniform }, uLight: { value: new THREE.Vector2() }, uDpr: { value: DPR }, uScroll: { value: 0 }, uTime: { value: 0 },
      uTile: { value: TILE }, uPrime: { value: 0 }, uWet: { value: 1 }, uShadowK: { value: K('shadow', 0.3) }, uOpacity: { value: K('op', 1.85) }, uAspect: { value: 1 }, uRelief: { value: K('relief', 0.55) }, uEmber: { value: new THREE.Vector4() }, uEmber2: { value: new THREE.Vector4() }, uHeat: { value: 0 }, uAsh: { value: 0 }, uFog: { value: 0 }, uFogY: { value: new THREE.Vector2(62, 130) }, uCopy: { value: (function () { var a = []; for (var i = 0; i < 10; i++) a.push(new THREE.Vector4()); return a; })() },
      uFrames: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uPaper: { value: GROUND }, uRaw: { value: PC.raw }, uThin: { value: PC.thin }, uHotA: { value: PC.hotA }, uHotB: { value: PC.hotB }, uHotC: { value: PC.hotC }, uGlowM: { value: PC.glowM }, uGlowA: { value: PC.glowA }, uHalo: { value: PC.halo } });

  // ---------- layout ----------
  var pin=Studio.pin, travel=0, target = 0, cur = 0, prevCur = 0, speedSmooth = 0, locked = true, contentH = 0;
  var emberPage = [0, 0], footerPage = [0, 0];
  var windEl = document.getElementById('wind'), windRect = { top: 0, h: 0 }, copyRects = [], softRects = [], pinItem = null;
  var marks = { band: [0, 1], apprTop: 0, footTop: 0, pinTop: 0, pinLen: 0 };
  // the work chapter: pinned for (N + .5) steps of 1.1 screens. P runs from -.25 (the first site starts arriving while the
  // stage is still rising into place) to N + .25 (the last one has gone with the wind)
  var atelEl = document.getElementById('atelier'), stageEl = document.getElementById('a-stage'), frameEl = document.getElementById('a-frame');
  var aProj = Array.prototype.slice.call(document.querySelectorAll('.a-proj')), aIdx = Array.prototype.slice.call(document.querySelectorAll('.a-index span')), aBar = document.querySelector('.a-bar');
  var atel = { N: aProj.length, top: 0, len: 0, step: 1, lead: 0, frame: { x: 0, y: 0, w: 1, h: 1 }, info: [0, 0, 0, 0], P: -9, pin: 0, on: -2, hold: null };
  var gallery = WORLD === 'orbit' ? SfumoStory.gallery(stageEl, aProj, function (i) {
    locked=false;
    var duration=610+Math.min(4,Math.abs(i-atel.on))*205;
    guiding={at:performance.now(),stops:[[0,travel],[duration,__atP(i+.47)]]};
  }) : null;
  var workPath = document.querySelector('.work-path');
  var lastPathOpacity = -1;
  var uSoft = (function () { var a = []; for (var i = 0; i < 6; i++) a.push(new THREE.Vector4()); return a; })();
  // the box of the words themselves. A grid item's own box stretches to its row, which would mask half the rail.
  function textRect(el) { var rg = document.createRange(); rg.selectNodeContents(el); var r = rg.getBoundingClientRect(); return r.width || r.height ? r : el.getBoundingClientRect(); }
  function pageRects(sel, pad) { return Array.prototype.filter.call(document.querySelectorAll(sel), function (el) { return !el.closest('.atelier'); }).map(function (el) { var r = textRect(el); return [r.left - pad, r.top - pad, r.right + pad, r.bottom + pad]; }); }

  function pushRects(list, arr, n) {
    var ci = 0;
    for (var q = 0; q < list.length && ci < n; q++) { var cr = list[q]; if (cr[3] - cur < 0 || cr[1] - cur > H) continue; arr[ci++].set(cr[0], cr[1] - cur, cr[2], cr[3] - cur); }
    for (; ci < n; ci++) arr[ci].set(0, 0, 0, 0);
  }
  // The footer repeats the hero's three lines at the hero's leading. "Bring" has a g and the hero has no descenders at all,
  // so the second line is slid along until its first letter (an a, no ascender) sits right under that g.
  var tuckCtx = document.createElement('canvas').getContext('2d');
  function tuck() {
    var f1 = document.querySelector('footer .f1'), f2 = document.querySelector('footer .f2'), f3 = document.querySelector('footer .f3'), end = f1.parentNode;
    var cs = getComputedStyle(f1), t1 = f1.textContent, gi = Math.max(t1.lastIndexOf('g'), t1.lastIndexOf('y'), t1.lastIndexOf('p'));
    tuckCtx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    if ('letterSpacing' in tuckCtx) tuckCtx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    function w(t) { return tuckCtx.measureText(t).width; }
    var fs = parseFloat(cs.fontSize), room = end.getBoundingClientRect().width;
    var m2 = gi < 0 ? fs * 0.7 : Math.max(0, w(t1.slice(0, gi)) + w(t1.charAt(gi)) / 2 - w(f2.textContent.charAt(0)) / 2);
    m2 = Math.min(m2, Math.max(0, room - w(f2.textContent)));
    var m3 = Math.min(Math.max(W * 0.333, m2 + fs * 0.5), Math.max(0, room - w(f3.textContent) - fs * 0.12));
    end.style.setProperty('--f2', m2.toFixed(1) + 'px'); end.style.setProperty('--f3', m3.toFixed(1) + 'px');
  }
  function measure() {
    var inWork = gallery && atel.len > 0 && cur >= atel.top && cur <= atel.top+atel.len;
    var workFraction = inWork ? (cur-atel.top)/H : 0;
    W = window.innerWidth; H = window.innerHeight;
    tuck();
    renderer.setSize(W, H, false);
    resUniform.set(W * DPR, H * DPR);
    camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2; camera.updateProjectionMatrix();
    if (rtContent) rtContent.dispose(), rtPigment.dispose(), rtDust.dispose();
    rtContent = rt(Math.round(W * DPR), Math.round(H * DPR), { byte: true });
    rtPigment = rt(Math.round(W / 2), Math.round(H / 2), { byte: true });
    rtDust = rt(Math.round(W / 3), Math.round(H / 3), { byte: true });
    var oldW = sim ? sim.sw : 0, oldH = sim ? sim.sh : 0, s = simSize(SIM_BASE);
    if (!sim || s[0] !== oldW || s[1] !== oldH) buildSim();
    smearMat.uniforms.uAspect.value = W / H;
    compMat.uniforms.uAspect.value = W / H;
    compMat.uniforms.uLight.value.set(-0.7071 * H / W, 0.7071);   // toward the light (upper left), in uv
    if (W < 900) compMat.uniforms.uFogY.value.set(76, 144); else compMat.uniforms.uFogY.value.set(62, 130);   // the same two numbers as --f0 and --f1 on #stage
    scroller.style.transform = 'translate3d(0,0,0)';
    Studio.resetLayout();
    if (aboutPhoto) aboutPhoto.el.style.translate = 'none';
    document.querySelector('.reading').style.translate = 'none';
    document.querySelector('.sketch-copy').style.translate = 'none';
    stageEl.style.transform = 'translate3d(0,0,0)';
    atel.step = H * 1.1; atel.lead = H * 0.4;
    atel.len = gallery ? H * atel.N : (atel.N + 0.5) * atel.step - atel.lead;
    atelEl.style.height = (H + atel.len) + 'px';
    var ar = atelEl.getBoundingClientRect(), fr0 = frameEl.getBoundingClientRect(), ir = aProj[0].querySelector('.a-info').getBoundingClientRect();
    atel.top = ar.top; atel.frame = { x: fr0.left, y: fr0.top, w: fr0.width, h: fr0.height }; atel.info = [ir.left - 6, ir.top - 6, ir.right + 6, ir.bottom + 6];
    if (gallery) gallery.measure();
    items.forEach(function (it) {
      var r = it.el.getBoundingClientRect();
      it.top = r.top; it.left = r.left; it.w = r.width; it.h = r.height;
      if (it.kind === 'text') drawText(it);
    });
    var wb = windEl.getBoundingClientRect(); windRect.top = wb.top; windRect.h = wb.height;
    if (aboutPhoto) {
      var apr = aboutPhoto.el.getBoundingClientRect();
      aboutPhoto.top = apr.top; aboutPhoto.left = apr.left; aboutPhoto.w = apr.width; aboutPhoto.h = apr.height;
      aboutPhoto.uniforms.uPlane.value.set(Math.max(1, apr.width), Math.max(1, apr.height));
      aboutPhoto.uniforms.uRadius.value = Math.min(18, apr.width * 0.5, apr.height * 0.5);
    }
    copyRects = pageRects('.hero-intro,.body,.services,.studies,.meta,.ptype,.fmeta,.fine,.label,#wind-line,.scalewrap,.mail,.coats,.social,.avail,.current-work,.rec-list', 6);
    softRects = pageRects('.hero-title .hl,.statement .display,.work-head .display,.approach .display,.xp .display,#now .display,.rec .display,#wind-force,footer .f1,footer .f2', 0);   // headlines: loose dust thins here too. On a phone that includes the hero, where there is no room to go round it
    // Keep the stroke between the baseline of the caption and the slider.
    marks.band = [document.getElementById('wind-line').getBoundingClientRect().bottom+14,
                  document.querySelector('.scalewrap').getBoundingClientRect().top];
    marks.apprTop = document.querySelector('.approach').getBoundingClientRect().top;
    marks.footTop = document.querySelector('footer').getBoundingClientRect().top;
    var gb=gaugeEl.getBoundingClientRect(), rule=gaugeEl.parentNode.getBoundingClientRect();
    gauge.start=rule.left; gauge.width=rule.width;
    gauge.x=gb.left+gb.width/2; gauge.y=gb.top+gb.height/2; gauge.r=gb.width/2;
    var fi = items.filter(function (it) { return it.ember && it.footer; })[0], hi = items.filter(function (it) { return it.ember && !it.footer; })[0];
    if (hi && hi.emberX !== undefined) emberPage = [hi.left + hi.offX + hi.emberX, hi.top + hi.offY + hi.emberY];
    if (fi && fi.emberX !== undefined) footerPage = [fi.left + fi.offX + fi.emberX, fi.top + fi.offY + fi.emberY];
    var inEdition=pin.editionLength>0 && travel>=pin.editionStart-.5 && travel<=pin.editionStart+pin.editionLength+.5;
    var editionFraction=pin.editionProgress;
    var held=pin.length>0 && travel>=pin.start-.5 && travel<=pin.start+pin.length+.5;
    var fraction=pin.progress;
    var inBio=pin.bioLength>0 && travel>=pin.bioStart-.5 && travel<=pin.bioStart+pin.bioLength+.5;
    var bioFraction=pin.bioProgress;
    var inIntro=pin.desk>0 && travel>pin.desk*.27 && travel<pin.desk+pin.turn+pin.desk*.65;
    var introRatio=travel/pin.desk;
    Studio.measure(W,H);
    contentH = scroller.getBoundingClientRect().height + pin.length + pin.turn + pin.bioLength + pin.editionLength;
    SfumoStory.measure(H, contentH);
    if (world && fontsIn) worldNames();
    if (sky) sky.measure(W,H,DPR);
    signature.measure(W,H,DPR,scroller.getBoundingClientRect().height-H);
    spacer.style.height = Math.max(contentH, H) + 'px';
    if(inWork){
      releaseGuide();
      target=travel=pin.physical(galleryY(workFraction));
      window.scrollTo(0,travel);
    } else if(inEdition){
      target=travel=pin.editionStart+editionFraction*pin.editionLength;
      window.scrollTo(0,travel);
    } else if(inBio){
      target=travel=pin.bioStart+bioFraction*pin.bioLength;
      window.scrollTo(0,travel);
    } else if(held||inIntro){
      target=travel=held ? pin.start+fraction*pin.length : pin.desk*introRatio;
      window.scrollTo(0,travel);
    }
    cur=pin.scene(travel);
    applyScroll(cur);
    if (STORY) storyMeasure();
  }
  function applyScroll(y) { scroller.style.transform = 'translate3d(0,' + (-y).toFixed(2) + 'px,0)'; }
  window.addEventListener('scroll', function () { if (!locked) target = window.scrollY || 0; }, { passive: true });
  var resizeT; window.addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(measure, 150); });
  onWind.push(function () { measure(); });

  // The arrows play the same path as native scroll, with room to read each stop.
  // Any manual navigation wins on the next frame.
  var guiding = null;
  var settleTimer, workGesture=false, fingerDown=false;
  function releaseGuide(){
    clearTimeout(settleTimer);
    workGesture=false;
    guiding=null;
  }
  ['wheel','pointerdown','touchstart','keydown','resize','pagehide'].forEach(function(event){
    window.addEventListener(event,releaseGuide,{passive:true,capture:true});
  });
  document.addEventListener('visibilitychange',releaseGuide);
  if (gallery) {
    // Leave vertical input native. Only finish a turn when a gesture
    // comes to rest in the gap between two readable captions.
    function finishTurn() {
      if(!workGesture || guiding || locked || fingerDown || html.classList.contains('reading-case')) return;
      workGesture=false;
      var note=pin.restAt(window.scrollY,forward);
      if(note!==undefined){
        guiding={at:performance.now(),stops:[[0,travel],[370,note]]};
        return;
      }
      var p=(window.scrollY-__atP(0))/H, i=Math.floor(p);
      if(i<0 || i>=atel.N)return;
      var local=p-i;
      if(local>=.24 && local<=.708)return;
      if(local>.708 && i===atel.N-1 && forward) {
        guiding={at:performance.now(),stops:[[0,travel],[930,__y('#wind')]]};
        return;
      }
      var dest=local>.708 ? i+1.34 : i+.34;
      if(!forward && i>0 && local<.24) dest=i-.4;
      if(!forward && local>.708) dest=i+.60;
      if(!forward && i===0 && local<.24) return;
      guiding={at:performance.now(),stops:[[0,travel],[340+Math.abs(dest-p)*560,__atP(dest)]]};
    }
    var forward=true, lastScroll=0;
    function scheduleTurn(){
      if(workGesture && !guiding){
        clearTimeout(settleTimer);
        settleTimer=setTimeout(finishTurn,290);
      }
    }
    window.addEventListener('wheel',function(e){if(!e.ctrlKey && e.deltaY) workGesture=true;},{passive:true});
    window.addEventListener('touchstart',function(){fingerDown=true;},{passive:true});
    window.addEventListener('touchmove',function(){workGesture=true;},{passive:true});
    ['touchend','touchcancel'].forEach(function(name){
      window.addEventListener(name,function(){fingerDown=false;scheduleTurn();},{passive:true});
    });
    window.addEventListener('keydown',function(e){
      if(!e.defaultPrevented && ['ArrowDown','ArrowUp','PageUp','PageDown',' '].includes(e.key))workGesture=true;
    });
    window.addEventListener('scroll',function(){
      forward=window.scrollY>=lastScroll;
      lastScroll=window.scrollY;
      scheduleTurn();
    },{passive:true});
  }
  function startGuide(toWork){
    locked=false;
    var from=travel, hold=__atP(.47);
    var stops=toWork ?
      [[0,from],[2700,pin.physical(2.31*H)],[4590,pin.physical(3.176*H)],[5550,pin.physical(3.32*H)],[7350,hold]] :
      [[0,from],[3150,pin.desk]];
    guiding={at:performance.now(),stops:stops};
  }
  function tickGuide(now){
    if(!guiding)return;
    var t=Math.max(0,now-guiding.at), stops=guiding.stops, i=1;
    while(i<stops.length-1 && t>stops[i][0])i++;
    var a=stops[i-1], b=stops[i], f=(t-a[0])/(b[0]-a[0]);
    f=Math.max(0,Math.min(1,f));
    // Continuous speed at the iris. Let the grain letters hang briefly before moving into Work.
    var w=f*f*(3-2*f), leave=i===2?.8:0, enter=i===1&&stops.length>2?.93:0;
    w+=leave*f*(1-f)*(1-f)-enter*f*f*(1-f);
    target=a[1]+(b[1]-a[1])*w;
    window.scrollTo({top:target,behavior:'instant'});
    if(t>=stops.at(-1)[0]){
      if(guiding.focus)guiding.focus.focus({preventScroll:true});
      releaseGuide();
    }
  }

  // anchor links scroll the virtual page
  Array.prototype.forEach.call(document.querySelectorAll('a[href^="#"]'), function (a) {
    a.addEventListener('click', function (e) {
      var t = document.querySelector(a.getAttribute('href')); if (!t) return;
      e.preventDefault();
      releaseGuide();
      if (a.classList.contains('turn-page')) {
        locked=false;
        guiding={at:performance.now(),stops:[[0,travel],[2750,pin.desk+pin.turn]],focus:e.detail===0?document.querySelector('.enter-eye'):null};
        return;
      }
      if (a.classList.contains('next-hero')||a.classList.contains('enter-eye')) {
        startGuide(a.classList.contains('enter-eye')); return;
      }
      scroller.style.transform = 'translate3d(0,0,0)';
      var y = t.getBoundingClientRect().top; applyScroll(cur);
      if (gallery && t.id === 'work' && a.closest('.nav')) y=galleryY(.47);
      else if (t.id === 'work') y=3.26*H;
      else if (t.id === 'atelier') y=galleryY(.47);
      else if (t.id === 'hello') y=pin.desk;
      else if (t.id === 'contact') y=contentH-H-pin.length-pin.turn-pin.bioLength-pin.editionLength;
      else if (!['wind','about','process','experience','now'].includes(t.id)) y-=60;
      y=pin.physical(y);
      if(t.id==='process'){
        guiding={at:performance.now(),stops:[[0,travel],[1380,y]]};
        if(e.detail===0) t.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      } else if (gallery && a.closest('.work-controls,.work-path')) {
        var bypass = t.id==='wind' && a.closest('.work-path');
        // Skip the unused stretch of the pin without winding through the other studies.
        var skipWork;
        if(t.id==='wind' && !bypass) {
          skipWork=atel.on;
          pin.jump(__atP(atel.N-1+.47));
        }
        var route = [[0,travel],[t.id==='atelier' ? 1300 : bypass ? 1460 : 1140,y]];
        guiding={at:performance.now(),stops:route,skipWork:skipWork,bypassFrom:bypass ? cur/H : 0};
      } else window.scrollTo({ top: Math.max(0,y), behavior: 'auto' });
      if (a.closest('.work-controls,.work-path') && e.detail===0) {
        var focus=t.id==='atelier'?document.querySelector('.palette button[aria-pressed=true]'):t;
        if (focus===t) t.tabIndex=-1;
        if (focus) focus.focus({preventScroll:true});
      }
    });
  });

  // ---------- pointer ----------
  var mouse = { x: -1000, y: -1000, px: -1000, py: -1000, has: false, sx: -1000, sy: -1000, typeMove: -Infinity };
  // Text only takes a fresh stroke. Crossing a letter while scrolling, or
  // a browser re-sending a stationary pointer, supplies no new ink.
  function clearStroke(){ mouse.typeMove=-Infinity; }
  function liftBrush(){ mouse.has=false; clearStroke(); cursorEl.style.opacity = 0; }
  function pmove(x, y, finger) {
    if (forceTouch) return;
    if (!mouse.has) { mouse.px = x; mouse.py = y; mouse.sx = x; mouse.sy = y; }
    if (!finger && mouse.has && (x !== mouse.x || y !== mouse.y)) mouse.typeMove=performance.now();
    mouse.has = true; mouse.x = x; mouse.y = y;
    usingTouch = !!finger;
    if (usingTouch) {
      cursorEl.style.display = 'none';
    } else {
      cursorEl.style.display = '';
      cursorEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      cursorEl.style.opacity = 1;
      if (timeSec !== undefined) lastMove = timeSec;
    }
  }
  window.addEventListener('scroll', clearStroke, { passive: true });
  ['pointerleave','pointercancel','mouseleave'].forEach(function(evt){document.addEventListener(evt,liftBrush);});
  window.addEventListener('blur',liftBrush);
  window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') pmove(e.clientX, e.clientY); }, { passive: true });
  window.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (t) pmove(t.clientX, t.clientY, true); }, { passive: true });
  window.addEventListener('touchend',liftBrush,{ passive: true });
  // Translate keyboard focus back to the document's real scroll coordinate.
  // Chrome restores the last focused button when its window regains focus.
  // Only a Tab move should take us back to that button's chapter.
  var tabStep=false;
  document.addEventListener('keydown',function(e){
    if(e.key!=='Tab')return;
    tabStep=true;
    setTimeout(function(){tabStep=false;},0);
  },true);
  scroller.addEventListener('focusin',function(e){
    if(!tabStep)return;
    var dest=e.target.closest('.a-index')?null:e.target.closest('section,footer');
    var r=e.target.getBoundingClientRect();
    if(r.top>65 && r.bottom<H-10)return;
    var goal=dest ? dest.getBoundingClientRect().top+cur : galleryY(Math.max(0,atel.on)+.47);
    if(e.target.closest('.work-path')) goal=3.26*H;
    else if(e.target.closest('.a-proj,.a-index,.work-controls'))goal=galleryY(Math.max(0,atel.on)+.47);
    else if(r.bottom>H+goal-cur-10)goal=cur+r.bottom-.8*H;
    releaseGuide();window.scrollTo(0,Math.max(0,pin.physical(goal)));
  });
  var overLink = false, lastMove = 0, lastLoad = -9;
  document.addEventListener('pointerover', function (e) {
    var link = e.target.closest && e.target.closest('a,button,#scale,#plate-dial,.a-index span');
    overLink = !!link;
    cursorEl.classList.toggle('nib', !!link && !!link.closest('.bar,.next-hero'));
    html.classList.toggle('native-hand', !!(link && link.closest('#now .text-study')));
  });
  document.documentElement.addEventListener('pointerleave', function () {
    html.classList.remove('native-hand');
  });

  // A native slider handles track clicks, touch, Home/End and focus.
  function previewWind() { PV={kmh:scale.valueAsNumber}; showWind(); }
  function restoreWind() {
    if(document.activeElement===resetWind)scale.focus({preventScroll:true});
    PV=null;
    showWind();
  }
  scale.addEventListener('input',previewWind);
  scale.addEventListener('keydown',function(e){
    if (e.key==='Escape') return restoreWind();
    if (!/^Arrow(Right|Left|Up|Down)$/.test(e.key))return;
    e.preventDefault();
    var dir=e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1;
    scale.value=scale.valueAsNumber+dir*(e.shiftKey?5:1);
    previewWind();
  });
  resetWind.addEventListener('click',restoreWind);
  resetWind.addEventListener('keydown',function(e){ if(e.key==='Escape') restoreWind(); });

  // Prepare project frames in the background to avoid stutter during the opening.
  var introDone = false, t0 = performance.now(), prime = 1.0, wet = 0, emberOn = 0;
  var coat = { list: items.filter(function (it) { return it.still; }), done: 0, busy: false, at: 0 };
  var puff = { it: null, t: 0 };
  function imagesReady() { var n = 0; items.forEach(function (it) { if (it.kind === 'media' && (it.loaded || it.failed)) n++; }); return n >= 2; }
  var heroTime = -1, entryTime = -1, openingSkip = 0.35;
  var introAt = 0;
  var stillsWarmed = false;
  function warmStills() {
    if (stillsWarmed) return;
    stillsWarmed = true;
    var schedule = window.requestIdleCallback
      ? function (fn, d) { setTimeout(function () { requestIdleCallback(fn, { timeout: 400 }); }, d); }   // one at a time, spaced out
      : function (fn, d) { setTimeout(fn, d); };
    coat.list.forEach(function (it, i) {
      schedule(function () {
        if (!it.stillReq && !it.loaded && it.renderNow) { try { it.renderNow(); } catch (e) {} }
        coat.done++;
      }, i * 400);
    });
  }
  function finishIntro() {
    if (introDone) return;
    introDone = true; introAt = timeSec;
    locked = false;
    html.classList.add('ready');
    setTimeout(function () {
      window.dispatchEvent(new Event('studio-ready'));
      if (!cur && location.hash === '#contact') window.__probe(contentH-H);
      else if (!cur && location.hash === '#wind') window.__probe(pin.physical(windRect.top));
      else if (!cur && location.hash === '#hello') window.__probe(pin.desk);
      else if (!cur && location.hash === '#portrait') window.__probe(pin.desk+pin.turn);
      else if (!cur && ['#about','#process','#experience','#now','#recognition'].includes(location.hash)) window.__probe(__y(location.hash));
      else if (!cur && gallery && (location.hash === '#atelier' || location.hash === '#work')) {
        window.__probe(location.hash === '#atelier' ? __atP(.47) : pin.physical(H*3.26));
      }
    }, 0);
  }
  pin.jump=window.__probe=function(y,direct){
    releaseGuide();locked=false;
    target=travel=y;
    cur=pin.scene(travel,direct);
    window.scrollTo({top:y,behavior:'instant'});
  };
  window.__intro = function () { prime = 1.2; finishIntro(); };
  window.__atP = function (p) { return pin.physical(galleryY(p)); };
  function galleryY(p) {
    if (gallery) return atel.top + p*H;
    return atel.top - atel.lead + (p + 0.25) * atel.step;
  };
  window.__y = function (sel) { return pin.physical(document.querySelector(sel).getBoundingClientRect().top + cur); };
  // for the demo recordings: a hand moving along a path, in page-relative screen coordinates
  window.__hand = function (pts, ms) { var t0 = performance.now(), n = pts.length - 1; (function go() { var k = Math.min(1, (performance.now() - t0) / ms) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i; window.dispatchEvent(new PointerEvent('pointermove', { clientX: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, clientY: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, pointerType: 'mouse' })); if (k < n) requestAnimationFrame(go); })(); };
  // frame cost in ms, GPU included (gl.finish on both sides), for tuning: await __cost(90)
  var costN = 0, costSum = 0, costCnt = 0, costDone = null, costT0 = 0, glRaw = renderer.getContext();
  window.__cost = function (n) { costSum = 0; costCnt = 0; costN = n || 90; return new Promise(function (r) { costDone = r; }); };
  window.__state = function () { return { marks: marks, atel: atel, footerPage: footerPage, emberPage: emberPage, W: W, H: H, sim: sim && [sim.sw, sim.sh, sim.dw, sim.dh], wind: WIND, ember: ember, cur: cur, travel: travel, contentH: contentH, story: STORY, spark: spark }; };

  // ---------- the pigment that paints the work ----------
  function hex3(h) { var c = new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace); return [c.r, c.g, c.b]; }
  var aSw = aProj.map(function (el) { return hex3(getComputedStyle(el).getPropertyValue('--sw').trim()); });
  var srcItems = aProj.map(function (el) { var f = el.querySelector('.a-src'); return items.filter(function (it) { return it.el === f; })[0]; });
  window.astraFrame = function(i){var it=srcItems[i];return it && it.loaded ? it.mat.uniforms.tMap.value.image : null;};
  var fr1 = frameEl.getBoundingClientRect();
  var pigment = window.SfumoPigment({ story: STORY > 0, THREE: THREE, scene: scene, unit: unit, pig: PIG, touch: touch, dpr: DPR, res: resUniform, swatches: aSw, aspect: fr1.width / Math.max(1, fr1.height) });
  pigment.points.material.uniforms.uGround.value.copy(GROUND);   // v12: grains far back fade into this palette's paper
  window.__pigment = pigment;
  if (WORLD && window.SfumoWorld) {
    world = window.SfumoWorld({ THREE: THREE, touch: touch, N: atel.N, mode: WORLD, scene: scene, pig: PIG, paper: GROUND, res: resUniform, dpr: DPR, ink: INK, swatches: aSw });
    window.__world = world;
  }
  function worldNames() { if (world && !gallery) world.setNames(aProj.map(function (p) { return p.querySelector('.aname'); })); }

  // ---------- v07 stories ----------
  // Story 1, ember. The hero's full stop is the only light on the page. When you scroll it leaves the sentence, drifts down
  // trailing its own thread of smoke, and lands on the full stop of the next sentence, which gathers out of the air as it
  // comes. It waits at the edge of the work while the wind takes each site, lights the gauge in the wind section, and goes
  // out on the last full stop of the page. Its position is worked out from the scroll alone, so it plays backwards too.
  var spark = { A: [], x: -9999, y: -9999, px: -9999, py: -9999, r: 4, land: -1, atGauge: false, atFoot: false, flare: 0, t: 0 };
  var storyText = {}, aboutLines=[];
  items.forEach(function (it) {
    if (it.kind !== 'text' || it.ai !== undefined) return;
    var e = it.el;
    if (e.matches('.hero-title .l3')) storyText.hero = it;
    else if (e.matches('.statement .display')) storyText.stmt = it;
    else if (e.matches('.work-head .display')) storyText.work = it;
    else if(e.matches('.approach .display')){
      aboutLines.push(it);
      if(!storyText.appr)storyText.appr=it;
    }
    else if (e.matches('.xp .display')) storyText.xp = it;
    else if (e.matches('#now .display')) storyText.now = it;
    else if (e.matches('.rec .display')) storyText.rec = it;
    else if (e.matches('footer .f3')) storyText.foot = it;
  });
  function stopOf(it) { return it && it.emberX !== undefined ? [it.left + it.offX + it.emberX, it.top + it.offY + it.emberY, it.emberR] : null; }
  function anchorAt(an, c) {
    if (an.k === 'stage' && wOut && wOut.anchor) {   // v12 world: the ember waits at the windward edge of the work in 3D
      var stC = atel.top - c + Math.max(0, Math.min(atel.len, c - atel.top)), stN = atel.top - cur + atel.pin;
      return [wOut.anchor[0], wOut.anchor[1] - stN + stC];
    }
    if (an.k === 'stage') {
      var pin = Math.max(0, Math.min(atel.len, c - atel.top));
      var Pc = (c - atel.top + atel.lead) / atel.step - 0.25, pr = Math.max(0, Math.min(1, (Pc + 0.25) / (atel.N + 0.5)));
      var sg = WIND.x < -0.15 ? -1 : 1, gap = Math.min(30, W * 0.02);
      var edge = [sg > 0 ? atel.frame.x - gap : atel.frame.x + atel.frame.w + gap, atel.frame.y - c + pin + atel.frame.h * (0.14 + 0.72 * pr)];
      if (T2 === 2) {   // v10 kiln: it lands on the vase and sets the frame alight from there, then goes back to the windward edge
        var kp = [atel.frame.x + TR.kiln[0] * atel.frame.w, atel.frame.y - c + pin + TR.kiln[1] * atel.frame.h], kb = Math.max(0, Math.min(1, (Pc - 0.16) / 0.3));
        kb = kb * kb * (3 - 2 * kb); return [kp[0] + (edge[0] - kp[0]) * kb, kp[1] + (edge[1] - kp[1]) * kb];
      }
      return edge;
    }
    if(an.it && an.it===storyText.appr){
      var f=Studio.data.bio,j=Math.min(1,Math.floor(f)),a0=stopOf(aboutLines[j]),a1=stopOf(aboutLines[j+1]);
      f-=j;
      return [a0[0]+(a1[0]-a0[0])*f,a0[1]+(a1[1]-a0[1])*f-c-Math.sin(f*Math.PI)*.046*H];
    }
    if(an.it && an.it===storyText.xp)return [an.x,an.y-c+Studio.data.cityMove];
    if(an.it && an.it===storyText.now){
      var z=Studio.data.zoom;
      return [W*.5+(an.x-W*.5)*z,H*.5+(an.y-c+Studio.data.deskMove-H*.5)*z];
    }
    if (an.k === 'gauge') return [gauge.x, gauge.y - c];
    if (an.k === 'read') return readAt(c);
    return [an.x, an.y - c];
  }
  function sparkMeasure() {
    var A = [];
    function page(it, k) { var st = stopOf(it); if (st) A.push({ k: k, it: it, x: st[0], y: st[1], r: st[2], a: st[1] - H * 0.7, b: st[1] - H * 0.3 }); }
    page(storyText.hero, 'hero'); if (A.length) A[0].a = -1e9;
    if (T1 === 2 && TR.read) { var rd = TR.read, s0 = stopOf(storyText.stmt); A.push({ k: 'read', it: storyText.stmt, r: s0 ? s0[2] : 4, a: rd.r0, b: rd.r1 + H * 0.16 }); }   // v10 fuse: the ember lands on the first word and reads the line
    else page(storyText.stmt, 'text');
    if (!sky) page(storyText.work, 'text');
    A.push({ k: 'stage', r: 3.4, a: atel.top - atel.lead, b: atel.top + atel.len });
    A.push({ k: 'gauge', r: gauge.r, a: gauge.y - H * 0.95, b: gauge.y - H * 0.2 });   // the gauge sits at the foot of its section: it is lit as soon as it shows
    page(storyText.appr, 'text');
    // Carry the very same ember to the end of the process title.
    var period=document.querySelector('.process-dot').getBoundingClientRect();
    var penY=period.top+cur+period.height*.5;
    var methodTop=document.getElementById('process').getBoundingClientRect().top+cur;
    A.push({k:'process',x:period.left+period.width*.5,y:penY,r:period.width*.5,
      a:Math.max(methodTop-.24*H,penY-.68*H),b:Math.max(methodTop+.08*H,penY-.27*H)});
    page(storyText.xp, 'text'); page(storyText.now, 'text');
    if(storyText.now && A.at(-1).it===storyText.now){
      // Travel between the two dates as the old cards leave.
      var cardsEnd=document.getElementById('now').getBoundingClientRect().top+cur;
      A.at(-2).b=cardsEnd-.86*H;
      A.at(-1).a=cardsEnd-.30*H;
    }
    page(storyText.rec, 'text'); page(storyText.foot, 'foot');
    A[A.length - 1].b = 1e9;
    // a flight needs room: at least a third of a screen of scroll between two landings
    for (var i = 0; i + 1 < A.length; i++) {
      var need = H * 0.36;
      if (A[i + 1].a - A[i].b < need) { var m = (A[i].b + A[i + 1].a) / 2; A[i].b = m - need / 2; A[i + 1].a = m + need / 2; }
    }
    spark.A = A;
  }
  function sparkUpdate(c, dt) {
    var A = spark.A, n = A.length; if (!n) return;
    var i = 0; while (i < n - 1 && c > A[i].b) i++;
    var x, y, r, land;
    if (i === 0 || c >= A[i].a) { var q = anchorAt(A[i], c); x = q[0]; y = q[1]; r = A[i].r; land = i; spark.t = 1; }
    else {
      var f = A[i - 1], g = A[i], t = Math.max(0, Math.min(1, (c - f.b) / Math.max(1, g.a - f.b)));
      var e = t * t * t * (t * (t * 6 - 15) + 10), arc = Math.sin(Math.PI * t), sg = WIND.x < -0.15 ? -1 : 1;
      var p0 = anchorAt(f, c), p1 = anchorAt(g, c);
      x = p0[0] + (p1[0] - p0[0]) * e + arc * W * 0.07 * sg + Math.sin(timeSec * 1.9) * 5 * arc;
      y = p0[1] + (p1[1] - p0[1]) * e - arc * H * 0.06;
      r = f.r + (g.r - f.r) * e; land = -1; spark.t = t;
    }
    if (T1 === 3 && drips && TR.run && TR.run.prog > 0 && A.length > 1 && A[1].it === storyText.stmt && c < A[1].a && (land === 0 || (land < 0 && i === 1))) {
      // v10 run: the ember rides the bead of the full stop's drip, then hops onto the Studio line's full stop
      var bd = drips.stopBead(TR.run.prog);
      if (bd) {
        if (TR.run.prog < 1) { x = bd[0]; y = bd[1] - c; }
        else { var hs = Math.max(0, Math.min(1, (c - TR.run.end) / Math.max(1, A[1].a - TR.run.end))), he = hs * hs * hs * (hs * (hs * 6 - 15) + 10), p2 = anchorAt(A[1], c);
          x = bd[0] + (p2[0] - bd[0]) * he + Math.sin(Math.PI * hs) * W * 0.02; y = bd[1] - c + (p2[1] - (bd[1] - c)) * he - Math.sin(Math.PI * hs) * H * 0.03; }
        r = (A[0].r || 4) * 0.9; land = -1; spark.t = 0.5;
      }
    }
    if (GUST) {   // the scroll is the wind, and it carries the ember: a hard scroll leaves it behind and downwind, a pause lets it settle back
      var sp = Math.max(-3, Math.min(3, speedSmooth)), gg = gustGain(c) * (land < 0 ? 1 : 0.45) * (land >= 0 && A[land].k === 'read' ? 0.2 : 1), sgw = WIND.x < -0.15 ? -1 : 1;
      var lx = Math.abs(sp) * W * 0.012 * gg * sgw, ly = sp * H * 0.03 * gg, k = 1 - Math.exp(-(dt || 0.016) * (Math.abs(sp) > 0.05 ? 5 : 3));
      spark.gx = (spark.gx || 0) + (lx - (spark.gx || 0)) * k; spark.gy = (spark.gy || 0) + (ly - (spark.gy || 0)) * k;
      x += spark.gx; y += spark.gy;
    }
    if (sky && sky.eye && c/H>.15 && c/H<3.73) {
      var eye=sky.eye.getFocus(W,H,c/H), take=THREE.MathUtils.smoothstep(c/H,.19,.76)*(1-THREE.MathUtils.smoothstep(c/H,3.49,3.73));
      x+=(eye.x-x)*take; y+=(eye.y-y)*take; r+=(eye.radius-r)*take;
      if(take>.4) land=1;
    }
    spark.px = spark.x; spark.py = spark.y; spark.x = x; spark.y = y; spark.r = r; spark.land = land;
    spark.atGauge = land >= 0 && A[land].k === 'gauge';
    spark.atFoot = land >= 0 && A[land].k === 'foot';
    // each sentence gathers out of the air as the ember comes down to it, and stays
    A.forEach(function (an) {
      if (an.k !== 'text' && an.k !== 'read') return;
      var was = an.it.storyA || 0, now = Math.max(0, Math.min(1, (c - (an.a - H * 0.34)) / (H * 0.34)));
      an.it.storyA = now;
      if (an.it!==storyText.stmt && was < 0.06 && now >= 0.06 && !puff.it && introDone) { puff.it = an.it; puff.t = 0; }   // and breathes out a little of its ink
    });
  }

  // Story 2, handful: the headlines are made of the same grains as the sites (story.js)
  var handful = false && window.SfumoTextGrains ? window.SfumoTextGrains({ THREE: THREE, scene: scene, dpr: DPR, touch: touch, pig: PIG, ink: INK, glsl: NOISE + '\n' + TFRONT }) : null;
  var grItems = handful ? items.filter(function (it) { return it.kind === 'text' && it.ai === undefined; }) : [];
  grItems.forEach(function (it, i) { it.gi = i; it.gr = [it.el.closest('.hero-title') ? 1 : 0, 0]; it.isHero = !!it.el.closest('.hero-title'); it.isFoot = !!it.el.closest('footer'); });
  function handfulUpdate() {
    var any = false;
    handful.rebuild(grItems, DPR);   // cheap unless a line was redrawn (the wind's name changes when you try a force)
    grItems.forEach(function (it) {
      var top = it.top - cur, mid = top + it.h / 2;
      var inP = it.isHero ? 1 : Math.max(0, Math.min(1, (H * 0.96 - top) / (H * 0.42)));
      var outP = it.isFoot ? 0 : Math.max(0, Math.min(1, (H * 0.18 - mid) / (H * 0.3)));
      if (!introDone && !it.isHero) inP = 0;
      it.gr[0] = inP; it.gr[1] = outP;
      if (!it.isHero) it.storyA = 1;
      if ((inP > 0 && inP < 1) || (outP > 0 && outP < 1)) any = true;
    });
    handful.update({ list: grItems, W: W, H: H, cur: cur, sig: WIND.x < -0.15 ? -1 : 1, time: timeSec, any: any });
  }

  // Story 3, wind: how hard the scroll blows, chapter by chapter. Calm on the hero, a gust through the work, the live
  // reading in the wind section, calm again where the ember goes out.
  function gustGain(c) {
    var k = [[0, 0.35], [H * 0.6, 0.8], [atel.top - atel.lead, 1.15], [atel.top + atel.len, 1.1], [windRect.top - H * 0.3, 0.55 + Math.min(1.2, (PV ? PV.kmh : WIND.kmh) / 30)], [marks.apprTop - H * 0.2, 0.8], [marks.footTop - H * 0.5, 0.3]];
    if (c <= k[0][0]) return k[0][1];
    for (var i = 0; i + 1 < k.length; i++) if (c < k[i + 1][0]) { var t = (c - k[i][0]) / Math.max(1, k[i + 1][0] - k[i][0]); t = t * t * (3 - 2 * t); return k[i][1] + (k[i + 1][1] - k[i][1]) * t; }
    return k[k.length - 1][1];
  }

  // ---------- v10 transitions ----------
  var heroLines = items.filter(function (it) { return it.kind === 'text' && it.el.closest('.hero-title'); });
  heroLines.forEach(function (it,i) { it.openingOrder = i; });
  if (HERO) sky = AstraHero.make({ THREE: THREE, renderer: renderer, paper: GROUND, mode: HERO, dark: !!(PAL && PAL.dark), compact: touch, composite: compMat.uniforms, lines: heroLines, statement: storyText.stmt });
  var closingLines=items.filter(function(it){return it.footer;});
  var signature=makeSignature(THREE,scene,closingLines,touch,!!(PAL&&PAL.dark));
  closingLines[2].mat.uniforms.uColor.value=PAL&&PAL.dark?new THREE.Color(1,.755,.47):ACCENT;
  var heroCopy = document.querySelector('.hero-intro'), heroDown = document.querySelector('.next-hero');
  // Keep normal word spacing and a single accessible sentence. Only the
  // animated path needs spans. Static and reduced-motion pages use the paragraph.
  var invitation = document.createDocumentFragment();
  heroCopy.textContent.split(/(\s+)/).forEach(function (part) {
    if (!part.trim()) { invitation.append(part); return; }
    var word = document.createElement('span');
    word.textContent = part;
    invitation.append(word);
  });
  heroCopy.replaceChildren(invitation);
  var invited = false;
  function showInvitation(skip) {
    if (invited) return;
    invited = true;
    heroCopy.style.opacity = 1;
    heroDown.style.opacity = 1;
    if (skip || !heroCopy.animate) return;
    var beat = touch ? 53 : 65;
    var rise = [{opacity:0, transform:'translateY(.65em)'}, {opacity:1, transform:'none'}];
    Array.from(heroCopy.children).forEach(function (word, i) {
      word.animate(rise, {duration:780, delay:i*beat + (i>=12 ? 125 : 0),
        easing:'cubic-bezier(.16,1,.3,1)', fill:'backwards'});
    });
    heroDown.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
      {duration:650,delay:heroCopy.children.length*beat+170,easing:'ease-out',fill:'backwards'});
  }
  var drips = T1 === 3 && window.SfumoDrips ? window.SfumoDrips({ THREE: THREE, scene: scene, ink: INK, pig: PIG }) : null;
  var heapEl = document.querySelector('.heap i'), heapK = -1;
  var TR = { read: null, run: null, s: 0, kiln: [0.18, 0.62], heap: [-999, -999], burn: [0, 0, 0] };
  // fuse: one path along the Studio line, word by word, with a short arc from the end of one line to the start of the next
  function readAt(c) {
    var rd = TR.read; if (!rd) return [0, 0];
    var p = Math.max(0, Math.min(1, (c - rd.r0) / Math.max(1, rd.r1 - rd.r0))); TR.readP = p; var s = p * rd.total, it = rd.it, x0 = it.left + it.offX, y0 = it.top + it.offY - c, er = rd.er;
    for (var q = 0; q < rd.segs.length; q++) {
      var g = rd.segs[q], L = g.L;
      if (s <= g.s1 || q === rd.segs.length - 1) { TR.lit = g.lit0 + Math.max(0, Math.min(L.w, s - g.s0)) + (q === rd.segs.length - 1 && p >= 0.97 ? 80 : 0);   // the full stop lights last
        var pt = [x0 + L.x + Math.max(0, Math.min(L.w, s - g.s0)), y0 + L.base - er], sp = q === rd.segs.length - 1 ? stopOf(it) : null;
        if (sp) { var k = Math.max(0, Math.min(1, (p - 0.94) / 0.06)); k = k * k * (3 - 2 * k); pt = [pt[0] + (sp[0] - pt[0]) * k, pt[1] + (sp[1] - c - pt[1]) * k]; }   // it settles on the full stop
        return pt; }
      var n = rd.segs[q + 1];
      if (s < n.s0) { var u = (s - g.s1) / rd.gap, e = u * u * (3 - 2 * u); TR.lit = g.lit0 + L.w;
        return [x0 + L.x + L.w + (n.L.x - L.x - L.w) * e, y0 + L.base + (n.L.base - L.base) * e - er - Math.sin(Math.PI * u) * it.lh * 0.45]; }
    }
    return [0, 0];
  }
  function trMeasure() {
    var st = storyText.stmt;
    TR.read = null;
    if (T1 === 2 && st && st.lines && st.lines.length) {
      var gap = st.lh * 1.1, s = 0, lit = 0, segs = [];
      st.lines.forEach(function (L, i) { segs.push({ s0: s, s1: s + L.w, lit0: lit, L: L }); s += L.w; lit += L.w; if (i < st.lines.length - 1) s += gap; });
      var sp = stopOf(st);
      TR.read = { segs: segs, total: s, it: st, gap: gap, er: sp ? sp[2] * 1.1 : 4, r0: st.top - H * 0.72, r1: st.top - H * 0.36 };   // the fuse burns out just before the line comes to rest (it rests at 0.3 of the screen)
      var lu = st.mat.uniforms; lu.uLm.value.set(st.lh, st.padY, Math.min(12, st.lines.length));
      st.lines.forEach(function (L, i) { if (i < 12) lu.uLn.value[i].set(L.x, L.w, segs[i].lit0, 0); });
    }
    if (drips && st && storyText.hero) {
      var hs = stopOf(storyText.hero), lt = st.top + st.offY + (st.lines && st.lines[0] ? st.lines[0].top + st.lh * 0.12 : st.padY);   // the full stop's drip ends just above the Studio line
      drips.build(heroLines, hs ? { x: hs[0], y: hs[1], r: hs[2], to: lt - hs[1] } : null, copyRects, DPR, W < 900 ? 0.7 : H / 900);
      TR.run = { prog: 0, end: H * 0.04 + H * 0.6, fill0: st.top - H * 0.8, fill1: st.top - H * 0.34 };
    }
    if (heapEl) { var hb = heapEl.getBoundingClientRect(); TR.heapPage = [hb.left + hb.width / 2, hb.top + hb.height * 0.45]; }
    // kiln: the vase in Maison Verre's frame (its photograph is cropped round a focus point on a phone)
    var cx = Math.min((atel.frame.w / Math.max(1, atel.frame.h)) / 1.6, 1), foc = srcItems[0] ? (touch || W < 900 ? srcItems[0].focus0 : 0.5) : 0.5;
    TR.kiln = [Math.max(0.08, Math.min(0.92, (0.177 - 0.5 - (foc - 0.5) * (1 - cx)) / cx + 0.5)), 0.62];
  }
  // per frame, before the ember: how far each transition has got
  function trUpdate(c) {
    var st = storyText.stmt;
    if (T1 === 1) heroLines.forEach(function (it, i) {   // exhale: each line goes up in its own smoke, the top line first
      var d = Math.max(0, Math.min(1, (c - H * (0.03 + 0.08 * i)) / (H * 0.42)));
      it.trA = 1 - d * d * (3 - 2 * d); TR.burn[i] = d > 0 && d < 1 ? Math.sin(Math.PI * Math.min(1, d * 1.15)) : 0; it.mat.uniforms.uRise.value = d;
      it.mat.uniforms.uBias.value.set((WIND.x < -0.15 ? -1 : 1) * 0.55, -0.7);
    });
    if (T1 === 1 && st) st.mat.uniforms.uDyeK.value = 0.9;
    if (sky && T1 === 1 && (c <= 1.2*H || st.mat.uniforms.uHandOff.value.y < 1.2)) {
      var p = c/H;
      heroLines.forEach(function (it) {
        it.trA = 1;
        it.mat.uniforms.uRise.value = 0;
        it.mat.uniforms.uBias.value.set(0,0);
        it.mat.uniforms.uHandOff.value.set(1,p);
      });
      st.mat.uniforms.uHandOff.value.set(-1,p);
      var opacity = 1-THREE.MathUtils.smoothstep(p,.05,.27);
      if (TR.copyOpacity !== opacity) {
        heroCopy.style.setProperty('--hero-alpha',opacity.toFixed(3));
        heroDown.style.setProperty('--hero-alpha',opacity.toFixed(3));
        TR.copyOpacity = opacity;
      }
      if (heroDown.inert !== (p>.25)) {
        heroDown.inert = p>.25;
        if (heroDown.inert) {
          if (heroCopy.getAnimations) heroCopy.getAnimations({subtree:true}).forEach(function(a){a.finish();});
          if (heroDown.getAnimations) heroDown.getAnimations().forEach(function(a){a.finish();});
        }
      }
    }
    if (T1 === 2) {
      var lv = spark.A[0] ? spark.A[0].b : H * 0.3, ck = Math.max(0, Math.min(1, (c - lv + H * 0.05) / (H * 0.4)));
      heroLines.forEach(function (it) { it.mat.uniforms.uTintK.value = ck * 0.82; });   // the light has left the headline: it cools to ash
      if (st && TR.read) { readAt(c); var u = st.mat.uniforms; u.uTr.value.set(1, TR.lit || 0, Math.max(14, st.lh * 0.42), 0.17); var gk = Math.max(0, Math.min(1, (TR.readP - 0.94) / 0.06)); u.uGlowK.value = 1 - gk * gk * (3 - 2 * gk); }   // the glow goes out as the ember settles
    }
    if (T1 === 3 && TR.run && st) {
      TR.run.prog = Math.max(0, Math.min(1, (c - H * 0.04) / (H * 0.6)));
      drips.update({ prog: TR.run.prog, cur: c, W: W, H: H });
      st.mat.uniforms.uTr.value.set(2, Math.max(0, Math.min(1, (c - TR.run.fill0) / (TR.run.fill1 - TR.run.fill0))), 0, 0.1);
    }
    if (T2 === 3 && TR.heapPage) TR.heap = [TR.heapPage[0], TR.heapPage[1] - c];
  }

  function storyMeasure() {
    trMeasure();
    if (EMBER) sparkMeasure();
    if (handful) handful.rebuild(grItems, DPR);
  }

  // ---------- loop ----------
  measure();
  var last = performance.now(), timeSec = 0;
  var emU = splatDyeMat.uniforms, evU = splatVelMat.uniforms;
  function setEm(i, x, y, rad, rate, vx, vy, col, vrad) {
    if (i >= EMITTERS) return;
    vrad = vrad || rad * 1.5;
    emU.uEm.value[i].set(x, y, rad * rad, rate); evU.uEm.value[i].set(x, y, vrad * vrad, rate > 0 ? 0.5 : 0);
    evU.uEmV.value[i].set(vx, vy, 0, 0);
    var ry = Math.max(rad, Math.abs(vy) * sim.texel.y * (1 / 60) * 0.75);   // stretch along one frame of travel
    emU.uEmC.value[i].set(col[0], col[1], col[2], ry * ry);
  }
  var windInk=PAL&&PAL.dark?[.733,.224,.008]:[.58,.17,.01];
  function clearEm() { for (var i = 0; i < EMITTERS; i++) { emU.uEm.value[i].w = 0; evU.uEm.value[i].w = 0; } }
  var EMBER_SMOKE = [0.84, 0.82, 0.8], VEIL = [0.88, 0.87, 0.85], PHTHALO = [0.1, 0.42, 0.36], SPARK = [0.98, 0.5, 0.16];
  if (PAL) { SPARK = [Math.min(1, PC.hotB.x), Math.min(1, PC.hotB.y), Math.min(1, PC.hotB.z)]; if (PAL.dark) { EMBER_SMOKE = [0.5, 0.5, 0.5]; VEIL = [0.42, 0.42, 0.43]; } }
  var windSm = new THREE.Vector2();

  // If the machine can't hold the frame rate, the page gets cheaper before it gets slower:
  // first the pixel ratio comes down in two steps, then the pressure solve gets fewer passes.
  var restT = 0, fog = 0, fogWas = false, ashWas = false;
  var gov = { n: 0, sum: 0, slow: 0, tier: 0 };
  function govern(ms) {
    if (!introDone || ms > 250 || document.hidden) return;   // a hitch or a hidden tab is not a slow machine
    gov.sum += ms; if (++gov.n < 90) return;
    var avg = gov.sum / gov.n; gov.n = 0; gov.sum = 0;
    gov.slow = avg > 23 ? gov.slow + 1 : 0;
    if (gov.slow < 2 || gov.tier >= 3) return;
    gov.slow = 0; gov.tier++;
    if (gov.tier === 1) DPR = Math.min(DPR, 1.25); else if (gov.tier === 2) DPR = Math.min(DPR, 1); else JACOBI = Math.max(3, Math.round(JACOBI * 0.6));
    renderer.setPixelRatio(DPR); compMat.uniforms.uDpr.value = DPR; pigment.setDpr(DPR); if (handful) handful.setDpr(DPR); if (world) world.setDpr(DPR);
    measure();
  }
  window.__gov = gov; window.__govern = govern;   // __govern(30) a few hundred times walks the tiers by hand, for testing

  // Idle throttle: NEVER pause during the hero opening/drop animation; pause only after calm idle (~4s).
  var lastUserAct = performance.now(), idlePaused = false, rafId = 0;
  function wakeLoop() {
    lastUserAct = performance.now();
    if (idlePaused && !document.hidden && !html.classList.contains('reading-case')) {
      idlePaused = false;
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }
  ['pointermove','pointerdown','wheel','scroll','touchstart','touchmove','keydown','resize'].forEach(function (ev) {
    window.addEventListener(ev, wakeLoop, { passive: true });
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wakeLoop(); });
  if (scale) scale.addEventListener('input', wakeLoop, { passive: true });

  function frame(now) {
    if (html.classList.contains('reading-case') || document.hidden) { last = now; idlePaused = true; rafId = 0; return; }
    // Keep looping smoothly while hero opening/drop, scroll, or pointer settling; pause only after calm idle.
    var heroBusy = !introDone || heroTime < AstraHero.settled || !invited;
    if (!heroBusy && Math.abs(target - travel) < 0.25 && Math.abs(speedSmooth) < 0.005 && !guiding && (now - lastUserAct > 4000) && !costN) {
      idlePaused = true;
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(frame);
    govern(now - last);
    var dt = Math.min(0.04, (now - last) / 1000) || 0.016; last = now;
    timeSec += dt;
    if (costN) { glRaw.finish(); costT0 = performance.now(); }

    // Show immediately on the first frame; warm project stills in background.
    if (!introDone) {
      prime = 1.25;
      wet = 0;
      finishIntro();
    } else {
      prime = Math.min(1.25, prime + dt * 0.5);
      wet = Math.max(0, wet - dt * 0.45);
    }

    // scroll
    tickGuide(now);
    if (locked) target = 0;
    var sk = 1 - Math.exp(-dt * 7.5);
    travel += (target - travel) * sk;
    if (Math.abs(target - travel) < 0.05) travel = target;
    cur=pin.scene(travel);
    // Start on the first clear frame. An early scroll completes the entrance
    // before the reversible transfer. Returning to the top never rewinds it.
    if (introDone && heroTime < AstraHero.settled) {
      openingSkip = Math.max(openingSkip, AstraHero.settled * THREE.MathUtils.smoothstep(cur/H, 0, .18));
      heroTime = (timeSec - introAt) * 1.38 + openingSkip;
      if (heroTime >= AstraHero.typeEnd - .54) showInvitation(cur > 32);
      entryTime = heroTime < AstraHero.typeEnd ? heroTime : -1;
      emberOn = THREE.MathUtils.smoothstep(heroTime, AstraHero.typeEnd, AstraHero.typeEnd + .065);
    }
    if (!stillsWarmed && introDone && (heroTime >= AstraHero.settled || cur > H * 0.25)) {
      warmStills();
    }
    var dScroll = cur - prevCur;
    var speed = dScroll / Math.max(dt, 0.001) / H; prevCur = cur;
    speedSmooth += (speed - speedSmooth) * (1 - Math.exp(-dt * 10));
    applyScroll(cur);
    // Leave the rest of the portfolio in the real wind.
    // A chapter boundary can fall between two device pixels.
    if (PV && (cur+H <= windRect.top+1 || cur >= windRect.top+windRect.h-1)) {
      PV=null; showWind();
    }
    // the work chapter
    atel.pin = Math.max(0, Math.min(atel.len, cur - atel.top));
    stageEl.style.transform = 'translate3d(0,' + atel.pin.toFixed(2) + 'px,0)';
    SfumoStory.progress(travel);
    var page = cur/H;
    if (gallery) {
      var pathOpacity = THREE.MathUtils.smoothstep(page,2.96,3.14) * (1-THREE.MathUtils.smoothstep(page,3.41,3.60));
      if (pathOpacity !== lastPathOpacity) {
        workPath.style.opacity=pathOpacity;
        workPath.classList.toggle('is-visible',pathOpacity>.2);
        lastPathOpacity=pathOpacity;
      }
    }
    var bypassFrom = guiding && guiding.bypassFrom;
    var visit = gallery && gallery.frame(bypassFrom ? -1 : (cur-atel.top)/H, guiding && guiding.skipWork);
    atel.P = visit ? visit.phase : (cur - atel.top + atel.lead) / atel.step - 0.25;
    var stagePinned = cur > atel.top - 4 && cur < atel.top + atel.len + 4;
    // the header tucks away while reading down the page and comes back on the way up
    html.classList.toggle('deep', cur > H * 0.75);
    var overPin = stagePinned;   // the stage is a full screen of its own while it holds
    if (overPin || (cur > H * 0.3 && speedSmooth > 0.02)) { html.classList.add('tuck'); restT = 0; }
    else if (cur < H * 0.3 || speedSmooth < -0.04) html.classList.remove('tuck');
    else if (Math.abs(speedSmooth) < 0.004) { restT += dt; if (restT > 0.9) html.classList.remove('tuck'); } else restT = 0;
    var fogOn = cur > 50 && !html.classList.contains('tuck');
    if (fogOn !== fogWas) { fogWas = fogOn; html.classList.toggle('fog', fogOn); }
    fog += ((fogOn ? 1 : 0) - fog) * (1 - Math.exp(-dt * 3.6)); compMat.uniforms.uFog.value = fog;

    // pointer
    var mdx = mouse.x - mouse.px, mdy = mouse.y - mouse.py;
    var segA = [mouse.px, mouse.py];
    mouse.px = mouse.x; mouse.py = mouse.y;
    var mlen = Math.sqrt(mdx * mdx + mdy * mdy);
    var pxSpeed = mlen / dt;

    // where the copy is on screen this frame: the smoke and the dust both keep off it
    pushRects(copyRects, compMat.uniforms.uCopy.value, 9); pushRects(softRects, uSoft, 6);
    if (visit) {
      var keep=visit.poses[visit.current].keep;
      atel.info=[keep[0],keep[1]+atel.top,keep[2],keep[3]+atel.top];
    }
    // Release the smoke and wind masks with the disappearing caption.
    var ai = visit && !visit.caption ? [-500,-500,-500,-500] : atel.info, ay0 = ai[1] - cur + atel.pin; compMat.uniforms.uCopy.value[9].set(ai[0], ay0, ai[2], ai[3] - cur + atel.pin);

    // the stage: which site is arriving, holding or leaving, and where its grains are
    var aRect = { x: atel.frame.x, y: atel.frame.y - cur + atel.pin, w: atel.frame.w, h: atel.frame.h };
    var aTex = srcItems.map(function (it) { return it && it.loaded ? it.mat.uniforms.tMap.value : null; });
    var aFoc = srcItems.map(function (it) { return it ? (touch || W < 900 ? it.focus0 : 0.5) : 0.5; });
    var airVis = Math.max(0, Math.min(1, (H - (windRect.top - cur)) / (H * 0.5))) * Math.max(0, Math.min(1, (windRect.top + windRect.h - cur) / (H * 0.45)));
    var lookT = { x: 0, y: 0 };
    if (mouse.has && !touch && mouse.x > aRect.x && mouse.x < aRect.x + aRect.w && mouse.y > aRect.y && mouse.y < aRect.y + aRect.h)
      lookT = { x: (mouse.x - aRect.x) / aRect.w * 2 - 1, y: (mouse.y - aRect.y) / aRect.h * 2 - 1 };
    trUpdate(cur);
    var entryPt = T2 === 2 ? [aRect.x + TR.kiln[0] * aRect.w, aRect.y + TR.kiln[1] * aRect.h] : T2 === 3 ? TR.heap : null;
    var aOut = pigment.update({ P: atel.P, N: atel.N, rect: aRect, look: lookT, W: W, H: H, sig: WIND.x < -0.15 ? -1 : 1, tex: world ? [] : aTex, sw: aSw, foc: aFoc, time: timeSec, dt: Math.min(dt, 0.05), fluid: smear.read.texture,
      entry: { mode: T2, pt: entryPt }, dye: sim.dye.read.texture,
      air: airVis, band: [marks.band[0] - cur, marks.band[1] - marks.band[0]], kmh: PV ? PV.kmh : WIND.kmh,
      keep: [ai[0], ay0, ai[2], ai[3] - cur + atel.pin] });
    if (world) {
      // v12: the works live in the world now. The old stage only keeps its air (the wind section's grains)
      var stTop = atel.top - cur + atel.pin, lookW = { x: 0, y: 0 };
      if (mouse.has && !touch) lookW = { x: mouse.x / W * 2 - 1, y: mouse.y / H * 2 - 1 };
      wOut = world.update({ gallery:visit, P: atel.P, sig: WIND.x < -0.15 ? -1 : 1, W: W, H: H, frame: { x: atel.frame.x, y: atel.frame.y - atel.top, w: atel.frame.w, h: atel.frame.h }, stageTop: stTop,
        tex: aTex, sw: aSw, look: lookW, time: timeSec, dt: Math.min(dt, 0.05), fluid: smear.read.texture, kmh: PV ? PV.kmh : WIND.kmh,
        keep: [atel.info[0], atel.info[1] - cur + atel.pin, atel.info[2], atel.info[3] - cur + atel.pin] });
      aOut = { j: wOut.j, s: wOut.s, hold: wOut.hold, hasA: 0, hasB: 0, cur: wOut.cur, front: null };
    }
    if(WORLD==='orbit'){
      var delta=visit.local, cue=visit.caption;
      // Only the chapter entrance lifts. Titles stay at their typeset
      // positions during the four turns.
      stageEl.style.setProperty('--visit',cue.toFixed(3));
      stageEl.style.setProperty('--slip',visit.current===0 && delta<.47 ? (1-cue).toFixed(3) : '0');
    }
    var onNow = visit ? visit.current : atel.P > -0.3 && atel.P < atel.N + 0.3 ? Math.max(0, Math.min(atel.N - 1, Math.floor(atel.P))) : -1;
    if (onNow !== atel.on) { atel.on = onNow; aProj.forEach(function (el, i) { el.classList.toggle('on', i === onNow); el.inert=i!==onNow; }); aIdx.forEach(function (el, i) { el.classList.toggle('on', i === onNow); el.setAttribute('aria-current',i===onNow?'true':'false'); }); }
    if(WORLD==='orbit' && onNow>=0 && aProj[onNow].inert!==(cue<.06))aProj[onNow].inert=cue<.06;
    if(!gallery) aBar.style.setProperty('--p', Math.max(0, Math.min(1, (atel.P + 0.25) / (atel.N + 0.5))).toFixed(4));
    if (aOut.hold !== atel.hold) { atel.hold = aOut.hold; frameEl.classList.toggle('in', !!aOut.hold); }
    Studio.seek(cur,timeSec);
    if (EMBER) sparkUpdate(cur,dt);
    signature.seek(cur,H,timeSec);
    Studio.cover(cur,spark,EMBER);
    var baseAlpha=EMBER?storyText.appr.storyA:1;
    aboutLines.forEach(function(it,i){it.storyA=baseAlpha*Studio.data.weights[i]*Studio.data.bioAlpha;});
    if(storyText.now)storyText.now.storyA=Studio.data.nowAlpha;
    if(EMBER && storyText.xp)storyText.xp.storyA*=Studio.data.xpAlpha;
    if (sky && T1 === 1) storyText.stmt.storyA = Math.min(1,cur/(H*.43));
    if (T1 === 3 && storyText.stmt) storyText.stmt.storyA = 1;   // run: the ink running in is what brings the Studio line, not the ember
    if (T2 === 3 && heapEl) { var hk = aOut.j === 0 && !aOut.hasA ? 1 - 0.82 * Math.min(1, aOut.s * 1.15) : atel.P > 0 ? 0.18 : 1; hk = Math.round(hk * 50) / 50; if (hk !== heapK) { heapK = hk; heapEl.style.setProperty('--k', hk); } }
    if (handful) handfulUpdate();

    // place the planes, render the page layer
    var hovered = null;
    ember.x = -9999; ember.y = -9999;   // only a sentence on screen this frame may own the ember
    var stretch = 1 + Math.min(0.04, Math.abs(speedSmooth) * 0.03);
    var thrown = Math.abs(speedSmooth) * H > 2000;   // the page is being flung: whatever lands on screen arrives at once
    items.forEach(function (it) {
      var y = it.top - cur;
      if(it===storyText.xp)y+=Studio.data.cityMove;
      if(it===storyText.now)y+=Studio.data.deskMove;
      var visible = it !== storyText.stmt && (!sky || it !== storyText.work) && y < H + 200 && y + it.h > -200;
      it.mesh.visible = visible;
      if (it.kind === 'media' && it.src) {
        it.mesh.visible = false;
        return;
      }
      if (it.kind === 'media') {
        it.lx = it.left; it.lw = it.w; it.lh = it.h;
        if (it.pinLen) {
          var pinStart = it.top - it.pinY;
          it.pinP = Math.max(0, Math.min(1, (cur - pinStart) / it.pinLen)); it.mat.uniforms.uPush.value = 0.9 + (it.pan ? 0 : it.pinP);   // the 0.9 trims a sliver of table edge off the top of the picture
          if (cur > pinStart) y = it.pinY - Math.max(0, cur - pinStart - it.pinLen);
          // on the way up it opens out to the whole screen
          var gr = Math.max(0, Math.min(1, 1 - (pinStart - cur) / (H * 0.55))); gr = gr * gr * (3 - 2 * gr);
          it.lx = it.left * (1 - gr); it.lw = it.w + (W - it.w) * gr; it.lh = it.h + (it.pinH - it.h) * gr; it.gr = gr; it.sy = y;
          if (it.pan) {
            // A phone can't hold this picture and a pan cuts words at the screen edge. So the hold is two beats that each
            // fit the screen whole: the bottle, then the journal panel. One gathers out of the other, the way pictures arrive.
            it.beat = Math.max(0, Math.min(1, (it.pinP - 0.42) / 0.2));
            it.mat.uniforms.uBeat.value = it.beat;
            it.mat.uniforms.uFocus.value = it.focus0 + 0.05 * Math.min(1, it.pinP / 0.42);   // the bottle drifts a little while it has the screen
          }
          visible = y < H + 200 && y + it.lh > -200; it.mesh.visible = visible;
        }
        if (it.reveal > 0.06 && it.reveal < 0.5 && !it.puffed && it.loaded && !puff.it) { it.puffed = true; puff.it = it; puff.t = 0; }   // a picture gives off a little of its colour as it arrives
        if (it.reveal < 0.02) it.puffed = false;
        if (it.still && !it.stillReq && introDone && (y < H * 2.4)) { it.stillReq = true; setTimeout(it.renderStill, 900 + (stillQueue++) * 350); }
        var u = it.mat.uniforms;
        u.tFluid.value = smear.read.texture; u.uTime.value = timeSec; u.uPlane.value.set(it.lw, it.lh); u.uStretch.value = stretch;
        var inView = y < H * 0.92 && y + it.lh > H * 0.08;
        var want = introDone && (it.loaded || it.failed) && inView ? 1 : (it.reveal > 0.5 && visible ? 1 : 0);
        if (want && thrown) it.quick = true; else if (!want) it.quick = false;
        it.reveal += (want - it.reveal) * (1 - Math.exp(-dt * (want ? (it.quick ? 4.2 : 1.5) : 3))); if (want && it.reveal > 0.996) { it.reveal = 1; it.seen = true; }
        if (it.seen) it.reveal = 1;   // a picture gathers once. After that it is simply there, like anything else you have already looked at
        u.uReveal.value = it.reveal;
        var lined = it.reveal > 0.6; if (lined !== it.lined) { it.lined = lined; it.el.classList.toggle('in', lined); }   // the hairline round a frame comes with the picture, never before it
        var over = mouse.has && !touch && mouse.x >= it.lx && mouse.x <= it.lx + it.lw && mouse.y >= y && mouse.y <= y + it.lh;
        if (over) hovered = it;
        it.hover += ((over ? 1 : 0) - it.hover) * (1 - Math.exp(-dt * 4));
        u.uHover.value = it.hover;
        it.mesh.scale.set(it.lw, it.lh, 1); it.sy0 = y;
        it.mesh.position.set(it.lx + it.lw / 2 - W / 2, H / 2 - (y + it.lh / 2), 0);
      } else {
        var inV = y < H * 0.97 && y + it.h > H * 0.03, dx = 0;
        if (it.ai !== undefined) {
          // a site's name gathers as its picture lands, drifts against the scroll while it holds, and goes with it
          var k = it.ai, Pk = atel.P, jj = aOut.j, ss = aOut.s, va = 0;
          if (STORY) { if (jj === k) va = ss >= 1 ? 1 : Math.max(0, Math.min(1, (ss - 0.27) / 0.34)); else if (jj === k + 1) va = 1 - Math.max(0, Math.min(1, (ss - 0.02) / 0.24)); }
          else if (jj === k) va = ss >= 1 ? 1 : Math.max(0, Math.min(1, (ss - 0.45) / 0.45));
          else if (jj === k + 1) va = 1 - Math.max(0, Math.min(1, ss / 0.38));
          if (world) va = 0;   // the world draws each name in 3D, beside its work
          it.alpha = introDone ? va : 0; it.shown = true; it.quick = false;
          y += atel.pin; visible = va > 0.001; it.mesh.visible = visible;
          dx = (0.5 - Math.max(0, Math.min(1, (Pk - (k - 0.25)) / 1.5))) * W * 0.06;
        } else {
        if (it.openingOrder !== undefined) {
          it.alpha = introDone ? 1 : 0;
          it.mat.uniforms.uEntry.value.set(entryTime, it.openingOrder);
        } else if (it.storyA !== undefined) { it.alpha = introDone ? it.storyA : 0; it.shown = true; it.quick = false; }   // a story sets this line's gather from the scroll
        else {
        if (introDone && inV && !it.shown && (timeSec - introAt) * 1000 > it.delay) { it.shown = true; it.quick = thrown; }
        if (it.shown) it.alpha = Math.min(1, it.alpha + dt / (it.quick ? 0.42 : 1.15));
        }
        }
        if (it.trA !== undefined && introDone) it.alpha = Math.min(it.alpha, it.trA);   // v10: a transition can take a line away again
        it.mat.uniforms.tDye.value = sim.dye.read.texture;
        if (it.gr) it.mat.uniforms.uGr.value.set(it.gr[0], it.gr[1], 1, WIND.x < -0.15 ? -1 : 1);
        it.mat.uniforms.uAlpha.value = it.alpha < 1 ? it.alpha * it.alpha * (3 - 2 * it.alpha) : 1;
        it.mat.uniforms.uPlaneH.value = it.planeH; it.mat.uniforms.uPlaneW.value = it.planeW; it.mat.uniforms.uQuick.value = it.quick ? 1 : 0;
        it.mat.uniforms.tFluid.value = smear.read.texture;
        it.mesh.scale.set(it.planeW, it.planeH, 1);
        var sx = Math.round((it.left + it.offX + dx) * DPR) / DPR, sy = Math.round((y + it.offY) * DPR) / DPR;
        it.mesh.position.set(sx + it.planeW / 2 - W / 2, H / 2 - (sy + it.planeH / 2), 1);
        if(it===storyText.now){
          var zoom=Studio.data.zoom;
          it.mesh.scale.set(it.planeW*zoom,it.planeH*zoom,1);
          it.mesh.position.x*=zoom; it.mesh.position.y*=zoom;
        }
        if (!EMBER && it.ember && it.emberX !== undefined && (y + it.h > -H * 0.5 && y < H * 1.5)) {
          ember.x = it.left + it.offX + it.emberX; ember.y = it.top + it.offY + it.emberY - cur; ember.r = it.emberR;
          if (it.footer) { if (y < H * 0.85) ember.footT += dt; ember.cool = Math.min(1, Math.max(0, (ember.footT - 4.5) / 4.5)); } else { ember.cool = 0; ember.footT = 0; }
          var ashes = ember.cool > 0.6; if (ashes !== ashWas) { ashWas = ashes; html.classList.toggle('ashes', ashes); }   // one ember from wordmark to footer: when it dies, the dot in the wordmark dies too
        }
      }
    });
    if (EMBER) {
      // the ember is wherever the story has it. At the gauge it becomes the gauge's own ember
      ember.x = spark.atGauge ? -9999 : spark.x; ember.y = spark.atGauge ? -9999 : spark.y; ember.r = spark.r;
      if (spark.atFoot) { if (spark.y < H * 0.85) ember.footT += dt; } else ember.footT = 0;
      ember.cool = spark.atFoot ? Math.min(1, Math.max(0, (ember.footT - 4.5) / 4.5)) : 0;
      var ashes1 = ember.cool > 0.6; if (ashes1 !== ashWas) { ashWas = ashes1; html.classList.toggle('ashes', ashes1); }
      spark.flare = spark.land >= 0 && spark.A[spark.land].k === 'stage' && aOut.s > 0 && aOut.s < 1 ? Math.sin(aOut.s * Math.PI) : 0;
      if (spark.land >= 0 && spark.A[spark.land].k === 'read') spark.flare = 0.55;
      if (T2 === 2 && atel.P > -0.5 && atel.P < 0.3) spark.flare = Math.max(spark.flare, Math.max(0, Math.min(1, (atel.P + 0.5) / 0.2)) * (1 - Math.max(0, (atel.P - 0.15) / 0.15)));
    }
    AstraHero.land(ember, heroLines, heroTime);
    if (aboutPhoto) {
      var ap = aboutPhoto, au0 = ap.uniforms;
      var apShift = -Math.max(-0.5, Math.min(0.5, Studio.data.bio)) * 26;
      var apY = ap.top - cur + apShift;
      var apAlpha = introDone ? Studio.data.weights[0] * Studio.data.bioAlpha : 0;
      var apVis = ap.loaded && ap.w > 1 && apAlpha > 0.004 && apY < H + 120 && apY + ap.h > -120;
      ap.mesh.visible = ap.grains.visible = apVis;
      if (apVis) {
        ap.lx = ap.left; ap.ly = apY;
        ap.mesh.scale.set(ap.w, ap.h, 1); ap.mesh.position.set(ap.left + ap.w / 2 - W / 2, H / 2 - (apY + ap.h / 2), 0.5);
        ap.grains.scale.set(ap.w, ap.h, 1); ap.grains.position.set(ap.left + ap.w / 2 - W / 2, H / 2 - (apY + ap.h / 2), 0.6);
        au0.tFluid.value = smear.read.texture; au0.uAlpha.value = apAlpha; au0.uTime.value = timeSec; au0.uDpr.value = DPR;
        if (mouse.has && !usingTouch && mouse.x >= ap.left && mouse.x <= ap.left + ap.w && mouse.y >= apY && mouse.y <= apY + ap.h) hovered = ap;
      }
    }
    var fi = 0, fr = compMat.uniforms.uFrames.value;
    if (pigment.stage.visible && aRect.y < H && aRect.y + aRect.h > 0) fr[fi++].set(aRect.x, aRect.y, aRect.x + aRect.w, aRect.y + aRect.h);
    if (wOut && wOut.hold && wOut.rect) fr[fi++].set(wOut.rect.x, wOut.rect.y, wOut.rect.x + wOut.rect.w, wOut.rect.y + wOut.rect.h);
    if (aboutPhoto && aboutPhoto.mesh.visible && fi < 3) fr[fi++].set(aboutPhoto.lx, aboutPhoto.ly, aboutPhoto.lx + aboutPhoto.w, aboutPhoto.ly + aboutPhoto.h);
    items.forEach(function (it) { if (it.kind === 'media' && it.mesh.visible && fi < 3 && it.sy0 !== undefined && it.sy0 < H && it.sy0 + it.lh > 0) fr[fi++].set(it.lx, it.sy0, it.lx + it.lw, it.sy0 + it.lh); });
    for (; fi < 3; fi++) fr[fi].set(0, 0, 0, 0);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(rtContent); renderer.clear(); renderer.render(scene, camera);
    PIG.value = 1; renderer.setRenderTarget(rtPigment); renderer.clear(); renderer.render(scene, camera); PIG.value = 0;
    pigment.shadowPass(true, 1 / 3); renderer.setRenderTarget(rtDust); renderer.clear(); if (pigment.points.visible) renderer.render(pigment.points, camera); pigment.shadowPass(false, DPR);

    // text smear field (iteration 01)
    var su = smearMat.uniforms;
    if (mouse.has && introDone) {
      su.uMouse.value.set(mouse.x / W, 1 - mouse.y / H);
      su.uVel.value.set(mdx / W, -mdy / H).multiplyScalar(0.9);
      su.uInk.value = Math.min(1, mlen / W * 30);
    } else { su.uMouse.value.set(-10, -10); su.uVel.value.set(0, 0); su.uInk.value = 0; }
    su.uDt.value = dt * 60; su.uShift.value.set(0, dScroll / H);
    if (GUST) { su.uGust.value.set(0, -Math.max(-3, Math.min(3, speedSmooth)) * 0.0006 * gustGain(cur)); su.uGt.value = timeSec; }
    su.tPrev.value = smear.read.texture; run(smearMat, smear.write); smear.swap();

    // smoke step
    var aspect = W / H;
    var simDt = Math.min(dt, 0.033);
    // the wind: live Paris wind, gusting a little
    var gust = 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(timeSec * 0.37) * Math.sin(timeSec * 0.13 + 1.7));
    var wH = (0.012 + Math.min(PV ? PV.kmh : WIND.kmh, 125) / 125 * 0.24) * gust;   // screen heights per second
    var wr = PV ? 2.6 : 0.8;
    windSm.x += (WIND.x * wH * sim.sh - windSm.x) * (1 - Math.exp(-dt * wr));
    windSm.y += (WIND.y * wH * sim.sh - windSm.y) * (1 - Math.exp(-dt * wr));
    var shift = new THREE.Vector2(0, dScroll / H * (GUST ? 0.8 : 1));   // story 3: the smoke lags the page a little, so moving type leaves it behind
    // v10 exhale: while the headline goes up in smoke, the smoke hangs where it was and the page scrolls on under it,
    // so the Studio line rises into it and condenses there
    var exhaleOn = T1 === 1 && storyText.stmt && cur < storyText.stmt.top - H * 0.15;
    if (exhaleOn) shift.y = dScroll / H * 0.12;
    // v12 world: while the stage holds the screen, the smoke moves the way the camera does, not the way the page does
    var zoomW = 0;
    if (wOut && wOut.pinned) { shift.set(wOut.shift.x, wOut.shift.y); zoomW = wOut.shift.zoom; }

    // emitters
    clearEm();
    forceMat.uniforms.uCalm.value.z = 0;
    var ei = 0;
    var stillEye = THREE.MathUtils.smoothstep(cur/H,.63,.87)*(1-THREE.MathUtils.smoothstep(cur/H,4.0,4.26));
    if (ember.y > -40 && ember.y < H + 40 && emberOn > 0 && stillEye<1) {
      var near = mouse.has ? Math.exp(-Math.pow(Math.hypot(mouse.x - ember.x, mouse.y - ember.y) / 180, 2)) : 0;
      if (EMBER) near = Math.max(near, spark.flare * 0.9);
      ember.heat += (near - ember.heat) * (1 - Math.exp(-dt * (near > ember.heat ? 4 : 0.6)));
      var sway = Math.sin(timeSec * 0.7) * 1.6 + (Math.random() - 0.5) * 2.4;
      var ex = (ember.x + (Math.random() - 0.5) * 0.6) / W, ey = 1 - (ember.y - ember.r * 1.4) / H;
      setEm(ei++, ex, ey, Math.max(1.8, ember.r * 0.5) / H, (0.9 + ember.heat * 1.4) * Math.pow(emberOn, 2.4) * (1 - ember.cool * 0.88) * simDt * 60 * K('erate', 1.3), sway, K('evel', 75) + ember.heat * 40, EMBER_SMOKE, 15 / H);
      if (EMBER && spark.land < 0 && spark.px > -999) {
        // in flight the thread is laid along the path it took this frame, so a fast scroll still draws one line
        var dxs = spark.x - spark.px, dys = spark.y - spark.py;
        if (dxs * dxs + dys * dys > 36) for (var sb = 1; sb <= 2; sb++) setEm(ei++, (spark.x - dxs * sb / 3) / W, 1 - (spark.y - dys * sb / 3 - ember.r * 1.4) / H, Math.max(1.8, ember.r * 0.5) / H, 1.1 * Math.pow(emberOn, 2.4) * simDt * 60 * K('erate', 1.3), sway, K('evel', 75), EMBER_SMOKE, 15 / H);
      }
      forceMat.uniforms.uCalm.value.set(ex, ey + 0.06, 1);
      if (Math.random() < dt * 0.5 * (1 - ember.cool)) setEm(ei++, ex, ey + 0.004, 1.3 / H, 0.5, (Math.random() - 0.5) * 40, 160, SPARK, 5 / H);
    }
    // Part a few blue wisps at the upper edge of the actual wind lettering.
    var plume=Studio.data.workPlume.y-cur<.83*H?Studio.data.workPlume:Studio.data.plume;
    if(plume && plume.y-cur>0 && plume.y-cur<.83*H && introDone){
      var windK=Math.min(1,(PV?PV.kmh:WIND.kmh)/60);
      for(var wi=0;wi<2;wi++){
        var waveT=timeSec*(.79+.21*wi)+wi*3;
        var breath=.5+.5*Math.sin(waveT);
        var px=plume.x+plume.w*((wi?.73:.29)+.13*Math.sin(waveT*.57));
        setEm(ei++,px/W,1-(plume.y-cur+plume.h*(wi?.23:.31))/H,(2.1+breath*2.5)/H,
          (.085+.38*breath*breath)*simDt*60,14+windK*42,43+breath*23,windInk,13/H);
      }
    }
    // The travelling ember trails smoke from the wind slider.
    var gy = gauge.y - cur, gaugeOn = 0;
    if (gy > -60 && gy < H + 60 && introDone && (!EMBER || spark.atGauge)) {
      gaugeOn = 1;
      var gx0 = (gauge.x + (Math.random() - 0.5) * 0.8) / W, gy0 = 1 - (gy - gauge.r * 1.2) / H;
      setEm(ei++, gx0, gy0, 3.4 / H, simDt * 60 * 2.1, Math.sin(timeSec * 0.7) * 4, 90, VEIL, 18 / H);
      forceMat.uniforms.uCalm.value.set(gx0, gy0 + 0.06, 1);
    }
    if (STORY && aRect.y < H && aRect.y + aRect.h > 0 && (aOut.hasA || aOut.hasB) && aOut.s > 0.02 && aOut.s < 0.99) {
      // stories: the front breathes out the colour it lifts, all along its height, and the smoke rises off it like the hero's
      var sgF = WIND.x < -0.15 ? -1 : 1, frF = Math.max(0, Math.min(1, ((aOut.s - 0.2) / 0.62 - 0.09) / 0.7)), fxF = aRect.x + (sgF > 0 ? frF : 1 - frF) * aRect.w;
      var fcol = aSw[aOut.hasA ? aOut.j - 1 : aOut.j] || [0.5, 0.5, 0.5], famt = Math.sin(Math.min(1, aOut.s) * Math.PI);
      for (var fk = 0; fk < 3; fk++) setEm(ei++, (fxF + (Math.random() - 0.5) * 30) / W, 1 - (aRect.y + aRect.h * (0.2 + 0.3 * fk + (Math.random() - 0.5) * 0.14)) / H, 13 / H, 0.012 * famt * simDt * 60, sgF * 46, 52, [fcol[0] * 0.78 + 0.13, fcol[1] * 0.78 + 0.13, fcol[2] * 0.78 + 0.13], 26 / H);
    } else if (wOut && wOut.smoke.length) {
      // v12 world: the wind tears the colour off a work as it comes apart, and off the cloud as it lands
      var sgW = WIND.x < -0.15 ? -1 : 1;
      wOut.smoke.forEach(function (sm) { var c = sm.col; setEm(ei++, (sm.x + (Math.random() - 0.5) * 24) / W, 1 - sm.y / H, 13 / H, 0.012 * sm.amt * simDt * 60, sgW * 46, 52, [c[0] * 0.78 + 0.13, c[1] * 0.78 + 0.13, c[2] * 0.78 + 0.13], 26 / H); });
    } else if (!STORY && aOut.front && aOut.front.amt > 0.05) {
      // as the wind lifts a site off the stage, a breath of its colour goes up as smoke
      var af = aOut.front, ac = af.col;
      setEm(ei++, af.x / W, 1 - af.y / H, 16 / H, 0.016 * af.amt * simDt * 60, (WIND.x < -0.15 ? -1 : 1) * 30, 34, [ac[0] * 0.85 + 0.1, ac[1] * 0.85 + 0.1, ac[2] * 0.85 + 0.1], 30 / H);
    }
    // v10 transitions: the smoke and the sparks they need
    var bk = emU.uBurnK.value; bk.set(0, 0, 0);
    if (T1 === 1) heroLines.forEach(function (it, i) {
      if (i > 2 || !TR.burn[i]) return;
      var y0 = it.top + it.offY - cur, r = emU.uBurn.value[i];
      r.set((it.left + it.offX) / W, 1 - (y0 + it.planeH) / H, (it.left + it.offX + it.planeW) / W, 1 - y0 / H);
      bk.setComponent(i, TR.burn[i] * 0.09 * (simDt * 60));
    });
    var bv = evU.uBurnK.value; bv.copy(bk).multiplyScalar(1 / Math.max(0.001, 0.09 * simDt * 60));   // the velocity half: 0 to 1 per line
    for (var bi = 0; bi < 3; bi++) evU.uBurn.value[bi].copy(emU.uBurn.value[bi]);
    evU.uBurnV.value.set((WIND.x < -0.15 ? -1 : 1) * 26, 70).multiplyScalar(simDt * 4); evU.uTime.value = timeSec;
    if (T2 === 1 && atel.P > -0.75 && atel.P < 0.2 && aRect.y < H) {
      // condense: cadmium smoke drifts up through the empty frame, and the first site comes out of it
      var ca = Math.sin(Math.PI * Math.max(0, Math.min(1, (atel.P + 0.75) / 0.95))), cc = aSw[0];
      for (var ck = 0; ck < 3 && ei < EMITTERS; ck++) setEm(ei++, (aRect.x + aRect.w * (0.12 + 0.36 * ck + (Math.random() - 0.5) * 0.2)) / W, 1 - (aRect.y + aRect.h * (0.78 + Math.random() * 0.18)) / H, 26 / H, 0.03 * ca * simDt * 60, (WIND.x < -0.15 ? -1 : 1) * 24, 62, [cc[0] * 0.7 + 0.24, cc[1] * 0.7 + 0.22, cc[2] * 0.7 + 0.2], 44 / H);
    }
    if (T2 === 2 && aOut.j === 0 && !aOut.hasA && aOut.s > 0.04 && aOut.s < 0.88 && entryPt && Math.random() < dt * 22) {
      // kiln: sparks come off the heat front as it spreads
      var kp = entryPt, pa2 = aRect.w / Math.max(1, aRect.h), ex2 = TR.kiln[0], ey2 = TR.kiln[1];
      var far = Math.hypot(Math.max(ex2, 1 - ex2) * pa2, Math.max(ey2, 1 - ey2)) + 0.1, Rk = far * aOut.s * aOut.s * (3 - 2 * aOut.s) * 1.02 * aRect.h, an = Math.random() * Math.PI * 2;
      var sx = kp[0] + Math.cos(an) * Rk, sy = kp[1] + Math.sin(an) * Rk;
      if (sx > aRect.x && sx < aRect.x + aRect.w && sy > aRect.y && sy < aRect.y + aRect.h && ei < EMITTERS) setEm(ei++, sx / W, 1 - sy / H, 1.6 / H, 0.7, (Math.random() - 0.5) * 60, 150 + Math.random() * 80, SPARK, 6 / H);
    }
    if (puff.it) {
      puff.t += dt;
      var pi = puff.it, py = pi.top - cur;
      emU.uPuff.value.set((pi.left + 24) / W, 1 - (py + pi.h - 24) / H, (pi.left + pi.w - 24) / W, 1 - (py + 30) / H);
      emU.uPuffAmt.value = Math.sin(Math.min(1, puff.t / 1.3) * Math.PI) * 0.009 * (simDt * 60);
      if (puff.t > 1.3) puff.it = null;
    } else emU.uPuffAmt.value = 0;

    // pointer splat (a segment, so fast strokes stay continuous)
    var on = mouse.has && introDone && mlen > 0.3;
    var ax = segA[0] / W, ay = 1 - segA[1] / H, bx = mouse.x / W, by = 1 - mouse.y / H;
    var R = (touch ? 12 : K('rad', 7.5)) / H, RV = (touch ? 30 : 24) / H;
    evU.uR.value = RV * RV; emU.uR.value = R * R;
    evU.uA.value.set(on ? ax : -9, on ? ay : -9); evU.uB.value.set(on ? bx : -9, on ? by : -9);
    emU.uA.value.set(on ? ax : -9, on ? ay : -9); emU.uB.value.set(on ? bx : -9, on ? by : -9);
    var fx = mdx / Math.max(dt, 0.001) / H * sim.sh * 0.55, fy = -mdy / Math.max(dt, 0.001) / H * sim.sh * 0.55;
    var fl = Math.hypot(fx, fy), fmax = 420; if (fl > fmax) { fx *= fmax / fl; fy *= fmax / fl; }
    var FK = K('force', 0.32);
    evU.uForce.value.set(fx * FK, fy * FK + 10);
    emU.uAmt.value = on ? Math.min(1, pxSpeed / 1200) * K('amt', 0.3) * (simDt * 60) : 0;
    emU.uTime.value = timeSec;
    emU.uShed.value = GUST ? Math.min(0.12, Math.max(0, Math.abs(speedSmooth) - 0.12) * 0.06 * gustGain(cur)) * simDt * 60 : 0;
    evU.uAspect.value = aspect; emU.uAspect.value = aspect;

    var tx = sim.texel;
    // forces
    curlMat.uniforms.tVel.value = sim.vel.read.texture; curlMat.uniforms.uTexel.value = tx; run(curlMat, sim.curl);
    var fu = forceMat.uniforms;
    fu.tVel.value = sim.vel.read.texture; fu.tCurl.value = sim.curl.texture; fu.tDye.value = sim.dye.read.texture; fu.uTexel.value = tx;
    fu.uDt.value = simDt; fu.uTime.value = timeSec; fu.uAspect.value = aspect;
    run(forceMat, sim.vel.write); sim.vel.swap();
    evU.tVel.value = sim.vel.read.texture; run(splatVelMat, sim.vel.write); sim.vel.swap();
    // projection
    divMat.uniforms.tVel.value = sim.vel.read.texture; divMat.uniforms.uTexel.value = tx; run(divMat, sim.div);
    clearMat.uniforms.tP.value = sim.prs.read.texture; run(clearMat, sim.prs.write); sim.prs.swap();
    jacobiMat.uniforms.tDiv.value = sim.div.texture; jacobiMat.uniforms.uTexel.value = tx;
    for (var j = 0; j < JACOBI; j++) { jacobiMat.uniforms.tP.value = sim.prs.read.texture; run(jacobiMat, sim.prs.write); sim.prs.swap(); }
    gradMat.uniforms.tP.value = sim.prs.read.texture; gradMat.uniforms.tVel.value = sim.vel.read.texture; gradMat.uniforms.uTexel.value = tx; run(gradMat, sim.vel.write); sim.vel.swap();
    // advect velocity
    var au = advMat.uniforms;
    au.tVel.value = sim.vel.read.texture; au.tSrc.value = sim.vel.read.texture; au.uSimTexel.value = tx; au.uWind.value.copy(windSm); au.uShift.value.copy(shift); au.uZoom.value = zoomW; au.uDt.value = simDt; au.uDiss.value = 1;
    run(advMat, sim.vel.write); sim.vel.swap();
    // dye: inject, then advect with MacCormack
    emU.tDye.value = sim.dye.read.texture; emU.tContent.value = rtPigment.texture; run(splatDyeMat, sim.dye.write); sim.dye.swap();
    au.tVel.value = sim.vel.read.texture; au.tSrc.value = sim.dye.read.texture; au.uDt.value = simDt; au.uShift.value.copy(shift); au.uDiss.value = 1;
    run(advMat, sim.hat);
    au.tSrc.value = sim.hat.texture; au.uDt.value = -simDt; au.uShift.value.set(-shift.x, -shift.y); au.uZoom.value = -zoomW; au.uWind.value.copy(windSm);
    run(advMat, sim.bar);
    au.uZoom.value = zoomW;
    var mu = macMat.uniforms;
    mu.tVel.value = sim.vel.read.texture; mu.tSrc.value = sim.dye.read.texture; mu.tHat.value = sim.hat.texture; mu.tBar.value = sim.bar.texture;
    mu.uSimTexel.value = tx; mu.uTexel.value = sim.dyeTexel; mu.uWind.value.copy(windSm); mu.uShift.value.copy(shift); mu.uZoom.value = zoomW; mu.uDt.value = simDt;
    mu.uDiss.value = Math.exp(-simDt * (K('fade', 0.5) + Math.min(2.2, Math.abs(speedSmooth) * (exhaleOn ? 0.25 : 1.8))));
    run(macMat, sim.dye.write); sim.dye.swap();

    // Only the selected sky is resident. It stops drawing beyond Hello.
    if (sky) sky.draw(W,H,cur/H,dt,mouse,WIND.x,smear.read.texture,prime,PV?PV.kmh:WIND.kmh,entryTime,bypassFrom);
    // composite
    var cu = compMat.uniforms;
    cu.tContent.value = rtContent.texture; cu.tDye.value = sim.dye.read.texture; cu.tDust.value = rtDust.texture;
    cu.uScroll.value = cur; cu.uTime.value = timeSec; cu.uPrime.value = prime; cu.uWet.value = wet;
    cu.uCloseUp.value=THREE.MathUtils.smoothstep(pin.offset/H,.35,.72);
    cu.uEmber.value.set(ember.x, ember.y, ember.r, emberOn*(1-THREE.MathUtils.smoothstep(cur/H,1.77,1.95)*stillEye)); cu.uHeat.value = ember.heat; cu.uAsh.value = ember.cool;
    cu.uEmber2.value.set(gauge.x, gauge.y - cur, gauge.r, gaugeOn);
    run(compMat, null);

    // cursor
    if (!forceTouch && !usingTouch) {
      cursorEl.style.display = '';
      cursorEl.style.transform = 'translate3d(' + mouse.x.toFixed(1) + 'px,' + mouse.y.toFixed(1) + 'px,0)';
      cursorEl.style.opacity = mouse.has ? 1 : 0;
      cursorEl.classList.toggle('link', overLink);
      if (visit && wOut && wOut.rect) aRect=wOut.rect;
      if (aOut.hold && mouse.has && mouse.x > aRect.x && mouse.x < aRect.x + aRect.w && mouse.y > aRect.y && mouse.y < aRect.y + aRect.h) { var cs3 = aSw[aOut.cur] || [0.5, 0.5, 0.5]; hovered = { swatch: 'rgb(' + cs3.map(function (c) { return Math.round(c * 255); }).join(',') + ')' }; }
      if (hovered) { cursorEl.style.setProperty('--swatch', hovered.swatch); lastLoad = timeSec; }   // the brush keeps the last pigment it touched for a moment
      cursorEl.classList.toggle('load', timeSec - lastLoad < 1.8);
      if (mlen > 0.5) lastMove = timeSec; cursorEl.classList.toggle('idle', timeSec - lastMove > 1.4); cursorEl.classList.remove('gone');
    }
    if (costN) { glRaw.finish(); costSum += performance.now() - costT0; if (++costCnt >= costN) { costN = 0; costDone((costSum / costCnt).toFixed(2)); } }
  }
  rafId = requestAnimationFrame(frame);

  fontsP.then(measure);
  fontsP.then(function () { worldNames(); });
  window.addEventListener('load', function () { setTimeout(measure, 60); });
  }
  // Launch the real WebGL background immediately on load (no 1.5s wait).
  html.classList.add('ready');
  bootStudio();
})();
