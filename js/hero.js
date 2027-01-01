// Astra. One atmospheric study at a time, rendered into the existing pigment
// compositor, behind the real fluid. UV coordinates run down from the top.
// Distance in the sky is measured in viewport heights, with a separate phone crop.
(function () {
  'use strict';
  const COMMON = `
    uniform float encore, rimTurn;
    uniform float clock, aspect, progress, phone, dark, wind, depth, scalePx;
    uniform vec2 anchor, aim, hand;
    uniform sampler2D grain;
    const float TAU = 6.2831853;
    float sat(float x){return clamp(x,0.,1.);}
    vec2 tilt(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
    
    vec2 keyLight(){return tilt(vec2(-.78,-.626),rimTurn*encore);}
    float bell(float x){return exp(-x*x);}
    vec2 drift(vec2 p){
      vec2 d=(p-hand)*vec2(aspect,1.);
      return vec2(d.y,-d.x)*(.48*exp(-dot(d,d)*65.))/vec2(aspect,1.);
    }
    vec2 plume(float t) {
      float swing=.35*t+.10*sin(t*7.-.9+clock*.29)*sin(t*3.14)*smoothstep(.09,.44,t)+.042*sin(t*13.+clock*.39)*t;
      swing+=.05*t*wind;
      return vec2(mix(swing,-.254*t+swing*.33+.063*sin(10.*t)*bell(t*4.7),phone),-t*.78);
    }
    vec2 core(){return mix(vec2(.5,mix(.45,.44,phone)),mix(vec2(.94,.36),vec2(.88,.16),phone),encore)+aim*vec2(.008,.005);}
    float radius(){return mix(mix(.353,min(aspect*.464,.305),phone),mix(.31,.206,phone),encore);}
    float wave(float x,float z){
      float q=x+z*.12+.024*sin(.28*clock+z*3.)+.02*wind;
      float y=.476+.161*cos(4.75*q-1.15+z*.83+.29*sin(clock*.24))+
        .064*sin(10.8*q+.39*clock+z*2.3)+.025*sin(19.3*q+z*3.4-clock*.32);
      return mix(y,.489+(y-.49)*.42,phone)+z*mix(.082,.038,phone);
    }
  `;

  const SKY = `
    varying vec2 vUv;
    uniform vec3 paper;
    uniform vec4 bounds[3];
    uniform sampler2D fluid;
    // A periodic, smoothly interpolated value field. The two channels have
    // independent seeds, so the same lookup transports both sides of a curl.
    vec2 field(vec2 p){
      vec2 f=fract(p);
      return texture2D(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rg-.5;
    }
    vec2 flow(vec2 p){
      vec2 v=vec2(0.);
      float a=.56;
      for(int i=0;i<6;i++){
        v+=field(p)*a;
        p=mat2(1.62,-1.26,1.26,1.62)*p+31.72;
        a*=.51;
      }
      return v;
    }
    vec2 curl(vec2 p,vec2 centre,float r,float turn) {
      vec2 d=p-centre;
      return centre+tilt(d,turn*exp(-dot(d,d)/(r*r)));
    }
    float rim(float x,float sharp){return 1./(1.+abs(x)*sharp);}
    void main(){
      vec2 st=vec2(vUv.x,1.-vUv.y), ar=vec2(aspect,1.);
      vec2 uv=st-drift(st)*.52;
      // The same brush that displaces wet type flexes the sky directly beneath it.
      vec2 fluidMove=texture2D(fluid,vUv).rg;
      uv-=clamp(fluidMove,-.03,.03)*vec2(1.,-1.)*.68;
      vec2 p=(uv-.5)*ar;
      float tm=clock*.126;
      vec3 light=vec3(0.);
      float shade=.24+.25*length(p);
      vec3 dusk=vec3(.002,.004,.009);
      #if defined(PLUME)
        vec2 o=(uv-anchor)*ar;
        o+=vec2(mix(.52,.22,phone),-.46)*depth;
        o/=1.+1.45*depth;
        float t=-o.y/.78;
        o-=aim*.026*sat(t);
        float k=smoothstep(0.,.62,t);
        // A column of smoke folds in on itself at two changing centres of vorticity.
        float w=mix(1.,.50,phone);
        vec2 f=vec2((o.x-plume(t).x)/w,t);
        vec2 q=f;
        q.x*=1.1;
        q=curl(q,vec2(.048+.041*sin(tm*2.),.455+.029*cos(tm)),.158,2.38+.58*sin(tm*2.4));
        q=curl(q,vec2(-.042,.72+.04*sin(tm*1.7)),.236,-2.18+.55*cos(tm*1.8));
        vec2 ad=flow(q*3.8-vec2(.32,tm*.68));
        vec2 a=flow(5.3*q+ad*1.44-vec2(.24*tm,.84*tm));
        vec2 b=flow(q*vec2(11.,7.)+a*1.7+ad*2.-vec2(.2*tm,tm));
        float width=.014+.20*k+.20*max(0.,t-.41);
        float h=(q.x+(.09+.38*k)*a.x+(.007+.05*k)*b.y+.035*ad.y*t)/width;
        float driftK=sin(6.*q.y+tm*2.1+a.y*2.);
        float fil=h+driftK*.41+b.x*.25;
        float edge=abs(fil)-.61-.24*a.y;
        float outer=abs(h+.56*b.y-.35*sin(8.*q.y+tm))-.91;
        float smoke=.14*bell(h*.65)+.19*bell(fil*1.15)+.41*bell(edge*4.)+
          .29*rim(edge,42.)+.22*bell(outer*6.)+.24*rim(outer,65.);
        smoke*=clamp(.91+1.08*a.y+.6*b.y,.15,1.55);
        float fire=bell(t*2.35)*(.44*bell(h*.9)+.52*rim(h,5.)+.38*bell(edge*4.));
        float glow=bell(f.x/(.065+abs(t)*.54))*bell((t-.38)*1.52);
        float env=smoothstep(-.012,.025,t)*(1.-smoothstep(.68,1.19,t))*bell(f.x/(.045+abs(t)*.67));
        vec3 copper=mix(vec3(1.,.42,.105),vec3(1.,.76,.51),sat(.18+1.8*a.x+.32*driftK));
        vec3 ash=mix(copper,vec3(.58,.71,.89),smoothstep(.31,.9,t+.35*a.y+.11*h));
        light=env*(ash*smoke+vec3(1.42,.61,.12)*fire)*.93+glow*vec3(.123,.047,.009);
        light+=vec3(.35,.13,.02)*bell(length(o)/.073);
        light*=1.-.48*smoothstep(.72,.94,uv.y);
        shade+=.15;
      #elif defined(ECLIPSE)
        float r=radius()*(1.+depth*depth*4.1);
        vec2 d=(uv-core())*ar/r;
        d.y+=depth*.12;
        float len=length(d), edge=len-1.;
        vec2 n=d/max(len,.001);
        vec2 q=tilt(d,-.08*tm+.17*edge);
        vec2 a=flow(4.1*q+vec2(.21*tm,-.32*tm));
        vec2 b=flow(9.*q+2.7*a-vec2(.26*tm,.51*tm)+.76*n);
        vec2 fil=flow(tilt(q,.12*edge)*vec2(22.,21.)+b*1.9+a*3.1-.6*tm);
        float h=dot(n,keyLight());
        float flare=pow(sat(.5+.5*h),9.);
        float ice=pow(sat(.5-.5*h),5.);
        float u=edge+(.04+.16*smoothstep(0.,.34,edge))*(a.x+1.1*b.x+.28*fil.x);
        float loose=bell((u-.095)*4.25)*sat(.39+a.y+1.5*b.y+fil.y*.45);
        float clouds=.62*loose+.27*bell((u-.038)*18.)+.38*rim(u-.035,65.);
        float rays=sat(.48+flow(12.*n+vec2(0.,tm*.26)+a.y*.52).x);
        float haze=exp(-max(edge,0.)*(2.8+rays*3.2));
        float shell=.66*rim(edge,45.)+.65*rim(edge,335.)+haze*(.12+.15*rays);
        vec3 hue=mix(vec3(.52,.60,.79),vec3(1.,.46,.135),smoothstep(-.28,.5,h+.62*a.x));
        vec3 hot=mix(vec3(.78,.88,1.),vec3(1.,.87,.61),smoothstep(-.45,.55,h));
        float side=.19+flare*1.22+ice*.71+.17*cos(n.y*7.+tm+a.y);
        float outside=smoothstep(-.003,.004,edge+.0025*fil.x);
        light=(hue*(clouds+haze*.23)+hot*shell)*side*outside;
        light+=hue*(.085+flare*.58+ice*.24)*exp(-abs(edge)*10.)*(.58+outside*.42);
        light+=vec3(1.,.61,.28)*bell(length(d-keyLight())/.108)*.53;
        light+=hot*rim(edge,280.)*(.11+.49*flare+.23*ice);
        // Keep the eclipse visible a beat longer, then leave a coil of 
        // smaller, windblown particles inside the aperture.
        light*=1.-.76*bell((st.y-.42)*10.)*(1.-smoothstep(.14,.36,progress));
        float gate=smoothstep(.21,.46,progress)*(1.-smoothstep(.5,.79,progress));
        vec2 echo=tilt((st-core())*ar,.38*clock+2.*depth);
        float orbit=length(echo)+.047*a.x+.013*b.x;
        light+=gate*hue*(.04+.24*bell((orbit-.26)*23.))*bell((orbit-.24)*5.5)*(.74+.85*b.y);
        shade+=.19+.29*(1.-outside);
        dusk+=vec3(.003,.006,.014)*(.85+n.y*.4);
      #else
        // Fine ridges of pigment come forward at different speeds as the camera dives.
        float x=(uv.x-.5)/(1.+depth*.84)+.5+aim.x*.011;
        float y=uv.y+depth*.5+aim.y*.018;
        float factor=mix(1.,.47,phone);
        vec2 q=vec2(x,(y-wave(x,0.))/factor);
        vec2 a=flow(vec2(4.,6.)*q+vec2(-tm*.44,tm*.25));
        vec2 b=flow(vec2(8.,13.)*q+1.3*a-vec2(.84*tm,.36*tm));
        float fog=bell((q.y+a.y*.123+b.x*.076)*5.7)*(.36+.62*a.x+.54*b.y);
        light+=vec3(.085,.32,.61)*fog;
        for(int i=0;i<5;i++){
          float z=float(i)*.48-.96;
          float v=(y-wave(x,z))/factor+.056*a.x+.027*b.x;
          vec2 h=flow(vec2(x*5.-tm+z,17.*v+tm*.3)+a*.75);
          float f=v+.022*h.x+.014*h.y;
          float crest=bell(f*23.)*.105+rim(f,145.)*.22+bell(f*62.)*.12;
          float lower=bell((f-.075)*10.)*.058;
          vec3 tint=mix(vec3(.14,.34,.71),vec3(.49,.86,1.),.5+.5*sin(z*4.4+x*2.+a.x));
          light+=tint*(crest+lower)*clamp(.59+1.3*h.x+.66*b.y,.14,1.18);
        }
        shade+=.14;
        dusk+=vec3(.003,.012,.025);
      #endif
      // Reserve a low-contrast patch under each measured line, never a hard panel.
      float clearText=1.-.84*smoothstep(.50,.82,progress);
      for(int i=0;i<3;i++){
        vec4 line=bounds[i];
        vec2 dl=max(abs((st+vec2(0.,progress))-line.xy)-line.zw*vec2(.91,.60),0.)*ar;
        clearText*=1.-.69*bell(length(dl)/mix(.069,.043,phone))*(1.-smoothstep(.16,.38,progress));
      }
      clearText*=mix(.22,1.,smoothstep(mix(.02,.055,phone),mix(.14,.22,phone),st.y));
      light*=mix(clearText,(.21+.79*smoothstep(.57,.86,st.x))*(1.-smoothstep(.55,.82,st.y))*(1.-.65*phone*smoothstep(.14,.35,st.y)),encore);
      vec3 color=paper*(1.-sat(shade))+dusk+1.-exp(-light*1.48);
      if(dark<.5) color=paper*(1.-min(vec3(.88),light.bgr*.95))+.013;
      gl_FragColor=vec4(mix(color,paper*(1.-.49*dark),smoothstep(.60,.755,progress)),1.);
    }
  `;
  const POINTS = `
    attribute vec4 seed;
    varying vec4 ink;
    void main(){
      float i=seed.x, j=seed.y, k=seed.z, l=seed.w;
      float a=TAU*j, z=k-.5;
      vec2 ar=vec2(aspect,1.), uv=vec2(0.);
      float power=.5, size=.8;
      vec3 pigment=vec3(1.);
      float w=smoothstep(.04,.89,progress);
      float scatter=(l-.5)*2.;
      float outlier=pow(abs(scatter),5.);
      // Outer air and the denser folds use the same 3D lens.
      if(l<.032){
        vec3 vol=vec3((fract(i+.006*clock*wind)-.5)*aspect*1.5,(fract(j-clock*.022)-.5)*1.56,fract(k+.014*clock+depth*.66));
        z=vol.z-.5;
        power=smoothstep(.01,.24,vol.z)*(1.-smoothstep(.88,1.,vol.z))*.30;
        uv=.5+(vol.xy+vec2(.025*sin(clock*.26+14.*j),0.))/(ar*(1.2-z));
        size=.55+pow(vol.z,5.)*3.;
        pigment=mix(vec3(.63,.76,1.),vec3(1.,.62,.24),step(.43,fract(i*331.)));
      }else{
        #if defined(PLUME)
          float t=fract(i+clock*(.064+.018*z)+.38*depth);
          float angle=a+2.7*sin(t*5.+clock*.29)+t*6.3+clock*.33;
          float rad=(.004+.20*smoothstep(.02,.61,t)+t*.065)*(.62+.26*sin(3.*angle+clock*.44+9.*t)+.08*z);
          vec2 o=plume(t)+vec2(1.-phone*.52,1.)*(vec2(cos(angle)*rad,sin(angle)*rad*.61)+
            vec2(sin(5.*angle+14.*t+clock*.46),cos(4.*angle-t*21.))*.034*t);
          o+=vec2(sin(a*39.+k*15.),cos(a*17.+t*9.))*t*(.022+outlier*.26);
          o+=vec2(.028*z,.022*z)*t+vec2(mix(-.52,-.22,phone),.46)*depth+aim*.026*t;
          z=.39*sin(angle)+.22*z;
          uv=anchor+o*(1.+depth*1.45)/ar;
          power=smoothstep(0.,.14,t)*(1.-smoothstep(.64,.98,t))*(.048+.18*outlier+.054*k);
          size=.64+outlier*1.02+.39*k;
          pigment=mix(vec3(1.,.41,.09),vec3(1.,.82,.51),j);
          pigment=mix(pigment,vec3(.66,.79,.99),smoothstep(.39,.84,t));
        #elif defined(ECLIPSE)
          float angle=TAU*i+.064*clock*(.5+k)+.75*depth;
          float q=pow(j,3.);
          float ridge=sin(6.*angle+.21*clock+13.*k)+.44*sin(17.*angle+6.*j-.27*clock);
          float rad=1.+(.14+.10*ridge)*q+.49*outlier*q+.015*(k-.5);
          angle+=q*.16*ridge;
          vec2 n=vec2(cos(angle),sin(angle));
          vec2 o=rad*n;
          o.y-=depth*.12;
          uv=core()+o*radius()*(1.+depth*depth*4.1)/ar;
          z=(.12+q*.82)*z;
          float sun=dot(n,keyLight());
          power=(.055+.26*q+.25*outlier)*(.19+.84*pow(abs(sun),3.))*(1.-.67*bell((uv.y-.44)*9.));
          size=.71+.76*l+outlier*.51;
          pigment=mix(vec3(.51,.72,.99),vec3(1.,.50,.12),smoothstep(-.3,.6,sun));
          pigment=mix(pigment,vec3(1.,.92,.76),j*.42);
        #else
          float x=fract(i+.021*clock+.004*k*clock)*1.66-.33;
          float band=floor(j*5.)*.48-.96;
          float g=fract(j*5.)-.5;
          float v=band+.38*g;
          float y=wave(x,v);
          float scatterY=(g*(.08+.23*outlier)+.04*z+.023*sin(20.*x+3.*v+clock*.27))*mix(1.,.47,phone);
          y+=scatterY;
          uv=vec2(.5+(x-.5-.011*aim.x)*(1.+depth*.84),y-.5*depth-aim.y*.018);
          z=z*.4+.33*v;
          power=(.08+.46*k*k+.15*outlier)*(.48+.4*cos(10.*x-1.7*v+clock*.5))+.035;
          size=.62+.78*l+.38*k+.68*outlier;
          pigment=mix(vec3(.17,.44,.97),vec3(.8,.965,1.),sat(.49-.44*v+.32*sin(x*13.+v*4.)+.25*z));
          if(l>.986) pigment=vec3(1.,.67,.24)*1.36;
        #endif
        float magnify=1./max(.2,1.-z*(.16+depth*.95));
        uv=.5+(uv-.5)*magnify+aim*.046*z;
        size*=magnify;
      }
      uv+=drift(uv)*(.7+z);
      float spread=w*(.025+outlier*.22);
      uv+=spread*vec2(sin(j*109.+clock*.47),cos(k*63.+clock*.52))/ar;
      power*=(.67+.32*sin(122.*k+clock*(.83+i)))*(1.-.75*w);
      float focus=pow(sat((z-.21)*3.8),3.);
      size*=mix(1.,3.,focus);
      ink=vec4(pigment,power*mix(1.,.22,focus));
      gl_Position=vec4((uv-.5)*vec2(2.,-2.),0.,1.);
      gl_PointSize=clamp(size*scalePx,1.,12.);
    }
  `;
    // One persistent cloud. All poses are functions of a seed and the measured
  // scroll stops. Curved intermediate paths bring nearby grains past the lens.
  // A shallow, sparse volume above the paper. The first points originate
  // on printed letters or burst from the postcards. The rest are room dust.
  // Keep the same room in both portraits. The two weights follow the
  // actual drawing and close-up clocks, including reverse scroll.
  const ROOM = `
    uniform vec2 readingAir;
    float margin(vec2 p){
      if(aspect<=1.)return .62*(readingAir.x+readingAir.y)*smoothstep(.39,.68,p.y);
      return readingAir.x*(1.-smoothstep(.31,.52,p.x))+readingAir.y*smoothstep(.49,.70,p.x);
    }
  `;
  const AIR = ROOM+`
    uniform float chapter,energy,scatter,studyArrival;
    attribute vec4 seed;
    uniform vec4 windBox;
    attribute vec2 methodInk;
    varying vec4 ink;
    void main(){
      float z=seed.z, nearZ=z*z*z, t=clock, phase=seed.w*TAU;
      float w=seed.w;
      vec3 color=w<.21?vec3(.36,.75,1.):w<.39?vec3(.39,.85,.73):w<.67?vec3(1.,.52,.21):vec3(.87,.83,.74);
      vec2 p;
      float size,alpha;
      bool reading=readingAir.x+readingAir.y>0.;
      if(position.z>.5 && reading){
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;ink=vec4(0.);return;
      }
      if(position.z>.5){
        // The letter mask and the three flights occupy disjoint sections.
        if(chapter<2.7||chapter<3.55&&studyArrival>.03){
          float life=fract(seed.x+clock*(.105+z*.109)+.26*energy);
          float phase2=seed.y*TAU+t*.8;
          bool method=chapter>=2.7;
          p=windBox.xy+(method?methodInk:position.xy)*windBox.zw;
          p+=windBox.w*vec2(life*(.33+.94*energy+.49*seed.y+.23*sin(life*8.+phase2))/aspect,
                    -life*(.33+1.07*z+.19*sin(phase2+life*5.)));
          alpha=sin(life*3.14159)*(.22+.57*z)*(method?smoothstep(.35,.93,studyArrival):(1.-smoothstep(2.01,2.52,chapter)));
          alpha*=(1.-smoothstep(.16,.79,windBox.y))*(method?.79:1.);
          color=mix(vec3(.19,.52,1.),vec3(.81,.94,1.),w);
          size=.98+1.53*nearZ;
        }else{
          float lane=floor(w*3.);
          float f=smoothstep(.16+.036*lane,.74+.02*lane,scatter);
          vec2 origin=mix(vec2(.5+(lane-1.)*.31,.74-.17*lane),vec2(.5+(lane-1.)*.08,.42+.215*lane),phone);
          vec2 direction=vec2(cos(seed.x*TAU),sin(seed.x*TAU));
          direction+=.67*(origin-.5);
          p=origin+direction*(.027+(.13+.92*z)*f*f)*vec2(1./aspect,1.);
          p.y-=.105*f*(1.-z);
          size=(1.19+nearZ*3.4)*(.84+f);
          alpha=sin(f*3.14159)*(.12+.69*seed.y*seed.y);
          color=lane<.5?vec3(1.,.52,.23):lane<1.5?vec3(.32,.86,.68):vec3(.42,.66,1.);
        }
      }else{
        // Many distant grains, a handful of soft out-of-focus flecks.
        float ang=phase+t*(.18+nearZ*.39);
        p=fract(seed.xy+vec2(.017*sin(ang)+t*(.002+.007*z),
          .012*cos(ang*1.21)-t*(.005+nearZ*.021)-progress*(.033+.125*z))
          +aim*(.005+.026*nearZ)) * 1.14-.07;
        alpha=(.158+.39*z)*(.73+.27*sin(ang*2.9));
        size=.96+2.03*nearZ;
        if(z>.963){size=4.1+8.*w;alpha*=.36;}
        if(chapter>2.4&&chapter<3.51){
          float right=smoothstep(.36,.54,p.x);
          float quiet=mix(right,1.-right,smoothstep(.01,.99,studyArrival));
          alpha*=mix(1.-.67*quiet,.74,phone);
        }
        if(chapter>4.4)alpha*=.88;
        p+=drift(p)*.73;
        if(reading){
          float edge=abs(p.y-.51);
          alpha*=margin(p)*(.40+.44*smoothstep(.16,.34,edge));
          size*=1.05;
          color=mix(vec3(.45,.72,1.),vec3(1.,.67,.35),smoothstep(.26,.74,w));
          color=mix(color,vec3(.95,.91,.8),.51*seed.x);
        }
      }
      alpha*=smoothstep(.015,.135,p.y)*(1.-smoothstep(.91,1.03,p.y));
      ink=vec4(dark>.5?color:color.bgr*.75*alpha,alpha);
      gl_Position=vec4((p-.5)*vec2(2.,-2.),0.,1.);
      gl_PointSize=clamp(scalePx*size,1.,20.);
    }`;
  function seedAir(mesh,W,H,compact){
    const geom=mesh.geometry,xyz=geom.attributes.position,seed=geom.attributes.seed;
    const spray=compact?870:2100;
    const total=Math.min(xyz.count,spray+Math.round(Math.max(435,W*H*.00132)));
    geom.setDrawRange(0,total);
    // Sample only blue ink. The child transforms animate, its inline parent
    // has the stable font metrics of the final word.
    const method=geom.attributes.methodInk;
    function seedWord(selector,target){
      const word=document.querySelector(selector);
      const box=word.getBoundingClientRect(), cs=getComputedStyle(word);
      const cv=document.createElement('canvas');
      cv.width=Math.ceil(box.width);cv.height=Math.ceil(box.height);
      const pen=cv.getContext('2d');
      pen.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
      if('letterSpacing' in pen)pen.letterSpacing=cs.letterSpacing;
      pen.textBaseline='middle';pen.fillText(word.textContent,0,cv.height*.51);
      const alpha=pen.getImageData(0,0,cv.width,cv.height).data,ink=[];
      for(let j=3;j<alpha.length;j+=4)if(alpha[j]>85)ink.push(j>>2);
      for(let i=0;i<spray;i++){
        const px=ink[Math.floor(seed.getY(i)*ink.length)]||0;
        target.setXY(i,px%cv.width/cv.width,Math.floor(px/cv.width)/cv.height);
        xyz.setZ(i,1);
      }
      target.needsUpdate=true;
    }
    seedWord('#wind-force em',xyz);
    seedWord('#process-title em',method);
  }
  const GEOGRAPHY = `
    // Globe coordinates stay in a square measured in CSS pixels. The small
    // longitudinal swing keeps the Atlantic in the space behind the lettering.
    uniform sampler2D atlas;
    uniform vec3 earthView;
    vec2 turnEarth(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
    vec2 chartUV(vec3 v){
      v.xy=turnEarth(v.xy,-earthView.z);
      v.yz=turnEarth(v.yz,-earthView.y);
      return vec2(.40556+.159155*(atan(v.x,v.z)-earthView.x),.5+.31831*asin(clamp(v.y,-1.,1.)));
    }
    float openWater(vec2 p){
      // A quiet centre for the type, with more texture above and below it.
      vec2 q=p*vec2(1.,1.36);
      return .05+.95*smoothstep(.36,.81,length(q));
    }
    float headroom(vec2 uv){
      // Reduce glare only where the fixed links cross the limb.
      float nearTop=1.-smoothstep(.071,.146,uv.y);
      return 1.-.82*nearTop*smoothstep(.44,.74,uv.x);
    }
  `;
  const FORMS = `
    uniform vec2 pupil;
    uniform float span,enlargement;
    attribute vec4 seed;
    varying vec4 ink;
    uniform float chapter, energy, daylight,bio;
    uniform vec3 sampleInk;
    uniform vec3 study;
    uniform vec4 focal;
    ${GEOGRAPHY}
    ${AstraStudies.shader}
    vec3 shape(float k,float a,float b,float c,float t) {
      float n=sin(a*3.+t*.33+b*.4);
      if(k<.5) { // ink in water
        float r=.71+.14*n+.19*sin(a*2.+t*.27)+.24*cos(b+a*2.-t*.6);
        vec3 v=vec3(cos(a)*r,sin(a)*r,.47*sin(b+a*2.-t*.6)+.26*n);
        v.yz=tilt(v.yz,.61+.35*sin(.32*t));return v;
      }
      if(k<1.5) { // the five dry pigments
        float strand=floor(seed.y*5.)-2.;
        float u=a/TAU*2.-1.,v=fract(seed.y*5.);
        return vec3(u,.24*sin(7.*u+strand*.49+.3*t)+.18*strand+.23*v*cos(6.*u+strand),.41*sin(u*5.+strand+.27*t));
      }
      if(k<2.5) { // Blue pigment. A gust opens a fine stroke into separate bristles.
        float u=fract(seed.x+t*.013+daylight)*2.48-1.24;
        float band=seed.y*7., lane=(floor(band)-3.)/3.;
        float phase=.39*t+4.1*daylight;
        float swell=4.86*u-phase+.46*sin(3.7*u+.35*phase);
        float wave=.47*sin(swell)+.18*sin(1.92*swell+.55);
        float fan=.31*cos(1.36*swell+.28*phase)+.21*sin(u*3.4+phase*.32);
        float hair=(fract(band)-.5)*(.08+.19*(1.-c)+.22*abs(fan));
        float lift=.15+.85*sqrt(energy);
        float y=wave+lane*fan+hair+.065*sin(u*8.-phase+lane*4.);
        y+=.17*energy*sin(17.*u+lane*2.6-1.4*phase);
        return vec3(u,lift*y,.27*cos(swell+lane*2.));
      }
      if(k<3.5) { // Elio's paper loop
        float lane=2.*seed.y-1.;
        float turn=a*1.5+t*.38;
        float r=.74+.38*lane*cos(turn);
        vec3 v=vec3(r*cos(a),r*sin(a),.46*sin(turn)*lane+.17*n);
        v.xz=tilt(v.xz,.38*t); v.yz=tilt(v.yz,.76);
        // One ribbon, a fanned set of pigment swatches, two linked loops.
        // Shared seeds keep the threads continuous as the focus shifts.
        float fan=smoothstep(.0,1.,bio), link=smoothstep(1.,2.,bio);
        if(fan>0.){
          float leaf=floor(seed.y*12.), across=fract(seed.y*12.)-.5;
          float angle=leaf*TAU/12.+t*.115;
          float lengthwise=seed.x;
          float rad=.19+.99*lengthwise;
          vec3 sheet=vec3(rad,across*.48,.20*sin(3.*angle+lengthwise*2.+t*.43));
          sheet.yz=tilt(sheet.yz,.66+lengthwise*1.22+.46*cos(t*.7+angle));
          sheet.xy=tilt(sheet.xy,angle+.41*lengthwise);
          sheet.yz=tilt(sheet.yz,.41+.23*sin(t*.54));sheet.xz=tilt(sheet.xz,.27*sin(t*.65));
          v=mix(v,sheet,fan);
        }
        if(link>0.){
          float s=step(.5,seed.y)*2.-1.;
          float roll=2.*b+t*.22;
          float size=.59+.093*cos(roll)+.022*(c-.5);
          vec3 band=vec3(size*cos(a),size*sin(a),.095*sin(roll));
          band.yz=tilt(band.yz,s*.79+.28*cos(t*.55));
          band.x+=s*.362;
          band.xy=tilt(band.xy,-.77+.27*sin(t*.34));
          band.xz=tilt(band.xz,.34*sin(.53*t));
          v=mix(v,band,link);
        }
        float release=sin(fract(bio)*3.14159);
        v.xy=tilt(v.xy,.72*release*(.32+c));
        v.z+=.43*release*sin(a*5.+b);
        return v;

      }
      if(k<4.5) { // Three trails of pigment climb between the postcards.
        float band=floor(seed.y*3.);
        float x=fract(seed.x+.008*t)*2.-1.;
        float y=-.58*x+.15+(band-1.)*.18+.105*sin(6.*x+band+t*.32);
        y+=.16*sin(3.4*x+t*.21+b)+.024*(c-.5);
        return vec3(x,y,.13*sin(b+6.*x+t*.35)+.07*sin(23.*a+t*.45));
      }
      if(k<5.5){
        // Equal area samples on the visible face plus a margin for rotation.
        float y=2.*seed.y-1., angle=(seed.x-.5)*3.82+earthView.x;
        float r=sqrt(max(0.,1.-y*y));
        vec3 globe=vec3(r*sin(angle),y,r*cos(angle));
        globe.yz=turnEarth(globe.yz,earthView.y);
        globe.xy=turnEarth(globe.xy,earthView.z);
        // An occasional fleck of higher dust floats above the surface.
        float air=pow(seed.w,22.);
        return globe*(.999+.003*(c-.5)+air*(.018+.075*c)*(.76+.24*sin(3.*b+t*.53)));
      }
      // Morph the same filaments. Interpolate their displacement instead
      // of exchanging meshes, including when a scroll reverses mid-turn.
      float plate=study.z, dial=study.x-.5;
      float lane=floor(seed.y*6.), strand=fract(seed.y*6.)-.5;
      float phi=a-t*(.115+.011*lane);
      float shell=max(0.,1.-plate), tide=max(0.,1.-abs(plate-1.));
      float knot=max(0.,1.-abs(plate-2.)), bloom=max(0.,1.-abs(plate-3.));
      float planetRing=max(0.,plate-3.);
      float phase=phi+.075*lane+.19*dial;
      float fold=3.*phase+.92*lane+.29*t;
      float petal=cos(6.*phase+.19*t);
      float r=.944+.024*strand+.008*(lane-2.5);
      r+=shell*(.086*sin(phase+.46*lane)+.034*cos(2.*phase+2.*b));
      r+=tide*(.072*sin(4.*phase+2.*dial)+.052*cos(2.*phase+.5*lane));
      r+=knot*.14*cos(fold+2.*dial);
      r+=bloom*(.098+.062*dial)*petal;
      float z=shell*.21*cos(phase+.4*lane)+tide*.155*sin(4.*phase)
        +knot*.28*sin(fold+2.*dial)+bloom*.165*sin(6.*phase)+.016*strand;
      vec3 halo=vec3(r*cos(phi),r*sin(phi),z);
      halo.y+=tide*.064*sin(halo.x*5.+.44*t+lane*.4);
      halo.x+=tide*.094*halo.y;
      halo.xy=tilt(halo.xy,.24*t+.61*plate);
      vec3 axis=vec3(cos(phi),sin(phi),.015*strand);
      axis.yz=tilt(axis.yz,(lane-2.5)*(.395+.21*dial));
      axis.xy=tilt(axis.xy,.51+.142*lane+.18*sin(.31*t));
      return mix(halo,axis,planetRing);
    }
    void main(){
      float k=floor(chapter), u=fract(chapter), arc=sin(u*3.14159), b=seed.y*TAU;
      float a=seed.x*TAU,c=seed.z,t=clock, l=seed.w;
      vec3 startShape=shape(k,a,b,c,t), endShape=shape(k+1.,a,b,c,t);
      vec3 v=mix(startShape,endShape,u);
      float gust=k==2.?arc:0.;
      if(gust>.001){
        float band=seed.y*7., lane=floor(band)-3.;
        float theta=startShape.x*2.2+.48*t+.13*lane;
        float r=.69+.117*startShape.y+.058*lane+.028*fract(band);
        vec3 coil=vec3(cos(theta)*r,sin(theta)*r,.47*sin(2.*theta+.24*lane));
        coil.yz=tilt(coil.yz,.81);
        coil.xy=tilt(coil.xy,.85-1.8*u);
        // Every strand stays in flight, with the outside fibres arriving last.
        float carry=smoothstep(.04,.54,u)*(1.-smoothstep(.51,.99,u));
        v=mix(v,coil,carry*(.94+.055*c));
      }
      float grit=pow(abs(l*2.-1.),9.);
      float sculpt=studyArrival*max(0.,1.-abs(chapter-3.));
      float light=0.;
      if(sculpt>0.){
        vec4 form=model();
        v=mix(v,form.xyz,sculpt);
        light=form.w;
      }
      float planet=1.-smoothstep(.035,.58,abs(chapter-5.));
      float haze=mix(.019+.43*grit,.008+.39*pow(abs(2.*l-1.),18.),sculpt);
      haze*=1.-planet;
      v+=vec3(c-.5,sin(70.*a+b),cos(b*9.+a*5.))*(haze+.31*arc-.284*gust);
      v.z+=(arc-.89*gust)*.74*sin(3.*a+b);
      float m=1./max(.25,1.-v.z*(.19+.22*arc));

      m=mix(m,1.,planet);
      vec2 st=focal.xy+(v.xy*m+aim*v.z*.067*(1.-planet))*focal.zw;
      st+=drift(st)*(1.-planet);
      vec3 tone=mix(vec3(.41,.68,1.),vec3(1.,.53,.19),smoothstep(-.55,.55,cos(a+.29*clock)+.36*v.z));
      float palette=floor(seed.y*5.);
      vec3 paint=palette<.5?vec3(1.,.39,.08):palette<1.5?vec3(.19,.72,.54):palette<2.5?vec3(.73,.72,.68):palette<3.5?vec3(.92,.31,.16):vec3(.24,.61,1.);
      tone=mix(tone,paint,1.-smoothstep(.01,.65,abs(chapter-1.)));
      vec3 blue=mix(vec3(.733,.224,.008),vec3(1.,.56,.30),c*c);
      tone=mix(tone,blue,1.-smoothstep(.05,.78,abs(chapter-2.)));
      float live=smoothstep(2.39,2.93,chapter);
      float city=1.-smoothstep(.06,.58,abs(chapter-4.));
      float studio=planet;
      float trail=floor(seed.y*3.);
      float lit=exp(-4.*pow(abs(trail-study.y),2.));
      vec3 dye=trail<.5?vec3(1.,.50,.22):trail<1.5?vec3(.23,.78,.68):vec3(.39,.63,1.);
      tone=mix(tone,dye,city);

      tone=mix(tone,mix(vec3(.38,.64,1.),vec3(1.,.61,.19),.5+.5*cos(a+clock*.26)),1.-smoothstep(.11,.5,abs(chapter-3.)));
      if(chapter>2.4&&chapter<3.51){
        float sheets=1.-abs(bio-1.);
        vec3 hueSheet=mix(paint,vec3(1.,.84,.54),.46*smoothstep(.1,.91,seed.x));
        tone=mix(tone,hueSheet,sheets);
        tone=mix(tone,mix(vec3(.32,.65,1.),vec3(1.,.58,.18),step(.5,seed.y)),max(0.,bio-1.));
      }
      tone=mix(tone,mix(sampleInk,vec3(1.,.88,.65),.53*c),smoothstep(5.25,5.95,chapter));
      vec3 hue=mix(pigmentInk,vec3(1.,.77,.38),.48*smoothstep(.41,.94,l+.35*v.y));
      hue=mix(hue,vec3(1.,.93,.78),.64*smoothstep(.45,.95,light));
      // Grazing the surface picks out the nearest grain in the current colour.
      vec2 touch=(st-hand)*vec2(aspect,1.);
      float glint=exp(-dot(touch,touch)*136.)*sculpt;
      light*=1.+.84*glint;
      tone=mix(tone,mix(hue,vec3(1.,.91,.68),.32*glint),sculpt);
      float alpha=(.065+.39*c*c+.22*grit)/m;
      float swatch=(1.-abs(bio-1.))*(1.-smoothstep(.12,.58,abs(chapter-3.)))*(1.-sculpt);
      alpha*=1.+swatch*(.42+1.25*smoothstep(.88,.99,seed.x));
      alpha*=mix(1.,.52+.45*lit,city);
      if(studio>0.){
        vec3 normal=normalize(v+vec3(0.,0.,.00001));
        vec2 uv=chartUV(normal);
        vec3 map=texture2D(atlas,uv).rgb;
        float land=map.r, towns=map.g, coast=map.b;
        float facing=smoothstep(-.08,.12,normal.z);
        float grazing=pow(1.-abs(normal.z),3.);
        float day=1.-smoothstep(-.37,.94,normal.x-.32*normal.y);
        float air=pow(l,22.);
        float lightCity=towns*smoothstep(.35,.79,c)+.18*coast;
        vec3 ocean=mix(vec3(.14,.43,.93),vec3(.34,.72,1.),day);
        vec3 stone=mix(vec3(.87,.53,.23),vec3(.44,.85,.93),day);
        vec3 surface=mix(ocean,stone,land);
        surface=mix(surface,vec3(1.,.68,.26),min(1.,lightCity*2.7));
        vec3 sun=mix(vec3(1.,.67,.34),vec3(.46,.76,1.),smoothstep(-.67,.15,normal.y-normal.x));
        surface=mix(surface,sun,.83*grazing);
        surface=mix(surface,vec3(.96,.98,1.),.27*c*c+.36*coast);
        float weight=.21+.79*land+.88*coast+2.1*lightCity+1.3*grazing;
        float hazeDot=(.45+1.39*c*c)*(.84+.16*cos(9.*a+t*.9));
        alpha=mix(alpha,headroom(st)*(weight*(.16+.84*facing)*(.16+.53*c*c)+air*.31)*hazeDot,studio);
        tone=mix(tone,surface,studio);
      }
      alpha*=1.-.67*arc+1.125*gust;
      tone=mix(tone,blue,.62*gust);
      alpha*=mix(1.,1.-smoothstep(.88,1.32,abs(v.x*m)),live*(1.-studio));
      alpha*=1.+live*(.73+city*lit*.73+1.05*phone);
      alpha*=1.-(.225+.17*phone)*smoothstep(5.4,6.,chapter);
      // Quiet the *projected* centre so the near surface never veils the type.
      float openCentre=smoothstep(.48,.76,length(v.xy));
      float horizon=openWater(v.xy*m);
      alpha*=mix(1.,mix(openCentre,horizon,studio),smoothstep(4.41,4.94,chapter));
      // Let the underside breathe just above the illuminated control.
      if(chapter>5.35){
        vec2 ring=(st-focal.xy)/focal.zw;
        float dial=smoothstep(.835,1.024,ring.y)*(1.-smoothstep(.55,.94,abs(ring.x)));
        alpha*=1.-dial*smoothstep(5.35,5.86,chapter);
      }
      alpha*=1.+.85*(1.-smoothstep(.05,.45,abs(chapter-2.)));
      alpha*=mix(1.,.38,phone);
      alpha*=mix(1.,.60+.15*energy,1.-smoothstep(.15,.44,abs(chapter-2.)));
      alpha=mix(alpha,light*(.28+.69*c)*(1.-.47*grit)*mix(1.,.47,phone),sculpt);
      alpha*=mix(smoothstep(.02,.13,st.y)*(1.-smoothstep(.92,1.,st.y)),1.,planet);
      // Behind the pupil, five distinct filaments travel beside the viewer.
      // Dissolve the pupil's filaments under the settled title. The next
      // grains belong to the project signature, with no intermediate ribbon.
      if(progress>2.08 && progress<3.5) {
        float id=floor(seed.y*5.);
        float lane=fract(seed.y*5.)-.5;
        float strand=floor(seed.z*21.);
        float width=fract(seed.z*21.);
        float v1=smoothstep(2.08,2.78,progress);
        float v2=smoothstep(2.43,2.98,progress);

        float z0=seed.x;
        float dd=2.14-1.59*z0-.89*v1;
        float zrot=.18*clock+id*TAU/5.+v1*2.4+z0*3.5;
        float a0=zrot+.22*sin(12.*z0+4.*id)+lane*.24+strand*.006;
        float r0=.25+.075*sin(id*3.+seed.x*6.+clock*.6)+.014*sin(7.*a0+z0*22.);
        float fleck=pow(l,9.);
        vec2 ring=vec2(cos(a0),sin(a0))*r0;
        ring+=vec2(cos(id+z0*4.),sin(id*.23+z0*5.))*.085;
        ring+=vec2(lane,width-.5)*(.013+.25*fleck);
        float tip=smoothstep(2.24,2.70,progress);
        float size=min(.0093*enlargement*span,.72)*mix(1.,.70,phone);
        vec2 passage=ring*mix(size*1.45,1.,tip)/max(.15,dd);
        float alive=smoothstep(.0,.26,dd);
        // The filaments fold into an open, branching web. Sparks chase each other
        // along the branches. The pupil reflects the sky until the prints separate.
        float tt=(z0-.5)*2.;
        float theta=id*1.25664+.30*tt+.27*sin(id*2.+.42*clock)+.6;
        float rr=.455+.26*tt+.087*sin(z0*6.28+id*.63+clock*.31);
        float twist=sin(strand*4.6+id)*.085+lane*.048;
        float off=sin(z0*9.42)*twist+.011*cos(strand*8.+tt*16.+clock*.47);
        float proj=1./(1.-.27*sin(7.*z0+id+clock*.26));
        vec2 filament=tilt(vec2(rr,off+.135*sin(8.*z0+clock*.41+id)),theta);
        filament+=vec2(lane,width-.5)*(.01+.16*fleck);
        filament*=vec2(1.39,.82)*proj;
        filament*=mix(1.,.62,phone);
        vec2 cloud=mix(passage,filament,v2);
        vec2 centre=mix(pupil,vec2(.5,.485),v2);
        vec2 channel=centre+cloud/vec2(aspect,1.);
        float phase=fract(z0*2.5-clock*.32+.27*id);
        float light=exp(-pow(abs(phase-.51)*32.,2.));
        float ray=.28+.65*width*width+.38*fleck;
        float brightness=(.34+.59*c)*ray+light*.88;
        brightness*=mix(alive,1.,v2)*smoothstep(2.12,2.38,progress);
        brightness*=mix(.68,1.,smoothstep(2.33,2.53,progress));
        
        brightness*=mix(1.14,.89,phone);
        brightness*=mix(1.,.25+.5*smoothstep(.01,.17,abs(filament.x)),v2);
        brightness*=1.-.63*smoothstep(3.39,3.57,progress);
        tone=mix(paint,vec3(1.,.90,.73),.37*light);
        vec3 silver=mix(vec3(.36,.59,.86),vec3(.99,.93,.82),.55*width+.45*light);
        tone=mix(silver,tone,smoothstep(2.45,2.91,progress));
        brightness*=.66+.34*smoothstep(2.32,2.52,progress)-.53*v2;
        st=channel+drift(channel)*smoothstep(2.34,2.65,progress);
        alpha=brightness*(1.-.83*smoothstep(2.47,2.91,progress));
        alpha*=1.-smoothstep(3.15,3.5,progress);
        m=(1.38+1.65*fleck+2.11*light)*mix(min(2.6,.71/max(.1,dd)),proj,v2);
      }
      // A wash on light paper is subtractive. Keep its loose grains translucent.
      if(dark<.5 && progress>4.03)tone*=mix(1.,min(1.,alpha*1.1),max(max(city,studio),max(sculpt,1.-smoothstep(.02,.62,abs(chapter-2.)))));
      ink=vec4(dark>.5?tone:tone.bgr,alpha);
      gl_Position=vec4((st-.5)*vec2(2.,-2.),0.,1.);
      gl_PointSize=clamp(scalePx*(.9+.73*c+.46*grit)*m,1.,7.);
    }`;
  const DOT = `
    uniform float dark,progress,encore,chapter;
    varying vec4 ink;
    void main(){
      vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(ink.rgb,ink.a*(1.-smoothstep(.008,.247,dot(d,d))));
      // In Gesso, subtractive blending reads RGB. Let the fading strands
      // and the edge of each grain release the paper beneath the title.
      if(dark<.5 && (encore>.5||(progress>4.03&&chapter>5.3))){
        float wash=encore>.5?1.:smoothstep(5.3,5.94,chapter);
        gl_FragColor.rgb*=mix(1.,clamp(gl_FragColor.a,0.,1.),wash);
      }
      if(dark<.5 && progress>2.65 && progress<4.03){
        gl_FragColor.rgb*=mix(1.,min(1.,gl_FragColor.a*1.24),smoothstep(2.65,3.04,progress));
      }
    }`;

  // Each parcel has a home in the name and a second home on the actual lines
  // of Hello. Scroll determines its entire flight, including reverse travel.
  const TRANSFER = `
    uniform float opening;
    attribute vec4 ends;
    attribute vec4 seed;
    varying vec4 ink;
    void main(){
      float j=seed.y,k=seed.z,l=seed.w;
      // Each sample falls from above the viewport to its own point inside a
      // glyph. The flight is evaluated from time so it survives a resize.
      if(opening>=0.){
        float age=letteringAge(position.xy,position.z,opening);
        float cool=step(1.5,position.z);
        float landAt=opening-age+.48*(k-.5);
        float travel=mix(.86,1.46,seed.x)+cool*.38;
        float release=max(-.075,landAt-travel)+.26*(l-.5);
        float f=clamp((opening-release)/(landAt-release),0.,1.);
        // Accelerate in open air and arrive at the sampled stroke at rest.
        float fall=f*(.58+f*(1.84-1.42*f));
        float free=1.-fall;
        float phase=TAU*fract(seed.x*17.+l*3.);
        vec2 q=ends.xy;
        q.y=mix(-.018-.085*fract(13.*k),q.y,fall);
        float breeze=.052*sin(7.*q.x+4.*q.y+opening*1.32)+.025*sin(19.*q.x+6.*q.y-opening);
        float sway=.031*sin(phase+f*5.6)+.14*(fract(l*7.1)-.5);
        q.x+=free*(breeze+sway)*min(1.45,1./aspect);
        q.y-=progress;
        float nearInk=smoothstep(.63,.995,f);
        // A few closer grains catch the light as they turn. Ease them down
        // near the navigation once its labels start to appear.
        float glint=smoothstep(.91,1.,fract(seed.x*8.31))*(.72+.28*sin(phase+f*8.));
        float airborne=mix(.19,.30,dark)+.40*glint;
        airborne*=1.-.66*smoothstep(.94,1.52,opening)*(1.-smoothstep(.09,.21,q.y));
        float visibility=mix(airborne,.95,nearInk)*(.44+.56*l);
        visibility*=smoothstep(0.,.10,opening)*(1.-smoothstep(.23,.65,age));
        vec3 pigment=mix(vec3(1.,.64,.30),vec3(.55,.74,1.),cool);
        ink=vec4(mix(pigment,vec3(.98,.94,.87),.72*nearInk),visibility);
        gl_Position=vec4((q-.5)*vec2(2.,-2.),0.,1.);
        gl_PointSize=clamp(scalePx*(1.02+.93*l+free*(.32*seed.x+1.1*glint)),1.,6.);
        return;
      }
      float launch=departure(ends.xy);
      float land=.74+seed.x*.17;
      float f=smoothstep(launch,land,progress);
      float arc=sin(3.14159*f);
      vec2 ar=vec2(aspect,1.);
      vec2 src=ends.xy-vec2(0.,progress);
      vec2 dst=ends.zw;
      vec2 uv=mix(src,dst,f);
      vec2 centre=vec2(.55,.44);
      float zz=(k-.5)*.92;
      #if defined(PLUME)
        vec2 c=anchor+plume(j*.79+f*.28)/ar;
        c.y+=.29;
        uv=mix(uv,c,arc*.81)+arc*vec2(.19*sin(j*9.+clock*.4),.15*cos(l*16.+f*6.));
        vec3 color=vec3(1.,.55,.23);
      #elif defined(ECLIPSE)
        float ang=fract(l*71.+k)*TAU+f*3.78+clock*.23;
        vec2 c=core()+vec2(cos(ang),sin(ang))*(radius()*.78+.052*zz+.02*(l-.5)+.015*sin(4.*ang+clock*.6))/ar;
        uv=mix(uv,c,pow(arc,1.32)*.997);
        vec3 color=mix(vec3(.54,.71,1.),vec3(1.,.52,.09),.5-.5*cos(ang-.65));
      #else
        float x=mix(j,uv.x,.64)+.08*sin(k*4.+f*4.);
        uv=mix(uv,vec2(x,wave(x,k*2.-1.)+.095*(l-.5)),arc);
        vec3 color=vec3(.39,.7,1.);
      #endif
      #ifdef ECLIPSE
        zz*=.47;
      #endif
      float m=1./(1.-zz*arc*1.32);
      uv=centre+(uv-centre)*m+drift(uv)*arc;
      float opacity=(1.-smoothstep(.49,.74,progress))*smoothstep(launch-.035,launch+.032,progress)*(1.-smoothstep(land-.055,land+.015,progress));
      ink=vec4(mix(vec3(.92,.904,.865),color,arc),opacity*(.36+.46*l)/m);
      gl_Position=vec4((uv-.5)*vec2(2.,-2.),0.,1.);
      gl_PointSize=clamp(scalePx*(.85+.73*k)*m,1.,7.);
    }`;
  // One threshold per pixel in document space, shared between the solid
  // type and its moving grains. There is no emit queue to undo on a seek.
  const boundary=`
    // Shared mean landing time in seconds. Top strokes receive pigment first,
    // with a gentle ripple across each word. Ink waits for the grains.
    float letteringAge(vec2 uv,float word,float t){
      float x=clamp((uv.x-.067)*1.15,0.,1.);
      float y=clamp((uv.y-.34)*3.,0.,1.);
      float start=word<.5?.81:(word<1.5?1.01:1.70);
      float sweep=word<.5?.17:(word<1.5?.40:.25);
      return t-start-sweep*x-.315*y-.05*sin(12.*x+2.*y);
    }
    float departure(vec2 q){return .082+.29*q.y+.094*q.x+.026*sin(17.*q.x+3.*sin(q.y*11.))+.016*sin(39.*q.x+q.y*22.);}
    float arrival(vec2 q){return .545+.21*q.x+.23*(q.y-1.2)+.028*sin(15.*q.x+9.*q.y);}
  `;
  const typeEnd=3.08, dropDuration=.36, restitution=.36;
  const settled=typeEnd+dropDuration*(1+2*restitution*(1+restitution));
  // Measure from the live period on every frame. The same gravity applies on
  // the descent and both rebounds, even with a resize or missed frame.
  function land(dot,lines,seconds){
    if(seconds<typeEnd || seconds>=settled)return;
    const t=(seconds-typeEnd)/dropDuration;
    let rise=1-t*t;
    if(t>=1){
      let u=t-1, speed=restitution;
      if(u>2*speed){u-=2*speed;speed*=restitution;}
      rise=u*(2*speed-u);
    }
    dot.x+=4.8*dot.r*Math.pow(Math.max(0,1-.82*t),2);
    // The last i sits just above the launch point in the stacked layout.
    const name=lines[1], role=lines[2];
    const gap=role.top+role.offY+role.emberY-(name.top+name.baseOff);
    dot.y-=Math.min(1.04*role.lh,Math.max(0,gap-3*dot.r))*rise;
    dot.r*=1+.12*Math.exp(-Math.pow((t-1)/.064,2));
  }
  window.AstraHero = {boundary, make, typeEnd, settled, land};
  // A small hand-drawn Atlantic chart. Coordinates are degrees east and north.
  // Only the visible longitudes are needed for the restrained rotation below.
  function drawAtlas(THREE){
    const sheet=document.createElement('canvas');
    sheet.width=1440;sheet.height=720;
    const pen=sheet.getContext('2d',{alpha:false});
    pen.setTransform(4,0,0,-4,720,360);
    pen.lineJoin=pen.lineCap='round';
    function land(d,water=false){
      const edge=new Path2D(d);
      pen.fillStyle=water?'#000':'#f00';pen.fill(edge);
      pen.strokeStyle=water?'#480065':'#bd00ff';
      pen.lineWidth=water?.36:.64;pen.stroke(edge);
    }
    // Laurentian shield, eastern seaboard, Gulf and Caribbean
    land('M-167 68 L-137 70 -123 69 -112 70 -106 69 -95 71 -93 66 -87 68 -83 64 -91 62 -94 59 -93 56 -88 55 -82 55 -80 51 -79 55 -76 57 -78 62 -70 61 -66 58 -64 60 -60 54 -56 52 -59 51 -64 50 -66 50 -71 47 -68 48 -65 47 -64 46 -60 47 -61 45 -65 44 -64 45 -67 45 -70 43 -71 42 -70 41 -74 40.6 -74.7 39 -76 39 -75 37 -76 36 -75.5 35 -78 34 -81 32 -81.5 30 -80 27 -80.4 25.4 -81.2 24.9 -83 27.8 -82.6 29 -84.5 30 -86 30.4 -90 30 -89.4 29 -91 29 -94 29.6 -97 27 -97.6 23 -96 19 -93 18 -91 19 -90 21 -87 21.6 -88 18 -88.4 16 -84 16 -83 15 -83.8 11 -82 9 -80 9 -79 9.6 -76.9 8.6 -77 7 -80 8 -82 8 -84 9 -86 11 -88 13 -92 14 -94 16 -97 15.7 -101 17 -105 20 -106 23 -110 27 -115 32 -112 27 -110 23 -111 23 -115 27 -117 33 -121 36 -124 41 -124 47 -123 49 -127 51 -133 56 -145 60 -158 59Z');
    land('M-59.4 47L-57 50.9 -56.8 49 -55 49.8 -53 48.7 -54 47.6 -52.8 46.7 -56 47.4Z M-93 73L-81 73 -77 70 -68 70 -62 66 -65 65 -68 63 -73 65 -76 64 -77 67 -84 70Z M-83 78L-72 82 -63 81 -71 76 -81 75Z');
    land('M-85 21.9L-83 22.7 -80 23.1 -77 22 -74.1 20.2 -77.7 19.9 -79.6 21.6Z M-74.6 19.8L-71.6 19.9 -68.2 18.6 -71.4 17.7 -72.4 18.4 -74.6 18.1Z M-78.5 18.3l2.5 .1 -.8 -.7Z M-67.5 18.5l2.3 0 -1 -0.65Z');
    land('M-92 47L-88 48 -84.5 47.8 -87 46.5 -89 47Z M-87.6 45.8l1.5 .4 -.5 -4 -1.2 .2Z M-84.9 46l3.8 -.3 -1.2 -2.9Z M-83 41.7l4.3 1 -.6 -.7 -3.3 -.9Z M-79.8 43.7l3.7 .4 -.8 -.6 -2.6 -.3Z',true);
    // The Andes and the Amazon delta
    land('M-77 8.7L-75 11 -71.7 12.4 -71.8 11 -70 11.6 -67.4 10.5 -64.7 10.4 -62.3 10.7 -60.1 8.5 -58 6.8 -54 5.7 -51.6 4.3 -50.2 1.8 -51.3 .4 -49.5 -.3 -48.3 -.5 -46.5 -.8 -44.6 -2 -43 -2.6 -40 -2.9 -37.5 -4.8 -35.3 -5.5 -34.8 -7.5 -35.4 -9.4 -37.4 -11.3 -38.7 -13 -39 -16.4 -40.1 -19.6 -41 -21.2 -42.2 -23 -44.4 -23 -46 -24 -48.6 -25.5 -48.5 -28.3 -50 -30 -52 -32.5 -53.4 -34 -56 -34.9 -58 -34.5 -57 -36.2 -57.4 -38 -59 -39 -62.4 -39.5 -62 -41 -64.9 -41 -64 -42.7 -65 -44.6 -67 -46 -66 -47.7 -67.1 -49 -69 -51.6 -68.3 -53 -65 -55 -68 -55.5 -72 -54.5 -75 -51.5 -74.6 -49 -75.5 -46.6 -73 -44 -74.4 -42.2 -73 -39.5 -73.5 -36 -71.4 -32 -70.5 -27 -70.3 -22 -70.3 -18.5 -75.5 -15.6 -77.7 -11.7 -79.4 -8 -81.1 -5 -80 -3 -80.8 -1 -79.8 1 -77.2 3 -77.4 6Z');
    land('M-73 78L-60 82 -40 84 -24 82.8 -12 80 -20 76 -18 73 -23 71 -21 69 -32 66 -38 65 -43 60 -46 60 -52 65 -50 68 -54 70 -57 74 -65 76Z M-24 65L-22 66 -17 66.4 -13.5 65 -16 63.5 -21.3 64Z');
    // North Atlantic, Mediterranean and Red Sea
    land('M-17.4 14.7L-16 18 -17 21 -15 23 -12 26 -10 28 -9.5 31 -6.5 34 -5.8 35.9 -3 35.2 -.2 35.8 3 36.9 7.5 37 11 37.1 10.3 34 12.4 33 15 32 16 31.1 19 30.4 20.3 32.1 22.8 32.8 25.7 31.5 29.2 31.1 32.5 31.5 32 29.7 34.7 26.5 37.5 20 40.2 15 43.2 11.8 48.8 11.4 51.5 11.9 50.4 8.1 48 4 43 0 41 -2.4 39.2 -6.7 40.5 -10.4 40.5 -14.4 39.4 -16.3 34.7 -19.7 35.6 -23.4 32.7 -26 31.4 -29.6 28 -32.5 25 -34 20 -34.8 18 -33 16 -28 14.5 -24 11.7 -17 13.7 -12 12.6 -6 9 -1.3 9.6 3.7 8 4.6 6 4.3 4 6.4 .7 6.2 -2.2 4.8 -7.5 4.4 -10 6 -13.2 8.7 -13.7 10 -16.7 12.4Z M43 -25l1 5 2 5 4 3 -1 -6 -3 -7Z');
    land('M-9.5 43L-8 43.8 -4 43.4 -1.5 43.5 -1.2 46 -4.8 48.4 -2 48.7 -1.5 49.7 .1 49.4 1.6 50.9 4.4 51.8 5.3 53.3 8.5 53.7 8 56.7 10.6 57.7 9.7 55.2 14 54 19 54.6 22 57 24 59 29.8 60 23 60.5 21 62 24.6 65.5 22 66 18 63 17.3 60 18.5 59 14 55.5 11.5 58 10.5 59.6 7 58 4.8 59.4 5.3 62.4 11.8 65 16 69 24 71 30 70 43 67 40 65 69 71 100 74 114 20 82 6 69 23 55 23 58 17 44 12.8 42 16 35 28.1 34.4 31 36 35.7 33 36.2 30 36 27.4 37 26.4 40.1 23.4 40.7 23.8 38 22.6 36.5 21.1 38 19 41 16 43.4 13.5 45.7 12.3 45.3 13.8 43.3 16 41.6 18.5 40.2 16.1 40.6 16.4 38.8 15.6 38.1 15.6 40 12.8 41.1 10.6 43.8 8.6 44.1 5.5 43.2 3.2 43.5 3 41.9 .5 40.5 -.5 39 0 38 -2.1 36.7 -5.4 36 -7 37.1 -9 37Z');
    land('M-5.8 58.5L-3 58.6 -4 56.7 -1.7 57.4 -3 55.9 -.7 54.2 1.8 52.6 .8 51.3 1.3 51 -5.7 50.1 -3.4 51.4 -5.1 51.8 -3.8 53.3 -3.3 54.7 -5.9 55.6Z M-10.4 51.5L-10 53.8 -8.3 54.4 -7.3 55.4 -5.5 54.8 -6.1 52.2Z M8.8 43L9.6 42 9 41.3Z M8.4 41L9.8 40.7 9.4 39 8.4 39Z M12.5 38L15.4 38.2 15 36.8Z');
    land('M27.7 42L30 45.5 33 46 34 44.7 36 45 38.7 47 37.3 44.8 41.6 41.5 38 41 34.8 42 30 41Z M48 47l5 -.1 -2 -5 4 -4 -6 -.7 1 5 -3 1Z',true);
    // Warm concentrations of light, with more isolated embers on the coasts.
    pen.globalCompositeOperation='lighter';
    const cities=[[-118,34],[-104,20],[-99,19],[-96,30],[-87,42],[-84,34],[-80,26],[-79,44],[-76,39],[-74,41],[-71,42],[-73,46],[-79,9],[-74,5],[-66,10],[-77,-12],[-46,-23],[-43,-22],[-38,-12],[-35,-8],[-58,-34],[-71,-33],[-9,39],[-3,40],[2,41],[0,51.5],[2.3,48.8],[5,52],[7,51],[10,53],[12,46],[9,45],[12,42],[15,41],[22,38],[19,52],[29,41],[33,46],[37,55],[-7,33],[3,36],[10,36],[30,31],[31,29],[32,25],[3,6],[-1,6],[-16,15],[15,-4],[28,-26],[18,-34],[36,-1],[39,21],[44,33]];
    for(const [x,y] of cities){
      const g=pen.createRadialGradient(x,y,.08,x,y,4.4);
      g.addColorStop(0,'#00fc00');g.addColorStop(.36,'#007300');g.addColorStop(1,'#000');
      pen.fillStyle=g;pen.fillRect(x-5,y-5,10,10);
    }
    const atlas=new THREE.CanvasTexture(sheet);
    atlas.flipY=false;atlas.generateMipmaps=false;
    atlas.minFilter=atlas.magFilter=THREE.LinearFilter;
    return atlas;
  }
  function make({THREE, renderer, paper, mode, dark, compact, composite, lines, statement}) {
    const scene=new THREE.Scene(), camera=new THREE.Camera();
    const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
    let state=52309;
    function random(){ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; }
    const data=new Uint8Array(256*256*4);
    for(let i=0;i<data.length;i++) data[i]=random()*256;
    const noise=new THREE.DataTexture(data,256,256);
    noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
    noise.magFilter=noise.minFilter=THREE.LinearFilter;
    noise.needsUpdate=true;
    const uniforms={
      atlas:{value:null},earthView:{value:new THREE.Vector3()},
      readingAir:{value:new THREE.Vector2()},
      windBox:{value:new THREE.Vector4()},scatter:{value:0},bio:{value:0},
      sampleInk:{value:new THREE.Vector3(1,.45,.12)},
      study:{value:new THREE.Vector3()},encore:{value:0},rimTurn:{value:0}, chapter:{value:0},energy:{value:0},daylight:{value:0},focal:{value:new THREE.Vector4()},
      bounds:{value:lines.map(()=>new THREE.Vector4())},
      grain:{value:noise}, paper:{value:paper}, fluid:{value:null},
      opening:{value:-1},
      clock:{value:0}, aspect:{value:1}, progress:{value:0}, depth:{value:0},
      phone:{value:0}, dark:{value:dark?1:0}, wind:{value:0}, scalePx:{value:1},
      aim:{value:new THREE.Vector2()}, hand:{value:new THREE.Vector2(-5,-5)},
      anchor:{value:new THREE.Vector2(.6,.68)}
    };
    function material(vertexShader,fragmentShader,dust){
      return new THREE.ShaderMaterial({
        vertexShader,fragmentShader,uniforms,defines:{[mode.toUpperCase()]:1},
        depthWrite:false,depthTest:false,transparent:dust,
        blending:dust?(dark?THREE.AdditiveBlending:THREE.SubtractiveBlending):THREE.NoBlending
      });
    }
    const layer=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material(
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',COMMON+SKY,false));
    layer.frustumCulled=false;
    scene.add(layer);
    function points(count,vs){
      const geo=new THREE.BufferGeometry(), seeds=new Float32Array(4*count);
      for(let i=0;i<seeds.length;i++) seeds[i]=random();
      geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
      geo.setAttribute('seed',new THREE.BufferAttribute(seeds,4));
      const mesh=new THREE.Points(geo,material(COMMON+boundary+vs,DOT,true));
      mesh.frustumCulled=false;
      scene.add(mesh);
      return mesh;
    }
    const max=compact?80000:218000;
    const dust=points(max,POINTS), parcels=compact?6000:12000;
    const forms=points(compact?29000:73000,FORMS);
    const pose=AstraStudies.attach(THREE,forms.geometry,uniforms);

    // Bold procedural 3D WebGL dust-particle sculptures for Inside Partho-WebTech:
    // Frontend (coat === 2): iconic 3D </> code emblem.
    // Launch   (coat === 4): iconic 3D launching rocket with animated exhaust.
    const SCULPT_VS = `
      uniform vec4 focal;
      uniform float uPhotoMix, uPhotoKind;
      attribute vec3 pColor;
      attribute vec4 seed;
      varying vec4 ink;
      void main(){
        float r1=seed.x, r2=seed.y, r3=seed.z, r4=seed.w;
        float t=clock;
        vec3 p=position;
        vec3 tone=pColor;
        float alphaBoost=1.;

        if(abs(uPhotoKind-1.)<.25){
          // Launch rocket: gentle liftoff bob + live flame pulse & streaming exhaust sparks.
          if(p.z>9.){
            // Flame/spark marker encoded as p.z = 10.0 + localZ
            float lz=p.z-10.;
            float life=fract(r2+t*(.55+.55*r3));
            float sway=.025*sin(t*7.+r1*31.+life*9.);
            p.x=p.x*(.65+life*.95)+sway*life;
            p.y=0.39+life*(.58+.22*r4);
            p.z=lz*(.6+life*.7);
            tone=mix(vec3(1.,.96,.78),vec3(1.,.48,.10),smoothstep(.0,.72,life));
            tone=mix(tone,vec3(.95,.24,.06),smoothstep(.65,1.,life));
            alphaBoost=(1.-smoothstep(.35,1.,life))*(.85+.45*sin(t*14.+r1*40.));
          }else{
            p.y+=.028*sin(t*1.65);
          }
          p.xy=tilt(p.xy,.18);
          p.xz=tilt(p.xz,aim.x*.28+.18*sin(t*.46));
          p.yz=tilt(p.yz,-aim.y*.16+.05*cos(t*.38));
        }else{
          // Gentle 3D float & tilt for </>, Calendar, and Open Book sculptures.
          p.y+=.022*sin(t*1.15);
          p.xz=tilt(p.xz,aim.x*.28+.17*sin(t*.42));
          p.yz=tilt(p.yz,-aim.y*.16+.05*cos(t*.35));
          // Open Book: subtle rising light motes above the pages (encoded via p.z < -9).
          if(uPhotoKind>2.5 && p.z<-9.){
            float lz=p.z+10.;
            float rise=fract(r2+t*(.16+.18*r3));
            p.y-=rise*.45;
            p.x+=sin(t*1.8+r1*20.)*.04*rise;
            p.z=lz;
            alphaBoost=sin(rise*3.14159);
          }
        }

        float m=1./max(.35,1.-p.z*.28);
        float inv=max(0.,1.-uPhotoMix);
        float scatter=inv*sqrt(max(inv,.0001));
        float ang=r1*TAU+t*(.55+.75*r3);
        vec2 swirl=vec2(cos(ang),sin(ang))*(.24+1.35*r2)*scatter;
        p.xy+=swirl;
        p.z+=(r3-.5)*1.6*scatter;

        vec2 st=focal.xy+(p.xy*m+aim*p.z*.05)*focal.zw;
        st+=drift(st)*(.85+.55*r2);

        float twinkle=.80+.20*sin(t*(1.8+r3*2.6)+r1*43.);
        float spec=.58+.42*r4;
        float alpha=uPhotoMix*spec*twinkle*alphaBoost;
        alpha*=smoothstep(.02,.09,st.y)*(1.-smoothstep(.92,1.,st.y));
        vec3 lit=tone*(1.08+.42*r3);
        ink=vec4(dark>.5?lit:(vec3(1.)-lit)*.72,alpha);
        gl_Position=vec4((st-.5)*vec2(2.,-2.),0.,1.);
        gl_PointSize=clamp(scalePx*(1.35+1.75*r4+1.1*scatter*r2)*m,1.4,6.6);
      }
    `;

    function buildSculpt(count, kind) {
      const pu = {
        clock: uniforms.clock, aspect: uniforms.aspect, progress: uniforms.progress,
        dark: uniforms.dark, scalePx: uniforms.scalePx, aim: uniforms.aim,
        hand: uniforms.hand, focal: uniforms.focal, chapter: uniforms.chapter,
        encore: uniforms.encore, uPhotoMix: { value: 0 }, uPhotoKind: { value: kind }
      };
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const seeds = new Float32Array(count * 4);
      const setP = (i, x, y, z, r, g, b) => {
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
        seeds[i * 4] = random(); seeds[i * 4 + 1] = random();
        seeds[i * 4 + 2] = random(); seeds[i * 4 + 3] = random();
      };
      const strokeSeg = (i, ax, ay, bx, by, rad, depth, r, g, b) => {
        const u = random(), a = random() * Math.PI * 2;
        const rr = Math.pow(random(), 0.42) * rad; // denser near bright outer rim
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const x = ax + dx * u + nx * Math.cos(a) * rr;
        const y = ay + dy * u + ny * Math.cos(a) * rr;
        const z = Math.sin(a) * depth * (0.65 + 0.35 * (rr / rad));
        const rim = 0.78 + 0.42 * (rr / rad);
        setP(i, x, y, z, Math.min(1, r * rim), Math.min(1, g * rim), Math.min(1, b * rim));
      };

      if (kind < 0.5) {
        // Frontend: bold 3D </> code emblem + delicate outer orbit halo + ambient motes.
        const segs = [
          // Left chevron <
          { ax: -0.44, ay: -0.42, bx: -0.96, by: 0.0,   rad: 0.085, d: 0.14, c: [0.24, 0.78, 1.0] },
          { ax: -0.96, ay: 0.0,   bx: -0.44, by: 0.42,  rad: 0.085, d: 0.14, c: [0.24, 0.78, 1.0] },
          // Center slash /
          { ax: 0.19,  ay: -0.58, bx: -0.19, by: 0.58,  rad: 0.082, d: 0.16, c: [1.0,  0.76, 0.28] },
          // Right chevron >
          { ax: 0.44,  ay: -0.42, bx: 0.96,  by: 0.0,   rad: 0.085, d: 0.14, c: [0.24, 0.78, 1.0] },
          { ax: 0.96,  ay: 0.0,   bx: 0.44,  by: 0.42,  rad: 0.085, d: 0.14, c: [0.24, 0.78, 1.0] }
        ];
        const ringCut = Math.floor(count * 0.80);
        const dustCut = Math.floor(count * 0.95);
        for (let i = 0; i < count; i++) {
          if (i < ringCut) {
            const s = segs[i % segs.length];
            strokeSeg(i, s.ax, s.ay, s.bx, s.by, s.rad, s.d, s.c[0], s.c[1], s.c[2]);
            // Occasional bright white-gold/cyan specular flecks along the strokes.
            if (random() > 0.86) {
              col[i * 3] = Math.min(1, col[i * 3] * 0.5 + 0.52);
              col[i * 3 + 1] = Math.min(1, col[i * 3 + 1] * 0.5 + 0.52);
              col[i * 3 + 2] = Math.min(1, col[i * 3 + 2] * 0.5 + 0.52);
            }
          } else if (i < dustCut) {
            // Subtle elliptical orbital ring framing the emblem.
            const ang = random() * Math.PI * 2;
            const spread = (random() - 0.5) * 0.045;
            const rx = 1.24 + spread, ry = 0.58 + spread * 0.5;
            const x = Math.cos(ang) * rx;
            const y = Math.sin(ang) * ry;
            const z = Math.sin(ang) * 0.42;
            const warm = Math.max(0, Math.cos(ang - 0.6));
            setP(i, x, y, z, 0.25 + 0.72 * warm, 0.68 + 0.12 * warm, 1.0 - 0.55 * warm);
          } else {
            // Loose ambient dust motes.
            const ang = random() * Math.PI * 2, rad = 0.45 + Math.pow(random(), 0.7) * 0.95;
            const warm = random() > 0.55;
            setP(i, Math.cos(ang) * rad * 1.15, Math.sin(ang) * rad * 0.75, (random() - 0.5) * 0.7,
              warm ? 1.0 : 0.35, warm ? 0.74 : 0.72, warm ? 0.32 : 1.0);
          }
        }
      } else if (kind < 1.5) {
        // Launch: bold 3D rocket body + nosecone + porthole + swept fins + nozzle + live flame!
        const bodyCut = Math.floor(count * 0.46);
        const portCut = Math.floor(count * 0.56);
        const finCut = Math.floor(count * 0.74);
        const nozCut = Math.floor(count * 0.80);
        const flameCut = Math.floor(count * 0.96);
        for (let i = 0; i < count; i++) {
          if (i < bodyCut) {
            // Revolved rocket fuselage + sleek ogive nosecone (-0.86 top -> +0.28 base).
            const u = random();
            const y = -0.86 + u * 1.14;
            let r;
            if (u < 0.40) {
              const t = u / 0.40;
              r = 0.25 * Math.pow(t, 0.62); // pointed nosecone
            } else if (u < 0.82) {
              r = 0.25; // clean cylinder
            } else {
              const t = (u - 0.82) / 0.18;
              r = 0.25 * (1 - 0.28 * t * t); // tapered boat-tail
            }
            const ang = random() * Math.PI * 2;
            const x = Math.cos(ang) * r;
            const z = Math.sin(ang) * r;
            // Nose band & subtle waist stripe in signature amber-gold.
            const band = (u > 0.26 && u < 0.34) || (u > 0.74 && u < 0.79);
            const rim = 0.65 + 0.55 * Math.abs(Math.sin(ang));
            const rr = band ? 1.0 : 0.76 * rim;
            const gg = band ? 0.68 : 0.84 * rim;
            const bb = band ? 0.24 : 1.0 * rim;
            setP(i, x, y, z, Math.min(1, rr), Math.min(1, gg), Math.min(1, bb));
          } else if (i < portCut) {
            // Glowing circular porthole window on the front face of the fuselage.
            const ang = random() * Math.PI * 2;
            const isRing = random() > 0.28;
            const pr = isRing ? 0.088 + (random() - 0.5) * 0.022 : random() * 0.068;
            const x = Math.cos(ang) * pr;
            const y = -0.22 + Math.sin(ang) * pr;
            const z = Math.sqrt(Math.max(0.01, 0.25 * 0.25 - x * x)) + 0.025;
            if (isRing) setP(i, x, y, z, 1.0, 0.80, 0.38);
            else setP(i, x, y, z, 0.28, 0.82, 1.0);
          } else if (i < finCut) {
            // Bold swept left & right aerodynamic fins (+ hint rear fin for 3D depth).
            const which = i % 2 === 0 ? -1 : 1;
            const u = random(), v = random();
            const innerX = which * 0.22;
            const outerX = which * (0.22 + 0.30 * Math.pow(u, 0.7));
            const topY = -0.02 + u * 0.26;
            const botY = 0.28 + u * 0.14;
            const x = innerX + (outerX - innerX) * Math.sqrt(v);
            const y = topY + (botY - topY) * random();
            const z = (random() - 0.5) * 0.065;
            const edge = v > 0.72 || u > 0.72;
            setP(i, x, y, z, edge ? 1.0 : 0.85, edge ? 0.62 : 0.48, edge ? 0.20 : 0.22);
          } else if (i < nozCut) {
            // Flared engine nozzle bell.
            const u = random(), ang = random() * Math.PI * 2;
            const y = 0.27 + u * 0.12;
            const r = 0.13 + u * 0.075;
            setP(i, Math.cos(ang) * r, y, Math.sin(ang) * r, 0.95, 0.76, 0.42);
          } else if (i < flameCut) {
            // Blazing exhaust plume (p.z encoded as 10.0 + lz for live downward animation!).
            const ang = random() * Math.PI * 2;
            const r = Math.pow(random(), 0.6) * 0.155;
            setP(i, Math.cos(ang) * r, 0.39, 10.0 + Math.sin(ang) * r, 1.0, 0.86, 0.45);
          } else {
            // Delicate spark trail & ambient launch dust around the rocket.
            const ang = random() * Math.PI * 2, rad = 0.35 + random() * 0.82;
            const warm = random() > 0.35;
            setP(i, Math.cos(ang) * rad, (random() - 0.42) * 1.35, (random() - 0.5) * 0.6,
              warm ? 1.0 : 0.42, warm ? 0.66 : 0.74, warm ? 0.24 : 1.0);
          }
        }
      } else if (kind < 2.5) {
        // About Partha 02 (Discipline): 3D mint/emerald Calendar with bold Checkmark.
        const bodyCut = Math.floor(count * 0.36);
        const headCut = Math.floor(count * 0.58);
        const ringCut = Math.floor(count * 0.70);
        const checkCut = Math.floor(count * 0.94);
        const roundedBox = (hw, hh, rad) => {
          // Sample surface weighted slightly toward the outer rounded border.
          const edge = random() > 0.48;
          let x, y;
          if (edge) {
            const perim = random();
            if (perim < 0.25) { x = (random() * 2 - 1) * hw; y = -hh; }
            else if (perim < 0.50) { x = (random() * 2 - 1) * hw; y = hh; }
            else if (perim < 0.75) { x = -hw; y = (random() * 2 - 1) * hh; }
            else { x = hw; y = (random() * 2 - 1) * hh; }
            const ix = Math.max(-(hw - rad), Math.min(hw - rad, x));
            const iy = Math.max(-(hh - rad), Math.min(hh - rad, y));
            const dx = x - ix, dy = y - iy, d = Math.hypot(dx, dy) || 1;
            if (Math.abs(x) > hw - rad && Math.abs(y) > hh - rad) {
              x = ix + (dx / d) * rad;
              y = iy + (dy / d) * rad;
            }
          } else {
            x = (random() * 2 - 1) * hw;
            y = (random() * 2 - 1) * hh;
            const ix = Math.max(-(hw - rad), Math.min(hw - rad, x));
            const iy = Math.max(-(hh - rad), Math.min(hh - rad, y));
            const dx = x - ix, dy = y - iy, d = Math.hypot(dx, dy);
            if (d > rad) { x = ix + (dx / d) * rad; y = iy + (dy / d) * rad; }
          }
          return [x, y, edge];
        };
        for (let i = 0; i < count; i++) {
          if (i < bodyCut) {
            const [x, y, edge] = roundedBox(0.64, 0.46, 0.16);
            const cy = y + 0.18;
            const z = edge ? (random() - 0.5) * 0.24 : (random() > 0.5 ? 0.12 : -0.12) + (random() - 0.5) * 0.03;
            const br = edge ? 1.0 : 0.72;
            setP(i, x, cy, z, 0.68 * br, 1.0 * br, 0.88 * br);
          } else if (i < headCut) {
            const [x, y, edge] = roundedBox(0.66, 0.16, 0.11);
            const cy = y - 0.36;
            const z = edge ? (random() - 0.5) * 0.28 : (random() > 0.5 ? 0.14 : -0.14) + (random() - 0.5) * 0.03;
            const hi = edge ? 1.05 : 0.84;
            setP(i, x, cy, z, Math.min(1, 0.08 * hi), Math.min(1, 0.88 * hi), Math.min(1, 0.58 * hi));
          } else if (i < ringCut) {
            // Two bold 3D emerald binding rings at top left & top right.
            const cx = i % 2 === 0 ? -0.34 : 0.34;
            const ang = Math.PI + random() * Math.PI * 1.18 - 0.09; // arch over top
            const tubeA = random() * Math.PI * 2;
            const tubeR = Math.pow(random(), 0.45) * 0.068;
            const majR = 0.20;
            const px = cx + Math.cos(tubeA) * tubeR;
            const py = -0.44 + Math.sin(ang) * (majR + tubeR * 0.6);
            const pz = Math.cos(ang) * (majR + tubeR * 0.6) + Math.sin(tubeA) * tubeR;
            setP(i, px, py, pz, 0.10, 0.96, 0.62);
          } else if (i < checkCut) {
            // Bold raised 3D checkmark centered on the calendar face.
            const shortSeg = random() < 0.38;
            if (shortSeg) strokeSeg(i, -0.31, 0.17, -0.07, 0.42, 0.095, 0.10, 0.08, 0.96, 0.60);
            else strokeSeg(i, -0.07, 0.42, 0.34, -0.01, 0.095, 0.10, 0.08, 0.96, 0.60);
            pos[i * 3 + 2] += 0.17;
            if (random() > 0.82) {
              col[i * 3] = Math.min(1, col[i * 3] + 0.35);
              col[i * 3 + 1] = Math.min(1, col[i * 3 + 1] + 0.20);
              col[i * 3 + 2] = Math.min(1, col[i * 3 + 2] + 0.30);
            }
          } else {
            // Ambient mint/emerald dust motes around the icon.
            const ang = random() * Math.PI * 2, rad = 0.65 + random() * 0.55;
            setP(i, Math.cos(ang) * rad, Math.sin(ang) * rad * 0.95, (random() - 0.5) * 0.55,
              0.25, 0.95, 0.70);
          }
        }
      } else {
        // About Partha 03 (Continuous learning): neon cyan Open Book with lime-yellow text lines.
        const pageCut = Math.floor(count * 0.42);
        const coverCut = Math.floor(count * 0.62);
        const notchCut = Math.floor(count * 0.68);
        const linesCut = Math.floor(count * 0.92);
        const archY = (t) => -0.14 * Math.sin(Math.min(1, t) * Math.PI * 0.92);
        for (let i = 0; i < count; i++) {
          if (i < pageCut) {
            // Symmetrical arched left & right inner pages (crisp cyan outline + subtle fill).
            const side = i % 2 === 0 ? -1 : 1;
            const part = random();
            let t = random(), y;
            if (part < 0.34) { y = -0.34 + archY(t); }            // top arched edge
            else if (part < 0.66) { y = 0.40 + archY(t); }        // bottom arched edge
            else if (part < 0.84) { t = 1.0; y = -0.34 + archY(1) + random() * 0.74; } // outer edge
            else { t = 0.0; y = -0.34 + random() * 0.74; }        // center spine
            const x = side * t * 0.72;
            const z = 0.08 * Math.sin(t * Math.PI) + (random() - 0.5) * 0.06;
            const jx = (random() - 0.5) * 0.028, jy = (random() - 0.5) * 0.028;
            setP(i, x + jx, y + jy, z, 0.24, 0.84, 1.0);
          } else if (i < coverCut) {
            // Outer cyan-blue book cover frame.
            const side = i % 2 === 0 ? -1 : 1;
            const p0 = random();
            let x, y;
            if (p0 < 0.42) { x = side * 0.86; y = -0.34 + random() * 0.84; } // outer vertical side
            else if (p0 < 0.62) { x = side * (0.72 + random() * 0.14); y = -0.34; } // top flap
            else { x = side * (0.14 + random() * 0.72); y = 0.50; } // bottom cover edge
            const jx = (random() - 0.5) * 0.028, jy = (random() - 0.5) * 0.028;
            setP(i, x + jx, y + jy, -0.05 + (random() - 0.5) * 0.05, 0.18, 0.78, 1.0);
          } else if (i < notchCut) {
            // Center bottom bookmark notch.
            const u = random();
            let x, y;
            if (u < 0.25) { x = -0.14; y = 0.40 + random() * 0.20; }
            else if (u < 0.50) { x = 0.14; y = 0.40 + random() * 0.20; }
            else if (u < 0.75) { x = (random() * 2 - 1) * 0.14; y = 0.60; }
            else { const s = random() < 0.5 ? -1 : 1; const k = random(); x = s * 0.14 * k; y = 0.48 - 0.08 * k; }
            setP(i, x + (random() - 0.5) * 0.02, y + (random() - 0.5) * 0.02, 0.04, 0.32, 0.88, 1.0);
          } else if (i < linesCut) {
            // Five glowing curved lime-yellow text lines on BOTH pages.
            const side = i % 2 === 0 ? -1 : 1;
            const row = Math.floor(random() * 5);
            const t = 0.14 + random() * 0.70;
            const x = side * t * 0.72;
            const y = (-0.21 + row * 0.115) + archY(t) + (random() - 0.5) * 0.032;
            const z = 0.09 * Math.sin(t * Math.PI) + 0.05 + (random() - 0.5) * 0.02;
            setP(i, x, y, z, 0.78, 1.0, 0.26);
            if (random() > 0.78) {
              col[i * 3] = 0.96; col[i * 3 + 1] = 1.0; col[i * 3 + 2] = 0.62;
            }
          } else {
            // Rising knowledge motes encoded via z < -9.
            const side = i % 2 === 0 ? -1 : 1;
            const x = side * (0.08 + random() * 0.78);
            const y = -0.18 + random() * 0.45;
            const lime = random() > 0.45;
            setP(i, x, y, -10.0 + (random() - 0.5) * 0.35,
              lime ? 0.78 : 0.30, lime ? 1.0 : 0.86, lime ? 0.30 : 1.0);
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('pColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
      const mat = new THREE.ShaderMaterial({
        vertexShader: COMMON + SCULPT_VS, fragmentShader: DOT, uniforms: pu,
        depthWrite: false, depthTest: false, transparent: true,
        blending: dark ? THREE.AdditiveBlending : THREE.SubtractiveBlending
      });
      const mesh = new THREE.Points(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { mesh, mix: pu.uPhotoMix };
    }

    const sculptCount = compact ? 24000 : 58000;
    const frontendCloud = buildSculpt(sculptCount, 0);
    const launchCloud = buildSculpt(sculptCount, 1);
    const disciplineCloud = buildSculpt(sculptCount, 2);
    const learningCloud = buildSculpt(sculptCount, 3);
    let frontendMix = 0, launchMix = 0, disciplineMix = 0, learningMix = 0;
    const floor=new THREE.Mesh(layer.geometry,material(
      'varying vec2 uvRoom;void main(){uvRoom=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
      'uniform float aspect;'+ROOM+`
        uniform vec3 paper;
        uniform float dark,progress,clock;
        uniform sampler2D grain;
        varying vec2 uvRoom;
        vec2 noisePair(vec2 p){
          vec2 f=fract(p);
          return texture2D(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rg-.5;
        }
        uniform float chapter;
        uniform vec4 focal;
        ${GEOGRAPHY}
        // Integrate an atmospheric edge into the existing paper pass. Match
        // the normal used by the particles so both layers turn together.
        vec3 earthLight(vec2 p){
          float r2=dot(p,p), r=sqrt(r2);
          float gap=abs(1.-r);
          vec3 light=vec3(0.);
          float sun=exp(-6.*dot(p-vec2(.90,-.435),p-vec2(.90,-.435)));
          vec3 rim=mix(vec3(.15,.51,1.),vec3(1.,.61,.23),sun);
          float limb=exp(-gap*24.)*.105+exp(-gap*125.)*.34+exp(-gap*635.)*.43;
          light+=rim*limb*(.62+1.04*sun)+vec3(1.,.57,.24)*sun*exp(-gap*9.)*.072;
          if(r2<1.){
            vec3 n=vec3(p,sqrt(1.-r2));
            vec2 uv=chartUV(n);
            vec2 w=uv*vec2(2.,1.);
            vec2 a=noisePair(w*20.);
            vec2 b=noisePair(w*52.+2.2*a);
            vec2 c=noisePair(w*121.+b*1.54);
            vec2 e=noisePair(w*283.);
            vec2 d=noisePair(w*566.);
            vec3 map=texture2D(atlas,uv+.0032*b+.0019*c+.0015*d).rgb;
            float day=1.-smoothstep(-.37,.94,n.x-.32*n.y);
            float coast=map.b;
            float land=map.r;
            float crags=.69+.27*a.x+.33*b.x+.31*c.x+.29*e.x;
            float city=map.g*land*(.36+.54*step(.25,e.y)+1.16*step(.41,d.y));
            float specks=max(0.,d.x+.48*e.y+.14*c.y);
            vec2 air=w*vec2(13.,23.)+vec2(.025*clock,0.);
            vec2 wind=noisePair(air+a*1.38);
            float high=wind.y+.39*b.x+.27*c.y+.12*e.x+.13*d.x;
            float cloud=smoothstep(.29,.74,high)*(.28+.72*day);
            vec3 ocean=vec3(.009,.065,.166)*(.21+.79*day);
            vec3 earth=mix(vec3(.087,.072,.058),vec3(.068,.20,.23),day);
            vec3 landHue=mix(vec3(1.,.58,.22),vec3(.52,.88,1.),day);
            vec3 back=mix(ocean,earth*crags,land);
            back+=landHue*(.14*land*specks+.12*coast*(.38+specks));
            back+=vec3(1.,.49,.135)*(.41*city+.07*map.g);
            back+=vec3(.45,.70,.97)*cloud*(.175+.29*specks);
            light+=openWater(p)*(back+vec3(.0,.036,.09)*r2*r2);
          }
          return light;
        }
        void main(){
          vec3 ground=paper*(1.-mix(.49,.24,smoothstep(3.3,3.8,progress))*dark);
          float strength=margin(uvRoom);
          if(strength>0.){
            // A folded thread of smoke lifts from the outer edge of the copy.
            vec2 q=uvRoom;
            if(readingAir.y>readingAir.x)q.x=1.-q.x;
            float tm=clock*.083;
            vec2 p=vec2(q.x*aspect,q.y+tm*.48);
            vec2 a=noisePair(p*4.8+tm*.41);
            vec2 b=noisePair(p*10.8+2.1*a-tm);
            float strand=q.x-.24-.11*cos(q.y*6.7+tm)-.14*a.x-.043*b.y;
            float arc=abs(strand)*min(aspect,1.65);
            float falloff=smoothstep(.01,.24,q.y)*(1.-smoothstep(.78,1.,q.y));
            float veil=(.045/(1.+3300.*arc*arc)+.016/(1.+120.*arc*arc))*(.86+a.y+.59*b.x);
            veil*=strength*falloff*(.38+.62*smoothstep(.10,.31,abs(q.y-.5)));
            ground+=veil*mix(vec3(.77,.86,1.),vec3(1.,.78,.63),readingAir.x)*(dark>.5?1.:-.75);
          }
          float earth=1.-smoothstep(.012,.275,abs(chapter-5.));
          if(earth>0.){
            vec2 p=(uvRoom-focal.xy)/focal.zw;
            vec3 atmosphere=earthLight(p)*headroom(uvRoom);
            ground+=earth*(dark>.5?atmosphere:-.54*atmosphere.bgr);
          }
          gl_FragColor=vec4(ground,1.);
        }`,false));
    floor.frustumCulled=false;scene.add(floor);
    const eye=EyeStudy.setup({THREE,scene,u:uniforms,COMMON,DOT,compact,dark});
    const flight=points(parcels,TRANSFER);
    const ends=new THREE.BufferAttribute(new Float32Array(parcels*4),4);
    flight.geometry.setAttribute('ends',ends);
    const motes=points(compact?1680:4780,AIR);
    motes.geometry.setAttribute('methodInk',new THREE.BufferAttribute(new Float32Array(motes.geometry.attributes.position.count*2),2));
    const tints=[[1,.48,.14],[.12,.88,.74],[.68,.48,1.],[.99,.28,.16],[.26,.58,1.]];
    const sample=document.createElement('canvas'), ctx=sample.getContext('2d',{willReadFrequently:true});
    // Sample only when fonts, DPR or layout change. The browser already drew
    // these same four alpha masks for the fluid text pass.
    function samples(items,W,H,cuts){
      const list=[];
      for(const it of items){
        sample.width=Math.ceil(it.planeW);
        sample.height=Math.ceil(it.h+12);
        ctx.drawImage(it.canvas,0,it.offY+6,it.planeW,it.planeH);
        const mask=ctx.getImageData(0,0,sample.width,sample.height).data;
        for(let y=0;y<sample.height;y++)for(let x=0;x<sample.width;x++){
          if(mask[4*(y*sample.width+x)+3]>112)list.push((x+it.left+it.offX+.5)/W,(y+it.top-5.5)/H);
        }
        cuts.push(list.length);
      }
      return list;
    }
    function measure(W,H,dpr){
      chapters(W,H);
      seedAir(motes,W,H,compact);
      eye.measure(W,H);
      const u=uniforms, scale=Math.min(dpr,compact?1.85:2,2560/Math.max(W,H));
      target.setSize(Math.round(W*scale),Math.round(H*scale));
      u.scalePx.value=scale;
      u.aspect.value=W/H;
      u.phone.value=W<900||W<=H?1:0;
      lines.forEach((it,i)=>u.bounds.value[i].set((it.left+.5*it.w)/W,(it.top+.5*it.h)/H,.5*it.w/W,.5*it.h/H));
      const end=lines[2];
      u.anchor.value.set((end.left+end.offX+end.emberX)/W,(end.top+end.offY+end.emberY)/H);
      dust.geometry.setDrawRange(0,Math.min(max,Math.round(Math.max(52000,W*H*.159))));
      const cuts=[], from=samples(lines,W,H,cuts);
      const coords=flight.geometry.attributes.position;
      if(!from.length){flight.geometry.setDrawRange(0,0);return;}
      for(let i=0;i<parcels;i++){
        const a=Math.floor(flight.geometry.attributes.seed.getY(i)*from.length/2)*2;
        const id=a<cuts[0]?0:a<cuts[1]?1:2, it=lines[id];
        coords.setXYZ(i,(from[a]*W-it.left-it.offX)/it.planeW,(from[a+1]*H-it.top-it.offY)/it.planeH,id);
        const dst=eye.aim(i);
        ends.setXYZW(i,from[a],from[a+1],dst[0],dst[1]);
      }
      coords.needsUpdate=true;
      ends.needsUpdate=true;
      flight.geometry.setDrawRange(0,Math.min(parcels,Math.floor(from.length*.54)));
    }
    const smooth=THREE.MathUtils.smoothstep;
    let present=false;
    // All positions below are read during layout, never in the render loop.
    let stops=[], end=0, exitWork=0, enterWork=0;
    function chapters(W,H){
      const narrow=W<900, y=q=>document.querySelector(q).getBoundingClientRect().top/H;
      const work=y('.work-head .display')-.30, wind=y('#wind');
      const start=3.06;
      end=document.getElementById('scroller').getBoundingClientRect().height/H-1;
      // Keep the outgoing pigment visible through the start of the print.
      enterWork=Math.max(4.10,y('.atelier')+.04);
      exitWork=wind-1-.03;
      // Anchor each sculpture to the space the actual layout leaves for it.
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const Hpx=(selector,off)=>rect(selector).top/H+off;
      const orbit=rect('.orbit-value'),lens=rect('.lens');
      const bio=rect('.biography'),heading=rect('#about h2');
      const well=rect('.study-art');
      const scale=rect('.scalewrap'), line=rect('#wind-line');
      const hold=(k,x,cy,r)=>[cy-.5,k,x,.5,r*H/W,r];
      const air=(scale.top+line.bottom)*.5/H;
      const strokeHeight=Math.max(.055,Math.min(.22,(scale.top-line.bottom)*.415/H));
      const about=narrow?(heading.bottom+bio.top)*.5/H:Hpx('#about',.49);
      const city=Hpx('#experience',.50),today=Hpx('#now',.5);
      const medal=(lens.top+lens.height*.5)/H;
      const ringRadius=Math.min(orbit.width*.502,orbit.height*.493)/H;
      stops=[[start,0,.72,.65,.29,.21],[work,1,.5,.60,.47,narrow?.128:.20],
        [air-.5,2,.5,.5,.55,strokeHeight],
        hold(3,narrow?.5:.21,about,narrow?(bio.top-heading.bottom)*.405/H:Math.min(.192*W/H,.345)),
        hold(3,(well.left+well.width*.5)/W,(well.top+well.height*.5)/H,
          Math.min(well.width*.43,well.height*.43)/H),
        [city-.5,4,.5,.5,.60,.5],
        hold(5,.5,today,Math.max(.515,Math.min(.79,Math.max(.424*W/H,.35+.19*W/H)))),
        hold(6,(lens.left+lens.width*.5)/W,medal,ringRadius)];
    }
    let phase=0;
    function follow(p,W,H,dt,kmh) {
      let i=0;while(i<stops.length-2&&p>stops[i+1][0])i++;
      const a=stops[i],b=stops[i+1];
      let f=i===0?smooth(p,3.08,b[0]):smooth(p,a[0],b[0]);
      // Hold all sculptures back until the wind drawing meets the departing sheet.
      if(i===1) f=p<exitWork?0:1;
      if(i===2)f=smooth(p,a[0]+.15,b[0]-.155);
      else if(i>2)f=smooth(p,a[0]+.265,b[0]-.265);
      if(i===5)f=smooth(Studio.data.take,.16,.77);
      const u=uniforms, arc=Math.sin(f*Math.PI);
      const data=Studio.data, catchup=1-Math.exp(-5.3*dt);
      u.bio.value=data.bio;
      u.scatter.value=data.take;
      const tint=tints[data.record], pigment=u.sampleInk.value;
      pigment.x+=(tint[0]-pigment.x)*catchup;
      pigment.y+=(tint[1]-pigment.y)*catchup;
      pigment.z+=(tint[2]-pigment.z)*catchup;
      const word=i>=3?data.workPlume:data.plume;
      u.windBox.value.set(word.x/W,word.y/H-p,word.w/W,word.h/H);
      const s=u.study.value;
      s.x+=(data.axis-s.x)*catchup;
      s.y+=(data.city-s.y)*catchup;
      s.z+=(data.plate-s.z)*(1.-Math.exp(-12*dt));
      u.chapter.value=a[1]+(b[1]-a[1])*f;
      pose(data.coat,dt,i===3?f:i>3?1:0);
      u.energy.value+=(Math.min(1,kmh/60)-u.energy.value)*(1.-Math.exp(-6.5*dt));
      phase+=dt*u.energy.value*.154;
      u.daylight.value=phase;
      const lerp=k=>a[k]+(b[k]-a[k])*f;
      const driftY=(p-(a[0]+(b[0]-a[0])*f))*(i===1?(f===1?1:.8):(i>1?1:.38));
      u.focal.value.set(lerp(2)+arc*.09,lerp(3)-driftY-arc*.08,lerp(4)*(1.+arc*.57),lerp(5)*(1.+arc*.57));
      if(i===2){
        // Stay above the departing slider, then curl down the open left margin.
        // A stable camera keeps the heaviest part of the coil in view.
        const ribbon=u.focal.value;
        ribbon.x=lerp(2)-(W<900?0:.09)*arc;
        ribbon.y=.5-driftY*(1.-.86*arc)+arc*(W<900?-.016:.064);
        ribbon.z=lerp(4)*(1.-.23*arc);
        ribbon.w=lerp(5)*(1.+.125*arc);
        if(W<900){
          const settle=smooth(f,.32,.90);
          ribbon.y+=(.5+b[0]-p-ribbon.y)*settle;
          ribbon.w*=1.-.19*arc;
        }
      }
      if(i===5){
        // Move the ring forward from behind the scattering prints.
        const dolly=1-.42*Math.sin(f*Math.PI);
        u.focal.value.set(.5,lerp(3),lerp(4)*dolly,lerp(5)*dolly);
      }
      if(i===3){
        // The loop crosses the centre line as the two chapters trade sides.
        const flight=u.focal.value;
        flight.x=lerp(2);
        flight.y=lerp(3)-driftY*.98-arc*.045;
        flight.z=lerp(4)*(1.+.28*arc);flight.w=lerp(5)*(1.+.28*arc);
      }
      if(i===3 || i===2){
        const focus=u.focal.value, stage=data.bio;
        const fan=1-Math.abs(1-stage),link=Math.max(0,stage-1);
        const transit=Math.sin(Math.PI*(stage%1));
        const gain=(i===3?1-f:f);
        const size=1+gain*(-.224*fan+.035*link-.088*transit);
        focus.z*=size;focus.w*=size;
        focus.x+=gain*((W<900?.044:.033)*fan-.019*transit);
        focus.y+=gain*(.025*fan-.035*transit+.009*Math.sin(u.clock.value*.73));
      }
      if(i===1 && f===1){
        // The stroke passes under the words as the gallery gives way.
        const wave=u.focal.value, t=smooth(p,exitWork,exitWork+1.04);
        const settle=smooth(p,b[0]-.68,b[0]);
        wave.x=.5+(W<900?0:.165)*(1.-t);
        wave.y=(.51+.37*smooth(p,exitWork,exitWork+.65))*(1.-settle)+Math.min(wave.y,.88)*settle;
        wave.z*=.61+.39*t;wave.w*=.64+.36*t+.32*Math.sin(Math.PI*t);
      }
      return smooth(p,.43,.58)*(1.-smooth(p,enterWork-.45,enterWork)) + smooth(p,exitWork,exitWork+.386)*(1.-smooth(p,end-1.,end-.48));
    }

    function draw(W,H,p,dt,mouse,wind,fluid,primed,kmh,entryTime,bypassFrom){
      const u=uniforms, mix=composite.uHero;
      // On the direct Studio route, stretch the same title release until
      // the blue drawing meets its grains. No camera stations flash past.
      const across = bypassFrom && p < exitWork+.39;
      const titleP = across ? bypassFrom+(4.02-bypassFrom)*(p-bypassFrom)/(exitWork+.39-bypassFrom) : p;
      eye.update(W,H,titleP,dt,mouse);
      const closing=p>end-.48, middle=p>=.755&&!closing;
      let strength=1;
      if(middle)strength=follow(p,W,H,dt,kmh);
      if(across)strength=1;
      if(closing)strength=smooth(p,end-.48,end-.06);
      if(strength<.002||document.hidden){mix.value=0;present=false;return;}
      u.encore.value=closing?1:0;
      if(closing)u.rimTurn.value=(u.rimTurn.value+.032*strength*Math.min(dt,.033))%(2*Math.PI);
      const aboutPhotoActive=Math.abs(u.chapter.value-3)<.55 && u.bio.value<.55;
      const inChapter3 = middle && p>=exitWork && Math.abs(u.chapter.value-3)<.55;
      const aboutFade = 1 - smooth(u.studyArrival.value, 0.02, 0.30);
      const inAbout = inChapter3 && aboutFade > .01;
      const inProcess = inChapter3 && u.studyArrival.value > .28;
      const wantFront = inProcess && Studio.data.coat===2 ? 1 : 0;
      const wantLaunch = inProcess && Studio.data.coat===4 ? 1 : 0;
      const wantDiscipline = inAbout && u.bio.value >= 0.55 && u.bio.value < 1.50 ? 1 : 0;
      const wantLearning = inAbout && u.bio.value >= 1.50 ? 1 : 0;
      const dtC = Math.min(dt, .05);
      const easeTo = (cur, want) => {
        const speed = want > cur ? 7.5 : 16;
        const next = cur + (want - cur) * (1 - Math.exp(-dtC * speed));
        return Math.abs(want - next) < .01 ? want : next;
      };
      frontendMix = easeTo(frontendMix, wantFront);
      launchMix = easeTo(launchMix, wantLaunch);
      disciplineMix = easeTo(disciplineMix, wantDiscipline);
      learningMix = easeTo(learningMix, wantLearning);
      frontendCloud.mix.value = frontendMix * smooth(u.studyArrival.value, 0.28, 0.55);
      launchCloud.mix.value = launchMix * smooth(u.studyArrival.value, 0.28, 0.55);
      disciplineCloud.mix.value = disciplineMix * aboutFade;
      learningCloud.mix.value = learningMix * aboutFade;
      frontendCloud.mesh.visible = frontendCloud.mix.value > .01;
      launchCloud.mesh.visible = launchCloud.mix.value > .01;
      disciplineCloud.mesh.visible = disciplineCloud.mix.value > .01;
      learningCloud.mesh.visible = learningCloud.mix.value > .01;
      const aboutCustomActive = inAbout && u.bio.value >= 0.50;
      const photoSculptActive = aboutCustomActive ||
        Math.max(frontendCloud.mix.value, launchCloud.mix.value,
          disciplineCloud.mix.value, learningCloud.mix.value) > .05;
      floor.visible=middle; forms.visible=middle && ((p>2.08 && p<3.5) || p>=exitWork) && !aboutPhotoActive && !photoSculptActive;
      const reading=u.readingAir.value;
      motes.visible=middle && (p>=exitWork || reading.x+reading.y>0) && !across;
      layer.visible=dust.visible=!middle;
      if(closing)p=.35*(1.-strength);
      const active=mouse.has&&!compact;
      const dx=active?mouse.x/W*2-1:0,dy=active?mouse.y/H*2-1:0;
      const ease=1-Math.exp(-3.4*Math.min(dt,1/30));
      if(!present)u.aim.value.set(0,0);
      u.aim.value.x+=(dx-u.aim.value.x)*ease;
      u.aim.value.y+=(dy-u.aim.value.y)*ease;
      if(mouse.has)u.hand.value.set(mouse.x/W,mouse.y/H);else u.hand.value.set(-5,-5);
      u.clock.value+=Math.min(dt,1/30);
      if(u.chapter.value>3.5&&!u.atlas.value)u.atlas.value=drawAtlas(THREE);
      u.earthView.value.set(.17*Math.sin(u.clock.value*.082)+.052*u.aim.value.x,
        -.186-.044*u.aim.value.y,-.074);
      u.progress.value=across ? titleP : p;
      u.depth.value=smooth(p,.05,.91);
      u.wind.value+=(wind-u.wind.value)*ease;
      u.fluid.value=fluid;
      u.opening.value=entryTime;
      flight.visible=!closing&&(entryTime>=0||(p>.045&&p<.745));
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      composite.tHero.value=target.texture;
      mix.value=smooth(primed,0,.81)*(middle||closing?strength:1.);
      present=true;
    }
    return {measure,draw,eye};
  }
})();
