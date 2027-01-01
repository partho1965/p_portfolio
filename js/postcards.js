// Original screen prints, split at occlusion edges. The skyline and the
// paper grain are painted once. Only their relative placement changes.
(()=>{
  'use strict';
  const W=960, H=580;
  const PHOTOS=['media/iaf.jpg','media/air.webp','media/website.webp'];
  const FOCUS=[[0.5,0.48],[0.5,0.25],[0.5,0.45]];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const drawings=[];
  function drawCover(ctx,img,x,y,w,h,fx,fy){
    const iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height;
    const ir=iw/ih, r=w/h;
    let sw,sh,sx,sy;
    if(ir>r){sh=ih;sw=sh*r;sx=(iw-sw)*fx;sy=0;}
    else{sw=iw;sh=sw/r;sx=0;sy=(ih-sh)*fy;}
    ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
  }
  function paint(canvas,id,fit,asset){
    let seed=3049+id*781;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const host=canvas.parentElement;
    const planes=[], fragment=document.createDocumentFragment();
    const skyPlate=canvas.getContext('2d');
    let c=skyPlate;
    function layer(name,depth,y=0,height=H+40,x=-88,width=W+176){
      const el=document.createElement('canvas');
      el.width=width;el.height=height;
      el.setAttribute('aria-hidden','true');
      el.dataset.plane=name;
      Object.assign(el.style,{inset:'auto',left:x/W*100+'%',top:y/H*100+'%',width:width/W*100+'%',height:height/H*100+'%'});
      c=el.getContext('2d');
      c.translate(-x,-y);
      fragment.append(el);
      planes.push({name,depth,el});
    }
    const palettes=[
      ['#f2b28a','#fdd59c','#ed9869','#c06654','#91463f','#472e32'],
      ['#9ccdc0','#f8e5a6','#82b099','#558c86','#296466','#173e46'],
      ['#96b5db','#f7d6b5','#9ca9be','#727f9a','#455679','#232f4c']
    ];
    const [sky,horizon,far,mid,near,ink]=palettes[id];
    const line=(x,y,u,v,color,width=1)=>{
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke();
    };
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const path=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))};
    const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
    const gradient=(y0,y1,a,b)=>{
      const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,a);g.addColorStop(1,b);return g;
    };
    if(asset){
      rect(0,0,W,H,'#12151a');
      layer('photo',14,-22,H+44,-36,W+72);
      const [fx,fy]=FOCUS[id]||[0.5,0.5];
      drawCover(c,asset,-36,-22,W+72,H+44,fx,fy);
      // Soft top scrim keeps the overlaid card title crisp over every photograph.
      layer('scrim',0,0,H,0,W);
      const sc=c.createLinearGradient(0,0,0,H*0.52);
      sc.addColorStop(0,'rgba(10,12,16,.62)');
      sc.addColorStop(0.55,'rgba(10,12,16,.20)');
      sc.addColorStop(1,'rgba(10,12,16,0)');
      c.fillStyle=sc;c.fillRect(0,0,W,H*0.52);
      layer('grain',0,0,H,0,W);
      const gImg=c.createImageData(W,H), gd=gImg.data;
      for(let i=0;i<gd.length;i+=4){
        const v=rand()+rand()-1+(rand()<.01?1.1:0);
        gd[i]=gd[i+1]=gd[i+2]=v<0?0:255;
        gd[i+3]=Math.abs(v)*26;
      }
      c.putImageData(gImg,0,0);
      host.querySelectorAll('[data-plane]').forEach(el=>el.remove());
      host.insertBefore(fragment,host.querySelector('b'));
      return planes;
    }
    rect(0,0,W,H,gradient(0,400,sky,horizon));
    layer('sun',-22,37,345,525,409);
    const sx=[746,759,706][id],sy=[226,212,204][id];
    c.save();c.translate(sx,sy);c.scale(fit,1);disc(0,0,id===0?115:104,'#fff3ca');c.restore();
    layer('clouds',-14,12,350);
    // Thin, broken clouds from the same print block.
    c.globalAlpha=.30;
    for(let i=0;i<13;i++){
      let x=rand()*W,y=rand()*270+48;
      if(x<410&&y<245)continue;
      for(let j=0;j<13;j++)rect(x+(rand()-.5)*144,y+rand()*9,rand()*152,rand()*2.8,'#fff4df');
    }
    c.globalAlpha=1;
    function hill(y,amp,colour,phase){
      c.beginPath();c.moveTo(-100,H+58);
      for(let u=-100;u<=W+100;u+=4){
        const v=.44*Math.sin(.011*u+phase)+.31*Math.cos(.022*u+phase)+.11*Math.sin(.082*u)+.08*rand();
        c.lineTo(u,y-amp*v);
      }
      c.lineTo(W+100,H+58);c.closePath();c.fillStyle=colour;c.fill();
    }
    function houses(y,amplitude,size,colour,roof,lit){
      for(let x=-98;x<W+95;){
        const w=size*(.65+rand()*.91),height=amplitude*(.3+rand()*.7);
        const top=y-height,cap=w*(id===2?.35:.20);
        rect(x,top,w+1,H+45-top,colour);
        path(`M${x-1} ${top}l${w*.22} ${-cap}h${w*.65}l${w*.16} ${cap}Z`,roof);
        rect(x-2,top,w+4,2.4,roof);
        for(let j=0;j<(id===2?3:1);j++){
          let dx=x+rand()*w*.72+w*.13,h=rand()*size*.25+2;
          rect(dx,top-cap-h,4+rand()*4,h+cap,roof);
          rect(dx-1,top-cap-h,8,2,roof);
        }
        for(let u=x+6;u<x+w-4;u+=size*.25){
          for(let v=top+6;v<Math.min(top+105,H);v+=size*.34){
            c.globalAlpha=.28+rand()*.6;
            rect(u,v,size*.082,size*.16,rand()<.16?lit:roof);
            rect(u-1,v+size*.162,size*.12,1,ink);
          }
        }
        c.globalAlpha=1;x+=w;
      }
    }
    if(id===0){
      layer('alps',-9,143,485);c.translate(0,Math.max(0,1-fit)*172);
      // The Alps behind the lantern and spire of the Mole Antonelliana.
      path('M-95 320L0 344L58 301 100 318 164 249 207 296 248 275 292 314 359 256 392 280 482 189 548 273 596 248 627 302 705 284 745 305 810 249 841 267 935 182 984 225 1050 247V610H-95Z',far);
      path('M0 344L58 301 100 318 164 249 184 271 162 263 139 305 129 300 91 324 56 313ZM307 301L359 256 392 280 482 189 542 266 482 210 473 238 452 237 440 269 419 264 398 289 356 269ZM841 267L935 182 960 212 936 200 917 243 904 235 883 265Z','#ffe4ba');
      layer('hills',6,242,370);c.translate(0,Math.max(0,1-fit)*88);
      hill(341,67,mid,3);hill(389,47,near,5);
      houses(450,60,28,mid,near,horizon);
      layer('mole',23,5,558,526,296);
      c.save();c.translate(669,0);c.scale(fit,1);
      rect(-78,368,156,157,ink);
      for(let x=-65;x<=65;x+=13)rect(x,389,5,53,mid);
      rect(-95,368,190,12,ink);rect(-88,359,176,5,ink);
      path('M-87 358 Q-22 292 -20 211 H20 Q22 292 87 358Z',ink);
      for(let i=-3;i<=3;i++){
        const x=i*24;
        path(`M${x} 357 Q${i*6} 284 ${i*4} 217 Q${i*7} 289 ${x+4} 357Z`,near);
      }
      for(let y=207;y<223;y+=7)rect(-28,y,56,4,ink);
      for(let x=-17;x<=18;x+=8.5)rect(x,165,4,45,ink);
      path('M-24 167L-10 142L-4 93L0 27L4 93L10 142L24 167Z',ink);
      rect(-24,174,48,5,ink);rect(-9,91,18,4,ink);disc(0,53,4,ink);
      c.restore();
      layer('quarter',36,385,247);
      houses(528,79,54,near,ink,sky);houses(599,72,79,ink,ink,horizon);
    }else if(id===1){
      layer('coast',-7,244,390);
      const shore=Math.max(0,1-fit)*110;
      c.save();c.translate(0,shore);
      // The Tagus, the suspended red deck and its reflection.
      hill(339,66,far,3);hill(372,43,mid,2);
      rect(-100,377,W+200,250,gradient(377,H,'#82b4a4','#276370'));
      for(let i=0;i<1400;i++){
        const x=W*rand(),y=377+207*rand();
        c.globalAlpha=rand()*.8;
        rect(x,y,rand()*37+2,.6+rand()*2,Math.abs(x-sx)<rand()*97?'#ffedb9':rand()<.55?sky:near);
      }
      c.globalAlpha=1;
      c.restore();
      layer('sparkles',11,357,255);
      for(let j=0;j<160;j++){
        const x=sx+(rand()-.5)*235,y=391+shore+rand()*180;
        rect(x,y,3+rand()*22,1.7,'#ffedb9');
      }
      layer('bridge',18,0,540);
      c.save();c.translate(0,shore);
      const red='#a23f28',cable='#803c30';
      const deck=x=>323-.060*x;
      const shift=Math.max(0,1-fit);
      const piers=[[-302,313],[337+shift*192,231],[682,100-shift*99],[1320,-185]];
      for(let j=0;j<piers.length-1;j++){
        const [x,y]=piers[j],[X,Y]=piers[j+1];
        let px=x,py=y;
        for(let k=1;k<=42;k++){
          const t=k/42,u=x+(X-x)*t;
          const v=y+(Y-y)*t+(j===1?402:349)*t*(1-t);
          line(px,py,u,v,cable,j+1.25);
          if(k%2===0)line(u,v,u,deck(u),red,1.5);
          px=u;py=v;
        }
      }
      for(const i of [1,2]){
        const [x,y]=piers[i],s=(i===1?.55:1)+shift*(i===1?0:.32);
        c.save();c.translate(x,y);c.scale(s,s);
        for(const u of [-20,13])rect(u,0,8,309,red);
        for(let j=0;j<7;j++){
          const v=12+j*42;
          rect(-20,v,41,4,red);
          line(-16,v,17,v+42,red,3);line(-16,v+42,17,v,red,3);
        }
        rect(-30,289,60,15,ink);c.restore();
      }
      line(-90,deck(-90),W+90,deck(W+90),red,11);line(-90,deck(-90)+7,W+90,deck(W+90)+7,ink,3);
      for(let x=-84;x<1044;x+=12)line(x,deck(x)-4,x+9,deck(x)+7,ink,1.3);
      c.restore();
      layer('sails',27,332,238,296,730);
      c.save();c.translate(0,shore);
      for(const [x,y,s] of [[472,429,.68],[874,414,.53]]){
        if(asset){c.drawImage(asset,x-47*s,y-70*s,94*s,70*s);continue;}
        c.save();c.translate(x,y);c.scale(s,s);
        path('M-35 0H34L19 9H-24Z',ink);path('M-1 -67L-29 -3H-1Z M4 -55L24 -3H4Z','#fff3d4');c.restore();
      }
      c.restore();
      layer('boat',42,294,314,470,386);
      const b=fit<.78?536:501,w=fit<.78?144:186, h=w*.75;
      c.save();c.translate(683,b);c.scale(fit,1);
      if(asset)c.drawImage(asset,-w/2,-h*.91,w,h);
      else {path('M-51 0 H55L34 10H-37Z',ink);path('M-1 -92L-41 -4H-1Z M4 -84L36 -4H4Z','#fff3d4')}
      c.globalAlpha=.56;
      for(let n=0;n<11;n++)rect(-122+rand()*126,3+rand()*11,rand()*68,.8+rand()*1.8,n%2?ink:'#fff9cf');
      c.restore();
      layer('quay',58,359,258);
      c.save();c.translate(0,-21);c.rotate(.27);
      houses(497,83,59,'#e8c184','#ad5531',ink);
      houses(560,61,90,near,ink,horizon);c.restore();
    }else{
      // Rooflines and the open ironwork on the Champ de Mars.
      layer('bank',-7,297,320);
      hill(388,33,far,.7);
      houses(457,70,32,mid,near,horizon);
      layer('eiffel',24,12,476,482,344);
      c.save();c.translate(649,22);c.scale(fit,1);
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        path('M1 62H6Q13 236 48 311Q66 365 119 436H80Q54 376 0 377V354H40L11 228L1 114Z',ink);
        for(let i=0;i<17;i++){
          const y=126+16*i;
          const edge=v=>4+Math.pow(v/415,3)*89;
          const l=edge(y),r=edge(y+16);
          line(l*.66,y,r,y+16,mid,1.65);line(l,y,r*.66,y+16,mid,1.65);
        }
        c.restore();
      }
      for(const [y,w,h] of [[350,81,11],[283,45,8],[91,11,12],[74,7,7]])rect(-w,y,w*2,h,ink);
      rect(-1.5,27,3,63,ink);
      for(let x=-37;x<37;x+=10){line(x*.7,292,x+9,349,ink,1.6);line((x+9)*.7,292,x,349,ink,1.6)}
      c.restore();
      layer('quarter',35,351,280);
      houses(535,90,65,near,ink,horizon);houses(630,95,100,ink,ink,horizon);
    }
    // Distant birds stay between the wordmark and the spire.
    layer('flock',-8,86,142,380,267);
    c.lineCap='round';
    for(let n=0;n<6;n++){
      const x=478+rand()*78,y=126+rand()*53,r=3+rand()*6;
      c.beginPath();c.moveTo(x-r,y-r*.43);
      c.quadraticCurveTo(x-r*.38,y-r*.44,x,y+r*.18);
      c.quadraticCurveTo(x+r*.2,y-r*.46,x+r,y-r*.53);
      c.strokeStyle=ink;c.lineWidth=1.85;c.stroke();
    }
    if(id!==1&&asset){
      layer('roofs',58,307,352);
      const w=1180, h=fit<.8?290:299;
      c.drawImage(asset,-110,id===0?346:321,w,h);
    }
    // Paper stays registered to the type while the ink shifts beneath it.
    layer('grain',0,0,H,0,W);
    const grain=c.createImageData(W,H), d=grain.data;
    for(let i=0;i<d.length;i+=4){
      const v=rand()+rand()-1+(rand()<.013?1.25:0);
      d[i]=d[i+1]=d[i+2]=v<0?0:255;
      d[i+3]=Math.abs(v)*45;
    }
    c.putImageData(grain,0,0);
    host.querySelectorAll('[data-plane]').forEach(el=>el.remove());
    host.insertBefore(fragment,host.querySelector('b'));
    return planes;
  }

  // All three cards share the page's animation clock. No layout queries in
  // pointer handlers. Keep the original static composition on coarse input
  // except for the air, water and scroll motion.
  const mouse={x:0,y:0};
  window.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    mouse.x=2*e.clientX/innerWidth-1;mouse.y=2*e.clientY/innerHeight-1;
  },{passive:true});
  function center(){mouse.x=mouse.y=0}
  document.documentElement.addEventListener('pointerleave',center);
  window.addEventListener('blur',center);
  const xpSection=document.getElementById('experience');
  function prepareAll(){
    document.querySelectorAll('.city-print canvas').forEach((canvas,i)=>{
      const art=new Image(), button=canvas.closest('button');
      const state=drawings[i]={planes:[],last:0,clock:i*3.6,x:0,y:0,button,focus:0};
      let fit=0,ready=false;
      function redraw(){
        const ratio=canvas.clientHeight*W/(canvas.clientWidth*H);
        if(!ratio)return;
        const f=Math.min(1.12,Math.max(.46,ratio));
        if(fit&&Math.abs(fit-f)<.016&&ready===!!art.naturalWidth)return;
        fit=f;ready=!!art.naturalWidth;
        state.still=null;state.planes=paint(canvas,i,fit,ready?art:null);
      }
      function prepare(){
        art.onload=redraw;
        art.crossOrigin='anonymous';
        art.decoding='async';
        if(PHOTOS[i])art.src=PHOTOS[i];
        new ResizeObserver(redraw).observe(canvas);
        redraw();
      }
      if('requestIdleCallback' in window)requestIdleCallback(prepare,{timeout:400+i*120});
      else setTimeout(prepare,i*120);
    });
  }
  if(xpSection && 'IntersectionObserver' in window){
    const pio=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){pio.disconnect();prepareAll();}
    },{rootMargin:'400px 0px'});
    pio.observe(xpSection);
  } else {
    prepareAll();
  }
  window.seekPrint=function(i,time,start,leave,progress,focus){
    const s=drawings[i];
    if(!s||!s.planes.length||document.hidden||s.button.getAttribute('aria-expanded')==='true')return;
    const reduced=motion.matches;
    if(s.still===reduced&&reduced)return;
    s.still=reduced;
    const dt=Math.min(1/30,Math.max(0,time-s.last));
    s.last=time;
    s.clock+=dt;
    const alpha=1-Math.exp(-dt*4.8);
    s.x+=(mouse.x-s.x)*alpha;s.y+=(mouse.y-s.y)*alpha;s.focus+=(+focus-s.focus)*alpha;
    const t=s.clock, pan=(.67+.33*s.focus);
    const dx=Math.tanh(.25*Math.sin(t*.67)+pan*s.x*1.12+(i===0?-1:1)*(.82*start-1.24*leave));
    const dy=Math.tanh(.26*Math.cos(t*.71)+pan*s.y*.88+1.85*progress);
    for(const {el,name,depth} of s.planes){
      if(!depth)continue;
      let x=-depth*dx,y=-depth*.39*dy,angle=0;
      if(name==='clouds')x+=47*Math.sin(t*.143);
      if(name==='flock'){x+=66*Math.sin(t*.255);y+=16*Math.cos(t*.54);angle=4*Math.sin(.62*t)}
      if(name==='sparkles'){x+=7*Math.sin(t*1.1);y+=2*Math.cos(t*1.2);el.style.opacity=(.57+.36*Math.sin(t*1.64)).toFixed(2)}
      if(name==='boat'){x+=75*Math.sin(t*.16);y+=3.2*Math.sin(t*1.8);angle=2.6*Math.sin(t*1.45)}
      if(name==='sails')x-=27*Math.cos(t*.22);
      el.style.transform=reduced?'none':'translate3d('+(x*100/el.width).toFixed(3)+'%,'+(y*100/el.height).toFixed(3)+'%,0) rotate('+angle.toFixed(2)+'deg)';
    }
  };
})();
