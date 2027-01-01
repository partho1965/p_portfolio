// Through the eye. Sample the face once and the glyphs on layout.
(function(){
'use strict';
const eyeX=368/800, eyeY=333/1000, ratio=1000/800;
const shared=`
  uniform vec2 pupil;
  uniform float span, enlargement, travel, pitch;
  uniform vec2 brush;
  uniform float contact;
  uniform vec2 wake;
  uniform float typeContact;
  vec2 project(vec2 rel){return pupil+rel/vec2(aspect,1.);}
  void writePoint(vec2 pt,float sz,vec3 tint,float alpha){
    ink=vec4(dark>.5?tint:tint.bgr,alpha);
    gl_PointSize=clamp(sz*scalePx,1.,26.);
    gl_Position=vec4((pt-.5)*vec2(2.,-2.),0.,1.);
  }
`;
// Sketch coordinates are in image widths. The pencil point stays in register
// with the ember until the visitor turns the page.
const sketch=`
  attribute vec3 dye;
  attribute vec4 seed;
  varying vec4 ink;
  uniform vec4 sheet;
  `+shared+`
  void main(){
    vec2 h=position.xy;
    vec2 ar=vec2(aspect,1.);
    float j=seed.x,k=seed.y,l=seed.z,b=seed.w;
    vec2 home=sheet.xy+h*sheet.z/ar;
    vec2 tip=vec2(-.146,-.228);
    vec2 face=(h-vec2(0.,-.56))*vec2(1.,.85);
    float freedom=smoothstep(.045,.156,length(face));
    float edge=smoothstep(.245,.63,length(h));
    float settle=.47+.20*min(1.,length(h-tip))+.21*j+.043*sin(8.*h.y-3.*h.x);
    float arrive=smoothstep(settle-.124,settle+.125,progress);
    float release=1.428+.106*(h.x+.5)+.073*k+.034*sin(13.*h.y+4.*h.x);
    float wash=smoothstep(release,1.946+.12*b,progress);
    float slide=smoothstep(1.45,2.018,progress);
    slide*=.40+.60*slide;
    float air=clock*.73+12.*h.x-5.*h.y;
    vec2 twirl=vec2(cos(air+5.*k),sin(air*.91+5.*l));
    vec2 d=(home-brush)*ar,w=(home-wake)*ar;
    float influence=contact*freedom*(.76*exp(-dot(d,d)*72.)+.24*exp(-dot(w,w)*50.));
    float hold=smoothstep(.89,1.11,progress)*(1.-smoothstep(1.365,1.58,progress));
    float lift=influence*hold*(.13+.87*k*k);
    float loose=pow(l,16.)*(.14+.86*edge)*freedom;
    float z=position.z+.41*lift+.21*wash*(b-.27);
    vec2 offset=-aim*.044*position.z;
    offset+=twirl*(.00046+.0021*edge)*k;
    offset+=loose*(twirl*.037+vec2(.036*sin(air),-.10*b-.029));
    offset+=lift*((.026+.185*j*j)*(twirl+vec2(.27,-.72))+.53*vec2(d.y,-d.x)+.4*(w-d));
    offset*=freedom*smoothstep(.003,.027,length(h-tip));
    vec2 rel=h*sheet.z+offset;
    float arc=sin(3.14159265*wash);
    float yaw=.72*slide;
    rel.x=rel.x*cos(yaw)+sin(yaw)*z;
    z-=h.x*sin(yaw)*.55;
    rel+=vec2(.63*aspect,-.052)*slide;
    rel+=arc*(.09+.91*j*j*j)*vec2(.29*(b-.72)+.071*sin(air),.039*cos(air)+.28*(l-.5));
    vec2 dst=sheet.xy+rel/(ar*max(.53,1.-z+position.z));
    float a=TAU*k+clock*.19+arrive*1.38;
    vec2 origin=core()+vec2(cos(a),sin(a))*(radius()*.83+.05*(j-.5)+.075*(b-.5)+.016*sin(a*5.))/ar;
    float bow=sin(3.14159265*arrive);
    vec2 pt=mix(origin,dst,arrive)+bow*vec2(.108*sin(l*23.+clock*.23),.12*cos(b*18.-clock*.31))/ar;
    float alpha=(dark>.5?(.78+.20*l):(.72+.18*l))*smoothstep(.43,.73,progress)*(.115+.885*arrive*arrive);
    alpha*=(1.-.35*loose)*(1.-.59*lift)*(1.-smoothstep(.08,.96,wash));
    vec3 rim=mix(vec3(.56,.74,1.),vec3(1.,.57,.21),.5-.5*cos(a-.65));
    vec3 tint=mix(rim,dye*(.98+.14*lift+.035*sin(air)*edge),smoothstep(.06,.85,arrive));
    float sz=mix(1.+j,sheet.w*(1.28+.55*b*b)*(1.+.53*lift+.44*arc*k),arrive);
    writePoint(pt,sz,tint,alpha);
  }`;

const face=`
  attribute vec4 tint;
  attribute vec4 seed;
  varying vec4 ink;
  `+shared+`
  // In portrait widths, relative to the near pupil. The far eye is narrower.
  // An ellipse of radius one includes the lids and both corners of each eye.
  float eyeDistance(vec2 p){
    vec2 nearEye=(p-vec2(-.002,.002))/vec2(.072,.042);
    vec2 farEye=(p-vec2(.180,.011))/vec2(.068,.040);
    return sqrt(min(dot(nearEye,nearEye),dot(farEye,farEye)));
  }
  // Measure across both eyes in portrait space. Follow the slight slope
  // of the gaze so the brush never jumps back to full force on the bridge.
  float gazeDistance(vec2 p){
    vec2 axis=vec2(.182,.009);
    vec2 v=p-vec2(-.002,.002);
    v-=axis*clamp(dot(v,axis)/dot(axis,axis),0.,1.);
    return length(v*vec2(.90,1.));
  }
  void main(){
    vec2 h=position.xy;
    float r=length(h);
    float detail=step(.5,tint.a);
    float grainWidth=mix(pitch,pitch*.204,detail);
    float z=position.z;
    float j=seed.x,k=seed.y,l=seed.z,b=seed.w;
    float edge=smoothstep(.158,.46,length((h-vec2(.026,.018))*vec2(1.,.91)));
    float phase=.545+.155*k+.118*r-.075*h.x+.042*sin(h.y*9.+h.x*5.);
    float land=smoothstep(phase-.154,phase+.206,progress);
    float loose=pow(l,15.)*edge;
    float micro=sin(clock*.87+17.*h.y+7.*h.x);
    // Orbit in shallow relief about the pupil. Screen registration is exact at rest.
    vec2 rest=project(h*span);
    vec2 d=(rest-brush)*vec2(aspect,1.);
    float freedom=smoothstep(.92,2.50,eyeDistance(h));
    vec2 pointer=(brush-pupil)*vec2(aspect,1.)/span;
    vec2 trail=(rest-wake)*vec2(aspect,1.);
    // Fade the brush across the whole gaze, then limit how far individual
    // grains can travel. Curls beyond this band keep the full stroke.
    // Stagger the reach across seeds to avoid a visible shelf under the eyes.
    float away=smoothstep(.028,.195+.062*l,gazeDistance(h));
    float pressure=mix(.135,1.,smoothstep(.019,.203,gazeDistance(pointer)));
    float touch=contact*pressure*(1.-smoothstep(1.45,1.71,progress));
    float brushWeight=touch*(.74*exp(-dot(d,d)*57.)+.26*exp(-dot(trail,trail)*51.));
    float threshold=.10+.80*fract(k*17.+b);
    float freeGrain=smoothstep(threshold-.10,threshold+.10,freedom*(.25+.75*away));
    float stir=brushWeight*freeGrain*mix(.10,1.,away);
    float lift=stir*(.36+.64*j);
    float spread=(.64*loose+.97*lift)*(.025+.31*j*j*j);
    float depth=z+spread*(b-.5);
    vec2 shift=aim*vec2(-.063,-.047)*depth*freedom;
    // The lids and the grains that stay close follow one very small arc.
    shift+=brushWeight*(1.-away)*(vec2(d.y,-d.x)*.021-vec2(0.,.0016*span));
    float side=mix(-.55,.66,smoothstep(.037,.154,h.x));
    shift+=vec2(side+micro*.54+.93*(b-.5),-.51-.5*k+.39*cos(clock*.86+12.*h.x+5.*b))*spread;
    float advance=lift*(.27+.22*b);
    float nearScale=1./(1.-advance);
    shift+=vec2(d.y,-d.x)*.72*stir+d*(nearScale-1.)*.58;
    shift+=.31*lift*clamp(trail-d,vec2(-.16),vec2(.16));
    shift+=vec2(cos(clock*.65+k*19.),sin(clock*.57+j*8.))*.006*edge*edge*k;
    // Carry a breeze across the crown and temples. Most grains stay close
    // to their roots. The loose tips follow the same wave a little later.
    if(progress<1.95){
      float crown=smoothstep(.125,.395,-h.y+.024*sin(19.*h.x));
      float temple=smoothstep(.235,.363,abs(h.x+.024))*(1.-smoothstep(-.05,.12,h.y));
      float hair=max(crown,temple)*freedom;
      float tip=hair*(.15+.31*k+1.75*l*l*l*l);
      float gust=clock*1.30-9.*h.x+6.*h.y-.66*tip;
      vec2 breeze=vec2(sin(gust)+.32*sin(1.73*gust+8.*h.y),.55*cos(gust+4.*h.x));
      shift+=breeze*tip*span*.0037*(1.+.14*clamp(wind,-1.,1.));
    }
    shift*=1.-smoothstep(1.55,1.95,progress);
    float depthScale=1./max(.65,1.-depth*.74*smoothstep(1.55,2.17,progress));
    float mag=enlargement*depthScale;
    vec2 projected=(h*span+shift)*mag;
    // As the camera advances, let a few grains curl past the lens. Work
    // after magnification so even the last few millimetres stay legible.
    if(progress>1.53 && progress<2.43){
      float approach=smoothstep(1.53,1.96,progress)*(1.-smoothstep(2.21,2.43,progress));
      float open=mix(freedom,1.,smoothstep(1.80,2.07,progress));
      float distanceOut=r*span*mag;
      float mask=open*smoothstep(.009,.024,r)*smoothstep(.035,.19,distanceOut);
      float flutter=clock*(1.75+1.35*k)+TAU*j+9.*distanceOut;
      float driftAmount=approach*mask*(.00042+.016*l*l*l*l*l*l)*min(1.,aspect);
      vec2 radial=h/max(.0001,r);
      vec2 tangent=vec2(-radial.y,radial.x);
      projected+=driftAmount*(radial*(.45+.62*sin(flutter))+tangent*cos(flutter*.81+5.*b));
    }
    vec2 dst=project(projected);
    // Cross the frame in depth, near grains arriving slightly ahead of the face.
    float arc=sin(land*3.14159)*(.085+.915*j*j*j);
    float pan=1.-smoothstep(.35,.912,progress);
    vec2 st=dst;
    st.x-=pan*(mix(.44,.62,phone)+.24*z)+arc*(.2*(k-.42)+.11*sin(h.y*12.+clock*.46)*b)/aspect;
    st.y+=pan*.086+arc*(.18*(l-.49)+.046*sin(j*16.+clock*.46));
    float alpha=(.675+.21*k)*smoothstep(.435,.745,progress)*(.126+.874*land);
    float light=.95+.15*lift+.09*micro*edge+.04*stir+.12*loose;
    vec3 c=mix(vec3(.92,.68,.42),tint.rgb*light,smoothstep(.05,.83,land));
    alpha*=(1.-.19*loose)*(1.-.72*advance);
    // Fade only grains crossing into the lids. Leave the shading intact
    // when a grain is moving a short distance within its own fold.
    if(stir>.001){
      float landing=smoothstep(.88,2.05,eyeDistance(h+shift/span));
      alpha*=1.-(1.-landing)*smoothstep(.006,.048,length(shift)/span);
    }
    float crop=1.-smoothstep(.35,.53,abs(h.x));
    crop*=1.-smoothstep(.46,.70,h.y);
    alpha*=mix(.62,crop,land);
    float focus=1.-smoothstep(.067,.121,r);
    float over=smoothstep(2.2,6.6,mag)*focus;
    alpha*=mix(1.-over,over,detail);
    float sz=grainWidth*mag;
    float blur=smoothstep(5.,21.,sz);
    alpha*=1.-.34*blur;
    sz=min(22.,sz*(1.74+.56*b+.43*blur));
    float size=mix(1.+j,sz*(1.+min(1.65,(nearScale-1.)*.61)),land);
    float glint=exp(-pow(length((h-vec2(.005,-.004))*vec2(99.,162.)),2.));
    alpha*=1.-.82*glint*smoothstep(1.97,2.29,progress);
    alpha*=1.-.73*smoothstep(.009,.032,r)*smoothstep(2.03,2.28,progress);
    alpha*=1.-smoothstep(.017,.032,r)*smoothstep(2.22,2.45,progress);
    alpha*=1.-smoothstep(2.29,2.51,progress);
    // Clear the pupil from within so the tunnel opens in the photograph.
    alpha*=1.-(1.-smoothstep(.007,.011,r))*smoothstep(2.04,2.23,progress);
    alpha*=1.-smoothstep(1.12,1.4,length((st-.5)*vec2(1.,1.)));
    writePoint(st,size,c,alpha);
  }`;

// A ring of radially striated fibres grows out of the near iris.
// Their inner edge and the first stream of colour share one moving origin.
const iris=`
  varying vec4 ink; attribute vec4 seed;
  `+shared+`
  void main(){
    float fibre=floor(seed.x*900.);
    float strand=fract(fibre*.61803);
    float a=TAU*fibre/900., t=seed.y, k=seed.z, j=seed.w;
    float inner=.0088+.00045*sin(a*12.+.55*clock);
    float outer=.0211+.0007*cos(a*16.);
    float r=mix(inner,outer,t);
    r+=.0009*(k-.5)+.00042*sin(25.*a+9.*t);
    a+=.022*sin(t*7.+a*4.+.4*clock)+.014*(j-.5)+.013*sin(a*31.+t*18.)+.13*travel;
    // Hand the motion to the iris fibres while the centre stays open.
    a+=.009*sin(clock*1.65+11.*t-6.*a)*smoothstep(2.08,2.35,progress);
    vec2 dir=vec2(cos(a),sin(a));
    float cover=1.-smoothstep(.009,.017,abs(r*dir.y+.0025*dir.x));
    cover=mix(cover,1.,smoothstep(2.09,2.28,progress));
    float zoom=span*enlargement;
    float m=r*zoom;
    vec2 st=project(dir*m);
    float v=.24+.84*pow(strand,3.)+.23*cos(a*42.+t*5.);
    vec3 c=mix(vec3(.30,.52,.83),vec3(.85,.78,.64),.5+.5*sin(a-.65+strand*.67));
    c=mix(c,vec3(.88,.94,1.),pow(j,6.));
    float shine=exp(-t*27.)+.5*exp(-abs(t-.46)*20.);
    float q=smoothstep(1.86,2.18,progress)*(1.-smoothstep(2.44,2.66,progress));
    float op=cover*q*(.51*v+.66*shine+.47*pow(k,9.))*min(1.,.064*zoom);
    float sz=(.61+.82*k)*(1.25+.073*zoom);
    writePoint(st,sz,c,op);
  }`;

const typeDust=`
  attribute vec4 seed;
  attribute vec3 lineInfo;
  uniform vec4 lineShift;
  uniform float liftEm;
  varying vec4 ink;
  `+shared+`
  uniform float sketchLine;
  uniform vec4 sheet;
  void main(){
    float line=lineInfo.x, accent=lineInfo.y;
    float j=seed.x,k=seed.y,l=seed.z,b=seed.w;
    float x=position.z;
    vec2 dst=position.xy;
    dst+=mix(lineShift.xy,lineShift.zw,line);
    float offset=.057*line+.092*x;
    float enter=smoothstep(.654+.055*k+offset,.805+.055*k+offset,progress);
    float intoType=smoothstep(.833+offset,.917+offset,progress);
    float start=1.416+.096*x+.03*line;
    float fromType=smoothstep(start,start+.071,progress);
    float leave=smoothstep(start+.04+.052*j,1.809+.132*l,progress);
    // From the portrait's lit edge to the baselines, then back into the pupil.
    vec2 ar=vec2(aspect,1.);
    float arc=sin(3.14159*enter);
    float ray=sin(3.14159*leave);
    vec2 root=pupil+vec2(.242+.054*(j-.5),-.151+.34*k)*span/ar;
    if(sketchLine>.5) root=sheet.xy+vec2(-.146+.055*(j-.5),-.228+.098*(k-.5))*sheet.z/ar;
    vec2 pt=mix(root,dst,enter);
    float lane=.044*sin(k*5.3+clock*.48+enter*4.)+.056*(j-.5);
    pt+=vec2(.14*(b-.5),lane-.065+.093*line)*arc/ar;
    vec2 gulf=vec2(-.08+.21*k,mix(-.14,.13,line)+.044*sin(clock*.54+4.*k+6.*leave)+.058*(b-.5));
    vec2 target=sketchLine>.5?pupil+vec2(.22*(l-.5),-.27+.45*b)*span/ar:pupil;
    pt=mix(pt,target,leave)+ray*tilt(gulf,leave*.9)/ar;
    vec2 d=(dst-brush)*ar;
    float play=typeContact*exp(-dot(d,d)*142.)*intoType*(1.-fromType);
    float flutter=.27+.73*j*j;
    pt+=play*flutter*vec2(.045*sin(k*6.28+clock*1.6),-.014-.095*l*l)/ar;
    float opacity=(1.-intoType+fromType)*smoothstep(.03,.77,enter)*(1.-smoothstep(.64,.988,leave));
    opacity*=1.-.72*max(ray,arc);
    opacity+=.63*play*flutter*flutter;
    vec3 pigment=mix(vec3(1.,.59,.21),vec3(.34,.63,1.),line);
    if(sketchLine>.5)pigment=mix(vec3(.34,.63,1.),vec3(1.,.59,.21),line);
    vec3 color=mix(vec3(.667,1.,0.),pigment,max(accent,.23+.67*max(arc,ray)));
    if(dark<.5) color=mix(vec3(.73),pigment,.68*accent);
    // The first samples of the same letters breathe between the two wipes.
    // The gust crosses towards the artist. Each grain returns to its own stroke.
    float halo=0.;
    if(liftEm>0. && lineInfo.z>.5) {
      float side=sketchLine*2.-1.;
      float phase=clock*(.19+.133*l)+k;
      float arcUp=.5-.5*cos(TAU*phase);
      float current=.5+.5*cos(6.*side*x-clock*.91+.78*line);
      float swell=.32+.68*current*current;
      float height=(.135+.6*j*j)*arcUp*(.45+.55*swell);
      float curl=sin(TAU*phase+5.*j+clock*.38);
      vec2 slip=vec2(side*(.48+.33*wind)+.53*curl,-.86+.41*sin(8.*k+clock));
      float quiet=1.-min(1.,play*2.);
      pt+=liftEm*height*slip*quiet/ar;
      float glint=arcUp*(.12+1.43*swell)*(.42+.58*accent)*(.63+.37*l);
      halo=quiet*smoothstep(0.,.022,liftEm);
      opacity+=glint*halo;
    }
    // A few departing grains follow the same arc as the ember, lagging behind it.
    if(sketchLine>.5 && j<.16 && progress>1.48){
      vec2 nib=sheet.xy+vec2(-.146,-.228)*sheet.z/ar;
      float q=smoothstep(1.475,1.951,progress);
      float f=max(0.,q-.44*b*b);
      vec2 path=mix(nib,pupil,f)+vec2(.054,aspect<=1.?-.085:-.18)*sin(3.14159*f);
      float trail=smoothstep(1.48+.1*k,1.64+.09*k,progress);
      vec2 spread=vec2(l-.5,k-.5)*(.004+.092*b*b)/ar;
      pt=mix(pt,path+spread,trail);
      opacity=mix(opacity,.24*(1.-smoothstep(1.76,1.944,progress)),trail);
      color=mix(color,vec3(1.,.65,.28),trail);
    }
    // Subtractive blending on light paper uses the colour channels.
    if(dark<.5)color*=min(1.,opacity)*mix(1.,.54,halo);
    writePoint(pt, (.96+.38*halo+.87*k+.72*pow(b,8.)+.58*ray)*mix(1.,.82,phone),color,opacity*(.46+.46*l));
  }`;

// Read only painted pixels, in type units, once per layout. A stratified
// walk through the mask gives even strokes without a visible grid.
const inscription=`
  attribute vec4 seed;
  varying vec4 ink;
  `+shared+`
  uniform float letterSize;
  vec3 pigment(float s){
    vec3 c=mix(vec3(1.,.42,.11),vec3(.27,.93,.78),smoothstep(.09,.25,s));
    c=mix(c,vec3(.74,.79,.94),smoothstep(.32,.49,s));
    c=mix(c,vec3(.98,.64,.40),smoothstep(.54,.68,s));
    return mix(c,vec3(.26,.62,1.),smoothstep(.73,.88,s));
  }
  void main(){
    float row=floor(position.z), x=fract(position.z);
    float j=seed.x, k=seed.y, l=seed.z, b=seed.w;
    vec2 ar=vec2(aspect,1.);
    float order=.208*row+.11*step(.319,x)+.114*x;
    float arrive=smoothstep(2.325+order+.07*k,2.637+order+.061*l,progress);
    float release=smoothstep(3.415+.192*x+.081*row+.095*b,3.885+.123*l,progress);
    float flight=sin(arrive*3.14159), tear=sin(release*3.14159);
    float lane=j*TAU+clock*.23;
    float angle=lane+(1.-arrive)*3.6;
    vec2 orbit=vec2(cos(angle),sin(angle));
    vec2 dst=position.xy;
    float dust=pow(k,22.);
    dst+=orbit*(.00065+.018*dust)*min(1.,aspect);
    vec2 d=dst+(.5-hand)*ar;
    float wave=typeContact*exp(-dot(d,d)*76.)*arrive*(1.-release);
    dst+=wave*(vec2(d.y,-d.x)*.62+orbit*.053*l*l);
    dst.y+=.002*sin(5.*x+clock*.98+row*.7);
    vec2 xy=mix(orbit*(.018+.24*b),dst,arrive);
    xy+=flight*vec2(.18*sin(lane+2.*arrive),.26*cos(angle)+.086*sin(12.*x+clock*.56))*min(1.,aspect);
    float zoom=1./(1.-.875*release);
    xy=tilt(xy,-.52*release)*zoom;
    xy+=tear*(vec2(.18+.48*sin(lane),.25*cos(angle))+.14*(j-.5))*min(aspect,1.);
    float a=smoothstep(2.32,2.52,progress)*(.076+.924*arrive)*(1.-smoothstep(.27,.97,release));
    a*=(.65+.35*l)*(1.-.62*flight)*(1.-.51*dust);
    vec3 c=mix(vec3(.97,.936,.895),pigment(x),max(row,.55*max(flight,tear)));
    writePoint(.5+xy/ar,letterSize*(.91+.44*b+.44*dust)*min(3.,zoom),c,a);
  }`;
function setup({THREE:T,scene,u,COMMON,DOT,compact,dark}){
  const sm=T.MathUtils.smoothstep;
  Object.assign(u,{pupil:{value:new T.Vector2()},enlargement:{value:1},pitch:{value:1},span:{value:1},travel:{value:0},brush:{value:new T.Vector2(-10,-10)},wake:{value:new T.Vector2(-10,-10)},contact:{value:0}});
  let state=19038;
  const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  function cloud(vertex,n,blending){
    const geo=new T.BufferGeometry();
    const seed=new Float32Array(4*n);
    for(let i=0;i<seed.length;i++)seed[i]=rand();
    geo.setAttribute('seed',new T.BufferAttribute(seed,4));
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(3*n),3));
    const obj=new T.Points(geo,new T.ShaderMaterial({vertexShader:COMMON+vertex,fragmentShader:DOT,
      depthTest:false,depthWrite:false,uniforms:u,transparent:true,
      blending:blending!==undefined?blending:(dark?T.AdditiveBlending:T.SubtractiveBlending)}));
    obj.visible=false;obj.frustumCulled=false;scene.add(obj);
    return obj;
  }
  const maxInk=compact?32000:90000;
  u.letterSize={value:1};
  u.typeContact={value:0};
  const title=cloud(inscription,maxInk);
  function setTitle(W,H){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
    const lines=document.querySelector('.work-head h2').textContent.trim().split(/(?<=,)\s+/);
    const css=getComputedStyle(closeCopy.head[0]);
    canvas.width=1450;canvas.height=540;
    ctx.font=css.fontWeight+' 208px '+css.fontFamily;
    ctx.letterSpacing='-10px';
    const widths=lines.map(s=>ctx.measureText(s).width);
    const scale=Math.min(W*(W<=H?.90:.72)/Math.max(...widths),H*.16/208);
    const positions=title.geometry.attributes.position,seeds=title.geometry.attributes.seed;
    const mask=[];
    lines.forEach((word,i)=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillText(word,10,177);
      const raster=ctx.getImageData(0,0,canvas.width,252).data;
      for(let n=0;n<raster.length;n+=4)if(raster[n+3]>95)mask.push(n/4+i*canvas.width*252);
    });
    const area=mask.length*scale*scale;
    const count=Math.min(maxInk,Math.round(area*(compact?2.8:1.22)));
    u.letterSize.value=Math.sqrt(area/Math.max(1,count))*1.97;
    for(let i=0;i<count;i++){
      const id=mask[Math.floor((i+seeds.getX(i))*mask.length/count)];
      const line=Math.floor(id/(canvas.width*252));
      const x=id%canvas.width-10+seeds.getZ(i), y=Math.floor(id/canvas.width)%252;
      positions.setXYZ(i,(x-.5*widths[line])*scale/H,(y-115+(line-.5)*225+seeds.getW(i))*scale/H,line+Math.max(.001,Math.min(.999,x/widths[line])));
    }
    title.geometry.setDrawRange(0,count);positions.needsUpdate=true;
  }
  // Rasterize the actual two lines at layout time. Keep their DOM counterparts
  // intact for selection and accessibility. Share the line offsets with the shader.
  const capacity=compact?13500:34000;
  const sketchTime={value:0},faceTime={value:0};
  u.sheet={value:new T.Vector4()};
  const blankEdge=new T.DataTexture(new Uint8Array(4),1,1,T.RGBAFormat);
  blankEdge.needsUpdate=true;
  u.edgeTex={value:blankEdge};
  u.edgeSpan={value:new T.Vector2(1,1)};
  u.hasEdge={value:0};
  const sketchFrame=new T.Mesh(
    new T.PlaneGeometry(2,2),
    new T.ShaderMaterial({
      vertexShader:`
        varying vec2 vUv;
        void main(){
          vUv=vec2(position.x*.5+.5,.5-position.y*.5);
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader:`
        uniform vec4 sheet;
        uniform vec2 edgeSpan,aim;
        uniform sampler2D edgeTex;
        uniform float aspect,progress,dark,hasEdge;
        varying vec2 vUv;
        void main(){
          if(hasEdge<.5)discard;
          float show=smoothstep(.90,1.05,progress)*(1.-smoothstep(1.33,1.43,progress));
          if(show<=.001)discard;
          vec2 p=(vUv-sheet.xy)*vec2(aspect,1.)/max(.001,sheet.z)+aim*.002;
          vec2 texUv=p/max(vec2(.001),edgeSpan)+.5;
          if(texUv.x<0.||texUv.x>1.||texUv.y<0.||texUv.y>1.)discard;
          // Flip Y to match CanvasTexture orientation against top-down portrait UV.
          vec4 s=texture2D(edgeTex,vec2(texUv.x,1.-texUv.y));
          float a=clamp(s.a*show*.48,0.,1.);
          if(a<=.002)discard;
          gl_FragColor=dark>.5?vec4(1.,1.,1.,a):vec4(.12,.11,.09,a*.45);
        }`,
      uniforms:{...u,progress:sketchTime},
      transparent:true,
      depthTest:false,
      depthWrite:false,
      blending:dark?T.AdditiveBlending:T.NormalBlending
    })
  );
  sketchFrame.renderOrder=-1;
  sketchFrame.visible=false;
  sketchFrame.frustumCulled=false;
  scene.add(sketchFrame);
  function typeLayer(time,isSketch){
    const letters=cloud(typeDust,capacity);
    letters.material.uniforms={...u,progress:time,sketchLine:{value:isSketch?1:0},
      lineShift:{value:new T.Vector4()},liftEm:{value:0}};
    letters.geometry.setAttribute('lineInfo',new T.BufferAttribute(new Float32Array(3*capacity),3));
    return letters;
  }
  const letters=typeLayer(faceTime,false),pencilLetters=typeLayer(sketchTime,true);
  function typeset(W,H,h,{read,head,textY},letters){
    const {position:spots,lineInfo:rows}=letters.geometry.attributes;
    const c=document.createElement('canvas'), pen=c.getContext('2d',{willReadFrequently:true});
    const mask=[];
    for(const [i,el] of head.entries()){
      const css=getComputedStyle(el), fs=parseFloat(css.fontSize), extra=Math.ceil(fs*.16);
      const width=el.offsetWidth, height=el.offsetHeight;
      if(!width||!height)continue;
      letters.userData.em=fs;
      c.width=2*(width+2*extra);c.height=2*(height+2*extra);
      pen.scale(2,2);
      pen.font=css.fontStyle+' '+css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
      pen.letterSpacing=css.letterSpacing;
      const m=pen.measureText(el.textContent);
      const baseline=(height+(m.fontBoundingBoxAscent||fs*.93)-(m.fontBoundingBoxDescent||fs*.25))/2;
      pen.fillText(el.textContent,extra,extra+baseline,width);
      const grid=pen.getImageData(0,0,c.width,c.height).data;
      const accent=el.lastElementChild.offsetLeft-el.offsetLeft;
      const x0=read.offsetLeft+el.offsetLeft, y0=textY*H-h*.5+el.offsetTop;
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
        if(grid[(y*c.width+x)*4+3]<100)continue;
        const sx=(x+.5)*.5-extra;
        mask.push((x0+sx)/W,(y0+(y+.5)*.5-extra)/H,sx/width,i,sx>=accent?1:0);
      }
    }
    const n=Math.min(capacity,Math.floor(mask.length/(compact?11:16)));
    // Glyph samples are shuffled, so a short prefix still covers both lines.
    const count=Math.min(1850,Math.ceil(n*(compact ? .13 : .088)));
    letters.userData.total=n;
    letters.userData.flecks=count;
    for(let j=0;j<n;j++){
      const b=Math.floor(letters.geometry.attributes.seed.getW(j)*mask.length/5)*5;
      spots.setXYZ(j,mask[b],mask[b+1],mask[b+2]);
      rows.setXYZ(j,mask[b+3],mask[b+4],j<count?1:0);
    }
    spots.needsUpdate=rows.needsUpdate=true;
    letters.geometry.setDrawRange(0,n);
    c.width=c.height=1;
  }
  // Keep the original seed for the fixed portrait samples and iris.
  state=19038;
  const n=compact?367:574;
  const macro=cloud(iris,compact?31500:79000);
  const src=document.querySelector('.still-face');
  function page(selector){
    const read=document.querySelector(selector);
    const head=[...read.querySelectorAll('h2 span')],hi=read.querySelector('.salute'),link=read.querySelector('a');
    const text=read.querySelector('.recollection'), walker=document.createTreeWalker(text,NodeFilter.SHOW_TEXT);
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    const words=[];
    for(const node of nodes){
      const frag=document.createDocumentFragment();
      for(const word of node.data.split(/(\s+)/)) {
        if(!word)continue;
        if(!word.trim()){frag.append(word);continue;}
        const el=document.createElement('span');el.className='word';el.textContent=word;
        words.push(el);frag.append(el);
      }
      node.replaceWith(frag);
    }
    return {read,head,hi,link,words,textY:.5};
  }
  const closeCopy=page('.reading'), sketchCopy=page('.sketch-copy');
  const label=document.querySelector('.work-head .label');
  let faceCloud=null, home, baseCount=0, count=0, top=1, crop, last=null;
  const focus={x:0,y:0,radius:2};
  const bell=(x,y)=>Math.exp(-x*x-y*y);
  // Hand-placed shallow volumes, registered to the photograph. Heights describe
  // the head, cheeks, eye sockets, nose and mouth independently of brightness.
  function relief(x,y){
    return .295*bell((x-.014)/.36,y/.457)-.225+
      .093*bell((x-.129)/.045,(y-.127)/.062)+
      .074*bell((x-.11)/.043,(y-.066)/.122)+
      .052*bell((x-.118)/.129,(y-.268)/.061)+
      .05*bell((x+.032)/.109,(y-.109)/.081)-
      .057*bell(x/.075,y/.044)-.042*bell((x-.212)/.061,(y-.015)/.051);
  }
  function sample(){
    if(faceCloud || !src.naturalWidth)return;
    const map=document.createElement('canvas'),ctx=map.getContext('2d',{willReadFrequently:true});
    const W=map.width=src.naturalWidth,H=map.height=src.naturalHeight;
    ctx.drawImage(src,0,0);
    const bytes=ctx.getImageData(0,0,W,H).data;
    const capacity=Math.ceil(n*n*3.1);
    const xyz=new Float32Array(capacity*3),col=new Float32Array(capacity*4);
    for(let layer=0;layer<2;layer++){
      const dx=layer?.204/n:1/n,start=layer?-.123:-eyeX;
      for(let y=layer?-.124:-eyeY*ratio;y<(layer?.124:.716);y+=dx){
        for(let x=start;x<(layer?.123:.5);x+=dx){
          const px=x+rand()*dx,py=y+rand()*dx;
          if(layer && px*px+py*py>.0153)continue;
          const ix=Math.floor((px+eyeX)*W),iy=Math.floor((py+eyeY*ratio)*W);
          if(ix<0||ix>=W||iy<0||iy>=H)continue;
          const o=4*(iy*W+ix),value=(bytes[o]*.27+bytes[o+1]*.57+bytes[o+2]*.16)/255;
          // On light paper the marks are shadows. Extend the sampling into the
          // dark interior of the hair while excluding the black studio backdrop.
          let tone=value;
          if(!dark){
            const head=Math.hypot((px-.003)/.39,(py+.055)/.444);
            const neck=Math.hypot((px-.02)/.254,(py-.42)/.207);
            const chin=Math.hypot((px-.062)/.242,(py-.233)/.238);
            const mask=Math.max(1-sm(Math.min(head,neck,chin),.86,1.09),sm(value,.023,.154));
            tone=mask*Math.max(.016,.87-value*.99);
          }
          if(tone<.019||rand()>Math.min(1.,.28+tone*5.8))continue;
          const z=relief(px,py)-.016;
          const rim=sm(-px,.08,.34)+sm(-py,.18,.44);
          const temp=dark?Math.min(1,Math.max(0,.245+.74*rim+.12*Math.sin(py*18)+.21*(rand()-.5))):.44;
          const bright=Math.pow(tone,.90)*(.75+rand()*.32);
          const j=count*3,k=count*4;
          xyz[j]=px;xyz[j+1]=py;xyz[j+2]=z;
          col[k]=bright*(.91+.42*temp);col[k+1]=bright*(.99-.12*temp);col[k+2]=bright*(1.12-.64*temp);col[k+3]=layer;
          count++;
        }
      }
      if(!layer)baseCount=count;
    }
    home=xyz.subarray(0,count*3);
    faceCloud=cloud(face,count);
    faceCloud.material.uniforms={...u,progress:faceTime};
    faceCloud.geometry.setAttribute('position',new T.BufferAttribute(home,3));
    faceCloud.geometry.setAttribute('tint',new T.BufferAttribute(col.subarray(0,count*4),4));
    map.width=map.height=1;
    measure(innerWidth,innerHeight);
  }
  src.addEventListener('load',()=>defer(sample),{once:true});
  src.addEventListener('error',()=>{document.documentElement.classList.add('portrait-missing');},{once:true});

  // A separate random stream keeps the original face identical, whichever
  // image finishes decoding first. Use denser sampling across the lit paper.
  const reference=document.querySelector('.still-sketch');
  const grid=compact?370:606;
  const tipX=0,tipY=(200-500)/800;
  let drawing=null, paper, paperCount=0;

  function sampleSketch(){
    if(drawing||!reference.naturalWidth)return;
    const saved=state;state=48371;
    const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
    const w=c.width=reference.naturalWidth,h=c.height=reference.naturalHeight;
    g.drawImage(reference,0,0);
    const pixels=g.getImageData(0,0,w,h).data, points=[],colours=[];
    for(let row=0;row<Math.floor(grid*h/w);row++)for(let i=0;i<grid;i++){
      const x=(i+rand())/grid,y=(row+rand())/grid;
      // Alpha-weighted bilinear read prevents dark cutout fringes and blocky upscaling.
      const fx=Math.min(w-1,Math.max(0,x*w-.5)),fy=Math.min(h-1,Math.max(0,y*w-.5));
      const x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1);
      const tx=fx-x0,ty=fy-y0;
      const i00=4*(y0*w+x0),i10=4*(y0*w+x1),i01=4*(y1*w+x0),i11=4*(y1*w+x1);
      const wa00=(1-tx)*(1-ty)*pixels[i00+3]/255,wa10=tx*(1-ty)*pixels[i10+3]/255;
      const wa01=(1-tx)*ty*pixels[i01+3]/255,wa11=tx*ty*pixels[i11+3]/255;
      const a=wa00+wa10+wa01+wa11;
      if(a<.12)continue;
      const invA=1/(255*a);
      const r=(wa00*pixels[i00]+wa10*pixels[i10]+wa01*pixels[i01]+wa11*pixels[i11])*invA;
      const g=(wa00*pixels[i00+1]+wa10*pixels[i10+1]+wa01*pixels[i01+1]+wa11*pixels[i11+1])*invA;
      const b=(wa00*pixels[i00+2]+wa10*pixels[i10+2]+wa01*pixels[i01+2]+wa11*pixels[i11+2])*invA;
      const L=(.29*r+.57*g+.14*b)*a;
      if(L<.015)continue;
      const X=x-.5,Y=y-h/(2*w);
      const head=bell(X/.10,(Y+.56)/.13);
      const torso=bell(X/.24,(Y+.10)/.32);
      const depth=.085*head+.06*torso+.022*L;
      points.push(X,Y,depth);
      if(dark){
        const shade=.93+.14*rand();
        const gain=Math.min(1.08,.98+head*.05)*shade;
        colours.push(Math.min(1,Math.pow(r,.96)*gain),Math.min(1,Math.pow(g,.96)*gain),Math.min(1,Math.pow(b,.96)*gain));
      } else {
        const value=(.93-L*.98)*sm(L,.015,.12)*(.94+.10*rand());
        colours.push(value,value,value);
      }
    }
    paperCount=points.length/3;
    // Build a thin blurred white outline strictly around the cutout silhouette edges.
    const maskC=document.createElement('canvas');
    maskC.width=w;maskC.height=h;
    const mctx=maskC.getContext('2d');
    const mImg=mctx.createImageData(w,h),md=mImg.data;
    for(let idx=0;idx<pixels.length;idx+=4){
      const ma=pixels[idx+3]/255;
      const mL=(.29*pixels[idx]+.57*pixels[idx+1]+.14*pixels[idx+2])/255*ma;
      if(ma>=.12&&mL>=.015){
        md[idx]=md[idx+1]=md[idx+2]=255;
        md[idx+3]=255;
      }
    }
    mctx.putImageData(mImg,0,0);
    const padPx=Math.max(18,Math.round(w*.08));
    const edgeC=document.createElement('canvas');
    edgeC.width=w+padPx*2;edgeC.height=h+padPx*2;
    const ectx=edgeC.getContext('2d');
    const blur1=Math.max(2,Math.round(w*.009));
    const blur2=Math.max(5,Math.round(w*.022));
    if('filter' in ectx){
      ectx.filter='blur('+blur1+'px)';
      ectx.globalAlpha=.95;
      ectx.drawImage(maskC,padPx,padPx);
      ectx.filter='blur('+blur2+'px)';
      ectx.globalAlpha=.6;
      ectx.drawImage(maskC,padPx,padPx);
      ectx.filter='none';
    } else {
      ectx.shadowColor='#fff';
      ectx.shadowBlur=blur1*2;
      ectx.globalAlpha=.95;
      ectx.drawImage(maskC,padPx,padPx);
      ectx.shadowBlur=blur2*2;
      ectx.globalAlpha=.6;
      ectx.drawImage(maskC,padPx,padPx);
      ectx.shadowBlur=0;
    }
    ectx.globalAlpha=1;
    ectx.globalCompositeOperation='destination-out';
    ectx.drawImage(maskC,padPx,padPx);
    ectx.globalCompositeOperation='source-over';
    const edgeTex=new T.CanvasTexture(edgeC);
    edgeTex.minFilter=T.LinearFilter;
    edgeTex.magFilter=T.LinearFilter;
    edgeTex.generateMipmaps=false;
    edgeTex.needsUpdate=true;
    u.edgeTex.value=edgeTex;
    u.edgeSpan.value.set(1+2*padPx/w,h/w+2*padPx/w);
    u.hasEdge.value=1;
    maskC.width=maskC.height=1;
    // Shuffle draw order so NormalBlending layers isotropically with no scanline bias.
    for(let k=paperCount-1;k>0;k--){
      const m=Math.floor(rand()*(k+1));
      if(m===k)continue;
      const ka=k*3,ma=m*3;
      for(let d=0;d<3;d++){
        const tp=points[ka+d];points[ka+d]=points[ma+d];points[ma+d]=tp;
        const tc=colours[ka+d];colours[ka+d]=colours[ma+d];colours[ma+d]=tc;
      }
    }
    paper=new Float32Array(points);
    drawing=cloud(sketch,paperCount,dark?T.NormalBlending:T.SubtractiveBlending);
    drawing.geometry.setAttribute('position',new T.BufferAttribute(paper,3));
    drawing.geometry.setAttribute('dye',new T.BufferAttribute(new Float32Array(colours),3));
    drawing.material.uniforms={...u,progress:sketchTime};
    state=saved;
    c.width=c.height=1;
  }
  let portraitsAllowed=false;
  const pendingSamples=[];
  function runSamples(){
    if(portraitsAllowed)return;
    portraitsAllowed=true;
    while(pendingSamples.length)pendingSamples.shift()();
    if(reference.complete)sampleSketch();
    if(src.complete)sample();
  }
  function defer(fn){
    if(portraitsAllowed){
      if('requestIdleCallback' in window) requestIdleCallback(fn,{timeout:300});
      else setTimeout(fn,32);
    } else if(!pendingSamples.includes(fn)){
      pendingSamples.push(fn);
    }
  }
  const helloSec=document.getElementById('hello');
  if(helloSec && 'IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){io.disconnect();runSamples();}
    },{rootMargin:'600px 0px'});
    io.observe(helloSec);
  }
  setTimeout(runSamples,3200);
  reference.addEventListener('load',()=>defer(sampleSketch),{once:true});
  if(reference.complete) defer(sampleSketch);
  if(src.complete) defer(sample);
  function measure(W,H){
    const m=W<=H, a=W/H;
    // OffsetTop ignores the virtual scroll transform.
    top=document.getElementById('hello').offsetTop/H;
    for(const copy of [sketchCopy,closeCopy]){
      const h=copy.read.offsetHeight;
      copy.textY=m?Math.min(.75,.963-h/(2*H)):.51;
      copy.read.style.top=(copy.textY*100)+'vh';
      typeset(W,H,h,copy,copy===sketchCopy?pencilLetters:letters);
    }
    const scale=m?Math.min(.471,a*1.015,(closeCopy.textY-closeCopy.read.offsetHeight/(2*H)-.065)/1.075):Math.min(.87,a*.512);
    crop={x:m?.50:.264,y:m?.057+.47*scale:.463,scale:Math.max(.2,scale)};
    const space=sketchCopy.textY-sketchCopy.read.offsetHeight/(2*H)-.123;
    const size=m?Math.min(a*.89,Math.max(.19,space/ratio)):Math.min(.689,a*.505);
    u.sheet.value.set(m?.50:.735,m?.10+.5*ratio*size:.524,size,size*H/grid);
    setTitle(W,H);
    last=null;
  }
  function getFocus(W,H,p){
    const {offset,turn}=Studio.pin;
    const time=p+(offset-turn)/H;
    const align=sm(p,.44,.92), focusIn=sm(time,1.62,2.051);
    const k=align*(1-focusIn);
    const x=.5+(crop.x-.5)*k, y=.45+.05*focusIn+(crop.y-.45)*k;
    const z=sm(time,1.596,2.74);
    const zoom=Math.exp((5.18+Math.log(.82/crop.scale))*z);
    u.pupil.value.set(x,y);
    u.enlargement.value=zoom;u.span.value=crop.scale;
    u.travel.value=z;u.pitch.value=crop.scale*H/n;
    const close=1-sm(time,2.15,2.82);
    focus.x=x*W+.0054*crop.scale*H*zoom*close;
    focus.y=y*H-.0038*crop.scale*H*zoom*close;
    focus.radius=Math.min(4,Math.max(1.65,crop.scale*H*.0033))*(1+close*Math.min(1.1,Math.sqrt(zoom)-1));
    // From the hot centre of the eclipse to the pencil, then to the eye.
    const exchange=sm(time,.435,.911);
    if(exchange<1){
      const sheet=u.sheet.value;
      const drawX=.5*W+((sheet.x-.5)*W+tipX*sheet.z*H)*align;
      const drawY=.45*H+(sheet.y-.45+tipY*sheet.z)*H*align;
      const arc=Math.sin(Math.PI*exchange);
      focus.x=drawX+(focus.x-drawX)*exchange+.054*W*arc;
      focus.y=drawY+(focus.y-drawY)*exchange-(W<=H?.085:.18)*H*arc;
      focus.radius+=(1-exchange)*.23+arc*1.31;
    }
    return focus;
  }
  function appear(el,t,dy) {
    el.style.opacity=t.toFixed(3);el.style.translate='0 '+((1-t)*dy).toFixed(2)+'px';
  }
  function reading({read,hi,link,head,words},p,scroll,H){
    const gone=sm(p,1.506,1.675);
    const show=sm(p,.694,.86)*(1-gone);
    const copper=sm(p,.94,1.19);
    read.style.setProperty('--wash', (100*copper).toFixed(1)+'%');
    read.style.translate='0 '+((scroll-top)*H).toFixed(2)+'px';
    read.style.opacity=show.toFixed(3);
    read.style.visibility=show>.001?'visible':'hidden';
    link.inert=p<1.01||p>1.516;
    label.style.opacity='0';
    if(show<=.001)return;
    appear(hi,sm(p,.69,.846),18);
    // The soft edge crosses each line in sync with the particles. Remove
    // the mask entirely at the hold so the browser paints native text.
    head.forEach((el,i)=>{
      const inEdge=(p-.833-.057*i)/.092, outEdge=(p-1.416-.03*i)/.096;
      const cut=outEdge>0?outEdge:inEdge, soft=outEdge>0?.74:.91;
      const a=outEdge>0?'transparent':'black',b=outEdge>0?'black':'transparent';
      const edge=cut>0&&cut<1+soft?'linear-gradient(90deg,'+a+' '+((cut-soft)*100).toFixed(1)+'%,'+b+' '+(cut*100).toFixed(1)+'%)':'none';
      el.style.maskImage=edge;
      el.style.webkitMaskImage=edge;
      el.style.opacity=inEdge<=0||outEdge>=1+soft?'0':'1';
    });
    for(let i=0;i<words.length;i++){
      const start=.941+.135*i/words.length;
      const t=sm(p,start,start+.112);
      appear(words[i],t,10);
      if(p>1.4)appear(words[i],1-sm(p,1.422+.048*i/words.length,1.56+.048*i/words.length),-15);
    }
    appear(link,sm(p,1.102,1.223)*(1-sm(p,1.41,1.52)),10);
  }
  // Run on the portrait clock. Start after the native text is complete and
  // settle to its exact baseline before the first stroke leaves, either way.
  function lettering(mesh,copy,p,W,H) {
    const {total,flecks,em=0}=mesh.userData;
    const shader=mesh.material.uniforms;
    const hold=sm(p,1.08,1.195)*(1-sm(p,1.34,1.416));
    const wasMoving=shader.liftEm.value>0;
    mesh.visible=total>0 && p>.65 && p<1.95;
    if(hold||wasMoving){
      const t=u.clock.value, direction=mesh===pencilLetters?1:-1;
      const scale=hold*em;
      shader.liftEm.value=scale/H;
      for(let line=0;line<2;line++){
        const phase=t*.89-line*.85+direction;
        const dx=scale*.033*Math.sin(.79*phase)*direction;
        const dy=scale*(.039*Math.cos(phase)+.012*Math.sin(phase*1.43));
        copy.head[line].style.transform=hold?'translate3d('+dx.toFixed(3)+'px,'+dy.toFixed(3)+'px,0)':'';
        shader.lineShift.value.setComponent(line*2,dx/W);
        shader.lineShift.value.setComponent(line*2+1,dy/H);
      }
    }
    if(mesh.visible){
      const rest=p>=1.08&&p<=1.416&&u.typeContact.value<=.01;
      mesh.geometry.setDrawRange(0,rest?flecks:total);
    }
  }
  let readingZone=0;
  function update(W,H,p,dt,mouse){
    if(!crop)measure(W,H);
    // A stroke belongs to the words already on screen. Never carry it
    // through the pupil or into a fresh visit from the other direction.
    const {turn,offset}=Studio.pin;
    const first=p+offset/H, second=first-turn/H;
    if(second>4.02 && last===4.01)return;
    sketchTime.value=first; faceTime.value=second;
    u.readingAir.value.set(sm(first,.76,1.07)*(1-sm(first,1.45,1.76)),
      sm(second,.72,1.11)*(1-sm(second,1.52,1.86)));
    const zone=first>.65&&first<1.444?3:second>.91&&second<1.95?1:second>2.32&&second<4.01?2:0;
    if(zone!==readingZone){
      readingZone=zone;
      mouse.typeMove=-Infinity;
    }
    const age=performance.now()-mouse.typeMove;
    const writing=zone&&!compact&&mouse.has&&age<450;
    const ink=u.typeContact;
    if(!zone||!Number.isFinite(age))ink.value=0;
    else ink.value+=((writing?1:0)-ink.value)*(1-Math.exp(-(writing?19:7)*dt));
    getFocus(W,H,p);
    const at=Math.max(-.65,Math.min(4.01,second));
    if(last===null || last!==at){
      reading(sketchCopy,first,p,H);
      reading(closeCopy,second,p,H);
      last=at;
    }
    const detail=second>1.85&&second<2.51;
    const active=!!faceCloud&&second>.43&&second<2.51;
    if(faceCloud){
      faceCloud.visible=active;
      faceCloud.geometry.setDrawRange(0,detail?count:baseCount);
    }
    sketchFrame.visible=u.hasEdge.value>.5&&first>.88&&first<1.45;
    if(drawing)drawing.visible=first>.43&&first<2.07;
    lettering(pencilLetters,sketchCopy,first,W,H);
    lettering(letters,closeCopy,second,W,H);
    macro.visible=second>1.86&&second<2.66;
    title.visible=second>2.32&&second<4.01;
    if(active||drawing?.visible){
      const k=1-Math.exp(-14*dt), on=mouse.has&&!compact&&mouse.x>0&&mouse.y>0;
      const b=u.brush.value, w=u.wake.value;
      if(on){
        if(u.contact.value<.01)w.copy(b.set(mouse.x/W,mouse.y/H));
        b.x+=(mouse.x/W-b.x)*k;b.y+=(mouse.y/H-b.y)*k;
        w.lerp(b,1-Math.exp(-5.4*dt));
      }
      u.contact.value+=((on?1:0)-u.contact.value)*k;
    }
    window.__face={idleTypePx:Math.max(pencilLetters.material.uniforms.liftEm.value,letters.material.uniforms.liftEm.value)*H,drawing:drawing?.visible?paperCount:0,sketchTime:+first.toFixed(3),closeTime:+second.toFixed(3),pencil:pencilLetters.visible,typeContact:+ink.value.toFixed(3),headline:title.visible?title.geometry.drawRange.count:0,letters:letters.visible?letters.geometry.drawRange.count:0,p:+p.toFixed(3),grains:active?(detail?count:baseCount):0,iris:macro.visible,loaded:!!faceCloud,
      zoom:+u.enlargement.value.toFixed(2),focal:[Math.round(u.pupil.value.x*W),Math.round(u.pupil.value.y*H)]};
  }
  function aim(i){
    if(!paperCount)return [.5,.44];
    const j=(i*9187%paperCount)*3, sheet=u.sheet.value;
    return [sheet.x+paper[j]*sheet.z/u.aspect.value,sheet.y+paper[j+1]*sheet.z];
  }
  return {measure,getFocus,update,aim};
}
window.EyeStudy={setup};
})();
