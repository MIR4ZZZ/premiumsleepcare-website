(() => {
  const story = document.querySelector('.section-scroll');
  if (!story || !window.gsap?.quickTo || !window.ScrollTrigger || !window.IntersectionObserver) return;
  const stage = story.querySelector('.section-studio');
  const plate = story.querySelector('.section-plate');
  const caption = story.querySelector('.section-caption');
  const title = caption.querySelector('h3');
  const detail = caption.querySelector('p');
  const key = story.querySelector('.section-key');
  const pin = story.querySelector('.material-pin');
  const secondPin = pin.cloneNode(true);
  pin.after(secondPin);
  const items = [...key.querySelectorAll('li')];
  const initial = [title.textContent, detail.textContent];
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-height:410px) and (min-width:300px)');
  const data = navigator.connection;
  // Camera focus and the callout anchor use pixels from the same 1672 x 941 exposure.
  const shots = [
    {x:836,y:609, zoom:1.00,phone:1.25, pin:[550,769], other:[1580,837,'Timber leg']},
    {x:843,y:604, zoom:1.54,phone:3.00, pin:[850,646], other:[1124,656,'Fabric sleeve']},
    {x:667,y:514, zoom:1.56,phone:3.05, pin:[652,546]},
    {x:914,y:435, zoom:1.61,phone:3.05, pin:[949,466]},
    {x:1140,y:351,zoom:1.53,phone:2.94, pin:[1153,380]},
    {x:1321,y:214,zoom:1.44,phone:2.65, pin:[1354,283], other:[1015,270,'Quilted knit']},
    {x:836,y:415, zoom:1.00,phone:1.32}
  ];
  const lift = [0,12,24,28,31,39];
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = x => x*x*(3-2*x);
  const mix = (a,b,t) => a+(b-a)*t;
  let scroll, observer, camera, planes = [], active=-1, broken=false, width=0, height=0;

  const driver={progress:0};
  const follow=gsap.quickTo(driver,'progress',{duration:.24,ease:'power2.out',onUpdate:()=>render(driver.progress)});
  let entrance, captionMotion;

  function render(p) {
    if (!camera || !width) return;
    const position = p*6;
    const from = Math.min(5,Math.floor(position));
    const local = position-from;
    const t = ease(clamp(local));
    const a=shots[from], b=shots[from+1];
    const mobile=width<=700;
    const zoom=mix(mobile?a.phone:a.zoom,mobile?b.phone:b.zoom,t);
    const scale=width/1672*zoom;
    const fy=mix(a.y,b.y,t), fx=mix(a.x,b.x,t);
    const dx=Math.max(width-1672*scale,Math.min(0,width*.5-fx*scale));
    const dy=height*(mobile?.57:.565)-fy*scale;
    camera.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+scale+')';
    const current=Math.min(5,Math.round(position));
    let gap=0, pinGap=0, pinBend=0;
    planes.forEach((layer,i)=>{
      const openness=ease(clamp(position-i+1));
      gap+=lift[i]*openness;
      const bend=(i>=4 ? (i===5?.016:.009)*openness : 0);
      layer.style.transform='matrix(1,'+(-bend)+',0,1,0,'+(-gap)+')';
      if (i===current) { pinGap=gap; pinBend=bend; }
    });
    if (current!==active) {
      items[active]?.firstElementChild.removeAttribute('aria-current');
      const item=items[current];
      item.firstElementChild.setAttribute('aria-current','step');
      title.textContent=item.dataset.title;
      detail.textContent=item.dataset.copy;
      pin.lastElementChild.textContent=item.dataset.point;
      if (active!==-1) {
        captionMotion?.cancel();
        captionMotion=caption.animate([{opacity:.25,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
      }
      active=current;
    }
    const [px,py]=shots[current].pin;
    function place(label,x,y) {
      const left=dx+x*scale, top=dy+(y-pinGap-pinBend*x)*scale;
      label.style.transform='translate3d('+left+'px,'+top+'px,0)';
      label.classList.toggle('pin-left',left>width-140);
      label.style.opacity=ease(clamp((top-height*.25)/(height*.07)));
      return left>16 && left<width-16 && top<height-85;
    }
    place(pin,px,py);
    const other=shots[current].other;
    secondPin.hidden=!other || Math.abs(other[0]-px)*scale<145 || !place(secondPin,other[0],other[1]);
    if (!secondPin.hidden && secondPin.lastElementChild.textContent!==other[2]) secondPin.lastElementChild.textContent=other[2];
  }

  function resize() {
    width=stage.clientWidth;
    height=stage.clientHeight;
    if (scroll) render(scroll.progress);
  }
  function configure() {
    const allowed=motion.matches && !data?.saveData && !broken;
    if (allowed && !scroll) {
      story.classList.add('is-scrub');
      scroll=ScrollTrigger.create({trigger:story,start:'top top',end:'bottom bottom',
        onUpdate:self=>{if(camera) follow(self.progress);},onRefresh:resize});
      entrance=gsap.fromTo('.pocket-world',{yPercent:0},{yPercent:15,ease:'none',
        scrollTrigger:{trigger:story,start:'top bottom',end:'top top',scrub:true}});
      resize();
      observer=new IntersectionObserver(([entry])=>{
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const batch=items.map(item=>{
          const img=new Image(1672,941);
          img.alt='';
          img.src='/details/cutaway-'+item.dataset.slug+'.webp';
          return img;
        });
        planes=batch;
        Promise.all(batch.map(img=>img.decode())).then(()=>{
          if (planes!==batch) return;
          camera=document.createElement('div');
          camera.className='section-camera';
          camera.setAttribute('aria-hidden','true');
          camera.style.width='1672px'; camera.style.height='941px';
          camera.append(...batch);
          plate.append(camera);
          key.hidden=false; pin.hidden=false;
          driver.progress=scroll.progress;
          render(scroll.progress);
          plate.classList.add('is-ready');
        }).catch(()=>{if(planes===batch){broken=true;configure();}});
      },{rootMargin:'100% 0px'});
      observer.observe(story);
      ScrollTrigger.refresh();
    } else if (!allowed && scroll) {
      scroll.kill(); scroll=null;
      entrance.scrollTrigger.kill(); entrance.revert(); follow.tween.pause(); captionMotion?.cancel();
      observer.disconnect();
      planes=[]; camera?.remove(); camera=null;
      key.hidden=true; pin.hidden=true; secondPin.hidden=true;
      items[active]?.firstElementChild.removeAttribute('aria-current'); active=-1;
      [title.textContent,detail.textContent]=initial;
      caption.style.removeProperty('opacity'); caption.style.removeProperty('transform');
      plate.classList.remove('is-ready'); story.classList.remove('is-scrub');
      ScrollTrigger.refresh();
    }
  }
  key.addEventListener('click',e=>{
    const item=e.target.closest('li');
    if (!scroll || !item) return;
    const index=items.indexOf(item);
    window.scrollTo({top:scroll.start+(scroll.end-scroll.start)*index/6,behavior:'smooth'});
  });
  configure();
  motion.addEventListener('change',configure);
  data?.addEventListener('change',configure);
})();
