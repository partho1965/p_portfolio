// A single vertical timeline for the chapter meter, project index and camera.
window.SfumoStory = (function () {
  const root = document.documentElement;
  const meter = document.querySelector('.story-meter');
  const track = meter.querySelector('.meter-line');
  const label = meter.querySelector('.meter-chapter');
  const number = meter.querySelector('.meter-percent');
  const chapters = ['top', 'hello', 'portrait', 'work', 'wind', 'about', 'process', 'experience', 'now', 'recognition', 'contact'].map((id, i) => {
    const tick = document.createElement('i');
    if (i) track.append(tick);
    return {
      id, tick, el: document.getElementById(id),
      link: document.querySelector('.nav a[href="#' + (id === 'process' ? 'about' : id) + '"]'),
      name: ['Opening', 'Sketch', 'Portrait', 'Work', 'Studio', 'About', 'Process', 'Experience', 'Now', 'Index', 'Contact'][i]
    };
  });
  let meterStart, lastChapter, lastPct = -1, lastPosition = -1, length = 1;
  const clamp = t => Math.max(0, Math.min(1, t));
  const smooth = (x,a,b) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };

  // In WebGL this runs during layout, while the page transform is zero.
  function measure(height, total, native = false) {
    length = Math.max(1, total - height);
    meterStart = height * .21;
    for (const c of chapters) {
      let y = c.el.getBoundingClientRect().top + (native ? window.scrollY : 0) - .5 * height;
      if (!native && c.id === 'work') y = 2.62 * height; // title starts in the iris
      if (!native) {
        const pin=Studio.pin;
        y=c.id==='portrait' ? pin.desk+.46*pin.turn : pin.physical(y);
      }
      c.start = Math.max(0, Math.min(y, length));
      c.tick.style.left = (100*c.start/length) + '%';
    }
    lastPosition = -1;
  }

  function progress(y) {
    const pos = clamp(y/length);
    if (lastPosition === pos) return;
    lastPosition = pos;
    const c = chapters.findLast(item => y >= item.start) || chapters[0];
    const pct = pos >= .9999 ? 100 : Math.floor(100*pos);
    if (lastChapter !== c) {
      if (lastChapter?.link) lastChapter.link.removeAttribute('aria-current');
      if (c.link) c.link.setAttribute('aria-current','location');
      label.textContent = c.name;
      lastChapter = c;
      lastPct = -1;
    }
    if (pct !== lastPct) {
      number.textContent = pct + '%';
      meter.setAttribute('aria-valuenow',pct);
      meter.setAttribute('aria-valuetext', c.name + ', ' + pct + '%');
      lastPct = pct;
    }
    track.style.setProperty('--position',pos.toFixed(5));
    root.classList.toggle('in-story', y > meterStart && pct<100);
  }

  function nativeProgress() {
    const update = () => progress(window.scrollY);
    const resize = () => { measure(innerHeight, document.documentElement.scrollHeight, true); update(); };
    window.addEventListener('scroll', update, {passive:true});
    window.addEventListener('resize', resize);
    new ResizeObserver(resize).observe(document.getElementById('scroller'));
    resize();
  }

  function gallery(stage, projects, go) {
    const controls = stage.querySelector('.work-controls');
    const palette = controls.querySelector('.palette');
    const live = controls.querySelector('[role="status"]');
    const countLabel = controls.querySelector('.palette-count');
    const names = projects.map(el => el.querySelector('h3').textContent.trim());
    const count = projects.length;
    const state = {current:0, phase:0, local:0, firstPrint:0, poses:[], exit:count-1};
    let y = -5, strength = -1, announced = -1;
    const buttons = projects.map((project,i) => {
      const heading = project.querySelector('h3');
      const info = project.querySelector('.a-info');
      const caption = document.createElement('div');
      caption.className = 'caption';
      caption.append(info.querySelector('.meta'),heading,info);
      const plane = document.createElement('div');
      plane.className = 'print-box';
      project.prepend(plane,caption);
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--sw',project.style.getPropertyValue('--sw'));
      project.id = 'work-' + (i+1);
      b.setAttribute('aria-controls',project.id);
      b.setAttribute('aria-label',names[i] + ', ' + project.dataset.kind + ', ' + project.dataset.pigment);
      const detail = document.createElement('canvas');
      detail.width=180; detail.height=128;
      detail.setAttribute('aria-hidden','true');
      const title = document.createElement('span');
      title.textContent = names[i];
      b.append(detail,title);
      b.addEventListener('click',() => choose(i));
      palette.appendChild(b);
      return b;
    });
    // Take a close crop of the same texture that is suspended in the scene.
    function thumbnail(i,image){
      const canvas = buttons[i].firstChild;
      const [x,cy,w] = image.printLayers ? [[.25,.5,.44],[.28,.48,.40],[.29,.50,.44],[.63,.49,.535],[.45,.49,.65]][i] :
        [image.glassLayers ? [.247,.56,.386] : [.25,.5,.44],[.28,.5,.44],[.29,.54,.44],[.662,.435,.37],[.42,.49,.62]][i];
      const sx=w*image.width, sy=sx*canvas.height/canvas.width;
      canvas.getContext('2d').drawImage(image,x*image.width-sx*.5,cy*image.height-sy*.5,sx,sy,0,0,canvas.width,canvas.height);
    }
    // Read geometry only on layout. The CSS print boxes define the camera framing.
    function measure(){
      const origin=stage.getBoundingClientRect().top;
      function box(el){
        const r=el.getBoundingClientRect();
        return {x:r.x,y:r.y-origin,w:r.width,h:r.height};
      }
      stage.classList.add('measuring');
      state.poses=projects.map(el=>{
        const frame=box(el.querySelector('.print-box'));
        const body=box(el.querySelector('.a-info'));
        const meta=box(el.querySelector('.meta'));
        const split = frame.y > meta.y || Math.abs(body.x-meta.x) > 40;
        return {frame,keep:[body.x-8,(split ? body.y : meta.y)-8,body.x+body.w+8,body.y+body.h+8]};
      });
      stage.classList.remove('measuring');
    }
    function choose(i) { go((i+count)%count); }
    palette.addEventListener('keydown',e => {
      const i = buttons.indexOf(e.target);
      const target = {ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:count-1}[e.key];
      if (i < 0 || target == null || e.metaKey || e.altKey || e.ctrlKey) return;
      e.preventDefault();
      choose(target);
      buttons[(target+count)%count].focus({preventScroll:true});
    });
    // The picture is a canvas. Listen on the window without capturing
    // native vertical scroll or the browser's edge gestures.
    let start;
    window.addEventListener('touchstart', e => {
      const t = e.touches[0];
      start = e.touches.length === 1 && y > .12 && y < count-.1 &&
        !root.classList.contains('reading-case') && !e.target.closest('a,button,dialog') &&
        t.clientX > 26 && t.clientX < innerWidth-26 ? t : null;
    },{passive:true});
    window.addEventListener('touchcancel', () => { start = null; },{passive:true});
    window.addEventListener('touchend', e => {
      if (!start) return;
      const t = e.changedTouches[0], dx = t.clientX-start.clientX, dy = t.clientY-start.clientY;
      start = null;
      if (y > .12 && y < count-.1 && Math.abs(dx) > Math.max(44, 1.7*Math.abs(dy))) choose(state.current + (dx < 0 ? 1 : -1));
    },{passive:true});


    function frame(offset,skip) {
      y = offset;
      const progress = Math.max(-.26, y);
      // A shortcut releases just the current print as the stage moves up.
      const p = skip == null ? progress : skip + .47 + Math.max(0, y-count+.53);
      const index = skip ?? Math.min(count-1, Math.max(0,Math.floor(p+.025)));
      state.phase=p;
      // Ink appears in the centre of the image halfway through the wash.
      // Give the caption the same cue as the image, in either direction.
      state.firstPrint=smooth(p,-.105,.155);
      const arrive=index===0?smooth(state.firstPrint,.45,1):smooth(p-index,.188,.26);
      state.caption=arrive*(1-smooth(p-index,.684,.758));
      state.current=index;
      state.local=p-index;
      state.exit=skip ?? count-1;
      if (announced !== index) {
        announced = index;
        buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===index)));
        countLabel.textContent='0'+(index+1)+' / 0'+count;
        if(y>0 && y<count)live.textContent=names[index]+', project '+(index+1)+' of '+count;
      }
      const fade = smooth(y,.06,.20)*(1-smooth(y,count-.21,count-.01));
      if (strength !== fade) {
        controls.style.setProperty('--reveal', fade.toFixed(3));
        controls.classList.toggle('is-visible',fade>.18);
        strength = fade;
      }
      return state;
    }
    return {frame,measure,thumbnail};
  }
  return {measure, progress, gallery, nativeProgress};
})();

