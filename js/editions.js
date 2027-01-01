// Reliefs share one transparent WebGL layer inside the existing focus control.
// An indexed patch carries (u,v,part). Its coordinates, tangents and shadow
// positions are all evaluated at the same dial value, including reverse travel.
window.makeReliefs=function(lens,redraw){
  if(!window.THREE)return null;
  const node=document.createElement('canvas');
  node.className='reliefs';
  node.setAttribute('aria-hidden','true');
  const gl=node.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const T=window.THREE;
  const renderer=new T.WebGLRenderer({canvas:node,context:gl,alpha:true,antialias:true});
  const scene=new T.Scene(), camera=new T.Camera();
  renderer.setClearColor(0,0);renderer.info.autoReset=false;
  const compact=innerWidth<760, shadowSize=compact?512:1024;
  const shadow=new T.WebGLRenderTarget(shadowSize,shadowSize,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    depthTexture:new T.DepthTexture(shadowSize,shadowSize,T.UnsignedIntType)
  });
  // Tileable scalar field. Only this data texture is needed for striations,
  // shell mottling, silk and the bands of the lapis globe.
  let seed=79161;
  const grain=new Uint8Array(256*256);
  for(let i=0;i<grain.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;grain[i]=seed>>>24}
  const field=new T.DataTexture(grain,256,256,T.RedFormat);
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;
  field.generateMipmaps=true;field.needsUpdate=true;
  const u={
    field:{value:field},depthMap:{value:null},shadowPass:{value:false},
    kind:{value:0},k:{value:.5},clock:{value:0},distanceToStop:{value:0},
    view:{value:new T.Matrix3()}, light:{value:new T.Matrix3()},phase:{value:0}
  };
  const common=`
    uniform int kind;
    uniform float k, clock, distanceToStop,phase;
    uniform mat3 view,light;
    uniform bool shadowPass;
    varying vec3 P,N,V;
    varying vec2 panel;
    const float pi=3.14159265, tau=6.283185307;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  `;

  const vertexShader=common+`
    vec3 ball(float u,float v){
      float a=tau*u, b=(v-.5)*pi;
      return vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
    }
    vec3 silk(float a){
      return vec3(.237*(sin(a)+2.*sin(2.*a)),.237*(cos(a)-2.*cos(2.*a)),.285*sin(3.*a));
    }
    vec3 surface(vec3 v){
      float s=v.x,t=v.y,i=v.z;
      float a=tau*s,b=t*tau;
      if(kind==0){
        // Shell growth lines increase in spacing towards the aperture.
        float f=15.*s+10.*pow(abs(s),5.), w=.134+.062*k;
        float r=.608*exp(-w*f)*(1.-.95*smoothstep(.83,1.,s)),angle=f-1.12+.84*k;
        float rib=pow(.5+.5*cos(23.*f+.95*sin(b)),4.);
        float lip=exp(-550.*f*f);
        float tube=r*(.43+.101*k)*(.991+.04*rib+.069*lip+.009*cos(18.*b));
        vec2 radial=vec2(cos(angle),sin(angle));
        float radius=r+tube*cos(b);
        vec3 p=vec3(radial*radius,tube*1.22*sin(b));
        p.z+=.115*exp(-1.9*f);
        p.yz=rot(-.52)*p.yz;p.xz=rot(.19)*p.xz;
        return (p+vec3(-.116,-.028,0))*1.17;
      }
      if(kind==1){
        // A thick wave with a rounded perimeter. Horizontal cross sections
        // sweep the short sides, leaving a continuous polished lip.
        float x=2.*s-1.,h=cos(b),z=sin(b);
        float v0=h*pow(h*h+.014,-.26);
        float side=z*pow(z*z+.012,-.31);
        // Roll the short ends under as well so no paper-thin cut stays open.
        float edge=abs(x);
        float end=pow(smoothstep(.957,1.,edge),2.);
        float slab=side*sqrt(max(.0,1.-end));
        float ex=x*(1.-.022*pow(abs(v0),8.));
        float time=k*4.85-1.18+.22*sin(clock*.47);
        float f=3.76*ex+1.39*v0+time;
        float crest=.218*sin(f)+.052*cos(5.4*ex-v0*1.64+time);
        float flute=sin(107.*ex+2.46*v0);
        vec3 p=vec3(.722*ex-.162*v0,.35*v0+crest-.046*cos(ex*3.),-.46*v0);
        p.y+=slab*(.066+.0026*flute);
        p.xy=rot(-.123)*p.xy;
        p.yz=rot(-.10)*p.yz;
        return p;
      }
      if(kind==2){
        // Continuous trefoil. A periodic normal frame keeps the threads
        // registered through the last seam as the slider twists the cord.
        vec3 p=silk(a);
        vec3 tangent=normalize(vec3(.237*(cos(a)+4.*cos(2.*a)),.237*(-sin(a)+4.*sin(2.*a)),.855*cos(3.*a)));
        vec3 side=normalize(cross(tangent,vec3(0,0,1)));
        vec3 up=cross(tangent,side);
        float spin=b+3.*a+1.75*k*sin(3.*a)+k*2.9;
        float width=(.155+.019*cos(a*3.+k*6.))*(1.+.057*cos(6.*b)+.007*cos(42.*b));
        p+=width*(side*cos(spin)+up*sin(spin));
        p.xy=rot(-.37)*p.xy;return p;
      }
      if(kind==3){
        if(i>30.){
          if(i>120.)return ball(s,t)*vec3(.11,.11,.055)+vec3(0,0,.263);
          float j=i-31.,d=j*2.399963,rad=.016*sqrt(j+.5);
          vec3 bud=vec3(rad*cos(d),rad*sin(d),.347-.085*rad/.15+.014*cos(17.*j));
          return bud+vec3(.012,.011,.025)*ball(s,t);
        }
        float tier=i<9.?0.:(i<16.?1.:2.);
        float angle=i*tau/(9.-tier*2.)+tier*.78+.13*sin(4.2*i);
        float w=t*2.-1.,arc=sin(pi*clamp(s,0.,1.));
        float l=(.67+.242*k)*pow(.71,tier)*(.966+.036*sin(i*13.));
        float width=(.335+.039*tier)*l*pow(max(.0001,arc),.68)*(.74+.61*s);
        float reach=l*s*(1.-.08*w*w);
        float z=.155*sin(pi*s)+.105*tier+.122*(1.-k)*s+.083*w*w*arc;
        z+=.022*sin(w*13.+i)*s*s+.014*cos(w*26.+i+s)*arc+.075*sin(i)*s+.05*sin(6.*w+2.*i)*s*arc;
        vec2 p=rot(angle+.31*s+.28*(1.-k)*arc)*vec2(reach,w*width);
        return vec3(p,z-.104*s*s*k);
      }
      // A mineral planet, four swept rings and two orbiting moons.
      vec3 p;
      if(i<.5) p=.518*ball(s,t);
      else if(i<4.5){
        float radius=i<1.5?.638:i<2.5?.715:i<3.5?.804:.899;
        float width=i<1.5?.012:i<2.5?.043:i<3.5?.013:.007;
        p=vec3((radius+width*cos(b))*cos(a),.009*sin(b),(radius+width*cos(b))*sin(a));
      }else{
        float o=i<5.5?1.04+3.51*k:-.74+3.51*k;
        float r=i<5.5?.84:.66;
        p=vec3(r*cos(o),i<5.5?.169:-.116,r*sin(o))+ball(s,t)*(i<5.5?.088:.051);
      }
      p.yz=rot(-.135-.554*k)*p.yz;p.xy=rot(.43)*p.xy;
      return p;
    }
    void main(){
      V=position;
      P=view*surface(V);
      if(shadowPass){
        vec3 l=light*P;gl_Position=vec4(l.xy,-l.z,1.12);return;
      }
      vec3 h=vec3(.00017,0,0);
      vec3 a=surface(V+h)-surface(V-h);
      vec3 b=surface(V+h.yxz)-surface(V-h.yxz);
      N=view*normalize(cross(a,b));
      float d=distanceToStop;
      vec3 q=P;
      q.xz=rot(.68*d)*q.xz;
      q.xy=rot(.33*d)*q.xy;
      float z=1.-q.z*.122;
      panel=q.xy/z;
      q.xy/=1.+abs(d)*.96;
      q.xy+=vec2(1.06*d,.48*d)*z;
      gl_Position=vec4(q.xy/vec2(1.94,1.48),-.48*q.z,z);
    }
  `;

  const fragmentShader=common+`
    uniform sampler2D field,depthMap;
    float noise(vec2 p){return texture2D(field,(p+.5)/256.).r;}
    float fb(vec2 p){
      return noise(p)*.5+noise(p*2.19)*.26+noise(p*4.16)*.145+noise(p*8.39)*.095;
    }
    float ridge(float phase){
      return .5+.5*cos(phase)*(1.-smoothstep(1.,4.7,fwidth(phase)));
    }
    float visibility(vec3 p,vec3 n){
      vec3 v=light*(p+n*.006);
      vec2 uv=.5+v.xy/2.24;
      float z=.5-v.z/2.24-.0017;
      float visible=0.;
      for(int i=0;i<12;i++){
        float a=float(i)*2.399963;
        vec2 off=.0032*sqrt(float(i)+.35)*vec2(cos(a),sin(a));
        visible+=step(z,texture2D(depthMap,uv+off).r);
      }
      return visible/12.;
    }
    float softbox(vec3 r,vec3 aim,float halfW,float halfH,float blur){
      aim=normalize(aim);
      vec3 right=normalize(cross(aim,vec3(0,1,0))),up=cross(right,aim);
      float d=dot(aim,r);
      vec2 uv=abs(vec2(dot(r,right),dot(r,up)))/max(.01,d);
      vec2 card=1.-smoothstep(vec2(halfW,halfH)-blur,vec2(halfW,halfH)+blur,uv);
      return card.x*card.y*smoothstep(0.,.3,d);
    }
    vec3 studio(vec3 r,float rough){
      float a=sin(phase)*.4;
      vec3 c=vec3(.026,.028,.047)+.095*max(0.,r.y);
      c+=vec3(2.9,2.53,2.18)*softbox(r,vec3(-.83+a,.94,.82),.36,.83,rough);
      c+=vec3(.64,1.04,1.56)*softbox(r,vec3(.9,.21+a,-.72),.13,.94,rough*.66);
      c+=vec3(1.,.44,.24)*softbox(r,vec3(-.64,-.81,-.32),.73,.1,rough);
      c+=vec3(2.,1.9,1.82)*softbox(r,vec3(.45,.85+a,.34),.63,.065,rough*.51);
      return c;
    }
    void main(){
      if(shadowPass){gl_FragColor=vec4(1.);return;}
      float away=abs(distanceToStop);
      float cut=1.-smoothstep(.18,.89,away);
      float boundary=1.32-away*2.44;
      float reveal=1.-smoothstep(boundary-.38,boundary+.15,sign(distanceToStop)*dot(panel,vec2(.707,.707)));
      float opacity=reveal*cut;
      if(opacity<.003)discard;
      vec3 E=normalize(vec3(0,0,8.2)-P);
      vec3 n=normalize(N);
      bool back=dot(n,E)<0.;
      if(back)n=-n;
      vec3 L=normalize(vec3(light[0].z,light[1].z,light[2].z));
      float shadow=visibility(P,n);
      float diffuse=max(dot(n,L),0.)*(.19+.81*shadow);
      float facing=clamp(dot(n,E),0.,1.);
      float rim=pow(1.-facing,3.);
      float s=V.x,t=V.y,j=V.z;
      vec3 R=reflect(-E,n);
      float grit=noise(gl_FragCoord.xy);
      float band=fb(V.xy*vec2(33.,23.));
      float key=max(0.,dot(R,L));
      float spec=pow(key,35.);
      vec3 col=vec3(0.);
      if(kind==0){
        float f=s*15.+10.*pow(s,5.),b=t*tau;
        float ribs=ridge(23.*f+.95*sin(b));
        float lines=ridge(221.*f+2.2*sin(b)+band*1.7);
        float marks=smoothstep(.58,.89,ridge(11.5*f+sin(b*3.)*.9+band*1.9));
        vec3 nacre=mix(vec3(.91,.183,.015),vec3(1.,.78,.46),.12+.80*ribs);
        nacre=mix(nacre,vec3(.41,.036,.004),marks*.68);
        nacre*=.79+.17*lines+.22*band;
        float lip=exp(-280.*f*f);
        col=nacre*(.112+1.55*diffuse+.073*n.y)*(.77+.23*shadow);
        col+=studio(R,.21)*vec3(.58,.52,.38)*(.09+rim*.75+lip*.32+.39*diffuse);
        col+=vec3(1.,.46,.12)*(rim*.62+.06+lip*.6)+vec3(1.,.86,.48)*spec*.4;
        col*=1.-smoothstep(.45,1.,s)*.75;
        if(back)col=col*vec3(.43,.22,.18)+vec3(.04,.008,.003)+vec3(1.,.62,.23)*lip;
      }else if(kind==1){
        // The reflected strip lights and refracted bands curve in opposite
        // directions. The flutes tighten in the rolled edges.
        float wave=sin(9.*P.y+2.2*sin(6.*P.x)+.2*clock);
        float fil=ridge(184.*s+sin(V.y*tau)*3.7);
        float caustic=pow(ridge(12.*n.x+wave*1.44+7.*n.z+2.*band),9.);
        float edge=pow(abs(cos(t*tau)),52.)+pow(abs(2.*s-1.),17.);
        vec3 ref=studio(R,.075);
        vec3 refr=studio(refract(-E,n,.66),.2);
        float wedge=pow(ridge(54.*s+1.94*sin(t*tau)),12.);
        float stripes=pow(ridge(188.*s+3.3*sin(t*tau)),15.);
        float pool=ridge(6.5*n.z+3.7*n.x+wave+band*.35);
        float bevel=pow(abs(2.*s-1.),80.)+pow(abs(cos(t*tau)),85.);
        float strip=pow(ridge(24.*n.x+10.*n.z+2.*wave),12.);
        float gate=pow(ridge(9.*s+1.35*cos(t*tau)+phase*.6),3.);
        col=mix(vec3(.001,.012,.023),vec3(.008,.31,.28),pool*(.28+.2*fil+.17*wave+.16*band));
        col+=vec3(.006,.141,.122)*diffuse;
        col+=vec3(.076,.81,.65)*(.41*rim+.095*edge+.28*caustic+.14*stripes+.14*wedge);
        col+=ref*vec3(.39,.78,.79)*(.15+.61*rim)+refr*vec3(.07,.21,.19);
        col*=.38+.62*shadow;
        col*=.21+.79*ridge(17.*s+4.*n.z-1.8*n.x);
        col+=vec3(.32,.93,.84)*(.47*bevel+strip*gate*.89)+vec3(.005,.026,.045);
        col+=vec3(.56,1.,.91)*pow(ridge(35.*s+2.8*cos(t*tau)),55.)*(.35+gate);
      }else if(kind==2){
        float a=tau*t;
        float ply=ridge(6.*a),fibre=ridge(96.*a+.82*sin(s*18.85));
        float thread=ridge(208.*a+.66*sin(12.*s));
        float weave=ridge(210.*tau*s+a*20.);
        vec3 violet=mix(vec3(.032,.003,.14),vec3(.47,.121,1.09),.30+.57*ply+.10*cos(a*3.));
        violet*=.61+.28*fibre+.18*thread+.16*band+.045*weave;
        col=violet*(.155+diffuse*1.36+.063*n.y)*(.47+.53*shadow);
        vec3 sheen=studio(R,.29);
        col+=mix(violet,vec3(.98,.73,1.),.45)*(.39*sheen+.68*spec)*(.42+.58*diffuse)*(.4+.94*fibre);
        col+=vec3(.46,.21,1.)*(.4*rim+.27*pow(1.-facing,1.3)*shadow);
        col+=vec3(.77,.62,.95)*pow(ridge(6.*a),38.)*(.064+.45*diffuse);
        col+=vec3(.84,.73,1.)*rim*.57;
        float hair=pow(ridge(48.*a),12.)*pow(ridge(12.*a+1.65),6.);
        col+=vec3(.94,.67,.98)*hair*(.2+.93*shadow);
        col*=.45+.55*shadow;
      }else if(kind==3){
        float v=t*2.-1.;
        float veins=ridge(108.*v+3.*sin(3.*s+6.*v)+2.*band);
        float vein=ridge(44.*v+sin(7.*s)+band);
        float edge=pow(abs(v),8.);
        float face=smoothstep(.19,1.,s+.08*sin(j*12.));
        vec3 petal=mix(vec3(.33,.003,.039),vec3(1.,.156,.041),face);
        petal=mix(petal,vec3(.89,.022,.082),.25-.23*cos(j*4.));
        petal*=.74+.139*veins+.125*vein+.17*band;
        col=petal*(.165+1.09*diffuse+.12*max(0.,n.y)+.48*edge);
        col+=vec3(1.,.257,.12)*(.37*edge+rim*.78+.095*face+.11*veins*face);
        col+=vec3(1.,.66,.32)*(spec*.32+.67*pow(edge,7.));
        float dust=smoothstep(.78,.94,noise(V.xy*vec2(116.,72.)));
        col+=vec3(1.,.64,.21)*dust*face*.42;
        col*=(.23+.77*shadow)*(.48+.52*smoothstep(.0,.39,s));
        if(j>30.)col=j>120.?vec3(.16,.012,.008):vec3(1.98,.69,.067)*(.73+diffuse+.67*rim)+spec;
      }else{
        if(j<.5||j>5.5){
          vec2 uv=vec2(s*256.,t*83.);
          float f=fb(uv*.12+phase*.13);
          float cloud=fb(vec2(uv.x*.25,uv.y*1.88+f*9.));
          float whorl=.47+.29*sin(20.*t+7.*f)+.24*cos(36.*t+cloud*5.);
          vec3 lapis=mix(vec3(.011,.042,.183),vec3(.098,.337,.836),whorl);
          lapis=mix(lapis,vec3(.63,.811,.91),smoothstep(.50,.82,cloud)*(.24+.64*whorl));
          lapis+=.05*ridge(649.*t+19.*f)*cloud;
          lapis=mix(vec3(.14,.29,.55),lapis,smoothstep(.0,.075,min(t,1.-t)));
          col=lapis*(.035+1.82*diffuse+.026*n.y);
          col+=vec3(.27,.61,1.)*pow(1.-facing,4.)*(.32+1.46*shadow)*(.6+.54*max(n.y,0.));
          col+=vec3(.095,.12,.15)*spec;
        }else{
          float track=ridge(tau*19.*t);
          float ticks=smoothstep(.88,.97,ridge(96.*tau*s))*smoothstep(.5,.8,cos(t*tau));
          float finish=.13+.07*band+.055*track;
          vec3 metal=j==2.||j==5.?vec3(1.,.71,.29):vec3(.57,.72,.92);
          col=metal*(studio(R,finish)+.15+.83*diffuse+.92*rim)*(.74+.28*band)*(.27+.73*shadow);
          col*=1.-ticks*.6;
        }
      }
      // Gentle shoulder in linear light, followed by a single display encode.
      col+=vec3(1.,.92,.82)*pow(key,119.)*shadow*.25;
      col=max(vec3(0.),col-.007);
      col=col*(1.+col*.115)/(.63+col);
      col=pow(min(col,vec3(1.)),vec3(.515))+(grit-.5)*.019;
      gl_FragColor=vec4(col*opacity,opacity);
    }
  `;

  const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,side:T.DoubleSide});
  const mesh=new T.Mesh(new T.BufferGeometry(),mat);mesh.frustumCulled=false;scene.add(mesh);
  const models=[];
  function build(i){
    if(models[i])return models[i];
    const parts=[];
    function patch(id,x,y){
      const res=compact?.66:1;
      parts.push([id,Math.ceil(x*res),Math.ceil(y*res)]);
    }
    if(i===0)patch(0,650,90);
    if(i===1)patch(0,238,128);
    if(i===2)patch(0,292,144);
    if(i===3){
      for(let j=0;j<21;j++)patch(j,34,38);
      for(let j=31;j<111;j++)patch(j,9,7);
      patch(121,26,14);
    }
    if(i===4){
      patch(0,124,76);
      for(let j=1;j<=4;j++)patch(j,182,18);
      patch(5,32,24);patch(6,32,24);
    }
    let count=0,tri=0;
    for(const [,x,y] of parts){count+=(x+1)*(y+1);tri+=x*y*2}
    const coords=new Float32Array(count*3),ix=new Uint16Array(tri*3);
    let n=0,p=0;
    for(const [j,x,y] of parts){
      for(let a=0;a<=x;a++)for(let b=0;b<=y;b++){
        if(a<x&&b<y){
          ix[p++]=n;ix[p++]=n+y+1;ix[p++]=n+1;
          ix[p++]=n+1;ix[p++]=n+y+1;ix[p++]=n+y+2;
        }
        coords[3*n]=a/x;coords[3*n+1]=b/y;coords[3*n+2]=j;n++;
      }
    }
    const g=models[i]=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(coords,3));
    g.setIndex(new T.BufferAttribute(ix,1));
    return g;
  }
  let angle=0,cx=0,cy=0,dirty=true,broken=false;
  let w=lens.clientWidth;
  const resize=new ResizeObserver(e=>{w=e[0].contentRect.width;dirty=true;if(w&&last&&!live)render(last.at,last.settings,0)});
  let last=null,live=false;
  resize.observe(lens);
  node.addEventListener('webglcontextlost',()=>{broken=true;node.hidden=true;redraw()});
  node.addEventListener('webglcontextrestored',()=>{broken=false;dirty=true;node.hidden=false;redraw()});
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{
    broken=true;node.hidden=true;console.error('Study shader:',gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));
  };
  const aim={x:0,y:0};
  lens.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||!w)return;
    aim.x=e.offsetX/w-.5;aim.y=e.offsetY/w-.5;
  },{passive:true});
  lens.addEventListener('pointerleave',()=>{aim.x=aim.y=0});
  const euler=new T.Euler(),matrix=new T.Matrix4();
  const sun=new T.Vector3(), side=new T.Vector3(),up=new T.Vector3();
  const top=new T.Vector3(0,1,0);
  const dims=[1.94,1.48];
  function render(at,settings,dt){
    if(broken)return false;
    if(document.hidden||!w)return true;
    if(dirty){
      dirty=false;
      const resolution=Math.min(1072,Math.ceil(1.1*w*Math.min(2,Math.max(1.28,devicePixelRatio))));
      renderer.setSize(Math.round(resolution*dims[0]),Math.round(resolution*dims[1]),false);
    }
    last={at,settings};live=dt>0;
    dt=Math.min(dt,1/30);
    angle+=dt*.55;
    const follow=1-Math.exp(-6*dt);
    cx+=(aim.x-cx)*follow;cy+=(aim.y-cy)*follow;
    u.clock.value=angle*1.82;u.phase.value=angle;
    sun.set(-.59+.18*Math.sin(angle),.79,.62).normalize();
    side.crossVectors(top,sun).normalize();up.crossVectors(sun,side).normalize();
    u.light.value.set(side.x,side.y,side.z,up.x,up.y,up.z,sun.x,sun.y,sun.z);
    renderer.info.reset();
    renderer.autoClear=false;
    renderer.setRenderTarget(null);renderer.clear();
    for(let i=Math.max(0,Math.floor(at));i<=Math.min(4,Math.ceil(at));i++){
      const d=i-at;
      if(Math.abs(d)>.89)continue;
      u.kind.value=i;u.k.value=settings[i]/100;u.distanceToStop.value=d;
      const tilt=.114*Math.sin(angle*.62+i)+cy*.29;
      const yaw=.155*Math.sin(angle*.8+.75*i)+cx*.4;
      euler.set(tilt,yaw,.044*Math.sin(angle*.73)+cx*.06);
      u.view.value.setFromMatrix4(matrix.makeRotationFromEuler(euler));
      mesh.geometry=build(i);
      u.shadowPass.value=true;u.depthMap.value=null;
      renderer.setRenderTarget(shadow);renderer.clear();renderer.render(scene,camera);
      u.shadowPass.value=false;u.depthMap.value=shadow.depthTexture;
      renderer.setRenderTarget(null);renderer.clearDepth();renderer.render(scene,camera);
    }
    return !broken;
  }
  lens.append(node);
  if(new URLSearchParams(location.search).has('inspectLens')){
    window.lensInfo=()=>({sizes:[node.width,node.height,shadowSize],triangles:models.map(g=>g.index.count/3),lastCalls:renderer.info.render.calls,lastTriangles:renderer.info.render.triangles});
  }
  return {render,build};
};

