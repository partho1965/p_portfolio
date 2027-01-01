// Five models for the same cloud. A grain always has an address in every
// model. The shader only interpolates between those addresses, even if a
// second selection interrupts the first one.
window.AstraStudies=(()=>{
  'use strict';
  const tau=2*Math.PI;
  const {sin,cos,pow,abs,exp,sqrt}=Math;
  const inks=[[.9,.8,.61],[.50,.76,1],[1,.30,.053],[.23,.85,.77],[.85,.91,1],[.52,.72,1]];
  function seedStream(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  }
  function raster(){
    const page=document.createElement('canvas');
    page.width=800;page.height=610;
    const pen=page.getContext('2d',{willReadFrequently:true});
    pen.font='490px Georgia, "Times New Roman", serif';
    const box=pen.measureText('Aa');
    const width=box.actualBoundingBoxRight+box.actualBoundingBoxLeft;
    const height=box.actualBoundingBoxAscent+box.actualBoundingBoxDescent;
    pen.fillText('Aa',12+box.actualBoundingBoxLeft,12+box.actualBoundingBoxAscent);
    const pixels=pen.getImageData(0,0,800,610).data;
    const face=[],edge=[];
    for(let i=3;i<pixels.length;i+=4){
      if(pixels[i]<120)continue;
      const key=(i-3)/4;
      face.push(key);
      if(pixels[i-4]<120||pixels[i+4]<120||pixels[i-3200]<120||pixels[i+3200]<120)edge.push(key);
    }
    return {face,edge,width,height};
  }

  // Draw a folded sheet. The wide top line and narrow ink lines share the
  // same camber as the paper so they stay registered as it turns.
  function brief(rand){
    let x=rand(),y=rand(),v=rand(),light=.095+.065*cos(x*4.7+y);
    if(v<.22){
      if(v<.11)x=Math.round(x);else y=Math.round(y);
      light=.87;
    }else if(v<.55){
      const l=Math.floor(rand()*9);
      x=.13+x*[.46,.72,.67,.54,.74,.71,.44,.62,.27][l];
      y=.18+l*.075+(y-.5)*(l===0?.046:.009)+(l?.04:0)+(l>3?.043:0);
      light=l===0?.92:l===8?.98:.34;
    }
    // Turn the top corner toward the viewer.
    let fold=Math.max(0,x-1.33*y-.74);
    if(v>.935){fold=0;x=.74+.26*rand();y=(x-.74)/1.33;light=.92;}
    else {x-=fold;y+=fold*.75;}
    const z=.095*sin(y*5.1+x*1.2)+.26*(x-.48)*(x-.48)+.42*fold;
    return [(x-.5)*1.30,(y-.5)*1.77,z,light+fold*.8];
  }
  function type(rand,mask){
    const rim=rand()<.5;
    const src=rim?mask.edge:mask.face;
    const i=src[Math.floor(rand()*src.length)], d=2.08/mask.width;
    const z=rim?rand():rand()<.15?0:1;
    const x=(i%800-12+rand()-.5)*d-1.04;
    const y=(Math.floor(i/800)-12+rand()-.5-mask.height*.5)*d;
    return [x,y,(z-.5)*.29,rim?.29+1.1*pow(z,6):.32+.59*z+.19*cos(x*5+y*3)];
  }
  // Revolve one hand-drawn section. Offset inner and outer lips, heavier
  // foot, and two narrow reflections describe the hollow amber glass.
  function vase(rand){
    let t=rand(),a=tau*rand(),pick=rand();
    const lip=pick<.075,foot=pick>.94;
    if(lip)t=rand()*.024;
    if(foot)t=1-rand()*.026;
    const ramp=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
    let r=.271+.043*exp(-t*47)+.258*ramp((t-.129)/.264)
      +.033*sin(t*3.1)-.068*ramp((t-.903)/.097);
    if(lip)r-=.04*rand();
    if(foot)r*=.82+.18*rand();
    const flare=pow(abs(cos(a+t*.23)),12);
    const light=.14+.295*flare+.84*pow(.5+.5*sin(a*3-.8+t*.54),38)
       +.46*pow(.5+.5*cos(a*2-.4),29)+.32*pow(t,8);
    return [r*cos(a),1.89*(t-.5)+.007*sin(5*a),r*sin(a),light+(foot?.23:lip?.57:0)];
  }
  // One closed stroke travels in front of itself and then behind.
  function breath(rand){
    const t=rand()*tau, s=rand()*tau, r=.04+.10*rand();
    return [1.02*cos(t)+cos(s)*r,.53*sin(2*t)+sin(s)*r,.45*sin(t)+r*cos(s+t),.29+.57*pow(rand(),4)];
  }
  function jewel(rand){
    // Triangles between the table, crown and girdle meet at one culet.
    const j=Math.floor(rand()*10), p=j*tau/10, q=(j+1)*tau/10;
    const point=(a,r,y)=>[r*cos(a),y,r*sin(a)];
    const a=point(p,.59,-.65),b=point(q,.59,-.65);
    const c=point(p,1,-.18),d=point(q,1,-.18);
    const group=rand();
    const [one,two,three]=group<.54?[c,d,[0,.9,0]]:group<.72?[c,a,b]:group<.91?[c,d,b]:[a,b,[0,-.65,0]];
    const seam=rand()<.39;
    const u=seam?1:sqrt(rand()),v=rand();
    const w1=1-u,w2=u*(1-v),w3=u*v;
    const pointOnFace=one.map((x,k)=>w1*x+w2*two[k]+w3*three[k]);
    const lit=.135+.52*pow(.5+.5*cos(j*3.7+(group<.54?1.6:0)),2);
    return [...pointOnFace,seam?.61:lit];
  }
  // One still of the biography's twisted paper for reduced motion.
  function paper(rand){
    const a=rand()*tau, lane=2*rand()-1, turn=1.5*a+.64;
    const r=.74+.38*lane*cos(turn), x=r*cos(a), z=.46*lane*sin(turn)+.075*(rand()-.5);
    return [.83*x-.55*z,r*sin(a),.55*x+.83*z,.21+.53*pow(abs(lane),7)];
  }
  const shapes=[brief,type,vase,breath,jewel,paper];
  function bake(id,n){
    const rand=seedStream(7412+id*73),mask=id===1?raster():null;
    const model=new Float32Array(n*4);
    for(let i=0;i<n;i++)model.set(shapes[id](rand,mask),4*i);
    return model;
  }

  // A single static projected view per selection when animation is off.
  function print(canvas,id){
    const ctx=canvas.getContext('2d');
    const dark=document.documentElement.dataset.palette==='2';
    const n=43000,model=bake(id,n);
    const angle=[-.23,.08,-.32,.05,-.33,.76][id];
    const rgb=inks[id].map(v=>Math.round(v*255));
    ctx.clearRect(0,0,820,700);
    ctx.globalCompositeOperation=dark?'lighter':'multiply';
    ctx.fillStyle='rgb('+rgb.join(',')+')';
    for(let i=0;i<n*4;i+=4){
      const x=model[i],y=model[i+1],z=model[i+2];
      if(id===5)ctx.fillStyle=(z+.42*y>0?'#ffac52':'#70a5fa');
      ctx.globalAlpha=Math.min(1,model[i+3]*.82);
      ctx.fillRect(410+313*(x+.13*z),350+313*(y*cos(angle)-z*sin(angle)),2.25,2.25);
    }
  }
  function attach(THREE,geometry,u){
    const n=geometry.attributes.seed.count;
    ['sheet','glyph','glassForm','breathPath','facet'].forEach((name,i)=>{
      geometry.setAttribute(name,new THREE.BufferAttribute(bake(i,n),4));
    });
    u.studyArrival={value:0};
    u.spread={value:0};
    u.choice={value:new THREE.Vector4(1,0,0,0)};
    u.jewelMix={value:0};
    u.pigmentInk={value:new THREE.Vector3(...inks[0])};
    const w=[1,0,0,0,0], from=w.slice();
    let selected=0,t=1;
    return (which,dt,studyArrival)=>{
      u.studyArrival.value=studyArrival;
      if(which!==selected){
        // Retarget the exact blend on screen. Adjacent and distant stages
        // take the same time and never visit an intermediate study.
        for(let i=0;i<5;i++)from[i]=w[i];
        selected=which;t=0;
      }
      if(t>=1)return;
      t=Math.min(1,t+dt/.88);
      const f=t*t*(3-2*t),color=u.pigmentInk.value.set(0,0,0);
      for(let i=0;i<5;i++){
        const gain=w[i]=from[i]*(1-f)+(i===which?f:0);
        color.x+=inks[i][0]*gain;color.y+=inks[i][1]*gain;color.z+=inks[i][2]*gain;
      }
      u.choice.value.set(w[0],w[1],w[2],w[3]);
      u.jewelMix.value=w[4];
      u.spread.value=Math.sin(Math.PI*f);
    };
  }

  const shader=`
    attribute vec4 sheet,glyph,glassForm,breathPath,facet;
    uniform vec4 choice;
    uniform float jewelMix,studyArrival,spread;
    uniform vec3 pigmentInk;
    vec4 model(){
      float t=clock;
      // Spin the gem in its own frame before blending, so switching to it
      // never winds the whole cloud through all the elapsed revolutions.
      vec4 gem=facet;
      gem.xz=tilt(gem.xz,t*.16);
      vec4 p=sheet*choice.x+glyph*choice.y+glassForm*choice.z+breathPath*choice.w+gem*jewelMix;
      float yaw=dot(choice,vec4(-.27,-.24,.27*sin(t*.66),.17))+.24*jewelMix;
      float pitch=dot(choice,vec4(.20,-.09,-.29,-.26))-.27*jewelMix;
      float roll=dot(choice,vec4(-.14,-.045,-.085,-.27))+.085*jewelMix;
      // A slowly breathing sheet, an inhale and a sustained exhale,
      // and the narrow flash from turning one facet through the light.
      p.z+=choice.x*.063*sin(4.3*p.y+t*.99);
      p.y*=1.+choice.w*.16*sin(1.82*t);
      p.xz=tilt(p.xz,yaw+.19*sin(t*.53)+aim.x*.24);
      p.yz=tilt(p.yz,pitch+.074*cos(t*.72)-aim.y*.16);
      p.xy=tilt(p.xy,roll+.064*sin(t*.47)+choice.w*.19*sin(t*.72));
      p.y+=.034*cos(.94*t);
      float burst=spread+sin(studyArrival*3.14159);
      float path=TAU*seed.x+t*.67;
      p.xy=tilt(p.xy,burst*.52*(.38+seed.y));
      p.xyz+=burst*(.12+.73*seed.z*seed.z)*vec3(cos(path),sin(path),.62*sin(6.*path));
      float flash=pow(max(0.,cos(4.4*p.x+1.2*p.y-t*1.7)),26.);
      float along=atan(breathPath.z*2.25,breathPath.x);
      float pulse=pow(.5+.5*cos(along-t*1.8),8.);
      p.w*=.93+.16*p.z+(.26+1.05*jewelMix)*flash+1.55*choice.w*pulse;
      return p;
    }
  `;
  return {attach,shader,print};
})();