// A tiny crop of the wind drawing. Sample the glyphs once per layout and
// leave the links themselves intact for selection, focus and hit testing.
(function navigationWind(){
  if(new URLSearchParams(location.search).get('static')==='1')return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const items=Array.from(document.querySelectorAll('.nav a:not(.contact-link)'),link=>{
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    link.append(canvas);
    return {link,canvas,pen:canvas.getContext('2d'),gain:0,pointer:false,focus:false,x:0,aim:0};
  });
  let frame=0,last=0,clock=0;
  function sample(item){
    const {link,canvas,pen}=item,style=getComputedStyle(link);
    const ratio=Math.min(2,devicePixelRatio), w=canvas.offsetWidth,h=canvas.offsetHeight;
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    pen.scale(ratio,ratio);
    pen.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    if('letterSpacing' in pen)pen.letterSpacing=style.letterSpacing;
    pen.textBaseline='middle';
    pen.fillText(link.textContent.trim(),10,h-link.offsetHeight/2);
    const data=pen.getImageData(0,0,canvas.width,canvas.height).data,ink=[];
    for(let i=3;i<data.length;i+=4)if(data[i]>80)ink.push(i>>2);
    pen.clearRect(0,0,w,h);
    item.dots=Array.from({length:Math.min(ink.length,Math.round(link.offsetWidth*2.45))},()=>{
      const i=ink[Math.floor(Math.random()*ink.length)],z=Math.random(),r=Math.random();
      return {x:(i%canvas.width+.5)/ratio,y:(Math.floor(i/canvas.width)+.5)/ratio,
        speed:.51+.47*z,offset:Math.random(),lift:8+25*r*r,drift:3+11*z,r:.42+.53*z};
    });
    pen.fillStyle=style.getPropertyValue('--breeze');
  }
  function tick(now){
    const dt=last?Math.min((now-last)/1000,.05):1/60;
    clock+=dt;last=now;frame=0;
    for(const item of items){
      const {pen,canvas}=item;
      if(document.documentElement.classList.contains('tuck')&&!item.focus)item.pointer=false;
      const active=item.pointer||item.focus;
      if(!active&&!item.gain)continue;
      if(!item.dots)sample(item);
      pen.clearRect(0,0,canvas.width,canvas.height);
      item.gain+=((active?1:0)-item.gain)*(1-Math.exp(-dt*(active?8:5)));
      if(!active&&item.gain<.01){item.gain=0;continue;}
      item.x+=(item.aim-item.x)*(1-Math.exp(-dt*16));
      for(const d of item.dots){
        const age=(d.offset+clock*d.speed)%1;
        const rise=age*(active ? .3+.7*item.gain : 1);
        const gust=Math.sin(4*age+clock*2.4+d.x*.102);
        const x=d.x+rise*(d.drift+4*gust+item.x*5);
        const y=d.y-rise*(d.lift+2*gust);
        pen.globalAlpha=.85*item.gain*Math.sin(Math.PI*age);
        pen.beginPath();pen.arc(x,y,d.r,0,2*Math.PI);pen.fill();
      }
      if(!frame)frame=requestAnimationFrame(tick);
    }
    if(!frame)last=0;
  }
  function start(){
    if(!frame&&!document.hidden&&!reduce.matches)frame=requestAnimationFrame(tick);
  }
  function reset(){
    cancelAnimationFrame(frame);frame=last=0;
    for(const i of items){
      i.pointer=i.focus=false;i.gain=i.aim=i.x=0;
      i.pen.clearRect(0,0,i.canvas.width,i.canvas.height);
      i.dots=null;
    }
  }
  for(const i of items){
    const move=e=>{
      if(e.pointerType==='touch')return;
      i.aim=2*e.offsetX/i.link.offsetWidth-1;i.pointer=true;start();
    };
    i.link.addEventListener('pointerenter',move);
    i.link.addEventListener('pointermove',move);
    for(const event of ['pointerleave','pointercancel'])i.link.addEventListener(event,()=>{i.pointer=false;});
    i.link.addEventListener('focus',()=>{i.focus=i.link.matches(':focus-visible');i.aim=0;start();});
    i.link.addEventListener('blur',()=>{i.focus=false;});
  }
  for(const event of ['pagehide','blur','resize'])window.addEventListener(event,reset);
  document.addEventListener('visibilitychange',reset);
  document.fonts.ready.then(()=>{for(const i of items)i.dots=null;});
  reduce.addEventListener('change',reset);
})();
