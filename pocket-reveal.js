(() => {
  const story = document.querySelector('.section-scroll');
  if (!story || !window.ScrollTrigger || !window.IntersectionObserver) return;
  const plate = story.querySelector('.section-plate');
  const key = [...story.querySelectorAll('.section-key li')];
  const detail = story.querySelector('.section-detail');
  const overview = detail.textContent;
  const descriptions = [
    'The legs and slats support the mattress.',
    'A cut-open fabric pocket reveals the steel coil inside.',
    'A dense fibre sheet separates the springs from the foam.',
    'The lower foam layer sits directly above the felt.',
    'A softer cushioning layer sits beneath the quilt.',
    'Piping finishes the edge where the quilt meets the green border.'
  ];
  // Each gap is measured in the fixed orthographic camera, as a fraction of its height.
  const gaps = [0, .044, .038, .044, .049, .069];
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-width:701px) and (min-height:510px), (prefers-reduced-motion: no-preference) and (max-width:700px) and (min-height:610px)');
  const connection = navigator.connection;
  let scroll, observer, casing, layers = [], ready = false, failed = false, active = -1;

  function render(progress) {
    if (!ready) return;
    let shift = 0, current = 0;
    const reveal = Math.max(0,Math.min(1,(progress-.02)/.17));
    casing.style.clipPath = 'inset(0 0 0 '+(100*reveal*reveal*(3-2*reveal)).toFixed(2)+'%)';
    layers.forEach((layer, i) => {
      const t = i === 0 ? 1 : Math.max(0, Math.min(1, (progress - (.075 + (i-1)*.17)) / .16));
      const open = t*t*(3-2*t);
      shift += (1-open)*gaps[i];
      layer.style.transform = 'translate3d(0,' + (shift*100).toFixed(3) + '%,0)';
      layer.lastElementChild.style.opacity = i ? open : 1;
      if (t > .20) current = i;
    });
    if (current !== active) {
      key[active]?.removeAttribute('aria-current');
      key[current].setAttribute('aria-current','step');
      detail.textContent = descriptions[current];
      active = current;
    }
  }

  function configure() {
    const allowed = motion.matches && !connection?.saveData && !failed;
    if (allowed && !scroll) {
      story.classList.add('is-scrub');
      scroll = ScrollTrigger.create({trigger:story,start:'top top',end:'bottom bottom',
        onUpdate:self=>render(self.progress),onRefresh:self=>render(self.progress)});
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const fragment = plate.querySelector('template').content.cloneNode(true);
        const batch = [...fragment.querySelectorAll('.section-layer')];
        casing = fragment.querySelector('.section-casing');
        layers = batch;
        // Decode offscreen so a partial model can never flash over the still.
        plate.append(fragment);
        Promise.all([casing, ...batch.map(layer=>layer.firstElementChild)].map(img=>img.decode())).then(() => {
          if (layers !== batch) return;
          ready = true;
          render(scroll.progress);
          plate.classList.add('is-ready');
        }).catch(() => {
          if (layers === batch) { failed = true; configure(); }
        });
      },{rootMargin:'110% 0px'});
      observer.observe(story);
      ScrollTrigger.refresh();
    } else if (!allowed && scroll) {
      observer.disconnect();
      scroll.kill();
      scroll = null;
      ready = false;
      casing?.remove();
      layers.forEach(layer=>layer.remove());
      layers = [];
      key[active]?.removeAttribute('aria-current');
      active = -1;
      detail.textContent = overview;
      plate.classList.remove('is-ready');
      story.classList.remove('is-scrub');
      ScrollTrigger.refresh();
    }
  }
  configure();
  motion.addEventListener('change',configure);
  connection?.addEventListener('change',configure);
})();