// Five small drawings of light. Each plate is projected at the chosen
// setting once. Only the camera and the surrounding dust run on scroll.
window.drawPlate=function(canvas, index, value){
  const {PI, sin, cos, pow, exp, sqrt}=Math, tau=2*PI;
  const s=canvas.width/2, ctx=canvas.getContext('2d'), k=value/100;
  const inks=[
    ['#be4015','#ff9940','#fff4c5'], ['#096b84','#28d9af','#d4fff1'],
    ['#5130b5','#ac84ff','#fbecff'], ['#bd103c','#ff633b','#ffe4a0'],
    ['#2848bd','#69b8ff','#f3fbff']
  ][index];
  ctx.save();
  ctx.clearRect(0,0,s*2,s*2);
  ctx.translate(s,s);ctx.scale(s,s);
  ctx.lineJoin='round';
  ctx.globalCompositeOperation='lighter';
  const tint=ctx.createLinearGradient(-.56,.72,.52,-.73);
  [0,.22,.46,.68,.9,1].forEach((stop,i)=>tint.addColorStop(stop,inks[[0,1,2,1,0,2][i]]));
  function thread(count,path,opacity,width=.0026,colour=tint){
    ctx.globalAlpha=opacity;ctx.strokeStyle=colour;ctx.lineWidth=width;
    ctx.beginPath();
    for(let j=0;j<=count;j++){
      const [x,y,z=0]=path(j/count);
      const depth=1/(1-.18*z);
      ctx.lineTo(x*depth,y*depth);
    }
    ctx.stroke();
  }
  function glint(x,y,r,power){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,inks[2]);g.addColorStop(.16,inks[1]);g.addColorStop(1,inks[0]+'00');
    ctx.globalAlpha=power;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  if(index===0){
    // Logarithmic shell. Draw each rib around the spine of the spiral.
    const growth=.131+.085*k, turn=.78*k-.18;
    ctx.rotate(-.41);ctx.translate(-.075,.03);ctx.scale(1.14,1.14);
    const shell=(u,v)=>{
      const a=turn-u*12.8, r=.55*exp(-growth*u*12.8), width=r*(.46+.17*k);
      const radius=r+width*cos(v);
      return [radius*cos(a)-.045,radius*sin(a)+.14,width*sin(v)+.04*cos(8*a)];
    };
    for(let i=0;i<238;i++){
      const u=pow(i/237,1.48);
      thread(80,t=>shell(u,t*tau-.56),(.50+.32*pow(cos(i*.51),6))*(1-.85*u),i%6?.003:.005);
    }
    for(let j=0;j<108;j++){
      thread(260,t=>shell(t,j*tau/108),.36,.0024,j%7?tint:inks[2]);
    }
    // The nacre catches the window along the shell lip and each outer ridge.
    for(const side of [0,PI])thread(360,t=>shell(t,side),.72,.005,inks[2]);
    thread(140,t=>shell(.001,t*tau),.88,.007,inks[2]);
    glint(-.04,.14,.135,.48);
  }
  if(index===1){
    // Thin sheets of glass share a shoreline, with a standing wave between them.
    ctx.rotate(-.23);ctx.scale(.91,.91);
    const glass=(u,v)=>{
      const a=4.35*u+k*4+1.95*v;
      const y=.24*sin(a)*cos(1.47*v)+.11*cos(6*u-3*v+k*7);
      const x=u*(.64+.08*cos(v*2))+.18*v;
      return [x,.53*v+y+.14*u*u-.06,v*.53];
    };
    for(let i=0;i<132;i++){
      const z=i/131, v=z*2-1;
      thread(154,t=>glass(t*2-1,v),.54+.35*pow(sin(z*15),8),i%9?.0036:.006);
    }
    // A second, finer set of contours describes the transparent edge.
    for(let i=0;i<=64;i++){
      const edge=i%16===0;
      thread(90,t=>glass(i/32-1,2*t-1),edge?.48:.22,edge?.0045:.0025,edge?inks[2]:tint);
    }
  }
  if(index===2){
    // A trefoil. Use the normal of the projected tangent to weave the fibres.
    ctx.rotate(.37);
    for(let i=0;i<156;i++){
      const f=i/156;
      thread(332,t=>{
        const a=t*tau, b=f*tau+3*a+2.2*k*sin(4*a);
        const r=.134+.065*cos(a*3+5*k);
        const dx=cos(a)+4*cos(2*a),dy=-sin(a)+4*sin(2*a);
        const q=r*cos(b)/sqrt(dx*dx+dy*dy);
        return [.231*(sin(a)+2*sin(2*a))-q*dy,.231*(cos(a)-2*cos(2*a))+q*dx,
          .59*sin(a*3)+r*sin(b)];
      },.16+.32*pow(sin(f*6*PI),6),i%13?.0027:.0054,i%6?tint:inks[2]);
    }
  }
  if(index===3){
    // Nested petals fold around a single hot centre.
    ctx.rotate(.3);ctx.scale(1.06,1.06);
    for(let i=0;i<13;i++){
      const a=i*2.39996, l=(1-.041*i)*(.67+.32*k);
      const w=.25+.115*k;
      for(let j=0;j<42;j++){
        const v=j/41*2-1;
        thread(77,t=>{
          const petal=sin(PI*t), reach=t*l*(1-.12*v*v);
          const b=a+.42*t+.55*k*petal+.22*v*petal;
          const across=w*l*petal*v;
          return [reach*cos(b)-across*sin(b),.88*(reach*sin(b)+across*cos(b)),
            .27*petal*(1-v*v)+.22*cos(a+k*PI)];
        },.39+.49*pow(v,8),j%41?.003:.0051,j%41?(i%3?tint:inks[1]):inks[2]);
      }
    }
    glint(0,0,.19,.93);
  }
  if(index===4){
    // The axis of the orbit tips independently of its little moon.
    ctx.rotate(-.52);ctx.scale(.918,.918);
    const tilt=.09+.46*k;
    for(let i=0;i<=100;i++){
      const y=(i/50-1)*.53, r=sqrt(Math.max(0,.53*.53-y*y));
      thread(112,t=>[r*cos(t*tau),y+.14*r*sin(t*tau),r*sin(t*tau)],.32,.0033);
    }
    for(let i=0;i<34;i++){
      const meridian=i*tau/34+k*.62;
      thread(90,t=>{
        const a=(t-.5)*PI, r=.527*cos(a);
        return [r*cos(meridian),.53*sin(a)+.14*r*sin(meridian),r*sin(meridian)];
      },.22+.16*sin(meridian),.0037);
    }
    thread(200,t=>[.53*cos(t*tau),.535*sin(t*tau)],.69,.0048,inks[2]);
    for(let i=0;i<66;i++){
      const r=.642+i*.0044+(i>47?.038:0);
      thread(150,t=>{
        const a=t*tau;
        return [r*cos(a),tilt*r*sin(a),r*sin(a)];
      },i>47?.285:.49,i%7?.0028:.0047,i%7?tint:inks[2]);
    }
    glint(.86*cos(k*4),tilt*.86*sin(k*4),.093,1);
    glint(-.37,-.41,.14,.64);
  }
  // Catch a few grains of light on the drawn fibres, once per dial
  // setting. The canvas remains transparent outside the actual artwork.
  const pixels=ctx.getImageData(0,0,s*2,s*2).data;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle=inks[2];
  let seed=17+index;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<5600;i++){
    const x=Math.floor(random()*s*2),y=Math.floor(random()*s*2);
    const alpha=pixels[4*(x+y*s*2)+3];
    if(alpha<23||alpha>231)continue;
    ctx.globalAlpha=.21+random()*.46;
    const size=s*(.0015+.003*random());
    ctx.fillRect(x,y,size,size);
  }
  ctx.restore();
};

