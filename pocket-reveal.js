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
  // Coordinates belong to the registered 910px half-section. Each gap is shared by all layers above it.
  const parts = [
    {top:550,height:184,pin:[28,54],gap:.12},
    {top:488,height:83,pin:[35,73],gap:.20},
    {top:375,height:136,pin:[42,69],gap:.21},
    {top:267,height:166,pin:[53,66],gap:.22},
    {top:127,height:229,pin:[57,57],gap:.25}
  ];
  const clamp = n => Math.min(1,Math.max(0,n));
  let section,observer,near=false,enabled=false,failed=false,frame=0,active=-1;
  let scale=1,travel=0,previous=-1;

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
      piece.classList.toggle('annotated',current===i || p>.965);
    });
    plate.style.setProperty('--field-height',(.12+.88*p).toFixed(3));
    plate.style.setProperty('--field-light',(.32+.68*p).toFixed(3));
    if(current!==active){
      steps[active]?.firstElementChild.removeAttribute('aria-current');
      steps[current].firstElementChild.setAttribute('aria-current','step');
      caption.textContent=steps[current].dataset.title;
      detail.textContent=steps[current].dataset.copy;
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
    const ceiling=stacked?Math.min(230,Math.max(158,h*.25)):Math.max(54,h*.09);
    const floor=h-(stacked?80:Math.max(68,h*.1));
    const room=Math.max(80,floor-ceiling);
    scale=Math.min(w*(stacked?1:.63)/910,room*.65/623);
    // The rail is fixed. Fit the fully opened quilt, including its small bend, inside the stage.
    travel=Math.max(0,room/scale-623-27);
    section.style.transform='translate3d(0,'+(floor-750*scale)+'px,0) scale('+scale+')';
    stage.style.setProperty('--copy-left',Math.min(w*.66,910*scale+Math.min(w*.073,110))+'px');
    stage.style.setProperty('--label-size',Math.min(38,Math.max(10,Math.min(14,w*.019))/scale)+'px');
    previous=-1;
    draw();
  }

  async function load() {
    const assembly=document.createElement('div');
    section=assembly;
    assembly.className='mattress-assembly';
    assembly.setAttribute('aria-hidden','true');
    const rail=new Image(883,16);
    rail.className='bottom-rail';
    rail.alt=''; rail.src='/details/split-rail.webp';
    assembly.append(rail);
    const pictures=[rail];
    steps.forEach((step,i)=>{
      const part=parts[i];
      const piece=document.createElement('div');
      piece.className='mattress-piece';
      piece.style.top=part.top+'px';
      const img=new Image(910,part.height);
      img.alt=''; img.src='/details/split-'+step.dataset.slug+'.webp';
      const label=document.createElement('span');
      label.className='piece-label';
      label.style.left=part.pin[0]+'%'; label.style.top=part.pin[1]+'%';
      label.textContent=step.dataset.point;
      piece.append(img,label);
      assembly.append(piece);
      pictures.push(img);
    });
    try { await Promise.all(pictures.map(img=>img.decode())); }
    catch { if(section===assembly){failed=true;configure();} return; }
    if(section!==assembly || !enabled) return;
    plate.append(assembly);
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
      section?.remove(); section=null; previous=-1;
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
