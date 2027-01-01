// Astra. orbit circles five prints, chute follows a curtain of pigment,
// folio opens two leaves. The original camera paths are still selectable.
// v12, round seven: the work in 3D space. ?world=fall|deep|drift
//
// Instead of one fixed frame where the sites change one by one, the five works hang in one persistent place and the
// scroll moves a camera through it (build-threejs-scroll-worlds: one world, one reversible scroll state). Far away a
// work is a cloud of its own pigment in the haze. As you come near, the cloud condenses into the picture. When you
// leave it, the wind takes it apart again (the same erosion function for the picture and its grains, evaluated at the
// rest position in both, as in hover-particle-dissolve and v05's stage).
//
//   fall   top to bottom. The camera sinks down a tall shaft. The works fall like sheets of paper, turning edge-on
//          between holds with a sideways slip tied to the turn (3d-falling-leaves). Pigment arrives from above like
//          rain, and leaves falling.
//   deep   Z depth. The camera flies forward down a corridor of smoke, weaving left and right. Works ahead are clouds in
//          the haze (sfumato: far is soft and pale). The one you pass breaks up and streams past the lens.
//   drift  left and right. The wind carries the camera sideways along prints hung on threads at different depths.
//          Near things pass fast, far things slowly (endless-riding-parallax). The prints flutter with the live wind.
//
// Everything is worked out from the chapter's scroll position P (the same P the old stage used: holds at k+0.2..k+0.75),
// so it plays the same forwards and backwards. The meshes live in the page's own scene (orthographic, in pixels) and do
// their own perspective projection with uVP, so they land in the content layer and the smoke and shadows see them.
(function () {
  'use strict';

  var SHARED = [
    'uniform mat4 uVP;uniform vec3 uCam;uniform float uOffY,uMode,uSig,uTime,uRefD,uFogK,uK;uniform vec2 uClip,uView;uniform vec4 uKeep;uniform float uCaption;',
    // the project copy beside the work stays readable: grains thin out over it, as they do on the old stage
    'float keepK(vec4 c){vec2 s=vec2((c.x/c.w*.5+.5)*uView.x,(1.-c.y/c.w)*.5*uView.y);vec2 d=max(max(uKeep.xy-s,s-uKeep.zw),0.);return 1.-.88*uCaption*(1.-smoothstep(0.,mix(26.,.092*uView.y,1.-uCaption),length(d)));}',
    'float wh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}',
    // the order a picture lands in: fall from the top edge, deep from the middle out, drift from the windward side
    'float frontW(vec2 uv){float n=wn(uv*vec2(2.6,1.9)+7.)*.62+wn(uv*vec2(8.,6.)+3.)*.38;float f;',
    ' if(uMode>4.5)f=mod(uK,2.)>.5?1.-uv.x:uv.x;else if(uMode>3.5)f=1.-uv.y;else if(uMode>2.5)f=length((uv-.5)*vec2(1.4,1.));else if(uMode<.5)f=1.-uv.y;else if(uMode<1.5)f=length((uv-.5)*vec2(1.6,1.))*1.05;else f=uSig>0.?uv.x:1.-uv.x;',
    ' return clamp(f*.7+n*.42-.12,0.,1.);}',
    // and the order it leaves in: fall from the bottom, deep from the side nearest the lens, drift windward first again
    'float frontD(vec2 uv){float n=wn(uv*vec2(3.1,2.2)+1.3)*.6+wn(uv*vec2(9.,7.)+5.)*.4;float f;',
    ' if(uMode>4.5)f=mod(uK,2.)>.5?uv.x:1.-uv.x;else if(uMode>2.5)f=uv.y;else if(uMode<.5)f=uv.y;else if(uMode<1.5)f=uSig>0.?uv.x:1.-uv.x;else f=uSig>0.?uv.x:1.-uv.x;',
    ' return clamp(f*.7+n*.42-.12,0.,1.);}',
    'float landP(float a,float f){return clamp((a-f*.55)/.45,0.,1.);}',
    'float leaveP(float d,float f){return clamp((d-f*.5)/.5,0.,1.);}',
    // a work: centre, its two edges as vectors, its normal. Hung works flutter from the top edge, the free edge most
    'uniform vec3 uC,uR,uU,uNr;uniform float uFlut;',
    'vec3 placeW(vec2 uv){vec3 p=uC+uR*(uv.x-.5)+uU*(uv.y-.5);float hang=1.-uv.y;',
    ' float w=sin(uv.x*3.1+uTime*1.7+uK*2.)*.5+sin(uv.x*7.3-uTime*2.9+uK)*.25+sin(uTime*1.1+uK*3.)*.6;',
    ' return p+uNr*uFlut*hang*hang*w;}',
    'vec4 proj(vec3 p){vec4 c=uVP*vec4(p,1.);c.y-=uOffY*c.w;return c;}',
    // the stage slides in and out like any section: nothing of the world shows outside it
    'float clipK(float sy){float f=uView.y*.1;return smoothstep(uClip.x,uClip.x+f,sy)*(1.-smoothstep(uClip.y-f,uClip.y,sy));}',
    'float fogOf(float dist){return 1.-exp(-max(dist-uRefD*1.15,0.)*uFogK);}'
  ].join('\n');

  window.SfumoWorld = function (env) {
    var THREE = env.THREE, touch = env.touch, N = env.N, MODE = env.mode;
    var MI = { fall: 0, deep: 1, drift: 2, orbit: 3, chute: 4, folio: 5 }[MODE];
    var mixPath = MI >= 3, smooth = THREE.MathUtils.smoothstep;
    // Artwork is registered in 1600 x 1000 print coordinates. The foreground
    // has its own projection. Track its contact point on the receiving plane.
    function plateSet() {
      const u = {uLayered:{value:0},uPhotoShift:{value:new THREE.Vector2()},
        uOrigin:{value:new THREE.Vector2()},uPose:{value:new THREE.Vector4()},uGlass:{value:new THREE.Matrix3()},
        uGroundArt:{value:new THREE.Matrix3()},uGlint:{value:0}};
      for (const n of ['tL0','tL1','tL2','uR0','uR1','uR2','uLX','uEdge','uDV','uCrop'])
        u[n]={value:n[0]==='t'?null:n==='uCrop'||n.startsWith('uR')?new THREE.Vector4():0};
      return u;
    }
    function layers(cfg) {
      const w=works[cfg.i], u=w.plates;
      const art=cfg.depthArt;
      if (art) {
        w.art=art;
        u.uLayered.value=2;
        u.uGlint.value=art.glint;
        u.uOrigin.value.fromArray(art.pivot);
      } else {
        u.uCrop.value.fromArray(cfg.crop); u.uLX.value=cfg.lx;
        u.uEdge.value=cfg.edge; u.uDV.value=cfg.dv; u.uLayered.value=1;
      }
      cfg.tex.forEach((t,k)=>{
        u['tL'+k].value=t;
        u['uR'+k].value.fromArray((art||cfg).rects[k]);
      });
    }
    function projectArt(w,pass,t) {
      const u=w.plates, art=w.art;
      if (!art) {
        if(w.k===0) u.uPhotoShift.value.set(Math.max(-.026,Math.min(.026,(pass-.47)*.052-look.x*.018)),.008*look.y+.002*Math.sin(t*.8));
        return;
      }
      // A longer landing than the pigment wash. A head start on the next turn.
      // The entire path can be sought backwards without replaying a tween.
      const enter=1-smooth(pass,w.k ? -.055 : .052,.385), leave=smooth(pass,.535,.925);
      const turn=leave-enter, flight=enter+leave, hold=1-flight;
      const x=look.x*hold, y=look.y*hold;
      const dx=art.travel*turn-art.sway*x;
      const dy=art.rise*flight+art.bob*Math.sin(t*.88+1.4*w.k)+y*art.sway*.28;
      const spin=art.roll*turn+art.lean*x;
      const size=1-.265*enter-.125*leave-.013*y;
      const yaw=.41*turn-.17*x, pitch=.095*y-.12*turn;
      const c=Math.cos(spin), s=Math.sin(spin);
      const a=size*Math.cos(yaw), b=size*Math.cos(pitch);
      // Project a tilted plane through a short lens, then invert for sampling.
      // The two inverses map the same base pixel back onto the same contact.
      u.uPose.value.set(dx,dy,size,turn-x*.55);
      const kx=Math.sin(yaw)/1740, ky=Math.sin(pitch)/1740;
      u.uGlass.value.set(a*c,-b*s,0,a*s,b*c,0,kx,ky,1).invert();
      // The watch banks around its face. Project the point underneath the
      // strap separately, so the shadow follows that contact, not the dial.
      const hx=art.contactX||0, hy=art.contactY||0;
      const depth=1+kx*hx+ky*hy;
      const tx=(a*c*hx-b*s*hy)/depth-size*hx;
      const ty=(a*s*hx+b*c*hy)/depth-size*hy;
      const skew=turn*.19;
      u.uGroundArt.value.set(size,skew,tx-skew*hy,0,size,ty,0,0,1).invert();
    }
    // Sample identical foreground pixels on the sheet and in the loose pigment.
    // Inputs are premultiplied so even the softest edges survive minification.
    const PRINT = `
      uniform float uLayered,uGlint;
      uniform sampler2D tL0,tL1,tL2;
      uniform vec4 uR0,uR1,uR2,uPose;
      uniform vec2 uOrigin;
      uniform mat3 uGlass,uGroundArt;
      vec4 lt(sampler2D t,vec4 r,vec2 p){
        vec2 l=(p-r.xy)/r.zw;
        vec4 c=texture2D(t,vec2(l.x,1.-l.y));
        vec2 i=step(0.,l)*step(l,vec2(1.));return c*i.x*i.y;
      }
      vec3 printArt(vec2 uv,vec3 base){
        vec2 p=vec2(uv.x,1.-uv.y)*vec2(1600.,1000.);
        vec4 room=lt(tL0,uR0,p);
        vec3 c=mix(base,room.rgb,room.a);
        vec3 q=vec3(p-uOrigin-uPose.xy,1.);
        vec3 floorUV=uGroundArt*q;
        vec4 ground=lt(tL1,uR1,uOrigin+floorUV.xy);
        c=c*(1.-ground.a)+ground.rgb;
        vec3 inv=uGlass*q;
        vec2 gl=uOrigin+inv.xy/max(.2,inv.z);
        vec4 piece=lt(tL2,uR2,gl);
        vec2 local=(gl-uR2.xy)/uR2.zw;
        float ray=local.x+local.y*.24-.62-uPose.w*.79;
        float glint=1.-smoothstep(0.,.21,abs(ray));
        piece.rgb+=uGlint*glint*glint*piece.a*(.24+piece.rgb)*(.3+abs(uPose.w));
        return c*(1.-piece.a)+piece.rgb;
      }
    `;
    var scene = env.scene;
    var PW = 1.6, PH = 1.0;   // a work is a 16:10 sheet, 1.6 by 1 world units

    // ---------- the layout of the world ----------
    // W: where each work hangs. yaw: which way it faces. eps: how far off its normal the camera looks at it when it holds
    // Leave a slender strip of air between the adjacent sheet edges.
    var stepAngle = 2 * Math.PI / N, radius = (PW * .5) / Math.tan(stepAngle * .5) + .10;
    var L = { W: [], yaw: [], eps: [], name: [] };
    for (var k = 0; k < N; k++) {
      if (MI === 0) { L.W.push(new THREE.Vector3([0.3, -0.32, 0.36, -0.28, 0.24][k % 5], -k * 3.7, [0, -0.7, 0.25, -1.0, -0.35][k % 5])); L.yaw.push([-0.06, 0.08, -0.07, 0.06, -0.05][k % 5]); L.eps.push([0.11, -0.12, 0.1, -0.11, 0.09][k % 5]); }
      else if (MI === 1) { L.W.push(new THREE.Vector3([1.0, -1.05, 1.0, -0.95, 0.95][k % 5], [0, 0.22, -0.14, 0.2, -0.08][k % 5], -k * 5.2)); L.yaw.push([-0.22, 0.24, -0.2, 0.2, -0.18][k % 5]); L.eps.push([0.2, -0.21, 0.18, -0.18, 0.16][k % 5]); }
      else if (MI===3) {
        var angle=k*stepAngle;
        L.W.push(new THREE.Vector3(radius*Math.sin(angle),0,radius*Math.cos(angle)));
        L.yaw.push(angle); L.eps.push(0);
      }
      else if (mixPath) {
        var x = MI===4 ? .64*Math.sin(k*2.5) : (k%2?1.34:-1.34);
        var y = MI===4 ? -3.46*k : -.82*k;
        L.W.push(new THREE.Vector3(x,y,-k*(MI===4?2.18:1.88)));
        L.yaw.push((k%2?1:-1)*(touch?.048:.125)); L.eps.push(-L.yaw[k]);
      }
      else { L.W.push(new THREE.Vector3(k * 3.5, [0, 0.16, -0.1, 0.2, -0.05][k % 5], [0, -1.0, 0.3, -1.5, -0.45][k % 5])); L.yaw.push([0.1, -0.09, 0.12, -0.1, 0.07][k % 5]); L.eps.push([-0.1, 0.11, -0.1, 0.11, -0.09][k % 5]); }
    }

    // ---------- grains: one geometry for every work, a jittered grid over the sheet ----------
    var G = Math.floor((touch ? 28000 : 55000) / N);
    var gw = Math.round(Math.sqrt(G * 1.6)), gh = Math.ceil(G / gw); G = gw * gh;
    var aUV = new Float32Array(G * 2), aSeed = new Float32Array(G * 4), gpos = new Float32Array(G * 3);
    for (var i = 0; i < G; i++) {
      aUV[i * 2] = ((i % gw) + Math.random()) / gw; aUV[i * 2 + 1] = (Math.floor(i / gw) + Math.random()) / gh;
      aSeed[i * 4] = Math.random(); aSeed[i * 4 + 1] = Math.random(); aSeed[i * 4 + 2] = Math.random(); aSeed[i * 4 + 3] = Math.random();
    }
    var ggeo = new THREE.BufferGeometry();
    ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
    ggeo.setAttribute('aUV', new THREE.BufferAttribute(aUV, 2));
    ggeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));

    // uniforms every material shares
    var S = {
      uVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uOffY: { value: 0 }, uMode: { value: MI }, uSig: { value: 1 }, uTime: { value: 0 },
      uCaption: { value: 1 }, uKeep: { value: new THREE.Vector4(-9, -9, -9, -9) }, uRefD: { value: 2.5 }, uFogK: { value: mixPath ? .112 : MI === 1 ? .16 : .3 }, uClip: { value: new THREE.Vector2(0, 1) }, uView: { value: new THREE.Vector2(1, 1) },
      uPig: env.pig, uPaper: { value: env.paper }, uRes: { value: env.res }, tFluid: { value: null }, uDpr: { value: env.dpr }, uBase: { value: touch ? 1.55 : 1.9 }
    };
    function own(extra) { var u = {}; for (var q in S) u[q] = S[q]; for (var e in extra) u[e] = extra[e]; return u; }
    function perWork(k) {
      return { uC: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uNr: { value: new THREE.Vector3(0, 0, 1) }, uFlut: { value: 0 }, uK: { value: k },
        uA: { value: 0 }, uD: { value: 0 }, uPre: { value: 0 }, uSw: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, tMap: { value: null }, uHas: { value: 0 }, uTile: { value: k } };
    }

    // Orbit only. These four octaves belong to the sheet, so the texture stays
    // still on a slow scroll and on reversal. One lookup for paper and dust.
    function pigmentNoise() {
      var side=256, pixels=new Uint8Array(side*side*4), seed=961;
      [4, 11, 29, 90].forEach(function(n,ch) {
        var grid=new Float32Array(n*n);
        for(var i=0;i<grid.length;i++){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          grid[i]=seed/4294967296;
        }
        for(var y=0;y<side;y++){
          var v=n*y/side, j=Math.floor(v), y0=j*n, y1=((j+1)%n)*n;
          v-=j; v*=v*(3-2*v);
          for(var x=0;x<side;x++){
            var u=n*x/side, k=Math.floor(u), next=(k+1)%n;
            u-=k; u*=u*(3-2*u);
            var lo=grid[y0+k]*(1-u)+grid[y0+next]*u;
            var hi=grid[y1+k]*(1-u)+grid[y1+next]*u;
            pixels[4*(side*y+x)+ch]=Math.round(255*(lo*(1-v)+hi*v));
          }
        }
      });
      var tex=new THREE.DataTexture(pixels,side,side,THREE.RGBAFormat);
      tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
      tex.minFilter=tex.magFilter=THREE.LinearFilter;
      tex.needsUpdate=true;
      return tex;
    }
    var orbit=MI===3;
    if(orbit) {
      S.tWash={value:pigmentNoise()};
      S.uArc={value:0};
    }
    // x is the share of surface that has loosened. y is its travel through
    // space. The eroding margin meets the inner wash with a smooth minimum.
    var WASH=orbit ? `
      uniform sampler2D tWash;
      uniform float uArc;
      vec2 wash(vec2 uv,float arrive,float leave){
        float t=max(1.-arrive,leave);
        if(t<=0.)return vec2(0.);
        if(t>=1.)return vec2(1.);
        vec2 p=(uv-.5)*vec2(1.6,1.);
        vec2 q=mat2(.93,.37,-.37,.93)*p+uK*vec2(.618,.337);
        vec4 n=texture2D(tWash,q)-.5;
        // Corners loosen first. The same physical width applies on both axes.
        vec2 inset=abs(p)-vec2(.8,.5)+.19;
        float rim=.19-length(max(inset,vec2(0.)))-min(max(inset.x,inset.y),0.);
        // Loosen the perimeter immediately, then let broad eddies eat
        // through the print. Keep a recognisable centre during the turn.
        float slope=2.08+.98*n.x+.61*n.y;
        float border=rim*slope-.086;
        float drift=dot(n,vec4(.194,.137,.091,.068));
        float life=leave>0.? .57+.25*p.x+.17*p.y : .638-.51*length(p*vec2(.79,1.));
        float overlap=max(.19-abs(life-border),0.);
        life=min(life,border)-overlap*overlap/.76;
        life+=drift*mix(.36,1.,smoothstep(0.,.087,rim));
        float band=.143+.047*n.y;
        float lift=smoothstep(0.,.079+.037*n.z,t);
        float loosen=smoothstep(-band,band,t-life)*lift;
        // A fine, early loss of pigment across the whole face prevents a
        // rigid paper cutout from surviving behind the travelling grains.
        float dust=smoothstep(0.,.74,t)*(.39+.35*n.y+.14*n.w);
        loosen+=dust*(1.-loosen);
        float fly=smoothstep(-band,1.-life,t-life)*lift;
        return vec2(loosen,max(fly,dust*.34));
      }
    ` : '';

    var PLANE_VS = ['precision highp float;', SHARED, 'varying vec2 vUv;varying float vDist,vSy;',
      'void main(){vUv=uv;vec3 p=placeW(uv);vDist=length(p-uCam);vec4 c=proj(p);vSy=(1.-c.y/c.w)*.5*uView.y;gl_Position=c;}'].join('\n');
    var PLANE_FS = ['precision highp float;', SHARED, WASH,
      PRINT, 'uniform vec4 uCrop; uniform vec2 uPhotoShift; uniform float uLX,uEdge,uDV;',
    'vec2 lp(vec2 fu){return vec2(uCrop.x+fu.x/uLX*uCrop.z,uCrop.y+(1.-fu.y)*uCrop.w);}',
    'vec2 lo(float d){return uPhotoShift*(d-.15);}',
    'float ld(float y){return clamp((y-uEdge)/(1.-uEdge),0.,1.);}',
    // lift: how much of the vase has been lifted off by the pointer. Behind it is the wall the model painted in.
    'vec3 layered(vec2 fu,vec3 fl0,float lift){vec2 p=lp(fu);vec2 pr=p-lo(ld(p.y));',
    ' vec3 c=texture2D(tL0,vec2(clamp((pr.x-uR0.x)/uR0.z,0.,1.),1.-clamp((pr.y-uR0.y)/uR0.w,0.,1.))).rgb;',
    ' vec4 s=lt(tL1,uR1,pr);c=c*(1.-s.a)+s.rgb;',
    ' vec4 v=lt(tL2,uR2,p-lo(uDV))*(1.-lift);return mix(c*(1.-v.a)+v.rgb,fl0,step(uLX,fu.x));}',
      'uniform sampler2D tMap,tFluid;uniform vec2 uRes;uniform float uA,uD,uPig,uHas;uniform vec3 uSw,uPaper;',
      'varying vec2 vUv;varying float vDist,vSy;',
      'void main(){',
      orbit ? `
        float cover=1.-wash(vUv,uA,uD).x;
        // Fine dry pigment stays attached to the print as it tilts.
        float tooth=wh(floor(vUv*vec2(1170.,732.))+.37*uK);
        float al=cover*(1.+1.57*(tooth-.5)*(1.-cover))*uHas;
        float inset=min(min(vUv.x,1.-vUv.x)*1.6,min(vUv.y,1.-vUv.y));
        float fray=smoothstep(0.,.067,max(1.-uA,uD));
        al*=mix(1.,smoothstep(0.,.056+.041*tooth,inset),fray);
      ` :
        ' float lp=landP(uA,frontW(vUv));float al=smoothstep(.9,1.,lp)*uHas;al*=1.-smoothstep(0.,.08,leaveP(uD,frontD(vUv)));',
      ' float hole=smoothstep(.14,.42,texture2D(tFluid,gl_FragCoord.xy/uRes).z);al*=1.-hole;',
      ' float fg=fogOf(vDist);al*=(1.-fg*.92)*clipK(vSy);',
      orbit ? '' :
      ' if(uMode>.5){vec2 xy=gl_FragCoord.xy/uRes*vec2(1.,-1.)+vec2(0.,1.);vec2 d=xy*uView;float mask=uView.x<900.?uKeep.y-d.y:d.x-uKeep.z;al*=mix(1.,.07+.93*smoothstep(-34.,16.,mask),smoothstep(.0,.23,max(1.-uA,uD)));}',
      ' if(al<=.002)discard;',
      // far sheets go soft before they go pale: the mip level rises with distance, which is the sfumato itself
      ' vec3 c=texture2D(tMap,vUv,clamp((vDist-uRefD)*.8,0.,3.2)).rgb;',
      // the back of a sheet is paper, with the picture showing faintly through it
      ' if(uLayered>1.5)c=printArt(vUv,c);else if(uLayered>.5)c=layered(vUv,c,0.);',
      ' if(!gl_FrontFacing)c=mix(uPaper*.97,c,.14);',
      ' if(uMode>2.5){float turn=clamp(1.-dot(uNr,normalize(uCam-uC)),0.,1.);float tooth=wh(floor(vUv*vec2(1480.,935.)));',
      ' c*=1.-turn*(.07+.18*vUv.y+.05*tooth);}',
      orbit ? `
        // A broad falloff across the receding paper, a hairline of
        // reflected light on the near edge. Both disappear at rest.
        float rake=dot(normalize(uCam-uC),normalize(uR));
        float edge=.5-(vUv.x-.5)*smoothstep(0.,.36,abs(rake))*sign(rake);
        float rim=1.-smoothstep(.0,.0035,edge);
        c*=1.-uArc*.25*smoothstep(.04,1.,edge);
        c+=uArc*(.048*exp(-edge*7.)+.19*rim)*mix(vec3(1.),uSw,.25);
      ` : '',
      ' c=mix(c,uPaper,fg*.45);',
      ' if(uPig>.5){gl_FragColor=vec4(uSw,al);return;}',
      ' gl_FragColor=vec4(c,al);}'].join('\n');

    var GRAIN_VS = ['precision highp float;', SHARED, WASH, PRINT,
      'attribute vec2 aUV;attribute vec4 aSeed;',
      'uniform sampler2D tFluid,tAtlas;uniform float uA,uD,uPre,uDpr,uBase,uPig,uHas,uTile,uN;uniform vec3 uSw,uPaper;',
      'varying vec4 vC;varying float vSoft;',
      'void hide(){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vC=vec4(0.);vSoft=0.;}',
      'void main(){',
      ' vec2 uv=aUV;float r1=fract(aSeed.x+uK*.137),r2=fract(aSeed.y+uK*.291),r3=fract(aSeed.z+uK*.413),r4=aSeed.w;',
      orbit ? ' vec2 wet=wash(uv,uA,uD);float lp=uD>0.?1.:1.-wet.y,dp=uD>0.?wet.y:0.;' :
        ' float lp=landP(uA,frontW(uv)),dp=leaveP(uD,frontD(uv));',
      ' if(uHas<.5||dp>=1.){hide();return;}',
      ' vec3 home=placeW(uv);',
      ' vec4 hc=proj(home);vec2 hs=vec2(hc.x/hc.w*.5+.5,hc.y/hc.w*.5+.5);',
      ' float hole=hc.w>0.?smoothstep(.14,.42,texture2D(tFluid,hs).z):0.;',
      ' if(lp>=1.&&dp<=0.&&hole<.004){hide();return;}',
      ' vec2 q=uv*vec2(2.2,1.4)+uK*3.1;vec2 c1=vec2(wn(q+vec2(uTime*.05,1.7)),wn(q+vec2(5.2,uTime*.05)))-.5;float zc=(wn(q*1.3+vec2(9.1,2.3))-.5)*2.;',
      ' vec3 off=vec3(0.);float w=1.-lp,e=pow(dp,1.4);',
      ' if(dp>0.){',
      '  if(uMode>4.5)off=vec3((uv.x-.5)*1.7+c1.x,-(.2+1.7*r2),1.6*r3)*e;',
      '  else if(uMode>3.5)off=vec3(.3*c1.x+.18*sin(uv.x*8.+e*6.),-1.2-3.7*r2,-.25-1.9*r1)*e;',
      '  else if(uMode>2.5){float t=(uv.x+r1*.26+e*.86)*6.283;float rad=.41+r2*.59;off=vec3(rad*cos(t),rad*sin(t)-.73,-.5-3.3*r3)*e;}',
      '  else if(uMode<.5)off=vec3(uSig*.5*e+(r1-.5)*.9*dp+c1.x*.6*dp,-(.5+3.*r2)*e,(r3-.5)*.7*dp);',
      '  else if(uMode<1.5)off=vec3(-uC.x*(.5+.8*r1)*e+uSig*.4*e+c1.x*.9*dp,(.15+.45*r2)*e+c1.y*.7*dp,-(1.2+2.8*r1)*e+zc*.4*dp);',
      '  else off=vec3(uSig*(.9+3.*r1)*e,(.2+.5*r2)*e+c1.y*.5*dp,zc*.9*dp);',
      ' }else if(lp<1.){',
      '  float ww=pow(w,1.25);',
      '  if(uMode>4.5)off=vec3(c1.x*.53,.55+r2+sin(uv.x*5.)*.33,zc*.6)*ww;',
      '  else if(uMode>3.5)off=vec3(.28*c1.x+.065*sin(uv.y*4.+r2*2.),.2+2.7*r2,.48*zc)*ww;',
      '  else if(uMode>2.5){float t=(uv.y+uv.x*.6+.12*r1-w*.68)*6.283;off=vec3(cos(t)*1.05+c1.x,sin(t)*.89+.45+c1.y,1.8*r3)*ww;}',
      '  else if(uMode<.5)off=vec3(uSig*.35*ww+(r1-.5)*.8*w+c1.x*.5*w,(.35+2.8*r2)*pow(w,1.5),(r3-.5)*.8*w);',
      '  else if(uMode<1.5)off=vec3(c1.x*1.7,c1.y*1.3,zc*1.1+(r3-.5)*.5)*ww;',
      '  else off=vec3(-uSig*(.7+2.8*r1)*ww,c1.y*.7*w+(r2-.5)*.25*w,zc*.9*w);',
      ' }',
      // Most pigment stays at its source while a few flecks catch the current.
      orbit ? `
        float flight=max(w,dp);
        float seed=fract(r4*8.17+r1);
        float reach=.065+.42*seed*seed+.54*smoothstep(.89,1.,seed);
        off*=mix(reach,1.,smoothstep(.06,.89,flight));
        // Break up the outline in small currents. Some grains turn back
        // across the print before joining the spiral farther from it.
        vec2 local=(uv-.5)*vec2(1.6,1.);
        vec2 wind=vec2(c1.x-.35*c1.y,c1.y+.35*c1.x);
        float eddy=wet.x*(1.-smoothstep(.31,.9,flight));
        float spread=(.112+.54*sqrt(flight))*(.32+1.05*seed);
        off.xy+=eddy*(spread*(vec2(r1,r2)-.5+wind)+local*(.16*seed-.118));
        off.z+=eddy*spread*(r3-.5);
        if(uD>0. && uPre>.9){
          // At the last station the grains are free of the rotating sheet.
          // Nearby samples share a curl, with independent depth and reach.
          float release=smoothstep(0.,.52,flight);
          float turn=6.283*(uv.y*.83+uv.x*.42+.083*uTime)+3.8*flight;
          vec2 stream=vec2(cos(turn),sin(turn));
          off.xy+=release*(stream*(.19+.28*seed)+.65*wind+vec2(r1-.5,r2-.5)*.62);
          off.z+=release*(r3-.5)*.67;
        }
      ` : '',
      // the pointer lifts a landed picture into grains around its trail, toward the lens, and lets them settle back
      ' off+=vec3((r1-.5)*.18,.08+.3*r2,.15+.35*r3)*hole*step(.999,lp)*(1.-step(.001,dp));',
      ' vec3 p=home+off;',
      ' float dist=length(p-uCam);vec4 c=proj(p);',
      ' if(c.w<.06){hide();return;}',
      ' vec3 tc=texture2D(tAtlas,vec2((uTile+uv.x)/uN,uv.y)).rgb;if(uLayered>1.5)tc=printArt(uv,tc);vec3 sw=uSw*(.8+.4*r4);',
      ' if((uMode>2.5||abs(uMode-1.)<.1)&&uPaper.x<.5)sw=mix(sw,sqrt(sw)*1.36+vec3(.095,.09,.11),.74);',
      ' vec3 col;float a;',
      orbit ? `
        col=tc;a=hole;
        if(uD>0.||uA<1.){
          float floatAway=smoothstep(.03,.6,flight);
          float closeAlpha=(.63+.37*r4)*wet.x*(1.-.35*seed);
          float airAlpha=mix(.51,.81,r4)*uPre;
          col=mix(tc,sw,smoothstep(.038,.47,flight));
          a=mix(closeAlpha,airAlpha,floatAway);
          if(uD>0.)a*=1.-smoothstep(.43,.97,dp);
          float fringe=smoothstep(.27,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
          a*=1.-fringe*(.40+.39*seed)*(1.-smoothstep(.21,.65,flight));
          a=max(a,hole*(1.-wet.x));
        }
      ` : `
        if(dp>0.){col=mix(tc,sw,smoothstep(.04,.4,dp));a=(1.-smoothstep(.62,1.,dp))*mix(1.,.35+.65*step(r4,.55),smoothstep(.05,.3,dp));}
        else if(lp<1.){col=mix(sw,tc,smoothstep(.5,.95,lp));a=mix((.4+.4*step(r4,.45))*uPre,1.,smoothstep(.5,.9,lp))*(1.-smoothstep(.97,1.,lp));}
        else{col=tc;a=hole;}
        if((uMode>2.5||abs(uMode-1.)<.1)&&uPaper.x<.5)a*=1.46;
      `,
      ' float fg=fogOf(dist);col=mix(col,uPaper,fg*.6);a*=(1.-fg*.9)*smoothstep(.12,.55,dist);',
      ' float sy=(1.-c.y/c.w)*.5*uView.y;a*=clipK(sy)*keepK(c);',
      ' if(a<=.004){hide();return;}',
      ' float size=uBase*clamp(uRefD/dist,.3,9.)*(.8+.45*r4)*(1.+1.1*(1.-lp)*(1.-step(.001,dp)));',
      ' float soft=clamp((size-uBase*1.6)/(uBase*5.),0.,1.);a*=clamp(uBase*uBase*2.2/(size*size),.04,1.);',
      orbit ? ' if(uD>0.||uA<1.){size*=.94+.24*r3;soft=max(soft,.54);}' : '',
      ' gl_Position=c;gl_PointSize=max(1.,size*uDpr);',
      ' vC=vec4(uPig>.5?uSw:col,a*mix(1.,.55,uPig));vSoft=soft;',
      '}'].join('\n');
    var POINT_FS = 'precision highp float;varying vec4 vC;varying float vSoft;void main(){if(vC.a<=.003)discard;float d=length(gl_PointCoord-.5);float m=1.-smoothstep(mix(.3,.02,vSoft),.5,d);gl_FragColor=vec4(vC.rgb,vC.a*m);}';

    var NAME_VS = ['precision highp float;', SHARED, 'uniform vec3 uNC,uNR,uNU;varying vec2 vUv;varying float vDist,vSy;',
      'void main(){vUv=uv;vec3 p=uNC+uNR*(uv.x-.5)+uNU*(uv.y-.5);vDist=length(p-uCam);vec4 c=proj(p);vSy=(1.-c.y/c.w)*.5*uView.y;gl_Position=c;}'].join('\n');
    var NAME_FS = ['precision highp float;', SHARED, 'uniform sampler2D tName;uniform float uNA,uPig,uSeedN;uniform vec3 uInk,uPaper;varying vec2 vUv;varying float vDist,vSy;',
      'void main(){float t=texture2D(tName,vUv).a;',
      // the name gathers out of the air the way every heading on the page does
      ' vec2 tq=vUv*vec2(5.,1.)*2.2;float fld=wn(tq+uSeedN)*.7+wn(tq*3.7+uSeedN)*.3;float k=smoothstep(fld-.17,fld+.17,uNA*1.5-.3);',
      ' float a=t*k*(1.-fogOf(vDist)*.9)*clipK(vSy);if(a<=.003)discard;',
      ' gl_FragColor=vec4(uInk,a*mix(1.,.3,uPig));}'].join('\n');

    var planeGeo = new THREE.PlaneGeometry(1, 1, 28, 18), nameGeo = orbit ? null : new THREE.PlaneGeometry(1, 1);
    var atlasTex = null, atlasN = { value: N };
    var works = [];
    for (k = 0; k < N; k++) {
      var plates=plateSet(), pu=Object.assign(own(perWork(k)),plates);
      var plane = new THREE.Mesh(planeGeo, new THREE.ShaderMaterial({ vertexShader: PLANE_VS, fragmentShader: PLANE_FS, uniforms: pu, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      var gu = Object.assign(own(perWork(k)),plates); ['uC', 'uR', 'uU', 'uNr', 'uFlut', 'uA', 'uD', 'uPre', 'uSw', 'uHas'].forEach(function (n) { gu[n] = pu[n]; });
      gu.tAtlas = { value: null }; gu.uN = atlasN;
      var grains = new THREE.Points(ggeo, new THREE.ShaderMaterial({ vertexShader: GRAIN_VS, fragmentShader: POINT_FS, uniforms: gu, transparent: true, depthTest: false, depthWrite: false }));
      var nu = orbit ? null : own({ tName: { value: null }, uNA: { value: 0 }, uNC: { value: new THREE.Vector3() }, uNR: { value: new THREE.Vector3() }, uNU: { value: new THREE.Vector3() }, uInk: { value: env.ink }, uSeedN: { value: k * 4.7 } });
      var name = orbit ? null : new THREE.Mesh(nameGeo, new THREE.ShaderMaterial({ vertexShader: NAME_VS, fragmentShader: NAME_FS, uniforms: nu, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      [plane, grains, name].forEach(function (m) {
        if (!m) return;
        m.frustumCulled = false; m.visible = false; scene.add(m);
      });
      works.push({ k: k, plates: plates, plane: plane, grains: grains, name: name, pu: pu, gu: gu, nu: nu, nameAsp: 4, a: 0, d: 0, C: new THREE.Vector3(), R: new THREE.Vector3(), U: new THREE.Vector3(), Nr: new THREE.Vector3(), dist: 0 });
    }

    // ---------- the air: pigment dust that belongs to the place, not to a work ----------
    var AN = touch ? 3200 : 8000;
    var apos = new Float32Array(AN * 3), aS = new Float32Array(AN * 4);
    for (i = 0; i < AN; i++) { aS[i * 4] = Math.random(); aS[i * 4 + 1] = Math.random(); aS[i * 4 + 2] = Math.random(); aS[i * 4 + 3] = Math.random(); }
    var ageo = new THREE.BufferGeometry();
    ageo.setAttribute('position', new THREE.BufferAttribute(apos, 3)); ageo.setAttribute('aSeed', new THREE.BufferAttribute(aS, 4));
    var pal = (env.swatches || []).map(function (c) { return new THREE.Vector3(c[0], c[1], c[2]); }); while (pal.length < 5) pal.push(new THREE.Vector3(0.5, 0.5, 0.5));
    // each grain is fixed in the world (and carried by the wind) inside a box round the camera, and wraps to the far side
    // of the box when it falls out of it (ride-particles-and-clouds: a bounded volume with a positive modulo)
    var AIR_VS = ['precision highp float;', SHARED, '#define NP 5',
      orbit ? 'uniform vec3 uMount,uAcross,uBack,uTint;uniform float uTrace;' : '',
      'attribute vec4 aSeed;uniform vec3 uPal[NP];uniform float uDpr,uBase,uPig,uSide,uAirK,uSplit;uniform vec3 uBox,uBoxO,uDrift,uPaper;',
      'varying vec4 vC;varying float vSoft;',
      'void hide(){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vC=vec4(0.);vSoft=0.;}',
      'void main(){',
      ' vec3 sd=aSeed.xyz;float r4=aSeed.w;',
      // The far part of the same pool catches the print's pigment.
      // Positions are offsets from the hanging print in its own tangent plane.
      orbit ? `
        if(r4<.46) {
          if(uSide>.5 || uTrace<.001){hide();return;}
          float side=r4<.23?-1.:1.;
          float t=fract(sd.x+uTime*(.009+.022*sd.y));
          float q=(t-.5)*2.;
          float swirl=uTime*.41+sd.z*6.28;
          float stream=sin(q*4.65+swirl*.36);
          float spread=.02+.33*sd.y*sd.y;
          float sx=1.51*q+.055*cos(swirl);
          float sy=side*(.48+.146*stream)+.32*q+spread*(sin(swirl)+cos(17.*sd.x+swirl));
          vec3 pos=uMount+sx*uAcross+vec3(0.,sy,0.)-uBack*(.12+.34*sd.y);
          vec4 clip=proj(pos);
          if(clip.w<.06){hide();return;}
          float alpha=(.095+.58*sd.z*sd.z)*uTrace*(1.-smoothstep(.58,1.,abs(q)));
          alpha*=clipK((1.-clip.y/clip.w)*.5*uView.y)*keepK(clip);
          float fleck=smoothstep(.39,.46,r4)+smoothstep(.16,.23,r4)*(1.-step(.23,r4));
          vec3 ink=uTint;
          if(uPaper.x<.5)ink=mix(sqrt(ink),vec3(1.,.92,.82),sd.z*sd.z*.55);
          gl_Position=clip;
          gl_PointSize=max(1.,uDpr*uBase*(.42+sd.y*.58+fleck*1.6));
          vC=vec4(ink,alpha*(1.-.5*fleck));
          vSoft=.31+.59*fleck;
          return;
        }
      ` : '',
      ' vec3 rel=(fract(sd-(uCam-uDrift*(.6+.8*fract(r4*7.3)))/uBox)-uBoxO)*uBox;',
      orbit ? ' rel.y+=.034*uRefD*sin(1.13*uTime+sd.x*19.+sd.z*9.);' : '',
      ' vec3 p=uCam+rel;float dist=length(rel);',
      ' if((uSide<.5&&dist<uSplit)||(uSide>.5&&dist>=uSplit)){hide();return;}',
      ' vec4 c=proj(p);if(c.w<.06){hide();return;}',
      ' vec3 col=uPal[int(floor('+(orbit?'fract(r4*3.7)':'r4')+'*4.999))]*(.85+.3*sd.x);',
      ' if(uPaper.x<.5)col=sqrt(col)*1.12;',
      ' float a=uAirK*(.22+.35*sd.y)*smoothstep(.25,1.,dist)*(1.-smoothstep(uBox.z*.6,uBox.z*.9,dist));',
      orbit ? ' a*=1.-smoothstep(.32,.486,dist/uBox.z);' : '',
      ' float fg=fogOf(dist);col=mix(col,uPaper,fg*.6);a*=1.-fg*.85;',
      ' float sy=(1.-c.y/c.w)*.5*uView.y;a*=clipK(sy)*keepK(c);',
      ' if(a<=.004){hide();return;}',
      ' float size=uBase*clamp(uRefD/dist,.3,7.)*(.7+.5*sd.z);float soft=clamp((size-uBase*1.6)/(uBase*5.),0.,1.);a*=clamp(uBase*uBase*2./(size*size),.05,1.);',
      orbit ? ' float mote=smoothstep(.86,.997,sd.x);size*=1.52+2.7*mote;soft=max(soft,mote*.91);a*=1.-mote*.38;' : '',
      ' gl_Position=c;gl_PointSize=max(1.,size*uDpr);vC=vec4(uPig>.5?col:col,a*mix(1.,.5,uPig));vSoft=soft;}'].join('\n');
    var airU = own({ uPal: { value: pal }, uSide: { value: 0 }, uAirK: { value: 0 }, uSplit: { value: 2.5 }, uBox: { value: new THREE.Vector3(7, 4.6, 14) }, uBoxO: { value: new THREE.Vector3(0.5, 0.5, 0.94) }, uDrift: { value: new THREE.Vector3() } });
    if (MI === 0) { airU.uBox.value.set(7, 9, 6.5); airU.uBoxO.value.set(0.5, 0.5, 0.9); } else if (MI === 2) { airU.uBox.value.set(14, 4.6, 7.5); airU.uBoxO.value.set(0.5, 0.5, 0.9); }
    if(orbit) {
      airU.uMount={value:new THREE.Vector3()};
      airU.uAcross={value:new THREE.Vector3()};
      airU.uBack={value:new THREE.Vector3()};
      airU.uTint={value:new THREE.Vector3()};
      airU.uTrace={value:0};
    }
    var airNearU = {}; for (var q2 in airU) airNearU[q2] = airU[q2]; airNearU.uSide = { value: 1 };
    var airFar = new THREE.Points(ageo, new THREE.ShaderMaterial({ vertexShader: AIR_VS, fragmentShader: POINT_FS, uniforms: airU, transparent: true, depthTest: false, depthWrite: false }));
    var airNear = new THREE.Points(ageo, new THREE.ShaderMaterial({ vertexShader: AIR_VS, fragmentShader: POINT_FS, uniforms: airNearU, transparent: true, depthTest: false, depthWrite: false }));
    [airFar, airNear].forEach(function (m) { m.frustumCulled = false; m.visible = false; scene.add(m); });
    airFar.renderOrder = 9; airNear.renderOrder = 60;

    // ---------- drift: each print hangs from two threads ----------
    var threads = null, tpos = null;
    if (MI === 2) {
      tpos = new Float32Array(N * 4 * 3);
      var tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
      threads = new THREE.LineSegments(tgeo, new THREE.ShaderMaterial({ uniforms: own({ uInk: { value: env.ink } }), transparent: true, depthTest: false, depthWrite: false,
        vertexShader: ['precision highp float;', SHARED, 'varying float vDist,vSy;void main(){vDist=length(position-uCam);vec4 c=proj(position);vSy=(1.-c.y/c.w)*.5*uView.y;gl_Position=c;}'].join('\n'),
        fragmentShader: ['precision highp float;', SHARED, 'uniform vec3 uInk;uniform float uPig;varying float vDist,vSy;void main(){float a=.32*(1.-fogOf(vDist)*.9)*clipK(vSy)*(1.-uPig);if(a<=.003)discard;gl_FragColor=vec4(uInk,a);}'].join('\n') }));
      threads.frustumCulled = false; threads.visible = false; threads.renderOrder = 8; scene.add(threads);
    }

    // ---------- textures ----------
    function setTextures(tex) {
      works.forEach(function (w, k) { var t = tex[k] || null; w.pu.tMap.value = t; w.pu.uHas.value = t ? 1 : 0; });
      if (!atlasTex && tex.length >= N && tex.every(function (t) { return t && t.image; })) {
        // the grains only need the colour of their point of the picture, so all five go in one small atlas
        var TW = touch ? 320 : 512, TH = Math.round(TW * 0.625), cv = document.createElement('canvas'); cv.width = TW * N; cv.height = TH;
        var cx = cv.getContext('2d');
        tex.forEach(function (t, k) { try { cx.drawImage(t.image, k * TW, 0, TW, TH); } catch (e) {} });
        atlasTex = new THREE.CanvasTexture(cv); atlasTex.colorSpace = THREE.NoColorSpace; atlasTex.minFilter = THREE.LinearFilter; atlasTex.generateMipmaps = false;
        works.forEach(function (w) { w.gu.tAtlas.value = atlasTex; });
      }
    }
    function setNames(els) {
      if (orbit) return; // The gallery uses only the caption in the layout.
      els.forEach(function (el, k) {
        var w = works[k]; if (!w) return;
        var cs = getComputedStyle(el), fs = 160, cv = document.createElement('canvas'), cx = cv.getContext('2d');
        var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
        cx.font = font; var tw = Math.ceil(cx.measureText(el.textContent).width), pad = Math.ceil(fs * 0.18);
        cv.width = tw + pad * 2; cv.height = Math.ceil(fs * 1.3);
        cx = cv.getContext('2d'); cx.font = font; if ('letterSpacing' in cx) cx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : (parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) * fs) + 'px';
        cx.fillStyle = '#000'; cx.textBaseline = 'alphabetic'; cx.fillText(el.textContent, pad, fs * 0.98);
        if (w.nu.tName.value) w.nu.tName.value.dispose();
        var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
        w.nu.tName.value = t; w.nameAsp = cv.width / cv.height; w.namePad = pad / cv.width; w.namePx = parseFloat(cs.fontSize) || 70;
      });
    }

    // ---------- camera ----------
    var cam = new THREE.PerspectiveCamera(touch ? 52 : 34, 1, 0.05, 90);
    var stations = [], qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
    var prevPos = new THREE.Vector3(), prevFwd = new THREE.Vector3(0, 0, -1), hasPrev = false, look = { x: 0, y: 0 };
    function frameFor(st,frame) {
      // the held work fills the same rectangle the fixed stage had, so the holds read like v11 and only the travel is new
      var fr = frame || st.frame, asp = st.W / st.H, th = Math.tan(cam.fov * Math.PI / 360);
      var fw = fr.w, fh = fr.w * 0.625, fy = fr.y + (fr.h - fh) / 2;
      var d = PW / (2 * th * asp * (fw / st.W));
      var nx = (fr.x + fw / 2) / st.W * 2 - 1, ny = 1 - (fy + fh / 2) / st.H * 2;
      return { d: d, ox: -nx * th * asp * d, oy: -ny * th * d };
    }
    function buildStations(st) {
      var f = frameFor(st); stations = [];
      S.uRefD.value = f.d;
      for (var k = -1; k <= N; k++) {
        var kk = Math.max(0, Math.min(N - 1, k)), W0 = L.W[kk].clone(), th = L.yaw[kk] + L.eps[kk];
        if (mixPath && (k < 0 || k >= N)) {
          var dir = k<0 ? 1 : -1;
          W0.z += dir*(MI===4?2.18:3.78); W0.y += dir*(MI===4?3.46:1.45); W0.x -= dir*1.1;
        } else if (k < 0) { if (MI === 0) W0.y += 3.7; else if (MI === 1) W0.z += 5.2; else W0.x -= 3.5; }
        if (!mixPath && k >= N) { if (MI === 0) W0.y -= 3.7; else if (MI === 1) W0.z -= 5.2; else W0.x += 3.5; }
        var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, th, 0, 'YXZ'));
        var pos = W0.clone().add(new THREE.Vector3(f.ox, f.oy, f.d).applyQuaternion(q));
        stations.push({ pos: pos, q: q });
      }
    }
    // P to a station index: hold at k for P in [k+.2, k+.75], travel to k+1 over [k+.75, k+1.2]
    function sigma(P) {
      var u = P - 0.2, k = Math.floor(u), l = u - k;
      if (l < 0.55) return { k: k, t: 0, hold: (l) / 0.55 };
      var t = (l - 0.55) / 0.45; t = t * t * t * (t * (t * 6 - 15) + 10);
      return { k: k, t: t, hold: -1 };
    }
    // At the midpoint the nearest edges set the vertical clearance and
    // the outer corners set the width. Fit both on a single camera arc.
    function orbitAt(P,st,out,sg){
      var last=st.gallery.exit, poses=st.gallery.poses;
      var u=Math.max(0,Math.min(P,last+.975)-.47), k=Math.floor(u);
      var t=k<last ? smooth(u-k,.195,.815) : 0;
      var turn=k<last ? k+t : last+.5*smooth(P-last,.69,1.06);
      var f=frameFor(st,poses[k].frame), g=frameFor(st,poses[Math.min(k+1,last)].frame);
      var arc=Math.sin(Math.PI*t), blend=arc*arc;
      var th=Math.tan(cam.fov*Math.PI/360), half=stepAngle*.5;
      var side=PW*.5*Math.sin(half), depth=radius*(1-Math.cos(half));
      var farX=radius*Math.sin(half)+PW*.5*Math.cos(half);
      var fit=Math.max(PH/(.68*2*th)+side-depth,farX/(.91*th*cam.aspect)-side-depth);

      // Track the two layouts at the ends. Rise over the shared edge
      // and bank into it, keeping the lower caption strip in view.
      var lerp=THREE.MathUtils.lerp;
      // Phones need room for the leading corner before the midpoint.
      var narrow=1-smooth(cam.aspect,.85,1.4);
      var distanceMix=lerp(blend,1-Math.pow(1-blend,4),narrow);
      var d=lerp(lerp(f.d,g.d,t),fit,distanceMix);
      d*=1-.035*Math.sin(2*Math.PI*(P-.47))*(1-blend);
      var x=lerp(f.ox,g.ox,t)*(1-blend);
      var lift=.085*arc;
      var y=d*(lerp(lerp(f.oy/f.d,g.oy/g.d,t),-.12*th,blend)+Math.tan(lift));
      var angle=turn*stepAngle;
      out.pos.set(x,y,d+radius).applyQuaternion(tmpQ.setFromEuler(eul.set(0,angle,0)));
      out.q.setFromEuler(eul.set(-lift,angle,.038*arc));
      out.arc=S.uArc.value=arc;
      S.uRefD.value=d;
      out.sg=sg;
      return out;
    }
    function camAt(P, st, out) {
      var sg = sigma(P), a = stations[Math.max(0, Math.min(stations.length - 1, sg.k + 1))], b = stations[Math.max(0, Math.min(stations.length - 1, sg.k + 2))];
      if(MI===3)return orbitAt(P,st,out,sg);
      out.pos.copy(a.pos).lerp(b.pos, sg.t);
      out.q.copy(a.q).slerp(b.q, sg.t);
      var arc = Math.sin(Math.PI * sg.t);
      if (mixPath) {
        var side = sg.k%2===0 ? 1 : -1, yawArc=0, rollArc=0, pitchArc=0;
        if (MI===4) {
          out.pos.x -= .38*arc*side; out.pos.z += .64*arc;
          pitchArc=-.29; rollArc=.055*side;
        } else {
          out.pos.z += 1.14*arc;
          out.pos.y -= .49*arc;
          rollArc=.09*side; yawArc=-.2*side; pitchArc=.125;
        }
        out.q.multiply(tmpQ.setFromEuler(eul.set(pitchArc*arc,yawArc*arc,rollArc*arc)));
      } else if (MI === 0) {
        // sinking: the camera dips its head toward where it is going, and drifts with the sheets while it holds one
        if (sg.hold >= 0) out.pos.y -= (sg.hold - 0.5) * 0.165;   // the same speed the sheet falls at (0.3 per unit of P)
        else out.pos.y -= 0.0825 - 0.165 * sg.t;
        out.q.multiply(tmpQ.setFromEuler(eul.set(-0.2 * arc, 0, 0.04 * arc * st.sig)));
      } else if (MI === 1) {
        if (sg.hold >= 0) out.pos.z -= (sg.hold - 0.5) * 0.22;   // a slow creep forward while it holds
        else out.pos.z -= 0.11 - 0.22 * sg.t;
        out.pos.y += arc * 0.18;
        out.q.multiply(tmpQ.setFromEuler(eul.set(0.03 * arc, 0, -0.05 * arc * (b.pos.x > a.pos.x ? 1 : -1))));
      } else {
        if (sg.hold >= 0) out.pos.x += (sg.hold - 0.5) * 0.25 * st.sig;
        else out.pos.x += (0.125 - 0.25 * sg.t) * st.sig;
        out.pos.z += arc * 0.6;   // it backs off a little mid-way, so you see more of the line
        out.q.multiply(tmpQ.setFromEuler(eul.set(0, 0, 0.025 * arc * st.sig)));
      }
      out.sg = sg;
      return out;
    }

    var out = { j: 0, s: 1, hold: false, cur: -1, hasA: 0, hasB: 1, smoke: [], anchor: null, shift: { x: 0, y: 0, zoom: 0 }, rect: null, pinned: false };
    var camS = { pos: new THREE.Vector3(), q: new THREE.Quaternion() }, lastSig = 1, lastFrameKey = '';
    var fwd = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3();
    var corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    function toScreen(v, st) { var c = tmpV.copy(v).project(cam); return [(c.x * 0.5 + 0.5) * st.W, (0.5 - c.y * 0.5) * st.H + st.stageTop, c.z]; }

    function update(st) {
      var P = st.P, sig = st.sig;
      var key = st.W + 'x' + st.H + ':' + st.frame.x.toFixed(1) + ',' + st.frame.y.toFixed(1) + ',' + st.frame.w.toFixed(1) + ':' + sig;
      if (key !== lastFrameKey) { lastFrameKey = key; cam.aspect = st.W / st.H; cam.updateProjectionMatrix(); buildStations(st); hasPrev = false; }
      lastSig = sig;
      var vis = st.stageTop < st.H && st.stageTop > -st.H;
      var all = [airFar, airNear]; works.forEach(function (w) { all.push(w.plane, w.grains); if(w.name)all.push(w.name); }); if (threads) all.push(threads);
      if (!vis) { all.forEach(function (m) { m.visible = false; }); out.smoke = []; out.anchor = null; out.rect = null; out.pinned = false; hasPrev = false; return out; }
      setTextures(st.tex);
      var kl = 1 - Math.exp(-(st.dt || 0.016) * 2.4);
      look.x += ((st.look ? st.look.x : 0) - look.x) * kl; look.y += ((st.look ? st.look.y : 0) - look.y) * kl;
      camAt(Math.max(-0.8, Math.min(N + 0.25, P)), st, camS);
      cam.position.copy(camS.pos); cam.quaternion.copy(camS.q);
      // a restrained lean toward the pointer, after the composition is set (it never moves the path)
      cam.quaternion.multiply(tmpQ.setFromEuler(eul.set(-look.y * (orbit?.009:.022), -look.x * (orbit?.014:.035), 0)));
      cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      S.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      S.uCam.value.copy(cam.position); S.uOffY.value = 2 * st.stageTop / st.H; S.uSig.value = sig; S.uTime.value = st.time;
      S.uCaption.value=orbit ? st.gallery.caption : 1;
      S.uClip.value.set(Math.max(0, st.stageTop), st.stageTop + st.H); S.uView.value.set(st.W, st.H); S.tFluid.value = st.fluid; if (st.keep) S.uKeep.value.set(st.keep[0], st.keep[1], st.keep[2], st.keep[3]);
      fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); rt.set(1, 0, 0).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion);

      // the works
      var flutBase = mixPath ? .007 : MI === 2 ? 0.035 + Math.min(st.kmh, 60) / 60 * 0.09 : MI === 1 ? 0.012 : 0;
      works.forEach(function (w, k) {
        var pass=P-k;
        projectArt(w,pass,st.time);
        if(st.gallery && (k>st.gallery.exit || pass<-.3 || pass>1.52)) {
          w.a=0; w.d=1;
          w.plane.visible=w.grains.visible=false;
          return;
        }
        var a = Math.max(0, Math.min(1, (pass+.25)/.45)), d = Math.max(0, Math.min(1, (pass-.78)/.44));
        if (mixPath) {
          // More time to see the far side of a leaf before the last one is gone.
          if (MI===5) { a=smooth(a,0,.67); d=smooth(d,.29,1); }
          else if (MI===3) {
            // The camera leaves each stop at .665 (.69 on the final half turn).
            // A little linear travel lets the first grains lift before the bank.
            a=k===0 ? st.gallery.firstPrint : smooth(pass,-.294,.139);
            var leaving=k===st.gallery.exit;
            var lift=THREE.MathUtils.clamp((pass-(leaving ? .69 : .665))/(leaving ? .76 : .577),0,1);
            d=.37*lift+.63*smooth(lift,0,1);
          }
          else { a=Math.pow(a,.8); d=Math.pow(d,1.34); }
        }
        w.a = a; w.d = d;
        var C = w.C.copy(L.W[k]), yaw = L.yaw[k], pitch = 0, roll = 0;
        var tau = P - (k + 0.47);
        if(MI===3) {
          var drift=st.time*.81+k*2.23;
          // Let the two edges line up as the camera passes between them.
          var steady=1-.94*camS.arc;
          var tilt=(touch?.42:1)*steady;
          C.y+=.012*steady*Math.sin(drift);
          yaw+=tilt*(.045*look.x+.024*Math.sin(.85*drift)+[.066,-.086,.022,-.058,.05][k]);
          pitch=tilt*(.025*Math.cos(drift)-.044*look.y);
          roll=tilt*(.009*Math.sin(drift*.62)+[-.016,.018,0,-.021,.01][k]);
        } else if (mixPath) {
          var path=camS.sg, incoming=path.k===k-1, side=path.k%2===0?1:-1;
          if (path.hold<0 && (incoming || path.k===k)) {
            var t=path.t, bend=Math.sin(t*Math.PI), sign=incoming?-1:1;
            var slip = MI===4?.32:1.02;
            var lift = MI===4?.79:.22;
            var weight=Math.pow(bend,.78);
            // At mid-flight each sheet follows its own foreshortened arc.
            // Aim in view space so a narrow phone also sees the next sheet.
            var dist=S.uRefD.value*(1+(MI===5?.72:MI===4?.45:.36)*bend-sign*.23*bend);
            var tan=Math.tan(cam.fov*Math.PI/360);
            var fx=(st.frame.x+.5*st.frame.w)/st.W, fy=(st.frame.y+.5*st.frame.h)/st.H;
            var sx0=(2*fx-1)*dist*tan*cam.aspect - side*sign*slip*bend;
            var sy0=(1-2*fy)*dist*tan + sign*lift*bend;
            var arcPoint=tmpV.copy(cam.position).addScaledVector(rt,sx0).addScaledVector(up,sy0).addScaledVector(fwd,dist);
            C.lerp(arcPoint,weight);
            pitch=sign*bend*(MI===4?1.22:.23);
            yaw+=side*sign*bend*(MI===5?1.04:.15);
            roll=-side*bend*(MI===4?.18:.09);
            C.x += .11*Math.sin(pitch*2.)*side;
          }
        } else if (MI === 0) {
          // a sheet falling: flat while you hold it, turning edge-on either side, slipping sideways fastest edge-on
          var amp = Math.min(1, Math.max(0, (Math.abs(tau) - 0.28) / 0.5)); amp = amp * amp * (3 - 2 * amp);
          var om = 3.4 + k * 0.37, ang = tau * om + (k % 2 ? 0.9 : -0.7);
          pitch = amp * 1.25 * Math.sin(ang); roll = amp * 0.35 * Math.sin(ang * 0.5 + k);
          C.x += amp * -(0.42 / om) * Math.cos(ang) * 3.2 * sig; C.y += -0.3 * tau;
          yaw += amp * 0.4 * Math.sin(ang * 0.7 + k);
        } else if (MI === 1) {
          C.y += Math.sin(st.time * 0.6 + k * 1.7) * 0.02;
        } else {
          pitch = Math.sin(st.time * 1.25 + k * 1.3) * (0.04 + flutBase * 0.4);   // swinging a little on its threads
        }
        tmpQ.setFromEuler(eul.set(pitch, yaw, roll));
        w.R.set(PW, 0, 0).applyQuaternion(tmpQ); w.U.set(0, PH, 0).applyQuaternion(tmpQ); w.Nr.set(0, 0, 1).applyQuaternion(tmpQ);
        if (MI === 2) { C.addScaledVector(w.U, -0.5); C.addScaledVector(new THREE.Vector3(0, 1, 0), 0.5 * PH); }   // pivot on the top edge
        var pu = w.pu;
        pu.uC.value.copy(C); pu.uR.value.copy(w.R); pu.uU.value.copy(w.U); pu.uNr.value.copy(w.Nr);
        pu.uFlut.value = flutBase + (mixPath && !orbit ?.078*Math.sin(Math.PI*camS.sg.t):0); pu.uA.value = a; pu.uD.value = d;

        // Reserve the broad pigment release for the exit into Studio.
        if (orbit) {
          if (d>0) pu.uPre.value=k===st.gallery.exit ? 1 : .46;
          else pu.uPre.value=k ? .42*smooth(pass,-.295,-.19) : 0;
        } else {
          var pre = Math.max(0, Math.min(1, (pass + 1.35) / 0.6));
          pu.uPre.value = pre * pre * (3 - 2 * pre);
        }
        var sw = st.sw[k] || [0.5, 0.5, 0.5]; pu.uSw.value.set(sw[0], sw[1], sw[2]);
        w.dist = C.distanceTo(cam.position);
        var behind = tmpV.copy(C).sub(cam.position).dot(fwd) < -0.6;
        var any = (a > 0 || pass > -1.6) && d < 1 && !behind;
        w.plane.visible = any && a > 0.3; w.grains.visible = any && w.dist < 30 && (!orbit || a>0);
        if (orbit) return;
        w.name.visible = any && !!w.nu.tName.value;
        // the name hangs above the work's top-left corner, a little nearer the lens, so the two part as you move
        var zN = (touch || st.W<900) && (mixPath || MI===1) ? .066 : MI === 1 ? 0.4 : 0.28, th0 = Math.tan(cam.fov * Math.PI / 360);
        var nh = (w.namePx || 70) * 1.3 * 2 * th0 * Math.max(0.5, S.uRefD.value - zN) / st.H, nw = nh * w.nameAsp;
        var nc = w.nu.uNC.value.copy(C).addScaledVector(w.R, -0.5).addScaledVector(w.U, 0.5).addScaledVector(w.Nr, zN);
        var rn = w.R.clone().normalize();
        nc.addScaledVector(rn, nw * 0.5 - nw * (w.namePad || 0)).add(new THREE.Vector3(0, nh * 0.5 + 0.03, 0));
        if (MI === 0) nc.y += 0.12 * tau;   // it falls slower than its sheet
        // never past the page margin: nearer the lens than its work, a long name can spread off the left edge on a phone
        var nl = toScreen(nc.clone().addScaledVector(rn, -nw * 0.5), st)[0], mX = st.W < 900 ? 16 : 24;
        if (nl < mX) nc.addScaledVector(rn, (mX - nl) * 2 * th0 * Math.max(0.3, nc.distanceTo(cam.position)) / st.H);
        w.nu.uNR.value.copy(rn).multiplyScalar(nw); w.nu.uNU.value.set(0, nh, 0);
        var na = Math.max(0, Math.min(1, (a - 0.45) / 0.45)) * (1 - Math.max(0, Math.min(1, d / 0.45)));
        if (mixPath || MI===1) na*=smooth(P-k,.045,.19)*(1-smooth(P-k,.75,.87));
        w.nu.uNA.value = na; if (na <= 0.001) w.name.visible = false;
      });
      // painter's order: far to near, each work with its grains and its name right after it
      var order = works.slice().sort(function (p, q) { return q.dist - p.dist; });
      order.forEach(function (w, r) { w.plane.renderOrder = 10 + r * 3; w.grains.renderOrder = 11 + r * 3; if (w.name) w.name.renderOrder = 12 + r * 3; });

      // the air
      // the air moves on its own: falling in the shaft, a slow drift down the corridor, the live wind along the line
      var wv = 0.2 + Math.min(st.kmh, 80) * 0.014;
      if (mixPath) airU.uDrift.value.set(sig*wv*.24*st.time,-(MI===4?.39:.094)*st.time,0);
      else if (MI === 0) airU.uDrift.value.set(sig * 0.12 * st.time, -0.5 * st.time, 0);
      else if (MI === 1) airU.uDrift.value.set(sig * wv * 0.3 * st.time, 0.05 * st.time, 0);
      else airU.uDrift.value.set(sig * wv * st.time, 0.02 * Math.sin(st.time * 0.3), 0);
      airU.uAirK.value = 1; airU.uSplit.value = S.uRefD.value * 0.95;
      if (orbit) {
        // Symmetric wrapping keeps the same density looking back at the first wall.
        airU.uBox.value.setScalar(4.2*S.uRefD.value);
        airU.uBoxO.value.setScalar(.5);
        var active=works[st.gallery.current], localP=st.gallery.local;
        airU.uTrace.value=smooth(localP,.04,.27)*(1-smooth(localP,.67,.93));
        airU.uMount.value.copy(active.C);
        airU.uBack.value.copy(active.Nr);
        airU.uAcross.value.copy(active.R).normalize();
        airU.uTint.value.copy(active.pu.uSw.value);
        airU.uAirK.value=2.03*smooth(P,-.205,.085)*(1-smooth(P-st.gallery.exit,.9,1.55));
      }
      airFar.visible = true; airNear.visible = true;

      if (threads) {
        works.forEach(function (w, k) {
          var C = w.pu.uC.value, top = tmpV.copy(C).addScaledVector(w.U, 0.5);
          for (var s = 0; s < 2; s++) {
            var x = top.clone().addScaledVector(w.R, s ? 0.42 : -0.42), o = (k * 2 + s) * 6;
            tpos[o] = x.x; tpos[o + 1] = x.y; tpos[o + 2] = x.z; tpos[o + 3] = x.x + 0.02 * Math.sin(st.time * 0.3 + k); tpos[o + 4] = x.y + 6; tpos[o + 5] = x.z;
          }
        });
        threads.geometry.attributes.position.needsUpdate = true; threads.visible = true;
      }

      // what the page needs back: which work is on, the smoke the wind tears off, where the ember waits, how the air moved
      var sg = camS.sg, j = Math.max(0, Math.min(N - 1, sg.k + (sg.t > 0.5 ? 1 : 0)));
      out.j = j; out.s = sg.hold >= 0 ? 1 : sg.t; out.hold = sg.hold >= 0 && sg.k >= 0 && sg.k < N; out.cur = j; out.hasA = 1; out.hasB = 1;
      out.smoke = [];
      works.forEach(function (w, k) {
        var amt = w.d > 0.02 && w.d < 0.9 ? Math.sin(Math.min(1, w.d / 0.9) * Math.PI) : w.a > 0.05 && w.a < 0.95 ? 0.45 * Math.sin(w.a * Math.PI) : 0;
        if (amt <= 0.02 || !w.plane.visible && !w.grains.visible) return;
        for (var e = 0; e < 2 && out.smoke.length < 3; e++) {
          var u = w.d > 0.02 ? Math.min(1, w.d * 1.1) : 0.5, uv = [sig > 0 ? u : 1 - u, 0.2 + 0.6 * Math.random()];
          if (MI === 0) uv = [Math.random(), w.d > 0.02 ? 1 - u : 0.9];
          var p = w.C.clone().addScaledVector(w.R, uv[0] - 0.5).addScaledVector(w.U, uv[1] - 0.5);
          var s = toScreen(p, st); if (s[2] > 1 || s[0] < -50 || s[0] > st.W + 50 || s[1] < -50 || s[1] > st.H + 50) continue;
          out.smoke.push({ x: s[0], y: s[1], col: st.sw[k] || [0.5, 0.5, 0.5], amt: amt });
        }
      });
      // the ember waits at the windward edge of the work that holds, and slides to the next one while the camera travels
      function edgeOf(w) {
        var cs = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map(function (c) { return toScreen(w.C.clone().addScaledVector(w.R, c[0]).addScaledVector(w.U, c[1]), st); });
        var x0 = Math.min(cs[0][0], cs[3][0]), x1 = Math.max(cs[1][0], cs[2][0]), y0 = Math.min(cs[0][1], cs[1][1]), y1 = Math.max(cs[2][1], cs[3][1]);
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
      var prog = Math.max(0, Math.min(1, (P + 0.25) / (N + 0.5))), gap = Math.min(30, st.W * 0.02);
      function anchorOf(r) { return [sig > 0 ? r.x - gap : r.x + r.w + gap, r.y + r.h * (0.14 + 0.72 * prog)]; }
      var ka = Math.max(0, Math.min(N - 1, sg.k)), kb = Math.max(0, Math.min(N - 1, sg.k + 1));
      var ra = edgeOf(works[ka]), an = anchorOf(ra);
      if (sg.hold < 0 && kb !== ka) { var an2 = anchorOf(edgeOf(works[kb])), te = sg.t; an = [an[0] + (an2[0] - an[0]) * te, an[1] + (an2[1] - an[1]) * te - Math.sin(Math.PI * te) * st.H * 0.05]; }
      if(MI===3){
        var local=P-Math.floor(P+.07), index=Math.max(0,Math.min(N-1,Math.floor(P+.07)));
        if(st.gallery){
          index=st.gallery.current; local=st.gallery.local;
          out.j=out.cur=index;
          out.hold=local>=.26 && local<=.69;
          ra=edgeOf(works[index]);
          prog=(index+.5)/N;
        }
        var pin=smooth(local,.095,.32)*(1-smooth(local,.682,.876));
        var frame=st.gallery.poses[index].frame;
        var cx=frame.x+frame.w*.5;
        var edge=Math.abs(cx-st.W*.5)<st.W*.05
          ? [ra.x+ra.w*(.24+.52*prog),ra.y-gap]
          : [cx>st.W*.5?ra.x-gap:ra.x+ra.w+gap,ra.y+ra.h*(.23+.54*prog)];
        an=[st.W*.5,st.H*.657+st.stageTop];
        if(pin>0){an[0]+=(edge[0]-an[0])*pin;an[1]+=(edge[1]-an[1])*pin;}
      }
      out.anchor = an;
      out.rect = ra;
      // how the camera moved since the last frame, as a drift of the smoke on the screen
      out.pinned = Math.abs(st.stageTop) < 1;
      if (hasPrev) {
        var dp = tmpV.copy(cam.position).sub(prevPos), dref = S.uRefD.value, th = Math.tan(cam.fov * Math.PI / 360);
        out.shift.x = -dp.dot(rt) / (2 * th * dref * cam.aspect); out.shift.y = -dp.dot(up) / (2 * th * dref); out.shift.zoom = dp.dot(fwd) / (dref * 2.2);
      } else { out.shift.x = 0; out.shift.y = 0; out.shift.zoom = 0; }
      prevPos.copy(cam.position); hasPrev = true;
      return out;
    }

    return {
      update: update, layers: layers, setNames: setNames, works: works, cam: cam,
      setDpr: function (d) { S.uDpr.value = d; }
    };
  };
})();
