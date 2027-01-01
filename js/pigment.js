// One pigment paints the work. The Work chapter is a pinned stage where each client's site is assembled from grains of
// its own pigment, arriving on the live wind, and peeled away again into the next one. Every grain's position is worked
// out from the scroll position alone, so the chapter plays the same forwards and backwards and survives a hard flick.
//
// Two things share one clock: the picture on the stage and the grains. A grain belongs to one point of the picture (its
// uv). The picture is solid where its grain has landed and empty where its grain has left, so the hand-over between the
// two is exact (the same idea as hover-particle-dissolve: one erosion function, evaluated at the rest position by both).
//
// Each grain is drawn twice: as part of the picture that leaves (role 0) and of the picture that arrives (role 1).
// After the last site leaves, role 0 grains are reused as the pigment in the air of the wind section.
(function () {
  'use strict';

  // the same shared functions in both shaders, so the picture and its grains always agree
  var SHARED = ['uniform float uStory;',
    'float ph(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}',
    // where the wind takes a picture first: its windward side, with a ragged front so it never reads as a wipe
    'float frontOf(vec2 uv,float sig){float f=sig>0.?uv.x:1.-uv.x;float n=pn(uv*vec2(2.6,1.9)+7.)*.62+pn(uv*vec2(8.,6.)+3.)*.38;return clamp(f*.7+n*.42-.12,0.,1.);}',
    // v07 stories (uStory 1): one front. A point swaps from the old site to the new one at swapOf(f): the new grain lands
    // there just as the old one lifts, so the frame is never empty between two sites
    'float swapOf(float f){return .2+f*.62;}',
    'float departOf(float s,float f){return uStory>.5?clamp((s-swapOf(f))/.18,0.,1.):clamp((s-f*.42)/.36,0.,1.);}',
    'float arriveOf(float s,float f){return uStory>.5?clamp((s-swapOf(f)+.14)/.14,0.,1.):clamp((s-.3-f*.4)/.3,0.,1.);}',
    // the picture covers its frame, cropped round a focus point (phones crop hard), and pushes in slowly while it holds
    'vec2 coverUV(vec2 uvb,float pa,float foc,float z){vec2 q=uvb-.5;float cx=min(pa/1.6,1.),cy=min(1.6/pa,1.);q.x*=cx;q.y*=cy;q.x+=(foc-.5)*(1.-cx);return q*z+.5;}',
    // v09 vase layers: the photo part of a site (fu.x < uLX, in the frame's own uv) is drawn from Nano Banana 3 layers.
    // p is a point of the photograph (y down). The room plate (the table with the vase painted out) sits on a ground plane:
    // the wall is depth 0 and the table runs from the back edge (uEdge) to the front of the frame, depth 1.
    // The shadow is glued to the table, the vase stands at the depth of its own foot (uDV). uCam moves the camera.
    'uniform sampler2D tL0,tL1,tL2;uniform vec4 uCrop,uR0,uR1,uR2;uniform vec2 uCam;uniform float uLX,uEdge,uDV;',
    // no branch before a texture read: a branch there breaks the mip choice and draws the box round each layer
    'vec4 lt(sampler2D t,vec4 r,vec2 p){vec2 l=(p-r.xy)/r.zw;vec4 c=texture2D(t,vec2(l.x,1.-l.y));vec2 i=step(0.,l)*step(l,vec2(1.));return c*i.x*i.y;}',
    'vec2 lp(vec2 fu){return vec2(uCrop.x+fu.x/uLX*uCrop.z,uCrop.y+(1.-fu.y)*uCrop.w);}',
    'vec2 lo(float d){return uCam*(d-.15);}',
    'float ld(float y){return clamp((y-uEdge)/(1.-uEdge),0.,1.);}',
    // lift: how much of the vase has been lifted off by the pointer. Behind it is the wall the model painted in.
    'vec3 layered(vec2 fu,vec3 fl0,float lift){vec2 p=lp(fu);vec2 pr=p-lo(ld(p.y));',
    ' vec3 c=texture2D(tL0,vec2(clamp((pr.x-uR0.x)/uR0.z,0.,1.),1.-clamp((pr.y-uR0.y)/uR0.w,0.,1.))).rgb;',
    ' vec4 s=lt(tL1,uR1,pr);c=c*(1.-s.a)+s.rgb;',
    ' vec4 v=lt(tL2,uR2,p-lo(uDV))*(1.-lift);return mix(c*(1.-v.a)+v.rgb,fl0,step(uLX,fu.x));}',
    'float vmask(vec2 fu){return mix(lt(tL2,uR2,lp(fu)-lo(uDV)).a,1.,step(uLX,fu.x));}',
    // v10 transitions (?t2=): how the first site arrives. uEntry 1 condense (out of its own smoke), 2 kiln (the ember heats
    // the frame from one point), 3 pour (its pigment is poured in from a heap under the heading). uFirst is 1 only while the
    // first site is arriving, so every later hand-off is untouched. uEP is the ember or the heap, in screen pixels.
    'uniform float uEntry,uFirst;uniform vec2 uEP;',
    'float pourF(vec2 T){vec2 E=clamp(uEP,uRect.xy,uRect.xy+uRect.zw);return clamp(length(T-E)/length(uRect.zw)*1.3,0.,1.)*.82+pn(T*.006+2.)*.18;}',
    'bool pouring(){return uEntry>2.5&&uFirst>.5;}',
    'float arrB(float s,vec2 uv,vec2 T){return pouring()?clamp((s-swapOf(pourF(T))+.3)/.3,0.,1.):arriveOf(s,frontOf(uv,uSig));}'
  ].join('\n');

  window.SfumoPigment = function (env) {
    var THREE = env.THREE, touch = env.touch;
    var G = touch ? 30000 : 56000;
    var aspect = env.aspect || 1.6;
    var gw = Math.round(Math.sqrt(G * aspect)), gh = Math.ceil(G / gw); G = gw * gh;

    // ---------- grains: a jittered grid over the picture, two roles each ----------
    var n = G * 2;
    var aUV = new Float32Array(n * 2), aSeed = new Float32Array(n * 4), aRole = new Float32Array(n), pos = new Float32Array(n * 3);
    for (var i = 0; i < G; i++) {
      var u = ((i % gw) + Math.random()) / gw, v = (Math.floor(i / gw) + Math.random()) / gh;
      for (var r = 0; r < 2; r++) {
        var k = i * 2 + r;
        aUV[k * 2] = u; aUV[k * 2 + 1] = v;
        aSeed[k * 4] = Math.random(); aSeed[k * 4 + 1] = Math.random(); aSeed[k * 4 + 2] = Math.random(); aSeed[k * 4 + 3] = Math.random();
        aRole[k] = r;
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aUV', new THREE.BufferAttribute(aUV, 2));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
    geo.setAttribute('aRole', new THREE.BufferAttribute(aRole, 1));

    function v3(c) { return new THREE.Vector3(c[0], c[1], c[2]); }
    var pal = (env.swatches || []).map(v3); while (pal.length < 5) pal.push(new THREE.Vector3(0.5, 0.5, 0.5));

    var U = {
      tA: { value: null }, tB: { value: null }, tFluid: { value: null },
      uRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uView: { value: new THREE.Vector2(1, 1) },
      uS: { value: 0 }, uHasA: { value: 0 }, uHasB: { value: 0 }, uSig: { value: 1 },
      uZA: { value: 1 }, uZB: { value: 1 }, uFocA: { value: 0.5 }, uFocB: { value: 0.5 },
      uSwA: { value: new THREE.Vector3() }, uSwB: { value: new THREE.Vector3() }, uPal: { value: pal },
      uDpr: { value: env.dpr }, uBase: { value: touch ? 1.7 : 2.05 }, uTime: { value: 0 }, uPig: env.pig, uShadow: { value: 0 },
      uAir: { value: 0 }, uBand: { value: new THREE.Vector4(0, 100, 60, 1) }, uAirOff: { value: 0 }, uGround: { value: new THREE.Vector3(0.945, 0.933, 0.906) },
      uLens: { value: touch ? 900 : 1250 }, uKeep: { value: new THREE.Vector4(-9, -9, -9, -9) }, uStory: { value: env.story ? 1 : 0 },
      tL0: { value: null }, tL1: { value: null }, tL2: { value: null }, uLayA: { value: 0 }, uLayB: { value: 0 }, uLX: { value: 0.5125 }, uEdge: { value: 0.7 }, uDV: { value: 0.55 },
      uCrop: { value: new THREE.Vector4(0, 0, 1, 1) }, uR0: { value: new THREE.Vector4(0, 0, 1, 1) }, uR1: { value: new THREE.Vector4(0, 0, 1, 1) }, uR2: { value: new THREE.Vector4(0, 0, 1, 1) }, uCam: { value: new THREE.Vector2() },
      uEntry: { value: 0 }, uFirst: { value: 0 }, uEP: { value: new THREE.Vector2(-999, -999) }, tDye: { value: null }
    };

    var drawMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: U,
      vertexShader: [
        'precision highp float;',
        'attribute vec2 aUV;attribute vec4 aSeed;attribute float aRole;',
        'uniform sampler2D tA,tB,tFluid;uniform vec4 uRect,uBand,uKeep;uniform vec2 uView;',
        'uniform float uS,uHasA,uHasB,uSig,uZA,uZB,uFocA,uFocB,uDpr,uBase,uTime,uPig,uShadow,uAir,uAirOff,uLens,uLayA,uLayB;',
        'uniform vec3 uSwA,uSwB,uGround;uniform vec3 uPal[5];',
        'varying vec4 vC;varying float vSoft;',
        SHARED,
        'void hide(){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vC=vec4(0.);vSoft=0.;}',
        'void main(){',
        ' vec2 uv=aUV;float r1=aSeed.x,r2=aSeed.y,r3=aSeed.z,r4=aSeed.w;',
        ' float pa=uRect.z/max(uRect.w,1.);',
        ' vec2 T=uRect.xy+uv*uRect.zw;',
        ' vec3 p=vec3(T,0.);vec3 col;float a=1.;',
        ' if(aRole<.5&&uAir>.001){',
        // the wind section: the five pigments back in the air, one stratum each, at the speed of the wind on the page
        '  if(r4>.055){hide();return;}',
        '  float lane=floor(r1*5.);float wspan=uView.x+260.;',
        '  float x=mod(r2*wspan+uSig*uAirOff*(.55+.9*r3),wspan)-130.;',
        '  float y=uBand.x+(lane+.5)/5.*uBand.y+(r3-.5)*uBand.y*.16+sin(x*.0042+r2*6.283+uTime*.35)*uBand.y*.05;',
        '  p=vec3(x,y,mix(-900.,620.,pow(r4/.055,.8)));',   // depth from its own random number: tied to x, the grains line up into curves after the lens
        '  col=uPal[int(lane)]*(.86+.28*fract(r3*9.7));float yy=(y-uBand.x)/max(uBand.y,1.);a=uAir*.75*smoothstep(0.,.14,yy)*(1.-smoothstep(.86,1.,yy));',
        ' }else if(aRole<.5){',
        // the picture that leaves: the windward side goes first, each grain lifts, speeds up downwind and spreads in depth
        '  if(uHasA<.5){hide();return;}',
        '  float d=departOf(uS,frontOf(uv,uSig));',
        '  if(d<=0.||d>=1.){hide();return;}',
        '  float e=pow(d,1.45);vec2 q=T*.0032;',
        '  if(uStory>.5){',
        '   vec2 cs=vec2(pn(q*1.4+vec2(d*1.6,1.7)),pn(q*1.4+vec2(5.2,d*1.6)))-.5;',
        '   vec2 o=vec2(uSig*uView.x*(.04*d+.34*d*d)*(.8+.4*r1),-uView.y*(.03+.2*pn(q+3.3))*pow(d,1.25));',
        '   o+=cs*vec2(200.,150.)*d+(vec2(r1,r2)-.5)*24.*d;',
        '   p.xy+=o;',
        '   vec2 fa=coverUV(vec2(uv.x,1.-uv.y),pa,uFocA,uZA);vec3 im0=texture2D(tA,fa).rgb;if(uLayA>.5)im0=layered(fa,im0,0.);',
        '   col=mix(im0,uSwA*(.78+.44*r4),smoothstep(.02,.3,d));',
        '   a=smoothstep(0.,.03,d)*(1.-smoothstep(.5,1.,d))*mix(1.,step(r4,.62),smoothstep(.03,.2,d));',
        '  }else{',
        // neighbouring grains share a path, so the pigment leaves in sheets and ribbons, the way smoke does
        '  vec2 c1=vec2(pn(q+vec2(d*1.3,1.7)),pn(q+vec2(5.2,d*1.3)))-.5;float zc=(pn(q*1.3+vec2(9.1,2.3))-.5)*2.;',
        '  vec3 off=vec3(uSig*uView.x*(.22*e+.8*e*e)*(.85+.3*r1),-uView.y*(.04+.24*pn(q+3.3))*e,(zc*950.+(r3-.5)*260.)*e);',
        '  off.xy+=c1*560.*d+(vec2(r1,r2)-.5)*50.*d;',
        '  p+=off;',
        '  vec2 fa=coverUV(vec2(uv.x,1.-uv.y),pa,uFocA,uZA);vec3 img=texture2D(tA,fa).rgb;if(uLayA>.5)img=layered(fa,img,0.);',
        '  col=mix(img,uSwA*(.82+.36*r4),smoothstep(.04,.5,d));',
        '  a=smoothstep(0.,.06,d)*(1.-smoothstep(.72,1.,d))*mix(1.,step(r4,.42),smoothstep(.04,.28,d));',
        '  }',
        ' }else{',
        // the picture that arrives: from upwind and from far back, slowing as it lands, taking its picture's colour as it settles
        '  if(uHasB<.5){hide();return;}',
        '  if(uFirst>.5&&uEntry>.5&&uEntry<2.5&&uS<.999){hide();return;}',   // condense and kiln bring the first site in without grains
        '  float ar=arrB(uS,uv,T);',
        '  vec4 fl=texture2D(tFluid,vec2(T.x/uView.x,1.-T.y/uView.y));',
        '  float hole=smoothstep(.14,.42,fl.z);vec2 fb=coverUV(vec2(uv.x,1.-uv.y),pa,uFocB,uZB);if(uLayB>.5)hole*=vmask(fb);',
        '  if(ar<=0.||(ar>=1.&&hole<.004)){hide();return;}',
        '  float w=1.-ar;float e=pow(w,1.6);vec2 q=T*.0032+11.;',
        '  if(uStory>.5){',
        '   vec2 cs=vec2(pn(q*1.4+vec2(w*1.6,4.1)),pn(q*1.4+vec2(2.7,w*1.6)))-.5;',
        '   vec2 o=vec2(-uSig*uView.x*(.04*w+.3*w*w)*(.8+.4*r1),uView.y*(.02+.16*pn(q+6.1))*pow(w,1.3));',
        '   o+=cs*vec2(170.,120.)*w+(vec2(r1,r2)-.5)*24.*w;',
        // pour: from the heap, the grains drop and then fan out across the frame, like powder tipped from a spoon
        '   if(pouring()){vec2 S0=uEP+(vec2(r1,r2)-.5)*vec2(16.,8.);float u=1.-pow(w,1.25);vec2 C0=vec2(S0.x+(T.x-S0.x)*.16,S0.y+(T.y-S0.y)*.82);',
        '    vec2 B=(1.-u)*(1.-u)*S0+2.*u*(1.-u)*C0+u*u*T;vec2 cq=vec2(pn(q*1.7+vec2(w*2.2,4.1)),pn(q*1.7+vec2(2.7,w*2.2)))-.5;',
        '    o=B-T+(cq*vec2(110.,50.)+(vec2(r3,r4)-.5)*vec2(30.,14.))*sin(3.1416*u);}',
        '   vec2 dv2=fl.xy*uView*3.;float dl2=length(dv2);vec2 dir2=dl2>.001?dv2/dl2:vec2(0.);',
        '   o+=(dir2*.75+vec2(r1-.5,r2-.5)*1.1)*(26.+110.*r3*r3)*hole*step(.999,ar);',
        '   o.y-=(60.+240.*r4)*mix(.25,1.,r1)*hole*step(.999,ar);',
        '   p.xy+=o;',
        '   vec3 im1=texture2D(tB,fb).rgb;if(uLayB>.5)im1=layered(fb,im1,0.);',
        '   col=mix(uSwB*(.78+.44*r4),im1,smoothstep(.78,.99,ar));',
        '   a=ar<1.?smoothstep(0.,.1,ar)*(1.-smoothstep(.95,1.,ar))*mix(step(r4,.5)*.85,1.,smoothstep(.7,.92,ar)):hole;',
        '   if(pouring()&&ar<1.)a=smoothstep(0.,.03,ar)*(1.-smoothstep(.96,1.,ar))*mix(step(r4,.7),1.,smoothstep(.8,.95,ar));',
        '  }else{',
        '  vec2 c1=vec2(pn(q+vec2(w*1.3,4.1)),pn(q+vec2(2.7,w*1.3)))-.5;float zc=(pn(q*1.3+vec2(3.3,8.7))-.5)*2.;',
        '  vec3 off=vec3(-uSig*uView.x*(.22*e+.75*e*e)*(.85+.3*r1),uView.y*(.04+.2*pn(q+6.1))*e,(zc*1000.-240.+(r3-.5)*260.)*e);',
        '  off.xy+=c1*520.*w+(vec2(r1,r2)-.5)*50.*w;',
        // hover: around the pointer's trail the landed picture lifts off as grains and settles back as the trail fades
        '  vec2 dv=fl.xy*uView*3.;float dl=length(dv);vec2 dir=dl>.001?dv/dl:vec2(0.);',
        '  off+=vec3((dir*.75+vec2(r1-.5,r2-.5)*1.1)*(26.+110.*r3*r3),(80.+340.*r4)*mix(.25,1.,r1))*hole*step(.999,ar);',
        '  p+=off;',
        '  vec3 img=texture2D(tB,fb).rgb;if(uLayB>.5)img=layered(fb,img,0.);',
        '  col=mix(uSwB*(.82+.36*r4),img,smoothstep(.4,.95,ar));',
        '  a=ar<1.?smoothstep(0.,.12,ar)*(1.-smoothstep(.94,1.,ar))*mix(step(r4,.42),1.,smoothstep(.55,.85,ar)):hole;',
        '  }',
        ' }',
        // a lens: grains toward the camera grow and go soft, grains far back shrink into the haze
        ' if(uStory>.5&&uAir<=.001)p.z=0.;',
        ' float F=uLens;if(F-p.z<140.){hide();return;}',
        ' float k=F/(F-p.z);vec2 C=uView*.5;vec2 s=C+(p.xy-C)*k;',
        ' float coc=abs(p.z)*.0105*k;',
        ' float size=uBase*mix(1.,k,.7)*(.8+.45*r4)*(uStory>.5&&uAir<=.001?.82:1.)+coc;',
        ' a*=clamp(uBase*uBase*1.6/(size*size),.035,1.);',
        ' if(p.z<0.)col=mix(col,uGround,clamp(-p.z/3000.,0.,.4));',
        ' if(uShadow>.5){size*=1.6;a*=.8;}',
        ' vec2 kd=max(max(uKeep.xy-s,s-uKeep.zw),0.);a*=mix(.16,1.,smoothstep(0.,40.,length(kd)));',
        ' gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0.,1.);',
        ' gl_PointSize=max(1.,size*uDpr);',
        ' vC=vec4(col,a*mix(1.,.55,uPig));vSoft=clamp(coc/size,0.,1.);',
        '}'].join('\n'),
      fragmentShader: 'precision highp float;varying vec4 vC;varying float vSoft;void main(){if(vC.a<=.003)discard;float d=length(gl_PointCoord-.5);float m=1.-smoothstep(mix(.3,.02,vSoft),.5,d);gl_FragColor=vec4(vC.rgb,vC.a*m);}'
    });
    var points = new THREE.Points(geo, drawMat);
    points.frustumCulled = false; points.renderOrder = 1.5;
    env.scene.add(points);

    // ---------- the picture on the stage ----------
    var stageMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: Object.assign({ uRes: { value: env.res } }, U),
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: [
        'precision highp float;varying vec2 vUv;',
        'uniform sampler2D tA,tB,tFluid,tDye;uniform vec2 uRes;uniform vec4 uRect;',
        'uniform float uS,uHasA,uHasB,uSig,uZA,uZB,uFocA,uFocB,uPig,uLayA,uLayB;uniform vec3 uSwA,uSwB;',
        SHARED,
        'void main(){',
        ' vec2 uv=vec2(vUv.x,1.-vUv.y);float pa=uRect.z/max(uRect.w,1.);float f=frontOf(uv,uSig);',
        ' float aA=uHasA*(1.-smoothstep(0.,.06,departOf(uS,f)));',
        ' vec2 T=uRect.xy+uv*uRect.zw;',
        ' float aB=uHasB*smoothstep(.94,1.,arrB(uS,uv,T));',
        ' float tint=0.,heat=0.,glo=0.;',
        ' if(uFirst>.5&&uEntry>.5&&uEntry<1.5){',
        // condense: the picture comes out of the smoke in its own pigment, first where the smoke is thickest
        '  float den=min(texture2D(tDye,gl_FragCoord.xy/uRes).a,1.);vec2 q=uv*vec2(pa,1.)*2.2;q+=vec2(pn(q*.9+3.),pn(q*.9+8.))*.7;',
        '  float fld=pn(q)*.58+pn(q*3.1+5.)*.27+pn(q*9.+1.)*.15;',
        '  aB=uHasB*smoothstep(fld-.2,fld+.2,uS*1.55-.32+den*.6);tint=1.-smoothstep(.4,.97,uS+den*.12);',
        ' }else if(uFirst>.5&&uEntry>1.5&&uEntry<2.5){',
        // kiln: the ember sets the frame alight from where it landed. Behind the heat the picture cools into its own colours
        '  vec2 ep=(uEP-uRect.xy)/uRect.zw;vec2 dd=(uv-ep)*vec2(pa,1.);vec2 nq=uv*vec2(pa,1.);',
        '  float dist=length(dd)+(pn(nq*4.+2.)*.6+pn(nq*12.+7.)*.4-.5)*.15;',
        '  float far=length(vec2(max(ep.x,1.-ep.x)*pa,max(ep.y,1.-ep.y)))+.1;float R=far*smoothstep(0.,1.,uS)*1.02;',
        '  aB=uHasB*smoothstep(R+.004,R-.035,dist);heat=clamp(1.-(R-dist)/.42,0.,1.)*aB*(1.-smoothstep(.86,1.,uS));',
        '  glo=uHasB*smoothstep(R+.09,R,dist)*(1.-aB)*(1.-smoothstep(.8,1.,uS))*smoothstep(0.,.05,uS);',
        ' }',
        ' float hole=smoothstep(.14,.42,texture2D(tFluid,gl_FragCoord.xy/uRes).z);',
        ' vec2 fa=coverUV(vUv,pa,uFocA,uZA),fb=coverUV(vUv,pa,uFocB,uZB);',
        ' vec3 cA=texture2D(tA,fa).rgb,cB=texture2D(tB,fb).rgb;',
        ' if(uLayA>.5)cA=layered(fa,cA,0.);',
        // on a layered site the pointer lifts the vase, not the room: the wall behind it stays, painted in by the model
        ' if(uLayB>.5){cB=layered(fb,cB,hole);aB*=1.-hole*step(uLX,fb.x);}else aB*=1.-hole;',
        ' if(tint>0.)cB=mix(cB,uSwB*.9+.08,tint*.8);',
        ' if(heat>0.){vec3 hc=mix(vec3(.46,.09,.03),vec3(.97,.42,.1),smoothstep(.12,.55,heat));hc=mix(hc,vec3(1.,.88,.64),smoothstep(.74,1.,heat));cB=mix(cB,hc,smoothstep(0.,.42,heat));}',
        ' if(glo>0.){float ga=glo*.38;cB=(cB*aB+vec3(.95,.5,.2)*ga)/max(aB+ga,.001);aB=aB+ga*(1.-aB);}',
        ' float al=aA+aB*(1.-aA);',
        ' if(al<=.001)discard;',
        ' if(uPig>.5){gl_FragColor=vec4(mix(uSwB,uSwA,aA/max(al,.001)),al);return;}',
        ' gl_FragColor=vec4((cA*aA+cB*aB*(1.-aA))/al,al);',
        '}'].join('\n')
    });
    var stage = new THREE.Mesh(env.unit, stageMat);
    stage.renderOrder = 1; stage.frustumCulled = false;
    env.scene.add(stage);

    // ---------- each frame ----------
    // st: { P, N, rect:{x,y,w,h}, W, H, sig, tex:[], sw:[], foc:[], time, fluid, air, band:[top,h], kmh }
    var out = { j: 0, s: 0, cur: -1, front: null, hold: false };
    var airOff = 0;
    // v09: one site can be drawn from layers. cfg: { i, tex: [plate, shadow, vase], rects: [r0, r1, r2], crop, lx, edge, dv }
    var LAY = null, look = { x: 0, y: 0 };
    var CAM = { x: 0.18, y: 0.03, mx: 0.08, my: 0.03 };   // the camera's drift over the chapter, and how far it follows the pointer
    function layers(cfg) {
      LAY = cfg;
      U.tL0.value = cfg.tex[0]; U.tL1.value = cfg.tex[1]; U.tL2.value = cfg.tex[2];
      U.uR0.value.fromArray(cfg.rects[0]); U.uR1.value.fromArray(cfg.rects[1]); U.uR2.value.fromArray(cfg.rects[2]);
      U.uCrop.value.fromArray(cfg.crop); U.uLX.value = cfg.lx; U.uEdge.value = cfg.edge; U.uDV.value = cfg.dv;
    }
    function update(st) {
      var P = st.P, N = st.N, j, s;
      if (P < -0.25) { j = 0; s = 0; }
      else if (P > N + 0.25) { j = N; s = 1; }
      else {
        var jr = Math.round(P);
        if (Math.abs(P - jr) <= 0.25) { j = jr; s = (P - jr + 0.25) / 0.5; }   // between two sites
        else { j = Math.floor(P); s = 1; }                                       // holding one: its own arrival, finished
      }
      j = Math.max(0, Math.min(N, j));
      var A = j - 1, B = j;
      var hasA = A >= 0 && st.tex[A] ? 1 : 0, hasB = B < N && st.tex[B] ? 1 : 0;
      if (P < -0.25) hasB = 0;
      function zoom(k) { return 1 - 0.045 * Math.max(0, Math.min(1, (P - (k - 0.25)) / 1.5)); }
      U.tA.value = hasA ? st.tex[A] : null; U.tB.value = hasB ? st.tex[B] : null;
      if (!U.tA.value) { U.tA.value = U.tB.value; hasA = 0; }
      if (!U.tB.value) { U.tB.value = U.tA.value; hasB = 0; }
      if (!U.tA.value) { stage.visible = false; points.visible = st.air > 0.001; }
      else { stage.visible = true; points.visible = true; }
      U.uHasA.value = hasA; U.uHasB.value = hasB; U.uS.value = s; U.uSig.value = st.sig;
      var li = LAY ? LAY.i : -9;
      U.uLayA.value = hasA && A === li ? 1 : 0; U.uLayB.value = hasB && B === li ? 1 : 0;
      if (LAY) {
        var lk = st.look || { x: 0, y: 0 }, kl = 1 - Math.exp(-(st.dt || 0.016) * 2.6);
        look.x += (lk.x - look.x) * kl; look.y += (lk.y - look.y) * kl;
        var t = Math.max(0, Math.min(1, (P - (li - 0.25)) / 1.5)) * 2 - 1;
        U.uCam.value.set(t * CAM.x - look.x * CAM.mx, t * CAM.y - look.y * CAM.my);
      }
      if (A >= 0) { U.uZA.value = zoom(A); U.uFocA.value = st.foc[A]; U.uSwA.value.set(st.sw[A][0], st.sw[A][1], st.sw[A][2]); }
      if (B < N) { U.uZB.value = zoom(B); U.uFocB.value = st.foc[B]; U.uSwB.value.set(st.sw[B][0], st.sw[B][1], st.sw[B][2]); }
      var r = st.rect;
      U.uRect.value.set(r.x, r.y, r.w, r.h); U.uView.value.set(st.W, st.H);
      U.tFluid.value = st.fluid; U.uTime.value = st.time;
      var en = st.entry || { mode: 0 };
      U.uEntry.value = en.mode || 0; U.uFirst.value = (en.mode && j === 0 && !hasA) ? 1 : 0;
      if (en.pt) U.uEP.value.set(en.pt[0], en.pt[1]);
      U.tDye.value = st.dye || st.fluid;
      if (st.keep) U.uKeep.value.set(st.keep[0], st.keep[1], st.keep[2], st.keep[3]); else U.uKeep.value.set(-9, -9, -9, -9);
      stage.scale.set(r.w, r.h, 1);
      stage.position.set(r.x + r.w / 2 - st.W / 2, st.H / 2 - (r.y + r.h / 2), 0);
      // air
      airOff += (34 + Math.min(st.kmh, 125) * 7) * st.dt;
      U.uAirOff.value = airOff; U.uAir.value = (j === N && s >= 1) ? st.air : 0;
      U.uBand.value.set(st.band[0], st.band[1], 0, 0);
      out.j = j; out.s = s; out.hold = s >= 1 && hasB; out.hasA = hasA; out.hasB = hasB; out.cur = hasB && s > 0.5 ? B : (hasA ? A : B);
      // where the departing front is, for a breath of coloured smoke
      out.front = null;
      if (hasA && s > 0.02 && s < 0.8) {
        var fx = Math.min(1, s / 0.55);
        out.front = { x: r.x + (st.sig > 0 ? fx : 1 - fx) * r.w, y: r.y + r.h * (0.25 + 0.5 * Math.random()), col: st.sw[A], amt: Math.sin(Math.min(1, s / 0.8) * Math.PI) };
      }
      return out;
    }

    return {
      update: update, points: points, stage: stage, count: G, layers: layers, cam: CAM,
      setDpr: function (d) { U.uDpr.value = d; },
      shadowPass: function (on, dpr) { U.uShadow.value = on ? 1 : 0; U.uDpr.value = dpr; }
    };
  };
})();
