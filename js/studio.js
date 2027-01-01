// The ember and the sculptures share the renderer's scroll clock.
// Buttons, keyboard navigation and touch all choose the same destinations.
(function(){
  'use strict';
  const get=s=>document.querySelector(s);
  const data={coat:0,city:-1,record:0,plate:0,axis:.48,bioAlpha:1,xpAlpha:1,bio:0,weights:[1,0,0],take:0,zoom:1,nowAlpha:0,cityMove:0,deskMove:0};
  // The browser keeps scrolling through five stops. The scene and the DOM
  // share one fixed coordinate until the end of the last reading interval.
  const pin={
    start:0,length:0,progress:0,
    // Both portraits occupy the same stage. Keep the rest of the world
    // on its old clock while the extra scroll distance swaps the sitters.
    desk:0,turn:0,offset:0,
    bioStart:0,bioLength:0,bioProgress:0,
    editionStart:0,editionLength:0,editionProgress:0,
    measure(y,height,overflow){
      this.desk=1.30*height;
      this.turn=1.04*height;
      const extra=Math.max(0,y-profileY-height);
      this.bioStart=profileY+this.turn+extra*.5;
      this.bioLength=extra>80?0:height*1.44;
      if(!this.bioLength)data.bio=Math.round(data.bio);
      this.start=y+this.turn+this.bioLength+Math.max(0,overflow/2);
      this.length=overflow>92?0:panels.length*height*.52;
      const spill=Math.max(0,sheet.offsetHeight-height);
      this.editionStart=recY+this.turn+this.bioLength+this.length+spill*.5;
      this.editionLength=height*.52*list.length;
    },
    stop(i){return this.start+this.length*(i+.5)/panels.length},
    editionStop(i){return this.editionStart+this.editionLength*(i+.5)/list.length},
    physical(y){
      if(y>this.desk+.5)y+=this.turn;
      if(y>this.bioStart+.5)y+=this.bioLength;
      if(y>this.start+.5)y+=this.length;
      return y>this.editionStart+.5?y+this.editionLength:y;
    },
    // Keep each note still long enough to read. Between notes, follow
    // the wheel or finger exactly until the gesture comes to rest.
    bioTurns:[.325,.668],
    restAt(y,forward){
      if(y>this.editionStart && y<this.editionStart+this.editionLength){
        const turn=(y-this.editionStart)*list.length/this.editionLength;
        const joint=Math.round(turn);
        if(joint>0&&joint<list.length&&Math.abs(turn-joint)<.265){
          return this.editionStop(forward?joint:joint-1);
        }
      }
      if(!this.bioLength)return;
      const u=(y-this.bioStart)/this.bioLength;
      const mid=this.bioTurns.find(c=>Math.abs(u-c)<.06);
      if(mid!==undefined)return this.bioStart+this.bioLength*(mid+(forward?.115:-.115));
    },
    scene(y,direct=false){
      this.offset=Math.min(this.turn,Math.max(0,y-this.desk));
      const pause=Math.min(this.bioLength,Math.max(0,y-this.bioStart));
      if(this.bioLength){
        this.bioProgress=pause/this.bioLength;
        const [a,b]=this.bioTurns;
        data.bio=ramp((this.bioProgress-a+.109)/.218)+ramp((this.bioProgress-b+.109)/.218);
      }
      const delta=Math.min(this.length,Math.max(0,y-this.start));
      if(this.length){
        this.progress=delta/this.length;
        const which=Math.min(panels.length-1,Math.floor(this.progress*panels.length));
        if(which!==data.coat)showStudy(which,direct?'jump':'scroll');
      }
      const travel=Math.min(this.editionLength,Math.max(0,y-this.editionStart));
      this.editionProgress=this.editionLength?travel/this.editionLength:0;
      const turn=this.editionProgress*list.length;
      const index=Math.max(0,Math.floor(turn-.5));
      const next=Math.min(list.length-1,index+ramp((turn-index-.72)/.56));
      scrub(y,next,direct);
      return y-delta-this.offset-pause-travel;
    }
  };
  const rich=()=>document.documentElement.classList.contains('has-gl');
  function connect(selector,key,change){
    const group=Array.from(document.querySelectorAll(selector+' button'));
    let timer;
    function choose(i,source='control'){
      clearTimeout(timer);timer=0;
      if(i===data[key])return;
      if(key==='coat'&&source==='control'&&rich()&&pin.length) {
        // Move the scrollbar to this stage too. The next wheel or touch
        // gesture can continue from the chosen sculpture in either direction.
        pin.jump(pin.stop(i),true);
        return;
      }
      data[key]=i;
      group.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      change(group[i],i,source==='scroll');
    }
    group.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===0));
      b.addEventListener('click',()=>choose(i));
      if(key==='coat'){
        // A button scrolling under a stationary pointer isn't a selection.
        b.addEventListener('pointermove',e=>{
          if(e.pointerType!=='mouse'||!(e.movementX||e.movementY)||timer||i===data.coat)return;
          const from=window.scrollY;
          timer=setTimeout(()=>{
            timer=0;
            if(pin.length&&(from!==window.scrollY||from<pin.start-1||from>pin.start+pin.length+1))return;
            choose(i);
          },95);
        });
        b.addEventListener('pointerleave',()=>{clearTimeout(timer);timer=0});
      }else b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')choose(i)});
      b.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
        e.preventDefault();
        const next=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
        const j=e.key==='Home'?0:e.key==='End'?group.length-1:(i+group.length+next)%group.length;
        group[j].focus({preventScroll:true});choose(j);
      });
    });
    return choose;
  }
  const panels=Array.from(document.querySelectorAll('.studies article'));
  const part=get('#study-count'), print=get('.study-still');
  const showStudy=connect('.coats','coat',(b,i,scroll)=>{
    detail.setAttribute('aria-live',scroll?'off':'polite');
    const target=panels[i];
    panels.forEach(panel=>{
      panel.classList.toggle('selected',panel===target);
      panel.setAttribute('aria-hidden',String(panel!==target));
    });
    part.textContent='0'+(i+1)+' / 05';
    if(!rich())return AstraStudies.print(print,i);
    // The three writing beats land as the new sculpture condenses.
    Array.from(target.children).forEach((el,j)=>{
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{opacity:0,transform:'translateY(14px)',filter:'blur(4px)'},
        {opacity:1,transform:'translateY(0)',filter:'blur(0)'}],
        {duration:510,delay:40+j*75,fill:'backwards',easing:'cubic-bezier(.22,.61,.36,1)'});
    });
  });
  window.addEventListener('DOMContentLoaded',()=>{
    if(rich())return;
    AstraStudies.print(get('.loop-still'),5);
    AstraStudies.print(print,data.coat);
  },{once:true});

  const lens=get('.lens'), sheet=get('#recognition'), dial=get('#plate-dial');
  const list=[...sheet.querySelectorAll('.rec-list button')];
  const colours=['#28d7ff','#c084fc','#ffb82e','#84f02a','#e879f9'];
  const inks=['#0284c7','#7e22ce','#d97706','#4d7c0f','#a21caf'];
  const icons=['◉','∿','◎','⌘','⬡'];
  const studyImages=['media/study-01.png?v=2','media/study-02.png?v=2','media/study-03.png?v=2','media/study-04.png?v=2','media/study-05.png?v=2'];
  const settings=[48,48,48,48,48];
  const plates=list.map((button,i)=>{
    const icon=document.createElement('span');
    icon.className='study-icon';
    icon.setAttribute('aria-hidden','true');
    icon.textContent=icons[i];
    button.append(icon);
    const img=document.createElement('img');
    img.className='study-art-img';
    img.src=studyImages[i];
    img.alt='';
    img.decoding='async';
    img.draggable=false;
    img.setAttribute('aria-hidden','true');
    img.hidden=true;
    lens.append(img);
    return img;
  });
  function inDepth(){ return false; }
  function printPlate(i){
    const img=plates[i], val=settings[i], norm=(val-50)/50;
    const scale=1+norm*0.18, tilt=norm*8, glow=0.88+(val/100)*0.36;
    img.style.setProperty('--dial-scale',scale.toFixed(3));
    img.style.setProperty('--dial-tilt',tilt.toFixed(2)+'deg');
    img.style.filter='brightness('+glow.toFixed(3)+') saturate('+(1.02+norm*0.14).toFixed(3)+')';
  }
  function labelPlate(i){
    data.record=i;
    sheet.style.setProperty('--sample',colours[i]);
    sheet.style.setProperty('--paint',inks[i]);
    list.forEach((b,j)=>{
      b.setAttribute('aria-pressed',String(j===i));
      b.classList.toggle('lit',j===i);
    });
    const action=list[i].querySelector('span:nth-of-type(2)').textContent;
    const name=list[i].querySelector('b').textContent;
    lens.setAttribute('aria-label',action+' in '+name);
    dial.setAttribute('aria-label',name+', '+action.toLowerCase());
    dial.value=settings[i];
    get('.specimen span').textContent=list[i].dataset.axis;
  }
  // Perspective queue. At a stop only the central plate is visible.
  // The masked edge travels across the silhouette in both directions.
  let position=-1, targetPlate=0, preview=null, previousScroll=-1, warmed=false;
  function project(at,force=false,dt=0){
    if(!force&&position===at)return;
    if(position<0||data.record!==Math.round(at))labelPlate(Math.round(at));
    position=data.plate=at;
    data.axis=settings[data.record]/100;
    paperPlates(at);
  }
  function paperPlates(at){
    plates.forEach((img,i)=>{
      const d=i-at, away=Math.abs(d);
      img.hidden=away>=0.48;
      if(img.hidden)return;
      printPlate(i);
      const z=1/(1+away*.45), fade=1-ramp((away-.16)/.30);
      img.style.opacity=fade.toFixed(3);
      img.style.transform='translate(-50%,-50%) translate3d('+(d*34)+'%,'+(-d*14)+'%,0) rotateY('+(-d*20)+'deg) rotate(calc(var(--dial-tilt,0deg) + '+(-d*8)+'deg)) scale(calc(var(--dial-scale,1) * '+z.toFixed(3)+'))';
    });
  }
  function scrub(y,at,direct){
    if(!warmed&&y>pin.editionStart-3*h)warmPlates();
    if(y<pin.editionStart-1.25*h&&position<0)return;
    if(Math.abs(y-previousScroll)>.5){
      previousScroll=y;preview=null;
    }
    targetPlate=preview??at;
    if(direct||position<0||Math.abs(targetPlate-position)>.999&&preview===null)project(targetPlate);
  }
  let lastTime=0;
  function develop(time){
    const dt=Math.min(.06,time-lastTime);
    lastTime=time;
    let distance=targetPlate-position;
    // Hover crosses several rows without flashing through intermediate labels.
    if(preview!==null&&Math.abs(distance)>1)position=targetPlate-Math.sign(distance)*.86;
    distance=targetPlate-position;
    if(distance)project(Math.abs(distance)<.002?targetPlate:position+distance*(1-Math.exp(-dt*(preview===null?26:13))),false,dt);
  }
  function visit(i){
    if(!pin.editionLength||!rich()){project(i);return;}
    preview=null;
    pin.jump(pin.editionStop(i),false);
  }
  function browse(i){
    if(!rich()||!pin.editionLength){project(i);return;}
    preview=targetPlate=i;
  }
  list.forEach((button,i)=>{
    button.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'&&(e.movementX||e.movementY))browse(i);
    });
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))browse(i)});
    button.addEventListener('click',()=>visit(i));
    button.addEventListener('keydown',e=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();
      const j=e.key==='Home'?0:e.key==='End'?4:(i+(e.key==='ArrowUp'?4:1))%5;
      list[j].focus({preventScroll:true});visit(j);
    });
  });
  let drawRequest=0;
  dial.addEventListener('input',()=>{
    const i=data.record;
    settings[i]=+dial.value;
    data.axis=settings[i]/100;
    cancelAnimationFrame(drawRequest);
    drawRequest=requestAnimationFrame(()=>{if(!inDepth())printPlate(i)});
  });
  let point=null,swiped=false;
  lens.addEventListener('pointerdown',e=>{
    point=[e.clientX,e.clientY];swiped=false;lens.setPointerCapture(e.pointerId);
  });
  lens.addEventListener('pointercancel',()=>{point=null});
  lens.addEventListener('pointerup',e=>{
    if(!point)return;
    const dx=e.clientX-point[0];
    if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(e.clientY-point[1])){
      swiped=true;visit((data.record+(dx<0?1:4))%5);
    }
    point=null;
  });
  lens.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();visit((data.record+(e.key==='ArrowLeft'?4:1))%5);
  });
  lens.addEventListener('click',e=>{
    if(swiped&&e.detail){swiped=false;return;}
    dial.value=(settings[data.record]+27)%101;
    dial.dispatchEvent(new Event('input'));
  });
  function initLightStudy(){
    if(!rich() && position<0)project(0);
  }
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){io.disconnect();initLightStudy();}
    },{rootMargin:'500px 0px'});
    io.observe(sheet);
  } else {
    window.addEventListener('DOMContentLoaded',()=>setTimeout(initLightStudy,1200),{once:true});
  }
  // Prepare the plates while approaching the index, outside the opening sequence.
  function warmPlates(){
    warmed=true;
    studyImages.forEach(src=>{const pre=new Image();pre.decoding='async';pre.src=src;});
  }

  const notes=[...document.querySelectorAll('.bio-pages button')];
  const headings=[...document.querySelectorAll('.approach h2')];
  const paragraphs=[...document.querySelectorAll('.approach .body')];
  const details=[...document.querySelectorAll('.approach .services')];
  const aboutPhoto=document.querySelector('#about .about-photo');
  let activeNote=-1;
  function readNote(stage){
    const current=Math.round(stage);
    if(activeNote!==current){
      activeNote=current;
      notes.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(i===current));
        for(const el of [headings[i],paragraphs[i],details[i]])el.setAttribute('aria-hidden',String(i!==current));
      });
    }
    notes.forEach((b,i)=>{
      const delta=stage-i, alpha=1-ramp((Math.abs(delta)-.18)/.32);
      data.weights[i]=alpha;
      for(const el of [paragraphs[i],details[i]]){
        el.style.opacity=alpha.toFixed(3);
        el.style.translate='0 '+(-Math.max(-.5,Math.min(.5,delta))*26).toFixed(2)+'px';
      }
      if(i===0 && aboutPhoto){
        aboutPhoto.style.opacity=alpha.toFixed(3);
        aboutPhoto.style.visibility=alpha>.01?'visible':'hidden';
        aboutPhoto.style.translate='0 '+(-Math.max(-.5,Math.min(.5,delta))*26).toFixed(2)+'px';
      }
    });
  }
  function noteAt(i){
    if(rich()&&pin.bioLength)pin.jump(pin.bioStart+pin.bioLength*(i+.5)/3,true);
    else {data.bio=i;readNote(i)}
  }
  notes.forEach((b,i)=>{
    b.addEventListener('click',()=>noteAt(i));
    b.addEventListener('keydown',e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();const j=(i+(e.key==='ArrowRight'?1:2))%3;
      notes[j].focus({preventScroll:true});noteAt(j);
    });
  });
  readNote(0);
  // The HTML stays readable with the renderer off.
  const bio=get('.biography'), words=tokens(bio);
  const profile=get('.approach'), process=get('#process'), sign=get('#process-title');
  const method=tokens(sign), ledger=get('.study-meta'), choices=get('.coats'), detail=get('.studies');
  const fadeCopy=[get('.see-process'),get('.approach .label')];
  const cityIntro=get('.city-intro'), cards=Array.from(document.querySelectorAll('.cities li'));
  const practice=get('.current-work');
  cards.forEach((card,i)=>{
    const button=card.querySelector('.postcard'),memory=button.querySelector('.card-back');
    function flip(open){
      button.setAttribute('aria-expanded',String(open));
      memory.setAttribute('aria-hidden',String(!open));
    }
    button.addEventListener('click',()=>flip(button.getAttribute('aria-expanded')!=='true'));
    button.addEventListener('keydown',e=>{if(e.key==='Escape')flip(false)});
    button.addEventListener('focus',()=>{data.city=i});
    button.addEventListener('pointermove',()=>{data.city=i});
    button.addEventListener('pointerleave',()=>{data.city=-1});
    button.addEventListener('blur',()=>{data.city=-1});
  });

  const cities=get('.cities'), desk=get('.desk-scene');
  const routes=[[-.76,.35,-32,56],[-.08,-1,-15,-12],[.76,-.32,31,-62]];
  // The two scenes meet in the same plane. All departures and the camera
  // move use page distance so a flick in reverse reassembles the postcards.
  function career(y,time){
    const u=(y-experienceY)/h;
    const anchor=Math.max(experienceY,nowY-h);
    const t=Math.max(0,Math.min(1,(y-anchor)/h));
    const enter=ramp((u+.65)/.55), exit=ramp((t-.135)/.245);
    const depth=ramp((t-.24)/.62);
    if(y!==last||lastBio===-1){
      data.xpAlpha=1-exit;data.take=t;
      data.cityMove=t*h;
      data.deskMove=(t-1)*h;
      data.zoom=.23+.77*depth;
      data.nowAlpha=ramp((t-.34)/.225);
      cityIntro.style.translate=cities.style.translate='0 '+data.cityMove.toFixed(2)+'px';
      cityIntro.style.opacity=(enter*data.xpAlpha).toFixed(3);
      desk.style.transform='translate3d(0,'+data.deskMove.toFixed(2)+'px,0) scale('+data.zoom.toFixed(4)+')';
      desk.style.opacity=data.nowAlpha.toFixed(3);
      practice.querySelector('button').style.pointerEvents=t>.73?'auto':'none';
    }
    if(t>.77&&y===last)return;
    const slim=w<900;
    cards.forEach((card,i)=>{
      const start=1-ramp((u+.75-.125*i)/.48);
      const leave=ramp((t-[.15,.134,.199][i])/.53);
      const push=leave*leave;
      const gather=Math.sin(leave*Math.PI)*Math.exp(-2.4*leave);
      const idle=(1-start)*(1-leave);
      const phase=time*(.84+.119*i)+2.05*i;
      const [x0,y0,roll,turn]=routes[i];
      const vx=slim?[ -1.08,1.23,-.82 ][i]:x0;
      const vy=slim?[ -.47,-.21,.66 ][i]:y0;
      const dx=(vx*(push-.115*gather)+start*(2-i)*.08)*w+Math.sin(phase*.73)*idle*(slim?2.5:5);
      const dy=(vy*(push-.14*gather)+start*(.17+i*.07))*h+Math.cos(phase)*idle*(slim?3.6:Math.min(h*.011,12));
      const rz=start*(i-1)*16+roll*leave+idle*Math.sin(phase*.8)*(slim?.58:1.05);
      const ry=start*26*(i-1.3)+turn*leave+idle*2.9*Math.cos(phase*.68);
      const rx=start*21+leave*(i===1?-30:18)+idle*1.85*Math.sin(phase+.6);
      const z=(i===1?(slim?72:156):0)+idle*10*Math.sin(phase*.61)+push*(i===1?830:630)-140*gather-start*390;
      const fade=(1-start)*(1-ramp((leave-.76)/.24));
      if(fade>.002&&u>-.95)window.seekPrint(i,time,start,leave,u,data.city===i);
      card.style.opacity=fade.toFixed(3);
      card.firstElementChild.style.pointerEvents=fade>.7&&t<.21?'auto':'none';
      card.style.transform='translate3d('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px,'+z.toFixed(2)+
        'px) rotateZ(calc(var(--tilt) + '+rz.toFixed(2)+'deg)) rotateY('+ry.toFixed(2)+'deg) rotateX('+rx.toFixed(2)+'deg)';
    });
  }
  // Animate the real words, including the blue accent, without duplicating
  // their text or fixing the line breaks to one viewport.
  function tokens(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[],items=[];
    while(walker.nextNode()) nodes.push(walker.currentNode);
    for(const node of nodes){
      const frag=document.createDocumentFragment();
      for(const part of node.data.split(/(\s+)/)){
        if(!part.trim()){frag.append(part);continue;}
        const span=document.createElement('span');
        span.className='wind-word';
        span.textContent=part;
        items.push(span);
        frag.append(span);
      }
      node.replaceWith(frag);
    }
    return items;
  }
  const title=tokens(get('#wind-force')),caption=tokens(get('#wind-line'));
  // End the caption before the slider comes to rest, whatever the word count.
  const windStagger = 1 / Math.max(1,caption.length-1);
  function writeWind(items,at,spread){
    for(let i=0;i<items.length;i++){
      const word=items[i], t=ramp(at-i*spread);
      if(word.phase===t)continue;
      word.phase=t;
      const left=1-t, sweep=Math.sin(t*Math.PI);
      word.style.opacity=(.1+.9*t).toFixed(3);
      word.style.filter=t===1?'none':'blur('+(4*left).toFixed(2)+'px)';
      word.style.transform=t===1?'none':'translate3d('+(-.32*left).toFixed(3)+'em,'+
        (.24*left-.115*sweep).toFixed(3)+'em,0) skewX('+(-9*sweep).toFixed(2)+'deg)';
    }
  }
  const gaugeBox=get('.scalewrap');
  const rows=Array.from(document.querySelectorAll('.rec-list li'));
  let w,h,recY,wordY,windY,profileY,processY,experienceY,nowY,lines=[],crossHeight;
  const clip=get('#gold'), crossing=get('.crossing');
  function measure(width,height){
    w=width;h=height;last=-Infinity;
    recY=get('#recognition').getBoundingClientRect().top;
    windY=get('#wind').getBoundingClientRect().top;
    const ink=get('#wind-force em').getBoundingClientRect();
    data.plume={x:ink.x,y:ink.y,w:ink.width,h:ink.height};
    const methodBox=sign.querySelector('em').getBoundingClientRect();
    data.workPlume={x:methodBox.x,y:methodBox.y,w:methodBox.width,h:methodBox.height};
    crossHeight=crossing.offsetHeight;
    wordY=bio.getBoundingClientRect().top;
    profileY=profile.getBoundingClientRect().top;
    processY=process.getBoundingClientRect().top;
    experienceY=get('#experience').getBoundingClientRect().top;
    pin.measure(processY,h,experienceY-processY-h);
    nowY=get('#now').getBoundingClientRect().top;
    lines=rows.map((el,i)=>({el,y:el.offsetTop+el.offsetParent.getBoundingClientRect().top,side:el.closest('.rec-list')?1:-1}));
  }
  function ramp(t){t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
  let last=-Infinity;
  let lastBio=-1,wasCareer=false;
  function resetLayout(){
    desk.style.transform='none';
    cityIntro.style.translate=cities.style.translate='none';
    [...paragraphs,...details].forEach(el=>el.style.translate='none');
    lastBio=-1;
  }
  function seek(y,time){
    if(Math.abs(y-recY)<1.14*h)develop(time);
    const here=y>experienceY-1.12*h&&y<nowY+1.05*h;
    if(here||wasCareer||last===-Infinity||y!==last&&((last<experienceY)!==(y<experienceY)))career(y,time);
    wasCareer=here;
    if(!lines.length)return;
    if(y!==last||lastBio!==data.bio){
      const wind=(y-windY)/h;
      // The ember is drawn separately. Clear the ruler from the path of
      // the curl, giving it back on reverse scroll at exactly the same stop.
      const ruler=1-ramp((wind-(w<900?.156:.209))/.14);
      gaugeBox.style.opacity=ruler;
      gaugeBox.style.visibility=ruler>0?'visible':'hidden';
      writeWind(title,(wind+.79)/.28,.32);
      writeWind(caption,(wind+.56)/.22,windStagger);
      for(const line of lines){
        const t=ramp((y-line.y+1.015*h)/(.196*h));
        if(line.t===t)continue;
        line.t=t;
        line.el.style.opacity=(.12+.88*t).toFixed(3);
        line.el.style.translate=(line.side*34*(1-t)).toFixed(2)+'px '+(22*(1-t)).toFixed(2)+'px';
      }
      const exit=(y-processY+h)/h, at=(y-processY)/h;
      const open=ramp((exit-.035)/.40);
      data.bioAlpha=(1-open)*(w<900?ramp(((y-profileY)/h+.39)/.095):1);
      if(lastBio!==data.bio){
        readNote(data.bio);
        lastBio=data.bio;
      }
      for(let i=0;i<3;i++){
        const alpha=data.weights[i]*data.bioAlpha;
        paragraphs[i].style.opacity=alpha.toFixed(3);
        details[i].style.opacity=(alpha*ramp((y-profileY+.44*h)/(.24*h))).toFixed(3);
      }
      fadeCopy.forEach((el,i)=>{
        const start=profileY+(i?(w<900?.48:.11):.70)*h;
        const alpha=ramp((y-start+h)/(.24*h))*(1-open);
        el.style.opacity=alpha.toFixed(3);
        el.style.pointerEvents=alpha>.15?'auto':'none';
      });
      writeWind(words,(y-wordY+.96*h)/(.22*h),.72/words.length);
      // Keep the reading surface at full opacity for every pinned study.
      writeWind(method,(at+.59)/.29,.26);
      const layer=(el,progress)=>{
        const f=ramp(progress);
        if(f===el.reveal)return;
        el.reveal=f;
        el.style.opacity=f.toFixed(3);
        el.style.translate='0 '+(22*(1-f)).toFixed(2)+'px';
      };
      layer(ledger,(at+.62)/.33);
      layer(choices,(at+.48)/.34);
      // Give the city sculpture a clear path through the departing text.
      layer(detail,Math.min((at+.39)/.33,((experienceY-y)/h-.54)/.26));
      process.classList.toggle('in-view',at>-.42);

      last=y;
    }
  }
  function cover(y,spark,enabled){
    const phase=(y-recY+.5*(h+crossHeight))/((h+crossHeight)*.39);
    const open=enabled&&Math.abs(phase)<1 && !document.hidden;
    if(clip.hidden===open)clip.hidden=!open;
    if(!open)return;
    // Grow from the moving physical dot, then expose the receiving stop.
    const f=ramp((1-Math.abs(phase))/.94), shift=ramp(2.1*f);
    const x=spark.x+(.5*w-spark.x)*shift, cy=spark.y+(.5*h-spark.y)*shift;
    const r=spark.r+.51*Math.hypot(w,h)*f;
    clip.style.clipPath='circle('+r+'px at '+x+'px '+cy+'px)';
    clip.firstElementChild.style.transform='translate3d('+(phase*18)+'%,0,0) scale('+(1+phase*.39)+')';
    clip.firstElementChild.style.opacity=ramp((f-.27)/.44);
  }
  window.Studio={measure,seek,data,pin,cover,resetLayout};
})();
