(() => {
  const story = document.querySelector('.pocket-story');
  const trigger = window.ScrollTrigger;
  const video = story?.querySelector('.pocket-film');
  if (!video || !trigger || !window.gsap || !window.IntersectionObserver ||
      !video.canPlayType('video/mp4')) return;

  const stage = story.querySelector('.pocket-feature');
  const label = story.querySelector('.pocket-label span');
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-height:340px)');
  const portrait = matchMedia('(max-aspect-ratio:5/4)');
  const data = navigator.connection;
  let stop, failed = false;

  function enable() {
    let progress = 0, wanted = 0, near = false, source = '';
    function seek() {
      if (video.readyState < 2 || video.seeking) return;
      stage.toggleAttribute('data-film', progress > .15 && video.currentTime > .70);
      if (Math.abs(video.currentTime - wanted) > .012) video.currentTime = wanted;
    }

    function render(p) {
      progress = p;
      // Frames 0 through 150 are authored at 30 fps. Scrub a paused decoder in either direction.
      wanted = Math.round(p * 150) / 30;
      if (p <= .15) stage.removeAttribute('data-film');
      stage.toggleAttribute('data-inside', p >= .275);
      stage.toggleAttribute('data-studio', p >= .335);
      stage.toggleAttribute('data-cutaway', p >= .50);
      const fade = Math.max(0, Math.min(1, (.335-p)/.075));
      stage.style.setProperty('--room-shade', fade);
      stage.style.setProperty('--intro-opacity', Math.max(0, Math.min(1,(.275-p)/.06)));
      const material = p < .50 ? 'Pocket Comfort.' : p < .60 ? 'Quilted knit cover' :
        p < .70 ? 'Super-soft foam' : p < .80 ? 'High-density PU foam' :
        p < .89 ? 'Cotton felt' : 'Individually wrapped springs';
      if (label.textContent !== material) label.textContent = material;
      seek();
    }

    function prepare() {
      if (!near) return;
      const path = '/pocket-reveal/studio-' + (portrait.matches ? 'phone' : 'wide') + '.mp4';
      if (source === path) return;
      source = path;
      stage.removeAttribute('data-film');
      video.preload = 'auto';
      video.src = path;
      video.load();
    }
    function fail() {
      failed = true;
      configure();
    }
    story.classList.add('has-peel');
    video.addEventListener('loadeddata', seek);
    video.addEventListener('seeked', seek);
    video.addEventListener('error', fail);
    portrait.addEventListener('change', prepare);
    const scroll = trigger.create({trigger:story,start:'top top',end:'bottom bottom',
      onUpdate:self=>render(self.progress),onRefresh:self=>render(self.progress)});
    const observer = new IntersectionObserver(([entry])=>{
      near = entry.isIntersecting;
      prepare();
    },{rootMargin:'100% 0px'});
    observer.observe(story);
    render(scroll.progress);
    return () => {
      const bounds = story.getBoundingClientRect();
      const inside = bounds.top <= 0 && bounds.bottom >= stage.clientHeight;
      observer.disconnect();
      scroll.kill();
      portrait.removeEventListener('change',prepare);
      video.removeEventListener('loadeddata',seek);
      video.removeEventListener('seeked',seek);
      video.removeEventListener('error',fail);
      video.removeAttribute('src');
      video.load();
      for (const name of ['data-inside','data-cutaway','data-studio','data-film']) stage.removeAttribute(name);
      stage.style.removeProperty('--room-shade');
      stage.style.removeProperty('--intro-opacity');
      story.classList.remove('has-peel');
      trigger.refresh();
      if (inside) (progress>.50 ? story.querySelector('.pocket-still') : stage).scrollIntoView({block:'start'});
    };
  }
  function configure() {
    const allowed = motion.matches && !failed && !data?.saveData &&
      !(navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=2);
    if (allowed && !stop) stop=enable();
    if (!allowed && stop) { stop(); stop=null; }
  }
  configure();
  motion.addEventListener('change',configure);
  data?.addEventListener('change',configure);
})();