// The last three lines share a threshold with the grains that write them.
// Use the exact display canvases so kerning, line spacing and font swaps match.
window.makeSignature=function(THREE,scene,lines,compact,dark){
  const count=compact?6100:17100;
  const geometry=new THREE.BufferGeometry();
  const home=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const seed=new THREE.BufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute('position',home);
  geometry.setAttribute('seed',seed);
  const u={elapsed:{value:0}, scroll:{value:0}, dpr:{value:1},
    aspect:{value:1}, beat:{value:new THREE.Vector3()}, height:{value:1},
    pigment:{value:dark?new THREE.Vector3(1,.67,.32):new THREE.Vector3(.67,.25,.06)}};
  const material=new THREE.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      attribute vec4 seed;
      uniform float elapsed,scroll,dpr,aspect,height;
      uniform vec3 beat;
      varying float strength;
      void main(){
        float line=position.z;
        float t=line<.5?beat.x:(line<1.5?beat.y:beat.z);
        float age=t-.50*seed.x;
        vec2 p=position.xy-vec2(0.,scroll);
        float f=clamp((age+.16-.18*seed.w)/.23,0.,1.);
        float free=1.-smoothstep(0.,1.,f);
        float phase=seed.y*6.283+elapsed*.73;
        vec2 drift=vec2(.24+.96*seed.z+.32*sin(phase+4.*free),-.89+.55*cos(phase-free*3.));
        strength=smoothstep(-.14,.01,age)*(1.-smoothstep(.16,.37,age))*(.53+.45*seed.y);
        float width=1.14+seed.w;
        if(line>1.5&&seed.w<.36){
          // A few points continue to lift from the final word.
          float life=fract(seed.y+elapsed*(.108+.16*seed.z));
          float lift=smoothstep(.17,.42,age);
          drift=mix(drift*free,life*vec2(.22+.39*seed.z+.18*sin(phase+life*6.),-.21-1.07*seed.z),lift);
          strength=mix(strength,sin(life*3.14159)*(.25+.6*seed.z),lift);
        }else drift*=free;
        p+=drift*height/vec2(aspect,1.);
        gl_Position=vec4((p-.5)*vec2(2.,-2.),0.,1.);
        gl_PointSize=width*dpr;
      }`,
    fragmentShader:`
      uniform vec3 pigment;
      varying float strength;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(pigment,strength*(1.-smoothstep(.1,.5,r)));
      }`
  });
  const mesh=new THREE.Points(geometry,material);
  mesh.renderOrder=3;mesh.frustumCulled=false;mesh.visible=false;
  scene.add(mesh);
  const cv=document.createElement('canvas'),pen=cv.getContext('2d',{willReadFrequently:true});
  let start,span;
  function measure(W,H,dpr,end){
    // Wait for the baseline to clear the chapter ruler. Reserve enough
    // runway for all three strokes even on a short mobile footer.
    start=Math.min(lines[0].top-.697*H,end-.345*H);
    span=Math.max(1,Math.min(end-start,(lines[2].top-lines[0].top)+.51*H));
    u.height.value=lines[2].lh/H;
    u.aspect.value=W/H;u.dpr.value=dpr;
    let state=1421;
    function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
    let n=0;
    lines.forEach((it,i)=>{
      cv.width=Math.ceil(it.planeW);cv.height=Math.ceil(it.planeH);
      pen.drawImage(it.canvas,0,0,cv.width,cv.height);
      const pixels=pen.getImageData(0,0,cv.width,cv.height).data,ink=[];
      for(let j=3;j<pixels.length;j+=4)if(pixels[j]>104)ink.push(j>>2);
      for(let j=0;j<Math.min(count/3,ink.length);j++){
        const ix=ink[Math.floor(random()*ink.length)];
        const x=(ix%cv.width+.5)/cv.width, y=(Math.floor(ix/cv.width)+.5)/cv.height;
        home.setXYZ(n,(it.left+it.offX+x*it.planeW)/W,(it.top+it.offY+y*it.planeH)/H,i);
        seed.setXYZW(n++,x,random(),random(),random());
      }
    });
    home.needsUpdate=seed.needsUpdate=true;
    geometry.setDrawRange(0,n);
  }
  function seek(y,H,t){
    mesh.visible=y>start;
    if(!mesh.visible){
      if(lines[0].storyA!==0)for(const it of lines)it.storyA=0;
      return;
    }
    u.elapsed.value=t;
    u.scroll.value=y/H;
    const phase=(y-start)/span;
    lines.forEach((it,i)=>{
      const f=(phase-.29*i)/.373;
      u.beat.value.setComponent(i,f);
      it.mat.uniforms.uSign.value=f;
      it.storyA=1;
    });
  }
  return {measure,seek};
};
