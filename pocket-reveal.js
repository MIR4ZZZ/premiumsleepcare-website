(() => {
  const story = document.querySelector('.section-scroll');
  if (!story) return;
  const shell = story.querySelector('.section-poster');
  const stage = story.querySelector('.section-studio');
  const plate = story.querySelector('.section-plate');
  const caption = story.querySelector('.section-caption h3');
  const detail = story.querySelector('.section-detail');
  const nav = story.querySelector('.section-key');
  const stillLink = story.querySelector('.section-mast a');
  const portrait = matchMedia('(max-width:700px) and (orientation:portrait)');
  function selectStill() {
    stillLink.href=portrait.matches?'/details/pocket-stitched-section-phone.webp':'/details/pocket-stitched-section.webp';
  }
  selectStill();
  portrait.addEventListener('change',selectStill);
  const steps = [...nav.querySelectorAll('li')];
  const enableButton = story.querySelector('.cutaway-enable');
  let optedIn=false;
  const layerSteps=steps.slice(1);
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
  const openingEnd=.34;
  const clamp = n => Math.min(1,Math.max(0,n));
  let section,observer,near=false,enabled=false,failed=false,frame=0,active=-1;
  let scale=1,travel=0,originX=0,originY=0,previous=-1,overview=false;
  let labels,topFabric,jacket,lastPeel=-1;

  // A stationary field ties each hole and its released fibres to the same point in the weave.
  function createDissolve(photo) {
    let seed=76411;
    function random() {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    const noise=new Float32Array(128*128);
    for(let i=0;i<noise.length;i++) noise[i]=random()*2-1;
    function grain(x,y) {
      const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
      const row=(iy&127)*128, next=((iy+1)&127)*128;
      const l=ix&127,r=(ix+1)&127;
      return (noise[row+l]*(1-fx)+noise[row+r]*fx)*(1-fy)
        +(noise[next+l]*(1-fx)+noise[next+r]*fx)*fy;
    }
    const field=new Int8Array(836*189);
    for(let y=0;y<189;y++) for(let x=0;x<836;x++){
      const breakup=46*grain(x/32,y/26)+33*grain(x/9,y/11)
        +37*grain(x/3,y/2.5)+24*random()-12+32*Math.sin(y/24);
      field[y*836+x]=Math.max(-122,Math.min(122,breakup));
    }
    const mask=document.createElement('canvas');
    mask.width=128; mask.height=189;
    const maskContext=mask.getContext('2d');
    const pixels=maskContext.createImageData(128,189);
    const atlas=document.createElement('canvas');
    atlas.width=384; atlas.height=24;
    const textile=atlas.getContext('2d');
    for(let i=0;i<16;i++){
      const tile=i*24, piping=i>12;
      textile.save();
      textile.translate(tile,0);
      textile.beginPath();
      textile.moveTo(1,11);
      textile.lineTo(7,7+random()*3);
      textile.lineTo(21,3+random()*5);
      textile.lineTo(17,12);
      textile.lineTo(9,13+random()*6);
      textile.closePath(); textile.clip();
      textile.drawImage(photo,50+random()*1500,piping?494:170+random()*260,20,10,0,0,24,24);
      textile.fillStyle=i%3===0?'rgba(218,224,170,.32)':'rgba(156,175,133,.13)';
      textile.fillRect(0,0,24,11);
      textile.restore();
    }
    const fibres=Array.from({length:4800},()=>{
      const x=35+random()*1573,y=6+random()*363;
      const rim=y<10 || y>358;
      return {x,y,tile:rim?13+Math.floor(random()*3):Math.floor(random()*13),
        release:x+field[(Math.floor(y/2)*836)+Math.floor(x/2)],
        duration:110+random()*185, dx:70+random()*174, dy:22+random()*117,
        arc:6+random()*33, twist:random()*5-2.5, angle:random()*3,
        size:2.8+random()**2*15, thin:.36+random()*.82};
    });

    return function disperse(ctx,edge) {
      const start=Math.max(0,Math.min(1672,Math.floor((edge-124)/2)*2));
      const end=Math.max(0,Math.min(1672,Math.ceil((edge+124)/2)*2));
      if(end>0) ctx.drawImage(photo,0,134,end,378,0,190,end,378);
      const columns=(end-start)/2;
      if(columns>0){
        for(let y=0;y<189;y++) for(let x=0;x<columns;x++){
          const dx=start+2*x-edge+field[y*836+start/2+x];
          pixels.data[(y*128+x)*4+3]=255*clamp(.5+dx/4);
        }
        maskContext.putImageData(pixels,0,0,0,0,columns,189);
        ctx.globalCompositeOperation='destination-out';
        ctx.drawImage(mask,0,0,columns,189,start,190,end-start,378);
        ctx.globalCompositeOperation='source-over';
      }
      for(const f of fibres){
        const t=(f.release-edge)/f.duration;
        if(t<=0 || t>=1) continue;
        const wave=Math.sin(Math.PI*t);
        const angle=f.angle+f.twist*t,cos=Math.cos(angle),sin=Math.sin(angle);
        const size=f.size*(1-.58*t);
        ctx.globalAlpha=Math.min(1,t*10,(1-t)*3);
        ctx.setTransform(cos,sin,-sin,cos,
          f.x+f.dx*t+f.arc*wave,f.y+190-f.dy*t-f.arc*wave);
        ctx.drawImage(atlas,f.tile*24,0,24,24,-size/2,-size*f.thin/2,size,size*f.thin);
      }
      ctx.resetTransform();ctx.globalAlpha=1;
    };
  }
  let disperse;
  // The two pieces sample the same photograph along its piped seam.
  function drawCover(peel,edge) {
    if(lastPeel===peel && previous!==-1) return;
    lastPeel=peel;
    const cap=topFabric.getContext('2d');
    const side=jacket.getContext('2d');
    cap.clearRect(0,0,1672,234);
    side.clearRect(0,0,1672,568);
    if(peel===0) {
      cap.drawImage(shell,0,0,1672,134,0,95,1672,134);
      side.drawImage(shell,0,134,1672,378,0,190,1672,378);
      return;
    }
    // Lift the soft right end of the quilt only where the sidewall has opened.
    function lift(x) {
      const t=clamp((x-1070)/520);
      return 86*t*t*(3-2*t)*clamp((x-edge)/150);
    }
    for(let x=0;x<1672;x+=16) {
      const w=Math.min(16,1672-x), y=lift(x);
      cap.setTransform(1,(y-lift(x+w))/w,0,1,x,95-y);
      cap.drawImage(shell,x,0,w,134,0,0,w,134);
    }
    cap.resetTransform();
    if(peel<1) disperse(side,edge);
  }

  function draw() {
    frame=0;
    if (!section?.isConnected) return;
    const distance=story.offsetHeight-stage.offsetHeight;
    const progress=clamp(-story.getBoundingClientRect().top/Math.max(1,distance));
    if(progress===previous) return;
    const p=clamp((progress-openingEnd)/(1-openingEnd));
    const t=clamp((progress-.065)/(openingEnd-.065));
    const peel=t*t*(3-2*t);
    const left=Math.max(-300,(-originX)/scale-300);
    const right=Math.min(1820,(stage.clientWidth-originX)/scale+148);
    const edge=right+(left-right)*peel;
    drawCover(peel,edge);
    previous=progress;
    const current=Math.min(4,Math.floor(p*5));
    let rise=0;
    parts.forEach((part,i)=>{
      const phase=clamp((p-i*.14)/.43);
      const open=.30*p+.70*phase*phase*(3-2*phase);
      rise+=travel*part.gap*open;
      const tilt=(i===4?-1.65:i===3?-.75:0)*open;
      const piece=section.children[i+1];
      if(i<4) {
        piece.style.visibility=peel===0?'hidden':'visible';
        piece.style.clipPath=peel>0 && peel<1?'inset(0 0 0 '+Math.max(0,edge-124)+'px)':'none';
      }
      piece.style.transform='translate3d(0,'+(-rise).toFixed(2)+'px,0) skewY('+tilt.toFixed(3)+'deg)';
      const [x,y]=part.pin;
      const label=labels.children[i];
      const anchorY=originY+(y-rise+x*Math.tan(tilt*Math.PI/180))*scale;
      label.style.transform='translate3d('+(originX+x*scale).toFixed(1)+'px,'+anchorY.toFixed(1)+'px,0)';
      label.classList.toggle('annotated',(peel===1 && (current===i || p>.965)) || (i===0 && peel>0 && peel<1 && edge<=790));
      piece.classList.toggle('in-focus',peel===1 && current===i && p<.965);
    });
    const outside=labels.lastElementChild;
    outside.style.transform='translate3d('+(originX+850*scale)+'px,'+(originY+540*scale)+'px,0)';
    outside.classList.toggle('annotated',peel<1 && edge>790);
    plate.style.setProperty('--field-height',(.12+.88*p).toFixed(3));
    plate.style.setProperty('--field-light',(.32+.68*p).toFixed(3));
    const fullyOpen=p>.965;
    const selected=peel<1?0:current+1;
    if(selected!==active || fullyOpen!==overview){
      steps[active]?.firstElementChild.removeAttribute('aria-current');
      steps[selected].firstElementChild.setAttribute('aria-current','step');
      overview=fullyOpen;
      caption.textContent=fullyOpen?'Inside Pocket Comfort.':selected===0?stillCopy[0]:steps[selected].dataset.title;
      detail.textContent=fullyOpen?'The five layers of the mattress, from the pocket springs to the quilted cover.':selected===0?stillCopy[1]:steps[selected].dataset.copy;
      active=selected;
    }
  }

  function schedule() {
    if (enabled && near && !frame) frame=requestAnimationFrame(draw);
  }

  function size() {
    const w=stage.clientWidth,h=stage.clientHeight;
    const stacked=portrait.matches;
    const floor=h-(stacked?80:Math.max(62,h*.09));
    const ceiling=stacked?Math.min(175,h*.20):Math.min(120,h*.15);
    const room=Math.max(80,floor-ceiling);
    // Only a resize changes the lens. The close-up is cropped around the exposed coil.
    scale=Math.min(room*.80/510,Math.max(room*.71/510,w/1330));
    const coilX=stacked?Math.min(w*.25,w-246-68*scale):w*.39;
    originX=Math.min(-32*scale,coilX-850*scale);
    originY=floor-750*scale;
    travel=Math.max(h*.22/scale,room/scale-499-26);
    plate.style.setProperty('--shell-x',originX+'px');
    plate.style.setProperty('--shell-y',(originY+222*scale)+'px');
    plate.style.setProperty('--shell-width',(1672*scale)+'px');
    if(!section?.isConnected) return;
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
    const pictures=[rail,shell];
    layerSteps.forEach((step,i)=>{
      const part=parts[i];
      const piece=document.createElement('div');
      piece.className='mattress-piece';
      piece.style.top=part.top+'px';
      if(i===4) {
        topFabric=document.createElement('canvas');
        topFabric.width=1672; topFabric.height=234;
        piece.append(topFabric);
      } else {
        const img=new Image(1672,part.height);
        img.alt=''; img.src='/details/macro-'+step.dataset.slug+'.webp';
        piece.append(img);
        pictures.push(img);
      }
      const label=document.createElement('div');
      label.className='material-callout';
      const chip=document.createElement('span');
      chip.className='piece-label';
      chip.textContent=step.dataset.title;
      label.append(chip);
      callouts.append(label);
      assembly.append(piece);
    });
    jacket=document.createElement('canvas');
    jacket.width=1672; jacket.height=568; jacket.className='stitched-jacket';
    assembly.append(jacket);
    const exteriorLabel=callouts.firstElementChild.cloneNode(true);
    exteriorLabel.firstElementChild.textContent='Stitched outer cover';
    callouts.append(exteriorLabel);
    try {
      if(!topFabric.getContext('2d') || !jacket.getContext('2d')) throw new Error('Canvas unavailable');
      await Promise.all(pictures.map(img=>img.decode()));
    } catch {
      if(section===assembly){failed=true;configure();}
      return;
    }
    if(section!==assembly || !enabled) return;
    disperse=createDissolve(shell);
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
      size();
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
      section?.remove(); labels?.remove(); section=null; disperse=null; previous=-1; lastPeel=-1;
      nav.hidden=true; plate.classList.remove('is-ready');
      steps[active]?.firstElementChild.removeAttribute('aria-current'); active=-1;
      [caption.textContent,detail.textContent]=stillCopy;
    }
    window.ScrollTrigger?.refresh();
  }
  nav.addEventListener('click',event=>{
    const i=steps.indexOf(event.target.closest('li'));
    if(i<0 || !enabled) return;
    const phase=i===0?0:openingEnd+(1-openingEnd)*(i-.5)/parts.length;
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
