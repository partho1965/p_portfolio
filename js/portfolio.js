(function(){
  const works=[...document.querySelectorAll('.a-proj')];
  works.forEach((el,i)=>{
    const name=el.querySelector('h3').textContent;
    const button=document.createElement('button');
    button.className='study';button.type='button';
    button.setAttribute('aria-label','View '+name+' study');
    button.innerHTML='<svg viewBox="0 0 36 22" aria-hidden="true"><path d="M1 11Q18 -8 35 11Q18 30 1 11Z"/><circle cx="18" cy="11" r="5"/><circle cx="20" cy="9" r="1.2"/></svg><span>View study</span>';
    button.addEventListener('click',()=>openProject(i,button));
    el.querySelector('.a-info').append(button);
    const tick=document.querySelectorAll('.a-index span')[i];
    tick.tabIndex=0;tick.setAttribute('role','button');tick.setAttribute('aria-label','Go to '+name);
    tick.addEventListener('click',()=>{if(window.__atP)window.scrollTo(0,__atP(i+.47))});
    tick.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tick.click()}});
  });
  const notes=[
    ['partho-webtech','Modern web solutions built with discipline.',
      'As the founder of Partho-WebTech, I design and build modern, responsive, and user-friendly websites tailored for individuals, startups, and growing businesses.',
      'Built cleanly with HTML, CSS, and JavaScript, each interface balances strong visual appeal with practical clarity across mobile and desktop screens.'],
    ['pulse-news','Fast publishing backed by PHP & MySQL.',
      'News portals need clarity for readers and dependable structure for editors managing dynamic content every day.',
      'Switch between views below to see how clean front-end typography pairs with structured PHP and MySQL architecture.'],
    ['apex-business','Precision engineering for business portals.',
      'Strong business websites communicate trust immediately while handling customised workflows reliably behind the scenes.',
      'Explore the interactive 3D study to inspect the attention to detail and responsiveness brought to every Partho-WebTech build.'],
    ['voice-archive','Inspired by years in broadcasting.',
      'My career with All India Radio shaped a deep appreciation for clear audio, organised archives, and seamless storytelling.',
      'Press play to hear a brief ambient sound study embedded in this interactive archive demonstration.'],
    ['horizon-connect','Fluid motion meets responsive design.',
      'Thoughtful JavaScript motion can make a website feel alive without distracting from its purpose or slowing down visitors.',
      'Adjust the slider to see how smooth wave threads respond in real time across three layered panels.']
  ];
  const pane=document.createElement('dialog');
  pane.className='case-panel';
  pane.setAttribute('aria-labelledby','case-title');
  pane.innerHTML=`<div class="case-inner">
    <header class="case-header">
      <span class="mono case-kicker"></span>
      <button type="button" class="share-study">Copy link</button>
      <button type="button" class="dismiss">Close <span aria-hidden="true">×</span></button>
    </header>
    <h2 id="case-title"></h2>
    <div class="case-main">
      <figure><div class="demonstration"></div><figcaption></figcaption></figure>
      <section><h3></h3><p></p><p></p>
        <button type="button" class="next-case"></button>
      </section>
    </div>
  </div>`;
  document.body.append(pane);
  const get=s=>pane.querySelector(s), demo=get('.demonstration');
  const share=get('.share-study'), close=get('.dismiss'), marker='projectStudy';
  const hash=i=>'#study-'+notes[i][0], readHash=()=>notes.findIndex((n,i)=>hash(i)===location.hash);
  let index=-1, origin=null, dispose=null, copyTimer=0;
  function release(){
    clearTimeout(copyTimer);share.textContent='Copy link';
    if(dispose)dispose();
    dispose=null;
    demo.replaceChildren();
  }
  function show(i){
    release();
    index=i;
    const el=works[i];
    get('.case-kicker').textContent=el.dataset.pigment;
    pane.style.setProperty('--sw',el.style.getPropertyValue('--sw'));
    get('h2').textContent=el.querySelector('h3').textContent;
    get('h3').textContent=notes[i][1];
    pane.querySelectorAll('section p').forEach((p,k)=>p.textContent=notes[i][2+k]);
    get('figcaption').textContent='Partho-WebTech  ·  '+el.querySelector('.ptype').textContent;
    get('.next-case').textContent='Next study  ·  '+works[(i+1)%works.length].querySelector('h3').textContent+'  →';
    if(!pane.open){
      document.documentElement.classList.add('reading-case');
      pane.showModal();
    }
    pane.scrollTop=0;
    close.focus({preventScroll:true});
    dispose=ProjectStudies.mount(i,demo);
  }
  let returnY=null;
  function openProject(i,button){
    // Preserve the actual reading position on the static page too. A
    // previous URL fragment can otherwise pull focus back to that anchor.
    returnY=document.documentElement.classList.contains('has-gl')?null:window.scrollY;
    origin=button;
    history.pushState({...history.state,[marker]:true},'',hash(i));
    show(i);
  }
  function leave(){
    release();index=-1;
    document.documentElement.classList.remove('reading-case');
    if(pane.open)pane.close();
    // Wait for the first gallery frame to restore the active article after
    // hash navigation. The dialog suspends that frame while it is open.
    const returnTo=origin, y=returnY;
    returnY=null;
    if(returnTo?.isConnected)requestAnimationFrame(()=>{
      if(pane.open)return;
      if(y!==null)window.scrollTo({top:y,behavior:'instant'});
      returnTo.focus({preventScroll:true});
    });
    origin=null;
  }
  function dismiss(){
    if(history.state?.[marker])history.back();
    else{
      history.replaceState(history.state,'',location.href.split('#')[0]);
      leave();
    }
  }
  function route(){
    const i=readHash();
    if(i===index)return;
    if(i<0){leave();return;}
    if(!pane.open){
      origin=document.activeElement;
      if(!origin||origin===document.body){
        if(window.__atP&&window.__probe){
          window.__probe(__atP(i+.47));
        }else works[i].scrollIntoView({block:'center'});
        origin=works[i].querySelector('.study');
      }
    }
    show(i);
  }
  document.querySelectorAll('[data-study]').forEach(b=>{
    b.addEventListener('click',()=>openProject(Number(b.dataset.study),b));
  });
  get('.next-case').onclick=()=>{
    const i=(index+1)%works.length;
    history.replaceState(history.state,'',hash(i));show(i);
  };
  share.addEventListener('click',async()=>{
    const url=new URL(location.href);
    let copied=false;
    try{await navigator.clipboard.writeText(url.href);copied=true}catch{}
    if(!pane.open||url.hash!==location.hash)return;
    share.textContent=copied?'Link copied':'Select link';
    if(!copied){
      const input=document.createElement('input');
      input.className='manual-link';input.readOnly=true;input.value=url.href;
      input.setAttribute('aria-label','Project link');
      share.after(input);input.focus();input.select();
      input.onblur=()=>input.remove();
    }
    clearTimeout(copyTimer);
    copyTimer=setTimeout(()=>share.textContent='Copy link',2100);
  });
  share.setAttribute('aria-live','polite');
  close.onclick=dismiss;
  pane.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  window.addEventListener('popstate',route);
  window.addEventListener('hashchange',route);
  window.addEventListener('studio-ready',route,{once:true});
  if(document.documentElement.classList.contains('ready'))route();
  const copy=document.getElementById('copy-email');
  copy.setAttribute('aria-live','polite');
  copy.onclick=async()=>{
    const link=document.querySelector('.mail');
    try {await navigator.clipboard.writeText(link.textContent);copy.textContent='Email copied';}
    catch {const sel=getSelection(),r=document.createRange();r.selectNodeContents(link);sel.removeAllRanges();sel.addRange(r);copy.textContent='Email selected';}
    setTimeout(()=>copy.textContent='Copy email',2300);
  };
})();
