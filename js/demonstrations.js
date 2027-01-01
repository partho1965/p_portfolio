// Each study owns its media only while its dialog is open.
window.ProjectStudies=(()=>{
  'use strict';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||!document.documentElement.classList.contains('has-gl');
  const PI=Math.PI;
  function glass(box){
    const phone=(label,first)=>`<div class="proof-phone${first?' early':''}">
      <div class="phone-label">${label}</div>
      <div class="shop-proof" role="img" aria-label="${label} mobile preview of Partho-WebTech.">
        <div class="shop-mark">Partho-WebTech<span>☰</span></div>
        <div class="tabletop" style="overflow:hidden"><div class="table-crop" style="inset:0;width:100%;height:100%">
          <img src="media/preview.jpg" alt="Partha Pratim Das, founder of Partho-WebTech" style="width:100%;height:100%;object-fit:cover;object-position:center top;display:block">
          <div class="vase" style="display:none"><span></span></div>
          <span class="sun" style="display:none"></span>
        </div></div>
        <div class="piece">Partha Pratim Das <span>Founder</span></div>
        <div class="capacity">HTML · CSS · JS · PHP · MySQL</div>
        <div class="basket">Start a Project</div>
      </div>
    </div>`;
    box.innerHTML=`<div class="prints">${phone('Mobile view',true)}${phone('Refined UI',false)}</div>
      <div class="demo-rail"><span>Partho-WebTech · Responsive preview</span><button type="button">↻ &nbsp; Replay motion</button></div>`;
    // Both frames land on the same product. The first highlight reaches
    // the rim after the price appears. The second settles earlier.
    let runs=[];
    function cancel(){runs.forEach(a=>a.cancel());runs=[]}
    box.querySelector('button').onclick=()=>{
      cancel();
      box.querySelectorAll('.proof-phone').forEach((el,i)=>{
        const duration=still()?250:i?820:1920;
        const opts={duration,easing:'cubic-bezier(.25,.68,.34,1)'};
        if(!still()){
          runs.push(el.querySelector('.table-crop img').animate([{transform:'scale(1.12) translateY(3%)',filter:'brightness(.88)'},{transform:'scale(1) translateY(0)',filter:'brightness(1)'}],opts));
        }
      });
    };
    return cancel;
  }
  function sea(box){
    box.innerHTML=`<div class="almanac">
      <div class="station">Pulse News <span>India &nbsp; IST</span></div>
      <div class="readout" aria-live="polite"><p></p><dl></dl></div>
      <canvas width="1400" height="360" aria-hidden="true"></canvas>
    </div>
    <div class="demo-rail"><span>Sample readings</span><button type="button">14 Nov</button><button type="button">15 Nov</button></div>`;
    const days=[
      ['Dynamic PHP templates and MySQL queries keep stories fast on every device.','HTML5','CSS3','JS ES6','MySQL'],
      ['Mobile-first reading view optimised for speed, clarity, and accessibility.','PHP 8','Responsive','Fast UX','SEO Ready']
    ];
    const ctx=box.querySelector('canvas').getContext('2d');
    const buttons=box.querySelectorAll('button');
    function select(d){
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(d===i)));
      box.querySelector('p').textContent=days[d][0];
      box.querySelector('dl').innerHTML=['Stack','Layer','Logic','Data'].map((t,i)=>'<div><dt>'+t+'</dt><dd>'+days[d][i+1]+'</dd></div>').join('');
      ctx.clearRect(0,0,1400,360);
      for(let j=0;j<66;j++){
        ctx.beginPath();
        for(let x=0;x<=1400;x+=2){
          const p=x*.009*(11/parseInt(days[d][2],10))+j*.033;
          const wave=Math.sin(p+.4*Math.sin(x*.009+j*.02))+.27*Math.sin(2*p-.6)+d*.23*Math.sin(p*4.9+.055*j);
          ctx.lineTo(x,110+j*5.8+parseFloat(days[d][1])*34*wave+20*Math.sin(x*.007-j*.12));
        }
        ctx.strokeStyle='rgba(144,240,201,'+(.24+.68*(1-j/66))+')';
        ctx.lineWidth=j%7?1.2:2.7;ctx.stroke();
      }
    }
    buttons.forEach((b,i)=>b.onclick=()=>select(i));select(0);
  }
  function movement(box){
    box.innerHTML=`<div class="turntable">
      <canvas aria-label="Apex Business 3D preview"></canvas>
      <div><b>Apex Portal</b>PHP &amp; MySQL<br>Responsive UI</div>
    </div><label class="demo-rail"><span>Turn the watch</span>
      <input type="range" min="-70" max="70" value="-17" aria-label="Watch angle">
      <output>−17°</output></label>`;
    const canvas=box.querySelector('canvas'), input=box.querySelector('input'), output=box.querySelector('output');
    let viewer;
    try{viewer=SfumoStill.inspectWatch(canvas)}catch{
      box.querySelector('.turntable').innerHTML='<p>3D inspection requires WebGL. Apex Business · HTML, CSS, JS, PHP &amp; MySQL</p>';
      input.parentElement.hidden=true;return;
    }
    let angle=+input.value, frame=0, last=0, drag;
    function render(now){
      frame=0;
      const dt=clamp((now-last)/1000,0,1/30);last=now;
      const goal=+input.value;
      angle+= (goal-angle)*(still()?1:1-Math.exp(-14*dt));
      if(Math.abs(angle-goal)<.06)angle=goal;
      viewer.draw(angle*PI/180);
      if(angle!==goal)request();
    }
    function request(){
      if(!frame&&!document.hidden)frame=requestAnimationFrame(render);
    }
    function update(){
      input.style.setProperty('--level', ((+input.value+70)/140*100)+'%');
      output.textContent=input.value+'°';input.setAttribute('aria-valuetext',input.value+' degrees');request();
    }
    input.oninput=update;
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,angle:+input.value,id:e.pointerId};
    };
    canvas.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      input.value=drag.angle+(e.clientX-drag.x)*185/canvas.clientWidth;
      update();
    };
    canvas.onlostpointercapture=()=>{drag=null};
    function resize(){
      const ratio=Math.min(devicePixelRatio,2);
      canvas.width=Math.max(2,Math.round(canvas.clientWidth*ratio));
      canvas.height=Math.max(2,Math.round(canvas.clientHeight*ratio));
      update();
    }
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    function visibility(){if(document.hidden){cancelAnimationFrame(frame);frame=0}else request()}
    document.addEventListener('visibilitychange',visibility);
    resize();
    return ()=>{
      observer.disconnect();cancelAnimationFrame(frame);viewer.dispose();
      document.removeEventListener('visibilitychange',visibility);
    };
  }
  function atlas(box){
    box.innerHTML=`<div class="hills">
      <canvas width="1100" height="700" aria-hidden="true"></canvas>
      <div>Broadcast Archive<small>Studio &nbsp; / &nbsp; 05:12</small></div>
      <i aria-hidden="true"></i>
    </div><div class="demo-rail">
      <button type="button">▶ &nbsp; Listen</button><span class="soundline"></span><output>0:00 / 0:10</output>
    </div><small class="sound-note">Synthesized sound study · Water, wind and birds</small>
    <audio preload="none" data-src="media/voice.mp3"></audio>`;
    const g=box.querySelector('canvas').getContext('2d');
    const field=g.createImageData(1100,700);
    let noise=67;
    for(let y=0;y<700;y++)for(let x=0;x<1100;x++){
      const u=x+38*Math.sin(y/135)+7*Math.cos((x+y)/59);
      const v=y+22*Math.sin(x/91)+13*Math.sin((x-y)/64);
      const z=2.8*Math.sin((u+.4*v)/143)+4.6*Math.cos((v-.51*u)/161)+1.1*Math.sin(u/84-v/125)+.12*Math.cos(x/21+y/31);
      const d=Math.abs(z-Math.round(z)),major=Math.round(z)%4===0;
      noise=(noise*16807)%2147483647;
      const line=Math.max(0,1-d/(major?.074:.055))*(major?114:74);
      const q=noise/2147483647*12-6-line*clamp(Math.max((y-154)/112,(x-477)/170),0,1);
      const k=(y*1100+x)*4;
      field.data[k]=237+q;field.data[k+1]=224+q;field.data[k+2]=201+q;field.data[k+3]=255;
    }
    g.putImageData(field,0,0);
    const audio=box.querySelector('audio'),play=box.querySelector('button');
    const line=box.querySelector('.soundline'),output=box.querySelector('output');
    play.onclick=()=>{
      if(!audio.getAttribute('src') && audio.dataset.src){audio.src=audio.dataset.src;audio.load();}
      if(!audio.paused){audio.pause();return;}
      audio.play().catch(()=>{if(box.contains(audio))output.textContent='Audio unavailable'});
    };
    audio.onplay=()=>{play.textContent='Ⅱ  Pause';box.classList.add('sounding')};
    audio.onpause=()=>{play.textContent='▶  Listen';box.classList.remove('sounding')};
    audio.ontimeupdate=()=>{
      line.style.setProperty('--played',audio.currentTime*10+'%');
      output.textContent='0:'+String(Math.floor(audio.currentTime)).padStart(2,'0')+' / 0:10';
    };
    function rest(){if(document.hidden)audio.pause()}
    document.addEventListener('visibilitychange',rest);
    return ()=>{
      document.removeEventListener('visibilitychange',rest);
      audio.onpause=audio.onplay=audio.ontimeupdate=null;audio.pause();
      audio.removeAttribute('src');audio.load();box.classList.remove('sounding');
    };
  }
  function wind(box){
    box.innerHTML=`<div class="wind-room">
      <canvas width="1200" height="760" role="img" aria-label="A visitor in front of a blue projection across three gallery walls"></canvas>
    </div><label class="demo-rail"><span>Wind speed</span>
      <input type="range" min="0" max="60" value="28" aria-label="Wind speed in the installation">
      <output>28 km/h</output></label>`;
    const canvas=box.querySelector('canvas'),g=canvas.getContext('2d'),input=box.querySelector('input'),out=box.querySelector('output');
    // Four footfalls, each shoe planted in world space through the support phase.
    const torso=new Path2D('M-18 -79 L-18 -114 Q-21 -140 -9 -146 L-9 -153 L-16 -154 L-16 -161 L-20 -162 L-16 -169 Q-16 -183 -5 -185 Q17 -189 12 -166 L6 -157 L8 -145 Q21 -138 16 -117 L21 -80 Z');
    let steps=0;
    function visitor(){
      const cycle=steps*Math.PI, stop=clamp(4-steps,0,1);
      const x=735+(4-steps)*60, bounce=4*Math.sin(cycle)**2*stop;
      const body=new Path2D(), shift=new DOMMatrix().translate(0,-bounce);
      body.addPath(torso,shift);
      for(let side=0;side<2;side++){
        const t=(steps+side)%2, sweep=clamp(t,0,1);
        const heel=60*(t+.5-2*sweep*sweep*(3-2*sweep))*stop+(side?10:-10)*(1-stop);
        const rise=14*Math.sin(sweep*Math.PI)*stop;
        const knee=heel*.45-5-rise*1.17;
        body.moveTo(-16,-89-bounce);body.lineTo(knee-9,-45-rise*.55);
        body.lineTo(heel-6,-10-rise);body.lineTo(heel-18,-5-rise);body.lineTo(heel-18,-rise);
        body.lineTo(heel+7,-rise);body.lineTo(knee+9,-43-rise*.55);
        body.lineTo(15,-89-bounce);body.closePath();
      }
      g.save();g.translate(x,618);g.scale(1.1,1.13);
      g.fillStyle='rgba(0,3,11,.55)';g.beginPath();g.ellipse(0,0,52,4,0,0,Math.PI*2);g.fill();
      g.fillStyle='#060914';g.strokeStyle='#7694bf';g.lineWidth=1.35;g.stroke(body);g.fill(body);
      g.beginPath();g.moveTo(2,-133-bounce);g.lineTo(8+12*stop*Math.cos(cycle),-101-bounce);
      g.lineTo(-1+26*stop*Math.cos(cycle),-76-bounce);
      g.strokeStyle='#0b1123';g.lineWidth=11;g.lineCap='round';g.stroke();
      g.scale(1,-.82);g.globalAlpha=.44;g.fill(body);g.restore();
    }
    let phase=0,speed=28,frame=0,last=0,inView=false;
    function draw(t){
      const dt=clamp((t-last)/1000,0,1/30);last=t;
      speed+=(Number(input.value)-speed)*(still()?1:1-Math.exp(-5*dt));
      const k=speed/60;
      if(!still())phase+=dt*(.3+k*1.95);
      const corners=[[0,32],[272,139],[928,139],[1200,32]];
      g.fillStyle='#070b15';g.fillRect(0,0,1200,760);
      for(let w=0;w<3;w++){
        const [x,y]=corners[w],[u,v]=corners[w+1];
        g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineTo(u,720-v);g.lineTo(x,720-y);g.closePath();
        g.fillStyle=['#0b1832','#0b152b','#0a1325'][w];g.fill();
        g.save();g.clip();
        const glow=g.createRadialGradient(x+(u-x)/2,365,0,x+(u-x)/2,365,420);
        glow.addColorStop(0,'rgba(38,107,245,.42)');glow.addColorStop(1,'rgba(19,72,201,0)');
        g.fillStyle=glow;g.fillRect(0,0,1200,760);g.restore();
      }
      g.globalCompositeOperation='lighter';
      for(let j=0;j<41;j++){
        const r=j/40;
        g.beginPath();
        for(let x=0;x<=1200;x+=4){
          const plane=clamp((Math.abs(x-600)-328)/272,0,1);
          const p=(x-600)*.011+plane*plane*(x<600?-1.4:1.4)-phase;
          const z=Math.sin(p+.73*r)+.52*Math.sin(1.5*p-1.7*r+.7*phase)+.23*Math.cos(.6*p+12*r);
          const y=350+((18+64*k)*z+(r-.5)*(43+93*k))*(1+.43*plane);
          g.lineTo(x,y);
        }
        g.strokeStyle=j%9===0?'rgba(118,201,255,.87)':'rgba(48,110,221,.44)';
        g.lineWidth=j%9===0?2:1.2;g.stroke();
        if(j%6===0){g.strokeStyle='rgba(11,48,130,.074)';g.lineWidth=20;g.stroke()}
      }
      g.globalCompositeOperation='source-over';
      const floor=g.createLinearGradient(0,586,0,750);
      floor.addColorStop(0,'rgba(80,139,238,.22)');floor.addColorStop(1,'rgba(77,135,214,0)');
      g.fillStyle=floor;g.beginPath();g.moveTo(0,688);g.lineTo(272,581);g.lineTo(928,581);g.lineTo(1200,688);g.lineTo(1200,760);g.lineTo(0,760);g.fill();
      steps=still()?4:Math.min(4,steps+dt*1.58);
      visitor();
      frame=0;
      if(!still()&&inView&&!document.hidden&&(speed>.05||steps<4))frame=requestAnimationFrame(draw);
    }
    function sync(){
      cancelAnimationFrame(frame);frame=0;
      input.style.setProperty('--level', (+input.value/60*100)+'%');
      out.textContent=input.value+' km/h';input.setAttribute('aria-valuetext',out.textContent);
      if(document.hidden||!inView)return;
      draw(performance.now());
    }
    const watch=new IntersectionObserver(([e])=>{inView=e.isIntersecting;sync()});
    watch.observe(canvas);
    document.addEventListener('visibilitychange',sync);
    input.oninput=sync;
    return ()=>{watch.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',sync)};
  }
  return {mount:(i,box)=>[glass,sea,movement,atlas,wind][i](box)};
})();
