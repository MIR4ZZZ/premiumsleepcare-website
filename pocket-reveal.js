(() => {
  const story = document.querySelector('.section-scroll');
  if (!story) return;
  const stage = story.querySelector('.section-studio');
  const plate = story.querySelector('.section-plate');
  const caption = story.querySelector('.section-caption h3');
  const detail = story.querySelector('.section-detail');
  const nav = story.querySelector('.section-key');
  const steps = [...nav.querySelectorAll('li')];
  const enableButton = story.querySelector('.cutaway-enable');
  let optedIn=false;
  const stillCopy = [caption.textContent,detail.textContent];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const data = navigator.connection;
  // Anchor points use the original registered image coordinates so the leaders stay on the material.
  const parts = [
    {top:550,height:184,pin:[850,645],gap:.12},
    {top:488,height:83,pin:[887,544],gap:.20},
    {top:375,height:136,pin:[907,474],gap:.21},
    {top:267,height:166,pin:[918,392],gap:.22},
    {top:127,height:229,pin:[879,287],gap:.25}
  ];
  const clamp = n => Math.min(1,Math.max(0,n));
  let section,observer,near=false,enabled=false,failed=false,frame=0,active=-1;
  let scale=1,travel=0,originX=0,originY=0,previous=-1,overview=false;
  let labels;

  function draw() {
    frame=0;
    if (!section?.isConnected) return;
    const distance=story.offsetHeight-stage.offsetHeight;
    const p=clamp(-story.getBoundingClientRect().top/Math.max(1,distance));
    if (p===previous) return;
    previous=p;
    const current=Math.min(4,Math.floor(p*5));
    let rise=0;
    parts.forEach((part,i)=>{
      const phase=clamp((p-i*.14)/.43);
      const open=.30*p+.70*phase*phase*(3-2*phase);
      rise+=travel*part.gap*open;
      const tilt=(i===4?-1.65:i===3?-.75:0)*open;
      const piece=section.children[i+1];
      piece.style.transform='translate3d(0,'+(-rise).toFixed(2)+'px,0) skewY('+tilt.toFixed(3)+'deg)';
      const [x,y]=part.pin;
      const label=labels.children[i];
      const anchorY=originY+(y-rise+x*Math.tan(tilt*Math.PI/180))*scale;
      label.style.transform='translate3d('+(originX+x*scale).toFixed(1)+'px,'+anchorY.toFixed(1)+'px,0)';
      label.classList.toggle('annotated',current===i || p>.965);
      piece.classList.toggle('in-focus',current===i && p<.965);
    });
    plate.style.setProperty('--field-height',(.12+.88*p).toFixed(3));
    plate.style.setProperty('--field-light',(.32+.68*p).toFixed(3));
    const fullyOpen=p>.965;
    if(current!==active || fullyOpen!==overview){
      steps[active]?.firstElementChild.removeAttribute('aria-current');
      steps[current].firstElementChild.setAttribute('aria-current','step');
      overview=fullyOpen;
      caption.textContent=fullyOpen?stillCopy[0]:steps[current].dataset.title;
      detail.textContent=fullyOpen?stillCopy[1]:steps[current].dataset.copy;
      active=current;
    }
  }

  function schedule() {
    if (enabled && near && !frame) frame=requestAnimationFrame(draw);
  }

  function size() {
    if (!section?.isConnected) return;
    const w=stage.clientWidth,h=stage.clientHeight;
    const stacked=matchMedia('(max-width:700px) and (orientation:portrait)').matches;
    const floor=h-(stacked?80:Math.max(62,h*.09));
    const ceiling=stacked?Math.min(175,h*.20):Math.min(120,h*.15);
    const room=Math.max(80,floor-ceiling);
    // Only a resize changes the lens. The close-up is cropped around the exposed coil.
    scale=Math.min(room*.80/510,Math.max(room*.71/510,w/1330));
    const coilX=stacked?Math.min(w*.25,w-246-68*scale):w*.39;
    originX=Math.min(-32*scale,coilX-850*scale);
    originY=floor-750*scale;
    travel=Math.max(h*.22/scale,room/scale-499-26);
    section.style.transform='translate3d('+originX+'px,'+originY+'px,0) scale('+scale+')';
    previous=-1;
    draw();
  }

  async function load() {
    const assembly=document.createElement('div');
    section=assembly;
    assembly.className='mattress-assembly';
    assembly.setAttribute('aria-hidden','true');
    const callouts=document.createElement('div');
    callouts.className='material-callouts';
    callouts.setAttribute('aria-hidden','true');
    const rail=new Image(1595,16);
    rail.className='bottom-rail';
    rail.alt=''; rail.src='/details/macro-rail.webp';
    assembly.append(rail);
    const pictures=[rail];
    steps.forEach((step,i)=>{
      const part=parts[i];
      const piece=document.createElement('div');
      piece.className='mattress-piece';
      piece.style.top=part.top+'px';
      const img=new Image(1672,part.height);
      img.alt=''; img.src='/details/macro-'+step.dataset.slug+'.webp';
      const label=document.createElement('div');
      label.className='material-callout';
      const chip=document.createElement('span');
      chip.className='piece-label';
      chip.textContent=step.dataset.title;
      label.append(chip);
      callouts.append(label);
      piece.append(img);
      assembly.append(piece);
      pictures.push(img);
    });
    try { await Promise.all(pictures.map(img=>img.decode())); }
    catch { if(section===assembly){failed=true;configure();} return; }
    if(section!==assembly || !enabled) return;
    labels=callouts;
    plate.append(assembly,labels);
    size();
    nav.hidden=false;
    plate.classList.add('is-ready');
  }

  function configure() {
    const allow=!failed && (optedIn || (!reduced.matches && !data?.saveData));
    enableButton.hidden=allow || failed;
    if(allow===enabled) return;
    enabled=allow;
    story.classList.toggle('is-scrub',allow);
    if(allow){
      if(window.IntersectionObserver){
        observer=new IntersectionObserver(([entry])=>{
          near=entry.isIntersecting;
          if(near && !section) load();
          schedule();
        },{rootMargin:'100% 0px'});
        observer.observe(story);
      } else { near=true; load(); }
      window.addEventListener('scroll',schedule,{passive:true});
      window.addEventListener('resize',size);
    } else {
      observer?.disconnect(); near=false;
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',size);
      cancelAnimationFrame(frame); frame=0;
      section?.remove(); labels?.remove(); section=null; previous=-1;
      nav.hidden=true; plate.classList.remove('is-ready');
      steps[active]?.firstElementChild.removeAttribute('aria-current'); active=-1;
      [caption.textContent,detail.textContent]=stillCopy;
    }
    window.ScrollTrigger?.refresh();
  }
  nav.addEventListener('click',event=>{
    const i=steps.indexOf(event.target.closest('li'));
    if(i<0 || !enabled) return;
    const phase=i===4?.98:(i+.5)/5;
    const top=scrollY+story.getBoundingClientRect().top+phase*(story.offsetHeight-stage.offsetHeight);
    window.scrollTo({top,behavior:'smooth'});
  });
  configure();
  enableButton.addEventListener('click',()=>{
    optedIn=true;
    configure();
    story.scrollIntoView({block:'start',behavior:'instant'});
  });
  function preferenceChanged(){ optedIn=false; configure(); }
  reduced.addEventListener('change',preferenceChanged);
  data?.addEventListener('change',preferenceChanged);
})();
